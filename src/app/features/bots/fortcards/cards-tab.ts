import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus, LucideRefreshCw as RefreshCw } from '@lucide/angular';
import { debounceTime, Subject } from 'rxjs';
import { Cosmetic, CosmeticsService, FortcardsCard, FortcardsCardPage, FortcardsCardStatus, FortcardsService, FortcardsSource } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { CARD_STATUS, CARD_STATUS_OPTIONS, SOURCE_OPTIONS, SOURCES, toggled } from './labels';
import { FortcardsPagerComponent } from './pager';

const PAGE_SIZE = 40;

/** Card em edição. Sem `id`, é um card novo e a skin ainda precisa ser escolhida. */
interface CardForm {
  id: number | null; cosmeticId: number | null; name: string; art: string | null;
  source: FortcardsSource; status: FortcardsCardStatus; price: number | null; imageUrl: string | null;
}

@Component({
  selector: 'app-fortcards-cards',
  host: { class: 'block space-y-4' },
  imports: [AssetUrlPipe, DecimalPipe, FormsModule, FortcardsPagerComponent, ImageInputComponent, LucideDynamicIcon, ModalComponent],
  template: `
    <div class="flex flex-wrap items-end gap-3">
      <div class="flex-1 min-w-56"><label class="field-label" for="fc-search">Buscar</label><input id="fc-search" type="search" class="field" placeholder="Nome, número ou ID da skin" [(ngModel)]="search" (ngModelChange)="typed.next()"></div>
      <div><label class="field-label" for="fc-source">Origem</label><select id="fc-source" class="field" [(ngModel)]="source" (ngModelChange)="load(1)"><option value="">Todas</option>@for (item of sources; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
      <div><label class="field-label" for="fc-status">Situação</label><select id="fc-status" class="field" [(ngModel)]="status" (ngModelChange)="load(1)"><option value="">Todas</option>@for (item of statuses; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
      <button type="button" class="btn-ghost" [disabled]="saving()" (click)="sync()"><svg [lucideIcon]="RefreshCw" class="h-4 w-4"></svg> Trazer skins novas</button>
      <button type="button" class="btn-primary" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo card</button>
    </div>

    @if (selected().size) {
      <div class="panel p-3 flex flex-wrap items-center gap-2 text-sm" role="region" aria-label="Ações nos cards marcados">
        <span class="flex-1 text-gray-300">{{ selected().size }} {{ selected().size === 1 ? 'card marcado' : 'cards marcados' }}</span>
        @for (item of statuses; track item.value) { <button type="button" class="btn-ghost" [disabled]="saving()" (click)="setStatus(item.value)">{{ item.label }}</button> }
        <button type="button" class="btn-ghost" (click)="selected.set(empty)">Desmarcar</button>
      </div>
    }

    @if (result(); as page) {
      <p class="text-xs text-gray-500">{{ page.total | number: '1.0-0' : 'pt-BR' }} {{ page.total === 1 ? 'card' : 'cards' }}</p>
      <ul class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" [class.opacity-50]="loading()">
        @for (card of page.items; track card.id) {
          <li class="panel overflow-hidden relative">
            <label class="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-black/60 flex"><input type="checkbox" class="accent-purple-500" [checked]="selected().has(card.id)" (change)="toggle(card.id)" [attr.aria-label]="'Marcar ' + card.name"></label>
            <button type="button" class="w-full text-left hover:bg-white/5 transition-colors" (click)="edit(card)">
              <span class="block h-40 bg-[#06040e]">@if (card.imageUrl) { <img [src]="card.imageUrl | assetUrl" alt="" loading="lazy" class="h-full w-full object-contain"> } @else { <span class="h-full flex items-center justify-center text-xs text-gray-600">Sem arte</span> }</span>
              <span class="block p-3 space-y-1.5"><span class="block font-bold text-sm truncate">{{ card.name }}</span>
                <span class="block text-[11px] text-gray-500 truncate">#{{ card.id }} · {{ sourceLabels[card.source] }}</span>
                <span class="flex flex-wrap items-center gap-1.5"><span class="badge" [class]="labels[card.status].badge">{{ labels[card.status].label }}</span><span class="text-[11px] text-gray-500">{{ card.owned }} nos álbuns</span></span></span>
            </button>
          </li>
        } @empty { <li class="col-span-full panel p-8 text-center text-sm text-gray-500">Nenhum card encontrado.</li> }
      </ul>
      <app-fortcards-pager [page]="page$()" [total]="page.total" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os cards.' }}</p> }

    @if (form(); as item) {
      <app-modal [heading]="item.id ? '#' + item.id + ' ' + item.name : 'Novo card'" (closed)="form.set(null)">
        <div class="grid md:grid-cols-[220px_1fr] gap-6">
          <div class="space-y-2">
            <span class="field-label">Arte própria (opcional)</span>
            <app-image-input height="h-56" fit="object-contain" label="Usar outra arte" [url]="item.imageUrl" (urlChange)="patch({ imageUrl: $event ?? null })"></app-image-input>
            @if (!item.imageUrl && item.art) { <img [src]="item.art | assetUrl" alt="Arte do catálogo" class="h-32 w-full object-contain"><p class="text-[11px] text-gray-500 text-center">Arte do catálogo, usada agora.</p> }
          </div>
          <div class="space-y-4">
            @if (!item.id) {
              <div><label class="field-label" for="fc-skin">Skin do catálogo</label>
                <input id="fc-skin" type="search" class="field" autocomplete="off" placeholder="Digite o nome da skin" [(ngModel)]="skinSearch" (ngModelChange)="skinTyped.next($event)">
                <ul class="mt-2 max-h-56 overflow-y-auto custom-scrollbar space-y-1">@for (skin of skins(); track skin.id) {
                  <li><button type="button" class="w-full p-2 rounded-lg flex items-center gap-3 text-left text-sm hover:bg-white/5" [class.bg-white/10]="item.cosmeticId === skin.id" (click)="patch({ cosmeticId: skin.id, name: skin.name, art: skin.imageUrl ?? skin.thumbnailUrl })">
                    @if (skin.thumbnailUrl) { <img [src]="skin.thumbnailUrl | assetUrl" alt="" loading="lazy" class="h-9 w-9 object-contain"> } {{ skin.name }}</button></li>
                }</ul>
                @if (item.cosmeticId) { <p class="text-xs text-green-400 mt-1">Escolhida: {{ item.name }}</p> }</div>
            }
            <div><label class="field-label" for="fc-card-source">Origem</label><select id="fc-card-source" class="field" [ngModel]="item.source" (ngModelChange)="patch({ source: $event })">@for (option of sources; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select>
              <p class="text-[11px] text-gray-500 mt-1">O /card sorteia os da Loja de Itens e o /estrela, os do Passe de Batalha. Os das outras origens ficam no catálogo, mas nenhum comando os sorteia ainda.</p></div>
            <div class="grid sm:grid-cols-2 gap-4">
              <div><label class="field-label" for="fc-card-status">Situação</label><select id="fc-card-status" class="field" [ngModel]="item.status" (ngModelChange)="patch({ status: $event })">@for (option of statuses; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></div>
              <div><label class="field-label" for="fc-card-price">Preço em V-Bucks</label><input id="fc-card-price" type="number" min="0" max="100000" class="field" [ngModel]="item.price" (ngModelChange)="patch({ price: $event })"></div>
            </div>
            <p class="text-[11px] text-gray-500">Tirar um card dos pacotinhos não o remove de quem já tem. Nome, descrição, raridade e temporada vêm do catálogo de cosméticos.</p>
          </div>
        </div>
        <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="form.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.cosmeticId" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class FortcardsCardsComponent {
  private readonly api = inject(FortcardsService);
  private readonly cosmetics = inject(CosmeticsService);
  readonly changed = output<void>();
  readonly result = signal<FortcardsCardPage | null>(null);
  readonly page$ = signal(1);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly empty: ReadonlySet<number> = new Set();
  readonly selected = signal<ReadonlySet<number>>(this.empty);
  readonly form = signal<CardForm | null>(null);
  readonly skins = signal<Cosmetic[]>([]);
  readonly typed = new Subject<void>();
  readonly skinTyped = new Subject<string>();
  readonly sources = SOURCE_OPTIONS;
  readonly sourceLabels = SOURCES;
  readonly statuses = CARD_STATUS_OPTIONS;
  readonly labels = CARD_STATUS;
  readonly pageSize = PAGE_SIZE;
  readonly Plus = Plus;
  readonly RefreshCw = RefreshCw;
  search = '';
  source: FortcardsSource | '' = '';
  status: FortcardsCardStatus | '' = '';
  skinSearch = '';
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => void this.load(1));
    this.skinTyped.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe((text) => void this.findSkins(text));
    void this.load(1);
  }

  async load(page = this.page$()) {
    const current = ++this.lastLoad;
    this.loading.set(true);
    const result = await request(this.api.listFortcardsCards(this.search.trim() || undefined, this.source || undefined, this.status || undefined, page, PAGE_SIZE));
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.loading.set(false);
    if (!result) return;
    this.page$.set(page);
    this.selected.set(this.empty);
    this.result.set(result);
  }

  toggle(id: number) { this.selected.update((ids) => toggled(ids, id)); }
  patch(change: Partial<CardForm>) { this.form.update((item) => item && { ...item, ...change }); }

  create() {
    this.skinSearch = '';
    this.skins.set([]);
    this.form.set({ id: null, cosmeticId: null, name: '', art: null, source: 'itemshop', status: 'available', price: null, imageUrl: null });
  }

  edit(card: FortcardsCard) {
    this.form.set({
      id: card.id, cosmeticId: card.cosmeticId, name: card.name, art: card.customImageUrl ? null : card.imageUrl ?? null,
      source: card.source, status: card.status, price: card.price ?? null, imageUrl: card.customImageUrl ?? null,
    });
  }

  private async findSkins(text: string) {
    if (text.trim().length < 2) return this.skins.set([]);
    const found = await request(this.cosmetics.searchCosmetics(text.trim(), 'br', 'outfit', undefined, undefined, 1, 12));
    if (text === this.skinSearch) this.skins.set(found?.data ?? []);
  }

  async save() {
    const { id, cosmeticId, source, status, price, imageUrl } = this.form()!;
    const input = { source, status, price, imageUrl };
    this.saving.set(true);
    const saved = await request(id ? this.api.updateFortcardsCard(id, input) : this.api.createFortcardsCard({ ...input, cosmeticId: cosmeticId! }), 'Card salvo.');
    this.saving.set(false);
    if (!saved) return;
    this.form.set(null);
    await this.refresh();
  }

  async setStatus(status: FortcardsCardStatus) {
    this.saving.set(true);
    const result = await request(this.api.setFortcardsCardStatus({ cardIds: [...this.selected()], status }));
    this.saving.set(false);
    if (!result) return;
    toast('success', result.updated === 1 ? '1 card alterado.' : `${result.updated} cards alterados.`);
    await this.refresh();
  }

  async sync() {
    if (!(await confirmAction('Trazer skins novas?', 'Cria um card pendente para cada skin do catálogo que ainda não tem um. Eles só entram nos pacotinhos depois que você conferir a origem e liberar.', 'Trazer', false))) return;
    this.saving.set(true);
    const result = await request(this.api.syncFortcardsCards());
    this.saving.set(false);
    if (!result) return;
    toast('success', result.created ? `${result.created} cards pendentes criados.` : 'Todas as skins já têm card.');
    await this.refresh();
  }

  private refresh() { this.changed.emit(); return this.load(); }
}
