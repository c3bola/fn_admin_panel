import { Component, computed, effect, input, signal } from '@angular/core';
import { GameAnimation } from '../../core/api/generated';
import { assetUrl } from '../../shared/utils/format';

/** Linha de cada movimento na folha de movimentos extras e na do personagem, que todo mundo tem. Repete `Runner`, em `ui.tsx` do Elementário. */
const MOVE_ROW: Partial<Record<GameAnimation, number>> = { idle: 0, spin: 1, celebrate: 2, dash: 3 };
const PLAYER_ROW: Partial<Record<GameAnimation, number>> = { jump: 1, spin: 1 };

/** O personagem no lugar, como aparece nos menus do jogo. */
@Component({
  selector: 'app-game-sprite',
  host: { class: 'block overflow-visible' },
  template: `@if (style(); as style) { <i class="runner" aria-hidden="true" [class]="style.name" [class.drawn]="style.isDrawn"><i [style.aspect-ratio]="frame()" [style.background-image]="style.image" [style.background-size]="style.size" [style.background-position-y]="style.row"></i></i> }
    @else { <i class="runner grid place-items-center text-center text-[11px] not-italic text-gray-500 border-2 border-dashed border-gray-700 rounded-xl">Sem a folha</i> }`,
  styles: `
    .runner { position: relative; width: 100%; aspect-ratio: 200 / 250; transform-origin: 50% 100%; } .runner:not(.grid) { display: block; }
    .runner > i { position: absolute; bottom: 0; left: 50%; height: 100%; background-repeat: no-repeat; transform: translateX(-50%); animation: strip 0.55s steps(6) infinite; }
    .jump, .spin { animation: hop 1.3s infinite; } :is(.jump, .spin) > i { animation-duration: 1.3s; }
    .idle:not(.drawn) { animation: breathe 2.2s ease-in-out infinite; } .idle.drawn > i { animation-duration: 0.9s; }
    .spin { transform-origin: 50% 55%; } .spin:not(.drawn) { animation-name: flip; }
    .celebrate:not(.drawn) { animation: party 1.5s ease-in-out infinite; } .celebrate.drawn > i { animation-duration: 0.8s; }
    .dash > i { animation-duration: 0.3s; } .dash:not(.drawn) { rotate: 12deg; }
    @keyframes strip { to { background-position-x: 120%; } }
    @keyframes hop { 0%, 18%, 82%, to { transform: none; } 12%, 88% { transform: scale(1.03, 0.97); } 50% { transform: translateY(-14%); } }
    @keyframes flip { 0%, 15%, 88%, to { transform: none; } 45% { transform: translateY(-14%) rotate(180deg); } 75% { transform: rotate(360deg); } 76% { transform: none; } }
    @keyframes breathe { 50% { transform: scale(1.01, 0.988); } }
    @keyframes party { 0%, 50%, to { transform: none; } 12% { transform: translateY(-10%) rotate(-9deg); } 25% { transform: scale(1.03, 0.97); } 37% { transform: translateY(-10%) rotate(9deg); } 75% { transform: scaleX(-1); } }
    @media (prefers-reduced-motion: reduce) { .runner, .runner > i { animation: none !important; } }`,
})
export class GameSpriteComponent {
  readonly sheet = input.required<string | null>();
  readonly moves = input<string | null>(null);
  readonly animation = input<GameAnimation>('run');
  /** O formato do quadro desta folha: uma fora da medida aparece inteira, em vez de espremida. */
  readonly frame = signal('200 / 250');
  /** A folha extra pode ter a sexta linha, a do deslize. Repete `moveRows`, em `view.ts` do Elementário. */
  private readonly rows = signal(5);
  constructor() {
    effect((onCleanup) => {
      const style = this.style();
      if (!style) return;
      const image = new Image();
      image.onload = () => { if (style.isDrawn) this.rows.set(image.naturalHeight / (image.naturalWidth / 6 * 1.25) > 5.5 ? 6 : 5); this.frame.set(`${image.naturalWidth / 6} / ${image.naturalHeight / (style.isDrawn ? this.rows() : style.rows)}`); };
      image.src = style.url;
      onCleanup(() => { image.onload = null; });
    });
  }
  readonly style = computed(() => {
    const name = this.animation();
    const isDrawn = MOVE_ROW[name] !== undefined && !!this.moves();
    const url = isDrawn ? this.moves() : this.sheet();
    const [rows, row] = isDrawn ? [this.rows(), MOVE_ROW[name]!] : [3, PLAYER_ROW[name] ?? 0];
    return url ? { name, isDrawn, rows, url: assetUrl(url)!, image: `url("${assetUrl(url)}")`, size: `600% ${rows * 100}%`, row: `${row / (rows - 1) * 100}%` } : null;
  });
}
