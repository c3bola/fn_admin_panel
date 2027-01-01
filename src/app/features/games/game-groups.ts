import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft as ArrowLeft, LucideDynamicIcon, LucideGlobe as Globe, LucideHistory as History, LucideRotateCcw as RotateCcw, LucideTrophy as Trophy, LucideUndo2 as Undo } from '@lucide/angular';
import { GameGroup, GameGroupEntry, GameGroupSchedule, GameGroupSeason, GamesService } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request } from '../../shared/utils/feedback';
import { AvatarPipe, RelativeTimePipe } from '../../shared/utils/format';
import { GameDraft } from './game-draft';
import { GameGroupScheduleComponent } from './game-group-schedule';
import { GamePlatformComponent } from './game-platform';
import { GameReplayButtonComponent } from './game-replay-button';
import { GameSeasonsComponent } from './game-seasons';
import { groupKey, groupLabel, scheduleText } from './games';

type View = 'all' | 'week' | 'history' | 'schedule';

/** O placar do site e o de cada grupo do Telegram: quem está na frente, a partida de cada um, o botão que recomeça, o histórico e o reinício automático. */
@Component({
  selector: 'app-game-groups',
  host: { class: 'block' },
  imports: [AvatarPipe, DatePipe, DecimalPipe, GameGroupScheduleComponent, GamePlatformComponent, GameReplayButtonComponent, GameSeasonsComponent, LucideDynamicIcon, ModalComponent, NgTemplateOutlet, RelativeTimePipe, RouterLink, ToggleComponent],
  template: `
    @if (open(); as group) {
      <div class="space-y-4">
        <button type="button" class="btn-ghost" (click)="close()"><svg [lucideIcon]="ArrowLeft" class="h-4 w-4"></svg> Todos os placares</button>
        <section class="panel p-5 flex flex-wrap items-center gap-4">
          <div class="flex-1 min-w-56">
            <h2 class="text-lg font-bold text-white">{{ label(group) }}</h2>
            <p class="text-xs text-gray-400">{{ origin(group) }} · {{ people(group.players) }} · {{ runs(group.runs) }}</p>
            @if (group.resetAt) { <p class="text-xs text-gray-500 mt-1">Zerado em {{ group.resetAt | date: "dd/MM/yy 'às' HH:mm" }} {{ group.isAutomaticReset ? 'pelo reinício automático' : 'por ' + (group.resetBy ?? 'alguém da equipe') }}.
              {{ group.restoredAt ? 'Um placar anterior foi restaurado em ' + (group.restoredAt | date: "dd/MM/yy 'às' HH:mm") + ' e conta junto.' : 'Só contam as partidas depois disso.' }}</p> }
            @if (group.nextResetAt) { <p class="text-xs text-gray-500 mt-1">Zera sozinho em {{ group.nextResetAt | date: "dd/MM/yy 'às' HH:mm" }}.</p> }
          </div>
          <a class="btn-ghost" [routerLink]="['/jogos', code(), 'partidas']" [queryParams]="{ grupo: key(group) }">Ver todas as partidas</a>
          <button type="button" class="btn-danger" [disabled]="busy() || !group.runs" (click)="reset(group)"><svg [lucideIcon]="RotateCcw" class="h-4 w-4"></svg> Zerar placar</button>
        </section>
        <div class="flex flex-wrap gap-2" role="group" aria-label="O que ver">
          @for (item of views; track item.id) { <button type="button" [class]="view() === item.id ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="view() === item.id" (click)="show(group, item.id)">{{ item.label }}{{ item.id === 'history' && group.historyCount ? ' (' + group.historyCount + ')' : '' }}</button> }
        </div>
        @switch (view()) {
          @case ('schedule') {
            <section class="panel p-5"><h3 class="panel-title mb-4">Reinício automático {{ group.kind === 'site' ? 'do site' : 'deste grupo' }}</h3>
              <app-game-group-schedule [schedule]="group.schedule" [isGroup]="true" [hasOwn]="group.hasOwnSchedule" [next]="group.nextResetAt" [busy]="busy()" (saved)="saveSchedule(group, $event)" />
              <p class="text-xs text-gray-500 mt-3">A cada reinício, o placar que termina vai para o histórico por 30 dias.</p></section>
          }
          @case ('history') {
            @if (season(); as item) {
              <section class="panel p-5 flex flex-wrap items-center gap-3">
                <div class="flex-1 min-w-56"><h3 class="text-sm font-bold text-white">{{ period(item) }}</h3><p class="text-xs text-gray-400">{{ people(item.players) }} · {{ runs(item.runs) }} · fica até {{ item.expiresAt | date: 'dd/MM/yy' }}</p></div>
                <button type="button" class="btn-ghost" (click)="season.set(null)">Voltar ao histórico</button>
                <button type="button" class="btn-primary" [disabled]="busy()" (click)="askRestore(item)"><svg [lucideIcon]="Undo" class="h-4 w-4"></svg> Restaurar</button>
              </section>
              <ng-container [ngTemplateOutlet]="board" [ngTemplateOutletContext]="{ $implicit: entries(), empty: 'Nenhuma partida deste placar vale mais.' }" />
            } @else {
              <ul class="panel divide-y divide-gray-800/50">
                @for (item of history() ?? []; track item.id) {
                  <li class="p-4 flex flex-wrap items-center gap-3">
                    <svg [lucideIcon]="History" class="h-5 w-5 shrink-0 text-gray-500"></svg>
                    <div class="flex-1 min-w-56"><p class="text-sm font-bold text-gray-100">{{ period(item) }}</p>
                      <p class="text-xs text-gray-400">{{ people(item.players) }} · {{ runs(item.runs) }}@if (item.leader) { · 1º lugar: {{ item.leader }} }@if (item.bestScore !== null) { · recorde {{ item.bestScore | number: '1.0-0' : 'pt-BR' }} }</p>
                      <p class="text-xs text-gray-500">{{ item.isAutomatic ? 'Reinício automático' : 'Zerado por ' + (item.author ?? 'alguém da equipe') }} · fica até {{ item.expiresAt | date: 'dd/MM/yy' }}</p></div>
                    <button type="button" class="btn-ghost" (click)="openSeason(group, item)">Ver placar</button>
                    <button type="button" class="btn-ghost" [disabled]="busy()" (click)="askRestore(item)"><svg [lucideIcon]="Undo" class="h-4 w-4"></svg> Restaurar</button>
                  </li>
                } @empty { <li class="p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : history() === null ? 'Não foi possível carregar o histórico.' : 'Nenhum placar guardado. Quando este for zerado, ele fica aqui por 30 dias.' }}</li> }
              </ul>
            }
          }
          @default {
            <ng-container [ngTemplateOutlet]="board" [ngTemplateOutletContext]="{ $implicit: entries(), empty: view() === 'week' ? 'Ninguém marcou placar nesta semana.' : 'Ninguém marcou placar ainda.' }" />
          }
        }
      </div>
    } @else {
      <div class="space-y-4">
        <p class="text-sm text-gray-400 max-w-3xl">O site e cada grupo do Telegram têm o seu placar: no do site só contam as partidas do site, e no de um grupo, as abertas nele. Abra um para ver as posições, assistir à melhor partida de cada pessoa, zerar ou restaurar um placar antigo. Quem joga no Telegram do computador {{ isPhoneOnly() ? 'não entra nos grupos' : 'também entra nos grupos' }}: isso muda em <a class="text-purple-300 hover:underline" routerLink="../telegram">Telegram</a>.</p>
        <app-game-seasons [code]="code()" [boards]="groups()?.length ?? 0" (changed)="load()" />
        @if (standard(); as schedule) {
          <section class="panel p-5"><h2 class="panel-title">Reinício automático</h2><p class="text-xs text-gray-500 mt-1 mb-4">É o padrão do site e de todos os grupos. Cada um pode ter outro: abra-o e mude em “Reinício automático”.</p>
            <app-game-group-schedule [schedule]="schedule" [busy]="busy()" (saved)="saveStandard($event!)" /></section>
        }
        <input type="search" class="field max-w-md" aria-label="Buscar placar" placeholder="Nome do grupo" [value]="search()" (input)="search.set($any($event.target).value)">
        <ul class="grid gap-3 md:grid-cols-2">
          @for (group of shown(); track key(group)) {
            <li><button type="button" class="panel w-full p-4 flex items-center gap-4 text-left transition-colors hover:border-purple-500/40" (click)="show(group, 'all')">
              <svg [lucideIcon]="group.kind === 'site' ? Globe : Trophy" class="h-5 w-5 shrink-0" [class]="group.kind === 'site' ? 'text-purple-300' : 'text-amber-300'"></svg>
              <span class="flex-1 min-w-0"><b class="block truncate text-sm text-gray-100">{{ label(group) }}</b>
                <span class="block text-xs text-gray-400">{{ origin(group) }} · {{ people(group.players) }}@if (group.lastRunAt) { · {{ group.lastRunAt | relativeTime }} }</span>
                @if (group.hasOwnSchedule) { <span class="block text-xs text-gray-500">Reinício próprio: {{ scheduleText(group.schedule) }}</span> }</span>
              <span class="text-right shrink-0"><b class="block text-gray-100">{{ group.bestScore === null ? '–' : (group.bestScore | number: '1.0-0' : 'pt-BR') }}</b><span class="text-xs text-gray-500">recorde</span></span>
            </button></li>
          } @empty { <li class="panel p-10 text-center text-sm text-gray-500 md:col-span-2">{{ loading() ? 'Carregando...' : groups() === null ? 'Não foi possível carregar os grupos.' : search() ? 'Nenhum grupo com esse nome.' : 'Ninguém abriu o jogo em um grupo ainda.' }}</li> }
        </ul>
      </div>
    }

    <ng-template #board let-list let-empty="empty">
      <ol class="panel divide-y divide-gray-800/50">
        @for (entry of list; track entry.run.id) {
          <li class="p-4 flex flex-wrap items-center gap-3">
            <span class="w-10 text-center font-bold" [class]="entry.position && entry.position <= 3 ? 'text-amber-300' : 'text-gray-400'">{{ entry.position ? entry.position + 'º' : '–' }}</span>
            <img [src]="entry.run.user | avatar" alt="" class="h-9 w-9 rounded-full object-cover">
            <div class="flex-1 min-w-40">
              <p class="text-sm font-bold text-gray-100"><a class="hover:text-purple-300" [routerLink]="['/members', entry.run.user.id]">{{ entry.run.user.name }}</a>
                @if (!entry.position) { <span class="badge ml-1 bg-white/5 text-gray-400" title="A pessoa escolheu não aparecer nos rankings. Os outros não a veem.">Não aparece no ranking</span> }</p>
              <p class="text-xs text-gray-400"><app-game-platform class="mr-1" [run]="entry.run" /> {{ entry.run.metres | number: '1.0-0' : 'pt-BR' }} m · {{ entry.run.finishedAt | date: "dd/MM/yy 'às' HH:mm" }}</p>
            </div>
            <b class="text-gray-100">{{ entry.run.score | number: '1.0-0' : 'pt-BR' }}</b>
            <app-game-replay-button [code]="code()" [run]="entry.run" />
          </li>
        } @empty { <li class="p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : empty }}</li> }
      </ol>
      @if (list.length >= 100) { <p class="text-xs text-gray-500">Aqui aparecem os 100 primeiros.</p> }
    </ng-template>

    @if (restoring(); as item) {
      <app-modal heading="Restaurar este placar?" [subtitle]="period(item)" width="max-w-lg" (closed)="restoring.set(null)">
        <div class="space-y-4 text-sm text-gray-300">
          <p>As partidas dele voltam a contar junto com as do placar atual, e cada pessoa fica com a melhor. Ele sai do histórico. Os outros placares guardados não mudam.</p>
          @if (open()?.kind !== 'site') { <div class="flex items-start justify-between gap-4"><span>Atualizar já o placar do Telegram<small class="block text-xs text-gray-500 mt-1">O Telegram pode avisar no grupo o placar de cada pessoa que volta: até {{ people(item.players) }}. Desligado, o de cada uma só muda lá quando ela jogar de novo. No jogo e no painel, a volta é na hora.</small></span>
            <app-toggle label="Atualizar já o placar do Telegram" [checked]="updatesTelegram()" (checkedChange)="updatesTelegram.set($event)" /></div> }
        </div>
        <div footer class="flex justify-end gap-3"><button type="button" class="btn-ghost" (click)="restoring.set(null)">Cancelar</button>
          <button type="button" class="btn-primary" [disabled]="busy()" (click)="restore(item)">{{ busy() ? 'Restaurando...' : 'Restaurar' }}</button></div>
      </app-modal>
    }`,
})
export class GameGroupsComponent implements OnInit {
  private readonly api = inject(GamesService);
  private readonly draft = inject(GameDraft);
  readonly isPhoneOnly = computed(() => (this.draft.saved()?.config.ranking?.groupDevice ?? 'mobile') === 'mobile');
  readonly code = input.required<string>();
  readonly groups = signal<GameGroup[] | null>(null);
  readonly standard = signal<GameGroupSchedule | null>(null);
  readonly open = signal<GameGroup | null>(null);
  readonly entries = signal<GameGroupEntry[]>([]);
  readonly history = signal<GameGroupSeason[] | null>(null);
  readonly season = signal<GameGroupSeason | null>(null);
  readonly restoring = signal<GameGroupSeason | null>(null);
  /** Desligado: a volta de um placar não deve encher o grupo de avisos sem a equipe querer. */
  readonly updatesTelegram = signal(false);
  readonly view = signal<View>('all');
  readonly search = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly shown = computed(() => { const text = this.search().trim().toLowerCase(); return (this.groups() ?? []).filter((group) => groupLabel(group).toLowerCase().includes(text)); });
  readonly views = [{ id: 'all', label: 'Geral' }, { id: 'week', label: 'Esta semana' }, { id: 'history', label: 'Histórico' }, { id: 'schedule', label: 'Reinício automático' }] as const;
  readonly key = groupKey;
  readonly label = groupLabel;
  readonly scheduleText = scheduleText;
  readonly ArrowLeft = ArrowLeft;
  readonly Globe = Globe;
  readonly History = History;
  readonly RotateCcw = RotateCcw;
  readonly Trophy = Trophy;
  readonly Undo = Undo;
  /** Quem trocou de grupo ou de aba enquanto algo carregava já espera outra coisa. */
  private turn = 0;

