import { NgClass } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideCircleHelp as Help, LucideDynamicIcon, LucideScrollText as Notes } from '@lucide/angular';
import { SessionService } from '../../../core/auth/session.service';
import { AppLogoService } from '../../../shared/services/app-logo';
import { LayoutService } from '../../../shared/services/layout.service';
import { iconByName, themeClasses } from '../../../shared/utils/icons';

@Component({
  selector: 'app-global-sidebar',
  imports: [NgClass, RouterLink, RouterLinkActive, LucideDynamicIcon],
  templateUrl: './global-sidebar.html',
})
export class GlobalSidebarComponent {
  readonly layoutService = inject(LayoutService);
  readonly logo = inject(AppLogoService);
  private readonly session = inject(SessionService);
  readonly navigation = this.session.navigation;
  readonly bots = this.session.botsAccess;
  /** A ajuda é escrita para os SuperAdmins e cita telas que os outros não abrem. */
  readonly isOwner = computed(() => !!this.session.currentUser()?.is_owner);
  readonly Help = Help;
  readonly Notes = Notes;
  readonly getIcon = (name?: string | null) => iconByName(name, 'Bot');
  readonly themeClasses = themeClasses;
}
