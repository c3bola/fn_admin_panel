import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideRefreshCw as Refresh } from '@lucide/angular';
import { FortcardsIssue, FortcardsIssueKind, FortcardsIssuePage, FortcardsIssueStatus, FortcardsService } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, confirmTwice, request, toast } from '../../shared/utils/feedback';
import { AssetUrlPipe, AvatarPipe } from '../../shared/utils/format';
import { FortcardsPagerComponent } from '../bots/fortcards/pager';
import { amountText, chosenCards, infoOf, KINDS, mergeRows, STATUSES } from './issues';

const PAGE_SIZE = 20;

/** O que não bate na entrega de cards. O sistema só aponta: quem decide é a equipe, item por item. */
@Component({
  selector: 'app-fortcards-issues-page',
  imports: [AssetUrlPipe, AvatarPipe, DatePipe, FormsModule, FortcardsPagerComponent, LucideDynamicIcon, ModalComponent, PageHeaderComponent, RouterLink, ToggleComponent],
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="FortCards" page="Inconsistências"><button type="button" class="btn-ghost" [disabled]="scanning()" (click)="scan()"><svg [lucideIcon]="Refresh" class="h-4 w-4"></svg> {{ scanning() ? 'Conferindo...' : 'Conferir agora' }}</button></app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">O sistema compara os álbuns e os saldos com o histórico de pacotinhos, compras, trocas e entregas. Nada é mudado sozinho: você decide cada caso.@if (page()?.scannedAt; as at) { Última conferência: {{ at | date: "dd/MM 'às' HH:mm" }}. Ela se repete a cada 6 horas. }</p>

      <div class="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        @for (item of kinds; track item.value) {
          <button type="button" class="panel p-3 text-left transition-colors" [class.!border-purple-500]="kind() === item.value" [attr.aria-pressed]="kind() === item.value" (click)="filter(item.value)">
            <b class="block text-2xl" [class]="openOf(item.value) ? 'text-orange-300' : 'text-gray-500'">{{ openOf(item.value) }}</b><span class="text-xs text-gray-400">{{ item.label }}</span></button>
        }
      </div>
      @if (kind(); as value) { <p class="text-xs text-gray-400">{{ info(value).hint }}</p> }
      <div class="flex flex-wrap gap-2" role="group" aria-label="Situação">
        @for (item of statuses; track item.value) { <button type="button" class="px-3 py-1.5 rounded-lg text-xs font-semibold" [attr.aria-pressed]="status() === item.value" [class]="status() === item.value ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-gray-200'" (click)="status.set(item.value); load(1)">{{ item.label }}</button> }
      </div>

      <ul class="space-y-3">
        @for (issue of page()?.items ?? []; track issue.id) {
          <li class="panel p-4 flex flex-wrap items-center gap-4">
            <img [src]="issue.user | avatar" alt="" class="h-10 w-10 rounded-full">
            <div class="flex-1 min-w-56">
              <p class="font-bold text-gray-100"><a class="hover:text-purple-300" [routerLink]="['/members', issue.user.id]">{{ issue.user.name }}</a>@if (issue.other) { <span class="text-gray-500 font-normal"> e </span><a class="hover:text-purple-300" [routerLink]="['/members', issue.other.id]">{{ issue.other.name }}</a> }</p>
              <p class="text-xs text-gray-400">{{ info(issue.kind).label }} · {{ amount(issue) }} · {{ issue.createdAt | date: 'dd/MM/yy HH:mm' }}</p>
              @if (issue.note) { <p class="text-xs text-gray-500 mt-1">“{{ issue.note }}”</p> }
              @if (issue.decidedAt && issue.author) { <p class="text-[11px] text-gray-500">{{ issue.author }}, {{ issue.decidedAt | date: "dd/MM 'às' HH:mm" }}</p> }
            </div>
            <div class="flex -space-x-2">@for (card of issue.cards.slice(0, 5); track card.cardId) { <img [src]="card.imageUrl | assetUrl" [alt]="card.name" [title]="card.name + ' (' + card.amount + ')'" class="h-10 w-10 rounded-lg object-contain bg-[#06040e] border border-gray-800"> }@if (issue.cards.length > 5) { <span class="h-10 px-2 rounded-lg bg-[#06040e] border border-gray-800 grid place-items-center text-xs text-gray-400">+{{ issue.cards.length - 5 }}</span> }</div>
            @if (issue.status === 'open') { <button type="button" class="btn-primary" (click)="open(issue)">Decidir</button> }
            @else if (issue.status === 'ignored') { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="reopen(issue)">Voltar para a lista</button> }
          </li>
        } @empty { <li class="panel p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : status() === 'open' ? 'Nada esperando decisão.' : 'Nenhum item aqui.' }}</li> }
      </ul>
      <app-fortcards-pager [page]="current()" [total]="page()?.total ?? 0" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
    </div>

    @if (deciding(); as issue) {
      <app-modal [heading]="info(issue.kind).label" [subtitle]="issue.user.name + ' · ' + amount(issue)" width="max-w-2xl" (closed)="deciding.set(null)">
        <div class="space-y-5">
          <p class="text-sm text-gray-300">{{ info(issue.kind).hint }}</p>
          @if (issue.merge; as merge) {
            <table class="w-full text-sm"><caption class="text-left field-label">União de contas em {{ merge.at | date: "dd/MM/yyyy 'às' HH:mm" }}</caption>
              <thead><tr class="text-xs text-gray-500 text-right"><th scope="col" class="text-left font-normal py-1"></th><th scope="col" class="font-normal">Conta ligada</th><th scope="col" class="font-normal">Conta que ficou</th><th scope="col" class="font-normal">Depois</th></tr></thead>
              <tbody>@for (row of rows(merge); track row.label) { <tr class="border-t border-gray-800/60 text-right"><th scope="row" class="text-left font-normal text-gray-400 py-1.5">{{ row.label }}</th><td>{{ row.from }}</td><td>{{ row.into }}</td><td class="font-bold">{{ row.after }}</td></tr> }</tbody></table>
          }
          @if (issue.cards.length) {
            <div class="space-y-2">
              <div class="flex items-center gap-2"><span class="field-label !mb-0 flex-1">Em quais cards mexer</span><button type="button" class="btn-ghost !py-1 text-xs" (click)="setAll(issue, true)">Todos</button><button type="button" class="btn-ghost !py-1 text-xs" (click)="setAll(issue, false)">Nenhum</button></div>
              <ul class="max-h-72 overflow-y-auto custom-scrollbar space-y-1">
                @for (card of issue.cards; track card.cardId) {
                  <li class="flex items-center gap-3 p-2 rounded-lg bg-white/5 text-sm"><img [src]="card.imageUrl | assetUrl" alt="" class="h-10 w-10 rounded-lg object-contain bg-[#06040e]"><span class="flex-1 min-w-0 truncate">{{ card.name }} <span class="text-[11px] text-gray-500">#{{ card.cardId }}</span></span>
                    <input type="number" min="0" [max]="card.amount" step="1" class="field !w-20" [attr.aria-label]="'Cópias de ' + card.name" [ngModel]="amounts().get(card.cardId) ?? card.amount" (ngModelChange)="setAmount(card.cardId, $event)"><span class="text-xs text-gray-500 w-12">de {{ card.amount }}</span></li>
                }
              </ul>
            </div>
          }
          <div><label class="field-label" for="is-note">Observação</label><input id="is-note" class="field" maxlength="200" placeholder="Fica no histórico; vai junto no aviso" [ngModel]="note()" (ngModelChange)="note.set($event)"></div>
          @if (issue.cards.length) { <div class="flex items-center justify-between gap-3 text-sm text-gray-200"><span>Avisar a pessoa<small class="block text-xs text-gray-500">Pelo site e pelo bot, só se algum card mudar.</small></span><app-toggle label="Avisar a pessoa" [checked]="notify()" (checkedChange)="notify.set($event)"></app-toggle></div> }
        </div>
        <div footer class="flex flex-wrap justify-end gap-2"><button type="button" class="btn-ghost" [disabled]="busy()" (click)="decide(issue, 'ignore')">Ignorar, está certo assim</button>
          @if (info(issue.kind).apply; as label) { <button type="button" class="btn-primary" [disabled]="busy()" (click)="decide(issue, 'apply')">{{ label }}</button> }</div>
      </app-modal>
    }`,
})
export class FortcardsIssuesPageComponent {
  private readonly api = inject(FortcardsService);
  readonly page = signal<FortcardsIssuePage | null>(null);
  readonly current = signal(1);
  readonly kind = signal<FortcardsIssueKind | null>(null);
  readonly status = signal<FortcardsIssueStatus>('open');
  readonly loading = signal(true);
  readonly scanning = signal(false);
  readonly busy = signal(false);
  readonly deciding = signal<FortcardsIssue | null>(null);
  readonly amounts = signal<ReadonlyMap<number, number>>(new Map());
  readonly note = signal('');
  readonly notify = signal(true);
  readonly kinds = KINDS;
  readonly statuses = STATUSES;
  readonly info = infoOf;
  readonly amount = amountText;
  readonly rows = mergeRows;
  readonly pageSize = PAGE_SIZE;
  readonly Refresh = Refresh;

  constructor() {
    void this.load(1);
  }

  openOf(kind: FortcardsIssueKind) { return this.page()?.open.find((item) => item.kind === kind)?.total ?? 0; }

  async load(page = this.current()): Promise<void> {
    this.loading.set(true);
    const result = await request(this.api.listFortcardsIssues(this.kind() ?? undefined, this.status(), page, PAGE_SIZE));
    this.loading.set(false);
    if (!result) return;
    // O último item da página foi decidido.
    if (!result.items.length && page > 1) return this.load(page - 1);
    this.page.set(result);
    this.current.set(page);
  }

  filter(kind: FortcardsIssueKind) {
    this.kind.set(this.kind() === kind ? null : kind);
    void this.load(1);
  }

  async scan() {
    this.scanning.set(true);
    const result = await request(this.api.scanFortcardsIssues());
    this.scanning.set(false);
    if (!result) return;
    toast('success', result.open ? `${result.open} item(ns) esperando decisão.` : 'Tudo certo: nada a decidir.');
    await this.load(1);
  }

  open(issue: FortcardsIssue) {
    this.amounts.set(new Map());
    this.note.set('');
    this.deciding.set(issue);
  }

  setAmount(cardId: number, amount: number | null) { this.amounts.update((all) => new Map(all).set(cardId, amount ?? 0)); }
  setAll(issue: FortcardsIssue, isAll: boolean) { this.amounts.set(new Map(issue.cards.map((card) => [card.cardId, isAll ? card.amount : 0]))); }

  async decide(issue: FortcardsIssue, action: 'apply' | 'ignore') {
    const cards = chosenCards(issue.cards, this.amounts());
    if (action === 'apply') {
      // Sem cards, "gastou mais do que tinha" ainda acerta o extrato.
      if (issue.cards.length && !cards.length && issue.kind !== 'overspent') return toast('warning', 'Escolha pelo menos um card.');
      const { confirm, apply } = infoOf(issue.kind);
      const total = cards.reduce((sum, card) => sum + card.amount, 0);
      if (!(await (total ? confirmTwice(`${apply}?`, confirm, total, 'Confirmar') : confirmAction(`${apply}?`, confirm, 'Confirmar', false)))) return;
    }
    this.busy.set(true);
    const saved = await request(this.api.decideFortcardsIssue(issue.id, {
      action, note: this.note().trim() || null, notify: this.notify(), ...(action === 'apply' && issue.cards.length ? { cards } : {}) }), action === 'apply' ? 'Corrigido.' : 'Item ignorado.');
    this.busy.set(false);
    if (!saved) return;
    this.deciding.set(null);
    await this.load();
  }

  async reopen(issue: FortcardsIssue) {
    this.busy.set(true);
    await request(this.api.decideFortcardsIssue(issue.id, { action: 'reopen' }), 'O item voltou para a lista.');
    this.busy.set(false);
    await this.load();
  }
}
