import { AfterViewInit, Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Canvas, FabricImage, FabricObject, Rect, Textbox } from 'fabric';
import {
  ArrowDown, ArrowUp, Copy, Eye, EyeOff, Image as ImageIcon, Lock, LucideAngularModule, LucideIconData, Maximize, PaintBucket, Play, Shapes, Trash2, Type, Unlock,
} from 'lucide-angular';
import { RenderTemplatesService } from '../../../core/api/generated';
import { request, toast } from '../../utils/feedback';
import { CARD, CardCanvas, CardNode, CUSTOM_PROPERTIES, fromTemplate, IMAGE_FIELDS, imageBox, ImageFit, imageFitOf, placeArt, referenceUrl, TEXT_FIELDS, toTemplate } from './card-canvas';

/** Objeto do Fabric com as propriedades que o editor acrescenta. */
type EditorObject = FabricObject & Pick<CardNode, 'bindField' | 'customType' | 'customName' | 'imageFit' | 'assetReference'>;
type EditorImage = FabricImage & EditorObject;
type Kind = 'text' | 'image' | 'shape';
const DEFAULT_FONT = 'Lilita One';
const CENTER = { left: CARD.width / 2, top: CARD.height / 2, originX: 'center' as const, originY: 'center' as const };

const isImage = (object: unknown): object is EditorImage => object instanceof FabricImage;
const kindOf = (object: EditorObject): Kind => isImage(object) ? 'image' : object instanceof Textbox ? 'text' : 'shape';
const nodeOf = (object: EditorImage): CardNode => ({
  bindField: object.bindField, customType: object.customType, imageFit: object.imageFit, width: object.width, height: object.height, scaleX: object.scaleX, scaleY: object.scaleY,
});

/** Editor do card. Cuida só do desenho: quem usa busca, salva e publica as versões. */
@Component({
  selector: 'app-fabric-editor',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './fabric-editor.html',
  host: { class: 'flex-1 flex min-h-0 overflow-hidden', '(document:keydown)': 'onKey($event)' },
})
export class FabricEditorComponent implements AfterViewInit {
  private readonly assets = inject(RenderTemplatesService);
  private readonly canvasElement = viewChild.required<ElementRef<HTMLCanvasElement>>('canvasElement');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  readonly template = input.required<CardCanvas | null>();
  /** Artes reais para visualizar os campos de imagem. */
  readonly samples = input<Record<string, string | null>>({});

  readonly dirty = signal(false);
  readonly zoom = signal(100);
  readonly preview = signal(false);
  readonly fonts = signal([DEFAULT_FONT]);
  readonly uploading = signal(false);
  private readonly ready = signal(false);
  /** O Fabric altera os próprios objetos, então a tela é recalculada a cada mudança desta contagem. */
  private readonly revision = signal(0);
  private canvas!: Canvas;
  private lastLoad = 0;

  readonly layers = computed(() => {
    this.revision();
    if (!this.ready()) return [];
    const active = this.canvas.getActiveObject();
    return (this.canvas.getObjects() as EditorObject[]).map((object) => ({
      object, name: object.customName || 'Camada', kind: kindOf(object), visible: object.visible, locked: !object.selectable, selected: object === active,
    })).reverse();
  });
  readonly selected = computed(() => {
    this.revision();
    const object = this.ready() ? this.activeObject() : undefined;
    if (!object || this.canvas.getActiveObjects().length !== 1) return null;
    const text = object as unknown as Textbox;
    return {
      kind: kindOf(object), isBackground: object.customType === 'background_layer', name: object.customName ?? '', field: object.bindField ?? '', fit: imageFitOf(object),
      left: Math.round(object.left), top: Math.round(object.top), width: Math.round(object.getScaledWidth()), height: Math.round(object.getScaledHeight()),
      angle: Math.round(object.angle), opacity: object.opacity, strokeWidth: object.strokeWidth, radius: (object as unknown as Rect).rx ?? 0,
      fill: typeof object.fill === 'string' ? object.fill : '#ffffff', stroke: typeof object.stroke === 'string' ? object.stroke : '',
      text: text.text ?? '', fontFamily: text.fontFamily, fontSize: text.fontSize, textAlign: text.textAlign, lineHeight: text.lineHeight,
    };
  });

