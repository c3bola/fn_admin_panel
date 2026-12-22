import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideArrowRight as ArrowRight,
  LucideAward as Award,
  LucideCheckCircle2 as CheckCircle2,
  LucideDynamicIcon,
  LucideLayers as Layers,
  LucidePlus as Plus,
  LucideSearch as Search,
  LucideSparkles as Sparkles,
  LucideStar as Star,
  LucideTrophy as Trophy,
  LucideUsers as Users,
} from '@lucide/angular';
import { AwardEventCreateInput, AwardEventStatus, AwardEventSummary, AwardsService } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { request, toast } from '../../../shared/utils/feedback';
import { fromDatetimeLocal, slugify, STATUS_META } from './awards.helpers';

interface EventCreateForm {
  title: string;
  year: number;
  slug: string;
  subtitle: string;
  description: string;
  status: AwardEventStatus;
  isFeatured: boolean;
  resultsPublished: boolean;
  allowVoteEdit: boolean;
  requireTelegram: boolean;
  votingStartsAt: string;
  votingEndsAt: string;
  coverImageUrl: string | null;
  cloneFromEventId: number | null;
}

const emptyForm = (): EventCreateForm => {
  const year = new Date().getFullYear();
  return {
    title: `FNBR Awards ${year}`,
    year,
    slug: String(year),
    subtitle: `O melhor de ${year}, eleito pela comunidade.`,
    description: '',
    status: 'draft',
    isFeatured: false,
    resultsPublished: false,
    allowVoteEdit: false,
    requireTelegram: true,
    votingStartsAt: '',
    votingEndsAt: '',
    coverImageUrl: null,
    cloneFromEventId: null,
  };
};

