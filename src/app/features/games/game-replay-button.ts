import { Component, computed, inject, input, signal } from '@angular/core';
import { LucideDynamicIcon, LucidePlay as Play } from '@lucide/angular';
import { GameRun, GamesService } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { request } from '../../shared/utils/feedback';
import { GamePreviewComponent } from './game-preview';
import { orientationOf, PreviewOrder, replayOrder } from './games';

/** Assiste a uma partida numa janela, refeita com os toques que a pessoa deu. Sem eles, diz por que não dá. */
@Component({
  selector: 'app-game-replay-button',
  host: { class: 'inline-block' },
  imports: [GamePreviewComponent, LucideDynamicIcon, ModalComponent],
  template: `
    @if (run().hasReplay) { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="watch()"><svg [lucideIcon]="Play" class="h-4 w-4"></svg> Assistir</button> }
    @else { <span class="text-xs text-gray-500" title="Os toques ficam guardados por 30 dias, e uma partida de uma versão anterior do jogo não pode ser refeita.">Sem replay</span> }
    @if (order(); as current) {
      <app-modal [heading]="'Partida de ' + run().user.name" subtitle="Refeita com os mesmos toques. O placar daqui é o verdadeiro." width="max-w-4xl" (closed)="order.set(null)">
        @if (screen(); as screen) { <p class="mb-3 text-sm"><span class="badge" [class]="screen.isOdd ? 'bg-red-500/10 text-red-300' : 'bg-white/5 text-gray-300'">{{ screen.label }}</span>@if (screen.isOdd) { <span class="ml-2 text-gray-400">Deitada, a tela mostra mais da pista. Para recusar, use o botão Recusar em Partidas e replays.</span> }</p> }
        <app-game-preview [code]="code()" [order]="current" [isTall]="run().device !== 'desktop' && run().orientation === 'portrait'" /></app-modal>
    }`,
})
export class GameReplayButtonComponent {
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  readonly run = input.required<GameRun>();
  readonly screen = computed(() => orientationOf(this.run()));
  readonly busy = signal(false);
  readonly order = signal<PreviewOrder | null>(null);
  readonly Play = Play;

  async watch() {
    this.busy.set(true);
    const replay = await request(this.api.getGameReplay(this.run().id));
    this.busy.set(false);
    if (replay) this.order.set(replayOrder(replay));
  }
}
