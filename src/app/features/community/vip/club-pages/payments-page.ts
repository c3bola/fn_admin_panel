import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal, viewChild } from '@angular/core';
import { ClubPlan, MercadoPagoPixPayment, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { PayerAccountsComponent } from '../payer-accounts/payer-accounts';
import { PaymentDialogComponent } from '../payment-dialog/payment-dialog';

/** Os Pix recebidos pelo Mercado Pago e as contas que já são reconhecidas sozinhas. */
@Component({
  selector: 'app-club-payments-page',
  imports: [CurrencyPipe, DatePipe, PageHeaderComponent, PayerAccountsComponent, PaymentDialogComponent],
  templateUrl: './payments-page.html',
})
export class ClubPaymentsPageComponent {
  private readonly api = inject(VIPsService);
  private readonly accounts = viewChild(PayerAccountsComponent);
  readonly payments = signal<MercadoPagoPixPayment[] | null>(null);
  readonly plans = signal<ClubPlan[]>([]);
  readonly settling = signal<MercadoPagoPixPayment | null>(null);
  readonly statusLabel: Record<string, string> = {
    received: 'Recebido', awaiting_choice: 'Aguardando escolha', confirmed: 'Confirmado', awaiting_admin: 'Aguardando ADM',
    unmatched: 'Não identificado', ambiguous: 'Cadastro ambíguo', ignored: 'Ignorado', refunded: 'Devolvido',
  };

  constructor() {
    void this.load();
    void request(this.api.listClubPlans()).then((plans) => plans && this.plans.set(plans));
  }

  async load() {
    const payments = await request(this.api.listMercadoPagoPayments());
    if (payments) this.payments.set(payments);
  }

  canSettle(item: MercadoPagoPixPayment): boolean {
    return !['confirmed', 'ignored', 'refunded'].includes(item.status);
  }

  async settled() {
    this.settling.set(null);
    await Promise.all([this.load(), this.accounts()?.load()]);
  }

  async dismiss(item: MercadoPagoPixPayment) {
    if (!(await confirmAction('Ignorar este PIX?', 'Use quando o valor não é do Clubinho. Ele sai da fila e continua no histórico.', 'Ignorar'))) return;
    if (await request(this.api.dismissMercadoPagoPayment(item.id), 'Pagamento ignorado.')) await this.load();
  }
}
