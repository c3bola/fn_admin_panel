import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, output, signal } from '@angular/core';
import { FortcardsChange, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmTwice, request, toast } from '../../../shared/utils/feedback';
import { undoneCards } from './labels';

/** O que as pessoas mudaram nos cards, com a volta de cada mudança. */
@Component({
  selector: 'app-fortcards-history',
  imports: [DatePipe, DecimalPipe, ModalComponent],
  template: `
    <app-modal heading="Histórico de alterações" subtitle="As 50 últimas mudanças feitas por pessoas. Desfazer devolve cada card ao que era; os que alguém mudou de novo depois ficam como estão." width="max-w-3xl" (closed)="closed.emit()">
      <ul class="panel divide-y divide-gray-800/40">
        @for (change of changes(); track change.id) {
          <li class="p-4 flex flex-wrap items-center gap-3" [class.opacity-60]="change.undoneAt">
            <span class="flex-1 min-w-60"><span class="block font-bold text-sm">{{ change.summary }}</span>
              <span class="block text-[11px] text-gray-500">{{ change.cards | number: '1.0-0' : 'pt-BR' }} {{ change.cards === 1 ? 'card' : 'cards' }} · {{ change.authorName ?? 'Sistema' }} · {{ change.createdAt | date: 'dd/MM/yyyy HH:mm' }}</span></span>
            @if (change.undoneAt) { <span class="text-[11px] text-gray-400">Desfeito por {{ change.undoneByName ?? 'alguém da equipe' }} em {{ change.undoneAt | date: 'dd/MM HH:mm' }}</span> }
            @else { <button type="button" class="btn-ghost" [disabled]="busy()" [attr.aria-label]="'Desfazer: ' + change.summary" (click)="undo(change)">Desfazer</button> }
          </li>
        } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Nenhuma alteração registrada ainda.' }}</li> }
      </ul>
    </app-modal>`,
})
export class FortcardsHistoryComponent {
  private readonly api = inject(FortcardsService);
  readonly closed = output<void>();
  readonly changed = output<void>();
  readonly changes = signal<FortcardsChange[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);

  constructor() { void this.load(); }

  private async load() {
    this.changes.set(await request(this.api.listFortcardsChanges()) ?? []);
    this.loading.set(false);
  }

  async undo(change: FortcardsChange) {
    if (!(await confirmTwice('Desfazer esta alteração?', change.summary, change.cards, 'Desfazer'))) return;
    this.busy.set(true);
    const result = await request(this.api.undoFortcardsChange(change.id));
    this.busy.set(false);
    if (!result) return;
    toast('success', undoneCards(result));
    this.changed.emit();
    await this.load();
  }
}
