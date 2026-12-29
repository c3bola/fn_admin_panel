import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClubPlan, MercadoPagoPixPayment, VipMember, VIPsService } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PersonPickerComponent } from '../../../../shared/ui/person-picker';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { request, toast } from '../../../../shared/utils/feedback';
import { parseMoney } from '../../../../shared/utils/format';

/** Registro de um pagamento pela equipe: em Assinantes, para uma pessoa; em Pagamentos Pix, para resolver um recebimento. */
@Component({
  selector: 'app-payment-dialog',
  imports: [FormsModule, ModalComponent, PersonPickerComponent, ToggleComponent],
  templateUrl: './payment-dialog.html',
})
export class PaymentDialogComponent implements OnInit {
  private readonly api = inject(VIPsService);
  readonly plans = input.required<ClubPlan[]>();
  readonly member = input<VipMember | null>(null);
  /** Recebimento do Mercado Pago que este registro vai resolver. */
  readonly settling = input<MercadoPagoPixPayment | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly saving = signal(false);
  payment = { telegramId: null as number | null, amount: '', months: 1, upgradeMonths: null as number | null, paymentMethod: 'pix', planId: null as number | null, linkAccount: false, isUpgrade: false };

  readonly sellable = () => this.plans().filter((plan) => plan.isActive);

  ngOnInit() {
    const [member, received] = [this.member(), this.settling()];
    const plan = this.plans().find((item) => (member ? item.id === member.plan.id : item.isDefault));
    const amount = received?.amount ?? plan?.monthlyPrice;
    this.payment = {
      ...this.payment, telegramId: member?.telegramId ?? received?.user?.telegramId ?? null, amount: amount ? amount.toFixed(2).replace('.', ',') : '',
      planId: plan?.id ?? null, linkAccount: Boolean(received?.accountLabel) && !received?.accountOwner,
    };
  }

  /** O valor acompanha o plano e os meses; quem registra ainda pode corrigir. No upgrade, a API confere a diferença. */
  suggestAmount() {
    if (this.settling()) return;
    const price = this.payment.isUpgrade ? null : this.plans().find((plan) => plan.id === this.payment.planId)?.monthlyPrice;
    this.payment.amount = price ? (price * (this.payment.months || 1)).toFixed(2).replace('.', ',') : '';
  }

  async savePayment() {
    if (this.saving()) return;
    const { telegramId, months, upgradeMonths, paymentMethod, planId, linkAccount, isUpgrade } = this.payment;
    const amount = parseMoney(this.payment.amount);
    if (!telegramId || amount === null) return toast('warning', 'Informe a pessoa e o valor pago.');
    this.saving.set(true);
    const received = this.settling();
    const saved = await request(this.api.createVipPayment({
      telegramId, amount, months: isUpgrade ? upgradeMonths ?? undefined : months, paymentMethod, planId: planId ?? undefined, isUpgrade,
      mpPaymentRecordId: received?.id, linkAccount: received ? linkAccount : undefined,
    }), isUpgrade ? 'Upgrade registrado.' : 'Pagamento registrado.');
    this.saving.set(false);
    if (saved) this.saved.emit();
  }
}