@Component({
  selector: 'app-awards-list-page',
  imports: [DatePipe, FormsModule, RouterLink, LucideDynamicIcon, PageHeaderComponent, StatCardComponent, ModalComponent, ImageInputComponent],
  template: `
    <div class="p-6 max-w-[1320px] mx-auto space-y-6">
      <app-page-header section="Comunidade" page="FNBR Awards">
        <button type="button" class="btn-primary" (click)="openCreate()">
          <svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo evento
        </button>
      </app-page-header>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <app-stat-card [icon]="Trophy" label="Edições cadastradas" [value]="events().length" color="yellow"
          [hint]="openCount() ? openCount() + ' com votação aberta' : 'Nenhuma votação aberta agora'"></app-stat-card>
        <app-stat-card [icon]="Sparkles" label="Em destaque no site" [value]="featured()?.year ?? '—'" color="purple"
          [hint]="featured()?.title ?? 'Nenhum evento destacado'"></app-stat-card>
        <app-stat-card [icon]="Users" label="Participantes somados" [value]="totalParticipants()" color="blue"
          hint="Todas as edições"></app-stat-card>
        <app-stat-card [icon]="Award" label="Votos registrados" [value]="totalVotes()" color="green"
          hint="Votos ao vivo e histórico"></app-stat-card>
      </div>

      <div class="panel p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div class="flex flex-wrap gap-1.5">
          @for (tab of statusTabs; track tab.value) {
            <button type="button" (click)="statusFilter.set(tab.value)"
              [class]="statusFilter() === tab.value ? 'btn-primary !py-1.5 !px-3' : 'btn-ghost !py-1.5 !px-3'">
              {{ tab.label }}
            </button>
          }
        </div>
        <div class="relative w-full md:w-72">
          <svg [lucideIcon]="Search" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></svg>
          <input type="search" class="field !pl-9" placeholder="Buscar por título, ano ou slug..."
            [ngModel]="search()" (ngModelChange)="search.set($event)">
        </div>
      </div>

      @if (loading()) {
        <div class="panel p-12 text-center text-sm text-gray-500">Carregando eventos do FNBR Awards...</div>
      } @else {
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          @for (event of filtered(); track event.id) {
            <article class="panel p-5 flex flex-col justify-between gap-4 hover:border-purple-500/40 transition-colors">
              <div class="space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2 mb-1.5">
                      <span class="badge" [class]="statusMeta[event.status].classes">{{ statusMeta[event.status].label }}</span>
                      @if (event.isFeatured) {
                        <span class="badge bg-yellow-500/15 text-yellow-300 border border-yellow-500/30">
                          <svg [lucideIcon]="Star" class="h-3 w-3"></svg> Destaque
                        </span>
                      }
                      @if (event.resultsPublished) {
                        <span class="badge bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                          <svg [lucideIcon]="CheckCircle2" class="h-3 w-3"></svg> Resultados públicos
                        </span>
                      }
                    </div>
                    <h2 class="text-lg font-bold text-white leading-tight truncate">{{ event.title }}</h2>
                    <p class="text-xs text-gray-400 mt-0.5 truncate">{{ event.subtitle || ('Edição ' + event.year + ' · /' + event.slug) }}</p>
                  </div>
                  <span class="text-2xl font-black text-yellow-400/80 tabular-nums shrink-0">{{ event.year }}</span>
                </div>

                <div class="grid grid-cols-4 gap-2 pt-1">
                  <div class="rounded-xl bg-[#06040e] border border-gray-800/70 px-3 py-2">
                    <span class="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">Categorias</span>
                    <span class="text-base font-bold text-white tabular-nums">{{ event.categoriesCount }}</span>
                  </div>
                  <div class="rounded-xl bg-[#06040e] border border-gray-800/70 px-3 py-2">
                    <span class="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">Indicados</span>
                    <span class="text-base font-bold text-white tabular-nums">{{ event.nomineesCount }}</span>
                  </div>
                  <div class="rounded-xl bg-[#06040e] border border-gray-800/70 px-3 py-2">
                    <span class="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">Participantes</span>
                    <span class="text-base font-bold text-white tabular-nums">{{ event.participantsCount }}</span>
                  </div>
                  <div class="rounded-xl bg-[#06040e] border border-gray-800/70 px-3 py-2">
                    <span class="block text-[10px] uppercase tracking-wider text-gray-500 font-bold">Votos</span>
                    <span class="text-base font-bold text-white tabular-nums">{{ event.votesCount }}</span>
                  </div>
                </div>

                @if (event.votingStartsAt || event.votingEndsAt) {
                  <p class="text-[11px] text-gray-500">
                    Janela de votação:
                    {{ event.votingStartsAt ? (event.votingStartsAt | date:'dd/MM/yyyy HH:mm') : 'imediata' }}
                    →
                    {{ event.votingEndsAt ? (event.votingEndsAt | date:'dd/MM/yyyy HH:mm') : 'sem encerramento automático' }}
                  </p>
                }
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-800/60">
                <div class="flex flex-wrap gap-2">
                  @if (!event.isFeatured) {
                    <button type="button" class="btn-ghost !py-1.5 !px-3" [disabled]="busyId() === event.id" (click)="setFeatured(event)">
                      <svg [lucideIcon]="Star" class="h-3.5 w-3.5"></svg> Destacar
                    </button>
                  }
                  @if (event.status === 'draft' || event.status === 'closed') {
                    <button type="button" class="btn-ghost !py-1.5 !px-3 text-emerald-300" [disabled]="busyId() === event.id" (click)="setStatus(event, 'open')">
                      Abrir votação
                    </button>
                  } @else if (event.status === 'open') {
                    <button type="button" class="btn-ghost !py-1.5 !px-3 text-amber-300" [disabled]="busyId() === event.id" (click)="setStatus(event, 'closed')">
                      Encerrar votação
                    </button>
                  }
                </div>
                <a [routerLink]="['/awards', event.id]" class="btn-primary !py-1.5 !px-3.5">
                  <svg [lucideIcon]="Layers" class="h-3.5 w-3.5"></svg> Gerenciar e resultados
                  <svg [lucideIcon]="ArrowRight" class="h-3.5 w-3.5"></svg>
                </a>
              </div>
            </article>
          } @empty {
            <div class="panel p-12 text-center col-span-full space-y-3">
              <p class="text-sm text-gray-400">Nenhum evento encontrado com os filtros atuais.</p>
              <button type="button" class="btn-primary" (click)="openCreate()">Criar primeiro evento</button>
            </div>
          }
        </div>
      }
    </div>

    @if (creating()) {
      <app-modal heading="Novo evento do FNBR Awards" subtitle="Crie a edição e depois cadastre categorias, indicados e mídias." width="max-w-2xl" (closed)="creating.set(false)">
        <form id="create-award-event-form" class="space-y-4" (ngSubmit)="submitCreate()">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="md:col-span-2">
              <label class="field-label">Título do evento *</label>
              <input type="text" required maxlength="150" class="field" name="title" [(ngModel)]="form.title" (ngModelChange)="syncSlug()" placeholder="Ex.: FNBR Awards 2027">
            </div>
            <div>
              <label class="field-label">Ano *</label>
              <input type="number" required min="2017" max="2100" class="field" name="year" [(ngModel)]="form.year">
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="field-label">Slug (URL da edição)</label>
              <input type="text" maxlength="80" class="field" name="slug" [(ngModel)]="form.slug" (input)="slugTouched = true" placeholder="ex.: 2027 ou temporada-1">
            </div>
            <div>
              <label class="field-label">Status inicial</label>
              <select class="field" name="status" [(ngModel)]="form.status">
                <option value="draft">Rascunho (oculto no site)</option>
                <option value="open">Votação aberta</option>
                <option value="closed">Encerrado</option>
                <option value="archived">Arquivado (edição anterior)</option>
              </select>
            </div>
          </div>

          <div>
            <label class="field-label">Subtítulo (exibido na capa)</label>
            <input type="text" maxlength="300" class="field" name="subtitle" [(ngModel)]="form.subtitle" placeholder="O melhor de 2027, eleito pela comunidade.">
          </div>

          <div>
            <label class="field-label">Descrição / regras (opcional)</label>
            <textarea rows="2" maxlength="4000" class="field" name="description" [(ngModel)]="form.description" placeholder="Informações sobre a edição, critérios ou premiação"></textarea>
          </div>

          @if (events().length) {
            <div>
              <label class="field-label">Copiar categorias e indicados de uma edição anterior (opcional)</label>
              <select class="field" name="cloneFromEventId" [(ngModel)]="form.cloneFromEventId">
                <option [ngValue]="null">Começar do zero</option>
                @for (ev of events(); track ev.id) {
                  <option [ngValue]="ev.id">{{ ev.title }} ({{ ev.categoriesCount }} categorias, {{ ev.nomineesCount }} indicados)</option>
                }
              </select>
            </div>
          }

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="field-label">Início da votação (opcional)</label>
              <input type="datetime-local" class="field" name="votingStartsAt" [(ngModel)]="form.votingStartsAt">
            </div>
            <div>
              <label class="field-label">Encerramento da votação (opcional)</label>
              <input type="datetime-local" class="field" name="votingEndsAt" [(ngModel)]="form.votingEndsAt">
            </div>
          </div>

          <div>
            <label class="field-label">Capa personalizada (opcional — usa o troféu padrão se vazia)</label>
            <app-image-input [url]="form.coverImageUrl" (urlChange)="form.coverImageUrl = $event ?? null" height="h-32" fit="object-contain" label="Enviar capa ou escolher da biblioteca"></app-image-input>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
              <input type="checkbox" class="accent-purple-500 h-4 w-4" name="isFeatured" [(ngModel)]="form.isFeatured">
              Destacar como edição principal do site
            </label>
            <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
              <input type="checkbox" class="accent-purple-500 h-4 w-4" name="requireTelegram" [(ngModel)]="form.requireTelegram">
              Exigir conta vinculada ao Telegram
            </label>
            <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
              <input type="checkbox" class="accent-purple-500 h-4 w-4" name="allowVoteEdit" [(ngModel)]="form.allowVoteEdit">
              Permitir alterar voto enquanto aberto
            </label>
            <label class="flex items-center gap-2.5 text-xs text-gray-300 cursor-pointer">
              <input type="checkbox" class="accent-purple-500 h-4 w-4" name="resultsPublished" [(ngModel)]="form.resultsPublished">
              Publicar resultados no site
            </label>
          </div>
        </form>
        <div footer class="flex justify-end gap-3">
          <button type="button" class="btn-ghost" (click)="creating.set(false)">Cancelar</button>
          <button type="submit" form="create-award-event-form" class="btn-primary" [disabled]="saving()">
            {{ saving() ? 'Criando...' : 'Criar evento' }}
          </button>
        </div>
      </app-modal>
    }
  `,
})
export class AwardsListPageComponent {
  private readonly api = inject(AwardsService);
  private readonly router = inject(Router);

