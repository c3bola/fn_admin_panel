import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideGift as Gift } from '@lucide/angular';
import { ClubPlan, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { request } from '../../../../shared/utils/feedback';
import { ClubPlansComponent } from '../club-plans/club-plans';

@Component({
  selector: 'app-club-plans-page',
  imports: [ClubPlansComponent, LucideDynamicIcon, PageHeaderComponent, RouterLink],
  template: `
    <div class="p-6 max-w-[1600px] mx-auto space-y-6">
      <app-page-header section="Clubinho" page="Planos">
        <a routerLink="/vip/planos/beneficios" class="btn-ghost"><svg [lucideIcon]="Gift" class="h-4 w-4"></svg> Benefícios por plano</a>
      </app-page-header>
      <app-club-plans [plans]="plans()" [minimum]="minimum()" (changed)="load()"></app-club-plans>
    </div>`,
})
export class ClubPlansPageComponent {
  private readonly api = inject(VIPsService);
  readonly plans = signal<ClubPlan[] | null>(null);
  /** Piso do preço, definido em Caixa. */
  readonly minimum = signal<number | null>(null);
  readonly Gift = Gift;

  constructor() {
    void this.load();
  }

  async load() {
    const [plans, config] = await Promise.all([request(this.api.listClubPlans()), request(this.api.getVipCashConfig())]);
    if (plans) this.plans.set(plans);
    if (config) this.minimum.set(config.baseValue);
  }
}