  ngOnInit() { void this.load(); }

  origin({ kind, botName }: GameGroup): string { return kind === 'site' ? 'Elementário' : botName; }
  people(total: number): string { return total === 1 ? '1 pessoa' : `${total.toLocaleString('pt-BR')} pessoas`; }
  runs(total: number): string { return total === 1 ? '1 partida' : `${total.toLocaleString('pt-BR')} partidas`; }
  period({ startedAt, endedAt }: GameGroupSeason): string {
    const day = (value: string) => new Date(value).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
    return startedAt ? `De ${day(startedAt)} a ${day(endedAt)}` : `Do começo até ${day(endedAt)}`;
  }

  async load() {
    this.loading.set(true);
    const [groups, standard] = await Promise.all([request(this.api.listGameGroups(this.code())), request(this.api.getGameGroupSchedule(this.code()))]);
    if (groups) this.groups.set(groups);
    if (standard) this.standard.set(standard);
    this.loading.set(false);
  }

  async show(group: GameGroup, view: View) {
    const turn = ++this.turn;
    this.open.set(group);
    this.view.set(view);
    this.entries.set([]);
    this.season.set(null);
    if (view === 'schedule') { this.loading.set(false); return; }
    this.loading.set(true);
    if (view === 'history') {
      this.history.set(null);
      const history = await request(this.api.listGameGroupHistory(this.code(), group.botId, group.chatInstance));
      if (turn !== this.turn) return;
      if (history) this.history.set(history);
    } else {
      const ranking = await request(this.api.getGameGroupRanking(this.code(), group.botId, group.chatInstance, view));
      if (turn !== this.turn) return;
      if (ranking) { this.entries.set(ranking.entries); this.open.set(ranking.group); }
    }
    this.loading.set(false);
  }

