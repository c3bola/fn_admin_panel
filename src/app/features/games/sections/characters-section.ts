import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GameCharacterSettings } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { confirmAction } from '../../../shared/utils/feedback';
import { GameDraft } from '../game-draft';
import { GameItemFieldsComponent } from '../game-item-fields';
import { GameSpriteComponent } from '../game-sprite';
import { ANIMATIONS, isOwnKey, textOf } from '../games';

@Component({
  selector: 'app-game-characters',
  imports: [FormsModule, GameItemFieldsComponent, GameSpriteComponent, ImageInputComponent, RouterLink],
  host: { class: 'block space-y-5' },
  template: `
    @let list = draft.config()!.characters;
    <p class="text-sm text-gray-400 max-w-3xl">A ordem daqui é a da tela de personagens. “Ao juntar pontos” conta tudo que a pessoa já ganhou no jogo, mesmo o que gastou. “Comprado” desconta dos pontos dela, uma vez só, e quem já comprou fica com o personagem mesmo se o preço mudar. “Segredo da corrida” vale para um só: ganha quem descobrir o caminho e chegar ao alto. Desligar tira só de quem ainda não tem: quem comprou ou já correu com ele continua jogando.</p>
    <div class="grid md:grid-cols-2 2xl:grid-cols-3 gap-4">
      @for (character of list; track character.key; let index = $index) {
        <section class="panel p-5 space-y-4" [class.opacity-60]="!character.isEnabled">
          <div class="flex gap-4 items-start">
            <div class="w-24 shrink-0 pt-4"><app-game-sprite [sheet]="draft.url('players/' + character.key)" [moves]="draft.url('moves/' + character.key)" [animation]="character.animation" /></div>
            <div class="flex-1 min-w-0 space-y-3">
              <app-game-item-fields [item]="character" [isFirst]="$first" [isLast]="$last" [canBeSecret]="true" [isRemovable]="isOwn(character.key)" (changed)="draft.setItem('characters', index, $event)" (moved)="draft.moveItem('characters', index, $event)" (removed)="remove(character)" />
              @if (character.unlock === 'secret') {
                <label class="block"><span class="field-label">Dica antes de descobrir</span><textarea class="field" rows="3" maxlength="200" placeholder="Em branco, aparece só que é um segredo" [ngModel]="character.hint ?? ''" (ngModelChange)="draft.setItem('characters', index, { hint: $event })"></textarea></label>
                <p class="text-[11px] text-gray-500">No jogo ele aparece como uma sombra, com o nome “{{ secretName() }}” e esta dica. Não conte o caminho aqui. Como se chega até ele está em <a class="text-purple-300 hover:underline" [routerLink]="['/jogos', draft.saved()!.code, 'corrida']">Corrida e fases, Segredo</a>.</p>
              }
              <label class="block"><span class="field-label">Animação nos menus</span><select class="field" [ngModel]="character.animation" (ngModelChange)="draft.setItem('characters', index, { animation: $event })">@for (option of animations; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></label>
            </div>
          </div>
          <details [open]="isOwn(character.key) && !draft.url('players/' + character.key)"><summary class="text-xs text-purple-300 cursor-pointer">Arte do personagem</summary>
            <div class="grid grid-cols-2 gap-3 mt-3">
              <div><span class="field-label">Corrida, pulo e queda</span><app-image-input height="h-28" fit="object-contain p-1" [clearable]="!!draft.config()!.assets['players/' + character.key]" [url]="draft.url('players/' + character.key)" (urlChange)="draft.setSheet(draft.slot('players/' + character.key), $event)" /><p class="text-[11px] text-gray-500 mt-1">1200 × 750 px: 6 colunas por 3 linhas.</p>
                @if (draft.config()!.assets['players/' + character.key]) { <button type="button" class="text-xs text-purple-300 hover:underline disabled:opacity-50" [disabled]="!!draft.fitting()" (click)="draft.fitSheet(draft.slot('players/' + character.key))">{{ draft.fitting() === 'players/' + character.key ? 'Ajustando...' : 'Ajustar a folha' }}</button> }</div>
              <div><span class="field-label">Movimentos extras</span><app-image-input height="h-28" fit="object-contain p-1" [clearable]="!!draft.config()!.assets['moves/' + character.key]" [url]="draft.url('moves/' + character.key)" (urlChange)="draft.setSheet(draft.slot('moves/' + character.key), $event)" /><p class="text-[11px] text-gray-500 mt-1">Opcional. 1200 × 1500 px: 6 colunas por 6 linhas, ou 5 sem o deslize.</p>
                @if (draft.config()!.assets['moves/' + character.key]) { <button type="button" class="text-xs text-purple-300 hover:underline disabled:opacity-50" [disabled]="!!draft.fitting()" (click)="draft.fitSheet(draft.slot('moves/' + character.key))">{{ draft.fitting() === 'moves/' + character.key ? 'Ajustando...' : 'Ajustar a folha' }}</button> }</div>
            </div><p class="text-[11px] text-gray-500 mt-2">Uma folha em outra proporção é remontada sozinha ao enviar. “Ajustar a folha” faz o mesmo com a que já estava aqui.</p></details>
        </section>
      }
      <section class="panel p-5 space-y-3 border-dashed"><h2 class="panel-title">Personagem novo</h2>
        <p class="text-xs text-gray-500">Dê o nome e, no quadro que aparece, envie a folha: cada quadro tem 200 × 250 px, virado para a direita, com os pés a 4 px da borda de baixo.</p>
        <div class="flex gap-2"><input class="field" maxlength="30" aria-label="Nome do personagem novo" placeholder="Nome" [ngModel]="name()" (ngModelChange)="name.set($event)" (keydown.enter)="$event.preventDefault(); add()"><button type="button" class="btn-primary" [disabled]="!name().trim() || list.length >= 60" (click)="add()">Adicionar</button></div></section>
    </div>`,
})
export class GameCharactersComponent {
  readonly draft = inject(GameDraft);
  readonly name = signal('');
  readonly animations = ANIMATIONS;
  readonly secretName = computed(() => { const slot = this.draft.saved()!.textSlots.find(({ key }) => key === 'secret.name'); return slot ? textOf(this.draft.config()!, slot) : '???'; });
  readonly isOwn = isOwnKey;
  add() { if (this.name().trim()) { this.draft.add('characters', this.name()); this.name.set(''); } }
  async remove({ key, name }: GameCharacterSettings) {
    if (this.draft.isSaved('characters', key) && !(await confirmAction(`Excluir ${name}?`, 'Quem comprou perde o personagem, sem receber os pontos de volta. Para só tirar do jogo, desligue.', 'Excluir'))) return;
    this.draft.remove('characters', key);
  }
}
