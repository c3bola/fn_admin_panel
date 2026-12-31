import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameDraft } from '../game-draft';
import { groupsOf } from '../games';

@Component({
  selector: 'app-game-texts',
  imports: [FormsModule],
  host: { class: 'block space-y-5' },
  template: `
    <p class="text-sm text-gray-400 max-w-3xl">Os nomes e as frases que aparecem no jogo, com o guia “Como jogar”. Em branco, vale o original, que aparece apagado no campo. Os nomes dos personagens, das músicas e dos elementais ficam nas páginas deles.</p>
    <div class="grid xl:grid-cols-2 gap-6 items-start">@for (group of groups(); track group.name) {
      <section class="panel p-5 space-y-4"><h2 class="panel-title">{{ group.name }}</h2>
        <div class="grid sm:grid-cols-2 gap-4">@for (slot of group.slots; track slot.key) {
          <label [class.sm:col-span-2]="slot.maxLength > 60"><span class="field-label">{{ slot.label }}</span>
            @if (slot.maxLength > 120) { <textarea rows="3" class="field" [maxlength]="slot.maxLength" [placeholder]="slot.defaultText" [ngModel]="draft.config()!.texts?.[slot.key] ?? ''" (ngModelChange)="draft.setText(slot, $event)"></textarea> }
            @else { <input class="field" [maxlength]="slot.maxLength" [placeholder]="slot.defaultText" [ngModel]="draft.config()!.texts?.[slot.key] ?? ''" (ngModelChange)="draft.setText(slot, $event)"> }
            @if (slot.hint) { <span class="block text-[11px] text-gray-500 mt-1">{{ slot.hint }}</span> }</label> }</div></section> }</div>`,
})
export class GameTextsComponent {
  readonly draft = inject(GameDraft);
  /** O poder e a raridade ficam junto de cada elemental. */
  readonly groups = computed(() => groupsOf(this.draft.saved()!.textSlots.filter(({ key }) => !/^(power|rarity)\./.test(key))));
}
