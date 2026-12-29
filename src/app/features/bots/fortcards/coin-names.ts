import { computed, inject, Injectable, signal } from '@angular/core';
import { FortcardsCoin, FortcardsCoinInfo, FortcardsService } from '../../../core/api/generated';
import { request } from '../../../shared/utils/feedback';
import { COINS } from './labels';

/** O nome e o ícone das moedas nas abas da coleção, como estão na aba Moedas. */
@Injectable({ providedIn: 'root' })
export class CoinNames {
  private readonly api = inject(FortcardsService);
  readonly list = signal<FortcardsCoinInfo[] | null>(null);
  /** Até a resposta chegar, valem os originais. */
  readonly labels = computed<Record<FortcardsCoin, string>>(() => ({ ...COINS, ...Object.fromEntries((this.list() ?? []).map(({ coin, icon, name }) => [coin, `${icon} ${name}`])) }));
  readonly options = computed(() => Object.entries(this.labels()).map(([value, label]) => ({ value: value as FortcardsCoin, label })));

  constructor() { void this.load(); }
  async load() { const data = await request(this.api.getFortcardsCoins()); if (data) this.list.set(data.coins); }
}