  readonly textFields = TEXT_FIELDS;
  readonly imageFields = IMAGE_FIELDS;
  readonly positions = [
    { id: 'tl', label: 'Alto, à esquerda' }, { id: 'tc', label: 'Alto, no centro' }, { id: 'tr', label: 'Alto, à direita' },
    { id: 'ml', label: 'Meio, à esquerda' }, { id: 'mc', label: 'Centro do card' }, { id: 'mr', label: 'Meio, à direita' },
    { id: 'bl', label: 'Base, à esquerda' }, { id: 'bc', label: 'Base, no centro' }, { id: 'br', label: 'Base, à direita' }];
  readonly kindIcon: Record<Kind, LucideIconData> = { text: Type, image: ImageIcon, shape: Shapes };
  readonly Type = Type;
  readonly ImageIcon = ImageIcon;
  readonly Shapes = Shapes;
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
  readonly ArrowDown = ArrowDown;

  constructor() {
    const resize = new ResizeObserver(() => this.fit());
    effect(() => {
      const template = this.template();
      if (this.ready()) untracked(() => void this.load(template));
    });
    effect(() => {
      this.samples();
      if (this.ready()) untracked(() => void this.redrawFields());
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
      document.fonts.load(`20px "${DEFAULT_FONT}"`).catch(() => []), document.fonts.load('20px "Burbank"').catch(() => [])]);
    if (burbank.length) this.fonts.set([DEFAULT_FONT, 'Burbank']);
    this.canvas = new Canvas(this.canvasElement().nativeElement, { ...CARD, preserveObjectStacking: true });
    this.canvas.on('selection:created', () => this.refresh());
    this.canvas.on('selection:updated', () => this.refresh());
    this.canvas.on('selection:cleared', () => this.refresh());
    this.canvas.on('text:changed', () => this.changed());
    this.canvas.on('object:modified', ({ target }) => void this.normalize(target as EditorObject));
    this.ready.set(true);
  }

  /** JSON pronto para virar uma versão do modelo. */
  exportCanvas(): CardCanvas {
    this.canvas.discardActiveObject(); // Objetos em seleção múltipla guardam posição relativa a ela.
    return toTemplate(this.canvas.toObject(CUSTOM_PROPERTIES) as CardCanvas);
  }

  private activeObject() { return this.canvas.getActiveObject() as EditorObject | undefined; }

  private refresh() { this.revision.update((value) => value + 1); }

  private changed() {
    this.canvas.requestRenderAll();
    this.dirty.set(true);
    this.refresh();
  }

  private async load(template: CardCanvas | null) {
    const current = ++this.lastLoad;
    const content = template && await fromTemplate(template, async (node, width, height) => (await this.drawField(node, width, height)).toDataURL());
    if (current !== this.lastLoad) return;
    this.canvas.clear();
    if (content) {
      await this.canvas.loadFromJSON(content).catch(() => toast('error', 'O navegador não conseguiu abrir este modelo.'));
      if (current !== this.lastLoad) return;
    }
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
    const url = this.samples()[node.bindField!];
    const art = url ? await loadArt(url) : null;
    if (art) {
      const place = placeArt(imageFitOf(node), element, { width: art.naturalWidth, height: art.naturalHeight });
      context.drawImage(art, place.x, place.y, place.width, place.height);
      return element;
    }
    context.fillStyle = node.bindField === 'elemental.background' ? '#1e1b4b' : 'rgba(139, 92, 246, 0.25)';
    context.fillRect(0, 0, element.width, element.height);
    context.fillStyle = '#c4b5fd';
    context.font = `${Math.min(28, element.width / 10)}px sans-serif`;
    context.textAlign = 'center';
    context.fillText(IMAGE_FIELDS.find((field) => field.value === node.bindField)?.label ?? '', element.width / 2, element.height / 2);
    return element;
  }

  private async redrawField(object: EditorImage) {
    const box = imageBox(nodeOf(object));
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
    if (object instanceof Textbox && (object.scaleX !== 1 || object.scaleY !== 1)) {
      object.set({ fontSize: Math.max(4, Math.round(object.fontSize * object.scaleY)), width: object.width * object.scaleX, scaleX: 1, scaleY: 1 });
      object.initDimensions();
      object.setCoords();
    } else if (isImage(object) && object.bindField) await this.redrawField(object);
    this.changed();
  }

