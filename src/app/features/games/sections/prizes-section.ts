import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GamePrizeKey } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { prizeName } from '../games';

@Component({
  selector: 'app-game-prizes',
  imports: [FormsModule, GameSliderComponent, ToggleComponent],
  host: { class: 'block space-y-4 max-w-4xl' },
  template: `
    @let prizes = draft.config()!.prizes;
    <section class="panel p-5 flex items-center justify-between gap-4 text-sm text-gray-200"><span>Prêmios na pista<small class="block text-xs text-gray-500">Aparecem no alto da pista a partir da segunda fase, no máximo um de cada por corrida. Quem pega recebe no FortCards quando a partida é aprovada.</small></span><app-toggle label="Prêmios na pista" [checked]="prizes.isEnabled" (checkedChange)="draft.set('prizes', { isEnabled: $event })" /></section>
    @for (prize of prizes.items; track prize.key; let index = $index) {
      <section class="panel p-5 space-y-4" [class.opacity-60]="!prizes.isEnabled || !prize.isEnabled">
        <div class="flex items-center justify-between gap-4"><h2 class="text-sm font-bold text-gray-100">{{ name(prize.key) }}</h2><app-toggle [label]="name(prize.key) + ' na pista'" [checked]="prize.isEnabled" (checkedChange)="draft.setPrize(index, { isEnabled: $event })" /></div>
        <div class="grid sm:grid-cols-[2fr_1fr_1fr] gap-4 items-start">
          <app-game-slider label="Chance em cada fase" unit="%" [max]="100" [step]="0.5" [value]="prize.chance" [hint]="inTenStages(prize.chance)" (valueChange)="draft.setPrize(index, { chance: $event })" />
          @if (prize.key === 'card') { <p class="text-xs text-gray-500">É sempre um card, com as mesmas chances do pacotinho.</p> }
          @else { <label><span class="field-label">Quantidade</span><input type="number" min="1" max="1000" class="field" [ngModel]="prize.amount" (ngModelChange)="draft.setPrize(index, { amount: $event })"></label> }
          <label><span class="field-label">Máximo por dia</span><input type="number" min="1" max="100" class="field" [ngModel]="prize.perDay" (ngModelChange)="draft.setPrize(index, { perDay: $event })"></label>
        </div></section>
    }`,
})
export class GamePrizesComponent {
  readonly draft = inject(GameDraft);
  name(key: GamePrizeKey): string { return prizeName(key, { ...this.draft.saved()!.coinNames }); }
  /** Até a fase 11 são dez sorteios. */
  inTenStages(chance: number): string { return `Quem chega à fase 11 tem ${Math.round((1 - (1 - chance / 100) ** 10) * 100)}% de chance de ver um.`; }
}
