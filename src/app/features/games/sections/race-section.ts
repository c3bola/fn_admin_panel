import { Component, computed, inject } from '@angular/core';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { CONTROLS, groupsOf } from '../games';

@Component({
  selector: 'app-game-race',
  imports: [GamePreviewComponent, GameSliderComponent],
  host: { class: 'block' },
  template: `
    @let rules = draft.config()!.rules;
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <div class="space-y-6">
        @for (group of groups; track group.name) {
          <section class="panel p-5 space-y-4"><h2 class="panel-title">{{ group.name }}</h2>
            @if (group.name === 'Fases') { <p class="text-xs text-gray-500">Com estes números, a fase {{ sample().stage }} começa aos {{ sample().metres }} metros.</p> }
            <div class="grid sm:grid-cols-2 gap-x-6 gap-y-4">@for (control of group.slots; track control.key) {
              <app-game-slider [label]="control.label" [hint]="control.hint" [unit]="control.unit" [min]="control.min" [max]="control.max" [step]="control.step" [value]="rules[control.key] ?? control.min" (valueChange)="draft.setRule(control, $event)" /> }</div></section>
        }
        <button type="button" class="btn-ghost" (click)="draft.resetRules()">Voltar tudo ao original</button>
      </div>
      @if (draft.order(); as order) { <div class="panel overflow-hidden xl:sticky xl:top-6"><div class="px-5 py-3"><h2 class="panel-title">Experimente</h2><p class="text-xs text-gray-500 mt-1">Já com as mudanças que você ainda não salvou. Não vale pontos.</p></div><app-game-preview [code]="draft.saved()!.code" [order]="order" /></div> }
    </div>`,
})
export class GameRaceComponent {
  readonly draft = inject(GameDraft);
  readonly groups = groupsOf(CONTROLS);
  readonly sample = computed(() => ({ stage: 6, metres: (this.draft.config()!.rules.stageMetres * 5).toLocaleString('pt-BR') }));
}
