import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { ContentsService, ContentSummary, ElementalEvent } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { confirmAction, request } from '../../../../shared/utils/feedback';

const KINDS: { id: ElementalEvent.KindEnum; label: string }[] = [
  { id: 'retorno', label: 'Retorno' }, { id: 'lancamento', label: 'Lançamento' }, { id: 'temporada', label: 'Temporada' }, { id: 'evento', label: 'Evento' }];

/** Calendário de lançamentos e retornos exibido no site do Elementário. */
@Component({
  selector: 'app-elemental-calendar',
  host: { class: 'block space-y-4' },
  imports: [DatePipe, FormsModule, LucideDynamicIcon, ModalComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Lançamentos, retornos e eventos do site. O calendário só avisa: para liberar um elemental, use a aba Elementais.</p>
      <button type="button" class="btn-primary shrink-0" (click)="selected.set({ title: '', kind: 'lancamento', startsOn: '', elementalIds: [] })"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo evento</button></div>
    <ul class="panel divide-y divide-gray-800/40">
      @for (item of events(); track item.id) {
        <li><button type="button" class="w-full p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-colors" (click)="selected.set(item)">
          <span class="w-24 shrink-0 text-sm font-bold text-purple-300">{{ item.startsOn | date: 'dd/MM/yyyy' }}</span>
          <span class="flex-1 min-w-0"><span class="block font-bold truncate">{{ item.title }}</span><span class="block text-xs text-gray-500 truncate">{{ names(item) }}</span></span>
          <span class="badge bg-purple-600/20 text-purple-300">{{ kindLabel(item) }}</span>
        </button></li>
      } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ events() ? 'Nenhum evento cadastrado.' : 'Carregando...' }}</li> }
    </ul>

    @if (form(); as item) {
      <app-modal [heading]="item.id ? 'Editar evento' : 'Novo evento'" (closed)="selected.set(null)">
        <div class="space-y-4">
          <div class="grid sm:grid-cols-[1fr_180px] gap-4">
            <div><label class="field-label" for="ev-title">Título</label><input id="ev-title" maxlength="100" class="field" [(ngModel)]="item.title"></div>
            <div><label class="field-label" for="ev-kind">Tipo</label><select id="ev-kind" class="field" [(ngModel)]="item.kind">@for (option of kinds; track option.id) { <option [value]="option.id">{{ option.label }}</option> }</select></div>
          </div>
          <div><label class="field-label" for="ev-description">Descrição</label><textarea id="ev-description" rows="2" maxlength="500" class="field resize-none" [(ngModel)]="item.description"></textarea></div>
          <div class="grid sm:grid-cols-3 gap-4">
            <div><label class="field-label" for="ev-start">Início</label><input id="ev-start" type="date" class="field" [(ngModel)]="item.startsOn"></div>
            <div><label class="field-label" for="ev-end">Fim (opcional)</label><input id="ev-end" type="date" class="field" [min]="item.startsOn" [(ngModel)]="item.endsOn"></div>
            <div><label class="field-label" for="ev-mystery">Ainda secretos</label><input id="ev-mystery" type="number" min="0" max="20" class="field" [(ngModel)]="item.mysteryCount"></div>
          </div>
          <div><span class="field-label">Elementais que aparecem no evento</span>
            <div class="max-h-52 overflow-y-auto custom-scrollbar grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm text-gray-300">
              @for (option of options(); track option.id) { <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" class="accent-purple-600" [checked]="item.elementalIds.includes(option.id)" (change)="toggle(option.id)"> <span class="truncate">{{ option.name }}</span></label> }
              @empty { <p class="col-span-full text-gray-500">Nenhum elemental cadastrado.</p> }
            </div></div>
        </div>
        <div footer class="flex gap-2">@if (item.id) { <button type="button" class="btn-danger" (click)="remove(item.id)">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="selected.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.title.trim() || !item.startsOn" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class CalendarComponent {
  private readonly api = inject(ContentsService);
  readonly contents = input.required<ContentSummary[]>();
  readonly options = computed(() => this.contents().filter((item) => item.type === 'elemental').map((item) => ({ id: Number(item.id), name: item.name })));
  readonly events = signal<ElementalEvent[] | null>(null);
  readonly selected = signal<ElementalEvent | null>(null);
  readonly form = linkedSignal(() => structuredClone(this.selected()));
  readonly saving = signal(false);
  readonly kinds = KINDS;
  readonly Plus = Plus;

  constructor() { void this.load(); }
  private async load() { this.events.set(await request(this.api.listElementalEvents()) ?? []); }

  kindLabel(item: ElementalEvent) { return KINDS.find((kind) => kind.id === item.kind)?.label; }
  names(item: ElementalEvent) {
    const names = this.options().filter((option) => item.elementalIds.includes(option.id)).map((option) => option.name);
    return [...names, ...(item.mysteryCount ? [`${item.mysteryCount} ainda secretos`] : [])].join(', ') || item.description;
  }

  toggle(id: number) {
    this.form.update((form) => form && { ...form, elementalIds: form.elementalIds.includes(id) ? form.elementalIds.filter((item) => item !== id) : [...form.elementalIds, id] });
  }

  async save() {
    const form = this.form()!;
    const input = { ...form, endsOn: form.endsOn || null, mysteryCount: form.mysteryCount ?? 0 };
    this.saving.set(true);
    const result = await request(form.id ? this.api.updateElementalEvent(form.id, input) : this.api.createElementalEvent(input), 'Evento salvo.');
    this.saving.set(false);
    if (result) this.reload();
  }

  async remove(id: string) {
    if (!(await confirmAction('Excluir este evento?', 'Ele sai do calendário do site.', 'Excluir'))) return;
    if (await request(this.api.deleteElementalEvent(id), 'Evento excluído.') !== undefined) this.reload();
  }

  private reload() { this.selected.set(null); void this.load(); }
}
