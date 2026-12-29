import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideCopy as Copy, LucideImage as ImageIcon, LucideDynamicIcon, LucideGlobe as Globe, LucidePlus as Plus, LucideRocket as Rocket, LucideRotateCcw as RotateCcw, LucideSave as Save, LucideTrash2 as Trash2 } from '@lucide/angular';
import { version as fabricVersion } from 'fabric';
import { ContentsService, ContentSummary, SupporterCode, ElementalCategory, RenderPreview, RenderPreviewRequest, RenderTemplate, RenderTemplateDetail, RenderTemplatesService, SiteTemplatePlace } from '../../../../core/api/generated';
import { CanvasSize, CARD, CardCanvas, raritiesFor } from '../../../../shared/components/fabric-editor/card-canvas';
import { FabricEditorComponent } from '../../../../shared/components/fabric-editor/fabric-editor';
import { ModalComponent } from '../../../../shared/ui/modal';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { SessionService } from '../../../../core/auth/session.service';
import { assetUrl } from '../../../../shared/utils/format';
import { firstValueFrom } from 'rxjs';
import { isReady, Watermark } from '../../../../shared/components/fabric-editor/watermark';
import { CopyModalComponent } from './copy-modal';
import { WatermarkSpreadComponent } from './watermark-spread';

type PreviewScenario = NonNullable<RenderPreviewRequest['scenario']>;

@Component({
  selector: 'app-cards-page',
  imports: [DatePipe, DecimalPipe, FormsModule, LucideDynamicIcon, CopyModalComponent, FabricEditorComponent, ModalComponent, WatermarkSpreadComponent],
  templateUrl: './cards-page.html',
  host: { class: 'h-full flex flex-col', '(window:beforeunload)': 'warnUnsaved($event)' },
})
export class CardsPageComponent implements OnInit {
  /** Vêm do endereço: `?bot=fortme&modelo=garden_cover`. */
  readonly bot = input<string>();
  readonly modelo = input<string>();
  private readonly session = inject(SessionService);
  private readonly api = inject(RenderTemplatesService);
  private readonly contents = inject(ContentsService);
  readonly editor = viewChild(FabricEditorComponent);

