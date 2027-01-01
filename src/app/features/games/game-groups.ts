import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft as ArrowLeft, LucideDynamicIcon, LucideRotateCcw as RotateCcw, LucideTrophy as Trophy } from '@lucide/angular';
import { GameGroup, GameGroupRanking, GamesService } from '../../core/api/generated';
import { confirmAction, request } from '../../shared/utils/feedback';
import { AvatarPipe, RelativeTimePipe } from '../../shared/utils/format';
import { GameReplayButtonComponent } from './game-replay-button';
import { groupKey, groupLabel } from './games';

/** O placar de cada grupo do Telegram: quem está na frente, a partida de cada um e o botão que recomeça. */
@Component({
  selector: 'app-game-groups',
  host: { class: 'block' },
  imports: [AvatarPipe, DatePipe, DecimalPipe, GameReplayButtonComponent, LucideDynamicIcon, RelativeTimePipe, RouterLink],
  template: `
    @if (open(); as group) {
      <div class="space-y-4">
        <button type="button" class="btn-ghost" (click)="close()"><svg [lucideIcon]="ArrowLeft" class="h-4 w-4"></svg> Todos os grupos</button>
        <section class="panel p-5 flex flex-wrap items-center gap-4">
          <div class="flex-1 min-w-56">
            <h2 class="text-lg font-bold text-white">{{ label(group) }}</h2>
            <p class="text-xs text-gray-400">{{ group.botName }} · {{ people(group.players) }} · {{ group.runs | number: '1.0-0' : 'pt-BR' }} {{ group.runs === 1 ? 'partida' : 'partidas' }}</p>
            @if (group.resetAt) { <p class="text-xs text-gray-500 mt-1">Zerado em {{ group.resetAt | date: "dd/MM/yy 'às' HH:mm" }} por {{ group.resetBy ?? 'alguém da equipe' }}. Só contam as partidas depois disso.</p> }
          </div>
          <a class="btn-ghost" [routerLink]="['/jogos', code(), 'partidas']" [queryParams]="{ grupo: key(group) }">Ver todas as partidas</a>
          <button type="button" class="btn-danger" [disabled]="busy() || !group.runs" (click)="reset(group)"><svg [lucideIcon]="RotateCcw" class="h-4 w-4"></svg> Zerar placar</button>
        </section>
        <div class="flex gap-2" role="group" aria-label="Período">
          @for (item of periods; track item.id) { <button type="button" [class]="period() === item.id ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="period() === item.id" (click)="show(group, item.id)">{{ item.label }}</button> }
        </div>
        <ol class="panel divide-y divide-gray-800/50">
          @for (entry of ranking()?.entries ?? []; track entry.run.id) {
            <li class="p-4 flex flex-wrap items-center gap-3">
              <span class="w-10 text-center font-bold" [class]="entry.position && entry.position <= 3 ? 'text-amber-300' : 'text-gray-400'">{{ entry.position ? entry.position + 'º' : '–' }}</span>
              <img [src]="entry.run.user | avatar" alt="" class="h-9 w-9 rounded-full object-cover">
              <div class="flex-1 min-w-40">
                <p class="text-sm font-bold text-gray-100"><a class="hover:text-purple-300" [routerLink]="['/members', entry.run.user.id]">{{ entry.run.user.name }}</a>
                  @if (!entry.position) { <span class="badge ml-1 bg-white/5 text-gray-400" title="A pessoa escolheu não aparecer nos rankings. O grupo não a vê.">Não aparece no grupo</span> }</p>
                <p class="text-xs text-gray-400">{{ entry.run.metres | number: '1.0-0' : 'pt-BR' }} m · {{ entry.run.finishedAt | date: "dd/MM/yy 'às' HH:mm" }}</p>
              </div>
              <b class="text-gray-100">{{ entry.run.score | number: '1.0-0' : 'pt-BR' }}</b>
              <app-game-replay-button [code]="code()" [run]="entry.run" />
            </li>
          } @empty { <li class="p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : period() === 'week' ? 'Ninguém marcou placar nesta semana.' : 'Ninguém marcou placar ainda.' }}</li> }
        </ol>
        @if ((ranking()?.entries?.length ?? 0) >= 100) { <p class="text-xs text-gray-500">Aqui aparecem os 100 primeiros.</p> }
      </div>
    } @else {
      <div class="space-y-4">
        <p class="text-sm text-gray-400 max-w-3xl">Cada grupo do Telegram tem o seu placar. Abra um para ver as posições, assistir à melhor partida de cada pessoa ou zerar.</p>
        <input type="search" class="field max-w-md" aria-label="Buscar grupo" placeholder="Nome do grupo" [value]="search()" (input)="search.set($any($event.target).value)">
        <ul class="grid gap-3 md:grid-cols-2">
          @for (group of shown(); track key(group)) {
            <li><button type="button" class="panel w-full p-4 flex items-center gap-4 text-left transition-colors hover:border-purple-500/40" (click)="show(group, 'all')">
              <svg [lucideIcon]="Trophy" class="h-5 w-5 shrink-0 text-amber-300"></svg>
              <span class="flex-1 min-w-0"><b class="block truncate text-sm text-gray-100">{{ label(group) }}</b>
                <span class="block text-xs text-gray-400">{{ group.botName }} · {{ people(group.players) }}@if (group.lastRunAt) { · {{ group.lastRunAt | relativeTime }} }</span></span>
              <span class="text-right shrink-0"><b class="block text-gray-100">{{ group.bestScore === null ? '–' : (group.bestScore | number: '1.0-0' : 'pt-BR') }}</b><span class="text-xs text-gray-500">recorde</span></span>
            </button></li>
          } @empty { <li class="panel p-10 text-center text-sm text-gray-500 md:col-span-2">{{ loading() ? 'Carregando...' : groups() === null ? 'Não foi possível carregar os grupos.' : search() ? 'Nenhum grupo com esse nome.' : 'Ninguém abriu o jogo em um grupo ainda.' }}</li> }
        </ul>
      </div>
    }`,
})
export class GameGroupsComponent implements OnInit {
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  readonly groups = signal<GameGroup[] | null>(null);
  readonly open = signal<GameGroup | null>(null);
  readonly ranking = signal<GameGroupRanking | null>(null);
  readonly period = signal<'all' | 'week'>('all');
  readonly search = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly shown = computed(() => { const text = this.search().trim().toLowerCase(); return (this.groups() ?? []).filter((group) => groupLabel(group).toLowerCase().includes(text)); });
  readonly periods = [{ id: 'all', label: 'Geral' }, { id: 'week', label: 'Esta semana' }] as const;
  readonly key = groupKey;
  readonly label = groupLabel;
  readonly ArrowLeft = ArrowLeft;
  readonly RotateCcw = RotateCcw;
  readonly Trophy = Trophy;

