import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeftRight as Trades, LucideGift as Gift, LucideLayers as Layers, LucideDynamicIcon, LucidePalette as Palette, LucideUsers as Users } from '@lucide/angular';
import { SessionService } from '../../../core/auth/session.service';
import { FortcardsService, FortcardsSummary } from '../../../core/api/generated';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { request } from '../../../shared/utils/feedback';
import { FortcardsAlbumLevelsComponent } from './album-levels-tab';
import { FortcardsCardOriginsComponent } from './card-origins-tab';
import { FortcardsCardsComponent } from './cards-tab';
import { FortcardsChancesComponent } from './chances-tab';
import { FortcardsCoinsComponent } from './coins-tab';
import { FortcardsCoversComponent } from './covers-tab';
import { FortcardsGuideComponent } from './guide-tab';
import { collectionPage } from './collection-pages';
import { FortcardsPackCardsComponent } from './pack-cards-tab';
import { FortcardsPlayersComponent } from './players-tab';
import { FortcardsQuestsComponent } from './quests-tab';
import { FortcardsSettingsComponent } from './settings-tab';
import { FortcardsSiteComponent } from './site-tab';
import { FortcardsTradeLimitsComponent } from './trade-limits-tab';
import { FortcardsTradeOptionsComponent } from './trade-options-tab';
import { FortcardsTradesComponent } from './trades-tab';

/** Uma página da coleção por vez, escolhida no menu. É o que o bot antigo fazia por comandos administrativos no chat. As cópias do FortCards usam os mesmos dados. */
@Component({
  selector: 'app-fortcards-page',
  imports: [
    FortcardsAlbumLevelsComponent, FortcardsCardOriginsComponent, FortcardsCardsComponent, FortcardsChancesComponent, FortcardsCoinsComponent, FortcardsCoversComponent, FortcardsGuideComponent, FortcardsPackCardsComponent, FortcardsPlayersComponent, FortcardsQuestsComponent, FortcardsSettingsComponent, FortcardsSiteComponent, FortcardsTradeLimitsComponent, FortcardsTradeOptionsComponent, FortcardsTradesComponent,
    LucideDynamicIcon, PageHeaderComponent, RouterLink, StatCardComponent,
  ],
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header [section]="name()" [parent]="{ label: 'Coleção de Cards', link: '/bots/' + botId() + '/colecao/cards' }" [page]="page().label">@if (page().id === 'cards') { <a class="btn-ghost" routerLink="/ferramentas/fabric" [queryParams]="{ bot: botId(), modelo: 'fortcards_card' }"><svg [lucideIcon]="Palette" class="h-4 w-4"></svg> Desenho dos cards (Fabric)</a> }</app-page-header>
      @if (page().id === 'cards') {
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-stat-card [icon]="Layers" label="Cards disponíveis" [value]="summary()?.availableCards" [hint]="(summary()?.pendingCards ?? 0) + ' pendentes'"></app-stat-card>
          <app-stat-card [icon]="Users" label="Jogadores" [value]="summary()?.players"></app-stat-card>
          <app-stat-card [icon]="Gift" label="Pacotinhos" [value]="summary()?.packsWeek" hint="Últimos 7 dias"></app-stat-card>
          <app-stat-card [icon]="Trades" label="Trocas concluídas" [value]="summary()?.tradesWeek" hint="Últimos 7 dias"></app-stat-card>
        </div>
      }
      @switch (page().id) {
        @case ('cards') { <app-fortcards-cards [review]="summary()?.reviewCards ?? 0" (changed)="loadSummary()"></app-fortcards-cards> }
        @case ('chances') { <app-fortcards-chances></app-fortcards-chances> }
        @case ('pack-cards') { <app-fortcards-pack-cards></app-fortcards-pack-cards> }
        @case ('coins') { <app-fortcards-coins></app-fortcards-coins> }
        @case ('covers') { <app-fortcards-covers></app-fortcards-covers> }
        @case ('quests') { <app-fortcards-quests></app-fortcards-quests> }
        @case ('players') { <app-fortcards-players></app-fortcards-players> }
        @case ('trades') { <app-fortcards-trades></app-fortcards-trades> }
        @case ('trade-limits') { <app-fortcards-trade-limits></app-fortcards-trade-limits> }
        @case ('trade-options') { <app-fortcards-trade-options></app-fortcards-trade-options> }
        @case ('album-levels') { <app-fortcards-album-levels></app-fortcards-album-levels> }
        @case ('card-origins') { <app-fortcards-card-origins></app-fortcards-card-origins> }
        @case ('site') { <app-fortcards-site></app-fortcards-site> }
        @case ('guide') { <app-fortcards-guide></app-fortcards-guide> }
        @case ('settings') { <app-fortcards-settings></app-fortcards-settings> }
      }
    </div>`,
})
export class FortcardsPageComponent {
  private readonly api = inject(FortcardsService);
  private readonly session = inject(SessionService);
  readonly botId = input.required<string>();
  /** Vem do endereço: `/colecao/players`. */
  readonly aba = input<string>();
  readonly page = computed(() => collectionPage(this.aba()));
  readonly name = computed(() => this.session.botsAccess().find((bot) => bot.id === this.botId())?.name ?? 'Bot');
  readonly summary = signal<FortcardsSummary | null>(null);
  readonly Gift = Gift;
  readonly Layers = Layers;
  readonly Palette = Palette;
  readonly Trades = Trades;
  readonly Users = Users;

  private readonly quests = viewChild(FortcardsQuestsComponent);

  constructor() { void this.loadSummary(); }

  /** Só a missão aberta tem um rascunho: as outras páginas salvam em janelas ou no próprio formulário. */
  hasUnsavedChanges(): boolean { return this.quests()?.hasChanges() ?? false; }

  async loadSummary() { this.summary.set(await request(this.api.getFortcardsSummary()) ?? null); }
}
