import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { LucideBot as Bot, LucideCheck as Check, LucideChevronDown as ChevronDown, LucideLogOut as LogOut, LucideDynamicIcon, LucideMenu as Menu } from '@lucide/angular';
import { filter, map } from 'rxjs';
import { BotAccess } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { LayoutService } from '../../../shared/services/layout.service';
import { AvatarPipe } from '../../../shared/utils/format';

@Component({
  selector: 'app-global-topbar',
  imports: [LucideDynamicIcon, AvatarPipe],
  templateUrl: './global-topbar.html',
  host: { '(document:click)': 'closeMenus()' },
})
export class GlobalTopbarComponent {
  readonly layoutService = inject(LayoutService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  readonly Menu = Menu;
  readonly Bot = Bot;
  readonly ChevronDown = ChevronDown;
  readonly Check = Check;
  readonly LogOut = LogOut;

  readonly isBotDropdownOpen = signal(false);
  readonly isProfileDropdownOpen = signal(false);
  readonly bots = this.session.botsAccess;
  readonly currentUser = this.session.currentUser;

  private readonly url = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), map((event) => event.urlAfterRedirects)), { initialValue: this.router.url });
  readonly activeBot = computed(() => this.bots().find((bot) => this.url().split(/[/?]/).slice(1, 3).join('/') === `bots/${bot.id}`) ?? null);

  toggleBotDropdown(event: Event) {
    event.stopPropagation();
    this.isBotDropdownOpen.update((open) => !open);
    this.isProfileDropdownOpen.set(false);
  }

  toggleProfileDropdown(event: Event) {
    event.stopPropagation();
    this.isProfileDropdownOpen.update((open) => !open);
    this.isBotDropdownOpen.set(false);
  }

  closeMenus() {
    this.isBotDropdownOpen.set(false);
    this.isProfileDropdownOpen.set(false);
  }

  selectBot(bot: BotAccess) {
    this.closeMenus();
    void this.router.navigate(['/bots', bot.id]);
  }

  logout() {
    this.session.clear();
    void this.router.navigate(['/login']);
  }
}
