import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { FortcardsCoin, FortcardsPlayerDetail, FortcardsPlayerPage, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { AssetUrlPipe, AvatarPipe, RelativeTimePipe } from '../../../shared/utils/format';
import { FortcardsDeliverComponent } from './deliver-modal';
import { COIN_OPTIONS, COINS, ORIGINS } from './labels';
import { FortcardsPagerComponent } from './pager';

const PAGE_SIZE = 40;

@Component({
  selector: 'app-fortcards-players',
  host: { class: 'block space-y-4' },
  imports: [AssetUrlPipe, AvatarPipe, DatePipe, FormsModule, FortcardsDeliverComponent, FortcardsPagerComponent, ModalComponent, RelativeTimePipe],
  template: `
    <div class="flex flex-wrap items-end gap-3"><div class="flex-1 min-w-56 max-w-md"><label class="field-label" for="fc-p-search">Buscar</label><input id="fc-p-search" type="search" class="field" placeholder="Nome, @usuário ou ID do Telegram" [(ngModel)]="search" (ngModelChange)="typed.next()"></div>
      <button type="button" class="btn-primary ml-auto" (click)="delivering.set({ to: null })">🎁 Entregar card</button></div>
    @if (result(); as page) {
      <ul class="panel divide-y divide-gray-800/40" [class.opacity-50]="loading()">
        @for (player of page.items; track player.user.id) {
          <li><button type="button" class="w-full p-4 flex flex-wrap items-center gap-4 text-left hover:bg-white/5 transition-colors" (click)="open(player.user.id)">
            <img [src]="player.user | avatar" alt="" class="h-10 w-10 rounded-full">
            <span class="flex-1 min-w-40"><span class="block font-bold text-sm truncate">{{ player.user.name }}</span><span class="block text-xs text-gray-500 truncate">{{ player.user.username ?? '' }} {{ player.albumAt ? '' : '· sem álbum' }}</span></span>
            <span class="text-xs text-gray-400">{{ player.cards }} diferentes · {{ player.totalCards }} no total</span>
            <span class="text-xs text-gray-300">🎟 {{ player.coupons }} · ⭐️ {{ player.stars }} · 💰 {{ player.vbucks }}</span>
          </button></li>
        } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ search.trim() ? 'Ninguém encontrado.' : 'Ninguém começou a jogar ainda.' }}</li> }
      </ul>
      <app-fortcards-pager [page]="page$()" [total]="page.total" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os jogadores.' }}</p> }

    @if (detail(); as player) {
      <app-modal [heading]="player.user.name" [subtitle]="'🎟 ' + player.coupons + ' · ⭐️ ' + player.stars + ' · 💰 ' + player.vbucks" width="max-w-4xl" (closed)="detail.set(null)">
        <div class="space-y-6">
          <form class="grid sm:grid-cols-[1fr_120px_2fr_auto] gap-3 items-end" (ngSubmit)="give(player)">
            <div><label class="field-label" for="fc-b-coin">Dar ou retirar</label><select id="fc-b-coin" name="coin" class="field" [(ngModel)]="bonus.coin">@for (option of coinOptions; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></div>
            <div><label class="field-label" for="fc-b-amount">Quantidade</label><input id="fc-b-amount" name="amount" type="number" class="field" [(ngModel)]="bonus.amount"></div>
            <div><label class="field-label" for="fc-b-note">Motivo, que a pessoa vê (opcional)</label><input id="fc-b-note" name="note" maxlength="200" class="field" [(ngModel)]="bonus.note"></div>
            <button type="submit" class="btn-primary" [disabled]="saving() || !bonus.amount">Aplicar</button>
          </form>
          <p class="text-[11px] text-gray-500 !mt-2">Use um número negativo para retirar. O lançamento fica no extrato com o seu nome. Quem recebe um bônus é avisado, com o motivo; uma retirada não gera aviso.</p>
          <button type="button" class="btn-ghost" (click)="delivering.set({ to: player.user })">🎁 Entregar um card a {{ player.user.name }}</button>
          <section><h4 class="panel-title mb-3">Álbum ({{ player.cards }})</h4>
            <ul class="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-72 overflow-y-auto custom-scrollbar">
              @for (card of player.album; track card.id) {
                <li class="rounded-lg bg-[#06040e] p-2 text-center relative">@if (card.imageUrl) { <img [src]="card.imageUrl | assetUrl" alt="" loading="lazy" class="h-16 w-full object-contain"> }<span class="block text-[10px] truncate">#{{ card.id }} {{ card.name }}</span>@if (card.amount > 1) { <span class="absolute top-1 right-1 badge bg-purple-600 text-white">x{{ card.amount }}</span> }</li>
              } @empty { <li class="col-span-full text-sm text-gray-500">Nenhum card ainda.</li> }
            </ul></section>
          @if (player.deliveries.length) {
            <section><h4 class="panel-title mb-3">Cards entregues pela equipe</h4>
              <ul class="divide-y divide-gray-800/40 text-sm">
                @for (item of player.deliveries; track item.id) {
                  <li class="py-2 flex items-center gap-3"><b class="shrink-0">#{{ item.cardId }} {{ item.cardName }}{{ item.amount > 1 ? ' x' + item.amount : '' }}</b>
                    <span class="flex-1 min-w-0 truncate text-gray-400">{{ item.note ?? '' }}{{ item.author ? ' · por ' + item.author : '' }}</span>
                    <time class="text-xs text-gray-500" [attr.title]="item.createdAt | date: 'dd/MM/yyyy HH:mm'">{{ item.createdAt | relativeTime }}</time></li>
                }
              </ul></section>
          }
          <section><h4 class="panel-title mb-3">Extrato (últimos 50)</h4>
            <ul class="divide-y divide-gray-800/40 text-sm">
              @for (entry of player.statement; track entry.id) {
                <li class="py-2 flex items-center gap-3"><span class="w-36 font-bold" [class]="entry.amount > 0 ? 'text-green-400' : 'text-red-400'">{{ entry.amount > 0 ? '+' : '' }}{{ entry.amount }} {{ coins[entry.coin] }}</span>
                  <span class="flex-1 min-w-0 truncate text-gray-300">{{ origins[entry.origin] }}{{ entry.note ? ': ' + entry.note : '' }}{{ entry.author ? ' · por ' + entry.author : '' }}</span>
                  <time class="text-xs text-gray-500" [attr.title]="entry.createdAt | date: 'dd/MM/yyyy HH:mm'">{{ entry.createdAt | relativeTime }}</time></li>
              } @empty { <li class="text-gray-500">Nada por aqui.</li> }
            </ul></section>
        </div>
      </app-modal>
    }
    @if (delivering(); as item) { <app-fortcards-deliver [to]="item.to" (closed)="delivering.set(null)" (delivered)="onDelivered()"></app-fortcards-deliver> }`,
})
export class FortcardsPlayersComponent {
  private readonly api = inject(FortcardsService);
  readonly result = signal<FortcardsPlayerPage | null>(null);
  readonly detail = signal<FortcardsPlayerDetail | null>(null);
  readonly delivering = signal<{ to: { id: string; name: string } | null } | null>(null);
  readonly page$ = signal(1);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly typed = new Subject<void>();
  readonly coins = COINS;
  readonly coinOptions = COIN_OPTIONS;
  readonly origins = ORIGINS;
  readonly pageSize = PAGE_SIZE;
  search = '';
  bonus = this.emptyBonus();
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => void this.load(1));
    void this.load(1);
  }

  private emptyBonus(): { coin: FortcardsCoin; amount: number | null; note: string } { return { coin: 'coupon', amount: null, note: '' }; }

  async load(page = this.page$()) {
    const current = ++this.lastLoad;
    this.loading.set(true);
    const result = await request(this.api.listFortcardsPlayers(this.search.trim() || undefined, page, PAGE_SIZE));
    if (current !== this.lastLoad) return;
    this.loading.set(false);
    if (!result) return;
    this.page$.set(page);
    this.result.set(result);
  }

  async open(userId: string) {
    this.bonus = this.emptyBonus();
    this.detail.set(await request(this.api.getFortcardsPlayer(userId)) ?? null);
  }

  /** Atualiza a ficha aberta, se houver, sem apagar o que está sendo digitado nela. */
  async onDelivered() {
    this.delivering.set(null);
    void this.load();
    const current = this.detail();
    if (!current) return;
    const updated = await request(this.api.getFortcardsPlayer(current.user.id));
    if (updated && this.detail()?.user.id === updated.user.id) this.detail.set(updated);
  }

  async give(player: FortcardsPlayerDetail) {
    const { coin, amount, note } = this.bonus;
    if (!amount || this.saving()) return;
    const action = amount > 0 ? 'Dar' : 'Retirar';
    if (!(await confirmAction(`${action} ${Math.abs(amount)} ${COINS[coin]}?`, `O saldo de ${player.user.name} muda na hora.`, action, amount < 0))) return;
    this.saving.set(true);
    const updated = await request(this.api.giveFortcardsBonus(player.user.id, { coin, amount, note: note.trim() || null }), 'Saldo atualizado.');
    this.saving.set(false);
    if (!updated) return;
    this.bonus = this.emptyBonus();
    this.detail.set(updated);
    void this.load();
  }
}
