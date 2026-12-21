import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { ContentsService, ElementalSeason, SeasonTheme, SeasonThemeHistory } from '../../../../core/api/generated';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';

const DEFAULT_THEME: SeasonTheme = { preset: 'neon', tagline: null, focus: 70, characters: true };
const PRESETS: { id: SeasonTheme['preset']; name: string; hint: string; colors: string }[] = [
  { id: 'neon', name: 'Assuma o Controle', hint: 'Paisagem digital em neon', colors: 'linear-gradient(120deg, #22d3ee, #a21caf)' },
  { id: 'tesouro', name: 'Caçadores de Tesouro', hint: 'Mapa dourado e mar tropical', colors: 'linear-gradient(120deg, #f5b942, #0e7490)' },
  { id: 'praia', name: 'No Corre', hint: 'Mar turquesa e pôr do sol', colors: 'linear-gradient(120deg, #ffb07a, #4fc7cc)' },
];
const DEVICES = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 780 } };

/** Visual da temporada no site. Publicar não ativa a temporada; cada salvamento vira uma versão nova. */
@Component({
  selector: 'app-season-theme',
  imports: [DatePipe, FormsModule, ToggleComponent],
  template: `
    @let item = form();
    <div class="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
      <div class="space-y-5">
        <fieldset>
          <legend class="field-label">Conjunto de arte e cores</legend>
          <div class="grid sm:grid-cols-3 gap-3">
            @for (preset of presets; track preset.id) {
              <button type="button" class="rounded-xl border p-3 text-left transition-colors" [attr.aria-pressed]="item.preset === preset.id"
                      [class]="item.preset === preset.id ? 'border-purple-500 bg-purple-500/10' : 'border-gray-800 hover:bg-white/5'"
                      (click)="change({ preset: preset.id })">
                <span class="block h-12 rounded-lg mb-2" [style.background]="preset.colors"></span>
                <span class="block text-sm font-bold text-white">{{ preset.name }}</span>
                <span class="block text-xs text-gray-500">{{ preset.hint }}</span>
              </button>
            }
          </div>
        </fieldset>
        <div>
          <label class="field-label" for="st-tagline">Chamada no topo (opcional)</label>
          <input id="st-tagline" class="field" maxlength="60" [ngModel]="item.tagline" (ngModelChange)="change({ tagline: $event || null })">
        </div>
        <div>
          <label class="field-label" for="st-focus">Ponto de foco da arte ({{ item.focus }}%)</label>
          <input id="st-focus" type="range" min="0" max="100" class="w-full accent-purple-500" [ngModel]="item.focus" (ngModelChange)="change({ focus: +$event })">
          <p class="mt-1 text-xs text-gray-500">Parte da imagem que continua visível quando a tela é estreita.</p>
        </div>
        <div class="flex items-center gap-3 text-sm text-gray-300">
          <app-toggle label="Mostrar personagens" [checked]="item.characters" (checkedChange)="change({ characters: $event })"></app-toggle> Mostrar personagens
        </div>

        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-ghost" [disabled]="busy()" (click)="save()">Salvar rascunho</button>
          <button type="button" class="btn-primary" [disabled]="busy()" (click)="saveAndPublish()">Salvar e publicar</button>
          @if (history()?.publishedVersion) {
            <button type="button" class="btn-ghost" [disabled]="busy()" (click)="publish(null)">Restaurar visual padrão</button>
          }
        </div>

        <div>
          <span class="field-label">Versões</span>
          @for (version of history()?.versions; track version.version) {
            <div class="flex items-center gap-3 border-t border-gray-800/60 py-2 text-xs text-gray-400">
              <span class="flex-1 min-w-0">
                <b class="text-white">v{{ version.version }}</b> · {{ presetName(version.config.preset) }} · {{ version.createdAt | date: 'dd/MM/yy HH:mm' }}
                @if (version.author) { · {{ version.author }} }
              </span>
              @if (version.isPublished) { <span class="font-bold text-emerald-400">No site</span> }
              <button type="button" class="text-purple-400 hover:underline" (click)="form.set({ ...version.config })">Abrir</button>
              @if (!version.isPublished) {
                <button type="button" class="text-purple-400 hover:underline" [disabled]="busy()" (click)="publish(version.version)">Publicar</button>
              }
            </div>
          } @empty {
            <p class="text-xs text-gray-500">{{ history() ? 'Nenhuma versão salva. A temporada usa o visual padrão do site.' : 'Carregando...' }}</p>
          }
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="field-label !mb-0">Prévia do site</span>
          <div class="flex gap-1">
            <button type="button" class="px-2 py-1 rounded text-xs" [class]="device() === 'desktop' ? 'bg-purple-600 text-white' : 'text-gray-400'" (click)="device.set('desktop')">Computador</button>
            <button type="button" class="px-2 py-1 rounded text-xs" [class]="device() === 'mobile' ? 'bg-purple-600 text-white' : 'text-gray-400'" (click)="device.set('mobile')">Celular</button>
          </div>
        </div>
        @if (frame(); as url) {
          <div class="relative mx-auto overflow-hidden rounded-xl border border-gray-800 bg-black" [style.width.px]="size().boxWidth" [style.height.px]="size().boxHeight">
            <iframe title="Prévia do tema no site" class="absolute left-0 top-0 origin-top-left border-0" [src]="url"
                    [style.width.px]="size().width" [style.height.px]="size().height" [style.transform]="'scale(' + size().scale + ')'"></iframe>
          </div>
          <a class="mt-2 inline-block text-xs text-purple-400 hover:underline" [href]="previewUrl()" target="_blank" rel="noopener">Abrir a prévia em outra aba</a>
          <p class="mt-1 text-xs text-gray-500">A prévia mostra o que está no formulário, antes de salvar.</p>
        } @else {
          <p class="rounded-xl border border-gray-800 p-4 text-xs text-gray-400">O endereço do site não está configurado neste painel (<code>siteUrl</code> em <code>environment.prod.ts</code>), por isso não há prévia. Salvar e publicar funcionam normalmente.</p>
        }
      </div>
    </div>`,
})
export class SeasonThemeComponent {
  private readonly api = inject(ContentsService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly season = input.required<ElementalSeason>();
  readonly presets = PRESETS;
  readonly form = signal<SeasonTheme>({ ...DEFAULT_THEME });
  readonly history = signal<SeasonThemeHistory | null>(null);
  readonly busy = signal(false);
  readonly device = signal<keyof typeof DEVICES>('desktop');
  readonly previewUrl = signal('');
  readonly frame = computed(() => this.previewUrl() ? this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl()) : null);
  readonly size = computed(() => {
    const { width, height } = DEVICES[this.device()];
    const scale = Math.min(360 / width, 520 / height);
    return { width, height, scale, boxWidth: width * scale, boxHeight: height * scale };
  });

