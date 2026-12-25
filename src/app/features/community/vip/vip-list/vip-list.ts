import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideCheck as Check, LucideClock as Clock, LucideCrown as Crown, LucideDynamicIcon, LucideGift as Gift, LucidePencil as Pencil, LucidePlus as Plus, LucideRefreshCw as RefreshCw, LucideSettings as Settings, LucideStar as Star } from '@lucide/angular';
import { CashConfig, CashReport, ClubChange, ClubPlan, MercadoPagoPixPayment, Promotion, VipList, VipMember, VipPayment, VIPsService, VipUsage } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { PersonPickerComponent } from '../../../../shared/ui/person-picker';
import { StatCardComponent } from '../../../../shared/ui/stat-card';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, promptText, request, toast } from '../../../../shared/utils/feedback';
import { AvatarPipe, parseMoney } from '../../../../shared/utils/format';
import { BenefitKey, BENEFITS, PROMOTION_STATUS } from '../club-benefits';
import { ClubPlansComponent } from '../club-plans/club-plans';
import { PayerAccountsComponent } from '../payer-accounts/payer-accounts';

@Component({
  selector: 'app-vip-list',
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, LucideDynamicIcon, AvatarPipe, ClubPlansComponent, ModalComponent, PageHeaderComponent, PayerAccountsComponent, PersonPickerComponent, StatCardComponent, ToggleComponent],
  templateUrl: './vip-list.html',
})
export class VipListComponent {
  private readonly vips = inject(VIPsService);
  private readonly accounts = viewChild(PayerAccountsComponent);
  readonly list = signal<VipList | null>(null);
  /** Quem deixou de assinar não é membro do Clubinho: fica numa lista à parte, para renovar ou ver o histórico. */
  readonly showFormer = signal(false);
  readonly shown = computed(() => (this.list()?.data ?? []).filter((member) => (member.status === 'Inativo') === this.showFormer()));
  readonly cash = signal<CashReport | null>(null);
  readonly config = signal<CashConfig | null>(null);
  readonly selected = signal<VipMember | null>(null);
  readonly payments = signal<VipPayment[]>([]);
  readonly usage = signal<VipUsage | null>(null);
  readonly plans = signal<ClubPlan[] | null>(null);
  readonly promotions = signal<Promotion[] | null>(null);
  readonly mpPayments = signal<MercadoPagoPixPayment[] | null>(null);
  readonly sellable = computed(() => (this.plans() ?? []).filter((plan) => plan.isActive));
  readonly dialog = signal<'payment' | 'config' | null>(null);
  readonly saving = signal(false);
  readonly syncing = signal(false);

  readonly benefits = BENEFITS;
  readonly promotionStatus = PROMOTION_STATUS;
  readonly mpStatusLabel: Record<string, string> = {
    received: 'Recebido',
    awaiting_choice: 'Aguardando escolha',
    confirmed: 'Confirmado',
    awaiting_admin: 'Aguardando ADM',
    unmatched: 'Não identificado',
    ambiguous: 'Cadastro ambíguo',
    ignored: 'Ignorado',
    refunded: 'Devolvido',
  };
  /** Recebimento do Mercado Pago que o registro aberto vai resolver. */
  readonly settling = signal<MercadoPagoPixPayment | null>(null);
  payment = { telegramId: null as number | null, amount: '', months: 1, paymentMethod: 'pix', planId: null as number | null, linkAccount: false };
  configForm = { baseValue: '', rafflePercent: 0, pixKey: '', pixHolder: '' };
  expiresAt = '';

  readonly Crown = Crown;
  readonly Check = Check;
  readonly Clock = Clock;
  readonly Star = Star;
  readonly Pencil = Pencil;
  readonly Plus = Plus;
  readonly RefreshCw = RefreshCw;
  readonly Settings = Settings;
  readonly Gift = Gift;

  constructor() {
    void this.load();
    void this.loadPlans();
    void request(this.vips.listPromotions()).then((promotions) => promotions && this.promotions.set(promotions));
    void this.loadMpPayments();
  }

  async loadMpPayments() {
    const payments = await request(this.vips.listMercadoPagoPayments());
    if (payments) this.mpPayments.set(payments);
  }

