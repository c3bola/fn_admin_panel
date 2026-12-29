import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsService, FortcardsTrade, FortcardsTradeCard, FortcardsTradePage, FortcardsTradeStatus } from '../../../core/api/generated';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { AvatarPipe, RelativeTimePipe } from '../../../shared/utils/format';
import { TRADE_KINDS, TRADE_STATUS, TRADE_STATUS_OPTIONS } from './labels';
import { FortcardsPagerComponent } from './pager';

const PAGE_SIZE = 30;

@Component({
  selector: 'app-fortcards-trades',
  host: { class: 'block space-y-4' },
  imports: [AvatarPipe, FormsModule, FortcardsPagerComponent, RelativeTimePipe],
  template: `
    <div class="flex flex-wrap items-end gap-4"><div><label class="field-label" for="fc-t-status">Situação</label><select id="fc-t-status" class="field" [(ngModel)]="status" (ngModelChange)="load(1)"><option value="">Todas</option>@for (item of statuses; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
      <p class="flex-1 min-w-60 text-xs text-gray-500 pb-2">As ofertas são publicadas no canal vinculado ao uso "trocas", em Configurações do bot.</p></div>
    @if (result(); as page) {
      <ul class="panel divide-y divide-gray-800/40" [class.opacity-50]="loading()">
        @for (trade of page.items; track trade.id) {
          <li class="p-4 flex flex-wrap items-center gap-4 text-sm">
            <img [src]="trade.owner | avatar" alt="" class="h-9 w-9 rounded-full">
            <div class="flex-1 min-w-60 space-y-0.5"><p class="font-bold">{{ trade.owner.name }}{{ trade.partner ? ' ⇄ ' + trade.partner.name : '' }}</p>
              <p class="text-xs text-gray-400">Dá {{ names(trade.give) || 'um card à escolha de quem aceitar' }} · Quer {{ names(trade.take) }}</p>
              <p class="text-[11px] text-gray-500">{{ kinds[trade.kind] }}{{ trade.groupName ? ' · ' + trade.groupName : '' }} · {{ trade.createdAt | relativeTime }}</p>
              @if (repeated(trade); as text) { <p class="text-[11px] text-amber-300">Já trocados entre as duas pessoas em 30 dias, não contam de novo nas missões: {{ text }}</p> }</div>
            <span class="badge" [class]="labels[trade.status].badge">{{ labels[trade.status].label }}</span>
            @if (trade.status === 'open' || trade.status === 'draft') { <button type="button" class="btn-danger" [disabled]="saving()" (click)="cancel(trade)">Cancelar troca</button> }
          </li>
        } @empty { <li class="p-8 text-center text-sm text-gray-500">Nenhuma troca encontrada.</li> }
      </ul>
      <app-fortcards-pager [page]="page$()" [total]="page.total" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar as trocas.' }}</p> }`,
})
export class FortcardsTradesComponent {
  private readonly api = inject(FortcardsService);
  readonly result = signal<FortcardsTradePage | null>(null);
  readonly page$ = signal(1);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly kinds = TRADE_KINDS;
  readonly labels = TRADE_STATUS;
  readonly statuses = TRADE_STATUS_OPTIONS;
  readonly pageSize = PAGE_SIZE;
  status: FortcardsTradeStatus | '' = '';
  private lastLoad = 0;

  constructor() { void this.load(1); }

  names(cards: FortcardsTradeCard[]) { return cards.map((card) => `#${card.id} ${card.name}`).join(', '); }

  repeated(trade: FortcardsTrade) { return this.names([...trade.give, ...trade.take].filter((card) => trade.repeatedCardIds?.includes(card.id))); }

  async load(page = this.page$()) {
    const current = ++this.lastLoad;
    this.loading.set(true);
    const result = await request(this.api.listFortcardsTrades(this.status || undefined, page, PAGE_SIZE));
    if (current !== this.lastLoad) return;
    this.loading.set(false);
    if (!result) return;
    this.page$.set(page);
    this.result.set(result);
  }

  async cancel(trade: FortcardsTrade) {
    if (!(await confirmAction('Cancelar esta troca?', 'Nenhum card muda de álbum e os botões da mensagem param de funcionar.', 'Cancelar troca'))) return;
    this.saving.set(true);
    const done = await request(this.api.cancelFortcardsTrade(trade.id), 'Troca cancelada.');
    this.saving.set(false);
    if (done !== undefined) void this.load();
  }
}
