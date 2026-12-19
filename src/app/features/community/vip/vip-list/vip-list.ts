import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Check, CheckSquare, Clock, Crown, Gauge, Gift, LucideAngularModule, LucideIconData, Pencil, Plus, RefreshCw, Settings, Star, Tag, Unlock } from 'lucide-angular';
import { CashConfig, CashReport, VipBenefitPatch, VipList, VipMember, VipPayment, VIPsService } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { StatCardComponent } from '../../../../shared/ui/stat-card';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, promptText, request, toast } from '../../../../shared/utils/feedback';
import { AvatarPipe, parseMoney } from '../../../../shared/utils/format';

type BenefitKey = VipBenefitPatch['benefitKey'];

@Component({
  selector: 'app-vip-list',
  imports: [CurrencyPipe, DatePipe, FormsModule, LucideAngularModule, AvatarPipe, ModalComponent, PageHeaderComponent, StatCardComponent, ToggleComponent],
  templateUrl: './vip-list.html',
})
export class VipListComponent {
  private readonly vips = inject(VIPsService);
  readonly list = signal<VipList | null>(null);
  /** Quem deixou de assinar não é membro do Clubinho: fica numa lista à parte, para renovar ou ver o histórico. */
  readonly showFormer = signal(false);
  readonly shown = computed(() => (this.list()?.data ?? []).filter((member) => (member.status === 'Inativo') === this.showFormer()));
  readonly cash = signal<CashReport | null>(null);
  readonly config = signal<CashConfig | null>(null);
  readonly selected = signal<VipMember | null>(null);
  readonly payments = signal<VipPayment[]>([]);
  readonly dialog = signal<'payment' | 'config' | null>(null);
  readonly saving = signal(false);
  readonly syncing = signal(false);

  readonly benefits: { key: BenefitKey; label: string; icon: LucideIconData }[] = [
    { key: 'acoesPromocionais', label: 'Ações promocionais', icon: Gift },
    { key: 'tagCustomizada', label: 'Tag personalizada', icon: Tag },
    { key: 'bypassSlowMode', label: 'Sem modo lento', icon: Gauge },
    { key: 'falarGrupoFechado', label: 'Falar com o grupo fechado', icon: Unlock },
    { key: 'opinarDecisoes', label: 'Opinar em decisões', icon: CheckSquare },
  ];
  payment = { telegramId: null as number | null, amount: '', months: 1, paymentMethod: 'pix' };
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

  constructor() {
    void this.load();
    void request(this.vips.getVipCashConfig()).then((config) => config && this.config.set(config));
  }

  async load() {
    const [list, cash] = await Promise.all([request(this.vips.vipsGet()), request(this.vips.getVipCash())]);
    if (list) this.list.set(list);
    if (cash) this.cash.set(cash);
  }

  async open(member: VipMember) {
    this.expiresAt = member.expiresAt;
    this.payments.set([]);
    this.selected.set(member);
    this.payments.set(await request(this.vips.listVipPayments(member.id)) ?? []);
  }

  private async refresh(member?: VipMember) {
    if (!member) return;
    this.selected.set(member);
    await this.load();
  }

  newPayment(member?: VipMember) {
    const value = member?.monthlyAmount || this.config()?.baseValue;
    this.payment = { telegramId: member?.telegramId ?? null, amount: value ? value.toFixed(2).replace('.', ',') : '', months: 1, paymentMethod: 'pix' };
    this.selected.set(null);
    this.dialog.set('payment');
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
    if (!this.payment.telegramId || amount === null) return toast('warning', 'Informe o ID do Telegram e o valor pago.');
    this.saving.set(true);
    const saved = await request(this.vips.createVipPayment({ telegramId: this.payment.telegramId, amount, months: this.payment.months, paymentMethod: this.payment.paymentMethod }), 'Pagamento registrado.');
    this.saving.set(false);
    if (!saved) return;
    this.dialog.set(null);
    await this.load();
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

  async setBenefit(benefitKey: BenefitKey, isActive: boolean) {
    await this.refresh(await request(this.vips.vipsMemberIdBenefitsPatch(this.selected()!.id, { benefitKey, isActive })));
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
    if (baseValue === null) return toast('warning', 'Informe um valor de mensalidade válido.');
    const rafflePercent = Math.max(0, Math.min(100, Math.round(Number(this.configForm.rafflePercent) || 0)));
    this.saving.set(true);
    const saved = await request(this.vips.updateVipCashConfig({
      baseValue, rafflePercent, communityPercent: 100 - rafflePercent,
      pixKey: this.configForm.pixKey.trim() || null, pixHolder: this.configForm.pixHolder.trim() || null,
    }), 'Configuração salva.');
    this.saving.set(false);
    if (!saved) return;
    this.config.set(saved);
    this.dialog.set(null);
    await this.load();
  }
}
