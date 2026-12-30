import { Component, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { ClubPlan, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { FortcardsPackCardsComponent } from '../../../bots/fortcards/pack-cards-tab';
import { FortcardsTradeLimitsComponent } from '../../../bots/fortcards/trade-limits-tab';
import { ClubBenefitsPageComponent } from '../club-benefits-page/club-benefits-page';
import { ClubPlansComponent } from '../club-plans/club-plans';
import { PlanAlbumsComponent } from './plan-albums';
import { PlanCardsComponent } from './plan-cards';

const TABS = [
  { id: 'planos', label: 'Planos' }, { id: 'beneficios', label: 'Benefícios' }, { id: 'pacotinhos', label: 'Cards por pacotinho' },
  { id: 'trocas', label: 'Limites de trocas' }, { id: 'skins', label: 'Skins do Clube' }, { id: 'albuns', label: 'Álbuns' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** Central de planos: tudo o que muda conforme o plano do Clubinho. As abas do FortCards são as mesmas da coleção. */
@Component({
  selector: 'app-club-plans-page',
  imports: [ClubBenefitsPageComponent, ClubPlansComponent, FortcardsPackCardsComponent, FortcardsTradeLimitsComponent, PageHeaderComponent, PlanAlbumsComponent, PlanCardsComponent],
  template: `
    <div class="p-6 max-w-[1600px] mx-auto space-y-6">
      <app-page-header section="Clubinho" page="Planos"></app-page-header>
      <nav class="flex flex-wrap gap-2 border-b border-gray-800/60 pb-3" aria-label="O que cada plano inclui">
        @for (item of tabs; track item.id) {
          <button type="button" class="px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors" [attr.aria-current]="tab() === item.id ? 'page' : null"
            [class]="tab() === item.id ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'" (click)="open(item.id)">{{ item.label }}</button>
        }
      </nav>
      @switch (tab()) {
        @case ('planos') { <app-club-plans [plans]="plans()" [minimum]="minimum()" (changed)="load()"></app-club-plans> }
        @case ('beneficios') { <app-club-benefits-page class="block" [embedded]="true"></app-club-benefits-page> }
        @case ('pacotinhos') { <app-fortcards-pack-cards></app-fortcards-pack-cards> }
        @case ('trocas') { <app-fortcards-trade-limits></app-fortcards-trade-limits> }
        @case ('skins') { <app-plan-cards [plans]="plans() ?? []"></app-plan-cards> }
        @case ('albuns') { <app-plan-albums></app-plan-albums> }
      }
    </div>`,
})
export class ClubPlansPageComponent {
  private readonly api = inject(VIPsService);
  /** Vem do endereço: `?aba=trocas`. */
  readonly aba = input<string>();
  readonly tabs = TABS;
  readonly tab = linkedSignal<Tab>(() => TABS.find((item) => item.id === this.aba())?.id ?? 'planos');
  private readonly benefits = viewChild(ClubBenefitsPageComponent);
  private readonly editor = viewChild(ClubPlansComponent);
  readonly plans = signal<ClubPlan[] | null>(null);
  /** Piso do preço, definido em Caixa. */
  readonly minimum = signal<number | null>(null);

  constructor() {
    void this.load();
  }

  async open(tab: Tab) {
    if (tab === this.tab()) return;
    if (this.hasUnsavedChanges() && !(await confirmAction('Sair sem salvar?', 'As mudanças desta aba ainda não foram salvas.', 'Sair'))) return;
    this.tab.set(tab);
    // Os benefícios criam versões novas dos planos.
    if (tab === 'planos') void this.load();
  }

  hasUnsavedChanges(): boolean { return Boolean(this.benefits()?.hasUnsavedChanges() || this.editor()?.hasUnsavedChanges()); }

  async load() {
    const [plans, config] = await Promise.all([request(this.api.listClubPlans()), request(this.api.getVipCashConfig())]);
    if (plans) this.plans.set(plans);
    if (config) this.minimum.set(config.baseValue);
  }
}
