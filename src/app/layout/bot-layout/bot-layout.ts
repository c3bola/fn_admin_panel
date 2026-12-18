import { Component, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { errorMessage, toast } from '../../shared/utils/feedback';
import { GlobalFooterComponent } from '../global-layout/global-footer/global-footer';
import { GlobalTopbarComponent } from '../global-layout/global-topbar/global-topbar';
import { BotSidebarComponent } from './bot-sidebar/bot-sidebar';

@Component({
  selector: 'app-bot-layout',
  imports: [RouterOutlet, BotSidebarComponent, GlobalTopbarComponent, GlobalFooterComponent],
  templateUrl: './bot-layout.html',
})
export class BotLayoutComponent {
  readonly botId = input.required<string>();

  constructor() {
    inject(SessionService).load().catch((error) => toast('error', errorMessage(error)));
  }
}
