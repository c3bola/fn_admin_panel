import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideCalendar as Calendar, LucideClock as Clock, LucideHeart as Heart, LucideImage as ImageIcon, LucideLayers as Layers, LucideDynamicIcon, LucidePalette as Palette, LucidePlay as Play, LucidePlus as Plus, LucideSearch as Search, LucideShirt as Shirt, LucideSparkles as Sparkles, LucideTag as Tag, LucideTrash2 as Trash2, LucideZap as Zap } from '@lucide/angular';
import {
  ContentsService,
  ContentSummary,
  Elemental,
  ElementalActivationSchedule,
  ElementalCategory,
  ElementalSeason,
  ElementalVariantOption,
} from '../../core/api/generated';
import { confirmAction, request, toast } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';
import { CalendarComponent } from '../bots/fortme/contents/calendar';
import { CategoryEditorComponent } from '../bots/fortme/contents/category-editor';
import { CoversComponent } from '../bots/fortme/contents/covers';
import { ElementalEditorComponent } from '../bots/fortme/contents/elemental-editor';
import { SeasonsComponent } from '../bots/fortme/contents/seasons';
import { CombosComponent } from './combos';
import { SupporterCodesComponent } from './supporter-codes';
import { SessionService } from '../../core/auth/session.service';

type ElementarioTab = 'elementals' | 'categories' | 'seasons' | 'bulk' | 'schedules' | 'covers' | 'calendar' | 'supporters' | 'combos';

/** Permissão de cada aba, além de `elementario.manage`, que abre todas. A API confere as mesmas (panel-access.ts). */
const TAB_PERMISSION: Record<ElementarioTab, string> = {
  elementals: 'elementario.catalog', categories: 'elementario.catalog', seasons: 'elementario.catalog', bulk: 'elementario.catalog',
  schedules: 'elementario.catalog', covers: 'elementario.covers', calendar: 'elementario.calendar', supporters: 'supporters.manage',
  combos: 'elementario.combos',
};
const TAB_ORDER = Object.keys(TAB_PERMISSION) as ElementarioTab[];

