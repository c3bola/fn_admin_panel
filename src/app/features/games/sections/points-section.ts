import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GameScoreTrialResult, GamesService } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { request } from '../../../shared/utils/feedback';
import { GameDraft } from '../game-draft';
import { CONTROLS, hasDailyLimit, mostOf, SCORE_KEYS, SCORE_LIMITS, SCORE_SOURCES, ScoreSource } from '../games';

/** A central de pontos: tudo o que soma no placar, o que multiplica, como ele vira pontos da loja e quanto isso dá nas corridas de verdade. */
@Component({
  selector: 'app-game-points',
  imports: [DecimalPipe, FormsModule, RouterLink, ToggleComponent],
  host: { class: 'block' },
  template: `
    @let config = draft.config()!; @let rules = config.rules; @let rewards = config.rewards;
    <div class="grid xl:grid-cols-[1.25fr_1fr] gap-6 items-start">
      <div class="space-y-6">
        <section class="panel p-5 space-y-4">
          <div class="flex items-center justify-between gap-3"><div><h2 class="panel-title">O que dá placar</h2><p class="text-xs text-gray-500 mt-1">Tudo o que soma durante a corrida. Zero desliga.</p></div>
            <button type="button" class="btn-ghost whitespace-nowrap" (click)="reset()">Voltar ao original</button></div>
          <div class="overflow-x-auto"><table class="w-full text-sm">
            <thead><tr class="text-left text-xs text-gray-500"><th scope="col" class="font-normal pb-2">O quê</th><th scope="col" class="font-normal pb-2 w-28">Vale</th><th scope="col" class="font-normal pb-2 pl-4 w-28">No máximo</th></tr></thead>
            <tbody class="divide-y divide-gray-800/50">
              @for (source of sources; track source.key) {
                <tr><td class="py-2 pr-3 text-gray-200">{{ source.label }}<small class="block text-[11px] text-gray-500">{{ source.hint }}</small></td>
                  <td class="py-2"><input type="number" class="field" [min]="0" [step]="source.step" [attr.aria-label]="'Placar: ' + source.label" [ngModel]="rules[source.key] ?? 0" (ngModelChange)="setValue(source, $event)"></td>
                  <td class="py-2 pl-4 text-gray-400">{{ most(source) | number: '1.0-1' : 'pt-BR' }}</td></tr> }
              @for (item of rules.elementals; track item.key; let index = $index) {
                <tr><td class="py-2 pr-3 text-gray-200">{{ item.name }}<small class="block text-[11px] text-gray-500">Elemental</small></td>
                  <td class="py-2"><input type="number" min="0" class="field" [attr.aria-label]="'Placar: ' + item.name" [ngModel]="item.points" (ngModelChange)="draft.setElemental(index, { points: $event ?? 0 })"></td>
                  <td class="py-2 pl-4 text-gray-400">{{ mostOf(item.points, 'all', rules) | number: '1.0-1' : 'pt-BR' }}</td></tr> }
            </tbody></table></div>
          <p class="text-xs text-gray-500">“No máximo” conta os multiplicadores abaixo, com o Embananado e a Rocha do Vazio ao mesmo tempo.</p>
        </section>
        <section class="panel p-5 space-y-4"><div><h2 class="panel-title">Multiplicadores e limites</h2><p class="text-xs text-gray-500 mt-1">Um placar alto quase sempre vem daqui, e não do valor de cada coisa.</p></div>
          <div class="grid sm:grid-cols-2 gap-4">@for (item of limits; track item.key) {
            <label><span class="field-label">{{ item.label }}{{ item.unit ? ' (' + item.unit + ')' : '' }}</span><input type="number" class="field" [min]="item.min" [max]="item.max" [step]="item.step" [ngModel]="rules[item.key]" (ngModelChange)="draft.setRule(item, $event ?? item.min)"><small class="block text-[11px] text-gray-500 mt-1">{{ item.hint }}</small></label> }</div></section>
        <section class="panel p-5 space-y-4"><div><h2 class="panel-title">Do placar para os pontos da loja</h2><p class="text-xs text-gray-500 mt-1">Os preços ficam em <a class="text-purple-300 hover:underline" routerLink="../loja">Loja</a>.</p></div>
          <div class="grid sm:grid-cols-2 gap-4">
            <label><span class="field-label">Placar por ponto</span><input type="number" min="1" class="field" [ngModel]="rewards.scorePerPoint" (ngModelChange)="draft.set('rewards', { scorePerPoint: $event })"><small class="block text-[11px] text-gray-500 mt-1">Com {{ rewards.scorePerPoint }}, um placar de 500 dá {{ points(500) }} pontos.</small></label>
            <label><span class="field-label">Máximo por partida</span><input type="number" min="0" class="field" [ngModel]="rewards.maxPointsPerRun" (ngModelChange)="draft.set('rewards', { maxPointsPerRun: $event })"></label>
            <label><span class="field-label">Máximo por dia</span><input type="number" min="0" class="field" [ngModel]="rewards.maxPointsPerDay" (ngModelChange)="draft.set('rewards', { maxPointsPerDay: $event })">@if (!hasDailyLimit(rewards)) { <small class="block text-[11px] text-amber-300 mt-1" role="status">Assim, na prática não há limite por dia. Ele é a melhor proteção da economia do FortCards.</small> }</label>
            <label><span class="field-label">Conferir placar acima de</span><input type="number" min="0" class="field" [ngModel]="rewards.reviewAbove" (ngModelChange)="draft.set('rewards', { reviewAbove: $event })"><small class="block text-[11px] text-gray-500 mt-1">A partida espera a equipe. Zero desliga.</small></label>
          </div></section>
        <section class="panel p-5 space-y-4"><div><h2 class="panel-title">Pontos reduzidos</h2><p class="text-xs text-gray-500 mt-1">Para quem a equipe marcou em Partidas e replays. Com 0,1, vale um décimo; com zero, nada.</p></div>
          <div class="grid sm:grid-cols-2 gap-4">
            <label><span class="field-label">Placar e pontos (×)</span><input type="number" min="0" max="1" step="0.05" class="field" [ngModel]="rewards.reducedRate" (ngModelChange)="draft.set('rewards', { reducedRate: $event })"></label>
            <label><span class="field-label">Chance dos prêmios na pista (×)</span><input type="number" min="0" max="1" step="0.05" class="field" [ngModel]="rewards.reducedPrizes" (ngModelChange)="draft.set('rewards', { reducedPrizes: $event })"></label></div>
          <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-200">Contam nas missões<small class="block text-xs text-gray-500">Desligado, as corridas dessas pessoas não contam nas missões do jogo no FortCards.</small></p><app-toggle label="Corridas com pontos reduzidos contam nas missões" [checked]="rewards.reducedQuests ?? false" (checkedChange)="draft.set('rewards', { reducedQuests: $event })" /></div></section>
      </div>
      <section class="panel p-5 space-y-4 xl:sticky xl:top-6">
        <div><h2 class="panel-title">Quanto isso dá de verdade</h2><p class="text-xs text-gray-500 mt-1">Refaz as últimas corridas das pessoas com os valores desta tela, antes de salvar. Não muda nada.</p></div>
        <button type="button" class="btn-primary w-full" [disabled]="busy()" (click)="tryIt()">{{ busy() ? 'Refazendo as corridas...' : 'Testar com corridas reais' }}</button>
        @if (trial(); as result) {
          @if (result.runs) {
            <table class="w-full text-sm"><caption class="text-left text-xs text-gray-500 pb-2">{{ result.runs }} {{ result.runs === 1 ? 'corrida' : 'corridas' }}</caption>
              <thead><tr class="text-xs text-gray-500"><td></td><th scope="col" class="font-normal text-right pb-1">Como foi</th><th scope="col" class="font-normal text-right pb-1">Assim</th></tr></thead>
              <tbody class="divide-y divide-gray-800/50">@for (row of rows; track row.key) { <tr><th scope="row" class="py-2 text-left font-normal text-gray-300">{{ row.label }}</th><td class="text-right text-gray-500">{{ result.before[row.key] | number: '1.0-0' : 'pt-BR' }}</td><td class="text-right font-bold text-gray-100">{{ result.after[row.key] | number: '1.0-0' : 'pt-BR' }}</td></tr> }</tbody></table>
            <div><p class="text-xs text-gray-500 mb-1">De onde vem o placar</p>
              <div class="flex h-3 overflow-hidden rounded-full bg-gray-800" aria-hidden="true"><i class="bg-sky-500" [style.width.%]="result.parts.distance"></i><i class="bg-amber-400" [style.width.%]="result.parts.haul"></i><i class="bg-purple-500" [style.width.%]="result.parts.style"></i></div>
              <p class="text-xs text-gray-400 mt-1"><span class="text-sky-400">Distância {{ result.parts.distance }}%</span> · <span class="text-amber-300">Coleta {{ result.parts.haul }}%</span> · <span class="text-purple-300">Estilo {{ result.parts.style }}%</span></p></div>
            <div><p class="text-xs text-gray-500 mb-1">As maiores</p><ul class="divide-y divide-gray-800/50">@for (run of result.examples; track $index) { <li class="py-2 flex items-center justify-between gap-3 text-sm"><span class="min-w-0"><b class="block truncate text-gray-200">{{ run.name }}</b><small class="text-xs text-gray-500">{{ run.metres | number: '1.0-0' : 'pt-BR' }} m · {{ run.coins }} moedas · {{ run.elementals }} elementais</small></span>
              <span class="text-right shrink-0"><b class="text-gray-100">{{ run.after | number: '1.0-0' : 'pt-BR' }}</b><small class="block text-xs text-gray-500">era {{ run.before | number: '1.0-0' : 'pt-BR' }} · {{ run.points }} {{ run.points === 1 ? 'ponto' : 'pontos' }}</small></span></li> }</ul></div>
          } @else { <p class="text-sm text-gray-500">Ainda não há corridas gravadas para testar.</p> }
        }
        <p class="text-xs text-gray-500">Mudou muito os valores? Os recordes antigos ficam fora do alcance, ou fáceis demais: comece uma nova temporada em <a class="text-purple-300 hover:underline" routerLink="../placares">Placares</a>.</p>
      </section>
    </div>`,
})
export class GamePointsComponent {
  readonly draft = inject(GameDraft);
  private readonly api = inject(GamesService);
  readonly sources = SCORE_SOURCES;
  readonly limits = SCORE_LIMITS.map((key) => CONTROLS.find((control) => control.key === key)!);
  readonly rows = [{ key: 'median', label: 'Corrida comum' }, { key: 'high', label: 'Corrida boa (1 em 10)' }, { key: 'top', label: 'A maior' }, { key: 'points', label: 'Pontos da loja, somados' }] as const;
  readonly trial = signal<GameScoreTrialResult | null>(null);
  readonly busy = signal(false);
  readonly mostOf = mostOf;
  readonly hasDailyLimit = hasDailyLimit;

