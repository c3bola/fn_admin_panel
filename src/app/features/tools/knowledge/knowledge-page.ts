import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucideRefreshCw as RefreshCw } from '@lucide/angular';
import { KnowledgeService, KnowledgeSource, KnowledgeSyncRun, KnowledgeSyncStatus } from '../../../core/api/generated';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { request } from '../../../shared/utils/feedback';

const POLL_MS = 3000;

const STATUS: Record<KnowledgeSyncRun['status'], { label: string; classes: string }> = {
  running: { label: 'Em andamento', classes: 'bg-sky-500/15 text-sky-300 border border-sky-500/30' },
  success: { label: 'Concluída', classes: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' },
  partial: { label: 'Parcial', classes: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' },
  failed: { label: 'Falhou', classes: 'bg-red-500/15 text-red-300 border border-red-500/30' },
};

/** Ferramentas → Base de conhecimento: o que a base local tem da Fortnite-API e as sincronizações (diária e manual). */
@Component({
  selector: 'app-knowledge-page',
  imports: [DatePipe, DecimalPipe, FormsModule, LucideDynamicIcon, PageHeaderComponent],
  template: `
    <div class="p-6 max-w-[1400px] mx-auto space-y-6">
      <app-page-header section="Ferramentas" page="Base de conhecimento">
        <button type="button" class="btn-primary" [disabled]="busy() || !!status()?.runningId || !selected().size" (click)="sync()">
          <svg [lucideIcon]="RefreshCw" class="h-4 w-4" [class.animate-spin]="!!status()?.runningId"></svg>
          {{ status()?.runningId ? 'Sincronizando...' : selected().size === sourceCount() ? 'Sincronizar agora' : 'Sincronizar selecionadas' }}
        </button>
      </app-page-header>

      @if (status(); as st) {
        <section class="panel p-4 text-sm text-gray-300 flex flex-wrap gap-x-8 gap-y-2">
          <span>Origem: <strong class="text-white">{{ st.provider }}</strong></span>
          <span>Idioma: <strong class="text-white">{{ st.language }}</strong></span>
          <span>
            Sincronização diária: <strong class="text-white">{{ st.schedule.time }}</strong> (21:01 em Brasília)
            @if (st.schedule.enabled) { · próxima em {{ st.schedule.nextRunAt | date:'dd/MM/yyyy HH:mm' }} }
            @else { · <span class="text-amber-300">desligada neste ambiente</span> }
          </span>
        </section>

        <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Fontes">
          @for (item of st.sources; track item.source) {
            <label class="panel p-4 space-y-2 cursor-pointer" [class.ring-1]="selected().has(item.source)" [class.ring-purple-500]="selected().has(item.source)">
              <span class="flex items-center justify-between gap-2">
                <span class="font-bold text-white">{{ item.label }}</span>
                <input type="checkbox" class="accent-purple-500 h-4 w-4" [checked]="selected().has(item.source)" (change)="toggle(item.source)" [attr.aria-label]="'Incluir ' + item.label">
              </span>
              <span class="block text-2xl font-bold text-white tabular-nums">{{ item.total | number }}</span>
              <span class="block text-xs text-gray-400">{{ item.withImage | number }} com imagem · <code>{{ item.endpoint }}</code></span>
              <span class="block text-xs text-gray-500">Última sincronização: {{ item.lastSyncAt ? (item.lastSyncAt | date:'dd/MM/yyyy HH:mm') : 'nunca' }}</span>
            </label>
          }
        </section>

        <section class="panel overflow-hidden">
          <h2 class="px-4 pt-4 text-sm font-bold text-white">Histórico</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="text-xs text-gray-500 text-left">
                <tr><th class="p-4">Início</th><th class="p-4">Origem</th><th class="p-4">Situação</th><th class="p-4">Duração</th><th class="p-4">Resultado</th></tr>
              </thead>
              <tbody>
                @for (run of st.runs; track run.id) {
                  <tr class="border-t border-gray-800/60 align-top">
                    <td class="p-4 whitespace-nowrap text-gray-300">{{ run.startedAt | date:'dd/MM/yyyy HH:mm:ss' }}</td>
                    <td class="p-4 text-gray-300">{{ run.origin === 'schedule' ? 'Agendada' : 'Manual' }}@if (run.startedBy) { <span class="block text-xs text-gray-500">{{ run.startedBy }}</span> }</td>
                    <td class="p-4"><span class="px-2 py-0.5 rounded-full text-xs font-bold" [class]="statusMeta[run.status].classes">{{ statusMeta[run.status].label }}</span></td>
                    <td class="p-4 text-gray-400 whitespace-nowrap">{{ duration(run) }}</td>
                    <td class="p-4 text-xs text-gray-400 space-y-1">
                      @for (source of run.sources; track source) {
                        @if (run.results[source]; as result) {
                          <span class="block">
                            <strong class="text-gray-200">{{ label(source) }}:</strong>
                            @if (result.status === 'ok') { {{ result.inserted | number }} novos, {{ result.updated | number }} atualizados de {{ result.total | number }} }
                            @else { <span class="text-red-300">{{ result.error }}</span> }
                          </span>
                        } @else { <span class="block"><strong class="text-gray-200">{{ label(source) }}:</strong> aguardando</span> }
                      }
                    </td>
                  </tr>
                } @empty { <tr><td colspan="5" class="p-8 text-center text-gray-500">Nenhuma sincronização ainda.</td></tr> }
              </tbody>
            </table>
          </div>
        </section>
      } @else {
        <p class="text-sm text-gray-500">{{ busy() ? 'Carregando...' : 'Não foi possível carregar a base de conhecimento.' }}</p>
      }
    </div>`,
})
export class KnowledgePageComponent {
  private readonly api = inject(KnowledgeService);
  readonly status = signal<KnowledgeSyncStatus | null>(null);
  readonly busy = signal(true);
  readonly selected = signal<Set<KnowledgeSource>>(new Set(['cosmetics', 'playlists', 'banners', 'news']));
  readonly sourceCount = computed(() => this.status()?.sources.length ?? 4);
  readonly statusMeta = STATUS;
  readonly RefreshCw = RefreshCw;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopPolling());
    void this.load();
  }

  async load(): Promise<void> {
    const result = await request(this.api.getKnowledgeSyncStatus());
    if (result) this.status.set(result);
    this.busy.set(false);
    this.stopPolling();
    if (result?.runningId) this.timer = setTimeout(() => void this.load(), POLL_MS);
  }

  toggle(source: KnowledgeSource): void {
    const next = new Set(this.selected());
    if (next.has(source)) next.delete(source);
    else next.add(source);
    this.selected.set(next);
  }

  async sync(): Promise<void> {
    this.busy.set(true);
    const sources = [...this.selected()];
    const run = await request(this.api.startKnowledgeSync({ sources }), 'Sincronização iniciada.');
    this.busy.set(false);
    if (run) await this.load();
  }

  label(source: string): string {
    return this.status()?.sources.find((item) => item.source === source)?.label ?? source;
  }

  duration(run: KnowledgeSyncRun): string {
    if (!run.finishedAt) return '—';
    const seconds = Math.max(0, Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000));
    return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
  }

  private stopPolling(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
