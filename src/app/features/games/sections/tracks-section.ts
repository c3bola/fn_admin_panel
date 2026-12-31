import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameTrackSettings } from '../../../core/api/generated';
import { confirmAction } from '../../../shared/utils/feedback';
import { AudioInputComponent } from '../../fortcards/audio-input';
import { GameDraft } from '../game-draft';
import { GameItemFieldsComponent } from '../game-item-fields';

@Component({
  selector: 'app-game-tracks',
  imports: [AudioInputComponent, FormsModule, GameItemFieldsComponent],
  host: { class: 'block space-y-5' },
  template: `
    @let list = draft.config()!.tracks;
    <p class="text-sm text-gray-400 max-w-3xl">Músicas que a pessoa escolhe para a corrida. A original do jogo continua sempre grátis e em primeiro. Use só músicas que a comunidade pode publicar.</p>
    <div class="grid md:grid-cols-2 gap-4">
      @for (track of list; track track.key; let index = $index) {
        <section class="panel p-5 space-y-4" [class.opacity-60]="!track.isEnabled">
          <app-game-item-fields [item]="track" [isFirst]="$first" [isLast]="$last" (changed)="draft.setItem('tracks', index, $event)" (moved)="draft.moveItem('tracks', index, $event)" (removed)="remove(track)" />
          <app-audio-input label="Arquivo, de 1 a 3 minutos" [send]="draft.sendAudio" [url]="draft.url('music/' + track.key)" (urlChange)="draft.setAsset(draft.slot('music/' + track.key), $event)" /></section>
      }
      <section class="panel p-5 space-y-3 border-dashed"><h2 class="panel-title">Música nova</h2>
        <div class="flex gap-2"><input class="field" maxlength="30" aria-label="Nome da música nova" placeholder="Nome" [ngModel]="name()" (ngModelChange)="name.set($event)" (keydown.enter)="$event.preventDefault(); add()"><button type="button" class="btn-primary" [disabled]="!name().trim() || list.length >= 40" (click)="add()">Adicionar</button></div></section>
    </div>`,
})
export class GameTracksComponent {
  readonly draft = inject(GameDraft);
  readonly name = signal('');
  add() { if (this.name().trim()) { this.draft.add('tracks', this.name()); this.name.set(''); } }
  async remove({ key, name }: GameTrackSettings) {
    if (this.draft.isSaved('tracks', key) && !(await confirmAction(`Excluir ${name}?`, 'Quem comprou perde a música, sem receber os pontos de volta. Para só tirar do jogo, desligue.', 'Excluir'))) return;
    this.draft.remove('tracks', key);
  }
}
