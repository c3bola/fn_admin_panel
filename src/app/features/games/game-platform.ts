import { Component, computed, input } from '@angular/core';
import { LucideCircleQuestionMark as Unknown, LucideDynamicIcon, LucideGlobe as Globe, LucideMonitor as Monitor, LucideSend as Send, LucideSmartphone as Smartphone } from '@lucide/angular';
import { GameRun } from '../../core/api/generated';
import { platformOf } from './games';

/** Onde a partida foi jogada, em dois ícones: o site ou o Telegram, e o celular ou o computador. */
@Component({
  selector: 'app-game-platform',
  imports: [LucideDynamicIcon],
  host: { class: 'inline-flex items-center gap-1 align-middle', role: 'img', '[attr.aria-label]': 'platform().label', '[attr.title]': 'platform().label' },
  template: `<svg [lucideIcon]="run().origin === 'site' ? Globe : Send" class="h-4 w-4" [class]="run().origin === 'site' ? 'text-purple-300' : 'text-sky-400'"></svg>
    <svg [lucideIcon]="devices[run().device ?? 'unknown']" class="h-4 w-4" [class]="run().device === 'desktop' ? 'text-amber-300' : run().device ? 'text-gray-300' : 'text-gray-600'"></svg>`,
})
export class GamePlatformComponent {
  readonly run = input.required<Pick<GameRun, 'origin' | 'device'>>();
  readonly platform = computed(() => platformOf(this.run()));
  readonly devices = { mobile: Smartphone, desktop: Monitor, unknown: Unknown };
  readonly Globe = Globe;
  readonly Send = Send;
}