  async openSeason(group: GameGroup, season: GameGroupSeason) {
    const turn = ++this.turn;
    this.entries.set([]);
    this.season.set(season);
    this.loading.set(true);
    const found = await request(this.api.getGameGroupSeason(this.code(), group.botId, group.chatInstance, season.id));
    if (turn !== this.turn) return;
    if (found) this.entries.set(found.entries);
    this.loading.set(false);
  }

  close() { this.turn++; this.open.set(null); void this.load(); }

  async reset(group: GameGroup) {
    const where = group.kind === 'site' ? 'no site e no painel' : 'no grupo, no Telegram e no painel';
    const text = `O placar e os recordes daqui recomeçam do zero ${where}, e as partidas antigas saem também de “Todos os grupos”. Ficam os prêmios entregues, as compras, as missões, os personagens e os pontos da loja. Dá para restaurar por 30 dias. Para zerar o jogo inteiro, com ou sem os pontos, use “Nova temporada”.`;
    if (!(await confirmAction(`Zerar o placar de ${groupLabel(group)}?`, text, 'Zerar placar'))) return;
    this.busy.set(true);
    const saved = await request(this.api.resetGameGroup(this.code(), group.botId, group.chatInstance), group.kind === 'site' ? 'Placar zerado.' : 'Placar zerado. O Telegram é atualizado em seguida.');
    this.busy.set(false);
    if (saved) await this.show(saved, this.view());
  }

