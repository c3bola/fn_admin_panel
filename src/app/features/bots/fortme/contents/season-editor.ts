import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ContentsService, ElementalSeason, SeasonMosaicConfig } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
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
  imports: [FormsModule, RouterLink, AssetUrlPipe, ImageInputComponent, ModalComponent, SeasonThemeComponent],
  template: `
    @let item = form();
    <app-modal [heading]="item.name + ' (' + item.code + ')'" subtitle="Dados exibidos no site Elementário e ajustes do mosaico da temporada" width="max-w-4xl" (closed)="closed.emit()">
      <div class="space-y-5">
        <div class="flex gap-2 border-b border-gray-800/60 pb-3">
          <button type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  [class]="tab() === 'info' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5'"
                  (click)="tab.set('info')">Dados da temporada</button>
          <button type="button" class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  [class]="tab() === 'mosaic' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5'"
                  (click)="tab.set('mosaic')">Mosaico</button>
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
          <div class="space-y-4">
            <p class="text-xs text-gray-400">
              Ajustes desta temporada para o mosaico do FortMeBot e para a imagem da coleção que se baixa no Elementário. O desenho, os textos e as cores ficam no
              <a routerLink="/ferramentas/fabric" (click)="closed.emit()" class="text-purple-400 hover:underline">Fabric</a>; a arte da imagem do Elementário acompanha o tema do site.
            </p>
            <div class="grid sm:grid-cols-2 gap-4">
              <div>
                <label class="field-label" for="m-gap">Espaçamento ({{ item.mosaicConfig.gap }}px)</label>
                <input id="m-gap" type="range" min="4" max="32" step="2" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.gap">
              </div>
              <div>
                <label class="field-label" for="m-scale">Escala da arte ({{ item.mosaicConfig.spriteScale }}x)</label>
                <input id="m-scale" type="range" min="0.5" max="1.5" step="0.05" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.spriteScale">
              </div>
              <div>
                <label class="field-label" for="m-opacity">Opacidade dos não coletados ({{ item.mosaicConfig.missingOpacity }}%)</label>
                <input id="m-opacity" type="range" min="10" max="100" step="5" class="w-full accent-purple-500" [(ngModel)]="item.mosaicConfig.missingOpacity">
              </div>
              <div>
                <label class="field-label" for="m-columns">Colunas por linha (só no bot)</label>
                <input id="m-columns" type="number" min="3" max="16" class="field" placeholder="Automático"
                       [ngModel]="item.mosaicConfig.columns"
                       (ngModelChange)="item.mosaicConfig.columns = $event ? +$event : null">
              </div>
            </div>
            <div>
              <span class="field-label">Imagem de fundo personalizada (opcional)</span>
              <app-image-input height="h-28" label="Enviar fundo do mosaico desta temporada" [(url)]="item.mosaicConfig.backgroundImageUrl"></app-image-input>
              <p class="mt-1 text-xs text-gray-500">No Elementário, ela substitui o fundo do tema.</p>
            </div>
            <button type="button" class="text-xs text-purple-400 hover:text-purple-300" (click)="resetMosaic()">Restaurar padrão</button>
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
