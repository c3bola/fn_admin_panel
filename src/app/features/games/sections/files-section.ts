import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { AudioInputComponent } from '../../fortcards/audio-input';
import { GameDraft } from '../game-draft';
import { groupsOf } from '../games';
import { isSheet } from '../sprite-sheet';

@Component({
  selector: 'app-game-files',
  imports: [AudioInputComponent, ImageInputComponent, RouterLink],
  host: { class: 'block space-y-4' },
  template: `
    <p class="text-sm text-gray-400 max-w-3xl">Troque qualquer imagem ou som do jogo. Remover volta ao original. Use as medidas de cada um, para o desenho não sair do lugar. Onde está “Opcional”, o jogo já desenha ou toca algo próprio.</p>
    <p class="text-xs text-gray-500">As imagens da pista e do fundo ficam em <a class="text-purple-300 hover:underline" [routerLink]="['/jogos', draft.saved()!.code, 'cenarios']">Cenários</a>, e as da chegada, em <a class="text-purple-300 hover:underline" [routerLink]="['/jogos', draft.saved()!.code, 'paraquedas']">Paraquedas</a>.</p>
    @for (group of groups(); track group.name) {
      <details class="panel p-5" [open]="$first"><summary class="panel-title cursor-pointer">{{ group.name }}@if (changed(group.slots); as count) { · {{ count }} {{ count === 1 ? 'trocado' : 'trocados' }} }</summary>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">@for (slot of group.slots; track slot.key) {
          @let isChanged = !!draft.config()!.assets[slot.key];
          <div>@if (slot.kind === 'audio') { <app-audio-input [label]="slot.label" [send]="draft.sendAudio" [url]="draft.url(slot.key)" (urlChange)="draft.setAsset(slot, $event)" /> }
            @else { <span class="field-label">{{ slot.label }}</span><app-image-input fit="object-contain p-2" [clearable]="isChanged" [url]="draft.url(slot.key)" (urlChange)="isSheet(slot.key) ? draft.setSheet(slot, $event) : draft.setAsset(slot, $event)" /> }
            <p class="text-[11px] text-gray-500 mt-1">{{ isChanged ? 'Trocado. ' : slot.defaultUrl ? '' : 'Vazio. ' }}{{ slot.hint }}</p></div> }</div></details>
    }`,
})
export class GameFilesComponent {
  readonly draft = inject(GameDraft);
  readonly isSheet = isSheet;
  readonly groups = computed(() => groupsOf(this.draft.slots().filter(({ key, group }) => !key.startsWith('scenes/') && group !== 'Paraquedas')));
  changed(slots: { key: string }[]): number { return slots.filter(({ key }) => this.draft.config()!.assets[key]).length; }
}
