import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { GameDraft } from '../game-draft';
import { daysFor } from '../games';

@Component({
  selector: 'app-game-shop',
  imports: [FormsModule, ToggleComponent],
  host: { class: 'block space-y-6 max-w-4xl' },
  template: `
    @let config = draft.config()!; @let rewards = config.rewards; @let coins = draft.saved()!.coinNames;
    <section class="panel p-5 space-y-4"><h2 class="panel-title">Pontos</h2>
      <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <label><span class="field-label">Placar por ponto</span><input type="number" min="1" class="field" [ngModel]="rewards.scorePerPoint" (ngModelChange)="draft.set('rewards', { scorePerPoint: $event })"></label>
        <label><span class="field-label">Máximo por partida</span><input type="number" min="0" class="field" [ngModel]="rewards.maxPointsPerRun" (ngModelChange)="draft.set('rewards', { maxPointsPerRun: $event })"></label>
        <label><span class="field-label">Máximo por dia</span><input type="number" min="0" class="field" [ngModel]="rewards.maxPointsPerDay" (ngModelChange)="draft.set('rewards', { maxPointsPerDay: $event })"></label>
        <label><span class="field-label">Conferir placar acima de</span><input type="number" min="0" class="field" [ngModel]="rewards.reviewAbove" (ngModelChange)="draft.set('rewards', { reviewAbove: $event })"></label>
        <label><span class="field-label">Pontos reduzidos (×)</span><input type="number" min="0" max="1" step="0.05" class="field" [ngModel]="rewards.reducedRate" (ngModelChange)="draft.set('rewards', { reducedRate: $event })"></label>
      </div><p class="text-xs text-gray-500">O máximo por dia é a melhor proteção da economia do FortCards: vale mesmo para quem engana a conferência. Zero em “Conferir placar acima de” desliga essa regra. “Pontos reduzidos” é por quanto se multiplicam o placar e os pontos de quem a equipe marcou em Partidas e replays: 0,1 vale um décimo, e zero, nada.</p>
      <div class="grid sm:grid-cols-2 gap-4 pt-4 border-t border-gray-800">
        <label><span class="field-label">Prêmios na pista, com pontos reduzidos (×)</span><input type="number" min="0" max="1" step="0.05" class="field" [ngModel]="rewards.reducedPrizes" (ngModelChange)="draft.set('rewards', { reducedPrizes: $event })"><small class="block text-xs text-gray-500 mt-1">Multiplica a chance de cada cupom, estrela e card aparecer. Com 0,1, um prêmio de 10% passa a 1%.</small></label>
        <div class="flex items-start justify-between gap-4"><p class="text-sm text-gray-200">Missões, com pontos reduzidos<small class="block text-xs text-gray-500">Desligado, as corridas dessas pessoas não contam nas missões do jogo no FortCards.</small></p><app-toggle label="Corridas com pontos reduzidos contam nas missões" [checked]="rewards.reducedQuests ?? false" (checkedChange)="draft.set('rewards', { reducedQuests: $event })" /></div>
      </div></section>
    <section class="panel p-5 space-y-4"><div class="flex items-center justify-between gap-4"><h2 class="panel-title">Loja de moedas do FortCards</h2><app-toggle label="Loja ligada" [checked]="config.shop.isEnabled" (checkedChange)="draft.set('shop', { isEnabled: $event })" /></div>
      <p class="text-xs text-gray-500">Os nomes vêm da página Moedas da Coleção de Cards.</p>
      @for (offer of config.shop.items; track offer.coin; let index = $index) {
        <div class="rounded-xl border border-gray-800 p-4 grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3 items-end">
          <b class="text-sm text-gray-200 self-center">{{ coins[offer.coin] }}<small class="block text-xs font-normal text-gray-500">{{ days(offer.price) }}</small></b>
          <label><span class="field-label">Quantidade</span><input type="number" min="1" max="10000" class="field" [ngModel]="offer.amount" (ngModelChange)="draft.setOffer(index, { amount: $event })"></label>
          <label><span class="field-label">Preço (pontos)</span><input type="number" min="1" class="field" [ngModel]="offer.price" (ngModelChange)="draft.setOffer(index, { price: $event })"></label>
          <label><span class="field-label">Trocas por dia</span><input type="number" min="1" max="100" class="field" [ngModel]="offer.perDay" (ngModelChange)="draft.setOffer(index, { perDay: $event })"></label>
          <app-toggle [label]="coins[offer.coin] + ' à venda'" [checked]="offer.isEnabled" (checkedChange)="draft.setOffer(index, { isEnabled: $event })" />
        </div> }</section>`,
})
export class GameShopComponent {
  readonly draft = inject(GameDraft);
  days(price: number): string {
    const days = daysFor(price, this.draft.config()!.rewards);
    return days === Infinity ? 'ninguém ganha pontos' : days <= 1 ? 'dá para trocar no mesmo dia' : `${days.toLocaleString('pt-BR')} dias jogando no máximo`;
  }
}
