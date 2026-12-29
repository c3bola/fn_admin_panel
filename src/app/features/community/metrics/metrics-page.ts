import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideLogIn as LogIn, LucideLogOut as LogOut, LucideMessageSquare as MessageSquare, LucideUsers as Users } from '@lucide/angular';
import { GroupMetrics, MetricsHour, MetricsService } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { DailyChartComponent } from '../../../shared/ui/daily-chart';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { request } from '../../../shared/utils/feedback';

type Days = 7 | 30 | 90 | 365;
export const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

/** Semana por hora, com a intensidade de cada quadro em relação ao mais movimentado. */
export function hourGrid(hours: MetricsHour[]): { weekday: string; cells: { hour: number; messages: number; level: number }[] }[] {
  const max = Math.max(1, ...hours.map((item) => item.messages));
  const found = new Map(hours.map((item) => [`${item.weekday}:${item.hour}`, item.messages]));
  return WEEKDAYS.map((weekday, day) => ({ weekday, cells: Array.from({ length: 24 }, (_, hour) => {
    const messages = found.get(`${day + 1}:${hour}`) ?? 0;
    return { hour, messages, level: messages / max };
  }) }));
}

/** Variação contra o período anterior, em texto. Sem período anterior completo não há o que comparar. */
export function comparison(now: number, before: number | null): string {
  if (before === null) return '';
  if (!before) return now ? 'nenhuma no período anterior' : '';
  const change = Math.round(((now - before) / before) * 100);
  return change ? `${change > 0 ? '+' : ''}${change.toLocaleString('pt-BR')}% contra o período anterior` : 'igual ao período anterior';
}

/** Atividade dos grupos, a partir do que o GuardaOi conta. O texto das mensagens não é guardado. */
@Component({
  selector: 'app-metrics-page',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, DailyChartComponent, PageHeaderComponent, StatCardComponent],
  templateUrl: './metrics-page.html',
})
export class MetricsPageComponent {
  private readonly api = inject(MetricsService);
  private readonly router = inject(Router);
  readonly session = inject(SessionService);
  /** Vêm do endereço, para o link levar ao mesmo recorte. */
  readonly dias = input<string>();
  readonly grupo = input<string>();
  readonly periods: { days: Days; label: string }[] = [{ days: 7, label: '7 dias' }, { days: 30, label: '30 dias' }, { days: 90, label: '90 dias' }, { days: 365, label: '12 meses' }];
  readonly days = computed<Days>(() => this.periods.find((item) => String(item.days) === this.dias())?.days ?? 30);
  readonly data = signal<GroupMetrics | null>(null);
  readonly loading = signal(false);
  readonly series = signal<'messages' | 'activeMembers'>('messages');
  readonly pointed = signal<{ weekday: string; hour: number; messages: number } | null>(null);
  private latest = 0;

  readonly points = computed(() => (this.data()?.daily ?? []).map((day) => ({ date: day.date, total: day[this.series()] })));
  readonly grid = computed(() => hourGrid(this.data()?.hours ?? []));
  readonly trend = computed(() => { const totals = this.data()?.totals; return totals ? comparison(totals.messages, totals.previousMessages) : ''; });
  readonly newestFirst = computed(() => [...(this.data()?.daily ?? [])].reverse());
  readonly comparison = comparison;
  readonly hours = Array.from({ length: 24 }, (_, hour) => hour);
  readonly MessageSquare = MessageSquare;
  readonly Users = Users;
  readonly LogIn = LogIn;
  readonly LogOut = LogOut;

  constructor() {
    effect(() => {
      const [days, group] = [this.days(), this.grupo()];
      untracked(() => void this.load(days, group));
    });
  }

  choose(change: { dias?: number; grupo?: string | null }) {
    void this.router.navigate([], { queryParams: change, queryParamsHandling: 'merge' });
  }

  /** Só a resposta do último recorte pedido vale. */
  private async load(days: Days, group?: string) {
    const current = ++this.latest;
    this.loading.set(true);
    const data = await request(this.api.getGroupMetrics(days, group || undefined));
    if (current !== this.latest) return;
    this.loading.set(false);
    this.pointed.set(null);
    if (data) this.data.set(data);
  }
}
