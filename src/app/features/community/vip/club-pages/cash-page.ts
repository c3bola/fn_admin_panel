import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CashConfig, CashReport, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { request, toast } from '../../../../shared/utils/feedback';
import { parseMoney } from '../../../../shared/utils/format';

/** Quanto entrou, quanto é dos sorteios e a configuração que decide isso. */
@Component({
  selector: 'app-club-cash-page',
  imports: [CurrencyPipe, FormsModule, PageHeaderComponent],
  templateUrl: './cash-page.html',
})
export class ClubCashPageComponent {
  private readonly api = inject(VIPsService);
  readonly cash = signal<CashReport | null>(null);
  readonly saving = signal(false);
  private readonly saved = signal('');
  form = { baseValue: '', rafflePercent: 0, pixKey: '', pixHolder: '' };

  constructor() {
    void this.load();
    void request(this.api.getVipCashConfig()).then((config) => config && this.open(config));
  }

  private async load() {
    const cash = await request(this.api.getVipCash());
    if (cash) this.cash.set(cash);
  }

  private open(config: CashConfig) {
    this.form = { baseValue: config.baseValue.toFixed(2).replace('.', ','), rafflePercent: config.rafflePercent, pixKey: config.pixKey ?? '', pixHolder: config.pixHolder ?? '' };
    this.saved.set(JSON.stringify(this.form));
  }

  hasUnsavedChanges(): boolean {
    return this.saved() !== '' && JSON.stringify(this.form) !== this.saved();
  }

  async save() {
    if (this.saving() || !this.hasUnsavedChanges()) return;
    const baseValue = parseMoney(this.form.baseValue);
    if (baseValue === null) return toast('warning', 'Informe um valor mínimo válido.');
    const rafflePercent = Math.max(0, Math.min(100, Math.round(Number(this.form.rafflePercent) || 0)));
    this.saving.set(true);
    const config = await request(this.api.updateVipCashConfig({
      baseValue, rafflePercent, communityPercent: 100 - rafflePercent,
      pixKey: this.form.pixKey.trim() || null, pixHolder: this.form.pixHolder.trim() || null,
    }), 'Configuração salva.');
    this.saving.set(false);
    if (!config) return;
    this.open(config);
    await this.load();
  }
}
