import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Rocket, RotateCcw, Save } from 'lucide-angular';
import { version as fabricVersion } from 'fabric';
import { ContentsService, ContentSummary, ElementalCategory, RenderTemplate, RenderTemplateDetail, RenderTemplatesService } from '../../../../core/api/generated';
import { CanvasSize, CARD, CardCanvas } from '../../../../shared/components/fabric-editor/card-canvas';
import { FabricEditorComponent } from '../../../../shared/components/fabric-editor/fabric-editor';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { SessionService } from '../../../../core/auth/session.service';
import { assetUrl } from '../../../../shared/utils/format';

@Component({
  selector: 'app-cards-page',
  imports: [DatePipe, FormsModule, LucideAngularModule, FabricEditorComponent],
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
  readonly templateCode = computed(() => this.template()?.code ?? 'elemental_card');
  private categories: ElementalCategory[] = [];
  sampleId = '';

  readonly Save = Save;
  readonly Rocket = Rocket;
  readonly RotateCcw = RotateCcw;

  ngOnInit() {
    void this.load();
    void this.loadSamples();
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
      'tryhard.image': assetUrl(firstSkin) || null,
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

  hasUnsavedChanges(): boolean {
    return Boolean(this.editor()?.dirty());
  }

  warnUnsaved(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }
}
