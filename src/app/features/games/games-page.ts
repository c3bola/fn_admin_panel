import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { LucideDynamicIcon, LucideExternalLink as ExternalLink, LucideShrink as Shrink } from '@lucide/angular';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { GameDraft } from './game-draft';
import { gamePage } from './game-pages';
import { GameGroupsComponent } from './game-groups';
import { GameRunsComponent } from './game-runs';
import { GameSecretComponent } from './game-secret';
import { GameCharactersComponent } from './sections/characters-section';
import { GameEasyComponent } from './sections/easy-section';
import { GameEffectsComponent } from './sections/effects-section';
import { GameElementalsComponent } from './sections/elementals-section';
import { GameFilesComponent } from './sections/files-section';
import { GameGlidersComponent } from './sections/gliders-section';
import { GameOverviewComponent } from './sections/overview-section';
import { GamePlacingComponent } from './sections/placing-section';
import { GamePointsComponent } from './sections/points-section';
import { GamePrizesComponent } from './sections/prizes-section';
import { GameProportionsComponent } from './sections/proportions-section';
import { GameRaceComponent } from './sections/race-section';
import { GameScenesComponent } from './sections/scenes-section';
import { GameShopComponent } from './sections/shop-section';
import { GameSupportersComponent } from './sections/supporters-section';
import { GameTelegramComponent } from './sections/telegram-section';
import { GameTextsComponent } from './sections/texts-section';
import { GameTracksComponent } from './sections/tracks-section';

/** Um jogo. O componente é o mesmo em todas as páginas dela: o que não foi salvo continua ali ao passar de uma para outra. */
@Component({
  selector: 'app-games-page',
  imports: [GameCharactersComponent, GameEasyComponent, GameEffectsComponent, GameElementalsComponent, GameFilesComponent, GameGlidersComponent, GameGroupsComponent, GameOverviewComponent, GamePlacingComponent, GamePointsComponent, GamePrizesComponent, GameProportionsComponent, GameRaceComponent, GameRunsComponent, GameScenesComponent, GameSecretComponent, GameShopComponent, GameSupportersComponent, GameTelegramComponent, GameTextsComponent, GameTracksComponent, LucideDynamicIcon, PageHeaderComponent],
  providers: [GameDraft],
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="Jogos" [parent]="{ label: draft.saved()?.title ?? code(), link: '/jogos' }" [page]="current().label">
        @if (draft.form() && hasImages()) {
          <button type="button" class="btn-ghost" title="Converte as imagens enviadas para WebP e reduz as grandes demais, para o jogo abrir mais rápido no celular" [disabled]="!!draft.compressing() || !!draft.fitting() || draft.busy()" (click)="draft.compressImages()">
            <svg [lucideIcon]="Shrink" class="h-4 w-4"></svg> @if (draft.compressing(); as state) { Compactando {{ state.done }} de {{ state.total }} } @else { Compactar imagens }</button>
        }
        @if (draft.saved(); as game) { <a class="btn-ghost" target="_blank" rel="noopener" [href]="game.playUrl"><svg [lucideIcon]="ExternalLink" class="h-4 w-4"></svg> Abrir no site</a> }</app-page-header>
      @if (draft.form()) {
        @switch (current().id) {
          @case ('visao-geral') { <app-game-overview /> } @case ('corrida') { <app-game-race /> } @case ('facil') { <app-game-easy /> } @case ('proporcoes') { <app-game-proportions /> } @case ('cenarios') { <app-game-scenes /> } @case ('paraquedas') { <app-game-gliders /> } @case ('elementais') { <app-game-elementals /> } @case ('personagens') { <app-game-characters /> }
          @case ('pontos') { <app-game-points /> } @case ('loja') { <app-game-shop /> } @case ('musicas') { <app-game-tracks /> } @case ('premios') { <app-game-prizes /> } @case ('efeitos') { <app-game-effects /> } @case ('posicao') { <app-game-placing /> } @case ('apoiadores') { <app-game-supporters /> }
          @case ('textos') { <app-game-texts /> } @case ('arquivos') { <app-game-files /> } @case ('telegram') { <app-game-telegram /> }
          @case ('segredo') { <app-game-secret [code]="draft.saved()!.code" /> }
          @case ('placares') { <app-game-groups [code]="draft.saved()!.code" /> }
          @case ('partidas') { <app-game-runs [code]="draft.saved()!.code" [waiting]="draft.saved()!.stats.inReview" (decided)="draft.refreshStats()" /> }
        }
        @if (draft.hasChanges()) {
          <div class="sticky bottom-4 z-10 panel p-3 flex flex-wrap items-center justify-end gap-3 shadow-xl"><span class="text-xs text-gray-400 mr-auto">Mudanças sem salvar, desta e das outras páginas do jogo.</span>
            <button type="button" class="btn-primary" [disabled]="draft.busy() || !!draft.compressing()" (click)="draft.save()">{{ draft.busy() ? 'Salvando...' : 'Salvar' }}</button></div>
        }
      } @else { <p class="p-8 text-center text-sm text-gray-500">{{ draft.loading() ? 'Carregando...' : 'Não foi possível carregar este jogo.' }}</p> }
    </div>`,
})
export class GamesPageComponent {
  readonly draft = inject(GameDraft);
  readonly code = input.required<string>();
  readonly page = input<string>();
  readonly current = computed(() => gamePage(this.page()));
  readonly ExternalLink = ExternalLink;
  readonly Shrink = Shrink;
  readonly hasImages = computed(() => ['arquivos', 'posicao', 'cenarios', 'paraquedas', 'personagens', 'elementais'].includes(this.current().id));

  constructor() { effect(() => { const code = this.code(); untracked(() => void this.draft.open(code)); }); }

  hasUnsavedChanges(): boolean { return this.draft.hasChanges(); }
  /** Sem devolver `false`: o Angular entenderia como um pedido para segurar a página, mesmo sem mudanças. */
  warnUnsaved(event: Event): void { if (this.hasUnsavedChanges()) event.preventDefault(); }
}
