import { Component, inject, input, signal } from '@angular/core';
import { LucideDynamicIcon, LucidePlay as Play } from '@lucide/angular';
import { GameRun, GamesService } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { request } from '../../shared/utils/feedback';
import { GamePreviewComponent } from './game-preview';
import { PreviewOrder, replayOrder } from './games';

/** Assiste a uma partida numa janela, refeita com os toques que a pessoa deu. Sem eles, diz por que não dá. */
@Component({
  selector: 'app-game-replay-button',
  host: { class: 'inline-block' },
  imports: [GamePreviewComponent, LucideDynamicIcon, ModalComponent],
  template: `
    @if (run().hasReplay) { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="watch()"><svg [lucideIcon]="Play" class="h-4 w-4"></svg> Assistir</button> }
    @else { <span class="text-xs text-gray-500" title="Os toques ficam guardados por 30 dias, e uma partida de uma versão anterior do jogo não pode ser refeita.">Sem replay</span> }
    @if (order(); as current) {
      <app-modal [heading]="'Partida de ' + run().user.name" subtitle="Refeita com os mesmos toques. O placar daqui é o verdadeiro." width="max-w-4xl" (closed)="order.set(null)"><app-game-preview [code]="code()" [order]="current" /></app-modal>
    }`,
})
export class GameReplayButtonComponent {
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  readonly run = input.required<GameRun>();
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
