import { Component, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { FortcardsCard, FortcardsCardPage, FortcardsSeason, FortcardsService } from '../../core/api/generated';
import { SlotCard } from '../../shared/components/fabric-editor/fabric-editor';
import { ModalComponent } from '../../shared/ui/modal';
import { request } from '../../shared/utils/feedback';
import { AssetUrlPipe, assetUrl } from '../../shared/utils/format';
import { periodOptions } from '../bots/fortcards/labels';
import { FortcardsPagerComponent } from '../bots/fortcards/pager';

const PAGE_SIZE = 40;
/** `id` é o número do card na coleção; `code`, o da skin no catálogo. */
export type PickedCard = SlotCard & { id: number; isAvailable: boolean };

/** Escolhe os cards que vão para os espaços de uma página: vários ao criar, um só ao trocar. */
@Component({
  selector: 'app-story-card-picker',
  imports: [AssetUrlPipe, FormsModule, FortcardsPagerComponent, ModalComponent],
  template: `
    <app-modal [heading]="heading() || (single() ? 'Trocar o card do espaço' : 'Novos espaços de cards')" [subtitle]="single() ? '' : 'Um espaço para cada card escolhido'" width="max-w-5xl" (closed)="closed.emit()">
      <div class="space-y-4">
        <div class="grid sm:grid-cols-3 gap-3">
          <div><label class="field-label" for="cp-search">Buscar</label><input id="cp-search" type="search" class="field" placeholder="Nome, número ou ID da skin" [(ngModel)]="search" (ngModelChange)="typed.next()"></div>
          <div><label class="field-label" for="cp-period">Capítulo e temporada</label><select id="cp-period" class="field" [(ngModel)]="period" (ngModelChange)="load(1)"><option value="">Todos</option>
            @for (chapter of periods(); track chapter.label) { <optgroup [label]="chapter.label">@for (item of chapter.options; track item.value) { <option [value]="item.value">{{ item.label }} ({{ item.cards }})</option> }</optgroup> }</select></div>
        </div>
        @if (result(); as page) {
          <ul class="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-2" [class.opacity-50]="loading()">
            @for (card of page.items; track card.id) {
              <li><button type="button" class="w-full rounded-xl border overflow-hidden text-left transition-colors" [attr.aria-pressed]="isChosen(card)" [class]="isChosen(card) ? 'border-purple-500 bg-purple-600/20' : 'border-gray-800 hover:bg-white/5'" (click)="choose(card)">
                <span class="block h-24 bg-[#06040e]">@if (card.imageUrl) { <img [src]="card.imageUrl | assetUrl" alt="" loading="lazy" class="h-full w-full object-contain"> }</span>
                <span class="block p-2 text-[11px]"><b class="block truncate text-gray-200">{{ card.name }}</b><span class="block text-gray-500">#{{ card.id }}</span>@if (used().has(card.gameId.toLowerCase())) { <span class="block text-amber-400">Já está no álbum</span> }</span>
              </button></li>
            } @empty { <li class="col-span-full py-10 text-center text-sm text-gray-500">Nenhum card encontrado.</li> }
          </ul>
          <app-fortcards-pager [page]="current()" [total]="page.total" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
        }
      </div>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button>
        @if (!single()) { <button type="button" class="btn-primary" [disabled]="!chosen().length" (click)="picked.emit(chosen())">Adicionar {{ chosen().length || '' }}</button> }</div>
    </app-modal>`,
})
export class StoryCardPickerComponent {
  private readonly api = inject(FortcardsService);
  readonly single = input(false);
  readonly heading = input('');
  /** Códigos já colocados no álbum, em minúsculas. */
  readonly used = input<ReadonlySet<string>>(new Set());
  readonly picked = output<PickedCard[]>();
  readonly closed = output<void>();
  readonly result = signal<FortcardsCardPage | null>(null);
  readonly loading = signal(false);
  readonly current = signal(1);
  readonly chosen = signal<PickedCard[]>([]);
  private readonly seasons = signal<FortcardsSeason[]>([]);
  readonly periods = computed(() => periodOptions(this.seasons()));
  readonly pageSize = PAGE_SIZE;
  readonly typed = new Subject<void>();
  search = '';
  period = '';

  constructor() {
    this.typed.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => void this.load(1));
    void request(this.api.listFortcardsSeasons()).then((seasons) => this.seasons.set(seasons ?? []));
    void this.load(1);
  }

  async load(page: number) {
    this.loading.set(true);
    const period = this.periods().flatMap((chapter) => chapter.options).find((option) => option.value === this.period);
    const result = await request(this.api.listFortcardsCards(this.search || undefined, undefined, undefined, undefined, period?.chapter, period?.season, undefined, undefined, page, PAGE_SIZE));
    this.loading.set(false);
    if (!result) return;
    this.result.set(result);
    this.current.set(page);
  }

  isChosen(card: FortcardsCard) { return this.chosen().some((item) => item.code === card.gameId); }

  choose(card: FortcardsCard) {
    const item = { id: card.id, isAvailable: card.status === 'available', code: card.gameId, name: card.name, imageUrl: assetUrl(card.imageUrl) || null };
    if (this.single()) return this.picked.emit([item]);
    this.chosen.update((list) => this.isChosen(card) ? list.filter((other) => other.code !== item.code) : [...list, item]);
  }
}
