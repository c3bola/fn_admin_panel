import { DatePipe } from '@angular/common';
import { Component, inject, output, signal } from '@angular/core';
import { MercadoPagoPayerAccount, VIPsService } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PersonPickerComponent } from '../../../../shared/ui/person-picker';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';

/** Contas bancárias já ligadas a alguém: os Pix que saem delas são reconhecidos sozinhos. */
@Component({
  selector: 'app-payer-accounts',
  imports: [DatePipe, AvatarPipe, ModalComponent, PersonPickerComponent],
  templateUrl: './payer-accounts.html',
  host: { class: 'block' },
})
export class PayerAccountsComponent {
  private readonly api = inject(VIPsService);
  readonly changed = output<void>();
  readonly accounts = signal<MercadoPagoPayerAccount[] | null>(null);
  readonly moving = signal<MercadoPagoPayerAccount | null>(null);
  readonly target = signal<number | null>(null);
  readonly saving = signal(false);

  constructor() {
    void this.load();
  }

  async load() {
    const accounts = await request(this.api.listMercadoPagoAccounts());
    if (accounts) this.accounts.set(accounts);
  }

  move(account: MercadoPagoPayerAccount) {
    this.target.set(null);
    this.moving.set(account);
  }

  async transfer() {
    const account = this.moving();
    const telegramId = this.target();
    if (!account || this.saving()) return;
    if (!telegramId) return toast('warning', 'Escolha para quem vai a conta.');
    this.saving.set(true);
    const saved = await request(this.api.transferMercadoPagoAccount(account.id, { telegramId }), 'Conta transferida.');
    this.saving.set(false);
    if (!saved) return;
    this.moving.set(null);
    await this.load();
    this.changed.emit();
  }

  async remove(account: MercadoPagoPayerAccount) {
    if (!(await confirmAction('Desvincular esta conta?', `Os próximos Pix dela deixam de ser reconhecidos como de ${account.user.name}. Os pagamentos já registrados não mudam.`, 'Desvincular'))) return;
    if (!(await request(this.api.unlinkMercadoPagoAccount(account.id), 'Conta desvinculada.'))) return;
    await this.load();
    this.changed.emit();
  }
}
