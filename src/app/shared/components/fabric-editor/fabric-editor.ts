import { AfterViewInit, Component, computed, DestroyRef, effect, ElementRef, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Canvas, FabricImage, FabricObject, Gradient, Rect, Shadow, Textbox } from 'fabric';
import { LucideArrowDown as ArrowDown, LucideArrowUp as ArrowUp, LucideCopy as Copy, LucideEye as Eye, LucideEyeOff as EyeOff, LucideFlipHorizontal2 as Flip, LucideIdCard as IdCard, LucideImage as ImageIcon, LucideImages as Images, LucideLock as Lock, LucideDynamicIcon, LucideIconInput, LucideMaximize as Maximize, LucidePaintBucket as PaintBucket, LucidePlay as Play, LucideShapes as Shapes, LucideStamp as Stamp, LucideTrash2 as Trash2, LucideType as Type, LucideUnlock as Unlock } from '@lucide/angular';
import { RenderTemplatesService } from '../../../core/api/generated';
import { MediaPickerComponent } from '../../ui/media-picker';
import { ModalComponent } from '../../ui/modal';
import { request, toast } from '../../utils/feedback';
import { ALBUM_TEMPLATE, ArtArea, CanvasSize, CARD, CardCanvas, CardNode, fitArt, CUSTOM_PROPERTIES, fromTemplate, imageBox, imageFieldsFor, ImageFit, imageFitOf, MOSAIC_SETTINGS, MosaicOverrides, placeArt, raritiesFor, referenceUrl, resizePlan, showsFor, SIZE_PRESETS, SLOT_RATIO, slotFill, slotGrid, SUPPORT_FIELDS, SUPPORT_MODES, SupportMode, textFieldsFor, toTemplate, visibleArea } from './card-canvas';
import { drawFortniteShopSample, drawShopSample } from './shop-sample';
import { drawWatermark, isReady, Watermark } from './watermark';
import { WatermarkPanelComponent } from './watermark-panel';

/** Objeto do Fabric com as propriedades que o editor acrescenta. */
type EditorObject = FabricObject & Pick<CardNode, 'bindField' | 'customType' | 'customName' | 'imageFit' | 'assetReference' | 'mosaicTheme' | 'showFor' | 'supportMode' | 'supportCode' | 'cardCode' | 'maxLines'>;
type EditorImage = FabricImage & EditorObject;
type Kind = 'text' | 'image' | 'shape';
/** A Burbank é comercial e pode não estar instalada: sem ela, a Lilita One é a padrão, como no worker. */
const [BURBANK, FREE_FONT] = ['Burbank', 'Lilita One'];
/** Fontes livres das páginas dos álbuns, com os cortes que o worker tem. */
type FontCuts = Record<string, { fontWeight: string; fontStyle: '' | 'italic' }>;
const ALBUM_FONTS: FontCuts = { 'Barlow Condensed': { fontWeight: 'bold', fontStyle: 'italic' }, Lato: { fontWeight: 'normal', fontStyle: '' } };
/** Fontes livres dos modelos do bot do Rocket League. */
const LOJARL_FONTS: FontCuts = {
  Kanit: { fontWeight: 'bold', fontStyle: 'italic' }, 'Barlow Condensed': { fontWeight: 'bold', fontStyle: 'italic' }, 'Fira Sans Condensed': { fontWeight: 'normal', fontStyle: 'italic' },
};
/** Card que ocupa um espaço da página, como a tela o mostra. */
export interface SlotCard { code: string; name: string; imageUrl: string | null }
const CENTER = { left: CARD.width / 2, top: CARD.height / 2, originX: 'center' as const, originY: 'center' as const };

const isImage = (object: unknown): object is EditorImage => object instanceof FabricImage;
const kindOf = (object: EditorObject): Kind => isImage(object) ? 'image' : object instanceof Textbox ? 'text' : 'shape';
const nodeOf = (object: EditorImage): CardNode => ({
  bindField: object.bindField, customType: object.customType, imageFit: object.imageFit, width: object.width, height: object.height, scaleX: object.scaleX, scaleY: object.scaleY,
});

/** Editor do card. Cuida só do desenho: quem usa busca, salva e publica as versões. */
@Component({
  selector: 'app-fabric-editor',
  imports: [FormsModule, LucideDynamicIcon, MediaPickerComponent, ModalComponent, WatermarkPanelComponent],
  templateUrl: './fabric-editor.html',
  host: { class: 'flex-1 flex min-h-0 overflow-hidden', '(document:keydown)': 'onKey($event)' },
})
export class FabricEditorComponent implements AfterViewInit {
  private readonly assets = inject(RenderTemplatesService);
  private readonly canvasElement = viewChild.required<ElementRef<HTMLCanvasElement>>('canvasElement');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  readonly template = input.required<CardCanvas | null>();
  readonly dimensions = model<CanvasSize>(CARD);
  readonly templateCode = input<string>('elemental_card');
  /** Artes reais para visualizar os campos de imagem. */
  readonly samples = input<Record<string, string | null>>({});
  /** Códigos cadastrados, para a camada do código de apoiador com um código fixo. */
  readonly supportCodes = input<{ code: string; ownerName: string }[]>([]);
  readonly supportModes = SUPPORT_MODES;
  /** Raridade mostrada na tela, nos modelos que mudam conforme ela. */
  readonly rarity = model('CreatorCollabSeries');

