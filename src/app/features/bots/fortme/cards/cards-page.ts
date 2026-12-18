import { DatePipe } from '@angular/common';
import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Rocket, Save } from 'lucide-angular';
import { version as fabricVersion } from 'fabric';
import { ContentsService, ContentSummary, ElementalCategory, RenderTemplateDetail, RenderTemplatesService } from '../../../../core/api/generated';
import { CARD, CardCanvas } from '../../../../shared/components/fabric-editor/card-canvas';
import { FabricEditorComponent } from '../../../../shared/components/fabric-editor/fabric-editor';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { assetUrl } from '../../../../shared/utils/format';

/** Modelo usado por /elemental, criado junto com o banco. */
const TEMPLATE_CODE = 'elemental_card';

@Component({
  selector: 'app-cards-page',
  imports: [DatePipe, FormsModule, LucideAngularModule, FabricEditorComponent],
  templateUrl: './cards-page.html',
  host: { class: 'h-full flex flex-col', '(window:beforeunload)': 'warnUnsaved($event)' },
})
export class CardsPageComponent {
  private readonly api = inject(RenderTemplatesService);
  private readonly contents = inject(ContentsService);
  readonly editor = viewChild(FabricEditorComponent);

  readonly template = signal<RenderTemplateDetail | null>(null);
  readonly canvas = signal<CardCanvas | null>(null);
  readonly version = signal<number | null>(null);
  readonly missing = signal(false);
  readonly saving = signal(false);
  readonly elementals = signal<ContentSummary[]>([]);
  readonly samples = signal<Record<string, string | null>>({});
  private categories: ElementalCategory[] = [];
  sampleId = '';

  readonly Save = Save;
  readonly Rocket = Rocket;

  constructor() {
    void this.load();
    void this.loadSamples();
  }

  private async load() {
    const templates = await request(this.api.listRenderTemplates('fortme'));
    const summary = templates?.find((template) => template.code === TEMPLATE_CODE);
    if (templates && !summary) this.missing.set(true);
    const detail = summary && await request(this.api.getRenderTemplate(summary.id));
    if (!detail) return;
    this.canvas.set(detail.latest?.canvas as CardCanvas ?? null);
    this.version.set(detail.latest?.version ?? null);
    this.template.set(detail);
  }

  private async loadSamples() {
    const [elementals, categories] = await Promise.all([request(this.contents.listContents('elemental')), request(this.contents.listElementalCategories())]);
    this.categories = categories ?? [];
    this.elementals.set((elementals ?? []).filter((item) => item.imageUrl));
    if (this.elementals().length) await this.showSample(this.elementals()[0].id);
  }

  async showSample(id: string) {
    this.sampleId = id;
    const elemental = await request(this.contents.getElemental(Number(id)));
    if (!elemental || this.sampleId !== id) return;
    const variant = elemental.variants.find((item) => item.imageUrl) ?? elemental.variants[0];
    const background = this.categories.find((category) => category.id === variant?.categoryId)?.backgroundUrl;
    this.samples.set({ 'elemental.sprite': assetUrl(variant?.imageUrl ?? elemental.imageUrl) || null, 'elemental.background': assetUrl(background) || null });
  }

  async open(select: HTMLSelectElement) {
    const number = Number(select.value);
    const reset = () => { select.value = String(this.version()); };
    if (this.editor()?.dirty() && !(await confirmAction('Descartar as alterações?', 'O que não foi salvo será perdido.', 'Descartar'))) return reset();
    const version = await request(this.api.getRenderTemplateVersion(this.template()!.id, number));
    if (!version) return reset();
    this.canvas.set(version.canvas as CardCanvas);
    this.version.set(version.version);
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
    const saved = await request(this.api.createRenderTemplateVersion(id, { ...CARD, fabricVersion, canvas }), 'Versão salva.');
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
    if (!(await confirmAction('Publicar este card?', 'O bot passa a usar este modelo nas próximas imagens.', 'Publicar', false))) return;
    const version = this.editor()!.dirty() || !this.version() ? await this.save() : this.version();
    if (!version) return;
    const detail = await request(this.api.publishRenderTemplate(this.template()!.id, { version }), `Versão ${version} publicada.`);
    if (detail) this.template.set(detail);
  }

  warnUnsaved(event: BeforeUnloadEvent) {
    if (this.editor()?.dirty()) event.preventDefault();
  }
}
