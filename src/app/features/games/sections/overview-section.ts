import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideCoins as Coins, LucideGamepad2 as Gamepad2, LucideShieldAlert as ShieldAlert, LucideUsers as Users } from '@lucide/angular';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';

@Component({
  selector: 'app-game-overview',
  imports: [DatePipe, FormsModule, GamePreviewComponent, ImageInputComponent, StatCardComponent, ToggleComponent],
  host: { class: 'block space-y-6' },
  template: `
    @let item = draft.form()!; @let game = draft.saved()!; @let stats = game.stats;
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <app-stat-card [icon]="Gamepad2" label="Partidas hoje" [value]="stats.runsToday" /><app-stat-card [icon]="Users" color="blue" label="Jogadores hoje" [value]="stats.playersToday" />
      <app-stat-card [icon]="Coins" color="yellow" label="Pontos pagos hoje" [value]="stats.pointsToday" /><app-stat-card [icon]="ShieldAlert" color="red" label="Esperando decisão" [value]="stats.inReview" [hint]="stats.rejectedWeek + ' recusadas em 7 dias'" />
    </div>
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <section class="panel p-5 space-y-4">
        <div class="flex items-center justify-between gap-4 text-sm text-gray-200"><span>Jogo aberto para todos<small class="block text-xs text-gray-500">Vale para o Telegram e o site. Fechado, só os administradores jogam, para testar.</small></span><app-toggle label="Jogo aberto para todos" [checked]="item.isEnabled" (checkedChange)="draft.change({ isEnabled: $event })" /></div>
        <div class="flex items-center justify-between gap-4 text-sm text-gray-200"><span>Mostrar no site<small class="block text-xs text-gray-500">Desligado, o jogo some do site do Elementário e continua no Telegram.</small></span><app-toggle label="Mostrar no site" [checked]="item.isOnSite !== false" (checkedChange)="draft.change({ isOnSite: $event })" /></div>
        <div><label class="field-label" for="gm-title">Título</label><input id="gm-title" class="field" maxlength="80" [ngModel]="item.title" (ngModelChange)="draft.change({ title: $event })"></div>
        <div><label class="field-label" for="gm-text">Descrição (site e /games)</label><textarea id="gm-text" rows="3" class="field" maxlength="600" [ngModel]="item.description" (ngModelChange)="draft.change({ description: $event })"></textarea></div>
        <div><span class="field-label">Capa (site e /games)</span><app-image-input height="aspect-video max-h-56" [clearable]="item.imageUrl !== null" [url]="item.imageUrl ?? game.defaults.imageUrl" (urlChange)="draft.change({ imageUrl: $event ?? null })" /></div>
        <div class="border-t border-white/5 pt-4 space-y-2"><span class="field-label">Quem está com o jogo aberto</span>
          <p class="text-xs text-gray-500">Depois de salvar, o jogo aberto já busca os ajustes novos sozinho, entre uma corrida e outra. Use o botão depois de publicar uma versão do site, ou quando alguém continuar vendo o jogo antigo: ao perder, ou no menu, o jogo recarrega. Ninguém perde a corrida em andamento.</p>
          <div class="flex flex-wrap items-center gap-3"><button type="button" class="btn-ghost" [disabled]="draft.busy()" (click)="draft.release()">Forçar atualização</button>@if (game.releasedAt) { <span class="text-xs text-gray-500">Última: {{ game.releasedAt | date: "dd/MM/yy 'às' HH:mm" }}</span> }</div></div>
      </section>
      @if (draft.order(); as order) { <app-game-preview [code]="game.code" [order]="order" /> }
    </div>`,
})
export class GameOverviewComponent {
  readonly draft = inject(GameDraft);
  readonly Coins = Coins;
  readonly Gamepad2 = Gamepad2;
  readonly ShieldAlert = ShieldAlert;
  readonly Users = Users;
}
