import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideBell as Bell, LucideDynamicIcon, LucideImage as ImageIcon, LucideLayers as Layers, LucidePalette as Palette, LucideRefreshCw as RefreshCw,
  LucideSave as Save, LucideSearch as Search, LucideSend as Send, LucideShoppingCart as ShoppingCart, LucideUsers as Users,
} from '@lucide/angular';
import { LojafortniteOfferType, LojafortnitePreview, LojafortniteService, LojafortniteSettings, LojafortniteSummary } from '../../../core/api/generated';
import { MessageEditorComponent } from '../../../shared/ui/message-editor';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { TelegramPreviewComponent } from '../../../shared/ui/telegram-preview';
import { request } from '../../../shared/utils/feedback';
import { TargetPickerComponent } from '../shared/target-picker';
import { brDate, FILE_MODES } from './options';
import { LojafortnitePostDialogComponent } from './post-dialog';
import { LojafortnitePredictionComponent, PredictionOptions } from './prediction-panel';

type Tab = 'postagem' | 'loja' | 'previsao';
type Flags = Required<Pick<LojafortniteSettings, 'autoPostGroups' | 'postAllPages' | 'postChanges' | 'fileMode'>>;

/** Loja do Fortnite: postagem automática, loja de hoje e previsão. */
@Component({
  selector: 'app-lojafortnite-page',
  imports: [DatePipe, NgTemplateOutlet, FormsModule, RouterLink, LucideDynamicIcon, PageHeaderComponent, StatCardComponent, MessageEditorComponent, TelegramPreviewComponent,
    TargetPickerComponent, LojafortnitePostDialogComponent, LojafortnitePredictionComponent],
  templateUrl: './lojafortnite-page.html',
})
export class LojafortnitePageComponent {
  private readonly api = inject(LojafortniteService);
  readonly botId = input.required<string>();

  readonly summary = signal<LojafortniteSummary | null>(null);
  readonly preview = signal<LojafortnitePreview | null>(null);
  readonly loading = signal(true);
  readonly previewing = signal(false);
  readonly saving = signal(false);
  readonly posting = signal(false);
  readonly tab = signal<Tab>('postagem');
  readonly tabs: { value: Tab; label: string }[] = [{ value: 'postagem', label: 'Postagem' }, { value: 'loja', label: 'Loja de hoje' }, { value: 'previsao', label: 'Previsão' }];

  readonly chosen = signal<string[]>([]);
  readonly caption = signal('');
  readonly hiddenTypes = signal<LojafortniteSettings.HiddenTypesEnum[]>([]);
  readonly flags = signal<Flags>({ autoPostGroups: true, postAllPages: true, postChanges: true, fileMode: 'off' });
  readonly prediction = signal<PredictionOptions>({ postPrediction: false, postPredictionResult: false, predictionHour: 17, predictionSize: 10 });
  readonly search = signal('');

  readonly isCaptionDirty = computed(() => {
    const data = this.summary();
    return data !== null && this.caption().trim() !== (data.settings.caption ?? data.defaultCaption);
  });
  readonly hasSupport = computed(() => Boolean(this.summary()?.captionVariables.find(({ name }) => name === 'support')?.sample));
  readonly sections = computed(() => {
    const sections = this.summary()?.shop?.sections ?? [];
    const term = this.search().trim().toLowerCase();
    if (!term) return sections;
    return sections.map((section) => ({ ...section, items: section.items.filter(({ name, typeName }) => [section.title, name, typeName].some((value) => value.toLowerCase().includes(term))) }))
      .filter(({ items }) => items.length > 0);
  });

  readonly fileModes = FILE_MODES;
  readonly brDate = brDate;
  readonly Bell = Bell;
  readonly ImageIcon = ImageIcon;
  readonly Layers = Layers;
  readonly Palette = Palette;
  readonly RefreshCw = RefreshCw;
  readonly Save = Save;
  readonly Search = Search;
  readonly Send = Send;
  readonly ShoppingCart = ShoppingCart;
  readonly Users = Users;

  constructor() {
    effect(() => { if (this.botId()) void this.load(); });
  }

  async load(): Promise<void> {
    this.loading.set(true);
    const data = await request(this.api.getLojafortniteSummary(this.botId()));
    if (data) {
      const { settings } = data;
      this.summary.set(data);
      this.chosen.set(data.targets.filter(({ enabled }) => enabled).map(({ key }) => key));
      this.caption.set(settings.caption ?? data.defaultCaption);
      this.hiddenTypes.set(settings.hiddenTypes ?? []);
      this.flags.set({ autoPostGroups: settings.autoPostGroups ?? true, postAllPages: settings.postAllPages ?? true, postChanges: settings.postChanges ?? true, fileMode: settings.fileMode ?? 'off' });
      this.prediction.set({
        postPrediction: settings.postPrediction ?? false, postPredictionResult: settings.postPredictionResult ?? false, predictionHour: settings.predictionHour ?? 17, predictionSize: settings.predictionSize ?? 10 });
    }
    this.loading.set(false);
  }

  setFlag(changes: Partial<Flags>) { this.flags.set({ ...this.flags(), ...changes }); }
  isShown({ code }: LojafortniteOfferType): boolean { return !this.hiddenTypes().includes(code); }
  toggleType({ code }: LojafortniteOfferType) {
    this.hiddenTypes.update((types) => types.includes(code) ? types.filter((type) => type !== code) : [...types, code]);
  }

  async loadPreview(page: number): Promise<void> {
    this.previewing.set(true);
    const result = await request(this.api.previewLojafortnite(this.botId(), 'shop', page));
    if (result) this.preview.set(result);
    this.previewing.set(false);
  }

  async save(): Promise<void> {
    this.saving.set(true);
    const targets = Object.fromEntries((this.summary()?.targets ?? []).map(({ key }) => [key, this.chosen().includes(key)]));
    const saved = await request(this.api.updateLojafortniteSettings(
      { ...this.flags(), ...this.prediction(), hiddenTypes: this.hiddenTypes(), targets, caption: this.caption() }, this.botId()), 'Configurações da loja salvas.');
    this.saving.set(false);
    if (saved) await this.load();
  }

  async onPosted(): Promise<void> {
    this.posting.set(false);
    await this.load();
  }
}
