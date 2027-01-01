import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { CONTROLS, groupsOf, PreviewOrder, SCORE_KEYS } from '../games';

@Component({
  selector: 'app-game-race',
  imports: [GamePreviewComponent, GameSliderComponent, RouterLink],
  host: { class: 'block' },
  template: `
    @let rules = draft.config()!.rules;
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <div class="space-y-6">
        <p class="text-sm text-gray-400">O que dá placar e quanto vale fica em <a class="text-purple-300 hover:underline" routerLink="../pontos">Central de pontos</a>.</p>
        @for (group of groups; track group.name) {
          <section class="panel p-5 space-y-4"><h2 class="panel-title">{{ group.name }}</h2>
            @if (group.name === 'Fases') { <p class="text-xs text-gray-500">Com estes números, a fase {{ sample().stage }} começa aos {{ sample().metres }} metros.</p> }
            @if (group.name === 'Segredo') {
              <p class="text-xs text-gray-500">A subida até o personagem que está como “Segredo da corrida” em Personagens. Quem chega ao alto fica com ele; quem já tem pode subir de novo, uma vez por corrida, mas não volta.</p>
              <div class="flex flex-wrap gap-2">@for (option of views; track option.id) { <button type="button" class="btn-ghost" [class.!border-purple-500]="view() === option.id" [attr.aria-pressed]="view() === option.id" (click)="view.set(option.id)">{{ option.label }}</button> }</div>
            }
            <div class="grid sm:grid-cols-2 gap-x-6 gap-y-4">@for (control of group.slots; track control.key) {
              <app-game-slider [label]="control.label" [hint]="control.hint" [unit]="control.unit" [min]="control.min" [max]="control.max" [step]="control.step" [value]="rules[control.key] ?? control.min" (valueChange)="draft.setRule(control, $event)" /> }</div></section>
        }
        <button type="button" class="btn-ghost" (click)="draft.resetRules()">Voltar tudo ao original</button>
      </div>
      @if (order(); as order) { <div class="panel overflow-hidden xl:sticky xl:top-6"><div class="px-5 py-3"><h2 class="panel-title">Experimente</h2><p class="text-xs text-gray-500 mt-1">Já com as mudanças que você ainda não salvou. Não vale pontos.@if (view() !== 'race') { A prévia começa na subida do segredo. }</p></div><app-game-preview [code]="draft.saved()!.code" [order]="order" /></div> }
    </div>`,
})
export class GameRaceComponent {
  readonly draft = inject(GameDraft);
  readonly groups = groupsOf(CONTROLS.filter(({ key }) => !SCORE_KEYS.includes(key)));
  /** O que o quadro ao lado mostra. Atravessar os portais do jeito certo a cada teste seria demorado. */
  readonly view = signal<'race' | 'climb' | 'known'>('race');
  readonly views = [{ id: 'race', label: 'Experimentar a corrida' }, { id: 'climb', label: 'Experimentar a subida' }, { id: 'known', label: 'Subida de quem já tem' }] as const;
  readonly order = computed((): PreviewOrder | undefined => {
    const [order, view] = [this.draft.order(), this.view()];
    return !order || view === 'race' ? order : { ...order, view: 'climb', rules: { ...order.rules, isSecretKnown: view === 'known' } };
  });
  readonly sample = computed(() => ({ stage: 6, metres: (this.draft.config()!.rules.stageMetres * 5).toLocaleString('pt-BR') }));
}
