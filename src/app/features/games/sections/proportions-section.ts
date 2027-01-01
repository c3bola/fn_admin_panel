import { Component, computed, inject, signal } from '@angular/core';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { CONTROLS, groupsOf } from '../games';

type View = 'menu' | 'race' | 'result' | 'ascent';
/** Os grupos de cada tela. Os que não estão aqui são da corrida. */
const PLACES: Partial<Record<View, string[]>> = { menu: ['Menu', 'Rodapé do menu'], result: ['Tela da derrota'], ascent: ['Subida do segredo'] };
const ELSEWHERE = Object.values(PLACES).flat();

/** O tamanho e o lugar de tudo: o menu, o rodapé, os botões, a câmera e as peças, com a prévia ao lado. A lista vem da API. */
@Component({
  selector: 'app-game-proportions',
  imports: [GamePreviewComponent, GameSliderComponent],
  host: { class: 'block space-y-6' },
  template: `
    <div class="flex flex-wrap gap-2" role="group" aria-label="O que ajustar">@for (item of views; track item.id) { <button type="button" [class]="item.id === view() ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="item.id === view()" (click)="view.set(item.id)">{{ item.label }}</button> }</div>
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <div class="space-y-6">
        @if (view() === 'race') {
          <section class="panel p-5 space-y-4"><h2 class="panel-title">Personagem</h2>
            <app-game-slider [label]="player.label" [hint]="player.hint" [unit]="player.unit" [min]="player.min" [max]="player.max" [step]="player.step" [value]="draft.config()!.rules[player.key] ?? 100" (valueChange)="draft.setRule(player, $event)" /></section>
        }
        @for (group of groups(); track group.name) {
          <section class="panel p-5 space-y-4">
            <div class="flex items-center justify-between gap-3"><h2 class="panel-title">{{ group.name }}</h2>@if (isChanged(group.slots)) { <button type="button" class="btn-ghost" [attr.aria-label]="'Voltar ao original: ' + group.name" (click)="reset(group.slots)">Voltar ao original</button> }</div>
            <div class="grid sm:grid-cols-2 gap-x-6 gap-y-4">@for (slot of group.slots; track slot.key) {
              <app-game-slider [label]="slot.label" [hint]="slot.hint" [unit]="slot.unit" [min]="slot.min" [max]="slot.max" [step]="slot.step" [value]="draft.layout(slot)" (valueChange)="draft.setLayout(slot, $event)" /> }</div></section>
        }
      </div>
      @if (order(); as sent) {
        <section class="panel overflow-hidden xl:sticky xl:top-6">
          <div class="px-5 py-3 flex flex-wrap items-center justify-between gap-3"><div><h2 class="panel-title">Prévia</h2><p class="text-xs text-gray-500 mt-1">Muda na hora, antes de salvar. {{ hints[view()] }}</p></div>
            <button type="button" class="btn-ghost whitespace-nowrap" (click)="isTall.set(!isTall())">{{ isTall() ? 'Ver no computador' : 'Ver no celular' }}</button></div>
          <app-game-preview [code]="draft.saved()!.code" [order]="sent" [isTall]="isTall()" [wait]="80" />
        </section>
      }
    </div>`,
})
export class GameProportionsComponent {
  readonly draft = inject(GameDraft);
  readonly views = [{ id: 'menu', label: 'Menu e rodapé' }, { id: 'race', label: 'Corrida' }, { id: 'result', label: 'Tela da derrota' }, { id: 'ascent', label: 'Subida do segredo' }] as const;
  readonly hints: Record<View, string> = { menu: 'É o menu de verdade: dá para abrir as telas.', race: 'A pista passa sozinha, com uma peça de cada.', result: 'O fim de uma corrida, com números de exemplo. Aparece também para quem bate o próprio recorde.', ascent: 'A subida fica parada. Para jogar nela, use “Experimentar a subida” em Corrida e fases.' };
  readonly view = signal<View>('menu');
  readonly isTall = signal(true);
  readonly player = CONTROLS.find(({ key }) => key === 'playerSize')!;
  private readonly all = computed(() => groupsOf(this.draft.saved()!.layoutSlots));
  readonly groups = computed(() => { const places = PLACES[this.view()]; return this.all().filter(({ name }) => places ? places.includes(name) : !ELSEWHERE.includes(name)); });
  readonly order = computed(() => { const order = this.draft.order(); return order && { ...order, view: this.view() }; });
  isChanged(slots: Parameters<GameDraft['layout']>[0][]): boolean { return slots.some((slot) => this.draft.layout(slot) !== slot.default); }
  reset(slots: Parameters<GameDraft['layout']>[0][]): void { for (const slot of slots) this.draft.setLayout(slot, slot.default); }
}
