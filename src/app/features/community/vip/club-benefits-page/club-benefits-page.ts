import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { ClubBenefitText, ClubPlan, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { BenefitKey, BENEFITS, BenefitState, benefitState, ClubBenefitNames, draftOf, EMPTY_REASONS, isPlanChanged, PlanDraft, QUOTAS } from '../club-benefits';

const AMOUNT = '{{quantidade}}';
type Row = Pick<ClubBenefitText, 'id' | 'name' | 'singular' | 'icon'>;
const STATES: Record<BenefitState, { label: string; tone: string }> = {
  shown: { label: 'No site', tone: 'text-green-400' }, empty: { label: 'Não aparece', tone: 'text-amber-300' }, off: { label: 'Desligado', tone: 'text-gray-500' }, pending: { label: 'Não salvo', tone: 'text-purple-300' },
};

/**
 * Tudo sobre os benefícios num quadro só: o texto que as pessoas leem, o liga e desliga de cada plano e as quantidades das frases.
 * Os textos valem na hora. Ligar, desligar ou mudar uma quantidade cria uma versão nova de cada plano alterado (as versões nunca mudam):
 * quem já assina passa a ela no próximo pagamento, ou agora se a equipe pedir.
 */
@Component({
  selector: 'app-club-benefits-page',
  imports: [FormsModule, LucideDynamicIcon, NgTemplateOutlet, PageHeaderComponent, ToggleComponent],
  templateUrl: './club-benefits-page.html',
})
export class ClubBenefitsPageComponent {
  private readonly api = inject(VIPsService);
  /** Dentro da central de planos, sem o próprio cabeçalho. */
  readonly embedded = input(false);
  private readonly names = inject(ClubBenefitNames);
  readonly plans = signal<ClubPlan[] | null>(null);
  /** O que está na tela, por plano. */
  readonly draft = signal<Record<number, PlanDraft>>({});
  private readonly savedRows = computed<Row[] | null>(() => this.names.texts()?.map(({ id, name, singular, icon }) => ({ id, name, singular, icon })) ?? null);
  readonly rows = linkedSignal(() => this.savedRows());
  /** Cada benefício com o próprio nome e, quando tem quantidade, as frases dela. */
  readonly groups = computed(() => {
    const rows = this.rows();
    return rows && BENEFITS.flatMap((benefit) => {
      const row = rows.find(({ id }) => id === benefit.key);
      return row ? [{ ...benefit, row, lines: rows.filter(({ id }) => id.startsWith(`${benefit.key}.`)) }] : [];
    });
  });
  readonly applyToCurrent = signal(false);
  readonly saving = signal(false);
  readonly quotas = QUOTAS;
  readonly states = STATES;
  readonly note = `Nas frases com número, mantenha ${AMOUNT}: é onde entra a quantidade do plano. O prazo (“a cada 30 dias”) é escrito sozinho. Um texto em branco volta ao original.`;

  readonly namesChanged = computed(() => JSON.stringify(this.rows()) !== JSON.stringify(this.savedRows()));
  /** Planos com algo diferente da versão atual. */
  readonly changed = computed(() => (this.plans() ?? []).filter((plan) => isPlanChanged(plan, this.draft()[plan.id])));
  readonly affected = computed(() => this.changed().reduce((total, plan) => total + plan.subscribers, 0));

  constructor() {
    void this.load();
    void this.names.load();
  }

  async load() {
    const plans = await request(this.api.listClubPlans());
    if (!plans) return;
    this.plans.set(plans);
    this.resetDraft();
  }

  private resetDraft() { this.draft.set(Object.fromEntries((this.plans() ?? []).map((plan) => [plan.id, draftOf(plan)]))); }

  original(id: string) { return this.names.texts()!.find((item) => item.id === id)!.original; }
  edit(id: string, changes: Partial<Row>) { this.rows.update((rows) => rows && rows.map((row) => row.id === id ? { ...row, ...changes } : row)); }

  has(planId: number, key: BenefitKey): boolean { return Boolean(this.draft()[planId]?.benefits[key]); }
  set(planId: number, key: BenefitKey, value: boolean) {
    this.draft.update((draft) => ({ ...draft, [planId]: { ...draft[planId], benefits: { ...draft[planId].benefits, [key]: value } } }));
  }
  amount(planId: number, id: string): number { return this.draft()[planId]?.[QUOTAS[id].field] ?? 0; }
  setAmount(planId: number, id: string, value: number) { this.draft.update((draft) => ({ ...draft, [planId]: { ...draft[planId], [QUOTAS[id].field]: value } })); }

  /** Liga ou desliga um benefício em todos os planos. */
  setAll(key: BenefitKey, value: boolean) { for (const plan of this.plans() ?? []) this.set(plan.id, key, value); }
  allOn(key: BenefitKey): boolean { return (this.plans() ?? []).every((plan) => this.has(plan.id, key)); }

  state(plan: ClubPlan, key: BenefitKey): BenefitState { return benefitState(plan, this.draft()[plan.id], key, this.names.texts() ?? []); }
  /** Ligado em algum plano sem aparecer nos sites: diz em quais e o que falta. */
  missing(key: BenefitKey): string {
    const plans = (this.plans() ?? []).filter((plan) => this.state(plan, key) === 'empty').map(({ name }) => name);
    return plans.length && EMPTY_REASONS[key] ? `Não aparece em ${new Intl.ListFormat('pt-BR').format(plans)}: ${EMPTY_REASONS[key]}` : '';
  }

  hasUnsavedChanges(): boolean { return this.changed().length > 0 || this.namesChanged(); }

  discard() {
    this.rows.set(this.savedRows());
    this.resetDraft();
  }

  async save() {
    const [plans, rows] = [this.changed(), this.rows()];
    if (!rows || !this.hasUnsavedChanges() || this.saving()) return;
    const wrong = rows.find((row) => row.singular !== null && [row.name, row.singular].some((text) => text.trim() && !text.includes(AMOUNT)));
    if (wrong) return toast('warning', `Em “${wrong.name}”, mantenha ${AMOUNT}.`);
    for (const { field, max } of Object.values(QUOTAS)) {
      const plan = plans.find(({ id }) => { const value = this.draft()[id][field]; return !Number.isInteger(value) || (value ?? 0) < 0 || (value ?? 0) > max; });
      if (plan) return toast('warning', `No plano ${plan.name}, use quantidades inteiras de 0 a ${max.toLocaleString('pt-BR')}.`);
    }
    if (this.applyToCurrent() && this.affected() && !(await confirmAction(
      `Aplicar a ${this.affected()} assinante(s)?`, 'Os benefícios e as quantidades novas passam a valer agora para quem já assina estes planos.', 'Aplicar', false))) return;
    this.saving.set(true);
    const saved = await this.send(plans, rows);
    this.saving.set(false);
    if (saved) toast('success', 'Benefícios salvos. Os sites e o bot já usam os novos.');
  }

  private async send(plans: ClubPlan[], rows: Row[]): Promise<boolean> {
    if (this.namesChanged()) {
      const texts = await request(this.api.updateClubBenefits(rows));
      if (!texts) return false;
      this.names.texts.set(texts);
    }
    // Um plano por vez: se um falhar, os anteriores já estão gravados e a tela mostra o que ainda falta.
    for (const plan of plans) {
      const result = await request(this.api.updateClubPlan(plan.id, {
        name: plan.name, monthlyPrice: plan.monthlyPrice, cycleDays: plan.cycleDays, isActive: plan.isActive, applyToCurrent: this.applyToCurrent(), ...this.draft()[plan.id] }));
      if (!result) return false;
      this.plans.update((current) => current?.map((item) => (item.id === result.id ? result : item)) ?? null);
    }
    // O que passou a aparecer nos sites depende dos planos que acabaram de mudar.
    if (plans.length) await this.names.load();
    return true;
  }
}
