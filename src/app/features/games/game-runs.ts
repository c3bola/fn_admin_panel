import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucidePlay as Play } from '@lucide/angular';
import { GameReviewItem, GameRun, GameRunPage, GameRunStatus, GamesService } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { confirmAction, promptText, request } from '../../shared/utils/feedback';
import { AvatarPipe } from '../../shared/utils/format';
import { FortcardsPagerComponent } from '../bots/fortcards/pager';
import { GamePreviewComponent } from './game-preview';
import { duration, PreviewOrder, REASONS, replayOrder, RUN_STATUS } from './games';

const PAGE_SIZE = 20;

/** As partidas que a conferência recusou ou segurou, com o motivo, e o que a equipe decide sobre elas. */
@Component({
  selector: 'app-game-runs',
  host: { class: 'block' },
  imports: [AvatarPipe, DatePipe, DecimalPipe, FormsModule, FortcardsPagerComponent, GamePreviewComponent, LucideDynamicIcon, ModalComponent, RouterLink],
  template: `
    <div class="space-y-4">
      <p class="text-sm text-gray-400 max-w-3xl">A API refaz cada partida com os toques que a pessoa deu e só paga o placar que ela mesma calcula. O que é <b class="text-red-300">prova</b> já chega recusado; o que é só <b class="text-amber-300">suspeita</b> espera a sua decisão, com os pontos guardados. Veja a partida antes de decidir.</p>
      <form class="flex flex-wrap gap-2 max-w-2xl" (ngSubmit)="load(1)">
        <select name="status" class="field !w-48" aria-label="Situação" [(ngModel)]="status" (ngModelChange)="load(1)"><option value="review">Esperando decisão</option><option value="rejected">Recusadas</option><option value="approved">Aprovadas</option><option value="">Todas</option></select>
        <input name="search" class="field !w-auto flex-1 min-w-48" type="search" aria-label="Buscar pessoa" placeholder="Nome ou @usuário" [(ngModel)]="search"><button type="submit" class="btn-ghost">Buscar</button></form>
      <ul class="space-y-3">
        @for (run of runs()?.items ?? []; track run.id) {
          <li class="panel p-4 flex flex-wrap items-start gap-4">
            <img [src]="run.user | avatar" alt="" class="h-10 w-10 rounded-full object-cover">
            <div class="flex-1 min-w-64 space-y-2">
              <p class="font-bold text-gray-100"><a class="hover:text-purple-300" [routerLink]="['/members', run.user.id]">{{ run.user.name }}</a> <span class="badge ml-1" [class]="states[run.status].badge">{{ states[run.status].label }}</span>@if (run.isBlocked) { <span class="badge ml-1 bg-red-500/10 text-red-400">Bloqueado nos jogos</span> }</p>
              <p class="text-xs text-gray-400"><b class="text-gray-200">{{ run.score | number: '1.0-0' : 'pt-BR' }}</b> no placar@if (run.claimedScore !== run.score) { (o navegador disse {{ run.claimedScore | number: '1.0-0' : 'pt-BR' }}) } · {{ run.metres | number: '1.0-0' : 'pt-BR' }} m · {{ time(run.ticks) }} · vale {{ run.points }} {{ run.points === 1 ? 'ponto' : 'pontos' }} · {{ run.finishedAt | date: "dd/MM/yy 'às' HH:mm" }} · {{ run.origin === 'site' ? 'no site' : run.groupName ? 'no Telegram, em ' + run.groupName : 'no Telegram' }}</p>
              @for (item of run.reasons; track item.reason) { <p class="text-xs text-gray-300"><span class="badge mr-1" [class]="toneOf(item)">{{ reasons[item.reason].label }}</span>{{ item.detail }}</p> }
              @if (run.decidedAt) { <p class="text-xs text-gray-500">Decidida por {{ run.author ?? 'alguém da equipe' }} em {{ run.decidedAt | date: "dd/MM/yy 'às' HH:mm" }}@if (run.note) { : {{ run.note }} }</p> }
            </div>
            <div class="flex flex-wrap gap-2">
              @if (run.hasReplay) { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="watch(run)"><svg [lucideIcon]="Play" class="h-4 w-4"></svg> Ver a partida</button> }
              @if (run.status !== 'approved') { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="decide(run, 'approve')">Aprovar</button> }
              @if (run.status !== 'rejected') { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="decide(run, 'reject')">Recusar</button> }
              <button type="button" [class]="run.isBlocked ? 'btn-ghost' : 'btn-danger'" [disabled]="busy()" (click)="block(run)">{{ run.isBlocked ? 'Desbloquear' : 'Bloquear' }}</button>
            </div>
          </li>
        } @empty { <li class="panel p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : status === 'review' ? 'Nenhuma partida esperando decisão.' : 'Nenhuma partida aqui.' }}</li> }
      </ul>
      <app-fortcards-pager [page]="page()" [total]="runs()?.total ?? 0" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
      @if (watching(); as item) {
        <app-modal [heading]="'Partida de ' + item.run.user.name" subtitle="Refeita com os mesmos toques. O placar daqui é o verdadeiro." width="max-w-4xl" (closed)="watching.set(null)"><app-game-preview [code]="code()" [order]="item.order" /></app-modal>
      }
    </div>`,
})
export class GameRunsComponent {
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  /** Uma decisão muda quantas partidas esperam. */
  readonly decided = output<void>();
  readonly runs = signal<GameRunPage | null>(null);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly watching = signal<{ run: GameRun; order: PreviewOrder } | null>(null);
  status: GameRunStatus | '' = 'review';
  search = '';
  readonly pageSize = PAGE_SIZE;
  readonly states = RUN_STATUS;
  readonly reasons = REASONS;
  readonly time = duration;
  readonly Play = Play;

  constructor() { void this.load(1); }

  toneOf({ reason }: GameReviewItem): string { return REASONS[reason].isProof ? 'bg-red-500/10 text-red-300' : 'bg-amber-500/10 text-amber-300'; }

  async load(page: number) {
    this.loading.set(true);
    const result = await request(this.api.listGameRuns(this.status || undefined, this.search.trim() || undefined, page, PAGE_SIZE));
    this.loading.set(false);
    if (result) { this.runs.set(result); this.page.set(page); }
  }

  async watch(run: GameRun) {
    this.busy.set(true);
    const replay = await request(this.api.getGameReplay(run.id));
    this.busy.set(false);
    if (replay) this.watching.set({ run, order: replayOrder(replay) });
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
    this.busy.set(true);
    const saved = await request(this.api.updateGamePlayer(run.user.id, { isBlocked }), isBlocked ? 'Pessoa bloqueada nos jogos.' : 'Pessoa desbloqueada.');
    this.busy.set(false);
    if (saved) this.runs.update((page) => page && { ...page, items: page.items.map((item) => item.user.id === saved.userId ? { ...item, isBlocked } : item) });
  }
}
