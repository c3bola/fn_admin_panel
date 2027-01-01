import { Component, inject } from '@angular/core';
import { GameEffects } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { EFFECT_LEVELS, EFFECT_SWITCHES } from '../games';

@Component({
  selector: 'app-game-effects',
  imports: [GamePreviewComponent, GameSliderComponent, ToggleComponent],
  host: { class: 'block' },
  template: `
    @let effects = draft.config()!.effects;
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <div class="space-y-6">
        <section class="panel p-5 space-y-4"><h2 class="panel-title">Intensidade</h2><p class="text-xs text-gray-500">100% é o original, e zero desliga. Quem usa o modo calmo, ou pede menos movimento no aparelho, já joga sem eles.</p>
          @for (level of levels; track level.key) { <app-game-slider unit="%" [label]="level.label" [hint]="level.hint" [max]="200" [step]="10" [value]="effects[level.key] ?? 100" (valueChange)="set(level.key, $event)" /> }</section>
        <section class="panel p-5 space-y-4"><h2 class="panel-title">Ligar e desligar</h2>
          @for (item of switches; track item.key) { <div class="flex items-center justify-between gap-4 text-sm text-gray-200"><span>{{ item.label }}<small class="block text-xs text-gray-500">{{ item.hint }}</small></span><app-toggle [label]="item.label" [checked]="effects[item.key] !== false" (checkedChange)="set(item.key, $event)" /></div> }</section>
        <button type="button" class="btn-ghost" (click)="draft.set('effects', draft.saved()!.defaults.effects)">Voltar tudo ao original</button>
      </div>
      @if (draft.order(); as order) { <div class="panel overflow-hidden xl:sticky xl:top-6"><div class="px-5 py-3"><h2 class="panel-title">Experimente</h2></div><app-game-preview [code]="draft.saved()!.code" [order]="order" /></div> }
    </div>`,
})
export class GameEffectsComponent {
  readonly draft = inject(GameDraft);
  readonly levels = EFFECT_LEVELS;
  readonly switches = EFFECT_SWITCHES;
  set(key: keyof GameEffects, value: number | boolean) { this.draft.set('effects', { [key]: value }); }
}
