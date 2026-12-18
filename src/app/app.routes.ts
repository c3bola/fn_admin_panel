import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginComponent) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/global-layout/global-layout').then((m) => m.GlobalLayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', loadComponent: () => import('./features/global-dashboard/global-dashboard').then((m) => m.GlobalDashboardComponent) },
      { path: 'groups', loadComponent: () => import('./features/community/groups/groups-list/groups-list').then((m) => m.GroupsListComponent) },
      { path: 'groups/:id', loadComponent: () => import('./features/community/groups/group-details/group-details').then((m) => m.GroupDetailsComponent) },
      { path: 'members', loadComponent: () => import('./features/community/members/members-list/members-list').then((m) => m.MembersListComponent) },
      { path: 'members/:id', loadComponent: () => import('./features/community/members/member-details/member-details').then((m) => m.MemberDetailsComponent) },
      { path: 'vip', loadComponent: () => import('./features/community/vip/vip-list/vip-list').then((m) => m.VipListComponent) },
      { path: 'announcements', loadComponent: () => import('./features/community/announcements/announcements-list/announcements-list').then((m) => m.AnnouncementsListComponent) },
      { path: 'giveaways', loadComponent: () => import('./features/community/giveaways/giveaways-list/giveaways-list').then((m) => m.GiveawaysListComponent) },
      { path: 'support', loadComponent: () => import('./features/community/support/support').then((m) => m.SupportComponent) },
    ],
  },
  {
    path: 'bots/:botId',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/bot-layout/bot-layout').then((m) => m.BotLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./features/bot-dashboard/bot-dashboard').then((m) => m.BotDashboardComponent) },
      { path: 'comandos', loadComponent: () => import('./features/bots/shared/bot-commands-page/bot-commands-page').then((m) => m.BotCommandsPageComponent) },
      { path: 'configuracoes', loadComponent: () => import('./features/bots/shared/bot-settings/bot-settings').then((m) => m.BotSettingsComponent) },
      { path: 'conteudo', loadComponent: () => import('./features/bots/fortme/contents/contents-page').then((m) => m.ContentsPageComponent) },
      { path: 'cards', loadComponent: () => import('./features/bots/fortme/cards/cards-page').then((m) => m.CardsPageComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
