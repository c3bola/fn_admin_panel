import { DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameTextSlot } from '../../../core/api/generated';
import { AudioInputComponent } from '../../fortcards/audio-input';
import { GameDraft } from '../game-draft';
import { chances } from '../games';

@Component({
  selector: 'app-game-elementals',
  imports: [AudioInputComponent, DecimalPipe, FormsModule],
  host: { class: 'block space-y-4' },
  template: `
    <p class="text-sm text-gray-400 max-w-3xl">Do mais comum ao mais raro. O peso diz a chance em relação aos outros, e zero tira o elemental do jogo. Os últimos aparecem mais alto e pedem o segundo pulo.</p>
    <div class="grid md:grid-cols-2 gap-4">
      @for (elemental of draft.config()!.rules.elementals; track elemental.key; let index = $index) {
        <section class="panel p-5 space-y-4"><h2 class="text-sm font-bold text-gray-100">{{ elemental.name }} · {{ odds()[index] | number: '1.0-1' : 'pt-BR' }}% das aparições</h2>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label class="col-span-2 sm:col-span-1"><span class="field-label">Nome</span><input class="field" maxlength="30" [ngModel]="elemental.name" (ngModelChange)="draft.setElemental(index, { name: $event })"></label>
            <label><span class="field-label">Peso</span><input type="number" min="0" max="1000" class="field" [ngModel]="elemental.weight" (ngModelChange)="draft.setElemental(index, { weight: $event })"></label>
            <label><span class="field-label">Placar</span><input type="number" min="0" max="10000" class="field" [ngModel]="elemental.points" (ngModelChange)="draft.setElemental(index, { points: $event })"></label>
            @if (elemental.key !== 'doutor') { <label><span class="field-label">Segundos</span><input type="number" min="0" max="60" step="0.5" class="field" [ngModel]="elemental.seconds" (ngModelChange)="draft.setElemental(index, { seconds: $event })"></label> }
          </div>
          <div class="grid sm:grid-cols-[1fr_2fr] gap-3">@for (slot of texts(elemental.key); track slot.key; let isFirst = $first) {
            <label><span class="field-label">{{ isFirst ? 'Raridade' : 'O que o jogo diz do poder' }}</span><input class="field" [maxlength]="slot.maxLength" [placeholder]="slot.defaultText" [ngModel]="draft.config()!.texts?.[slot.key] ?? ''" (ngModelChange)="draft.setText(slot, $event)"></label> }</div>
          <app-audio-input class="block" label="Som ao pegar (vazio: a melodia própria dele)" [send]="draft.sendAudio" [url]="draft.url('audio/elemental-' + elemental.key)" (urlChange)="draft.setAsset(draft.slot('audio/elemental-' + elemental.key), $event)" />
        </section>
      }
    </div>`,
})
export class GameElementalsComponent {
  readonly draft = inject(GameDraft);
  readonly odds = computed(() => chances(this.draft.config()!));
  texts(key: string): GameTextSlot[] { return this.draft.saved()!.textSlots.filter((slot) => slot.key === `rarity.${key}` || slot.key === `power.${key}`); }
}
