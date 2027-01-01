import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { LucideDynamicIcon, LucideRotateCcw as RotateCcw, LucideUndo2 as Undo } from '@lucide/angular';
import { GameSeason, GamesService } from '../../core/api/generated';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, confirmTwice, request } from '../../shared/utils/feedback';

/** Recomeça a competição do jogo inteiro, e desfaz por 30 dias. */
@Component({
  selector: 'app-game-seasons',
  host: { class: 'block' },
  imports: [DatePipe, DecimalPipe, LucideDynamicIcon, ToggleComponent],
  template: `
    <section class="panel p-5 space-y-4">
      <div><h2 class="panel-title">Nova temporada</h2><p class="text-xs text-gray-500 mt-1 max-w-3xl">Zera tudo de uma vez: o placar do site, o de todos os grupos e os recordes de cada pessoa. Fica o que já foi ganho: prêmios entregues, compras, missões concluídas e personagens.</p></div>
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-start gap-3 max-w-xl"><app-toggle label="Zerar também os pontos da loja" [checked]="clearsPoints()" (checkedChange)="clearsPoints.set($event)" />
          <span class="text-sm text-gray-200">Zerar também os pontos da loja<small class="block text-xs text-gray-500">Os que cada pessoa juntou e ainda não gastou. Use quando eles vieram de um placar alto demais. Desligado, ninguém perde pontos.</small></span></div>
        <button type="button" class="btn-danger" [disabled]="busy()" (click)="start()"><svg [lucideIcon]="RotateCcw" class="h-4 w-4"></svg> Começar nova temporada</button></div>
      @if (seasons().length) {
        <ul class="divide-y divide-gray-800/50 border-t border-gray-800/50">@for (season of seasons(); track season.id) {
          <li class="py-3 flex flex-wrap items-center gap-3"><div class="flex-1 min-w-56"><p class="text-sm font-bold text-gray-100">Temporada de {{ season.startedAt | date: "dd/MM/yy 'às' HH:mm" }}</p>
            <p class="text-xs text-gray-400">{{ season.boards }} {{ season.boards === 1 ? 'placar zerado' : 'placares zerados' }}@if (season.clearsPoints) { · {{ season.points | number: '1.0-0' : 'pt-BR' }} pontos tirados de {{ season.people }} {{ season.people === 1 ? 'pessoa' : 'pessoas' }} } · por {{ season.author ?? 'alguém da equipe' }}</p></div>
            @if (season.restoredAt) { <span class="text-xs text-gray-500">Desfeita em {{ season.restoredAt | date: 'dd/MM/yy' }}</span> }
            @else { <span class="text-xs text-gray-500">Dá para desfazer até {{ season.expiresAt | date: 'dd/MM/yy' }}</span><button type="button" class="btn-ghost" [disabled]="busy()" (click)="undo(season)"><svg [lucideIcon]="Undo" class="h-4 w-4"></svg> Desfazer</button> }</li> }</ul>
      }
    </section>`,
})
export class GameSeasonsComponent implements OnInit {
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  /** Quantos placares aparecem na lista, para a segunda pergunta. */
  readonly boards = input.required<number>();
  readonly changed = output<void>();
  readonly seasons = signal<GameSeason[]>([]);
  readonly clearsPoints = signal(false);
  readonly busy = signal(false);
  readonly RotateCcw = RotateCcw;
  readonly Undo = Undo;

  ngOnInit() { void this.load(); }
  private async load() { const seasons = await request(this.api.listGameSeasons(this.code())); if (seasons) this.seasons.set(seasons); }

  async start() {
    const clearsPoints = this.clearsPoints();
    const text = `O placar do site, o de todos os grupos e os recordes recomeçam do zero.${clearsPoints ? ' Os pontos da loja ainda não gastos também.' : ' Os pontos da loja continuam.'} Prêmios entregues, compras, missões e personagens ficam. Dá para desfazer por 30 dias.`;
    if (!(await confirmTwice('Começar uma nova temporada?', text, Math.max(1, this.boards()), 'Zerar'))) return;
    this.busy.set(true);
    const season = await request(this.api.startGameSeason(this.code(), { clearsPoints }), 'Nova temporada começada. O Telegram é atualizado em seguida.');
    if (season) { this.clearsPoints.set(false); await this.load(); this.changed.emit(); }
    this.busy.set(false);
  }
  async undo(season: GameSeason) {
    const points = season.clearsPoints ? ' Os pontos tirados voltam, somados aos de agora.' : '';
    if (!(await confirmAction('Desfazer esta temporada?', `As partidas de antes voltam a contar junto com as de agora, e cada pessoa fica com a melhor.${points} No placar do Telegram, cada uma volta quando jogar de novo.`, 'Desfazer', false))) return;
    this.busy.set(true);
    const saved = await request(this.api.restoreGameSeason(this.code(), season.id), 'Temporada desfeita.');
    if (saved) { await this.load(); this.changed.emit(); }
    this.busy.set(false);
  }
}
