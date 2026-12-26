import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-fortcards-pager',
  template: `
    @if (pages() > 1) {
      <nav class="flex items-center justify-center gap-3 text-xs text-gray-400" aria-label="Páginas">
        <button type="button" class="btn-ghost" [disabled]="page() <= 1" (click)="changed.emit(page() - 1)">Anterior</button>
        <span>Página {{ page() }} de {{ pages() }}</span>
        <button type="button" class="btn-ghost" [disabled]="page() >= pages()" (click)="changed.emit(page() + 1)">Próxima</button>
      </nav>
    }`,
})
export class FortcardsPagerComponent {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly changed = output<number>();
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
}
