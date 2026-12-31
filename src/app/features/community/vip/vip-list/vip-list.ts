import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideCheck as Check, LucideClock as Clock, LucideCrown as Crown, LucideDynamicIcon, LucidePencil as Pencil, LucidePlus as Plus, LucideRefreshCw as RefreshCw, LucideStar as Star } from '@lucide/angular';
import { ClubChange, ClubPlan, VipList, VipMember, VipPayment, VIPsService, VipUsage } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { StatCardComponent } from '../../../../shared/ui/stat-card';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, promptText, request, toast } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';
import { BenefitKey, ClubBenefitNames, PROMOTION_STATUS } from '../club-benefits';
import { PaymentDialogComponent } from '../payment-dialog/payment-dialog';

@Component({
  selector: 'app-vip-list',
  imports: [CurrencyPipe, DatePipe, FormsModule, LucideDynamicIcon, RouterLink, AvatarPipe, ModalComponent, PageHeaderComponent, PaymentDialogComponent, StatCardComponent, ToggleComponent],
  templateUrl: './vip-list.html',
})
export class VipListComponent {
  private readonly vips = inject(VIPsService);
  readonly list = signal<VipList | null>(null);
  /** Quem deixou de assinar não é membro do Clubinho: fica numa lista à parte, para renovar ou ver o histórico. */
  readonly showFormer = signal(false);
  readonly shown = computed(() => (this.list()?.data ?? []).filter((member) => (member.status === 'Inativo') === this.showFormer()));
  readonly selected = signal<VipMember | null>(null);
  readonly payments = signal<VipPayment[]>([]);
  readonly usage = signal<VipUsage | null>(null);
  readonly plans = signal<ClubPlan[] | null>(null);
  /** Pessoa do pagamento que está sendo registrado. */
  readonly paying = signal<VipMember | 'new' | null>(null);
  readonly saving = signal(false);
  readonly syncing = signal(false);

  private readonly names = inject(ClubBenefitNames);
  readonly benefits = this.names.list;
  readonly promotionStatus = PROMOTION_STATUS;
  expiresAt = '';

  readonly Crown = Crown;
  readonly Check = Check;
  readonly Clock = Clock;
  readonly Star = Star;
  readonly Pencil = Pencil;
  readonly Plus = Plus;
  readonly RefreshCw = RefreshCw;

  constructor() {
    void this.load();
    void this.loadPlans();
    void this.names.load();
  }

  async loadPlans() {
    const plans = await request(this.vips.listClubPlans());
    if (plans) this.plans.set(plans);
  }

  async load() {
    const list = await request(this.vips.vipsGet());
    if (list) this.list.set(list);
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
    this.selected.set(null);
    this.paying.set(member ?? 'new');
  }

  async paid() {
    this.paying.set(null);
    await Promise.all([this.loadPlans(), this.load()]);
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
    return `${this.benefits().find((item) => item.key === change.item)?.label ?? change.item}: ${change.isActive ? 'ligado' : 'retirado'}`;
  }

  async setBenefit(benefitKey: BenefitKey, isActive: boolean) {
    const { label } = this.benefits().find((item) => item.key === benefitKey)!;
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
}
