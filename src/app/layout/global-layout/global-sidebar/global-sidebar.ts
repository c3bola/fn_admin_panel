import { NgClass } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideDynamicIcon, LucideSparkles as Sparkles } from '@lucide/angular';
import { SessionService } from '../../../core/auth/session.service';
import { LayoutService } from '../../../shared/services/layout.service';
import { iconByName, themeClasses } from '../../../shared/utils/icons';

@Component({
  selector: 'app-global-sidebar',
  imports: [NgClass, RouterLink, RouterLinkActive, LucideDynamicIcon],
  templateUrl: './global-sidebar.html',
})
export class GlobalSidebarComponent {
  readonly layoutService = inject(LayoutService);
  private readonly session = inject(SessionService);
  readonly navigation = this.session.navigation;
  readonly bots = this.session.botsAccess;
  readonly Sparkles = Sparkles;
  readonly getIcon = (name?: string | null) => iconByName(name, 'Bot');
  readonly themeClasses = themeClasses;
}
