import { Component, input, output } from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

/** Janela padrão do painel. Os botões vão em um elemento com o atributo `footer`. */
@Component({
  selector: 'app-modal',
  imports: [LucideAngularModule],
  template: `
    <div class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <div class="bg-[#130d24] border border-gray-800 rounded-2xl w-full shadow-2xl flex flex-col max-h-[90vh] overflow-hidden" [class]="width()">
        <div class="flex items-center justify-between px-6 py-4 border-b border-gray-800/60 bg-[#0c0817] shrink-0">
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-white leading-tight truncate">{{ heading() }}</h3>
            @if (subtitle()) { <p class="text-[11px] text-gray-400 mt-0.5">{{ subtitle() }}</p> }
          </div>
          <button type="button" (click)="closed.emit()" aria-label="Fechar" class="text-gray-500 hover:text-white transition-colors"><lucide-icon [img]="X" class="h-5 w-5"></lucide-icon></button>
        </div>
        <div class="p-6 overflow-y-auto custom-scrollbar flex-1 min-h-0"><ng-content></ng-content></div>
        <div class="px-6 py-4 border-t border-gray-800/60 bg-[#0c0817] shrink-0 empty:hidden"><ng-content select="[footer]"></ng-content></div>
      </div>
    </div>`,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class ModalComponent {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly width = input('max-w-2xl');
  readonly closed = output<void>();
  readonly X = X;
}
