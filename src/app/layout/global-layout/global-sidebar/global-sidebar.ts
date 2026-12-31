import { NgClass } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideChevronDown as Down, LucideChevronRight as Right, LucideCircleHelp as Help, LucideDynamicIcon, LucideScrollText as Notes } from '@lucide/angular';
import { filter, map } from 'rxjs';
import { SessionService } from '../../../core/auth/session.service';
import { GAME_PAGES } from '../../../features/games/game-pages';
import { GamesMenu } from '../../../features/games/games-menu';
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
  private readonly gamesMenu = inject(GamesMenu);
  readonly navigation = computed(() => this.session.navigation().map((section) => ({ ...section, items: section.items.map((item) => item.route === '/jogos' ? { ...item, label: 'Todos os jogos' } : item) })));
  private readonly hasGames = computed(() => this.navigation().some(({ items }) => items.some(({ route }) => route === '/jogos')));
  private readonly router = inject(Router);
  private readonly url = toSignal(this.router.events.pipe(filter((event) => event instanceof NavigationEnd), map((event) => event.urlAfterRedirects)), { initialValue: this.router.url });
  /** Cada jogo é um grupo com as páginas dele. Com mais de um, só o que está aberto mostra as páginas. */
  readonly games = computed(() => { const games = this.gamesMenu.games() ?? []; return games.map(({ code, title }) => ({ code, title, isOpen: games.length === 1 || this.url().startsWith(`/jogos/${code}/`) })); });
  readonly gamePages = GAME_PAGES;
  readonly bots = this.session.botsAccess;
  /** A ajuda é escrita para os SuperAdmins e cita telas que os outros não abrem. */
  readonly isOwner = computed(() => !!this.session.currentUser()?.is_owner);
  readonly Down = Down;
  readonly Right = Right;
  readonly Help = Help;
  readonly Notes = Notes;
  readonly getIcon = (name?: string | null) => iconByName(name, 'Bot');
  readonly themeClasses = themeClasses;

  constructor() { effect(() => { if (this.hasGames()) void this.gamesMenu.load(); }); }
}
