import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { GameDevice, GameGroup, GameReviewItem, GamePlayerUpdate, GameRun, GameRunOrigin, GameRunPage, GameRunStatus, GamesService } from '../../core/api/generated';
import { confirmAction, promptText, request } from '../../shared/utils/feedback';
import { AvatarPipe } from '../../shared/utils/format';
import { FortcardsPagerComponent } from '../bots/fortcards/pager';
import { GamePlatformComponent } from './game-platform';
import { GameReplayButtonComponent } from './game-replay-button';
import { duration, groupKey, groupLabel, groupOfKey, orientationOf, readingText, REASONS, RUN_STATUS, scoreNotes } from './games';

const PAGE_SIZE = 20;

/** Todas as partidas terminadas: assistir, e decidir sobre as que a conferência recusou ou segurou. */
@Component({
  selector: 'app-game-runs',
  host: { class: 'block' },
  imports: [AvatarPipe, DatePipe, DecimalPipe, FormsModule, FortcardsPagerComponent, GamePlatformComponent, GameReplayButtonComponent, RouterLink],
  template: `
    <div class="space-y-4">
      <p class="text-sm text-gray-400 max-w-3xl">A API refaz cada partida com os toques que a pessoa deu e só paga o placar que ela mesma calcula. O que é <b class="text-red-300">prova</b> já chega recusado; o que é só <b class="text-amber-300">suspeita</b> espera a sua decisão, com os pontos guardados. Assista à partida antes de decidir.</p>
      <form class="flex flex-wrap gap-2 max-w-6xl" (ngSubmit)="load(1)">
        <select name="status" class="field !w-48" aria-label="Situação" [(ngModel)]="status" (ngModelChange)="load(1)"><option value="review">Esperando decisão</option><option value="rejected">Recusadas</option><option value="approved">Aprovadas</option><option value="">Todas</option></select>
        <select name="group" class="field !w-56" aria-label="Onde foi jogada" [(ngModel)]="group" (ngModelChange)="load(1)"><option value="">Site e Telegram</option><option value="site">Só no site</option><option value="telegram">Só no Telegram</option>@for (item of telegramGroups(); track key(item)) { <option [value]="key(item)">{{ label(item) }}{{ isRepeated(item) ? ' (' + item.botName + ')' : '' }}</option> }</select>
        <select name="device" class="field !w-44" aria-label="Aparelho" [(ngModel)]="device" (ngModelChange)="load(1)"><option value="">Todo aparelho</option><option value="mobile">Celular</option><option value="desktop">Computador</option></select>
        <select name="sort" class="field !w-44" aria-label="Ordem" [(ngModel)]="sort" (ngModelChange)="load(1)"><option value="recent">Mais recentes</option><option value="score">Maior placar</option></select>
        <input name="search" class="field !w-auto flex-1 min-w-48" type="search" aria-label="Buscar pessoa" placeholder="Nome ou @usuário" [(ngModel)]="search"><button type="submit" class="btn-ghost">Buscar</button></form>
      <ul class="space-y-3">
        @for (run of runs()?.items ?? []; track run.id) {
          <li class="panel p-4 flex flex-wrap items-start gap-4">
            <img [src]="run.user | avatar" alt="" class="h-10 w-10 rounded-full object-cover">
            <div class="flex-1 min-w-64 space-y-2">
              <p class="font-bold text-gray-100"><a class="hover:text-purple-300" [routerLink]="['/members', run.user.id]">{{ run.user.name }}</a> <span class="badge ml-1" [class]="states[run.status].badge">{{ states[run.status].label }}</span>@if (run.isBlocked) { <span class="badge ml-1 bg-red-500/10 text-red-400">Bloqueado nos jogos</span> }@if (run.isEasy) { <span class="badge ml-1 bg-sky-500/10 text-sky-300">Modo fácil</span> }@if (!run.isRanked) { <span class="badge ml-1 bg-white/5 text-gray-300" title="Jogada no Telegram do computador: vale pontos e missões, e não entra no ranking do grupo.">Fora do ranking</span> }@if (turned(run); as screen) { @if (screen.isOdd) { <span class="badge ml-1 bg-red-500/10 text-red-300" title="Com a tela deitada aparece mais da pista. Assista e, se for o caso, recuse.">{{ screen.label }}</span> } }@if (run.isReduced) { <span class="badge ml-1 bg-amber-500/10 text-amber-300" title="As partidas valem só uma parte, e a pessoa não é avisada.">Pontos reduzidos</span> }</p>
              <p class="text-xs text-gray-400"><app-game-platform class="mr-1" [run]="run" /> <b class="text-gray-200">{{ run.score | number: '1.0-0' : 'pt-BR' }}</b> no placar@for (note of notes(run); track note.text) { <span [class]="note.isLie ? 'text-red-300' : ''"> ({{ note.text }})</span> } · {{ run.metres | number: '1.0-0' : 'pt-BR' }} m · {{ time(run.ticks) }} · vale {{ run.points }} {{ run.points === 1 ? 'ponto' : 'pontos' }} · {{ run.finishedAt | date: "dd/MM/yy 'às' HH:mm" }} · {{ run.origin === 'site' ? 'no site' : run.groupName ? 'no Telegram, em ' + run.groupName : 'no Telegram' }}</p>
              @for (item of run.reasons; track item.reason) { <p class="text-xs text-gray-300"><span class="badge mr-1" [class]="toneOf(item)">{{ reasons[item.reason].label }}</span>{{ item.detail }}</p> }
              @if (run.reading; as reading) { <p class="text-xs text-gray-500" title="Um robô simples passa de 80% dos pulos. É só um sinal: assista antes de decidir.">Toques: {{ readingOf(reading) }}.</p> }
              @if (run.decidedAt) { <p class="text-xs text-gray-500">Decidida por {{ run.author ?? 'alguém da equipe' }} em {{ run.decidedAt | date: "dd/MM/yy 'às' HH:mm" }}@if (run.note) { : {{ run.note }} }</p> }
            </div>
            <div class="flex flex-wrap gap-2">
              <app-game-replay-button class="self-center" [code]="run.game" [run]="run" />
              @if (run.status !== 'approved') { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="decide(run, 'approve')">Aprovar</button> }
              @if (run.status !== 'rejected') { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="decide(run, 'reject')">Recusar</button> }
              <button type="button" class="btn-ghost" [disabled]="busy()" (click)="reduce(run)">{{ run.isReduced ? 'Voltar pontos ao normal' : 'Reduzir pontos' }}</button>
              <button type="button" class="btn-ghost" [disabled]="busy()" (click)="setEasy(run)">{{ run.isEasyPlayer ? 'Tirar do modo fácil' : 'Pôr no modo fácil' }}</button>
              <button type="button" [class]="run.isBlocked ? 'btn-ghost' : 'btn-danger'" [disabled]="busy()" (click)="block(run)">{{ run.isBlocked ? 'Desbloquear' : 'Bloquear' }}</button>
            </div>
          </li>
        } @empty { <li class="panel p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : status === 'review' ? 'Nenhuma partida esperando decisão.' : 'Nenhuma partida aqui.' }}</li> }
      </ul>
      <app-fortcards-pager [page]="page()" [total]="runs()?.total ?? 0" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
    </div>`,
})
export class GameRunsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  /** Quantas esperam decisão: sem nenhuma, a página abre com todas. */
  readonly waiting = input(0);
  /** Uma decisão muda quantas partidas esperam. */
  readonly decided = output<void>();
  readonly runs = signal<GameRunPage | null>(null);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly groups = signal<GameGroup[]>([]);
  /** O site já tem a opção dele. */
  readonly telegramGroups = computed(() => this.groups().filter(({ kind }) => kind === 'group'));
  status: GameRunStatus | '' = 'review';
  device: GameDevice | '' = '';
  search = '';
  group = '';
  sort: 'recent' | 'score' = 'recent';
  readonly pageSize = PAGE_SIZE;
  readonly states = RUN_STATUS;
  readonly reasons = REASONS;
  readonly time = duration;
  readonly notes = scoreNotes;
  readonly turned = orientationOf;
  readonly readingOf = readingText;
  readonly key = groupKey;
  readonly label = groupLabel;

  ngOnInit() {
    this.group = this.route.snapshot.queryParamMap.get('grupo') ?? '';
    const place = groupOfKey(this.group);
    if (place?.chatInstance === 'site') this.group = 'site';
    if (this.group || !this.waiting()) this.status = '';
    void this.load(1);
    void request(this.api.listGameGroups(this.code())).then((groups) => { if (groups) this.groups.set(groups); });
  }

  /** Dois bots no mesmo grupo têm um placar cada. */
  isRepeated({ chatId }: GameGroup): boolean { return this.telegramGroups().filter((item) => item.chatId === chatId).length > 1; }

  toneOf({ reason }: GameReviewItem): string { return REASONS[reason].isProof ? 'bg-red-500/10 text-red-300' : 'bg-amber-500/10 text-amber-300'; }

  async load(page: number) {
    this.loading.set(true);
    const place = groupOfKey(this.group);
    const origin = this.group === 'site' || this.group === 'telegram' ? this.group as GameRunOrigin : undefined;
    const result = await request(this.api.listGameRuns(this.status || undefined, this.search.trim() || undefined, page, PAGE_SIZE, this.code(), place?.botId, place?.chatInstance, this.sort, origin, this.device || undefined));
    this.loading.set(false);
    if (result) { this.runs.set(result); this.page.set(page); }
  }

  async decide(run: GameRun, action: 'approve' | 'reject') {
    const isApproval = action === 'approve';
    const points = `${run.points} ${run.points === 1 ? 'ponto' : 'pontos'}`;
    const label = isApproval ? `${run.user.name} recebe ${points}.` : run.status === 'approved' ? `${points} saem do saldo de ${run.user.name}.` : 'Os pontos não são pagos.';
    const note = await promptText(isApproval ? 'Aprovar a partida?' : 'Recusar a partida?', { label, placeholder: 'Motivo (opcional)', confirm: isApproval ? 'Aprovar' : 'Recusar', required: false, maxLength: 300 });
    if (note === null) return;
    this.busy.set(true);
    const saved = await request(this.api.decideGameRun(run.id, { action, note: note || null }), isApproval ? 'Partida aprovada.' : 'Partida recusada.');
    this.busy.set(false);
    if (saved) { await this.load(this.page()); this.decided.emit(); }
  }

  async block(run: GameRun) {
    const isBlocked = !run.isBlocked;
    if (isBlocked && !(await confirmAction(`Bloquear ${run.user.name} nos jogos?`, 'A pessoa não joga valendo pontos nem troca os que já tem. O resto da conta continua igual.', 'Bloquear'))) return;
    await this.update(run, { isBlocked }, isBlocked ? 'Pessoa bloqueada nos jogos.' : 'Pessoa desbloqueada.');
  }

  /** A pessoa continua jogando e não é avisada. Por quanto se multiplica fica em Central de pontos. */
  async reduce(run: GameRun) {
    const isReduced = !run.isReduced;
    const text = 'A pessoa continua jogando e não é avisada. O placar e os pontos das partidas que terminarem de agora em diante valem só a parte definida em Pontos reduzidos, na Central de pontos. As partidas que já terminaram não mudam: recuse as que não devem valer.';
    if (isReduced && !(await confirmAction(`Reduzir os pontos de ${run.user.name}?`, text, 'Reduzir pontos'))) return;
    await this.update(run, { isReduced }, isReduced ? 'As próximas partidas valem só uma parte.' : 'As próximas partidas voltam a valer tudo.');
  }

  /** A lista completa fica na página Modo fácil. */
  async setEasy(run: GameRun) {
    const isEasyPlayer = !run.isEasyPlayer;
    if (isEasyPlayer && !(await confirmAction(`Pôr ${run.user.name} no modo fácil?`, 'As próximas corridas usam a pista e as recompensas da página Modo fácil. As que já terminaram não mudam.', 'Pôr no modo fácil', false))) return;
    this.busy.set(true);
    const saved = await request(isEasyPlayer ? this.api.addGameEasyPlayers(run.game, { people: [run.user.id] }) : this.api.removeGameEasyPlayer(run.game, run.user.id), isEasyPlayer ? 'Pronto. Vale na próxima corrida.' : 'A próxima corrida já é a normal.');
    this.busy.set(false);
    if (saved) this.runs.update((page) => page && { ...page, items: page.items.map((item) => item.user.id === run.user.id ? { ...item, isEasyPlayer } : item) });
  }

  private async update(run: GameRun, change: GamePlayerUpdate, message: string) {
    this.busy.set(true);
    const saved = await request(this.api.updateGamePlayer(run.user.id, change), message);
    this.busy.set(false);
    if (saved) this.runs.update((page) => page && { ...page, items: page.items.map((item) => item.user.id === saved.userId ? { ...item, isBlocked: saved.isBlocked, isReduced: saved.isReduced } : item) });
  }
}
