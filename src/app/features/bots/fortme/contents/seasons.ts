import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContentsService, ElementalSeason, SeasonVariantItem } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { SeasonEditorComponent } from './season-editor';

@Component({
  selector: 'app-elemental-seasons',
  host: { class: 'block' },
  imports: [FormsModule, AssetUrlPipe, ModalComponent, ToggleComponent, SeasonEditorComponent],
  template: `
    <div class="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
      <ul class="panel divide-y divide-gray-800/40">
        @for (season of seasons(); track season.id) {
          <li class="p-5 flex flex-wrap items-center gap-3">
            <div class="flex-1 min-w-0">
              <h2 class="font-bold">{{ season.name }} <span class="text-xs font-normal text-gray-500">{{ season.code }}</span></h2>
              <p class="text-xs text-gray-500">
                {{ season.availableVariants }} variações disponíveis · Mosaico:
                {{ season.mosaicConfig?.layout === 'categories' ? 'Por categorias' : 'Grade' }}
                ({{ season.mosaicConfig?.columns ? season.mosaicConfig?.columns + ' col.' : 'auto' }})
              </p>
            </div>
            <button type="button" class="btn-ghost" (click)="openVariants(season)">Elementais</button>
            <button type="button" class="btn-ghost" (click)="openEditor(season, 'mosaic')">Mosaico</button>
            <button type="button" class="btn-ghost" (click)="openEditor(season, 'info')">Editar</button>
            @if (season.isActive) { <span class="badge bg-green-500/10 text-green-400">Atual</span> } @else { <button type="button" class="btn-ghost" (click)="activate(season)">Tornar atual</button> }
          </li>
        } @empty { <li class="p-8 text-center text-sm text-gray-500">Nenhuma temporada cadastrada.</li> }
      </ul>
      <form class="panel p-5 space-y-4" (ngSubmit)="create()">
        <h2 class="panel-title">Nova temporada</h2>
        <p class="text-xs text-gray-500">Começa com todos os elementais no cofre até serem liberados manualmente, em massa ou por agendamento.</p>
        <div><label class="field-label" for="season-code">Código</label><input id="season-code" name="code" maxlength="20" class="field" placeholder="C7S1" [(ngModel)]="form.code"></div>
        <div><label class="field-label" for="season-name">Nome</label><input id="season-name" name="name" maxlength="100" class="field" [(ngModel)]="form.name"></div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="field-label" for="season-chapter">Capítulo</label><input id="season-chapter" name="chapter" type="number" min="0" class="field" [(ngModel)]="form.chapter"></div>
          <div><label class="field-label" for="season-number">Temporada</label><input id="season-number" name="seasonNumber" type="number" min="0" class="field" [(ngModel)]="form.seasonNumber"></div>
        </div>
        <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
          <input type="checkbox" name="activate" class="accent-purple-600" [(ngModel)]="form.activate">
          Tornar esta a temporada atual imediatamente
        </label>
        <button type="submit" class="btn-primary w-full" [disabled]="saving() || !form.code.trim() || !form.name.trim()">{{ form.activate ? 'Criar e tornar atual' : 'Criar temporada' }}</button>
      </form>
    </div>
    @if (editing(); as edit) { <app-season-editor [season]="edit.season" [initialTab]="edit.tab" (saved)="editing.set(null); changed.emit()" (closed)="editing.set(null)"></app-season-editor> }
    @if (managing(); as season) {
      <app-modal [heading]="'Elementais · ' + season.name" [subtitle]="season.code + (season.isActive ? ' (temporada atual)' : '')" width="max-w-2xl" (closed)="managing.set(null)">
        <div class="space-y-4">
          <div class="flex flex-wrap items-center gap-3">
            <input type="search" aria-label="Filtrar variações" class="field flex-1" placeholder="Buscar por elemental, variação ou categoria..." [ngModel]="variantSearch()" (ngModelChange)="variantSearch.set($event)">
            <span class="text-xs text-gray-400">{{ availableCount() }} disponíveis</span>
          </div>
          <ul class="divide-y divide-gray-800/40 max-h-[55vh] overflow-y-auto custom-scrollbar">
            @for (item of filteredVariants(); track item.variantId) {
              <li class="py-2.5 flex items-center gap-3">
                <div class="h-10 w-10 rounded-lg bg-[#06040e] border border-gray-800 flex items-center justify-center shrink-0 overflow-hidden">
                  @if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" class="h-full w-full object-contain"> }
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-bold text-gray-200 truncate">{{ item.elementalName }} <span class="text-xs font-normal text-gray-400">· {{ item.variantName }}</span></p>
                  <p class="text-[11px] text-gray-500 truncate">{{ item.categoryName }}</p>
                </div>
                <app-toggle [label]="item.elementalName + ' ' + item.variantName" color="bg-green-600" [disabled]="togglingVariant() === item.variantId" [checked]="item.isAvailable" (checkedChange)="toggleVariant(season, item, $event)"></app-toggle>
              </li>
            } @empty { <li class="py-8 text-center text-sm text-gray-500">{{ variants() ? 'Nenhuma variação encontrada.' : 'Carregando...' }}</li> }
          </ul>
        </div>
      </app-modal>
    }`,
})
export class SeasonsComponent {
  private readonly api = inject(ContentsService);
  readonly seasons = input.required<ElementalSeason[]>();
  readonly changed = output<void>();
  readonly saving = signal(false);
  readonly editing = signal<{ season: ElementalSeason; tab: 'info' | 'mosaic' } | null>(null);
  readonly managing = signal<ElementalSeason | null>(null);
  readonly variants = signal<SeasonVariantItem[] | null>(null);
  readonly variantSearch = signal('');
  readonly togglingVariant = signal<number | null>(null);
  readonly filteredVariants = computed(() => {
    const query = this.variantSearch().trim().toLowerCase();
    return (this.variants() ?? []).filter((item) => !query || `${item.elementalName} ${item.variantName} ${item.categoryName}`.toLowerCase().includes(query));
  });
  readonly availableCount = computed(() => (this.variants() ?? []).filter((item) => item.isAvailable).length);
  form = this.emptyForm();

