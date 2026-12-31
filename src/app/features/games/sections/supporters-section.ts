import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideChevronDown as Down, LucideChevronUp as Up, LucideDynamicIcon } from '@lucide/angular';
import { GameSupporterSettings } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { GameDraft } from '../game-draft';
import { GameSpriteComponent } from '../game-sprite';
import { ANIMATIONS, moved, SupporterRow } from '../games';

@Component({
  selector: 'app-game-supporters',
  imports: [FormsModule, GameSpriteComponent, LucideDynamicIcon, RouterLink, ToggleComponent],
  host: { class: 'block space-y-5' },
  template: `
    @let supporters = draft.config()!.supporters;
    <section class="panel p-5 space-y-4 max-w-4xl text-sm text-gray-200">
      <div class="flex items-center justify-between gap-4"><span>Código no rodapé dos menus<small class="block text-xs text-gray-500">Um por vez, trocando a cada 6 segundos. O toque copia. Não aparece durante a corrida.</small></span><app-toggle label="Código no rodapé dos menus" [checked]="supporters.inFooter" (checkedChange)="draft.set('supporters', { inFooter: $event })" /></div>
      <div class="flex items-center justify-between gap-4"><span>Tela de apoiadores<small class="block text-xs text-gray-500">Cada código com um personagem e um balão de fala.</small></span><app-toggle label="Tela de apoiadores" [checked]="supporters.hasScreen" (checkedChange)="draft.set('supporters', { hasScreen: $event })" /></div>
    </section>
    <p class="text-xs text-gray-500">Os códigos são os ativos em <a routerLink="/apoiadores" class="text-purple-300 hover:underline">Apoiadores</a>. No balão, <b>{{ '{{codigo}}' }}</b> e <b>{{ '{{nome}}' }}</b> viram o código e o dono dele. Em branco, vale a fala padrão, que fica em Textos e guia.</p>
    <div class="grid md:grid-cols-2 2xl:grid-cols-3 gap-4">
      @for (row of draft.supporters(); track row.codeId; let index = $index) {
        <section class="panel p-5 space-y-3" [class.opacity-60]="!row.isEnabled">
          <div class="flex items-center gap-2"><h2 class="text-sm font-bold text-gray-100 flex-1 min-w-0 truncate">{{ row.code }}<small class="block text-xs font-normal text-gray-500 truncate">{{ row.ownerName }}</small></h2>
            <button type="button" class="btn-icon disabled:opacity-30" [attr.aria-label]="'Subir ' + row.code" [disabled]="$first" (click)="move(index, -1)"><svg [lucideIcon]="Up" class="h-4 w-4"></svg></button><button type="button" class="btn-icon disabled:opacity-30" [attr.aria-label]="'Descer ' + row.code" [disabled]="$last" (click)="move(index, 1)"><svg [lucideIcon]="Down" class="h-4 w-4"></svg></button>
            <app-toggle [label]="row.code + ' no jogo'" [checked]="row.isEnabled" (checkedChange)="edit(index, { isEnabled: $event })" /></div>
          <div class="flex gap-4 items-end"><div class="flex-1 min-w-0 space-y-3"><p class="rounded-xl bg-white text-gray-900 text-sm px-3 py-2 break-words">{{ speech(row) }}</p>
              <select class="field" [attr.aria-label]="'Personagem de ' + row.code" [ngModel]="row.character" (ngModelChange)="edit(index, { character: $event })">@for (character of draft.config()!.characters; track character.key) { <option [value]="character.key" [disabled]="!character.isEnabled">{{ character.name }}</option> }</select>
              <select class="field" [attr.aria-label]="'Animação de ' + row.code" [ngModel]="row.animation" (ngModelChange)="edit(index, { animation: $event })">@for (option of animations; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></div>
            <div class="w-24 shrink-0"><app-game-sprite [sheet]="draft.url('players/' + row.character)" [moves]="draft.url('moves/' + row.character)" [animation]="row.animation" /></div></div>
          <textarea rows="2" class="field" maxlength="160" [attr.aria-label]="'Fala de ' + row.code" [placeholder]="usual()" [ngModel]="row.message" (ngModelChange)="edit(index, { message: $event })"></textarea>
        </section>
      } @empty { <p class="text-sm text-gray-500">Nenhum código ativo. Sem códigos, o rodapé e a tela não aparecem no jogo.</p> }
    </div>`,
})
export class GameSupportersComponent {
  readonly draft = inject(GameDraft);
  readonly animations = ANIMATIONS;
  readonly Down = Down;
  readonly Up = Up;
  usual(): string { return this.draft.config()!.texts?.['support.message'] || (this.draft.saved()!.textSlots.find(({ key }) => key === 'support.message')?.defaultText ?? ''); }
  speech({ message, code, ownerName }: SupporterRow): string { return (message.trim() || this.usual()).replace(/\{\{\s*codigo\s*\}\}/g, () => code).replace(/\{\{\s*nome\s*\}\}/g, () => ownerName); }
  edit(index: number, changes: Partial<GameSupporterSettings>) { this.draft.setSupporters(this.draft.supporters().map((row, at) => at === index ? { ...row, ...changes } : row)); }
  move(index: number, step: number) { this.draft.setSupporters(moved(this.draft.supporters(), index, step)); }
}
