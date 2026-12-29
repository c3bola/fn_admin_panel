import { Component, computed, input, model } from '@angular/core';
/** Destino de uma publicação automática, como a API o descreve. */
export interface PostTarget { key: string; label: string; chatId: number; threadId: number | null }

/** Lista de canais e grupos para marcar onde a loja será publicada. */
@Component({
  selector: 'app-target-picker',
  template: `
    <div class="flex items-center justify-between gap-3 text-xs">
      <span class="text-gray-400">{{ chosenCount() }} de {{ targets().length }} marcado(s)</span>
      <button type="button" class="text-purple-400 hover:underline font-semibold" (click)="toggleAll()">{{ allChosen() ? 'Desmarcar todos' : 'Marcar todos' }}</button>
    </div>
    <ul class="mt-2 space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
      @for (target of targets(); track target.key) {
        <li>
          <label class="flex items-center gap-3 rounded-lg bg-[#06040e] border px-3 py-2 text-xs cursor-pointer transition-colors"
            [class]="isChosen(target.key) ? 'border-purple-500/50' : 'border-gray-800/80 hover:border-gray-700'">
            <input type="checkbox" class="accent-purple-500 h-4 w-4 shrink-0" [checked]="isChosen(target.key)" (change)="toggle(target.key)">
            <span class="font-semibold text-gray-200 truncate flex-1">{{ target.label }}</span>
            <code class="text-[11px] text-gray-500 shrink-0">{{ target.chatId }}{{ target.threadId ? ' · tópico ' + target.threadId : '' }}</code>
          </label>
        </li>
      }
    </ul>`,
})
export class TargetPickerComponent {
  readonly targets = input.required<PostTarget[]>();
  /** Chaves dos destinos marcados. */
  readonly chosen = model.required<string[]>();

  readonly chosenCount = computed(() => this.targets().filter(({ key }) => this.isChosen(key)).length);
  readonly allChosen = computed(() => this.chosenCount() === this.targets().length);

  isChosen(key: string): boolean { return this.chosen().includes(key); }

  toggle(key: string) {
    this.chosen.set(this.isChosen(key) ? this.chosen().filter((item) => item !== key) : [...this.chosen(), key]);
  }

  toggleAll() { this.chosen.set(this.allChosen() ? [] : this.targets().map(({ key }) => key)); }
}
