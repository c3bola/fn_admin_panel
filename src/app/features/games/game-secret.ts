import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameSecretAttempt, GameSecretStats, GamesService } from '../../core/api/generated';
import { request } from '../../shared/utils/feedback';
import { AvatarPipe } from '../../shared/utils/format';
import { GamePlatformComponent } from './game-platform';
import { GameReplayButtonComponent } from './game-replay-button';
import { secretText } from './games';

const PAGE_SIZE = 20;
type View = 'people' | 'runs';

/** Quem chegou perto do personagem secreto, e quanto faltou. */
@Component({
  selector: 'app-game-secret',
  host: { class: 'block space-y-4' },
  imports: [AvatarPipe, DatePipe, DecimalPipe, GamePlatformComponent, GameReplayButtonComponent, RouterLink],
  template: `
    @if (stats(); as data) {
      <section class="panel p-5 flex flex-wrap items-center gap-4">
        <div class="flex-1 min-w-56 text-sm text-gray-300">
          @if (data.isOn) { <p>Para achar <b class="text-white">{{ data.character }}</b>, a pessoa atravessa <b class="text-white">{{ data.gates }}</b> {{ data.gates === 1 ? 'portal' : 'portais seguidos' }} no ar e deslizando, e depois sobe <b class="text-white">{{ data.metres }} metros</b>.</p> }
          @else { <p>O segredo está desligado agora: os portais seguidos estão em zero, ou o personagem secreto está desativado.</p> }
          <p class="text-xs text-gray-500 mt-1">Contam as corridas de quem ainda não tinha o personagem.@if (data.pendingRuns) { Ainda faltam medir {{ data.pendingRuns | number: '1.0-0' : 'pt-BR' }} corridas antigas: os números sobem sozinhos. }</p>
        </div>
        <a class="btn-ghost" [routerLink]="['/jogos', code(), 'corrida']">Mudar a dificuldade</a>
      </section>
      @if (data.isOn || data.climbed) {
        <section class="panel p-5"><h2 class="panel-title mb-4">Até onde as pessoas chegam</h2>
          <ol class="space-y-3">@for (step of funnel(); track step.label) {
            <li class="grid grid-cols-[minmax(0,14rem)_1fr_5rem] items-center gap-3 text-sm"><span class="text-gray-300">{{ step.label }}</span>
              <span class="h-2 rounded-full bg-white/5 overflow-hidden"><span class="block h-full rounded-full bg-purple-500" [style.width.%]="step.part"></span></span>
              <b class="text-right text-gray-100">{{ step.people | number: '1.0-0' : 'pt-BR' }}</b></li> }</ol></section>
      }
    }
    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="O que ver">
      @for (item of views; track item.id) { <button type="button" [class]="view() === item.id ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="view() === item.id" (click)="show(item.id, 1)">{{ item.label }}</button> }
      <span class="text-xs text-gray-500">Perto é ter começado a subir, ou ter faltado um portal.</span>
    </div>
    <ul class="panel divide-y divide-gray-800/50">
      @for (item of stats()?.items ?? []; track item.run.id) {
        <li class="p-4 flex flex-wrap items-center gap-3">
          <img [src]="item.run.user | avatar" alt="" class="h-9 w-9 rounded-full object-cover">
          <div class="flex-1 min-w-48"><p class="text-sm font-bold text-gray-100"><a class="hover:text-purple-300" [routerLink]="['/members', item.run.user.id]">{{ item.run.user.name }}</a></p>
            <p class="text-xs text-gray-400"><app-game-platform class="mr-1" [run]="item.run" /> {{ item.run.finishedAt | date: "dd/MM/yy 'às' HH:mm" }} · {{ attempts(item) }}</p></div>
          <span class="badge" [class]="item.outcome === 'found' ? 'bg-green-500/10 text-green-400' : item.outcome === 'climbed' ? 'bg-amber-500/10 text-amber-300' : 'bg-white/5 text-gray-300'">{{ text(item) }}</span>
          <app-game-replay-button [code]="code()" [run]="item.run" />
        </li>
      } @empty { <li class="p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : stats() ? 'Ninguém chegou perto ainda.' : 'Não foi possível carregar.' }}</li> }
    </ul>
    @if (pages() > 1) {
      <div class="flex items-center justify-center gap-3 text-xs text-gray-400"><button type="button" class="btn-ghost" [disabled]="loading() || page() === 1" (click)="show(view(), page() - 1)">Anterior</button>
        Página {{ page() }} de {{ pages() }}<button type="button" class="btn-ghost" [disabled]="loading() || page() >= pages()" (click)="show(view(), page() + 1)">Próxima</button></div>
    }`,
})
export class GameSecretComponent implements OnInit {
  private readonly api = inject(GamesService);
  readonly code = input.required<string>();
  readonly stats = signal<GameSecretStats | null>(null);
  readonly view = signal<View>('people');
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly pages = computed(() => Math.ceil((this.stats()?.total ?? 0) / PAGE_SIZE));
  readonly views = [{ id: 'people', label: 'Quem chegou mais perto' }, { id: 'runs', label: 'Histórico de tentativas' }] as const;
  readonly text = secretText;
  readonly funnel = computed(() => {
    const data = this.stats();
    if (!data) return [];
    const steps = [...data.steps.map(({ gates, people }) => ({ label: gates === 1 ? '1 portal do jeito certo' : `${gates} portais seguidos`, people })), { label: 'Começaram a subir', people: data.climbed }, { label: 'Acharam o segredo', people: data.found }];
    const most = Math.max(1, ...steps.map(({ people }) => people));
    return steps.map((step) => ({ ...step, part: step.people / most * 100 }));
  });

  ngOnInit() { void this.show('people', 1); }

  attempts({ attempts }: GameSecretAttempt): string { return attempts === 1 ? 'chegou perto 1 vez' : `chegou perto ${attempts.toLocaleString('pt-BR')} vezes`; }

  async show(view: View, page: number) {
    this.view.set(view);
    this.page.set(page);
    this.loading.set(true);
    const stats = await request(this.api.getGameSecretStats(this.code(), view, page, PAGE_SIZE));
    // Quem trocou de lista ou de página enquanto esta carregava já espera outra.
    if (this.view() !== view || this.page() !== page) return;
    if (stats) this.stats.set(stats);
    this.loading.set(false);
  }
}