  /** Textos da página do álbum, por campo. A tela os escreve como o worker, e o texto do modelo é só exemplo. */
  readonly texts = input<Record<string, string>>({});
  /** Cards dos espaços, pelo código da skin em minúsculas. */
  readonly slotCards = input<Record<string, SlotCard>>({});
  /** Pedem a escolha de cards: para espaços novos ou para trocar o do espaço selecionado. */
  readonly slotsWanted = output<'new' | 'swap'>();
  /** Quem usa sabe levar a marca d'água a outros modelos. */
  readonly canSpread = input(false);
  readonly watermarkSpread = output<Watermark>();
  readonly watermark = signal<Watermark | null>(null);
  readonly marking = signal(false);
  private watermarkArt: { src: string; image: HTMLImageElement | null } | null = null;
  readonly isAlbum = computed(() => this.templateCode() === ALBUM_TEMPLATE);

  /** Fontes que só este modelo usa, além das de todos. */
  private readonly ownFonts = computed<FontCuts>(() => this.isAlbum() ? ALBUM_FONTS : this.templateCode().startsWith('lojarl_') ? LOJARL_FONTS : {});

  readonly dirty = signal(false);
  readonly zoom = signal(100);
  readonly preview = signal(false);
  private readonly installedFonts = signal([FREE_FONT]);
  readonly fonts = computed(() => [...Object.keys(this.ownFonts()), ...this.installedFonts()]);
  readonly uploading = signal(false);
  readonly picking = signal(false);
  readonly resizing = signal(false);
  readonly presets = SIZE_PRESETS;
  readonly mosaicSettings = MOSAIC_SETTINGS;
  size = { ...CARD, keepRatio: true, mode: 'scale' as 'scale' | 'area' };
  private readonly ready = signal(false);
  /** O Fabric altera os próprios objetos, então a tela é recalculada a cada mudança desta contagem. */
  private readonly revision = signal(0);
  /** Camadas ocultadas no olho. A visibilidade do Fabric depende também da raridade em exibição. */
  private readonly hidden = new WeakSet<EditorObject>();
  /** Tamanho de letra do modelo: na tela, um texto maior que o espaço aparece com a letra menor, como na imagem final. */
  private readonly letterSize = new WeakMap<EditorObject, number>();
  private readonly slotArt = new Map<string, HTMLImageElement | null>();
  private canvas!: Canvas;
  private lastLoad = 0;

  readonly layers = computed(() => {
    this.revision();
    if (!this.ready()) return [];
    const active = this.canvas.getActiveObject();
    return (this.canvas.getObjects() as EditorObject[]).filter((object) => this.isInRarity(object)).map((object) => ({
      object, name: this.slotCard(object)?.name ?? (object.customName || 'Camada'), kind: kindOf(object), visible: !this.hidden.has(object), locked: !object.selectable, selected: object === active,
    })).reverse();
  });
  readonly selected = computed(() => {
    this.revision();
    const object = this.ready() ? this.activeObject() : undefined;
    if (!object || this.canvas.getActiveObjects().length !== 1) return null;
    const text = object as unknown as Textbox;
    return {
      kind: kindOf(object),
      isBackground: object.customType === 'background_layer',
      isImageSlot: isImage(object) || object.customType === 'background_layer' || object.customType === 'static_image' || object.customType === 'dynamic_image',
      name: object.customName ?? '', field: object.bindField ?? '', fit: imageFitOf(object), mosaic: object.mosaicTheme ?? {}, showFor: object.showFor ?? [],
      isSlot: object.customType === 'card_slot', card: this.slotCard(object), cardCode: object.cardCode ?? '', maxLines: object.maxLines ?? null, isBold: text.fontWeight === 'bold',
      isSupport: SUPPORT_FIELDS.includes(object.bindField ?? ''), supportMode: object.supportMode ?? 'first', supportCode: object.supportCode ?? '',
      left: Math.round(object.left), top: Math.round(object.top), width: Math.round(object.getScaledWidth()), height: Math.round(object.getScaledHeight()),
      angle: Math.round(object.angle), opacity: object.opacity, strokeWidth: object.strokeWidth, radius: (object as unknown as Rect).rx ?? 0,
      fill: typeof object.fill === 'string' ? object.fill : '#ffffff', stroke: typeof object.stroke === 'string' ? object.stroke : '',
      text: text.text ?? '', fontFamily: text.fontFamily, fontSize: this.letterSize.get(object) ?? text.fontSize, textAlign: text.textAlign, lineHeight: text.lineHeight,
    };
  });

  readonly textFields = computed(() => textFieldsFor(this.templateCode()));
  readonly imageFields = computed(() => imageFieldsFor(this.templateCode()));
  readonly rarities = computed(() => raritiesFor(this.templateCode()));
  readonly positions = [
    { id: 'tl', label: 'Alto, à esquerda' }, { id: 'tc', label: 'Alto, no centro' }, { id: 'tr', label: 'Alto, à direita' },
    { id: 'ml', label: 'Meio, à esquerda' }, { id: 'mc', label: 'Centro do card' }, { id: 'mr', label: 'Meio, à direita' },
    { id: 'bl', label: 'Base, à esquerda' }, { id: 'bc', label: 'Base, no centro' }, { id: 'br', label: 'Base, à direita' }];
  readonly kindIcon: Record<Kind, LucideIconInput> = { text: Type, image: ImageIcon, shape: Shapes };
  readonly Type = Type;
  readonly ImageIcon = ImageIcon;
  readonly Images = Images;
  readonly Shapes = Shapes;
  readonly Stamp = Stamp;
  readonly PaintBucket = PaintBucket;
  readonly Copy = Copy;
  readonly Trash2 = Trash2;
  readonly Maximize = Maximize;
  readonly Play = Play;
  readonly Eye = Eye;
  readonly EyeOff = EyeOff;
  readonly Lock = Lock;
  readonly Unlock = Unlock;
  readonly ArrowUp = ArrowUp;
  readonly IdCard = IdCard;
  readonly Flip = Flip;
  readonly ArrowDown = ArrowDown;

