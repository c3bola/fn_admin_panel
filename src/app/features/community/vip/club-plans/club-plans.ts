import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePencil as Pencil, LucidePlus as Plus } from '@lucide/angular';
import { ClubPlan, VipBenefits, VIPsService } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { AssetUrlPipe, parseMoney } from '../../../../shared/utils/format';
import { BENEFITS, ClubBenefitNames } from '../club-benefits';

@Component({
  selector: 'app-club-plans',
  imports: [AssetUrlPipe, CurrencyPipe, FormsModule, ImageInputComponent, LucideDynamicIcon, ToggleComponent],
  templateUrl: './club-plans.html',
  host: { class: 'block' },
})
export class ClubPlansComponent {
  private readonly api = inject(VIPsService);
  readonly plans = input.required<ClubPlan[] | null>();
  readonly minimum = input<number | null>(null);
  readonly changed = output<void>();
  private readonly names = inject(ClubBenefitNames);
  /** Editando, só o plano escolhido fica na tela, com as opções abaixo dele. */
  readonly visible = computed(() => { const editing = this.editing(); return editing === null ? this.plans() : editing === 'new' ? [] : [this.plans()?.find(({ id }) => id === editing.id) ?? editing]; });
  readonly benefits = this.names.list;
  readonly editing = signal<ClubPlan | 'new' | null>(null);
  readonly saving = signal(false);
  form = this.emptyForm();
  private opened = '';

  readonly Pencil = Pencil;
  readonly Plus = Plus;

  constructor() { void this.names.load(); }

  private emptyForm() {
    return {
      name: '', price: '', groupQuota: 0, channelQuota: 0, cardQuota: 1, streamCouponQuota: 0, streamStarQuota: 0, cycleDays: 30, isActive: true, applyToCurrent: false,
      badgeImageUrl: null as string | null, badgeIcon: '',
      benefits: Object.fromEntries(BENEFITS.map(({ key }) => [key, true])) as unknown as VipBenefits,
    };
  }

  isDefault(): boolean {
    const plan = this.editing();
    return plan !== 'new' && Boolean(plan?.isDefault);
  }

  subscribers(): number {
    const plan = this.editing();
    return plan && plan !== 'new' ? plan.subscribers : 0;
  }

  open(plan?: ClubPlan) {
    this.form = plan ? {
      name: plan.name, price: plan.monthlyPrice === null ? '' : plan.monthlyPrice.toFixed(2).replace('.', ','), groupQuota: plan.groupQuota,
      channelQuota: plan.channelQuota, cardQuota: plan.cardQuota, streamCouponQuota: plan.streamCouponQuota ?? 0, streamStarQuota: plan.streamStarQuota ?? 0, cycleDays: plan.cycleDays, isActive: plan.isActive, applyToCurrent: false, benefits: { ...plan.benefits }, badgeImageUrl: plan.badgeImageUrl, badgeIcon: plan.badgeIcon ?? '',
    } : this.emptyForm();
    this.opened = JSON.stringify(this.form);
    this.editing.set(plan ?? 'new');
  }

  hasUnsavedChanges(): boolean { return this.editing() !== null && JSON.stringify(this.form) !== this.opened; }

  async close() {
    if (this.hasUnsavedChanges() && !(await confirmAction('Fechar sem salvar?', 'As mudanças neste plano ainda não foram salvas.', 'Fechar'))) return;
    this.editing.set(null);
  }

  async save() {
    const plan = this.editing();
    if (!plan || this.saving()) return;
    const { name, price, groupQuota, channelQuota, cardQuota, streamCouponQuota, streamStarQuota, cycleDays, benefits, isActive, applyToCurrent, badgeImageUrl, badgeIcon } = this.form;
    const monthlyPrice = price.trim() ? parseMoney(price) : null;
    if (!name.trim()) return toast('warning', 'Informe o nome do plano.');
    if (price.trim() && monthlyPrice === null) return toast('warning', 'Informe um preço válido ou deixe em branco.');
    if (this.isDefault() && monthlyPrice === null) return toast('warning', 'O plano padrão precisa de um preço.');
    const minimum = this.minimum();
    if (isActive && minimum !== null && monthlyPrice !== null && monthlyPrice < minimum) {
      return toast('warning', `O preço não pode ser menor que o valor mínimo (R$ ${minimum.toFixed(2).replace('.', ',')}).`);
    }
    if (![groupQuota, channelQuota, cycleDays].every((value) => Number.isInteger(value) && value >= 0) || cycleDays < 1) return toast('warning', 'Use números inteiros nas cotas e no ciclo.');
    if (!Number.isInteger(cardQuota) || cardQuota < 0 || cardQuota > 31) return toast('warning', 'Skins do Clube por mês: use de 0 a 31.');
    if (![streamCouponQuota, streamStarQuota].every((value) => Number.isInteger(value) && value >= 0 && value <= 10_000)) return toast('warning', 'Pacotinhos na live: use de 0 a 10.000.');
    if (applyToCurrent && this.subscribers() && !(await confirmAction(
      `Aplicar a ${this.subscribers()} assinante(s)?`, 'As novas cotas e benefícios passam a valer agora para quem já assina. O que já foi usado no ciclo continua contando.', 'Aplicar', false))) return;
    const body = { name: name.trim(), monthlyPrice, groupQuota, channelQuota, cardQuota, streamCouponQuota, streamStarQuota, cycleDays, benefits, badgeImageUrl: badgeImageUrl || null, badgeIcon: badgeIcon.trim() || null };
    this.saving.set(true);
    const saved = await request(plan === 'new' ? this.api.createClubPlan(body) : this.api.updateClubPlan(plan.id, { ...body, isActive, applyToCurrent }), 'Plano salvo.');
    this.saving.set(false);
    if (!saved) return;
    this.editing.set(null);
    this.changed.emit();
  }
}
