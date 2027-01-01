import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GameEasyPlayer, GameEasyPlayers, GamesService } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { AvatarPipe } from '../../../shared/utils/format';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { EASY_CONTROLS, peopleIn, PreviewOrder } from '../games';

/** Quem joga no modo fácil e o que muda para essas pessoas. A lista vale na hora; os números, depois de salvar. */
@Component({
  selector: 'app-game-easy',
  imports: [AvatarPipe, DatePipe, FormsModule, GamePreviewComponent, GameSliderComponent, RouterLink, ToggleComponent],
  host: { class: 'block' },
  template: `
    @let easy = draft.config()!.easy!;
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <div class="space-y-6">
        <section class="panel p-5 space-y-4"><h2 class="panel-title">Quem joga no modo fácil</h2>
          <form class="flex flex-wrap gap-2" (ngSubmit)="add()">
            <input name="people" class="field !w-auto flex-1 min-w-56" autocomplete="off" aria-label="Pessoas" placeholder="ID do Telegram ou @usuário" [(ngModel)]="text">
            <button type="submit" class="btn-primary" [disabled]="busy() || !text.trim()">Adicionar</button></form>
          <p class="text-xs text-gray-500">Para várias de uma vez, separe por vírgula. A pessoa precisa já ter usado um dos bots ou sites. Quem só entra pelo Google pode ser posto pelo botão “Pôr no modo fácil”, em Partidas e replays. Entrar e sair da lista vale na próxima corrida, sem precisar salvar.</p>
          <ul class="divide-y divide-gray-800/50">
            @for (player of players() ?? []; track player.user.id) {
              <li class="py-3 flex items-center gap-3"><img [src]="player.user | avatar" alt="" class="h-9 w-9 rounded-full object-cover">
                <div class="flex-1 min-w-0"><a class="block truncate text-sm font-bold text-gray-100 hover:text-purple-300" [routerLink]="['/members', player.user.id]">{{ player.user.name }}</a>
                  <span class="block text-xs text-gray-500">Desde {{ player.addedAt | date: 'dd/MM/yy' }}@if (player.author) { , por {{ player.author }} }</span></div>
                <button type="button" class="btn-ghost" [disabled]="busy()" (click)="remove(player)">Remover</button></li>
            } @empty { <li class="py-6 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : players() ? 'Ninguém está no modo fácil.' : 'Não foi possível carregar a lista.' }}</li> }
          </ul></section>
        <section class="panel p-5 space-y-4"><h2 class="panel-title">O que a corrida vale</h2>
          <div class="flex items-start justify-between gap-4"><p class="text-sm text-gray-200">Recompensas<small class="block text-xs text-gray-500">Pontos, prêmios na pista, missões e o personagem secreto. Como a pista é mais fácil, ligado, estas pessoas ganham mais do que as outras. Os limites por dia são os mesmos.</small></p><app-toggle label="Recompensas no modo fácil" [checked]="easy.hasRewards" (checkedChange)="draft.set('easy', { hasRewards: $event })" /></div>
          <div class="flex items-start justify-between gap-4"><p class="text-sm text-gray-200">Entra nos rankings<small class="block text-xs text-gray-500">O geral, o do grupo e o do Telegram. Desligado, a pessoa vê só o próprio recorde.</small></p><app-toggle label="Modo fácil nos rankings" [checked]="easy.inRanking" (checkedChange)="draft.set('easy', { inRanking: $event })" /></div></section>
        <section class="panel p-5 space-y-4"><h2 class="panel-title">A corrida no modo fácil</h2>
          <p class="text-xs text-gray-500">Só o que está aqui muda. O resto segue Corrida e fases.</p>
          <div class="grid sm:grid-cols-2 gap-x-6 gap-y-4">@for (control of controls; track control.key) {
            <app-game-slider [label]="control.label" [hint]="control.hint" [unit]="control.unit" [min]="control.min" [max]="control.max" [step]="control.step" [value]="easy.rules[control.key]" (valueChange)="setRule(control.key, $event)" /> }</div>
          <button type="button" class="btn-ghost" (click)="draft.set('easy', { rules: draft.saved()!.defaults.easy!.rules })">Voltar ao original</button></section>
      </div>
      @if (order(); as order) { <div class="panel overflow-hidden xl:sticky xl:top-6"><div class="px-5 py-3"><h2 class="panel-title">Experimente o modo fácil</h2><p class="text-xs text-gray-500 mt-1">Já com as mudanças que você ainda não salvou. Não vale pontos.</p></div><app-game-preview [code]="draft.saved()!.code" [order]="order" /></div> }
    </div>`,
})
export class GameEasyComponent implements OnInit {
  private readonly api = inject(GamesService);
  readonly draft = inject(GameDraft);
  readonly players = signal<GameEasyPlayer[] | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly controls = EASY_CONTROLS;
  readonly order = computed((): PreviewOrder | undefined => { const order = this.draft.order(); return order && { ...order, rules: { ...order.rules, ...this.draft.config()!.easy!.rules } }; });
  text = '';
  private get code() { return this.draft.saved()!.code; }

  setRule(key: string, value: number) { this.draft.set('easy', { rules: { ...this.draft.config()!.easy!.rules, [key]: value } }); }

  async ngOnInit() {
    const players = await request(this.api.listGameEasyPlayers(this.code));
    if (players) this.players.set(players);
    this.loading.set(false);
  }

  async add() {
    const people = peopleIn(this.text);
    if (!people.length || this.busy()) return;
    if (people.length > 50) return toast('warning', 'Adicione até 50 pessoas por vez.');
    const result = await this.change(this.api.addGameEasyPlayers(this.code, { people }));
    if (!result) return;
    // O que não foi achado fica no campo, para corrigir.
    this.text = result.notFound.join(', ');
    if (result.notFound.length) toast('warning', `Não encontrei: ${result.notFound.join(', ')}. Confira o ID, e se a pessoa já usou um dos bots ou sites.`);
    else toast('success', 'Pronto. Vale na próxima corrida.');
  }

  async remove({ user }: GameEasyPlayer) {
    if (!(await confirmAction(`Tirar ${user.name} do modo fácil?`, 'A próxima corrida já é a normal, valendo pontos e ranking.', 'Remover'))) return;
    await this.change(this.api.removeGameEasyPlayer(this.code, user.id));
  }

  private async change(call: Parameters<typeof request<GameEasyPlayers>>[0]): Promise<GameEasyPlayers | null> {
    this.busy.set(true);
    const result = await request(call);
    this.busy.set(false);
    if (result) this.players.set(result.players);
    return result ?? null;
  }
}
