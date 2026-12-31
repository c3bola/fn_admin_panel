import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { AssetUrlPipe } from '../../shared/utils/format';
import { GamesMenu } from './games-menu';

/** Todos os jogos. Cada um tem as próprias páginas, em `/jogos/<código>/<página>`. */
@Component({
  selector: 'app-games-list-page',
  imports: [AssetUrlPipe, PageHeaderComponent, RouterLink],
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="Jogos" page="Todos os jogos" />
      <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">
        @for (game of menu.games(); track game.code) {
          <article class="panel overflow-hidden">
            <a [routerLink]="['/jogos', game.code, 'visao-geral']" [attr.aria-label]="'Configurar ' + game.title"><img [src]="game.imageUrl | assetUrl" alt="" class="w-full aspect-video object-cover"></a>
            <div class="p-5 space-y-4">
              <div class="flex items-center gap-2"><h2 class="font-bold text-gray-100 flex-1 min-w-0 truncate">{{ game.title }}</h2>
                <span class="badge" [class]="game.isEnabled ? 'bg-green-500/10 text-green-400' : 'bg-gray-700/40 text-gray-400'">{{ game.isEnabled ? 'Aberto' : 'Só a equipe' }}</span></div>
              <div class="flex flex-wrap gap-2"><a class="btn-primary" [routerLink]="['/jogos', game.code, 'visao-geral']">Configurar</a>
                @if (game.inReview) { <a class="btn-ghost" [routerLink]="['/jogos', game.code, 'partidas']">{{ game.inReview }} {{ game.inReview === 1 ? 'partida suspeita' : 'partidas suspeitas' }}</a> }</div>
            </div>
          </article>
        } @empty { <p class="text-sm text-gray-500">{{ menu.games() ? 'Nenhum jogo cadastrado.' : 'Carregando...' }}</p> }
      </div>
    </div>`,
})
export class GamesListPageComponent {
  readonly menu = inject(GamesMenu);
  constructor() { void this.menu.refresh(); }
}
