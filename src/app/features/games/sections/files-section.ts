import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { AudioInputComponent } from '../../fortcards/audio-input';
import { GameDraft } from '../game-draft';
import { groupsOf, sizeRange } from '../games';
import { isSheet } from '../sprite-sheet';

@Component({
  selector: 'app-game-files',
  imports: [AudioInputComponent, ImageInputComponent, RouterLink],
  host: { class: 'block space-y-4' },
  template: `
    <p class="text-sm text-gray-400 max-w-3xl">Troque qualquer imagem ou som do jogo. Remover volta ao original. Use as medidas de cada um, para o desenho não sair do lugar. Onde está “Opcional”, o jogo já desenha ou toca algo próprio. O tamanho e o volume são em relação ao original e só mudam o que se vê e se ouve, nunca a dificuldade.</p>
    <p class="text-xs text-gray-500">As imagens da pista e do fundo ficam em <a class="text-purple-300 hover:underline" [routerLink]="['/jogos', draft.saved()!.code, 'cenarios']">Cenários</a>, e as da chegada, em <a class="text-purple-300 hover:underline" [routerLink]="['/jogos', draft.saved()!.code, 'paraquedas']">Paraquedas</a>.</p>
    @for (group of groups(); track group.name) {
      <details class="panel p-5" [open]="$first"><summary class="panel-title cursor-pointer">{{ group.name }}@if (changed(group.slots); as count) { · {{ count }} {{ count === 1 ? 'alterado' : 'alterados' }} }</summary>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">@for (slot of group.slots; track slot.key) {
          @let isChanged = !!draft.config()!.assets[slot.key];
          <div>@if (slot.kind === 'audio') { <app-audio-input [label]="slot.label" [send]="draft.sendAudio" [url]="draft.url(slot.key)" (urlChange)="draft.setAsset(slot, $event)" /> }
            @else { <span class="field-label">{{ slot.label }}</span><app-image-input fit="object-contain p-2" [clearable]="isChanged" [url]="draft.url(slot.key)" (urlChange)="isSheet(slot.key) ? draft.setSheet(slot, $event) : draft.setAsset(slot, $event)" /> }
            @if (slot.canResize) {
              @let range = rangeOf(slot.kind); @let size = draft.size(slot.key);
              <label class="block text-[11px] text-gray-400 mt-2"><span class="flex justify-between"><span>{{ range.label }}</span><span class="text-purple-300">{{ size }}%</span></span>
                <input #slider type="range" step="5" class="w-full accent-purple-500" [min]="range.min" [max]="range.max" [value]="size" (input)="draft.setSize(slot.key, +slider.value)"></label>
              @if (size !== 100) { <button type="button" class="text-xs text-purple-300 hover:underline" (click)="draft.setSize(slot.key, 100)">Voltar a 100%</button> }
            }
            <p class="text-[11px] text-gray-500 mt-1">{{ isChanged ? 'Trocado. ' : slot.defaultUrl ? '' : 'Vazio. ' }}{{ slot.hint }}</p></div> }</div></details>
    }`,
})
export class GameFilesComponent {
  readonly draft = inject(GameDraft);
  readonly isSheet = isSheet;
  readonly rangeOf = sizeRange;
  readonly groups = computed(() => groupsOf(this.draft.slots().filter(({ key, group }) => !key.startsWith('scenes/') && group !== 'Paraquedas')));
  changed(slots: { key: string }[]): number { return slots.filter(({ key }) => this.draft.config()!.assets[key] || this.draft.size(key) !== 100).length; }
}
