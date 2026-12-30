import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PatchNote, PatchNoteChange, PatchNotesService } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { request } from '../../shared/utils/feedback';

type Group = 'news' | 'rules' | 'fixes';
const GROUPS: { key: Group; title: string }[] = [{ key: 'news', title: 'Novidades' }, { key: 'rules', title: 'O que passou a funcionar diferente' }, { key: 'fixes', title: 'Correções' }];

/** Campos vazios somem: um item sem título e sem texto foi apagado por quem edita. */
export function cleanChanges(changes: PatchNoteChange[]): PatchNoteChange[] {
  return changes.map(({ title, before, now, link }) => ({ title: title.trim(), ...(before?.trim() ? { before: before.trim() } : {}), now: now.trim(), ...(link ? { link } : {}) }))
    .filter((change) => change.title || change.now);
}

/** Correção de uma nota. Depois dela, um novo deploy não troca mais o texto. */
@Component({
  selector: 'app-patch-note-form',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal heading="Corrigir patch note" subtitle="O que você salvar aqui não é trocado pelos próximos deploys." width="max-w-3xl" (closed)="closed.emit()">
      <form id="patch-note-form" class="space-y-6 text-sm" (ngSubmit)="save()">
        <label class="block space-y-1"><span class="text-gray-400">Título</span><input name="title" class="field w-full" required maxlength="200" [(ngModel)]="draft().title"></label>
        <label class="block space-y-1"><span class="text-gray-400">Resumo</span><textarea name="summary" class="field w-full" rows="3" required maxlength="2000" [(ngModel)]="draft().summary"></textarea></label>
        <label class="block space-y-1"><span class="text-gray-400">Para você conferir (um item por linha)</span><textarea name="todo" class="field w-full" rows="4" [(ngModel)]="draft().todo"></textarea></label>
        @for (group of groups; track group.key) {
          <fieldset class="space-y-3"><legend class="panel-title mb-2">{{ group.title }}</legend>
            @for (change of draft()[group.key]; track change) {
              <div class="rounded-xl border border-gray-800 p-4 space-y-2">
                <input class="field w-full" [name]="group.key + $index + 'title'" placeholder="Título" aria-label="Título do item" maxlength="200" [(ngModel)]="change.title">
                <textarea class="field w-full" [name]="group.key + $index + 'before'" rows="2" placeholder="Antes (opcional)" aria-label="Como era antes" maxlength="2000" [(ngModel)]="change.before"></textarea>
                <textarea class="field w-full" [name]="group.key + $index + 'now'" rows="2" placeholder="Agora" aria-label="Como ficou" maxlength="2000" [(ngModel)]="change.now"></textarea>
                <button type="button" class="text-xs text-red-400 hover:text-red-300" (click)="remove(group.key, change)">Remover item</button>
              </div>
            }
            <button type="button" class="btn-ghost" (click)="add(group.key)">Adicionar item</button>
          </fieldset>
        }
        @if (error()) { <p class="text-red-400" role="alert">{{ error() }}</p> }
      </form>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="submit" form="patch-note-form" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
    </app-modal>`,
})
export class PatchNoteFormComponent {
  private readonly api = inject(PatchNotesService);
  readonly note = input.required<PatchNote>();
  readonly closed = output<void>();
  readonly saved = output<PatchNote>();
  readonly saving = signal(false);
  readonly error = signal('');
  readonly groups = GROUPS;
  readonly draft = linkedSignal(() => {
    const { title, summary, todo, news, rules, fixes } = structuredClone(this.note());
    return { title, summary, todo: todo.join('\n'), news, rules, fixes };
  });

  add(group: Group) { this.draft.update((draft) => ({ ...draft, [group]: [...draft[group], { title: '', now: '' }] })); }
  remove(group: Group, change: PatchNoteChange) { this.draft.update((draft) => ({ ...draft, [group]: draft[group].filter((item) => item !== change) })); }

  async save() {
    if (this.saving()) return;
    const draft = this.draft();
    const [news, rules, fixes] = [draft.news, draft.rules, draft.fixes].map(cleanChanges);
    if (!draft.title.trim() || !draft.summary.trim()) return this.error.set('Preencha o título e o resumo.');
    if ([...news, ...rules, ...fixes].some((change) => !change.title || !change.now)) return this.error.set('Cada item precisa de título e do texto em “Agora”.');
    this.error.set('');
    this.saving.set(true);
    const note = await request(this.api.savePatchNote(this.note().id, {
      revision: this.note().revision, title: draft.title.trim(), summary: draft.summary.trim(), todo: draft.todo.split('\n').map((item) => item.trim()).filter(Boolean), news, rules, fixes }), 'Patch note corrigido.');
    this.saving.set(false);
    if (note) this.saved.emit(note);
  }
}
