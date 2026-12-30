import { Component, computed, inject, signal } from '@angular/core';
import { FortcardsAlbumLevels, FortcardsAlbumLevelsInput, FortcardsSeason, FortcardsSeasonLevelException, FortcardsService } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { LevelListComponent } from './level-list';
import { fromAt, fromPercent, levelsError, MAX_CARDS, seasonTitle, Step, toAt, toPercent } from './levels';

type Seasons = FortcardsAlbumLevelsInput['seasons'];
const keyOf = ({ chapter, season }: { chapter: number; season: string | null }) => `${chapter}/${season}`;

/** Os níveis do álbum inteiro e, quando ligados, os de cada temporada. */
@Component({
  selector: 'app-fortcards-album-levels',
  host: { class: 'block' },
  imports: [LevelListComponent, ToggleComponent],
  template: `
    @if (draft(); as value) {
      <form class="space-y-6" (submit)="$event.preventDefault(); save()">
        <section class="panel p-5 space-y-5" aria-labelledby="fc-al-album">
          <div class="flex items-start justify-between gap-6"><div><h2 id="fc-al-album" class="font-bold text-gray-100">Níveis do álbum</h2><p class="text-xs text-gray-400 mt-0.5">Aparecem em Meu álbum e no começo do site. Contam os cards diferentes, então uma skin nova do jogo não derruba o nível de ninguém.</p></div>
            <app-toggle label="Níveis do álbum" [checked]="value.isEnabled" (checkedChange)="change({ isEnabled: $event })"></app-toggle></div>
          @if (value.isEnabled) {
            <div class="flex items-start justify-between gap-6"><div><p class="text-sm font-semibold text-gray-200">Mostrar a parte da coleção</p><p class="text-xs text-gray-400 mt-0.5">A porcentagem dos cards disponíveis que a pessoa já tem, ao lado do nível.</p></div>
              <app-toggle label="Mostrar a parte da coleção" [checked]="value.showCollection" (checkedChange)="change({ showCollection: $event })"></app-toggle></div>
            <app-level-list [steps]="albumSteps()" unit="Cards diferentes" [max]="maxCards" [limit]="30" (changed)="setAlbum($event)"></app-level-list>
            <button type="button" class="btn-ghost" (click)="restoreAlbum()">Voltar aos níveis originais</button>
          }
        </section>
        <section class="panel p-5 space-y-5" aria-labelledby="fc-al-seasons">
          <div class="flex items-start justify-between gap-6"><div><h2 id="fc-al-seasons" class="font-bold text-gray-100">Níveis por temporada</h2><p class="text-xs text-gray-400 mt-0.5">Cada temporada ganha o próprio nível em Meu álbum, pela parte dos cards dela que a pessoa já tem. Funciona também com os níveis do álbum desligados.</p></div>
            <app-toggle label="Níveis por temporada" [checked]="value.seasons.isEnabled" (checkedChange)="changeSeasons({ isEnabled: $event })"></app-toggle></div>
          @if (value.seasons.isEnabled) {
            <div><h3 class="text-sm font-semibold text-gray-200 mb-2">Para todas as temporadas</h3>
              <app-level-list [steps]="seasonSteps()" unit="% da temporada" [max]="100" (changed)="setSeasons($event)"></app-level-list>
              <button type="button" class="btn-ghost mt-3" (click)="restoreSeasons()">Voltar aos níveis originais</button></div>
            <div class="space-y-4 border-t border-gray-800/60 pt-5"><div><h3 class="text-sm font-semibold text-gray-200">Temporadas diferentes</h3><p class="text-xs text-gray-400 mt-0.5">Escolha as que têm níveis próprios ou as que ficam sem nível. As outras seguem a lista acima.</p></div>
              @for (item of exceptions(); track item.key) {
                <div class="rounded-xl border border-gray-800/60 p-4 space-y-3">
                  <div class="flex flex-wrap items-center gap-3"><p class="font-semibold text-gray-100 mr-auto">{{ item.title }}</p>
                    <div class="w-44"><select class="field" [attr.aria-label]="'Regra, ' + item.title" (change)="setRule(item.key, $any($event.target).value === 'hidden')"><option value="own" [selected]="!item.isHidden">Níveis próprios</option><option value="hidden" [selected]="item.isHidden">Sem nível</option></select></div>
                    <button type="button" class="btn-ghost" [attr.aria-label]="'Tirar ' + item.title + ' da lista'" (click)="removeException(item.key)">Tirar da lista</button></div>
                  @if (!item.isHidden) { <app-level-list [steps]="item.steps" unit="% da temporada" [max]="100" [of]="', ' + item.title" (changed)="setException(item.key, $event)"></app-level-list> }
                </div>
              }
              <div class="flex flex-wrap items-end gap-3"><div class="w-72"><label class="field-label" for="fc-al-season">Temporada</label>
                <select id="fc-al-season" class="field" #season (change)="picked.set(season.value)"><option value="" [selected]="!picked()">Escolha uma temporada</option>@for (item of free(); track item.key) { <option [value]="item.key" [selected]="picked() === item.key">{{ item.title }}</option> }</select></div>
                <button type="button" class="btn-ghost" [disabled]="!picked()" (click)="addException()">Adicionar temporada</button></div>
            </div>
          }
        </section>
        <div class="flex flex-wrap items-start justify-between gap-4">
          <ul class="text-xs text-gray-400 space-y-1 max-w-3xl list-disc pl-4">
            <li>Ao salvar, todo mundo passa na hora para o nível que corresponde aos cards que já tem. Quem estava num nível que ficou mais difícil desce.</li>
            <li>O nível de uma temporada também pode descer quando você libera mais cards dela, porque a conta é em porcentagem.</li>
            <li>Na temporada só contam os cards que a pessoa pode receber ou já tem. Skins do Clubinho não pesam para quem não assina.</li>
          </ul>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar níveis' }}</button>
        </div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os níveis.' }}</p> }`,
})
export class FortcardsAlbumLevelsComponent {
  private readonly api = inject(FortcardsService);
  readonly draft = signal<FortcardsAlbumLevelsInput | null>(null);
  private readonly original = signal<FortcardsAlbumLevelsInput | null>(null);
  private readonly periods = signal<FortcardsSeason[]>([]);
  readonly picked = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly maxCards = MAX_CARDS;