  private emptyForm() { return { code: '', name: '', chapter: null as number | null, seasonNumber: null as number | null, activate: true }; }

  openEditor(season: ElementalSeason, tab: 'info' | 'mosaic') {
    this.editing.set({ season, tab });
  }

  async activate(season: ElementalSeason) {
    if (!(await confirmAction(`Tornar ${season.name} a temporada atual?`, 'O bot passa a mostrar as variações disponíveis nela.', 'Confirmar', false))) return;
    if (await request(this.api.activateElementalSeason(season.id), 'Temporada alterada.')) this.changed.emit();
  }

  async create() {
    const detail = this.form.activate
      ? 'Ela se tornará a temporada atual e começará com todos os elementais no cofre.'
      : 'Ela será criada em segundo plano (sem trocar a temporada atual), com todos os elementais no cofre.';
    if (!(await confirmAction('Criar a temporada?', detail, 'Criar', false))) return;
    this.saving.set(true);
    const season = await request(this.api.createElementalSeason(this.form), 'Temporada criada.');
    this.saving.set(false);
    if (!season) return;
    this.form = this.emptyForm();
    this.changed.emit();
  }

  async openVariants(season: ElementalSeason) {
    this.managing.set(season);
    this.variants.set(null);
    this.variantSearch.set('');
    const items = await request(this.api.listSeasonVariants(season.id));
    if (this.managing()?.id === season.id) this.variants.set(items ?? []);
  }

  async toggleVariant(season: ElementalSeason, item: SeasonVariantItem, isAvailable: boolean) {
    this.togglingVariant.set(item.variantId);
    const result = await request(this.api.setSeasonVariant(season.id, item.variantId, { isAvailable }));
    this.togglingVariant.set(null);
    if (result === undefined) return;
    this.variants.update((items) => items?.map((v) => v.variantId === item.variantId ? { ...v, isAvailable } : v) ?? null);
    this.changed.emit();
  }
}
