import { Component } from '@angular/core';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { SupporterCodesComponent } from '../../elementario/supporter-codes';

/** Página própria dos códigos de apoiador, no menu Comunidade. A mesma lista aparece na aba Apoiadores do Elementário. */
@Component({
  selector: 'app-supporter-codes-page',
  imports: [PageHeaderComponent, SupporterCodesComponent],
  template: `
    <div class="p-6 max-w-[1200px] mx-auto space-y-6">
      <app-page-header page="Códigos de apoiador"></app-page-header>
      <app-supporter-codes></app-supporter-codes>
    </div>`,
})
export class SupporterCodesPageComponent {}