  readonly templates = signal<RenderTemplate[]>([]);
  readonly library = computed(() => {
    const groups = new Map<string, RenderTemplate[]>();
    for (const item of this.templates()) groups.set(item.botId, [...(groups.get(item.botId) ?? []), item]);
    return [...groups].map(([id, items]) => ({ id, name: this.session.botsAccess().find((bot) => bot.id === id)?.name ?? id, items }));
  });
  readonly template = signal<RenderTemplateDetail | null>(null);
  readonly canvas = signal<CardCanvas | null>(null);
  readonly dimensions = signal<CanvasSize>(CARD);
  readonly version = signal<number | null>(null);
  readonly missing = signal(false);
  readonly saving = signal(false);
  readonly elementals = signal<ContentSummary[]>([]);
  readonly samples = signal<Record<string, string | null>>({});
  readonly rarity = signal('CreatorCollabSeries');
  readonly supportCodes = signal<SupporterCode[]>([]);
  /** Os fundos das raridades são servidos pela API e mudam com a raridade em exibição. */
  readonly editorSamples = computed(() => {
    const art = (folder: string, extension: string) => assetUrl(`/uploads/rarities/${folder}/${this.rarity()}.${extension}`) || null;
    const background = art('background', 'jpg');
    const [frame, gradient] = [art('frame', 'webp'), art('gradient', 'webp')];
    return {
      ...this.samples(), 'combo.background': background, 'skin.background': background, 'skin.frame': frame, 'skin.gradient': gradient,
      'card.background': background, 'card.frame': frame, 'card.gradient': gradient, 'card.type': assetUrl('/uploads/fortcards/types/itemshop.webp'),
      'trade.background': assetUrl('/uploads/fortcards/troca-fundo.webp'), 'trade.jonesy': assetUrl('/uploads/fortcards/troca-jonesy.webp'), 'trade.title': assetUrl('/uploads/fortcards/troca-titulo.webp'),
      'trade.logo': assetUrl('/uploads/fortcards/fc-logo-branco.webp'), 'card.logo': assetUrl('/uploads/fortcards/fc-logo-branco.webp'),
      ...Object.fromEntries(Object.entries({
        'art.arena': 'arena', 'art.boost': 'impulso', 'art.car': 'carro', 'art.logo': 'logo', 'item.image': 'sem-arte', 'item.glow': 'cores/titanium-white', 'item.paintDot': 'cores/titanium-white-ponto',
      }).map(([field, file]) => [field, assetUrl(`/uploads/lojarl/${file}.webp`)])),
      // Os dois bots de loja têm campos com o mesmo nome.
      ...(this.templateCode().startsWith('lojafn_') ? { 'item.background': background, 'item.image': this.samples()['skin.image'] ?? null, 'art.vbuck': assetUrl('/uploads/lojafortnite/vbuck.png') } : {}),
      'collection.background': assetUrl('/uploads/elementario/padrao/background.png'), 'collection.top': assetUrl('/uploads/elementario/padrao/top.webp'), 'collection.bottom': assetUrl('/uploads/elementario/padrao/bottom.webp'),
      ...Object.fromEntries(['give', 'take'].flatMap((side) => [
        [`trade.${side}.image`, this.samples()['card.image'] ?? null], [`trade.${side}.background`, background], [`trade.${side}.frame`, frame], [`trade.${side}.gradient`, gradient],
        [`trade.${side}.type`, assetUrl('/uploads/fortcards/types/itemshop.webp')]])),
    };
  });
  readonly templateCode = computed(() => this.template()?.baseCode ?? 'elemental_card');
  readonly isCopy = computed(() => { const item = this.template(); return Boolean(item) && !item!.isBuiltIn; });
  private readonly places = signal<SiteTemplatePlace[]>([]);
  /** Lugar de um site que pode mostrar este modelo, se houver um. */
  readonly place = computed(() => {
    const item = this.template();
    return this.places().find((place) => place.botId === item?.botId && place.baseCode === item.baseCode) ?? null;
  });
  readonly isOnSite = computed(() => {
    const [place, code] = [this.place(), this.template()?.code];
    return Boolean(place) && (place!.templateCode ? place!.templateCode === code : Boolean(place!.defaultName) && code === place!.baseCode);
  });
  readonly copying = signal<'latest' | 'default' | null>(null);
  readonly spreading = signal<Watermark | null>(null);
  readonly previewing = signal(false);
  readonly drawing = signal(false);
  readonly preview = signal<RenderPreview | null>(null);
  scenario: PreviewScenario = { items: 24, ownedPercent: 60, isSingle: false };
  readonly isMosaic = computed(() => ['elemental_mosaic', 'elementario_collection'].includes(this.templateCode()));
  readonly themes: { value: PreviewScenario['theme']; label: string }[] = [
    { value: undefined, label: 'O da temporada ativa' }, { value: 'padrao', label: 'Padrão do site' }, { value: 'neon', label: 'Neon' }, { value: 'tesouro', label: 'Tesouro' }, { value: 'praia', label: 'Praia' },
  ];
  private categories: ElementalCategory[] = [];
  sampleId = '';

  readonly Copy = Copy;
  readonly Globe = Globe;
  readonly ImageIcon = ImageIcon;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly Save = Save;
  readonly Rocket = Rocket;
  readonly RotateCcw = RotateCcw;

  ngOnInit() {
    void this.load();
    void this.loadSamples();
    void request(this.api.listSiteTemplates()).then((places) => this.places.set(places ?? []));
    // Só para a camada do código de apoiador com um código fixo; sem acesso aos códigos, a lista fica vazia.
    firstValueFrom(this.contents.listSupporterCodes()).then((codes) => this.supportCodes.set(codes.filter((code) => code.isActive)), () => undefined);
  }

  private async load(preferredId?: string) {
    const templates = await request(this.api.listRenderTemplates());
    if (!templates) return;
    this.templates.set(templates);
    if (!templates.length) {
      this.missing.set(true);
      return;
    }
    this.missing.set(false);
    const bot = this.bot();
    const own = bot ? templates.filter((item) => item.botId === bot) : templates;
    const summary = templates.find((item) => item.id === preferredId)
      ?? own.find((item) => item.code === this.modelo())
      ?? own.find((item) => item.code === 'elemental_card')
      ?? own[0] ?? templates[0];
    await this.openTemplate(summary.id);
  }