  constructor() {
    effect(() => void this.load(this.season().id));
    // Espera a pessoa parar de digitar: cada endereço novo recarrega o site da prévia.
    effect((onCleanup) => {
      const url = this.urlOf(this.season().code, this.form());
      const timer = setTimeout(() => this.previewUrl.set(url), 400);
      onCleanup(() => clearTimeout(timer));
    });
  }

  presetName = (id: string) => PRESETS.find((preset) => preset.id === id)?.name ?? id;
  change(values: Partial<SeasonTheme>) { this.form.update((current) => ({ ...current, ...values })); }

  async save() {
    return this.run(this.api.saveSeasonTheme(this.season().id, this.form()), 'Rascunho salvo.');
  }

  async saveAndPublish() {
    if (!(await confirmAction('Publicar este tema no site?', `Vale para as páginas de ${this.season().name}. A temporada atual não muda.`, 'Publicar', false))) return;
    const saved = await this.run(this.api.saveSeasonTheme(this.season().id, this.form()), '');
    if (saved) await this.run(this.api.publishSeasonTheme(this.season().id, { version: saved.versions[0].version }), 'Tema publicado no site.');
  }

  async publish(version: number | null) {
    const [title, done] = version === null ? ['Voltar ao visual padrão do site?', 'Visual padrão restaurado.'] : [`Publicar a versão ${version}?`, 'Tema publicado no site.'];
    if (!(await confirmAction(title, `Vale para as páginas de ${this.season().name}. As versões continuam salvas.`, 'Confirmar', false))) return;
    await this.run(this.api.publishSeasonTheme(this.season().id, { version }), done);
  }

  private async load(id: number) {
    const history = await request(this.api.listSeasonThemes(id));
    if (!history || id !== this.season().id) return;
    this.history.set(history);
    const start = history.versions.find((version) => version.isPublished) ?? history.versions[0];
    if (start) this.form.set({ ...start.config });
  }

  private async run(call: Observable<SeasonThemeHistory>, message: string) {
    this.busy.set(true);
    const history = await request(call, message || undefined);
    this.busy.set(false);
    if (history) this.history.set(history);
    return history;
  }

  private urlOf(code: string, theme: SeasonTheme) {
    if (!environment.siteUrl) return '';
    const query = new URLSearchParams({ temporada: code, previa: theme.preset, foco: String(theme.focus), personagens: theme.characters ? '1' : '0' });
    if (theme.tagline) query.set('chamada', theme.tagline);
    return `${environment.siteUrl}/elementario?${query}`;
  }
}
