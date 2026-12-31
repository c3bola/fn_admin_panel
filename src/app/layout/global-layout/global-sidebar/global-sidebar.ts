import { NgClass } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideCircleHelp as Help, LucideDynamicIcon, LucideScrollText as Notes } from '@lucide/angular';
import { SessionService } from '../../../core/auth/session.service';
import { GAME_PAGES } from '../../../features/games/game-pages';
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
  /** O jogo é uma permissão só, e a seção dele mostra uma linha por página. */
  readonly navigation = computed(() => this.session.navigation().map((section) => ({ ...section, items: section.items.flatMap((item) =>
    item.route === '/jogos' ? GAME_PAGES.map(({ id, label, icon }) => ({ ...item, route: `/jogos/${id}`, label, icon: icon as string })) : [item]) })));
  readonly bots = this.session.botsAccess;
  /** A ajuda é escrita para os SuperAdmins e cita telas que os outros não abrem. */
  readonly isOwner = computed(() => !!this.session.currentUser()?.is_owner);
  readonly Help = Help;
  readonly Notes = Notes;
  readonly getIcon = (name?: string | null) => iconByName(name, 'Bot');
  readonly themeClasses = themeClasses;
}