  private add(object: FabricObject, properties: Partial<CardNode>, toBack = false) {
    object.set(properties as object);
    this.canvas.add(object);
    if (toBack) this.canvas.sendObjectToBack(object);
    this.canvas.setActiveObject(object);
    this.changed();
  }

  private async fieldImage(field: string, box: { width: number; height: number }, properties: Partial<CardNode>) {
    const node: CardNode = { ...properties, bindField: field };
    return new FabricImage(await this.drawField(node, box.width, box.height), { ...CENTER, ...node } as object);
  }

  addText() {
    this.add(new Textbox('Novo texto', { ...CENTER, width: 400, fill: '#ffffff', fontFamily: DEFAULT_FONT, fontSize: 48, textAlign: 'center' }), { customName: 'Texto', customType: 'static_text' });
  }

  async addImage() {
    this.add(await this.fieldImage('elemental.sprite', { width: 400, height: 400 }, {}), { customName: 'Arte do elemental', customType: 'dynamic_image' });
  }

  addShape() {
    this.add(new Rect({ ...CENTER, width: 300, height: 160, fill: '#1f1147', stroke: '#8b5cf6', strokeWidth: 4, rx: 12, ry: 12 }), { customName: 'Forma', customType: 'static_shape' });
  }

  async selectBackground() {
    const current = (this.canvas.getObjects() as EditorObject[]).find((object) => object.customType === 'background_layer');
    if (current) return this.select(current);
    this.add(await this.fieldImage('elemental.background', CARD, { customType: 'background_layer' }), { customName: 'Fundo', customType: 'background_layer' }, true);
  }

  change(property: string, value: unknown) {
    const object = this.activeObject();
    if (!object) return;
    if (['left', 'top', 'angle', 'opacity', 'strokeWidth', 'fontSize', 'lineHeight', 'rx'].includes(property)) {
      if (value === null || value === '' || !Number.isFinite(Number(value)) || (property === 'fontSize' && Number(value) < 4)) return;
      value = Number(value);
    }
    object.set((property === 'rx' ? { rx: value, ry: value } : { [property]: value }) as object);
    if (object instanceof Textbox) object.initDimensions();
    object.setCoords();
    this.changed();
  }

  /** Liga a camada a um campo do elemental, ou solta quando `field` é vazio. */
  async setField(field: string) {
    const object = this.activeObject();
    if (!object) return;
    if (object instanceof Textbox) {
      const sample = TEXT_FIELDS.find((item) => item.value === field)?.sample;
      object.set({ bindField: field || null, ...(sample ? { text: sample } : {}) } as object);
      object.initDimensions();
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
      const place = placeArt(fit, CARD, object);
      object.set({ ...CENTER, scaleX: place.width / object.width, scaleY: place.height / object.height });
      object.setCoords();
    }
    this.changed();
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
    if (!asset) return;
    const image = await FabricImage.fromURL(referenceUrl(asset.reference), { crossOrigin: 'anonymous' });
    const place = object.customType === 'background_layer' ? placeArt('cover', CARD, image)
      : placeArt('contain', { width: object.getScaledWidth(), height: object.getScaledHeight() }, image);
    image.set({ scaleX: place.width / image.width, scaleY: place.height / image.height, assetReference: asset.reference } as object);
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
      ...CENTER, ...(isBackground ? {} : { left: center.x, top: center.y }), angle: current.angle, opacity: current.opacity, customName: current.customName, bindField: field, imageFit: current.imageFit,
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
    const spare = { x: CARD.width - box.width, y: CARD.height - box.height };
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
    object.set({ visible: !object.visible });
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
    this.setZoom(Math.floor(Math.min((clientWidth - 48) / CARD.width, (clientHeight - 48) / CARD.height) * 100));
  }

  setZoom(percent: number) {
    const zoom = Math.min(200, Math.max(20, percent));
    this.zoom.set(zoom);
    this.canvas.setZoom(zoom / 100);
    this.canvas.setDimensions({ width: CARD.width * zoom / 100, height: CARD.height * zoom / 100 });
  }

  onKey(event: KeyboardEvent) {
    const active = this.ready() ? this.activeObject() : undefined;
    // Apagar dentro de um campo ou de um texto em edição não pode excluir a camada.
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement).tagName) || (active instanceof Textbox && active.isEditing);
    if (!active || typing || this.preview()) return;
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
function loadArt(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