  constructor() {
    const resize = new ResizeObserver(() => this.fit());
    effect(() => {
      const template = this.template();
      // Mudar o tamanho não recarrega o modelo: `applySize` ajusta o que está na tela.
      if (this.ready()) untracked(() => void this.load(template, this.dimensions()));
    });
    effect(() => {
      this.samples();
      if (this.ready()) untracked(() => void this.redrawFields());
    });
    effect(() => {
      this.rarity();
      if (this.ready()) untracked(() => this.showRarity());
    });
    effect(() => {
      this.texts();
      if (this.ready()) untracked(() => this.writeTexts());
    });
    effect(() => {
      const cards = Object.values(this.slotCards());
      if (this.ready()) untracked(() => void this.loadSlotArt(cards));
    });
    effect(() => { if (this.ready()) resize.observe(this.stage().nativeElement); });
    inject(DestroyRef).onDestroy(() => {
      resize.disconnect();
      this.lastLoad++;
      void this.canvas?.dispose();
    });
  }

  async ngAfterViewInit() {
    // O Fabric mede o texto ao criar o objeto: a fonte precisa estar carregada antes.
    const [, burbank] = await Promise.all([
      document.fonts.load(`20px "${FREE_FONT}"`).catch(() => []), document.fonts.load(`20px "${BURBANK}"`).catch(() => [])]);
    if (burbank.length) this.installedFonts.set([BURBANK, FREE_FONT]);
    // Todas, porque a tela de modelos troca de modelo sem criar outro editor.
    const cuts = Object.entries({ ...ALBUM_FONTS, ...LOJARL_FONTS }).map(([family, { fontWeight, fontStyle }]) => `${fontStyle} ${fontWeight} 20px "${family}"`);
    await Promise.all([...cuts, 'bold 20px Lato'].map((font) => document.fonts.load(font.trim()).catch(() => [])));
    this.canvas = new Canvas(this.canvasElement().nativeElement, { ...this.dimensions(), preserveObjectStacking: true });
    // Escolher uma camada volta aos ajustes dela.
    const chosen = () => { this.marking.set(false); this.refresh(); };
    this.canvas.on('selection:created', chosen);
    this.canvas.on('selection:updated', chosen);
    this.canvas.on('selection:cleared', () => this.refresh());
    this.canvas.on('text:changed', () => this.changed());
    this.canvas.on('object:modified', ({ target }) => void this.normalize(target as EditorObject));
    this.canvas.on('after:render', ({ ctx }) => this.stampWatermark(ctx));
    this.ready.set(true);
  }

  /** A marca d'água é desenhada por cima, como no worker, e não é uma camada. */
  private stampWatermark(context: CanvasRenderingContext2D) {
    const mark = this.watermark();
    if (!mark?.isEnabled) return;
    const { width, height } = this.dimensions();
    const scale = context.canvas.width / width;
    context.save();
    context.setTransform(scale, 0, 0, scale, 0, 0);
    drawWatermark(context, width, height, mark, this.watermarkArt?.src === mark.src ? this.watermarkArt.image : null);
    context.restore();
  }

  openWatermark() {
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.marking.set(true);
    this.refresh();
  }

  async setWatermark(mark: Watermark | null, isChange = true) {
    this.watermark.set(mark);
    if (isChange) this.changed();
    if (!mark?.src || this.watermarkArt?.src === mark.src) return;
    this.watermarkArt = { src: mark.src, image: null };
    const image = await loadArt(referenceUrl(mark.src));
    if (this.watermarkArt.src !== mark.src) return;
    this.watermarkArt = { src: mark.src, image };
    this.canvas.requestRenderAll();
  }

  /** JSON pronto para virar uma versão do modelo. */
  exportCanvas(): CardCanvas {
    this.canvas.discardActiveObject(); // Objetos em seleção múltipla guardam posição relativa a ela.
    const objects = this.canvas.getObjects() as EditorObject[];
    for (const object of objects) {
      object.visible = !this.hidden.has(object);
      const size = this.letterSize.get(object);
      if (size) (object as unknown as Textbox).set({ fontSize: size });
    }
    const content = toTemplate(this.canvas.toObject(CUSTOM_PROPERTIES) as CardCanvas);
    this.writeTexts();
    this.showRarity();
    const mark = this.watermark();
    // Sem texto ou sem imagem não há o que desenhar: fica guardada, desligada.
    if (mark) content['watermark'] = { ...mark, isEnabled: mark.isEnabled && isReady(mark) };
    else delete content['watermark'];
    return content;
  }

  private isInRarity(object: EditorObject) { return !this.rarities().length || showsFor(object, this.rarity()); }

  /** Deixa na tela só as camadas da raridade escolhida. */
  private showRarity() {
    for (const object of this.canvas.getObjects() as EditorObject[]) object.visible = !this.hidden.has(object) && this.isInRarity(object);
    const active = this.activeObject();
    if (active && !this.isInRarity(active)) this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.refresh();
  }

