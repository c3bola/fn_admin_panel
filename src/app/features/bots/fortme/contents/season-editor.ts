import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ContentsService, ElementalSeason, SeasonMosaicConfig } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { SeasonThemeComponent } from './season-theme';

export type SeasonEditorTab = 'info' | 'mosaic' | 'theme';

export const DEFAULT_MOSAIC_FORM: Required<SeasonMosaicConfig> = {
  layout: 'grid',
  columns: null,
  tileSize: 132,
  gap: 12,
  backgroundColor: '#2a1369',
  backgroundEndColor: '#110d36',
  backgroundImageUrl: null,
  showNames: true,
  showCategorySubtitle: true,
  showProgressBar: true,
  missingOpacity: 35,
  missingGrayscale: true,
  spriteScale: 1,
};

function mergeMosaic(raw?: SeasonMosaicConfig | null): Required<SeasonMosaicConfig> {
  return {
    ...DEFAULT_MOSAIC_FORM,
    ...(raw ?? {}),
    layout: raw?.layout === 'categories' ? 'categories' : 'grid',
    columns: raw?.columns ?? null,
    backgroundImageUrl: raw?.backgroundImageUrl ?? null,
  };
}

@Component({
  selector: 'app-season-editor',
  imports: [FormsModule, RouterLink, AssetUrlPipe, ImageInputComponent, ModalComponent, SeasonThemeComponent, ToggleComponent],
  template: `
    @let item = form();
    <app-modal [heading]="item.name + ' (' + item.code + ')'" subtitle="Dados exibidos no site Elementário e formato do mosaico da coleção no site" width="max-w-4xl" (closed)="closed.emit()">
      <div class="space-y-5">
        <div class="flex gap-2 border-b border-gray-800/60 pb-3">
          <button type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  [class]="tab() === 'info' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5'"
                  (click)="tab.set('info')">Dados da temporada</button>
          <button type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  [class]="tab() === 'mosaic' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5'"
                  (click)="tab.set('mosaic')">Mosaico do site</button>
          <button type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  [class]="tab() === 'theme' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5'"
                  (click)="tab.set('theme')">Tema do site</button>
        </div>

        @if (tab() === 'info') {
          <div class="grid lg:grid-cols-[1fr_290px] gap-6 items-start">
            <div class="grid md:grid-cols-[200px_1fr] gap-5">
              <div class="space-y-4">
                <div>
                  <span class="field-label">Imagem do cartão no site</span>
                  <app-image-input height="h-40" [(url)]="item.imageUrl"></app-image-input>
                  <p class="mt-1 text-xs text-gray-500">Sem imagem, o cartão mostra artes de elementais sobre a cor.</p>
                </div>
                <label class="flex items-center gap-3 text-sm text-gray-300">
                  <input type="color" class="h-8 w-10 bg-transparent cursor-pointer" [ngModel]="item.themeColor || '#7c3aed'" (ngModelChange)="item.themeColor = $event">
                  <span>Cor da temporada <span class="text-xs text-gray-500 font-mono">{{ item.themeColor || '#7c3aed' }}</span></span>
                </label>
              </div>
              <div class="space-y-4">
                <div><label class="field-label" for="se-name">Nome</label><input id="se-name" maxlength="100" class="field" [(ngModel)]="item.name"></div>
                <div class="grid grid-cols-2 gap-4">
                  <div><label class="field-label" for="se-chapter">Capítulo</label><input id="se-chapter" type="number" min="0" class="field" [(ngModel)]="item.chapter"></div>
                  <div><label class="field-label" for="se-number">Temporada</label><input id="se-number" type="number" min="0" class="field" [(ngModel)]="item.seasonNumber"></div>
                </div>
                <div>
                  <label class="field-label" for="se-description">Descrição no site</label>
                  <textarea id="se-description" rows="4" maxlength="500" class="field resize-none"
                            placeholder="Texto exibido no topo da página da temporada no Elementário..."
                            [(ngModel)]="item.description"></textarea>
                </div>
              </div>
            </div>

            <!-- Prévia ao vivo de como a temporada é exibida no site Elementário -->
            <div class="space-y-3">
              <span class="field-label !mb-0">Prévia no site Elementário</span>

              <div class="rounded-2xl overflow-hidden relative border border-white/10 p-4 min-h-[124px] flex flex-col justify-end"
                   [style.background]="'linear-gradient(135deg, ' + (item.themeColor || '#7c3aed') + ', #110d36)'">
                @if (item.imageUrl) {
                  <img [src]="item.imageUrl | assetUrl" alt="" class="absolute inset-0 w-full h-full object-cover">
                  <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent"></div>
                }
                <div class="relative z-10">
                  <span class="block text-[10px] uppercase tracking-wider font-bold text-purple-200">{{ seasonPeriod() }}</span>
                  <h3 class="text-base font-extrabold text-white truncate">{{ item.name.trim() || 'Nome da temporada' }}</h3>
                </div>
              </div>

              <div class="rounded-2xl border border-gray-800 bg-[#0b071b] p-4 space-y-2">
                <p class="text-[10px] uppercase tracking-widest font-bold text-purple-400">Fortnite</p>
                <div class="flex flex-wrap items-center gap-2">
                  <h4 class="text-lg font-extrabold text-white leading-tight">{{ item.name.trim() || 'Nome da temporada' }}</h4>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" [style.background]="item.themeColor || '#7c3aed'">{{ seasonPeriod() }}</span>
                </div>
                <p class="text-xs text-gray-300 leading-relaxed">
                  {{ item.description?.trim() || ('Colecione todos os elementais de ' + (item.name.trim() || item.code) + ' e suas variantes.') }}
                </p>
                <p class="text-[11px] text-gray-500 pt-1">{{ item.availableVariants }} variações liberadas</p>
              </div>
            </div>
          </div>
        } @else if (tab() === 'theme') {
          <app-season-theme [season]="season()"></app-season-theme>
        } @else {
          <div class="grid lg:grid-cols-[1fr_290px] gap-6 items-start">
            <div class="space-y-4">
              <div class="grid sm:grid-cols-2 gap-4">
                <div>
                  <label class="field-label" for="m-layout">Disposição dos elementais</label>
                  <select id="m-layout" class="field" [(ngModel)]="item.mosaicConfig.layout">
                    <option value="grid">Grade contínua</option>
                    <option value="categories">Agrupado por categorias</option>
                  </select>
                </div>
                <div>
                  <label class="field-label" for="m-columns">Colunas por linha</label>
                  <input id="m-columns" type="number" min="3" max="16" class="field" placeholder="Automático"
                         [ngModel]="item.mosaicConfig.columns"
                         (ngModelChange)="item.mosaicConfig.columns = $event ? +$event : null">
                  <p class="mt-1 text-[11px] text-gray-500">Deixe vazio para ajuste automático (3 a 16).</p>
                </div>
              </div>

              <div class="grid sm:grid-cols-3 gap-4">
                <div>
                  <label class="field-label" for="m-tile">Tamanho do card ({{ item.mosaicConfig.tileSize }}px)</label>
                  <input id="m-tile" type="range" min="80" max="220" step="4" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.tileSize">
                </div>
                <div>
                  <label class="field-label" for="m-gap">Espaçamento ({{ item.mosaicConfig.gap }}px)</label>
                  <input id="m-gap" type="range" min="4" max="32" step="2" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.gap">
                </div>
                <div>
                  <label class="field-label" for="m-scale">Escala da arte ({{ item.mosaicConfig.spriteScale }}x)</label>
                  <input id="m-scale" type="range" min="0.5" max="1.5" step="0.05" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.spriteScale">
                </div>
              </div>

              <div class="grid sm:grid-cols-2 gap-4">
                <div>
                  <span class="field-label">Cores do gradiente de fundo</span>
                  <div class="flex items-center gap-4 pt-1">
                    <label class="flex items-center gap-2 text-xs text-gray-300"><input type="color" class="h-8 w-9 bg-transparent cursor-pointer" [(ngModel)]="item.mosaicConfig.backgroundColor"> Topo</label>
                    <label class="flex items-center gap-2 text-xs text-gray-300"><input type="color" class="h-8 w-9 bg-transparent cursor-pointer" [(ngModel)]="item.mosaicConfig.backgroundEndColor"> Base</label>
                  </div>
                </div>
                <div>
                  <label class="field-label" for="m-opacity">Opacidade dos não coletados ({{ item.mosaicConfig.missingOpacity }}%)</label>
                  <input id="m-opacity" type="range" min="10" max="100" step="5" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.missingOpacity">
                </div>
              </div>

              <div>
                <span class="field-label">Imagem de fundo personalizada (opcional)</span>
                <app-image-input height="h-28" label="Enviar fundo do mosaico desta temporada" [(url)]="item.mosaicConfig.backgroundImageUrl"></app-image-input>
              </div>

              <div class="grid sm:grid-cols-2 gap-3 pt-1">
                <div class="flex items-center justify-between text-xs text-gray-300 bg-[#06040e] border border-gray-800/60 rounded-xl px-3 py-2.5">
                  <span>Exibir nomes nos cards</span>
                  <app-toggle label="Exibir nomes" [checked]="item.mosaicConfig.showNames" (checkedChange)="item.mosaicConfig.showNames = $event"></app-toggle>
                </div>
                <div class="flex items-center justify-between text-xs text-gray-300 bg-[#06040e] border border-gray-800/60 rounded-xl px-3 py-2.5">
                  <span>Subtítulo de categoria</span>
                  <app-toggle label="Subtítulo de categoria" [checked]="item.mosaicConfig.showCategorySubtitle" (checkedChange)="item.mosaicConfig.showCategorySubtitle = $event"></app-toggle>
                </div>
                <div class="flex items-center justify-between text-xs text-gray-300 bg-[#06040e] border border-gray-800/60 rounded-xl px-3 py-2.5">
                  <span>Barra de progresso no topo</span>
                  <app-toggle label="Barra de progresso" [checked]="item.mosaicConfig.showProgressBar" (checkedChange)="item.mosaicConfig.showProgressBar = $event"></app-toggle>
                </div>
                <div class="flex items-center justify-between text-xs text-gray-300 bg-[#06040e] border border-gray-800/60 rounded-xl px-3 py-2.5">
                  <span>Faltantes em preto e branco</span>
                  <app-toggle label="Preto e branco" [checked]="item.mosaicConfig.missingGrayscale" (checkedChange)="item.mosaicConfig.missingGrayscale = $event"></app-toggle>
                </div>
              </div>
            </div>

            <!-- Pré-visualização ao vivo do mosaico do site -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="field-label !mb-0">Prévia no site</span>
                <button type="button" class="text-[11px] text-purple-400 hover:text-purple-300" (click)="resetMosaic()">Restaurar padrão</button>
              </div>
              <div class="rounded-2xl border border-gray-800 overflow-hidden p-3 space-y-2.5 relative"
                   [style.background]="'linear-gradient(180deg, ' + item.mosaicConfig.backgroundColor + ', ' + item.mosaicConfig.backgroundEndColor + ')'">
                @if (item.mosaicConfig.backgroundImageUrl) {
                  <img [src]="item.mosaicConfig.backgroundImageUrl | assetUrl" alt="" class="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none">
                }
                <div class="relative z-10 space-y-2">
                  <div class="flex items-center justify-between text-[10px]">
                    <span class="font-bold text-white truncate">Elementário · {{ item.code }}</span>
                    <span class="font-bold text-purple-300">67%</span>
                  </div>
                  @if (item.mosaicConfig.showProgressBar) {
                    <div class="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                      <div class="h-full w-2/3 rounded-full" [style.background]="item.themeColor || '#b44df8'"></div>
                    </div>
                  }
                  @if (item.mosaicConfig.layout === 'categories') {
                    <div class="space-y-1.5">
                      <div class="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-[9px] font-bold text-white flex justify-between"><span>ÁGUA</span><span>2/3</span></div>
                      <div class="grid" [style.gridTemplateColumns]="'repeat(' + previewCols() + ', minmax(0, 1fr))'" [style.gap.px]="previewGap()">
                        @for (slot of previewSlots.slice(0, previewCols()); track slot.id) {
                          <div class="aspect-square rounded-lg border flex flex-col items-center justify-center p-1"
                               [class]="slot.owned ? 'bg-purple-500/30 border-purple-400' : 'bg-[#1b1547]/80 border-[#3b2a78]'"
                               [style.opacity]="slot.owned ? 1 : item.mosaicConfig.missingOpacity / 100"
                               [style.filter]="!slot.owned && item.mosaicConfig.missingGrayscale ? 'grayscale(1)' : 'none'">
                            <span class="text-xs">💧</span>
                            @if (item.mosaicConfig.showNames) { <span class="text-[7px] text-white truncate max-w-full">El. {{ slot.id }}</span> }
                          </div>
                        }
                      </div>
                      <div class="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-bold text-white flex justify-between"><span>FOGO</span><span>2/3</span></div>
                      <div class="grid" [style.gridTemplateColumns]="'repeat(' + previewCols() + ', minmax(0, 1fr))'" [style.gap.px]="previewGap()">
                        @for (slot of previewSlots.slice(0, previewCols()); track slot.id) {
                          <div class="aspect-square rounded-lg border flex flex-col items-center justify-center p-1"
                               [class]="slot.owned ? 'bg-amber-500/30 border-amber-400' : 'bg-[#1b1547]/80 border-[#3b2a78]'"
                               [style.opacity]="slot.owned ? 1 : item.mosaicConfig.missingOpacity / 100"
                               [style.filter]="!slot.owned && item.mosaicConfig.missingGrayscale ? 'grayscale(1)' : 'none'">
                            <span class="text-xs">🔥</span>
                            @if (item.mosaicConfig.showNames) { <span class="text-[7px] text-white truncate max-w-full">El. {{ slot.id }}</span> }
                          </div>
                        }
                      </div>
                    </div>
                  } @else {
                    <div class="grid" [style.gridTemplateColumns]="'repeat(' + previewCols() + ', minmax(0, 1fr))'" [style.gap.px]="previewGap()">
                      @for (slot of previewSlots; track slot.id) {
                        <div class="aspect-square rounded-lg border flex flex-col items-center justify-center p-1"
                             [class]="slot.owned ? 'bg-purple-500/30 border-purple-400' : 'bg-[#1b1547]/80 border-[#3b2a78]'"
                             [style.opacity]="slot.owned ? 1 : item.mosaicConfig.missingOpacity / 100"
                             [style.filter]="!slot.owned && item.mosaicConfig.missingGrayscale ? 'grayscale(1)' : 'none'">
                          <span class="text-xs">{{ slot.icon }}</span>
                          @if (item.mosaicConfig.showNames) { <span class="text-[7px] text-white truncate max-w-full">El. {{ slot.id }}</span> }
                          @if (item.mosaicConfig.showNames && item.mosaicConfig.showCategorySubtitle) { <span class="text-[6px] text-purple-200/70 truncate max-w-full">Cat.</span> }
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
              <p class="text-[11px] text-gray-500">
                Usado ao gerar a imagem da coleção no <strong>site Elementário</strong>. O mosaico do <strong>FortMeBot</strong> usa o modelo do
                <a routerLink="/ferramentas/fabric" (click)="closed.emit()" class="text-purple-400 hover:underline">Editor Fabric</a>.
              </p>
            </div>
          </div>
        }
      </div>
      <div footer class="flex justify-end gap-2">
        <button type="button" class="btn-ghost" (click)="closed.emit()">{{ tab() === 'theme' ? 'Fechar' : 'Cancelar' }}</button>
        @if (tab() !== 'theme') {
          <button type="button" class="btn-primary" [disabled]="saving() || !item.name.trim()" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button>
        }
      </div>
    </app-modal>`,
})
export class SeasonEditorComponent {
  private readonly api = inject(ContentsService);
  readonly season = input.required<ElementalSeason>();
  readonly initialTab = input<SeasonEditorTab>('info');
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly tab = linkedSignal(() => this.initialTab());
  readonly form = linkedSignal(() => ({
    ...this.season(),
    mosaicConfig: mergeMosaic(this.season().mosaicConfig),
  }));
  readonly saving = signal(false);
  readonly previewSlots = [
    { id: 1, owned: true, icon: '💧' },
    { id: 2, owned: true, icon: '🔥' },
    { id: 3, owned: false, icon: '🌪️' },
    { id: 4, owned: true, icon: '🌱' },
    { id: 5, owned: false, icon: '⚡' },
    { id: 6, owned: true, icon: '❄️' },
    { id: 7, owned: true, icon: '✨' },
    { id: 8, owned: false, icon: '🌙' },
  ];
  readonly previewCols = computed(() => Math.min(6, Math.max(3, this.form().mosaicConfig.columns ?? 4)));
  readonly previewGap = computed(() => Math.max(3, Math.round(this.form().mosaicConfig.gap / 3)));
  readonly seasonPeriod = computed(() => {
    const { chapter, seasonNumber, code } = this.form();
    const parts = [chapter != null ? `Capítulo ${chapter}` : '', seasonNumber != null ? `Temporada ${seasonNumber}` : ''].filter(Boolean);
    return parts.join(' · ') || code;
  });

  resetMosaic() {
    this.form.update((current) => ({ ...current, mosaicConfig: { ...DEFAULT_MOSAIC_FORM } }));
  }

  async save() {
    const { id, name, chapter, seasonNumber, description, themeColor, imageUrl, mosaicConfig } = this.form();
    this.saving.set(true);
    const result = await request(
      this.api.updateElementalSeason(id, { name, chapter, seasonNumber, description, themeColor, imageUrl, mosaicConfig }),
      'Temporada e formato do mosaico salvos.',
    );
    this.saving.set(false);
    if (result) this.saved.emit();
  }
}
