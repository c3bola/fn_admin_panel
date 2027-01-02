import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanDeactivateFn, Router, Routes } from '@angular/router';
import { accessGuard, authGuard } from './core/auth/auth.guard';
import { collectionPage } from './features/bots/fortcards/collection-pages';
import { FIRST_GAME, gameRoute, pageOfTab } from './features/games/game-pages';
import { confirmAction } from './shared/utils/feedback';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = async (component) => {
  if (!component?.hasUnsavedChanges?.()) return true;
  return confirmAction('Sair sem salvar?', 'As alterações ainda não salvas nesta tela serão perdidas.', 'Sair');
};

/** `/jogos?aba=files`, de quando tudo era aba de uma página só. */
const oldGameTab = ({ queryParams }: ActivatedRouteSnapshot) => queryParams['aba'] ? inject(Router).parseUrl(`/jogos/${FIRST_GAME}/${pageOfTab(queryParams['aba'])}`) : true;

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginComponent) },
  { path: 'sem-acesso', canActivate: [authGuard], loadComponent: () => import('./features/auth/no-access/no-access').then((m) => m.NoAccessComponent) },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [accessGuard],
    loadComponent: () => import('./layout/global-layout/global-layout').then((m) => m.GlobalLayoutComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', loadComponent: () => import('./features/global-dashboard/global-dashboard').then((m) => m.GlobalDashboardComponent) },
      { path: 'groups', loadComponent: () => import('./features/community/groups/groups-list/groups-list').then((m) => m.GroupsListComponent) },
      { path: 'groups/:id', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/community/groups/group-details/group-details').then((m) => m.GroupDetailsComponent) },
      { path: 'metricas', loadComponent: () => import('./features/community/metrics/metrics-page').then((m) => m.MetricsPageComponent) },
      { path: 'members', loadComponent: () => import('./features/community/members/members-list/members-list').then((m) => m.MembersListComponent) },
      { path: 'members/:id', loadComponent: () => import('./features/community/members/member-details/member-details').then((m) => m.MemberDetailsComponent) },
      { path: 'vip', loadComponent: () => import('./features/community/vip/vip-list/vip-list').then((m) => m.VipListComponent) },
      { path: 'vip/sorteios', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/community/vip/giveaways/giveaways-page').then((m) => m.GiveawaysPageComponent) },
      { path: 'vip/planos', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/community/vip/club-pages/plans-page').then((m) => m.ClubPlansPageComponent) },
      { path: 'vip/pagamentos', loadComponent: () => import('./features/community/vip/club-pages/payments-page').then((m) => m.ClubPaymentsPageComponent) },
      { path: 'vip/caixa', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/community/vip/club-pages/cash-page').then((m) => m.ClubCashPageComponent) },
      { path: 'vip/divulgacoes', loadComponent: () => import('./features/community/vip/club-pages/promotions-page').then((m) => m.ClubPromotionsPageComponent) },
      { path: 'vip/site', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/community/vip/club-pages/site-page').then((m) => m.ClubSitePageComponent) },
      { path: 'vip/beneficios', redirectTo: 'vip/planos/beneficios', pathMatch: 'full' },
      { path: 'vip/planos/beneficios', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/community/vip/club-benefits-page/club-benefits-page').then((m) => m.ClubBenefitsPageComponent) },
      { path: 'announcements', loadComponent: () => import('./features/community/announcements/announcements-list/announcements-list').then((m) => m.AnnouncementsListComponent) },
      { path: 'giveaways', redirectTo: 'vip/sorteios', pathMatch: 'full' },
      { path: 'support', loadComponent: () => import('./features/community/support/support').then((m) => m.SupportComponent) },
      { path: 'ferramentas', redirectTo: 'ferramentas/fabric', pathMatch: 'full' },
      { path: 'ferramentas/fabric', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/bots/fortme/cards/cards-page').then((m) => m.CardsPageComponent) },
      { path: 'ferramentas/midias', loadComponent: () => import('./features/tools/media/media-page').then((m) => m.MediaPageComponent) },
      { path: 'ferramentas/sites', loadComponent: () => import('./features/tools/sites/sites-page').then((m) => m.SitesPageComponent) },
      { path: 'ferramentas/emojis', loadComponent: () => import('./features/tools/emojis/emojis-page').then((m) => m.EmojisPageComponent) },
      { path: 'auditoria', loadComponent: () => import('./features/tools/audit/audit-page').then((m) => m.AuditPageComponent) },
      { path: 'ajuda', loadComponent: () => import('./features/help/help-page').then((m) => m.HelpPageComponent) },
      { path: 'ajuda/patch-notes', loadComponent: () => import('./features/help/patch-notes-page').then((m) => m.PatchNotesPageComponent) },
      { path: 'ferramentas/base-de-conhecimento', loadComponent: () => import('./features/tools/knowledge/knowledge-page').then((m) => m.KnowledgePageComponent) },
      { path: 'apoiadores', loadComponent: () => import('./features/community/supporter-codes/supporter-codes-page').then((m) => m.SupporterCodesPageComponent) },
      { path: 'fortcards', redirectTo: 'fortcards/albuns', pathMatch: 'full' },
      { path: 'fortcards/albuns', loadComponent: () => import('./features/fortcards/stories-page').then((m) => m.StoriesPageComponent) },
      { path: 'fortcards/albuns/:storyId', loadComponent: () => import('./features/fortcards/story-page').then((m) => m.StoryPageComponent) },
      { path: 'fortcards/efeitos', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/fortcards/effects-page').then((m) => m.EffectsPageComponent) },
      { path: 'fortcards/inconsistencias', loadComponent: () => import('./features/fortcards/issues-page').then((m) => m.FortcardsIssuesPageComponent) },
      { path: 'fortcards/raridades', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/fortcards/rarities-page').then((m) => m.RaritiesPageComponent) },
      { path: 'fortcards/notificacoes', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/fortcards/notices-page').then((m) => m.NoticesPageComponent) },
      { path: 'fortcards/fabric', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/fortcards/story-fabric-page').then((m) => m.StoryFabricPageComponent) },
      { path: 'streamers', redirectTo: 'streamers/twitch', pathMatch: 'full' },
      { path: 'streamers/twitch', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/streamers/twitch-page').then((m) => m.TwitchPageComponent) },
      { path: 'jogos', pathMatch: 'full', canActivate: [oldGameTab], loadComponent: () => import('./features/games/games-list-page').then((m) => m.GamesListPageComponent) },
      { path: 'jogos/:code', pathMatch: 'full', redirectTo: ({ params }) => gameRoute(params['code']) },
      // As páginas de um jogo dividem um rascunho: a pergunta de sair sem salvar só vale ao trocar de jogo ou deixar a seção.
      { path: 'jogos/:code/:page', runGuardsAndResolvers: (from, to) => from.params['code'] !== to.params['code'], canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/games/games-page').then((m) => m.GamesPageComponent) },
      { path: 'elementario', loadComponent: () => import('./features/elementario/elementario-page').then((m) => m.ElementarioPageComponent) },
      { path: 'awards', loadComponent: () => import('./features/community/awards/awards-list-page').then((m) => m.AwardsListPageComponent) },
      { path: 'awards/:eventId', loadComponent: () => import('./features/community/awards/awards-detail-page').then((m) => m.AwardsDetailPageComponent) },
    ],
  },
  {
    path: 'bots/:botId',
    canActivate: [authGuard],
    canActivateChild: [accessGuard],
    loadComponent: () => import('./layout/bot-layout/bot-layout').then((m) => m.BotLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./features/bot-dashboard/bot-dashboard').then((m) => m.BotDashboardComponent) },
      { path: 'comandos', loadComponent: () => import('./features/bots/shared/bot-commands-page/bot-commands-page').then((m) => m.BotCommandsPageComponent) },
      { path: 'permissoes', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/bots/shared/bot-permissions/bot-permissions').then((m) => m.BotPermissionsComponent) },
      { path: 'logs', loadComponent: () => import('./features/bots/shared/bot-logs/bot-logs').then((m) => m.BotLogsComponent) },
      { path: 'configuracoes', loadComponent: () => import('./features/bots/shared/bot-settings/bot-settings').then((m) => m.BotSettingsComponent) },
      { path: 'conteudo', loadComponent: () => import('./features/bots/fortme/contents/contents-page').then((m) => m.ContentsPageComponent) },
      // As abas de antes: `?aba=quests` ainda está em notas e favoritos.
      { path: 'colecao', pathMatch: 'full', redirectTo: ({ params, queryParams }) => inject(Router).createUrlTree(['/bots', params['botId'], 'colecao', collectionPage(queryParams['aba']).id]) },
      { path: 'colecao/:aba', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/bots/fortcards/fortcards-page').then((m) => m.FortcardsPageComponent) },
      { path: 'loja', loadComponent: () => import('./features/bots/lojarl/lojarl-page').then((m) => m.LojarlPageComponent) },
      { path: 'loja-fortnite', loadComponent: () => import('./features/bots/lojafortnite/lojafortnite-page').then((m) => m.LojafortnitePageComponent) },
      { path: 'cards', redirectTo: ({ params }) => inject(Router).createUrlTree(['/ferramentas/fabric'], { queryParams: { bot: params['botId'] } }) },
    ],
  },
  { path: '**', redirectTo: '' },
];