  askRestore(season: GameGroupSeason) { this.updatesTelegram.set(false); this.restoring.set(season); }

  async restore(season: GameGroupSeason) {
    const group = this.open();
    if (!group || this.busy()) return;
    this.busy.set(true);
    const saved = await request(this.api.restoreGameGroup(this.code(), group.botId, group.chatInstance, season.id, { updatesTelegram: this.updatesTelegram() }), 'Placar restaurado.');
    this.busy.set(false);
    this.restoring.set(null);
    await this.show(saved ?? group, saved ? 'all' : 'history');
  }

  async saveSchedule(group: GameGroup, schedule: GameGroupSchedule | null) {
    const { botId, chatInstance } = group;
    this.busy.set(true);
    const saved = await request(schedule ? this.api.setGameGroupSchedule(this.code(), botId, chatInstance, schedule) : this.api.clearGameGroupSchedule(this.code(), botId, chatInstance), 'Reinício automático salvo.');
    this.busy.set(false);
    if (saved) this.open.set(saved);
  }

  async saveStandard(schedule: GameGroupSchedule) {
    if (schedule.frequency !== 'none' && !(await confirmAction('Mudar o reinício de todos os placares?', `${capital(scheduleText(schedule))}, o placar do site e o de cada grupo sem escolha própria recomeça do zero. O que termina fica 30 dias no histórico.`, 'Salvar', false))) return;
    this.busy.set(true);
    const saved = await request(this.api.setDefaultGameGroupSchedule(this.code(), schedule), 'Reinício automático salvo.');
    this.busy.set(false);
    if (saved) { this.standard.set(saved); await this.load(); }
  }
}
const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);