  private async openTemplate(templateId: string) {
    const detail = await request(this.api.getRenderTemplate(templateId));
    if (!detail) return;
    this.dimensions.set(detail.latest ? { width: detail.latest.width, height: detail.latest.height } : CARD);
    this.canvas.set(detail.latest?.canvas as CardCanvas ?? null);
    this.version.set(detail.latest?.version ?? null);
    this.template.set(detail);
  }

  async selectTemplate(select: HTMLSelectElement) {
    const targetId = select.value;
    const reset = () => { select.value = this.template()?.id ?? ''; };
    if (this.editor()?.dirty() && !(await confirmAction('Descartar as alterações?', 'O que não foi salvo neste modelo será perdido.', 'Descartar'))) return reset();
    await this.openTemplate(targetId);
  }

  private async loadSamples() {
    const [elementals, skins, categories, covers] = await Promise.all([
      request(this.contents.listContents('elemental')),
      request(this.contents.listContents('skin')),
      request(this.contents.listElementalCategories()),
      request(this.contents.listElementalCovers()),
    ]);
    this.categories = categories ?? [];
    const withImage = (elementals ?? []).filter((item) => item.imageUrl);
    this.elementals.set(withImage);
    const firstSkin = (skins ?? []).find((item) => item.imageUrl)?.imageUrl ?? null;
    const firstCover = (covers ?? []).find((item) => item.imageUrl)?.imageUrl ?? null;
    this.samples.update((current) => ({
      ...current,
      'skin.image': assetUrl(firstSkin) || null,
      'combo.skin': assetUrl(firstSkin) || null,
      'tryhard.image': assetUrl(firstSkin) || null,
      'card.image': assetUrl(firstSkin) || null,
      'garden.cover': assetUrl(firstCover) || null,
    }));
    if (withImage.length) await this.showSample(withImage[0].id);
  }

  async showSample(id: string) {
    this.sampleId = id;
    const elemental = await request(this.contents.getElemental(Number(id)));
    if (!elemental || this.sampleId !== id) return;
    const variant = elemental.variants.find((item) => item.imageUrl) ?? elemental.variants[0];
    const background = this.categories.find((category) => category.id === variant?.categoryId)?.backgroundUrl;
    this.samples.update((current) => ({
      ...current,
      'elemental.sprite': assetUrl(variant?.imageUrl ?? elemental.imageUrl) || null,
      'elemental.background': assetUrl(background) || null,
    }));
  }

  async open(select: HTMLSelectElement) {
    const number = Number(select.value);
    const reset = () => { select.value = String(this.version()); };
    if (this.editor()?.dirty() && !(await confirmAction('Descartar as alterações?', 'O que não foi salvo será perdido.', 'Descartar'))) return reset();
    const version = await request(this.api.getRenderTemplateVersion(this.template()!.id, number));
    if (!version) return reset();
    this.dimensions.set({ width: version.width, height: version.height });
    this.canvas.set(version.canvas as CardCanvas);
    this.version.set(version.version);
  }

  async loadDefaultPreset() {
    const current = this.template();
    if (!current) return;
    if (!(await confirmAction('Carregar formato pronto?', 'Cria uma nova versão com o modelo padrão no canvas. A versão publicada não muda até você publicar.', 'Carregar padrão', false))) return;
    this.saving.set(true);
    const created = await request(this.api.resetRenderTemplateDefault(current.id), 'Formato padrão carregado no canvas.');
    if (created) {
      this.dimensions.set({ width: created.width, height: created.height });
      this.canvas.set(created.canvas as CardCanvas);
      this.version.set(created.version);
      this.editor()?.dirty.set(false);
      const detail = await request(this.api.getRenderTemplate(current.id));
      if (detail) this.template.set(detail);
    }
    this.saving.set(false);
  }