  canSettle(item: MercadoPagoPixPayment): boolean {
    return !['confirmed', 'ignored', 'refunded'].includes(item.status);
  }

  settle(item: MercadoPagoPixPayment) {
    this.newPayment();
    this.payment = { ...this.payment, telegramId: item.user?.telegramId ?? null, amount: item.amount.toFixed(2).replace('.', ','), linkAccount: Boolean(item.accountLabel) && !item.accountOwner };
    this.settling.set(item);
  }

  async dismiss(item: MercadoPagoPixPayment) {
    if (!(await confirmAction('Ignorar este PIX?', 'Use quando o valor não é do Clubinho. Ele sai da fila e continua no histórico.', 'Ignorar'))) return;
    if (await request(this.vips.dismissMercadoPagoPayment(item.id), 'Pagamento ignorado.')) await this.loadMpPayments();
  }

  /** O valor mínimo da configuração é o piso do preço dos planos. */
  async loadPlans() {
    const [plans, config] = await Promise.all([request(this.vips.listClubPlans()), request(this.vips.getVipCashConfig())]);
    if (plans) this.plans.set(plans);
    if (config) this.config.set(config);
  }

  async plansChanged() {
    await Promise.all([this.loadPlans(), this.load()]);
  }

  async load() {
    const [list, cash] = await Promise.all([request(this.vips.vipsGet()), request(this.vips.getVipCash())]);
    if (list) this.list.set(list);
    if (cash) this.cash.set(cash);
  }

  async open(member: VipMember) {
    this.expiresAt = member.expiresAt;
    this.payments.set([]);
    this.usage.set(null);
    this.selected.set(member);
    const [payments] = await Promise.all([request(this.vips.listVipPayments(member.id)), this.loadUsage(member)]);
    if (this.selected()?.id === member.id) this.payments.set(payments ?? []);
  }

  private async loadUsage(member: VipMember) {
    const usage = await request(this.vips.getVipUsage(member.id));
    if (usage && this.selected()?.id === member.id) this.usage.set(usage);
  }

  private async refresh(member?: VipMember) {
    if (!member) return;
    this.selected.set(member);
    await Promise.all([this.load(), this.loadPlans(), this.loadUsage(member)]);
  }

  newPayment(member?: VipMember) {
    const plan = this.plans()?.find((item) => member ? item.id === member.plan.id : item.isDefault);
    const value = plan ? plan.monthlyPrice : this.config()?.baseValue;
    this.payment = { telegramId: member?.telegramId ?? null, amount: value ? value.toFixed(2).replace('.', ',') : '', months: 1, paymentMethod: 'pix', planId: plan?.id ?? null, linkAccount: false };
    this.settling.set(null);
    this.selected.set(null);
    this.dialog.set('payment');
  }

  /** O valor acompanha o plano e os meses; quem registra ainda pode corrigir. */
  suggestAmount() {
    if (this.settling()) return;
    const price = this.plans()?.find((plan) => plan.id === this.payment.planId)?.monthlyPrice;
    this.payment.amount = price ? (price * (this.payment.months || 1)).toFixed(2).replace('.', ',') : '';
  }

  async changePlan(planId: number) {
    const member = this.selected()!;
    const plan = this.plans()!.find((item) => item.id === planId)!;
    if (!(await confirmAction(`Mudar para o plano ${plan.name}?`, 'Vale agora, sem registrar pagamento. O que já foi usado no ciclo continua contando.', 'Mudar', false))) {
      // Objeto novo: a lista volta ao plano atual.
      this.selected.set({ ...member, plan: { ...member.plan } });
      return;
    }
    await this.refresh(await request(this.vips.vipsMemberIdPut(member.id, { planId }), 'Plano alterado.') ?? { ...member, plan: { ...member.plan } });
  }

  async syncTelegram() {
    if (this.syncing()) return;
    if (!(await confirmAction('Sincronizar títulos VIP no Telegram?', 'Aplica ou remove os títulos do Clubinho em todos os grupos oficiais conforme o status atual.', 'Sincronizar'))) return;
    this.syncing.set(true);
    const result = await request(this.vips.syncVipsTelegram());
    this.syncing.set(false);
    if (!result) return;
    toast('success', `Sincronização concluída: ${result.promoted} promovidos, ${result.revoked} revogados${result.failed ? `, ${result.failed} falhas` : ''}.`);
  }

