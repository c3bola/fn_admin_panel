import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContentsService, ElementalSeason, SeasonVariantItem } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { SeasonEditorComponent, SeasonEditorTab } from './season-editor';

function formatSeasonPeriod(season: { chapter?: number | null; seasonNumber?: number | null; code?: string | null }): string {
  const parts = [
    season.chapter != null ? `Capítulo ${season.chapter}` : '',
    season.seasonNumber != null ? `Temporada ${season.seasonNumber}` : '',
  ].filter(Boolean);
  return parts.join(' · ') || season.code?.trim().toUpperCase() || 'Nova temporada';
}

@Component({
  selector: 'app-elemental-seasons',
  host: { class: 'block' },
  imports: [FormsModule, AssetUrlPipe, ImageInputComponent, ModalComponent, ToggleComponent, SeasonEditorComponent],
  template: `
    <div class="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
      <ul class="panel divide-y divide-gray-800/40">
        @for (season of seasons(); track season.id) {
          <li class="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <!-- Miniatura como exibida no site Elementário -->
            <div class="w-full sm:w-36 h-24 rounded-xl overflow-hidden relative shrink-0 border border-white/10 flex flex-col justify-end p-2.5"
                 [style.background]="'linear-gradient(135deg, ' + (season.themeColor || '#6b21d8') + ', #110d36)'">
              @if (season.imageUrl) {
                <img [src]="season.imageUrl | assetUrl" alt="" class="absolute inset-0 w-full h-full object-cover">
                <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"></div>
              }
              <div class="relative z-10 min-w-0">
                <span class="block text-[9px] uppercase tracking-wider font-semibold text-purple-200 truncate">{{ period(season) }}</span>
                <span class="block text-xs font-extrabold text-white truncate">{{ season.name }}</span>
              </div>
              @if (season.isActive) {
                <span class="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-green-500/90 text-black">ATUAL</span>
              }
            </div>

            <div class="flex-1 min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-bold text-white truncate">{{ season.name }}</h2>
                <span class="text-xs font-mono text-gray-500">{{ season.code }}</span>
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-white/5 text-purple-300 border border-purple-500/20">{{ period(season) }}</span>
              </div>
              <p class="text-xs text-gray-400 line-clamp-2">
                {{ season.description || ('Colecione todos os elementais de ' + season.name + ' e suas variantes.') }}
              </p>
              <p class="text-[11px] text-gray-500 flex flex-wrap items-center gap-2">
                <span>{{ season.availableVariants }} variações liberadas</span>
                <span>·</span>
                <span>Mosaico do site: {{ season.mosaicConfig?.layout === 'categories' ? 'Por categorias' : 'Grade' }} ({{ season.mosaicConfig?.columns ? season.mosaicConfig?.columns + ' col.' : 'auto' }})</span>
                @if (season.themeColor) {
                  <span>·</span>
                  <span class="inline-flex items-center gap-1">
                    <span class="inline-block h-2.5 w-2.5 rounded-full border border-white/20" [style.background]="season.themeColor"></span>
                    {{ season.themeColor }}
                  </span>
                }
              </p>
            </div>

            <div class="flex flex-wrap sm:flex-col gap-1.5 shrink-0">
              <div class="flex flex-wrap gap-1.5">
                <button type="button" class="btn-ghost text-xs !py-1.5 !px-2.5" (click)="openVariants(season)">Elementais</button>
                <button type="button" class="btn-ghost text-xs !py-1.5 !px-2.5" (click)="openEditor(season, 'theme')">Tema</button>
                <button type="button" class="btn-ghost text-xs !py-1.5 !px-2.5" (click)="openEditor(season, 'mosaic')">Mosaico</button>
                <button type="button" class="btn-ghost text-xs !py-1.5 !px-2.5" (click)="openEditor(season, 'info')">Editar</button>
              </div>
              @if (!season.isActive) {
                <button type="button" class="btn-ghost text-xs !py-1.5 !px-2.5 text-green-400 hover:text-green-300" (click)="activate(season)">Tornar atual</button>
              }
            </div>
          </li>
        } @empty {
          <li class="p-8 text-center text-sm text-gray-500">Nenhuma temporada cadastrada.</li>
        }
      </ul>

      <form class="panel p-5 space-y-4" (ngSubmit)="create()">
        <div>
          <h2 class="panel-title">Nova temporada</h2>
          <p class="text-xs text-gray-500 mt-0.5">Preencha os dados exibidos no site Elementário. Todos os elementais começam no cofre até serem liberados.</p>
        </div>

        <!-- Prévia ao vivo do cartão no site -->
        <div class="rounded-2xl overflow-hidden relative border border-white/10 p-4 min-h-[116px] flex flex-col justify-end"
             [style.background]="'linear-gradient(135deg, ' + (form.themeColor || '#7c3aed') + ', #110d36)'">
          @if (form.imageUrl) {
            <img [src]="form.imageUrl | assetUrl" alt="" class="absolute inset-0 w-full h-full object-cover">
            <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent"></div>
          }
          <div class="relative z-10 space-y-0.5">
            <span class="block text-[10px] uppercase tracking-wider font-bold text-purple-200">{{ period(form) }}</span>
            <p class="text-base font-extrabold text-white truncate">{{ form.name.trim() || 'Nome da temporada' }}</p>
            <p class="text-[11px] text-gray-200/80 line-clamp-2">
              {{ form.description.trim() || ('Colecione todos os elementais de ' + (form.name.trim() || 'Nova Temporada') + ' e suas variantes.') }}
            </p>
          </div>
        </div>

        <div>
          <span class="field-label">Imagem do cartão no site</span>
          <app-image-input height="h-32" label="Enviar capa da temporada" [(url)]="form.imageUrl"></app-image-input>
        </div>

        <div class="grid grid-cols-[1fr_auto] gap-3 items-end">
          <div><label class="field-label" for="season-code">Código</label><input id="season-code" name="code" maxlength="20" class="field" placeholder="C7S1" [(ngModel)]="form.code"></div>
          <label class="flex items-center gap-2 text-xs text-gray-300 pb-2 cursor-pointer">
            <input type="color" name="themeColor" class="h-8 w-10 bg-transparent cursor-pointer" [(ngModel)]="form.themeColor">
            <span>Cor</span>
          </label>
        </div>

        <div><label class="field-label" for="season-name">Nome</label><input id="season-name" name="name" maxlength="100" class="field" placeholder="Ex: Pacífico" [(ngModel)]="form.name"></div>

        <div class="grid grid-cols-2 gap-3">
          <div><label class="field-label" for="season-chapter">Capítulo</label><input id="season-chapter" name="chapter" type="number" min="0" class="field" [(ngModel)]="form.chapter"></div>
          <div><label class="field-label" for="season-number">Temporada</label><input id="season-number" name="seasonNumber" type="number" min="0" class="field" [(ngModel)]="form.seasonNumber"></div>
        </div>

        <div>
          <label class="field-label" for="season-description">Descrição no site</label>
          <textarea id="season-description" name="description" rows="2" maxlength="500" class="field resize-none"
                    placeholder="Texto exibido no topo da página da temporada no Elementário..."
                    [(ngModel)]="form.description"></textarea>
        </div>

        <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
          <input type="checkbox" name="activate" class="accent-purple-600" [(ngModel)]="form.activate">
          Tornar esta a temporada atual imediatamente
        </label>

        <button type="submit" class="btn-primary w-full" [disabled]="saving() || !form.code.trim() || !form.name.trim()">
          {{ form.activate ? 'Criar e tornar atual' : 'Criar temporada' }}
        </button>
      </form>
    </div>

    @if (editing(); as edit) {
      <app-season-editor [season]="edit.season" [initialTab]="edit.tab" (saved)="editing.set(null); changed.emit()" (closed)="editing.set(null)"></app-season-editor>
    }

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
            } @empty {
              <li class="py-8 text-center text-sm text-gray-500">{{ variants() ? 'Nenhuma variação encontrada.' : 'Carregando...' }}</li>
            }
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
  readonly editing = signal<{ season: ElementalSeason; tab: SeasonEditorTab } | null>(null);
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

  private emptyForm() {
    return {
      code: '',
      name: '',
      chapter: null as number | null,
      seasonNumber: null as number | null,
      description: '',
      themeColor: '#7c3aed',
      imageUrl: null as string | null | undefined,
      activate: true,
    };
  }

  period(season: { chapter?: number | null; seasonNumber?: number | null; code?: string | null }): string {
    return formatSeasonPeriod(season);
  }

  openEditor(season: ElementalSeason, tab: SeasonEditorTab) {
    this.editing.set({ season, tab });
  }

  async activate(season: ElementalSeason) {
    if (!(await confirmAction(`Tornar ${season.name} a temporada atual?`, 'O bot e o site passam a exibir as variações disponíveis nela como temporada atual.', 'Confirmar', false))) return;
    if (await request(this.api.activateElementalSeason(season.id), 'Temporada alterada.')) this.changed.emit();
  }

  async create() {
    const detail = this.form.activate
      ? 'Ela se tornará a temporada atual e começará com todos os elementais no cofre.'
      : 'Ela será criada em segundo plano (sem trocar a temporada atual), com todos os elementais no cofre.';
    if (!(await confirmAction('Criar a temporada?', detail, 'Criar', false))) return;
    this.saving.set(true);
    const season = await request(this.api.createElementalSeason({
      code: this.form.code.trim(),
      name: this.form.name.trim(),
      chapter: this.form.chapter,
      seasonNumber: this.form.seasonNumber,
      description: this.form.description.trim() || null,
      themeColor: this.form.themeColor || null,
      imageUrl: this.form.imageUrl ?? null,
      activate: this.form.activate,
    }), 'Temporada criada.');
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
