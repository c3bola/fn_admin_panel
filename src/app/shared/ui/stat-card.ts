import { Component, input } from '@angular/core';
import { LucideDynamicIcon, LucideIconInput } from '@lucide/angular';
import { themeClasses } from '../utils/icons';

@Component({
  selector: 'app-stat-card',
  imports: [LucideDynamicIcon],
  template: `
    <div class="bg-[#0c0817] border border-gray-800/50 rounded-2xl p-5 flex items-center gap-4 h-full">
      <div class="h-12 w-12 rounded-xl flex items-center justify-center shrink-0" [class]="theme(color()).bg">
        <svg [lucideIcon]="icon()" [class]="'h-6 w-6 ' + (theme(color()).text)"></svg>
      </div>
      <div class="min-w-0">
        <p class="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{{ label() }}</p>
        <p class="text-2xl font-bold text-white truncate">{{ value() ?? '—' }}</p>
        @if (hint()) { <p class="text-[11px] text-gray-500 truncate">{{ hint() }}</p> }
      </div>
    </div>`,
})
export class StatCardComponent {
  readonly icon = input.required<LucideIconInput>();
  readonly label = input.required<string>();
  readonly value = input<string | number | null | undefined>(null);
  readonly hint = input('');
  readonly color = input('purple');
  readonly theme = themeClasses;
}
