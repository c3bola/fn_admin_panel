import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsPackCardGroup, FortcardsPackCards, FortcardsPackRange, FortcardsService } from '../../../core/api/generated';
import { request, toast } from '../../../shared/utils/feedback';
import { CoinNames } from './coin-names';
import { MAX_PACK_CARDS, packRangeError } from './labels';

type Coin = 'coupon' | 'star';
const COINS: { value: Coin; hint: string }[] = [
  { value: 'coupon', hint: '/card e o site' }, { value: 'star', hint: '/estrela e o site' }];

/** Quantos cards vêm em cada pacotinho, para quem não assina e para cada plano do Clubinho: sempre os mesmos ou sorteados num intervalo. */
@Component({
  selector: 'app-fortcards-pack-cards',
  host: { class: 'block' },
  imports: [FormsModule],
  template: `
    @if (groups().length) {
      <form class="space-y-6" (ngSubmit)="save()">
        <div class="panel overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-left text-xs text-gray-400 border-b border-gray-800/60"><th class="p-4 font-semibold">Quem</th>
              @for (coin of coins; track coin.value) { <th class="p-4 font-semibold">{{ names.labels()[coin.value] }}<span class="block font-normal text-gray-500">{{ coin.hint }}</span></th> }</tr></thead>
            <tbody>
              @for (group of groups(); track group.planId) {
                <tr class="border-b border-gray-800/40 last:border-0"><th scope="row" class="p-4 font-semibold text-gray-100 text-left">{{ group.planId === null ? group.name : 'Clubinho: ' + group.name }}</th>
                  @for (coin of coins; track coin.value) {
                    <td class="p-4"><div class="flex flex-wrap items-center gap-2">
                      <select class="field w-32!" [name]="coin.value + '-mode-' + group.planId" [attr.aria-label]="'Quantidade, ' + names.labels()[coin.value] + ', ' + group.name" [ngModel]="isRandom(group, coin.value) ? 'random' : 'fixed'" (ngModelChange)="setMode(group, coin.value, $event)"><option value="fixed">Fixa</option><option value="random">Aleatória</option></select>
                      @if (isRandom(group, coin.value)) {
                        <span class="text-gray-400">de</span><input type="number" min="1" [max]="max" step="1" class="field w-20!" [name]="coin.value + '-min-' + group.planId" [attr.aria-label]="'Mínimo, ' + names.labels()[coin.value] + ', ' + group.name" [ngModel]="group[coin.value].min" (ngModelChange)="set(group.planId, coin.value, { min: $event })">
                        <span class="text-gray-400">a</span>
                      }
                      <input type="number" min="1" [max]="max" step="1" class="field w-20!" [name]="coin.value + '-max-' + group.planId" [attr.aria-label]="(isRandom(group, coin.value) ? 'Máximo, ' : 'Cards, ') + names.labels()[coin.value] + ', ' + group.name"
                        [ngModel]="group[coin.value].max" (ngModelChange)="set(group.planId, coin.value, isRandom(group, coin.value) ? { max: $event } : { min: $event, max: $event })">
                    </div></td>
                  }</tr>
              }
            </tbody>
          </table>
        </div>
        <div class="flex flex-wrap items-start justify-between gap-4">
          <ul class="text-xs text-gray-400 space-y-1 max-w-3xl list-disc pl-4">
            <li>O pacotinho continua custando uma moeda só, com qualquer quantidade de cards.</li>
            <li>Na quantidade aleatória, cada valor do intervalo tem a mesma chance, e o sorteio é feito a cada pacotinho.</li>
            <li>Com mais de um card, o site mostra todos juntos e um texto de bônus, que muda quando sai o máximo do intervalo. Os textos e o jeito de mostrar ficam em FortCards &gt; Efeitos.</li>
            <li>Quem assina mais de um plano fica com o que dá mais cards. Sem o Clubinho em dia, vale a linha de quem não assina.</li>
            <li>Os números de um plano só valem com o benefício “Mais cards por pacotinho no FortCards” ligado nele. Sem o benefício, valem os de quem não assina.</li>
            <li>Não vale para a loja, as entregas da equipe nem a skin do Clube (/clube), que tem a cota no próprio plano.</li>
          </ul>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar quantidades' }}</button>
        </div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar as quantidades.' }}</p> }`,
})
export class FortcardsPackCardsComponent {
  private readonly api = inject(FortcardsService);
  readonly groups = signal<FortcardsPackCardGroup[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  /** Linhas em que a pessoa escolheu "Aleatória", mesmo que os dois números ainda sejam iguais. */
  private readonly random = signal<ReadonlySet<string>>(new Set());
  readonly coins = COINS;
  readonly names = inject(CoinNames);
  readonly max = MAX_PACK_CARDS;

  constructor() {
    void request(this.api.getFortcardsPackCards()).then((cards) => { this.loading.set(false); this.show(cards); });
  }

  private show(cards?: FortcardsPackCards) {
    if (!cards) return;
    this.groups.set(cards.groups);
    this.random.set(new Set(cards.groups.flatMap((group) => COINS.filter(({ value }) => group[value].min !== group[value].max).map(({ value }) => this.key(group.planId, value)))));
  }

  private key(planId: number | null, coin: Coin) { return `${planId}:${coin}`; }
  isRandom(group: FortcardsPackCardGroup, coin: Coin) { return this.random().has(this.key(group.planId, coin)); }

  setMode(group: FortcardsPackCardGroup, coin: Coin, mode: 'fixed' | 'random') {
    const next = new Set(this.random());
    const { min, max } = group[coin];
    if (mode === 'random') {
      next.add(this.key(group.planId, coin));
      this.set(group.planId, coin, { min: 1, max: Math.max(max, 2) });
    } else {
      next.delete(this.key(group.planId, coin));
      this.set(group.planId, coin, { min: max || min, max: max || min });
    }
    this.random.set(next);
  }

  set(planId: number | null, coin: Coin, change: Partial<FortcardsPackRange>) {
    this.groups.update((all) => all.map((group) => group.planId === planId ? { ...group, [coin]: { ...group[coin], ...change } } : group));
  }

  async save() {
    const groups = this.groups().map(({ planId, coupon, star }) => ({ planId, coupon, star }));
    const error = groups.flatMap(({ coupon, star }) => [packRangeError(coupon), packRangeError(star)]).find(Boolean);
    if (error) return toast('warning', error);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsPackCards({ groups }), 'Quantidades salvas. Já valem no próximo pacotinho.');
    this.saving.set(false);
    this.show(saved);
  }
}