  /** Um modelo novo parte de um existente: é dele que vêm os campos que o bot preenche. */
  async copy(source: 'latest' | 'default') {
    const current = this.template();
    if (!current) return;
    if (this.editor()?.dirty() && !(await confirmAction('Continuar sem salvar?', 'A cópia usa a última versão salva. As alterações abertas serão perdidas.', 'Continuar'))) return;
    this.copying.set(source);
  }

  async copied(created: RenderTemplateDetail) {
    this.copying.set(null);
    this.editor()?.dirty.set(false);
    await this.load(created.id);
  }

  openSpread(mark: Watermark) {
    if (!isReady(mark)) return toast('warning', 'Escreva o texto ou escolha a imagem da marca d’água antes.');
    this.spreading.set(mark);
  }

  async spread() {
    this.spreading.set(null);
    const templates = await request(this.api.listRenderTemplates());
    if (templates) this.templates.set(templates);
  }

  async remove() {
    const current = this.template()!;
    if (!(await confirmAction(`Excluir ${current.name}?`, 'Todas as versões deste modelo serão apagadas.', 'Excluir'))) return;
    if (await request(this.api.deleteRenderTemplate(current.id), 'Modelo excluído.') === undefined) return;
    this.editor()?.dirty.set(false);
    await this.load();
  }

  async openPreview() {
    this.preview.set(null);
    this.previewing.set(true);
    await this.drawPreview();
  }

  /** O rascunho é desenhado pelo mesmo serviço que faz as imagens do bot. */
  async drawPreview() {
    if (this.drawing()) return;
    this.drawing.set(true);
    const scenario = this.isMosaic() ? this.scenario : raritiesFor(this.templateCode()).length ? { rarity: this.rarity() } : null;
    const preview = await request(this.api.previewRenderTemplate(this.template()!.id, {
      ...this.dimensions(), canvas: this.editor()!.exportCanvas(), ...(scenario ? { scenario } : {}) }));
    this.drawing.set(false);
    if (preview) this.preview.set(preview);
  }

  /** Cada salvamento é uma versão nova: a que está no ar não muda até ser trocada. */
  async save(): Promise<number | null> {
    const editor = this.editor()!;
    const canvas = editor.exportCanvas();
    if (!canvas.objects?.length) {
      toast('warning', 'O card está vazio.');
      return null;
    }
    this.saving.set(true);
    const id = this.template()!.id;
    const saved = await request(this.api.createRenderTemplateVersion(id, { ...this.dimensions(), fabricVersion, canvas }), 'Versão salva.');
    if (saved) {
      editor.dirty.set(false);
      this.version.set(saved.version);
      const detail = await request(this.api.getRenderTemplate(id));
      if (detail) this.template.set(detail);
    }
    this.saving.set(false);
    return saved?.version ?? null;
  }

  async publish() {
    if (!(await confirmAction('Publicar este modelo?', 'O bot passa a usar este modelo nas próximas imagens geradas.', 'Publicar', false))) return;
    this.saving.set(true);
    const version = this.editor()!.dirty() || !this.version() ? await this.save() : this.version();
    if (!version) {
      this.saving.set(false);
      return;
    }
    const detail = await request(this.api.publishRenderTemplate(this.template()!.id, { version }), `Versão ${version} publicada.`);
    if (detail) {
      this.template.set(detail);
      this.templates.update((list) => list.map((item) => item.id === detail.id ? { ...item, publishedVersion: detail.publishedVersion, latestVersion: detail.latestVersion } : item));
    }
    this.saving.set(false);
  }

  async useOnSite() {
    const [place, current] = [this.place(), this.template()];
    if (!place || !current) return;
    if (!(await confirmAction('Usar este modelo no site?', `“${place.name}” passa a mostrar a versão publicada de ${current.name}. As imagens são trocadas aos poucos.`, 'Usar no site', false))) return;
    this.saving.set(true);
    const isDefault = Boolean(place.defaultName) && current.code === place.baseCode;
    const places = await request(this.api.setSiteTemplate(place.place, { templateCode: isDefault ? null : current.code }), 'O site passa a usar este modelo.');
    if (places) this.places.set(places);
    this.saving.set(false);
  }

  hasUnsavedChanges(): boolean {
    return Boolean(this.editor()?.dirty());
  }

  warnUnsaved(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }
}
