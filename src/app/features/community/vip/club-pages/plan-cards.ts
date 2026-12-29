import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClubPlan, FortcardsAudience, FortcardsCard, FortcardsService } from '../../../../core/api/generated';
import { confirmTwice, request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { FortcardsPagerComponent } from '../../../bots/fortcards/pager';

const PAGE_SIZE = 24;

/** Quais skins do Clube cada plano recebe no FortCards. Sem nenhuma escolha, a skin é de todos os planos. */
@Component({
  selector: 'app-plan-cards',
  imports: [AssetUrlPipe, DecimalPipe, FormsModule, FortcardsPagerComponent],
  host: { class: 'block' },
  template: `
    <div class="space-y-4">
      <section class="panel p-4 space-y-3">
        <h2 class="panel-title">Skins do Clube por plano</h2>
        <p class="text-xs text-gray-500 max-w-3xl">Marque os planos que podem receber cada skin em /clube e no site. Sem nenhum plano marcado, ela vale para o Clubinho inteiro. Quantas skins por mês cada plano recebe fica no próprio plano, na aba Planos. Quem já tem uma skin continua com ela.</p>
        <form class="flex flex-wrap items-end gap-3" (ngSubmit)="load(1)">
          <div class="flex-1 min-w-56"><label class="field-label" for="pc-search">Buscar</label><input id="pc-search" name="search" class="field" placeholder="Nome da skin" [(ngModel)]="search"></div>
          <button type="submit" class="btn-ghost">Buscar</button>
        </form>
      </section>
      @if (chosen().size) {
        <div class="panel p-3 flex flex-wrap items-center gap-3 text-sm text-gray-300"><b>{{ chosen().size }} {{ chosen().size === 1 ? 'skin marcada' : 'skins marcadas' }}</b>
          <select aria-label="Plano das skins marcadas" class="field !w-56" [ngModel]="target()" (ngModelChange)="target.set(+$event)"><option [value]="0">Clubinho inteiro</option>@for (item of planAudiences(); track item.audience.id) { <option [value]="item.audience.id">Só {{ item.plan.name }}</option> }</select>
          <button type="button" class="btn-primary" [disabled]="busy()" (click)="applyToChosen()">Aplicar</button><button type="button" class="btn-ghost" (click)="chosen.set(none)">Desmarcar</button></div>
      }
      <div class="panel overflow-x-auto">
        <table class="w-full text-sm">
          <thead><tr class="text-left text-xs text-gray-400 border-b border-gray-800/60"><th class="p-3 w-10"><input type="checkbox" class="accent-purple-500" aria-label="Marcar todas desta página" [checked]="allChosen()" (change)="toggleAll()"></th><th class="p-3 font-semibold">Skin</th>
            @for (item of planAudiences(); track item.audience.id) { <th class="p-3 font-semibold text-center">{{ item.plan.name }}</th> }<th class="p-3 font-semibold">Vale para</th></tr></thead>
          <tbody>
            @for (card of cards(); track card.id) {
              <tr class="border-b border-gray-800/40 last:border-0">
                <td class="p-3"><input type="checkbox" class="accent-purple-500" [attr.aria-label]="'Marcar ' + card.name" [checked]="chosen().has(card.id)" (change)="toggle(card.id)"></td>
                <td class="p-3"><span class="flex items-center gap-3"><img [src]="card.imageUrl | assetUrl" alt="" class="h-11 w-11 rounded-lg object-contain bg-[#06040e]"><span><b class="block text-gray-100">{{ card.name }}</b><span class="text-[11px] text-gray-500">#{{ card.id }}</span></span></span></td>
                @for (item of planAudiences(); track item.audience.id) { <td class="p-3 text-center"><input type="checkbox" class="accent-purple-500 h-4 w-4" [attr.aria-label]="card.name + ', ' + item.plan.name" [disabled]="busy()" [checked]="card.audienceIds.includes(item.audience.id)" (change)="togglePlan(card, item.audience.id)"></td> }
                <td class="p-3 text-xs text-gray-400">{{ scope(card) }}</td>
              </tr>
            } @empty { <tr><td class="p-8 text-center text-gray-500" [attr.colspan]="planAudiences().length + 3">{{ loading() ? 'Carregando...' : 'Nenhuma skin do Clube encontrada.' }}</td></tr> }
          </tbody>
        </table>
      </div>
      <p class="text-xs text-gray-500">{{ total() | number: '1.0-0' : 'pt-BR' }} skins do Clube no FortCards.</p>
      <app-fortcards-pager [page]="page()" [total]="total()" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
    </div>`,
})
export class PlanCardsComponent {
  private readonly api = inject(FortcardsService);
  readonly plans = input.required<ClubPlan[]>();
  readonly audiences = signal<FortcardsAudience[]>([]);
  readonly cards = signal<FortcardsCard[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly none: ReadonlySet<number> = new Set();
  readonly chosen = signal<ReadonlySet<number>>(this.none);
  readonly target = signal(0);
  readonly pageSize = PAGE_SIZE;
  search = '';
  /** O público de cada plano tem o nome "Clubinho: plano X", montado pela API. */
  readonly planAudiences = computed(() => this.plans().flatMap((plan) => {
    const audience = this.audiences().find((item) => item.code === 'plan' && item.name === `Clubinho: plano ${plan.name}`);
    return audience ? [{ plan, audience }] : [];
  }));
  readonly allChosen = computed(() => this.cards().length > 0 && this.cards().every((card) => this.chosen().has(card.id)));

  constructor() {
    void request(this.api.listFortcardsAudiences()).then((audiences) => this.audiences.set(audiences ?? []));
    void this.load(1);
  }

  async load(page: number) {
    this.loading.set(true);
    const result = await request(this.api.listFortcardsCards(this.search.trim() || undefined, 'crew', undefined, undefined, undefined, undefined, undefined, undefined, page, PAGE_SIZE));
    this.loading.set(false);
    if (!result) return;
    this.cards.set(result.items);
    this.total.set(result.total);
    this.page.set(page);
  }

  scope(card: FortcardsCard): string {
    const names = this.audiences().filter((audience) => card.audienceIds.includes(audience.id)).map((audience) => audience.name.replace('Clubinho: plano ', 'Plano '));
    return names.length ? names.join(', ') : 'Clubinho inteiro';
  }

  toggle(id: number) { this.chosen.update((ids) => { const next = new Set(ids); if (!next.delete(id)) next.add(id); return next; }); }
  toggleAll() {
    const isMarking = !this.allChosen();
    this.chosen.update((ids) => { const next = new Set(ids); for (const { id } of this.cards()) if (isMarking) next.add(id); else next.delete(id); return next; });
  }

  async togglePlan(card: FortcardsCard, audienceId: number) {
    const audienceIds = card.audienceIds.includes(audienceId) ? card.audienceIds.filter((id) => id !== audienceId) : [...card.audienceIds, audienceId];
    await this.set([card.id], audienceIds);
  }

  async applyToChosen() {
    const ids = [...this.chosen()];
    if (!(await confirmTwice('Mudar os planos destas skins?', 'O que estava marcado em cada uma é trocado pela escolha.', ids.length, 'Aplicar em'))) return;
    if (await this.set(ids, this.target() ? [this.target()] : [])) this.chosen.set(this.none);
  }

  private async set(cardIds: number[], audienceIds: number[]): Promise<boolean> {
    this.busy.set(true);
    const done = await request(this.api.setFortcardsCardsAudience({ cardIds, audienceIds }), 'Skins atualizadas.');
    await this.load(this.page());
    this.busy.set(false);
    return Boolean(done);
  }
}
