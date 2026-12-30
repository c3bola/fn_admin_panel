import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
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
import { FortcardsPackCardsComponent } from './pack-cards-tab';
import { FortcardsPlayersComponent } from './players-tab';
import { FortcardsQuestsComponent } from './quests-tab';
import { FortcardsSettingsComponent } from './settings-tab';
import { FortcardsSiteComponent } from './site-tab';
import { FortcardsTradeLimitsComponent } from './trade-limits-tab';
import { FortcardsTradeOptionsComponent } from './trade-options-tab';
import { FortcardsTradesComponent } from './trades-tab';

const TABS = [
  { id: 'cards', label: 'Cards' }, { id: 'chances', label: 'Chances' }, { id: 'pack-cards', label: 'Cards por pacotinho' }, { id: 'coins', label: 'Moedas' }, { id: 'covers', label: 'Capas' }, { id: 'quests', label: 'Missões' }, { id: 'players', label: 'Jogadores' }, { id: 'trades', label: 'Trocas' },
  { id: 'trade-limits', label: 'Limites de trocas' }, { id: 'trade-options', label: 'Opções de trocas' }, { id: 'album-levels', label: 'Níveis do álbum' }, { id: 'card-origins', label: 'Ícones de origem' },
  { id: 'site', label: 'Site' }, { id: 'guide', label: 'Como jogar' }, { id: 'settings', label: 'Ajustes' },
] as const;

/** O que o bot antigo fazia por comandos administrativos no chat. As cópias do FortCards usam os mesmos dados. */
@Component({
  selector: 'app-fortcards-page',
  imports: [
    FortcardsAlbumLevelsComponent, FortcardsCardOriginsComponent, FortcardsCardsComponent, FortcardsChancesComponent, FortcardsCoinsComponent, FortcardsCoversComponent, FortcardsGuideComponent, FortcardsPackCardsComponent, FortcardsPlayersComponent, FortcardsQuestsComponent, FortcardsSettingsComponent, FortcardsSiteComponent, FortcardsTradeLimitsComponent, FortcardsTradeOptionsComponent, FortcardsTradesComponent,
    LucideDynamicIcon, PageHeaderComponent, RouterLink, StatCardComponent,
  ],
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header [section]="name()" page="Coleção"><a class="btn-ghost" routerLink="/ferramentas/fabric" [queryParams]="{ bot: botId(), modelo: 'fortcards_card' }"><svg [lucideIcon]="Palette" class="h-4 w-4"></svg> Desenho dos cards (Fabric)</a></app-page-header>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-stat-card [icon]="Layers" label="Cards disponíveis" [value]="summary()?.availableCards" [hint]="(summary()?.pendingCards ?? 0) + ' pendentes'"></app-stat-card>
        <app-stat-card [icon]="Users" label="Jogadores" [value]="summary()?.players"></app-stat-card>
        <app-stat-card [icon]="Gift" label="Pacotinhos" [value]="summary()?.packsWeek" hint="Últimos 7 dias"></app-stat-card>
        <app-stat-card [icon]="Trades" label="Trocas concluídas" [value]="summary()?.tradesWeek" hint="Últimos 7 dias"></app-stat-card>
      </div>
      <nav class="flex flex-wrap gap-2 border-b border-gray-800/60 pb-3" aria-label="Abas da coleção">
        @for (item of tabs; track item.id) {
          <button type="button" class="px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors" [attr.aria-current]="tab() === item.id ? 'page' : null"
            [class]="tab() === item.id ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'" (click)="tab.set(item.id)">{{ item.label }}</button>
        }
      </nav>
      @switch (tab()) {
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
  /** Vem do endereço: `?aba=players`. */
  readonly aba = input<string>();
  readonly name = computed(() => this.session.botsAccess().find((bot) => bot.id === this.botId())?.name ?? 'Bot');
  readonly summary = signal<FortcardsSummary | null>(null);
  readonly tabs = TABS;
  readonly tab = linkedSignal(() => TABS.find((item) => item.id === this.aba())?.id ?? 'cards');
  readonly Gift = Gift;
  readonly Layers = Layers;
  readonly Palette = Palette;
  readonly Trades = Trades;
  readonly Users = Users;

  constructor() { void this.loadSummary(); }

  async loadSummary() { this.summary.set(await request(this.api.getFortcardsSummary()) ?? null); }
}
