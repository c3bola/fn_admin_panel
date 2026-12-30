import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PatchNote, PatchNoteProject, PatchNotesService } from '../../core/api/generated';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { request } from '../../shared/utils/feedback';
import { PatchNoteFormComponent } from './patch-note-form';

const PROJECTS: Record<PatchNoteProject, string> = { api: 'API', gateway: 'Bots', panel: 'Painel', fortcards: 'FortCards', elementario: 'Elementário', awards: 'Awards' };

const view = (note: PatchNote) => ({
  note, versions: note.versions.map(({ project, version }) => `${PROJECTS[project]} ${version}`).join(' · '),
  groups: [{ title: 'Novidades', items: note.news }, { title: 'O que passou a funcionar diferente', items: note.rules }, { title: 'Correções', items: note.fixes }].filter((group) => group.items.length),
});

/** O que mudou em cada entrega, registrado pelo deploy de cada projeto. O endereço aceita `#nota`, para mandar uma delas direto a alguém. */
@Component({
  selector: 'app-patch-notes-page',
  imports: [DatePipe, FormsModule, PageHeaderComponent, PatchNoteFormComponent, RouterLink],
  template: `
    <div class="p-6 max-w-4xl mx-auto space-y-6">
      <app-page-header section="Ajuda" page="Patch notes"></app-page-header>
      <div><h2 class="text-xl font-bold">O que mudou em cada entrega</h2><p class="text-sm text-gray-400">Só SuperAdmins veem esta página. Cada nota aparece quando a mudança entra no ar.</p></div>
      <form class="flex gap-3" (ngSubmit)="load()">
        <input type="search" name="search" class="field flex-1" placeholder="Buscar nas notas" aria-label="Buscar nas notas" maxlength="100" [(ngModel)]="search">
        <button type="submit" class="btn-primary">Buscar</button>
      </form>
      @for (item of notes(); track item.note.id) {
        <details class="panel" [id]="item.note.id" [open]="$first">
          <summary class="p-5 cursor-pointer hover:bg-white/5">
            <span class="font-semibold">{{ item.note.title }}</span>
            <span class="block mt-1 text-xs text-gray-500">{{ item.note.date | date: 'dd/MM/yyyy' }} · {{ item.versions }}</span>
          </summary>
          <div class="px-5 pb-5 space-y-6 text-sm text-gray-300">
            <p>{{ item.note.summary }}</p>
            @if (item.note.todo.length) {
              <section class="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-2"><h3 class="font-semibold text-yellow-400">Para você conferir</h3>
                <ul class="list-disc pl-5 space-y-1">@for (text of item.note.todo; track $index) { <li>{{ text }}</li> }</ul></section>
            }
            @for (group of item.groups; track group.title) {
              <section class="space-y-3"><h3 class="panel-title">{{ group.title }}</h3>
                <ul class="space-y-4">
                  @for (change of group.items; track $index) {
                    <li class="space-y-1"><h4 class="font-semibold text-gray-100">{{ change.title }}</h4>
                      @if (change.before) { <p class="text-gray-400"><strong>Antes:</strong> {{ change.before }}</p><p><strong>Agora:</strong> {{ change.now }}</p> } @else { <p>{{ change.now }}</p> }
                      @if (change.link; as link) { <a class="inline-block text-purple-400 hover:text-purple-300" [routerLink]="link.route" [queryParams]="link.query">{{ link.label }}</a> }</li>
                  }
                </ul></section>
            }
            <div class="flex flex-wrap items-center gap-3 border-t border-gray-800/60 pt-4">
              <button type="button" class="btn-ghost" (click)="editing.set(item.note)">Corrigir texto</button>
              @if (item.note.editedAt; as edited) { <span class="text-xs text-gray-500">Corrigida em {{ edited | date: 'dd/MM/yyyy HH:mm' }}</span> }
            </div>
          </div>
        </details>
      } @empty { <p class="panel px-6 py-12 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : failed() ? 'Não foi possível carregar as notas.' : 'Nenhuma nota encontrada.' }}</p> }
      @if (hasMore()) { <div class="text-center"><button type="button" class="btn-ghost" [disabled]="loading()" (click)="load(true)">Carregar mais</button></div> }
    </div>
    @if (editing(); as note) { <app-patch-note-form [note]="note" (closed)="editing.set(null)" (saved)="replace($event)"></app-patch-note-form> }`,
})
export class PatchNotesPageComponent {
  private readonly api = inject(PatchNotesService);
  readonly notes = signal<ReturnType<typeof view>[]>([]);
  readonly hasMore = signal(false);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly editing = signal<PatchNote | null>(null);
  private page = 1;
  private latest = 0;

  /** A busca também encontra pelo identificador: é assim que o endereço com `#nota` abre só ela. */
  search = inject(ActivatedRoute).snapshot.fragment ?? '';
  private searched = '';

  constructor() { void this.load(); }

  async load(more = false) {
    const current = ++this.latest;
    if (!more) this.searched = this.search.trim();
    const page = more ? this.page + 1 : 1;
    this.loading.set(true);
    const result = await request(this.api.listPatchNotes(this.searched || undefined, page));
    if (current !== this.latest) return;
    this.loading.set(false);
    this.failed.set(!result);
    if (!result) return;
    this.page = page;
    // Uma nota registrada entre uma página e outra empurra as demais: a repetida não entra de novo.
    const shown = new Set(more ? this.notes().map((item) => item.note.id) : []);
    this.notes.set([...(more ? this.notes() : []), ...result.notes.filter((note) => !shown.has(note.id)).map(view)]);
    this.hasMore.set(result.hasMore);
  }

  replace(note: PatchNote) {
    this.notes.update((notes) => notes.map((item) => item.note.id === note.id ? view(note) : item));
    this.editing.set(null);
  }
}
