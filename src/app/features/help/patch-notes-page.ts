import { DatePipe } from '@angular/common';
import { afterNextRender, Component, DOCUMENT, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { PATCH_NOTES, PatchNote } from './patch-notes';

const view = (note: PatchNote) => ({
  ...note,
  versions: Object.entries(note.versions).map(([name, version]) => `${name} ${version}`),
  groups: [{ title: 'Novidades', items: note.news }, { title: 'O que passou a funcionar diferente', items: note.rules }, { title: 'Correções', items: note.fixes }].filter((group) => group.items?.length),
});

/** O que mudou em cada entrega. O endereço aceita `#nota`, para mandar uma delas direto a alguém. */
@Component({
  selector: 'app-patch-notes-page',
  imports: [DatePipe, PageHeaderComponent, RouterLink],
  template: `
    <div class="p-6 max-w-4xl mx-auto space-y-6">
      <app-page-header section="Ajuda" page="Patch notes"></app-page-header>
      <div><h2 class="text-xl font-bold">O que mudou em cada entrega</h2><p class="text-sm text-gray-400">Só SuperAdmins veem esta página. Uma mudança vale depois que a versão dela aparece no rodapé.</p></div>
      @for (note of notes; track note.id) {
        <details class="panel" [id]="note.id" [open]="note.id === target || (!target && $first)">
          <summary class="p-5 cursor-pointer hover:bg-white/5">
            <span class="font-semibold">{{ note.title }}</span>
            <span class="block mt-1 text-xs text-gray-500">{{ note.date | date: 'dd/MM/yyyy' }} · {{ note.versions.join(' · ') }}</span>
          </summary>
          <div class="px-5 pb-5 space-y-6 text-sm text-gray-300">
            <p>{{ note.summary }}</p>
            @if (note.todo?.length) {
              <section class="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-2"><h3 class="font-semibold text-yellow-400">Para você conferir</h3>
                <ul class="list-disc pl-5 space-y-1">@for (item of note.todo; track item) { <li>{{ item }}</li> }</ul></section>
            }
            @for (group of note.groups; track group.title) {
              <section class="space-y-3"><h3 class="panel-title">{{ group.title }}</h3>
                <ul class="space-y-4">
                  @for (item of group.items; track item.title) {
                    <li class="space-y-1"><h4 class="font-semibold text-gray-100">{{ item.title }}</h4>
                      @if (item.before) { <p class="text-gray-400"><strong>Antes:</strong> {{ item.before }}</p><p><strong>Agora:</strong> {{ item.now }}</p> } @else { <p>{{ item.now }}</p> }
                      @if (item.link; as link) { <a class="inline-block text-purple-400 hover:text-purple-300" [routerLink]="link.route" [queryParams]="link.query">{{ link.label }}</a> }</li>
                  }
                </ul></section>
            }
          </div>
        </details>
      }
    </div>`,
})
export class PatchNotesPageComponent {
  readonly notes = PATCH_NOTES.map(view);
  readonly target = inject(ActivatedRoute).snapshot.fragment;

  constructor() {
    const document = inject(DOCUMENT);
    if (this.target) afterNextRender(() => document.getElementById(this.target!)?.scrollIntoView());
  }
}
