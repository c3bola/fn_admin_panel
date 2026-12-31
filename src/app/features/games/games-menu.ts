import { inject, Injectable, signal } from '@angular/core';
import { GameListItem, GamesService } from '../../core/api/generated';
import { request } from '../../shared/utils/feedback';

/** Os jogos que existem, para o menu e para a lista. Um jogo novo aparece nos dois sem mudar nada aqui. */
@Injectable({ providedIn: 'root' })
export class GamesMenu {
  private readonly api = inject(GamesService);
  readonly games = signal<GameListItem[] | null>(null);
  private loading: Promise<void> | null = null;

  load(): Promise<void> { return this.games() ? Promise.resolve() : this.refresh(); }
  refresh(): Promise<void> {
    this.loading ??= request(this.api.listGames()).then((games) => { if (games) this.games.set(games); }).finally(() => { this.loading = null; });
    return this.loading;
  }
  /** Depois de salvar, o nome e a capa novos já aparecem no menu. */
  update(code: string, changes: Partial<GameListItem>) { this.games.update((games) => games && games.map((game) => game.code === code ? { ...game, ...changes } : game)); }
}