  readonly events = signal<AwardEventSummary[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly busyId = signal<number | null>(null);
  readonly creating = signal(false);
  readonly search = signal('');
  readonly statusFilter = signal<'all' | AwardEventStatus>('all');

  form: EventCreateForm = emptyForm();
  slugTouched = false;

  readonly statusMeta = STATUS_META;
  readonly statusTabs: { value: 'all' | AwardEventStatus; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'open', label: 'Abertos' },
    { value: 'draft', label: 'Rascunho' },
    { value: 'closed', label: 'Encerrados' },
    { value: 'archived', label: 'Arquivados' },
  ];

  readonly featured = computed(() => this.events().find((e) => e.isFeatured) ?? null);
  readonly openCount = computed(() => this.events().filter((e) => e.status === 'open').length);
  readonly totalParticipants = computed(() => this.events().reduce((sum, e) => sum + e.participantsCount, 0));
  readonly totalVotes = computed(() => this.events().reduce((sum, e) => sum + e.votesCount, 0));
  readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const status = this.statusFilter();
    return this.events().filter((e) => {
      if (status !== 'all' && e.status !== status) return false;
      if (!term) return true;
      return e.title.toLowerCase().includes(term) || e.slug.toLowerCase().includes(term) || String(e.year).includes(term);
    });
  });

  readonly Plus = Plus;
  readonly Trophy = Trophy;
  readonly Sparkles = Sparkles;
  readonly Users = Users;
  readonly Award = Award;
  readonly Search = Search;
  readonly Star = Star;
  readonly CheckCircle2 = CheckCircle2;
  readonly Layers = Layers;
  readonly ArrowRight = ArrowRight;

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    const result = await request(this.api.listAwardEvents());
    if (result) this.events.set(result);
    this.loading.set(false);
  }

  openCreate(): void {
    this.form = emptyForm();
    this.slugTouched = false;
    this.creating.set(true);
  }

  syncSlug(): void {
    if (!this.slugTouched) this.form.slug = slugify(this.form.title);
  }

  async submitCreate(): Promise<void> {
    if (!this.form.title.trim()) return toast('warning', 'Informe o título do evento.');
    this.saving.set(true);
    const payload: AwardEventCreateInput = {
      title: this.form.title.trim(),
      year: Number(this.form.year),
      slug: this.form.slug.trim() || undefined,
      subtitle: this.form.subtitle.trim() || null,
      description: this.form.description.trim() || null,
      status: this.form.status,
      isFeatured: this.form.isFeatured,
      resultsPublished: this.form.resultsPublished,
      allowVoteEdit: this.form.allowVoteEdit,
      requireTelegram: this.form.requireTelegram,
      votingStartsAt: fromDatetimeLocal(this.form.votingStartsAt),
      votingEndsAt: fromDatetimeLocal(this.form.votingEndsAt),
      coverImageUrl: this.form.coverImageUrl,
      cloneFromEventId: this.form.cloneFromEventId,
    };
    const created = await request(this.api.createAwardEvent(payload), 'Evento criado com sucesso.');
    this.saving.set(false);
    if (created) {
      this.creating.set(false);
      await this.router.navigate(['/awards', created.id]);
    }
  }

  async setFeatured(event: AwardEventSummary): Promise<void> {
    this.busyId.set(event.id);
    const updated = await request(this.api.updateAwardEvent(event.id, { isFeatured: true }), `"${event.title}" agora é o evento em destaque.`);
    this.busyId.set(null);
    if (updated) await this.load();
  }

  async setStatus(event: AwardEventSummary, status: AwardEventStatus): Promise<void> {
    this.busyId.set(event.id);
    const label = status === 'open' ? 'Votação aberta!' : 'Votação encerrada.';
    const updated = await request(this.api.updateAwardEvent(event.id, { status }), label);
    this.busyId.set(null);
    if (updated) await this.load();
  }
}
