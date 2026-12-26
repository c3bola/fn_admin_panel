import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsGroup, FortcardsGroupKind, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { changedCards } from './labels';

interface GroupForm { id: number | null; name: string; kind: FortcardsGroupKind }
const EMPTY: GroupForm = { id: null, name: '', kind: 'custom' };

/** Eventos e grupos de cards: criar, renomear, excluir e liberar ou recolher um grupo inteiro. */
@Component({
  selector: 'app-fortcards-groups',
  imports: [DecimalPipe, FormsModule, ModalComponent],
  template: `
    <app-modal heading="Eventos e grupos" subtitle="Um grupo reúne cards para filtrar e para liberar ou recolher de uma vez." width="max-w-3xl" (closed)="closed.emit()">
      <form class="flex flex-wrap items-end gap-3 mb-5" (submit)="$event.preventDefault(); save()">
        <div class="flex-1 min-w-48"><label class="field-label" for="fc-g-name">{{ form().id ? 'Editar grupo' : 'Novo grupo' }}</label><input id="fc-g-name" name="name" maxlength="60" class="field" placeholder="Ex.: Volta às aulas" [ngModel]="form().name" (ngModelChange)="patch({ name: $event })"></div>
        <div><label class="field-label" for="fc-g-kind">Tipo</label><select id="fc-g-kind" name="kind" class="field" [ngModel]="form().kind" (ngModelChange)="patch({ kind: $event })"><option value="custom">Grupo do painel</option><option value="event">Evento</option></select></div>
        @if (form().id) { <button type="button" class="btn-ghost" (click)="form.set(empty)">Cancelar</button> }
        <button type="submit" class="btn-primary" [disabled]="busy() || !form().name.trim()">{{ form().id ? 'Salvar' : 'Criar' }}</button>
      </form>
      <p class="text-[11px] text-gray-500 mb-4">Eventos aparecem também no filtro do site; grupos do painel, só aqui. Para pôr cards em um grupo, filtre ou marque os cards na lista e use “Pôr no grupo”.</p>
      @for (section of sections(); track section.label) {
        <h4 class="field-label mt-4">{{ section.label }}</h4>
        <ul class="panel divide-y divide-gray-800/40">
          @for (group of section.groups; track group.id) {
            <li class="p-3 flex flex-wrap items-center gap-2">
              <span class="flex-1 min-w-40"><span class="block font-bold text-sm">{{ group.name }}</span>
                <span class="block text-[11px] text-gray-500">{{ group.availableCards | number: '1.0-0' : 'pt-BR' }} de {{ group.cards | number: '1.0-0' : 'pt-BR' }} disponíveis{{ group.isAutomatic ? ' · classificado sozinho' : '' }}</span></span>
              <button type="button" class="btn-ghost" (click)="view.emit(group.id)">Ver cards</button>
              <button type="button" class="btn-ghost" [disabled]="busy() || group.availableCards === group.cards" (click)="setStatus(group, true)">Liberar</button>
              <button type="button" class="btn-ghost" [disabled]="busy() || !group.availableCards" (click)="setStatus(group, false)">Recolher</button>
              <button type="button" class="btn-ghost" [attr.aria-label]="'Editar ' + group.name" (click)="form.set({ id: group.id, name: group.name, kind: group.kind })">Editar</button>
              <button type="button" class="btn-danger" [disabled]="busy()" [attr.aria-label]="'Excluir ' + group.name" (click)="remove(group)">Excluir</button>
            </li>
          } @empty { <li class="p-4 text-center text-sm text-gray-500">Nenhum ainda.</li> }
        </ul>
      }
    </app-modal>`,
})
export class FortcardsGroupsComponent {
  private readonly api = inject(FortcardsService);
  readonly groups = input.required<FortcardsGroup[]>();
  readonly closed = output<void>();
  readonly changed = output<void>();
  readonly view = output<number>();
  readonly empty = EMPTY;
  readonly form = signal<GroupForm>(EMPTY);
  readonly busy = signal(false);
  readonly sections = computed(() => [
    { label: 'Eventos', groups: this.groups().filter((group) => group.kind === 'event') },
    { label: 'Grupos do painel', groups: this.groups().filter((group) => group.kind === 'custom') },
  ]);

  patch(change: Partial<GroupForm>) { this.form.update((form) => ({ ...form, ...change })); }

  async save() {
    const { id, name, kind } = this.form();
    if (!name.trim() || this.busy()) return;
    const input = { name: name.trim(), kind };
    if (await this.run(id ? this.api.updateFortcardsGroup(id, input) : this.api.createFortcardsGroup(input), 'Grupo salvo.')) this.form.set(EMPTY);
  }

  async setStatus(group: FortcardsGroup, isAvailable: boolean) {
    const text = isAvailable
      ? `Todos os cards do grupo passam a sair nos pacotinhos, inclusive os pendentes.`
      : `Nenhum card do grupo sai mais nos pacotinhos. Quem já tem continua com eles.`;
    if (!(await confirmAction(`${isAvailable ? 'Liberar' : 'Recolher'} os cards de ${group.name}?`, text, isAvailable ? 'Liberar' : 'Recolher', !isAvailable))) return;
    const result = await this.run(this.api.setFortcardsCardStatus({ filter: { groupId: group.id }, status: isAvailable ? 'available' : 'hidden' }));
    if (result) toast('success', changedCards(result.updated));
  }

  async remove(group: FortcardsGroup) {
    if (!(await confirmAction(`Excluir ${group.name}?`, 'Os cards continuam como estão; só deixam de estar reunidos.', 'Excluir'))) return;
    await this.run(this.api.deleteFortcardsGroup(group.id), 'Grupo excluído.');
    if (this.form().id === group.id) this.form.set(EMPTY);
  }

  private async run<T>(call: Parameters<typeof request<T>>[0], done?: string) {
    this.busy.set(true);
    const result = await request<T>(call, done);
    this.busy.set(false);
    if (result !== undefined) this.changed.emit();
    return result;
  }
}