  most({ key, by }: ScoreSource): number {
    const { rules } = this.draft.config()!;
    const value = rules[key] ?? 0;
    return mostOf(key === 'stageBonus' && rules.stageBonusStep ? Math.max(value, rules.stageBonusMax ?? value) : value, by, rules);
  }
  setValue({ key }: ScoreSource, value: number | null) { this.draft.set('rules', { [key]: value ?? 0 }); }
  points(score: number): number { const { scorePerPoint, maxPointsPerRun } = this.draft.config()!.rewards; return Math.min(maxPointsPerRun, Math.floor(score / scorePerPoint)) || 0; }
  async tryIt() {
    const { rules, rewards } = this.draft.config()!;
    this.busy.set(true);
    const result = await request(this.api.tryGameScore(this.draft.saved()!.code, { rules, rewards }));
    this.busy.set(false);
    if (result) this.trial.set(result);
  }
  reset() {
    const { elementals, ...numbers } = this.draft.saved()!.defaults.rules;
    this.draft.set('rules', { ...Object.fromEntries(SCORE_KEYS.map((key) => [key, numbers[key]])), elementals: this.draft.config()!.rules.elementals.map((item) => ({ ...item, points: elementals.find(({ key }) => key === item.key)?.points ?? item.points })) });
  }
}