function defaultScheduleDateTime(): string {
  const target = new Date(Date.now() + 60 * 60 * 1000);
  const local = new Date(target.getTime() - target.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

@Component({
  selector: 'app-elementario-page',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    LucideDynamicIcon,
    AssetUrlPipe,
    ElementalEditorComponent,
    CategoryEditorComponent,
    SeasonsComponent,
    CoversComponent,
    CalendarComponent,
    CombosComponent,
    SupporterCodesComponent,
  ],
  templateUrl: './elementario-page.html',
})
export class ElementarioPageComponent {
  private readonly api = inject(ContentsService);
  private readonly session = inject(SessionService);

  readonly Sparkles = Sparkles;
  readonly Layers = Layers;
  readonly Tag = Tag;
  readonly Zap = Zap;
  readonly Clock = Clock;
  readonly ImageIcon = ImageIcon;
  readonly Calendar = Calendar;
  readonly Heart = Heart;
  readonly Shirt = Shirt;
  readonly Palette = Palette;
  readonly Play = Play;
  readonly Plus = Plus;
  readonly Search = Search;
  readonly Trash2 = Trash2;

  /** Só as abas liberadas aparecem, e a primeira delas abre. */
  readonly canTab = (tab: ElementarioTab) => this.session.can('elementario.manage', TAB_PERMISSION[tab]);
  readonly tab = signal<ElementarioTab>(TAB_ORDER.find((tab) => this.canTab(tab)) ?? 'elementals');
  readonly loading = signal(true);
  readonly seasons = signal<ElementalSeason[]>([]);
  readonly contents = signal<ContentSummary[]>([]);
  readonly categories = signal<ElementalCategory[]>([]);
  readonly variants = signal<ElementalVariantOption[]>([]);
  readonly schedules = signal<ElementalActivationSchedule[]>([]);

  // Gestão de Elementais e Categorias
  readonly elementalSearch = signal('');
  readonly editingElemental = signal<Elemental | null>(null);
  readonly editingCategory = signal<ElementalCategory | null>(null);

  // Ativação em massa
  readonly bulkSeasonIds = signal<number[]>([]);
  readonly bulkVariantIds = signal<number[]>([]);
  readonly bulkSearch = signal('');
  readonly bulkCategory = signal<string>('');
  readonly bulkApplying = signal(false);

  // Ativações programadas
  readonly schedTitle = signal('');
  readonly schedAction = signal<'activate' | 'vault'>('activate');
  readonly schedDateTime = signal(defaultScheduleDateTime());
  readonly schedSeasonIds = signal<number[]>([]);
  readonly schedVariantIds = signal<number[]>([]);
  readonly schedSearch = signal('');
  readonly schedCategory = signal<string>('');
  readonly schedSaving = signal(false);
  readonly schedBusyId = signal<string | null>(null);

  readonly activeSeason = computed(() => this.seasons().find((s) => s.isActive) ?? null);
  readonly pendingSchedulesCount = computed(() => this.schedules().filter((s) => s.status === 'pending').length);
  readonly categoryNames = computed(() => [...new Set(this.variants().map((v) => v.categoryName))]);

  readonly filteredElementals = computed(() => {
    const q = this.elementalSearch().trim().toLowerCase();
    return this.contents().filter((item) => !q || `${item.name} ${item.category ?? ''}`.toLowerCase().includes(q));
  });

  readonly filteredBulkVariants = computed(() => {
    const q = this.bulkSearch().trim().toLowerCase();
    const cat = this.bulkCategory();
    return this.variants().filter((v) =>
      (!cat || v.categoryName === cat)
      && (!q || `${v.elementalName} ${v.variantName} ${v.categoryName}`.toLowerCase().includes(q)),
    );
  });

  readonly filteredSchedVariants = computed(() => {
    const q = this.schedSearch().trim().toLowerCase();
    const cat = this.schedCategory();
    return this.variants().filter((v) =>
      (!cat || v.categoryName === cat)
      && (!q || `${v.elementalName} ${v.variantName} ${v.categoryName}`.toLowerCase().includes(q)),
    );
  });

  constructor() {
    void this.reloadAll();
  }

  async reloadAll(): Promise<void> {
    this.loading.set(true);
    // Sem a aba do catálogo, a API recusaria estas leituras; o calendário só precisa da lista de elementais.
    const catalog = this.canTab('elementals');
    const none = Promise.resolve(null);
    const [seasons, contents, categories, variants, schedules] = await Promise.all([
      catalog ? request(this.api.listElementalSeasons()) : none,
      catalog || this.canTab('calendar') ? request(this.api.listContents('elemental')) : none,
      catalog ? request(this.api.listElementalCategories()) : none,
      catalog ? request(this.api.listAllElementalVariants()) : none,
      catalog ? request(this.api.listElementalActivationSchedules()) : none,
    ]);
    this.seasons.set(seasons ?? []);
    this.contents.set(contents ?? []);
    this.categories.set(categories ?? []);
    this.variants.set(variants ?? []);
    this.schedules.set(schedules ?? []);

    // Pré-seleciona a temporada atual caso nada tenha sido escolhido ainda
    const active = (seasons ?? []).find((s) => s.isActive);
    if (active) {
      if (!this.bulkSeasonIds().length) this.bulkSeasonIds.set([active.id]);
      if (!this.schedSeasonIds().length) this.schedSeasonIds.set([active.id]);
    }
    this.loading.set(false);
  }

  // --- Elementais e Categorias ---
  createElemental(): void {
    this.editingElemental.set({ name: '', description: '', isActive: true, variants: [] });
  }

  async openElemental(item: ContentSummary): Promise<void> {
    const detail = await request(this.api.getElemental(Number(item.id)));
    if (detail) this.editingElemental.set(detail);
  }

  createCategory(): void {
    this.editingCategory.set({ code: '', name: '', displayOrder: this.categories().length + 1, isActive: true });
  }

  savedCatalog(): void {
    this.editingElemental.set(null);
    this.editingCategory.set(null);
    void this.reloadAll();
  }

  // --- Helpers de seleção ---
  toggleId(list: number[], id: number): number[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  toggleBulkSeason(id: number): void {
    this.bulkSeasonIds.update((list) => this.toggleId(list, id));
  }

  selectAllBulkSeasons(): void {
    this.bulkSeasonIds.set(this.seasons().map((s) => s.id));
  }

  selectActiveBulkSeason(): void {
    const active = this.activeSeason();
    this.bulkSeasonIds.set(active ? [active.id] : []);
  }

  toggleBulkVariant(id: number): void {
    this.bulkVariantIds.update((list) => this.toggleId(list, id));
  }

  selectVisibleBulkVariants(): void {
    const ids = new Set(this.bulkVariantIds());
    for (const v of this.filteredBulkVariants()) ids.add(v.variantId);
    this.bulkVariantIds.set([...ids]);
  }

  async applyBulk(isAvailable: boolean): Promise<void> {
    const seasonIds = this.bulkSeasonIds();
    const variantIds = this.bulkVariantIds();
    if (!seasonIds.length || !variantIds.length) {
      toast('warning', 'Selecione ao menos uma temporada e um elemental.');
      return;
    }
    const verb = isAvailable ? 'ativar' : 'enviar ao cofre';
    const ok = await confirmAction(
      `${isAvailable ? 'Ativar' : 'Enviar ao cofre'} em massa?`,
      `Você vai ${verb} ${variantIds.length} variação(ões) em ${seasonIds.length} temporada(s).`,
      isAvailable ? 'Ativar' : 'Enviar ao cofre',
      !isAvailable,
    );
    if (!ok) return;

    this.bulkApplying.set(true);
    const result = await request(
      this.api.bulkSetSeasonVariants({ seasonIds, variantIds, isAvailable }),
      isAvailable
        ? `Ativação aplicada em ${seasonIds.length} temporada(s).`
        : `Elementais enviados ao cofre em ${seasonIds.length} temporada(s).`,
    );
    this.bulkApplying.set(false);
    if (result) {
      this.bulkVariantIds.set([]);
      const seasons = await request(this.api.listElementalSeasons());
      if (seasons) this.seasons.set(seasons);
    }
  }

  // --- Agendamentos ---
  toggleSchedSeason(id: number): void {
    this.schedSeasonIds.update((list) => this.toggleId(list, id));
  }

  selectAllSchedSeasons(): void {
    this.schedSeasonIds.set(this.seasons().map((s) => s.id));
  }

  toggleSchedVariant(id: number): void {
    this.schedVariantIds.update((list) => this.toggleId(list, id));
  }

  selectVisibleSchedVariants(): void {
    const ids = new Set(this.schedVariantIds());
    for (const v of this.filteredSchedVariants()) ids.add(v.variantId);
    this.schedVariantIds.set([...ids]);
  }

  async createSchedule(): Promise<void> {
    const seasonIds = this.schedSeasonIds();
    const variantIds = this.schedVariantIds();
    const rawDate = this.schedDateTime();
    if (!seasonIds.length || !variantIds.length || !rawDate) {
      toast('warning', 'Escolha data/hora, ao menos uma temporada e um elemental.');
      return;
    }
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) {
      toast('warning', 'Data e hora inválidas.');
      return;
    }

    this.schedSaving.set(true);
    const created = await request(
      this.api.createElementalActivationSchedule({
        title: this.schedTitle().trim() || null,
        seasonIds,
        variantIds,
        isAvailable: this.schedAction() === 'activate',
        scheduledFor: parsed.toISOString(),
      }),
      'Ativação programada criada.',
    );
    this.schedSaving.set(false);
    if (!created) return;

    this.schedTitle.set('');
    this.schedVariantIds.set([]);
    this.schedDateTime.set(defaultScheduleDateTime());
    const schedules = await request(this.api.listElementalActivationSchedules());
    if (schedules) this.schedules.set(schedules);
  }

  async executeNow(schedule: ElementalActivationSchedule): Promise<void> {
    const ok = await confirmAction(
      'Executar agendamento agora?',
      `Aplicará imediatamente ${schedule.isAvailable ? 'a ativação' : 'o envio ao cofre'} de ${schedule.variantIds.length} variação(ões) em ${schedule.seasonIds.length} temporada(s).`,
      'Executar agora',
      false,
    );
    if (!ok) return;

    this.schedBusyId.set(schedule.id);
    const updated = await request(this.api.executeElementalActivationSchedule(schedule.id), 'Agendamento executado.');
    this.schedBusyId.set(null);
    if (updated) {
      await this.reloadAll();
    }
  }

  async cancelSchedule(schedule: ElementalActivationSchedule): Promise<void> {
    const ok = await confirmAction(
      'Cancelar agendamento?',
      'Ele não será executado automaticamente.',
      'Cancelar agendamento',
    );
    if (!ok) return;

    this.schedBusyId.set(schedule.id);
    const done = await request(this.api.cancelElementalActivationSchedule(schedule.id), 'Agendamento cancelado.');
    this.schedBusyId.set(null);
    if (done !== undefined) {
      const schedules = await request(this.api.listElementalActivationSchedules());
      if (schedules) this.schedules.set(schedules);
    }
  }

  statusLabel(status: ElementalActivationSchedule.StatusEnum): string {
    if (status === 'pending') return 'Pendente';
    if (status === 'executed') return 'Executado';
    return 'Cancelado';
  }
}