  readonly albumSteps = computed(() => fromAt(this.draft()?.levels ?? []));
  readonly seasonSteps = computed(() => fromPercent(this.draft()?.seasons.levels ?? []));
  readonly exceptions = computed(() => (this.draft()?.seasons.exceptions ?? []).map((item) => ({ key: keyOf(item), title: seasonTitle(item), isHidden: item.isHidden, steps: fromPercent(item.levels) })));
  /** As temporadas que ainda seguem a lista comum. */
  readonly free = computed(() => {
    const used = new Set(this.exceptions().map(({ key }) => key));
    return this.periods().flatMap(({ chapter, season }) => chapter > 0 && season && !used.has(keyOf({ chapter, season })) ? [{ key: keyOf({ chapter, season }), title: seasonTitle({ chapter, season }), chapter, season }] : []);
  });

  constructor() {
    void request(this.api.getFortcardsAlbumLevels()).then((levels) => { this.loading.set(false); this.show(levels); });
    void request(this.api.listFortcardsSeasons()).then((seasons) => this.periods.set(seasons ?? []));
  }

  private show(levels?: FortcardsAlbumLevels) {
    if (!levels) return;
    this.draft.set(levels.current);
    this.original.set(levels.original);
  }

  change(changes: Partial<FortcardsAlbumLevelsInput>) { this.draft.update((all) => all && { ...all, ...changes }); }
  changeSeasons(changes: Partial<Seasons>) { this.draft.update((all) => all && { ...all, seasons: { ...all.seasons, ...changes } }); }
  setAlbum(steps: Step[]) { this.change({ levels: toAt(steps) }); }
  setSeasons(steps: Step[]) { this.changeSeasons({ levels: toPercent(steps) }); }

  private changeException(key: string, changes: Partial<FortcardsSeasonLevelException>) {
    this.changeSeasons({ exceptions: this.draft()!.seasons.exceptions.map((item) => keyOf(item) === key ? { ...item, ...changes } : item) });
  }
  setException(key: string, steps: Step[]) { this.changeException(key, { levels: toPercent(steps) }); }
  setRule(key: string, isHidden: boolean) {
    const { levels, exceptions } = this.draft()!.seasons;
    const own = exceptions.find((item) => keyOf(item) === key)!.levels;
    this.changeException(key, { isHidden, levels: own.length ? own : levels });
  }
  removeException(key: string) { this.changeSeasons({ exceptions: this.draft()!.seasons.exceptions.filter((item) => keyOf(item) !== key) }); }
  addException() {
    const found = this.free().find(({ key }) => key === this.picked());
    const seasons = this.draft()?.seasons;
    if (!found || !seasons) return;
    // Começa com uma cópia da lista comum, para a pessoa só ajustar.
    this.changeSeasons({ exceptions: [...seasons.exceptions, { chapter: found.chapter, season: found.season, isHidden: false, levels: seasons.levels }] });
    this.picked.set('');
  }

  private readonly confirmRestore = () => confirmAction('Voltar aos níveis originais?', 'Os nomes e os números desta lista voltam ao padrão. Nada muda no site até você salvar.', 'Voltar', false);
  async restoreAlbum() { const original = this.original(); if (original && await this.confirmRestore()) this.change({ levels: original.levels }); }
  async restoreSeasons() { const original = this.original(); if (original && await this.confirmRestore()) this.changeSeasons({ levels: original.seasons.levels }); }

  async save() {
    const draft = this.draft();
    if (!draft || this.saving()) return;
    const error = levelsError(draft);
    if (error) return toast('warning', error);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsAlbumLevels(draft), 'Níveis salvos. O site já usa os novos.');
    this.saving.set(false);
    this.show(saved);
  }
}