  /** Sem nenhuma raridade marcada, a camada volta a aparecer em todas. */
  toggleRarity(value: string, checked: boolean) {
    const object = this.activeObject();
    if (!object) return;
    const chosen = (object.showFor ?? []).filter((item) => item !== value).concat(checked ? value : []);
    object.set({ showFor: chosen.length ? chosen : undefined } as object);
    // Continua na tela para poder marcar outras; some ao trocar a raridade em exibição.
    this.changed();
  }

  /** Modo da camada do código de apoiador. O texto da tela é só a amostra: quem escreve o código é a API. */
  setSupport(mode: SupportMode, code?: string) {
    const object = this.activeObject();
    if (!object) return;
    const fixed = mode === 'fixed' ? code || object.supportCode || this.supportCodes()[0]?.code : undefined;
    object.set({ supportMode: mode === 'first' ? undefined : mode, supportCode: fixed } as object);
    if (fixed) (object as unknown as Textbox).set({ text: fixed.toUpperCase() });
    this.changed();
  }

  // Páginas de álbum ----------------------------------------------------------------------------------------------
  private slotCard(object: EditorObject): SlotCard | null {
    return object.customType === 'card_slot' ? this.slotCards()[(object.cardCode ?? '').toLowerCase()] ?? { code: object.cardCode ?? '', name: object.cardCode || 'Espaço sem card', imageUrl: null } : null;
  }

  /** Escreve os textos do formulário com a mesma conta do worker (`fitText` em image-worker/src/card.ts). */
  private writeTexts() {
    if (!this.isAlbum()) return;
    for (const object of this.canvas.getObjects() as EditorObject[]) {
      const value = object.bindField ? this.texts()[object.bindField] : undefined;
      if (!(object instanceof Textbox) || value === undefined) continue;
      const design = this.letterSize.get(object) ?? object.fontSize;
      this.letterSize.set(object, design);
      const { width } = object;
      const limited = object as EditorObject;
      limited.maxLines ??= Math.max(1, object.textLines.length);
      object.set({ text: value, editable: false });
      for (let size = design; size > design * 0.4; size -= 1) {
        object.set({ fontSize: size, width });
        object.initDimensions();
        if (object.textLines.length <= limited.maxLines && object.width <= width) break;
      }
      object.setCoords();
    }
    this.canvas.requestRenderAll();
    this.refresh();
  }

  private async loadSlotArt(cards: SlotCard[]) {
    const waiting = cards.filter((card) => !this.slotArt.has(card.code.toLowerCase()));
    await Promise.all(waiting.map(async ({ code, imageUrl }) => this.slotArt.set(code.toLowerCase(), imageUrl ? await loadArt(imageUrl) : null)));
    this.canvas.requestRenderAll();
    this.refresh();
  }