  async savePayment() {
    if (this.saving()) return;
    const amount = parseMoney(this.payment.amount);
    if (!this.payment.telegramId || amount === null) return toast('warning', 'Informe a pessoa e o valor pago.');
    this.saving.set(true);
    const saved = await request(this.vips.createVipPayment({ telegramId: this.payment.telegramId, amount, months: this.payment.months, paymentMethod: this.payment.paymentMethod, planId: this.payment.planId ?? undefined, mpPaymentRecordId: this.settling()?.id, linkAccount: this.settling() ? this.payment.linkAccount : undefined }), 'Pagamento registrado.');
    this.saving.set(false);
    if (!saved) return;
    this.dialog.set(null);
    await Promise.all([this.plansChanged(), this.loadMpPayments(), this.accounts()?.load()]);
  }

  async saveExpiration() {
    if (this.saving()) return;
    this.saving.set(true);
    const updated = await request(this.vips.vipsMemberIdPut(this.selected()!.id, { expiresAt: this.expiresAt }), 'Vencimento alterado.');
    this.saving.set(false);
    await this.refresh(updated);
  }

  async editTag() {
    const member = this.selected()!;
    // O Telegram aceita no máximo 16 caracteres no título.
    const tag = await promptText('Tag personalizada', { value: member.customTag ?? '', required: false, maxLength: 16 });
    if (tag !== null) await this.refresh(await request(this.vips.vipsMemberIdPut(member.id, { customTag: tag || null }), 'Tag salva.'));
  }

  changeText(change: ClubChange): string {
    if (change.kind === 'plan') return `Plano: ${change.item}`;
    return `${BENEFITS.find((item) => item.key === change.item)?.label ?? change.item}: ${change.isActive ? 'ligado' : 'retirado'}`;
  }

  async setBenefit(benefitKey: BenefitKey, isActive: boolean) {
    const { label } = BENEFITS.find((item) => item.key === benefitKey)!;
    const reason = isActive ? null : await promptText(`Retirar: ${label}`, { label: 'Motivo (fica no histórico, só para a equipe)', required: false, maxLength: 300, confirm: 'Retirar' });
    if (!isActive && reason === null) return;
    await this.refresh(await request(this.vips.vipsMemberIdBenefitsPatch(this.selected()!.id, { benefitKey, isActive, reason: reason || null })));
  }

  async cancel() {
    if (this.saving()) return;
    const member = this.selected()!;
    if (!(await confirmAction('Cancelar assinatura?', `${member.name} perde os benefícios agora. Os pagamentos continuam no histórico.`, 'Cancelar assinatura'))) return;
    const reason = await promptText('Motivo do cancelamento (opcional)', { required: false, maxLength: 300 });
    if (reason === null) return;
    this.saving.set(true);
    const result = await request(this.vips.cancelVip(member.id, { reason: reason.trim() || undefined }), 'Assinatura cancelada.');
    this.saving.set(false);
    if (result === undefined) return;
    this.selected.set(null);
    await this.load();
  }

  openConfig() {
    const config = this.config();
    if (!config) return;
    this.configForm = { baseValue: config.baseValue.toFixed(2).replace('.', ','), rafflePercent: config.rafflePercent, pixKey: config.pixKey ?? '', pixHolder: config.pixHolder ?? '' };
    this.dialog.set('config');
  }

  async saveConfig() {
    if (this.saving()) return;
    const baseValue = parseMoney(this.configForm.baseValue);
    if (baseValue === null) return toast('warning', 'Informe um valor mínimo válido.');
    const rafflePercent = Math.max(0, Math.min(100, Math.round(Number(this.configForm.rafflePercent) || 0)));
    this.saving.set(true);
    const saved = await request(this.vips.updateVipCashConfig({
      baseValue, rafflePercent, communityPercent: 100 - rafflePercent,
      pixKey: this.configForm.pixKey.trim() || null, pixHolder: this.configForm.pixHolder.trim() || null,
    }), 'Configuração salva.');
    this.saving.set(false);
    if (!saved) return;
    this.dialog.set(null);
    await this.plansChanged();
  }
}
