import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Promotion, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { request } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';
import { PROMOTION_STATUS } from '../club-benefits';

@Component({
  selector: 'app-club-promotions-page',
  imports: [AvatarPipe, DatePipe, PageHeaderComponent],
  templateUrl: './promotions-page.html',
})
export class ClubPromotionsPageComponent {
  readonly promotions = signal<Promotion[] | null>(null);
  readonly promotionStatus = PROMOTION_STATUS;

  constructor() {
    void request(inject(VIPsService).listPromotions()).then((promotions) => promotions && this.promotions.set(promotions));
  }
}
