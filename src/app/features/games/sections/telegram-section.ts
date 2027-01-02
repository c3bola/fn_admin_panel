import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { GameDraft } from '../game-draft';

@Component({
  selector: 'app-game-telegram',
  imports: [AssetUrlPipe, FormsModule, ToggleComponent],
  host: { class: 'block' },
  template: `
    @let game = draft.saved()!;
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <section class="panel p-5 xl:col-span-2 flex flex-wrap items-center justify-between gap-4"><div class="flex-1 min-w-64"><h2 class="panel-title">Quem entra nos rankings dos grupos</h2><p class="text-xs text-gray-400 mt-1 max-w-2xl">A tela grande e o teclado são uma vantagem. Com “Só celular”, quem abre o jogo no Telegram do computador joga, ganha pontos e cumpre missões, mas não aparece no ranking do grupo nem no placar do Telegram. Vale para as corridas que terminarem depois de salvar. O site tem um ranking só dele, com todos.</p></div>
        <div class="flex gap-2" role="group" aria-label="Quem entra nos rankings dos grupos">@for (option of devices; track option.value) { <button type="button" [class]="option.value === device() ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="option.value === device()" (click)="draft.set('ranking', { groupDevice: option.value })">{{ option.label }}</button> }</div></section>
      <section class="panel p-5 xl:col-span-2 flex flex-wrap items-center justify-between gap-4"><div class="flex-1 min-w-64"><h2 class="panel-title">Só com o celular em pé</h2><p class="text-xs text-gray-400 mt-1 max-w-2xl">Deitado, o celular mostra mais da pista, e isso é uma vantagem. Ligado, a corrida pausa e pede para virar o aparelho, no site e no Telegram, também em tablets. O computador não muda. Em Partidas e replays aparece como a tela estava.</p></div>
        <app-toggle label="Só correr com o celular em pé" [checked]="draft.config()?.ranking?.portraitOnly ?? true" (checkedChange)="draft.set('ranking', { portraitOnly: $event })" /></section>
      <section class="panel p-5 space-y-4"><h2 class="panel-title">Nome curto em cada bot</h2>
        <p class="text-xs text-gray-400">O mesmo nome que você criou no BotFather. Sem ele, o /games daquele bot mostra só o link do site.</p>
        @for (bot of game.bots; track bot.id) { <label class="block"><span class="field-label">{{ bot.name }} ({{ bot.username }})</span><input class="field" maxlength="30" autocomplete="off" placeholder="infinito" [ngModel]="draft.form()!.telegram?.[bot.id] ?? ''" (ngModelChange)="draft.setShortName(bot.id, $event)"></label> }
        @empty { <p class="text-sm text-gray-500">Nenhum bot da família do FortMe está ativo.</p> }</section>
      <section class="panel p-5 space-y-4"><h2 class="panel-title">Como criar o jogo no Telegram</h2>
        <ol class="list-decimal pl-5 space-y-2 text-sm text-gray-300">
          <li>Abra o <a class="text-purple-300 hover:underline" href="https://t.me/BotFather" target="_blank" rel="noopener">BotFather</a>, envie <b>/newgame</b>, aceite as regras e escolha o bot.</li>
          <li>Mande o título e a descrição. São eles que aparecem na mensagem do jogo, e não os daqui.</li>
          <li>Mande a capa de 640 × 360 abaixo. Quando ele pedir um GIF, envie <b>/empty</b>.</li>
          <li>Escolha o nome curto, como <b>infinito</b>, e escreva o mesmo nome aqui ao lado.</li>
          <li>Envie <b>/setinline</b>, escolha o bot e escreva um texto como “Escolha um jogo”. É o que faz funcionar o botão “Desafiar amigos”.</li>
          <li>Salve e envie <b>/games</b> num grupo. O placar daquele grupo começa ali.</li></ol>
        <a class="block" target="_blank" rel="noopener" [href]="game.telegramCoverUrl | assetUrl"><img [src]="game.telegramCoverUrl | assetUrl" alt="Capa do jogo para o BotFather" class="w-full max-w-sm rounded-xl border border-gray-800"><span class="text-xs text-purple-300">Abrir a capa para salvar</span></a></section>
    </div>`,
})
export class GameTelegramComponent {
  readonly draft = inject(GameDraft);
  readonly devices = [{ value: 'mobile', label: 'Só celular' }, { value: 'all', label: 'Celular e computador' }] as const;
  readonly device = computed(() => this.draft.config()?.ranking?.groupDevice ?? 'mobile');
}