  /** O card aparece só na tela, dentro do espaço: na imagem salva fica a moldura vazia, e o site põe o card de cada pessoa. */
  private prepareSlot(object: EditorObject) {
    if (object.customType !== 'card_slot') return;
    object.set({ objectCaching: false, strokeUniform: true });
    object.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
    const drawing = object as unknown as { _render(context: CanvasRenderingContext2D): void };
    drawing._render = (context) => {
      Object.getPrototypeOf(object)._render.call(object, context);
      const card = this.slotCard(object);
      const { width, height } = object;
      const art = this.slotArt.get((object.cardCode ?? '').toLowerCase());
      context.save();
      context.shadowColor = 'transparent';
      context.beginPath();
      context.rect(-width / 2, -height / 2, width, height);
      context.clip();
      if (art) {
        const scale = Math.max(width / art.naturalWidth, height / art.naturalHeight);
        context.globalAlpha *= 0.85;
        context.drawImage(art, -art.naturalWidth * scale / 2, -height / 2, art.naturalWidth * scale, art.naturalHeight * scale);
      }
      context.fillStyle = 'rgba(8,12,28,.8)';
      context.fillRect(-width / 2, height / 2 - 34, width, 34);
      context.fillStyle = card?.name === object.cardCode ? '#fca5a5' : '#ffffff';
      context.font = `${Math.min(18, width / 11)}px Lato, sans-serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(card?.name ?? '', 0, height / 2 - 16, width - 12);
      context.restore();
    };
  }

  /** Um espaço por card, em linhas no meio da página, do tamanho dos que já existem. */
  addSlots(cards: SlotCard[]) {
    const like = (this.canvas.getObjects() as EditorObject[]).find((object) => object.customType === 'card_slot');
    const width = Math.round(like?.getScaledWidth() ?? 220);
    const height = Math.round(width / SLOT_RATIO);
    for (const [index, place] of slotGrid(cards.length, this.dimensions(), width).entries()) {
      const slot = new Rect({ ...place, originX: 'center', originY: 'center', width, height, fill: new Gradient(slotFill(width, height)), stroke: 'rgba(247,246,230,.85)', strokeWidth: 3, rx: 11, ry: 11,
        shadow: new Shadow({ color: 'rgba(2,10,32,.4)', blur: 15, offsetX: 0, offsetY: 4 }) });
      this.add(slot, { customName: 'Card', customType: 'card_slot', bindField: null, cardCode: cards[index].code });
    }
  }

  /** Troca o card do espaço selecionado, sem mudar o lugar. */
  setSlotCard(card: SlotCard) { this.change('cardCode', card.code); }

  /** A altura acompanha: o card do site tem uma proporção só. */
  resizeSlot(width: number | null, object = this.activeObject()) {
    if (!object || !width || width < 60 || width > 900) return;
    const height = Math.round(width / SLOT_RATIO);
    object.set({ width, height, scaleX: 1, scaleY: 1, ...(object.fill instanceof Gradient ? { fill: new Gradient(slotFill(width, height)) } : {}) });
    object.setCoords();
    this.changed();
  }

  sameSizeSlots() {
    const width = Math.round(this.activeObject()?.getScaledWidth() ?? 0);
    for (const object of this.canvas.getObjects() as EditorObject[]) if (object.customType === 'card_slot') this.resizeSlot(width, object);
  }

  private activeObject() { return this.canvas.getActiveObject() as EditorObject | undefined; }

  private refresh() { this.revision.update((value) => value + 1); }

  private changed() {
    this.canvas.requestRenderAll();
    this.dirty.set(true);
    this.refresh();
  }

  private newTextFont() {
    if (this.isAlbum()) return { fontFamily: 'Lato' };
    const family = Object.keys(this.ownFonts())[0];
    return family ? { fontFamily: family, ...this.ownFonts()[family] } : { fontFamily: this.fonts()[0] };
  }

  private center() {
    const size = this.dimensions();
    return { left: size.width / 2, top: size.height / 2, originX: 'center' as const, originY: 'center' as const };
  }

  private async load(template: CardCanvas | null, size: CanvasSize = this.dimensions()) {
    const current = ++this.lastLoad;
    const content = template && await fromTemplate(template, async (node, width, height) => (await this.drawField(node, width, height)).toDataURL(), size);
    if (current !== this.lastLoad) return;
    this.canvas.clear();
    void this.setWatermark((template?.['watermark'] as Watermark | undefined) ?? null, false);
    if (content) {
      await this.canvas.loadFromJSON(content).catch(() => toast('error', 'O navegador não conseguiu abrir este modelo.'));
      if (current !== this.lastLoad) return;
      for (const object of this.canvas.getObjects() as EditorObject[]) {
        if (!object.visible) this.hidden.add(object);
        this.prepareSlot(object);
      }
      this.writeTexts();
    }
    this.showRarity();
    this.fit();
    this.refresh();
    this.dirty.set(false);
  }

  /** Arte de exemplo de um campo, na caixa que ele ocupa. Sem arte, mostra o nome do campo. */
  private async drawField(node: CardNode, width: number, height: number): Promise<HTMLCanvasElement> {
    const element = document.createElement('canvas');
    element.width = Math.max(1, Math.round(width));
    element.height = Math.max(1, Math.round(height));
    const context = element.getContext('2d')!;
    if (node.bindField === 'mosaic.grid' && this.templateCode() === 'lojarl_shop') {
      drawShopSample(context, element.width, element.height);
      return element;
    }
    if (node.bindField === 'mosaic.grid' && this.templateCode().startsWith('lojafn_')) {
      drawFortniteShopSample(context, element.width, element.height, this.templateCode() === 'lojafn_previsao');
      return element;
    }
    if (node.bindField === 'mosaic.grid') {
      context.fillStyle = 'rgba(139, 92, 246, 0.14)';
      context.fillRect(0, 0, element.width, element.height);
      context.strokeStyle = 'rgba(168, 85, 247, 0.85)';
      context.lineWidth = 3;
      context.setLineDash([12, 8]);
      context.strokeRect(2, 2, Math.max(1, element.width - 4), Math.max(1, element.height - 4));
      context.setLineDash([]);
      const pad = 18;
      const bandGap = 14;
      const bandHeight = Math.max(40, (element.height - pad * 2 - bandGap) / 2);
      const colors = ['#1E90FF', '#FFD700'];
      const labels = ['BÁSICO · 4/6', 'DOURADO · 3/6'];
      colors.forEach((color, bandIdx) => {
        const by = pad + bandIdx * (bandHeight + bandGap);
        context.fillStyle = `${color}28`;
        context.strokeStyle = `${color}aa`;
        context.lineWidth = 2;
        context.fillRect(pad, by, element.width - pad * 2, bandHeight);
        context.strokeRect(pad, by, element.width - pad * 2, bandHeight);
        context.fillStyle = '#ffffff';
        context.font = `bold ${Math.max(12, Math.min(20, Math.round(bandHeight * 0.16)))}px sans-serif`;
        context.textAlign = 'left';
        context.fillText(labels[bandIdx], pad + 14, by + bandHeight / 2 + 6);
        const infoW = Math.min(180, element.width * 0.24);
        const cols = 6;
        const gap = 10;
        const cardAreaW = element.width - pad * 2 - infoW - 14;
        const cardSize = Math.max(16, Math.min(bandHeight - 20, (cardAreaW - gap * (cols - 1)) / cols));
        for (let i = 0; i < cols; i++) {
          const cx = pad + infoW + i * (cardSize + gap);
          const cy = by + (bandHeight - cardSize) / 2;
          context.fillStyle = i < 4 ? `${color}45` : 'rgba(20, 20, 42, 0.7)';
          context.strokeStyle = i < 4 ? color : '#334155';
          context.lineWidth = 1.5;
          context.fillRect(cx, cy, cardSize, cardSize);
          context.strokeRect(cx, cy, cardSize, cardSize);
        }
      });
      context.fillStyle = 'rgba(11, 7, 22, 0.85)';
      const badgeW = Math.min(element.width - 20, 340);
      context.fillRect((element.width - badgeW) / 2, element.height / 2 - 18, badgeW, 36);
      context.fillStyle = '#e9d5ff';
      context.font = 'bold 14px sans-serif';
      context.textAlign = 'center';
      context.fillText('ÁREA DOS ELEMENTAIS (MOSAICO)', element.width / 2, element.height / 2 + 5);
      return element;
    }
    const url = this.samples()[node.bindField!];
    const art = url ? await loadArt(url) : null;
    if (art) {
      // Igual ao worker: o ajuste vale dentro da caixa, e as margens transparentes da arte não contam (o fundo usa a arte inteira).
      const area = node.customType === 'background_layer'
        ? { x: 0, y: 0, width: art.naturalWidth, height: art.naturalHeight } : artArea(art);
      const { source, target } = fitArt(imageFitOf(node), element, area);
      context.drawImage(art, source.x, source.y, source.width, source.height, target.x, target.y, target.width, target.height);
      return element;
    }
    context.fillStyle = node.bindField?.includes('background') || node.bindField?.includes('cover') ? '#1e1b4b' : 'rgba(139, 92, 246, 0.25)';
    context.fillRect(0, 0, element.width, element.height);
    context.fillStyle = '#c4b5fd';
    context.font = `${Math.min(28, element.width / 10)}px sans-serif`;
    context.textAlign = 'center';
    context.fillText(this.imageFields().find((field) => field.value === node.bindField)?.label ?? node.customName ?? '', element.width / 2, element.height / 2);
    return element;
  }

  private async redrawField(object: EditorImage) {
    const box = imageBox(nodeOf(object), this.dimensions());
    object.setElement(await this.drawField(nodeOf(object), box.width, box.height));
    object.set(box as object);
    object.setCoords();
  }

  private async redrawFields() {
    for (const object of this.canvas.getObjects() as EditorObject[]) if (isImage(object) && object.bindField) await this.redrawField(object);
    this.canvas.requestRenderAll();
  }

  /** Redimensionar deixa uma escala no objeto; aqui ela vira tamanho de letra ou de caixa. */
  private async normalize(object: EditorObject) {
    if (object.customType === 'card_slot' && object.scaleX !== 1) this.resizeSlot(Math.round(object.getScaledWidth()), object);
    else if (object instanceof Textbox && (object.scaleX !== 1 || object.scaleY !== 1)) {
      const design = this.letterSize.get(object);
      if (design) this.letterSize.set(object, Math.max(4, Math.round(design * object.scaleY)));
      object.set({ fontSize: Math.max(4, Math.round(object.fontSize * object.scaleY)), width: object.width * object.scaleX, scaleX: 1, scaleY: 1 });
      object.initDimensions();
      object.setCoords();
      if (design) this.writeTexts();
    } else if (isImage(object) && object.bindField) await this.redrawField(object);
    this.changed();
  }

  private add(object: FabricObject, properties: Partial<CardNode>, toBack = false) {
    object.set(properties as object);
    this.prepareSlot(object as EditorObject);
    this.canvas.add(object);
    if (toBack) this.canvas.sendObjectToBack(object);
    this.canvas.setActiveObject(object);
    this.changed();
  }

  private async fieldImage(field: string, box: { width: number; height: number }, properties: Partial<CardNode>) {
    const node: CardNode = { ...properties, bindField: field };
    return new FabricImage(await this.drawField(node, box.width, box.height), { ...this.center(), ...node } as object);
  }

  addText() {
    this.add(new Textbox('Novo texto', { ...this.center(), width: 400, fill: '#ffffff', ...this.newTextFont(), fontSize: 48, textAlign: 'center' }), { customName: 'Texto', customType: 'static_text' });
  }

  async addImage() {
    const firstField = this.imageFields()[0];
    if (firstField) {
      const isMosaicGrid = firstField.value === 'mosaic.grid';
      const box = isMosaicGrid ? { width: Math.round(this.dimensions().width * 0.88), height: Math.round(this.dimensions().height * 0.68) } : { width: 400, height: 400 };
      this.add(await this.fieldImage(firstField.value, box, isMosaicGrid ? { customType: 'mosaic_grid' } : {}), { customName: firstField.label, customType: isMosaicGrid ? 'mosaic_grid' : 'dynamic_image' });
    } else {
      this.add(new Rect({ ...this.center(), width: 400, height: 400, fill: '#1f1147', strokeWidth: 0 }), { customName: 'Imagem fixa', customType: 'static_image', bindField: null });
    }
  }

  addShape() {
    this.add(new Rect({ ...this.center(), width: 300, height: 160, fill: '#1f1147', stroke: '#8b5cf6', strokeWidth: 4, rx: 12, ry: 12 }), { customName: 'Forma', customType: 'static_shape' });
  }

  async selectBackground() {
    const current = (this.canvas.getObjects() as EditorObject[]).find((object) => object.customType === 'background_layer');
    if (current) return this.select(current);
    const size = this.dimensions();
    const bgField = this.imageFields().find((item) => item.value.includes('background') || item.value.includes('cover'));
    if (bgField) {
      this.add(await this.fieldImage(bgField.value, size, { customType: 'background_layer' }), { customName: 'Fundo', customType: 'background_layer' }, true);
    } else {
      this.add(new Rect({ ...this.center(), ...size, fill: '#120826', strokeWidth: 0 }), { customName: 'Fundo', customType: 'background_layer', bindField: null }, true);
    }
  }

  change(property: string, value: unknown) {
    const object = this.activeObject();
    if (!object) return;
    if (['left', 'top', 'angle', 'opacity', 'strokeWidth', 'fontSize', 'lineHeight', 'rx'].includes(property)) {
      if (value === null || value === '' || !Number.isFinite(Number(value)) || (property === 'fontSize' && Number(value) < 4)) return;
      value = Number(value);
    }
    if (property === 'fontSize' && this.letterSize.has(object)) this.letterSize.set(object, Number(value));
    if (property === 'fontFamily' && Object.keys(this.ownFonts()).length) object.set((this.ownFonts()[String(value)] ?? { fontWeight: 'normal', fontStyle: '' }) as object);
    object.set((property === 'rx' ? { rx: value, ry: value } : { [property]: value }) as object);
    if (object instanceof Textbox) object.initDimensions();
    object.setCoords();
    if (this.letterSize.has(object)) this.writeTexts();
    this.changed();
  }

  flip() { this.change('flipX', !this.activeObject()?.flipX); }

  /** Liga a camada a um campo do elemental, ou solta quando `field` é vazio. */
  async setField(field: string) {
    const object = this.activeObject();
    if (!object) return;
    if (object instanceof Textbox) {
      const sample = this.textFields().find((item) => item.value === field)?.sample;
      object.set({ bindField: field || null, ...(sample ? { text: sample } : {}) } as object);
      object.initDimensions();
      if (this.isAlbum()) {
        // Um texto solto fica com o tamanho do modelo; ligado de novo, conta as linhas que ocupa agora.
        const size = this.letterSize.get(object);
        if (size) object.set({ fontSize: size, editable: true });
        this.letterSize.delete(object);
        (object as EditorObject).maxLines = undefined;
        this.writeTexts();
      }
      return this.changed();
    }
    const box = { width: object.getScaledWidth(), height: object.getScaledHeight() };
    // Sem campo e sem arquivo ainda não há imagem: fica uma caixa lisa até o envio.
    if (!field) return this.replace(new Rect({ ...box, fill: '#1f1147', strokeWidth: 0 }), null);
    this.replace(await this.fieldImage(field, box, { customType: object.customType, imageFit: object.imageFit }), field);
  }

  async setFit(fit: ImageFit) {
    const object = this.activeObject();
    if (!isImage(object)) return;
    object.set({ imageFit: fit } as object);
    if (object.bindField) await this.redrawField(object);
    else if (fit !== 'livre') {
      const place = placeArt(fit, this.dimensions(), object);
      object.set({ ...this.center(), scaleX: place.width / object.width, scaleY: place.height / object.height });
      object.setCoords();
    }
    this.changed();
  }

  openResize() {
    this.size = { ...this.dimensions(), keepRatio: true, mode: 'scale' };
    this.resizing.set(true);
  }

  choosePreset(index: string) {
    const preset = SIZE_PRESETS[Number(index)];
    if (index !== '' && preset) this.size = { ...this.size, width: preset.width, height: preset.height, keepRatio: false };
  }

  changeSide(side: 'width' | 'height', value: number | null) {
    this.size[side] = value ?? 0;
    const { width, height } = this.dimensions();
    if (!this.size.keepRatio || !value) return;
    if (side === 'width') this.size.height = Math.round((value * height) / width);
    else this.size.width = Math.round((value * width) / height);
  }

  get canResize() { return [this.size.width, this.size.height].every((side) => Number.isInteger(side) && side >= 100 && side <= 4096); }

  async applySize() {
    if (!this.canResize) return;
    const size = { width: this.size.width, height: this.size.height };
    const { factor, x, y } = resizePlan(this.dimensions(), size, this.size.mode);
    this.canvas.discardActiveObject();
    this.dimensions.set(size);
    for (const object of this.canvas.getObjects() as EditorObject[]) {
      if (object.customType === 'background_layer' && !isImage(object)) {
        object.set({ ...this.center(), ...size, scaleX: 1, scaleY: 1 });
      } else if (isImage(object) && !object.bindField && imageFitOf(object) !== 'livre') {
        const place = placeArt(imageFitOf(object), size, object);
        object.set({ ...this.center(), scaleX: place.width / object.width, scaleY: place.height / object.height });
      } else {
        object.set({ left: object.left * factor + x, top: object.top * factor + y });
        if (object instanceof Textbox) {
          object.set({ fontSize: Math.max(4, Math.round(object.fontSize * factor)), width: object.width * factor });
          object.initDimensions();
        } else object.set({ scaleX: object.scaleX * factor, scaleY: object.scaleY * factor });
        if (isImage(object) && object.bindField) await this.redrawField(object);
      }
      object.setCoords();
    }
    this.resizing.set(false);
    this.fit();
    this.changed();
  }

  /** Vazio volta a herdar o valor da temporada ou do bot. */
  setMosaic(key: keyof MosaicOverrides, value: number | boolean | null) {
    const object = this.activeObject();
    if (!object) return;
    const theme: Record<string, unknown> = { ...object.mosaicTheme };
    delete theme[key];
    if (value !== null && value !== false) theme[key] = value;
    object.set({ mosaicTheme: Object.keys(theme).length ? theme : undefined } as object);
    this.changed();
  }

  setColumns(mode: string) {
    this.setMosaic('autoColumns', mode === 'auto');
    this.setMosaic('maxColumns', mode === 'fixed' ? 6 : null);
  }

  async upload(event: Event) {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    const object = this.activeObject();
    if (!file || !object) return;
    this.uploading.set(true);
    const asset = await request(this.assets.uploadRenderAsset(file));
    this.uploading.set(false);
    if (asset) await this.useAsset(asset.reference, object);
  }

  async pick(reference: string) {
    this.picking.set(false);
    const object = this.activeObject();
    if (object) await this.useAsset(reference, object);
  }

  private async useAsset(reference: string, object: EditorObject) {
    if (!this.canvas.getObjects().includes(object)) return;
    const image = await FabricImage.fromURL(referenceUrl(reference), { crossOrigin: 'anonymous' }).catch(() => null);
    if (!image) return toast('error', 'Não foi possível abrir a imagem.');
    if (!this.canvas.getObjects().includes(object)) return;
    image.set({ flipX: object.flipX });
    const place = object.customType === 'background_layer' ? placeArt('cover', this.dimensions(), image)
      : placeArt('contain', { width: object.getScaledWidth(), height: object.getScaledHeight() }, image);
    image.set({ scaleX: place.width / image.width, scaleY: place.height / image.height, assetReference: reference } as object);
    this.canvas.setActiveObject(object);
    this.replace(image, null);
  }

  /** Troca o objeto selecionado por outro no mesmo lugar e na mesma camada. */
  private replace(object: FabricObject, field: string | null) {
    const current = this.activeObject()!;
    const index = this.canvas.getObjects().indexOf(current);
    const isBackground = current.customType === 'background_layer';
    const center = current.getCenterPoint();
    object.set({
      ...this.center(), ...(isBackground ? {} : { left: center.x, top: center.y }), angle: current.angle, opacity: current.opacity, customName: current.customName, bindField: field, imageFit: current.imageFit, showFor: current.showFor,
      customType: isBackground ? 'background_layer' : field ? 'dynamic_image' : 'static_image',
    } as object);
    this.canvas.remove(current);
    this.canvas.insertAt(index, object);
    this.canvas.setActiveObject(object);
    this.changed();
  }

  align(position: string) {
    const object = this.activeObject();
    if (!object) return;
    const box = object.getBoundingRect();
    const size = this.dimensions();
    const spare = { x: size.width - box.width, y: size.height - box.height };
    const x = { l: 0, c: spare.x / 2, r: spare.x }[position[1]]!;
    const y = { t: 0, m: spare.y / 2, b: spare.y }[position[0]]!;
    object.set({ left: object.left + x - box.left, top: object.top + y - box.top });
    object.setCoords();
    this.changed();
  }

  select(object: EditorObject) {
    if (this.preview() || !object.selectable) return;
    this.canvas.setActiveObject(object);
    this.canvas.requestRenderAll();
    this.refresh();
  }

  move(object: EditorObject, up: boolean) {
    if (up) this.canvas.bringObjectForward(object);
    else this.canvas.sendObjectBackwards(object);
    this.changed();
  }

  toggleVisible(object: EditorObject) {
    if (!this.hidden.delete(object)) this.hidden.add(object);
    object.set({ visible: !this.hidden.has(object) });
    this.changed();
  }

  /** Vale só enquanto o modelo está aberto: evita arrastar o fundo sem querer. */
  toggleLock(object: EditorObject) {
    const locked = !object.selectable;
    object.set({ selectable: locked, evented: locked });
    if (!locked && this.activeObject() === object) this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.refresh();
  }

  remove() {
    const objects = this.canvas.getActiveObjects();
    this.canvas.discardActiveObject();
    this.canvas.remove(...objects);
    this.changed();
  }

  async duplicate() {
    const object = this.activeObject();
    if (object) this.add(await object.clone(CUSTOM_PROPERTIES), { left: object.left + 20, top: object.top + 20 });
  }

  togglePreview() {
    const preview = !this.preview();
    this.canvas.discardActiveObject();
    this.canvas.selection = !preview;
    this.canvas.skipTargetFind = preview;
    this.canvas.requestRenderAll();
    this.preview.set(preview);
  }

  fit() {
    const { clientWidth, clientHeight } = this.stage().nativeElement;
    const size = this.dimensions();
    this.setZoom(Math.floor(Math.min((clientWidth - 48) / size.width, (clientHeight - 48) / size.height) * 100));
  }

  setZoom(percent: number) {
    const zoom = Math.min(200, Math.max(20, percent));
    const size = this.dimensions();
    this.zoom.set(zoom);
    this.canvas.setZoom(zoom / 100);
    this.canvas.setDimensions({ width: size.width * zoom / 100, height: size.height * zoom / 100 });
  }

  onKey(event: KeyboardEvent) {
    const active = this.ready() ? this.activeObject() : undefined;
    // Apagar dentro de um campo ou de um texto em edição não pode excluir a camada.
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement).tagName) || (active instanceof Textbox && active.isEditing);
    if (!active || typing || this.preview() || this.picking() || this.resizing()) return;
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (event.key === 'Delete' || event.key === 'Backspace') this.remove();
    else if (moves[event.key]) {
      active.set({ left: active.left + moves[event.key][0], top: active.top + moves[event.key][1] });
      active.setCoords();
      this.changed();
    } else return;
    event.preventDefault();
  }
}

/** Com `anonymous`, o canvas continua podendo ser exportado depois de receber a imagem da API. */
const artAreas = new WeakMap<HTMLImageElement, ArtArea>();

/** Parte visível da arte de exemplo. Se o navegador não deixar ler os pixels, vale a imagem inteira. */
function artArea(art: HTMLImageElement): ArtArea {
  const known = artAreas.get(art);
  if (known) return known;
  const whole = { x: 0, y: 0, width: art.naturalWidth, height: art.naturalHeight };
  let area = whole;
  try {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [art.naturalWidth, art.naturalHeight];
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context) {
      context.drawImage(art, 0, 0);
      area = visibleArea(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    }
  } catch {
    area = whole;
  }
  artAreas.set(art, area);
  return area;
}

function loadArt(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