  ngOnInit() { void this.load(); }

  people(total: number): string { return total === 1 ? '1 pessoa' : `${total.toLocaleString('pt-BR')} pessoas`; }

  async load() {
    this.loading.set(true);
    const groups = await request(this.api.listGameGroups(this.code()));
    if (groups) this.groups.set(groups);
    this.loading.set(false);
  }

  async show(group: GameGroup, period: 'all' | 'week') {
    this.open.set(group);
    this.period.set(period);
    this.ranking.set(null);
    this.loading.set(true);
    const ranking = await request(this.api.getGameGroupRanking(this.code(), group.botId, group.chatInstance, period));
    // Quem trocou de grupo ou de período enquanto este carregava já espera outro.
    const now = this.open();
    if (!now || groupKey(now) !== groupKey(group) || this.period() !== period) return;
    if (ranking) { this.ranking.set(ranking); this.open.set(ranking.group); }
    this.loading.set(false);
  }

  close() { this.open.set(null); void this.load(); }

  async reset(group: GameGroup) {
    const text = `O placar recomeça do zero no painel, no jogo e no Telegram, e não dá para desfazer por aqui. Partidas, pontos, prêmios e o ranking geral de todos continuam como estão.`;
    if (!(await confirmAction(`Zerar o placar de ${groupLabel(group)}?`, text, 'Zerar placar'))) return;
    this.busy.set(true);
    const saved = await request(this.api.resetGameGroup(this.code(), group.botId, group.chatInstance), 'Placar zerado. O Telegram é atualizado em seguida.');
    this.busy.set(false);
    if (saved) await this.show(saved, this.period());
  }
}
