import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { errorMessage, toast } from '../../shared/utils/feedback';
import { GlobalFooterComponent } from './global-footer/global-footer';
import { GlobalSidebarComponent } from './global-sidebar/global-sidebar';
import { GlobalTopbarComponent } from './global-topbar/global-topbar';

@Component({
  selector: 'app-global-layout',
  imports: [RouterOutlet, GlobalSidebarComponent, GlobalTopbarComponent, GlobalFooterComponent],
  templateUrl: './global-layout.html',
})
export class GlobalLayoutComponent {
  constructor() {
    inject(SessionService).load().catch((error) => toast('error', errorMessage(error)));
  }
}
