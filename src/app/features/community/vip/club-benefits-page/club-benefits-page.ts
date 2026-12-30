import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { ClubPlan, VipBenefits, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { BenefitKey, BENEFITS, ClubBenefitNames } from '../club-benefits';
import { BenefitNamesComponent } from './benefit-names';

/**
 * Quais benefícios cada plano inclui, num quadro só. Salvar cria uma versão nova de cada plano alterado
 * (as versões nunca mudam): quem já assina passa a ela no próximo pagamento, ou agora se a equipe pedir.
 */
@Component({
  selector: 'app-club-benefits-page',
  imports: [BenefitNamesComponent, LucideDynamicIcon, NgTemplateOutlet, PageHeaderComponent, ToggleComponent],
  templateUrl: './club-benefits-page.html',
})
export class ClubBenefitsPageComponent {
  private readonly api = inject(VIPsService);
  /** Dentro da central de planos, sem o próprio cabeçalho. */
  readonly embedded = input(false);
  private readonly names = inject(ClubBenefitNames);
  private readonly editor = viewChild(BenefitNamesComponent);
  readonly benefits = this.names.list;
  readonly plans = signal<ClubPlan[] | null>(null);
  /** Benefícios marcados na tela, por plano. */
  readonly draft = signal<Record<number, VipBenefits>>({});
  readonly applyToCurrent = signal(false);
  readonly saving = signal(false);

  /** Planos com alguma chave diferente da versão atual. */
  readonly changed = computed(() => (this.plans() ?? []).filter((plan) => BENEFITS.some(({ key }) => this.draft()[plan.id]?.[key] !== plan.benefits[key])));
  readonly affected = computed(() => this.changed().reduce((total, plan) => total + plan.subscribers, 0));

  constructor() {
    void this.load();
    void this.names.load();
  }

  async load() {
    const plans = await request(this.api.listClubPlans());
    if (!plans) return;
    this.plans.set(plans);
    this.draft.set(Object.fromEntries(plans.map((plan) => [plan.id, { ...plan.benefits }])));
  }

  has(planId: number, key: BenefitKey): boolean {
    return Boolean(this.draft()[planId]?.[key]);
  }

  isChanged(plan: ClubPlan, key: BenefitKey): boolean {
    return this.has(plan.id, key) !== plan.benefits[key];
  }

  set(planId: number, key: BenefitKey, value: boolean) {
    this.draft.update((draft) => ({ ...draft, [planId]: { ...draft[planId], [key]: value } }));
  }

  /** Liga ou desliga um benefício em todos os planos. */
  setAll(key: BenefitKey, value: boolean) {
    for (const plan of this.plans() ?? []) this.set(plan.id, key, value);
  }

  allOn(key: BenefitKey): boolean {
    return (this.plans() ?? []).every((plan) => this.has(plan.id, key));
  }

  hasUnsavedChanges(): boolean {
    return this.changed().length > 0 || Boolean(this.editor()?.isChanged());
  }

  discard() {
    this.draft.set(Object.fromEntries((this.plans() ?? []).map((plan) => [plan.id, { ...plan.benefits }])));
  }

  async save() {
    const plans = this.changed();
    if (!plans.length || this.saving()) return;
    if (this.applyToCurrent() && this.affected() && !(await confirmAction(
      `Aplicar a ${this.affected()} assinante(s)?`, 'Os benefícios novos passam a valer agora para quem já assina estes planos.', 'Aplicar', false))) return;
    this.saving.set(true);
    let saved = 0;
    // Um plano por vez: se um falhar, os anteriores já estão gravados e a tela mostra o que ainda falta.
    for (const plan of plans) {
      const result = await request(this.api.updateClubPlan(plan.id, {
        name: plan.name, monthlyPrice: plan.monthlyPrice, groupQuota: plan.groupQuota, channelQuota: plan.channelQuota, cardQuota: plan.cardQuota, streamCouponQuota: plan.streamCouponQuota, streamStarQuota: plan.streamStarQuota, cycleDays: plan.cycleDays,
        isActive: plan.isActive, applyToCurrent: this.applyToCurrent(), benefits: this.draft()[plan.id],
      }));
      if (!result) break;
      saved += 1;
      this.plans.update((current) => current?.map((item) => (item.id === result.id ? result : item)) ?? null);
    }
    this.saving.set(false);
    if (saved === plans.length) toast('success', saved === 1 ? 'Plano atualizado.' : `${saved} planos atualizados.`);
  }
}
