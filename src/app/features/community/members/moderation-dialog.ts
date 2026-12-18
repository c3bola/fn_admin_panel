import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GroupsService, GroupSummary, Member, MembersService, ModerationRequest } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { request, toast } from '../../../shared/utils/feedback';

const ACTIONS = {
  warn: { title: 'Aplicar advertência', done: 'Advertência aplicada.', button: 'Advertir' },
  mute: { title: 'Silenciar membro', done: 'Membro silenciado.', button: 'Silenciar' },
  ban: { title: 'Banir membro', done: 'Membro banido.', button: 'Banir' },
};
const ESCALATION: Record<string, string> = { ban: 'banimento', mute: 'silenciamento' };

/** Punição pelo painel. O bot de moderação aplica no Telegram. */
@Component({
  selector: 'app-moderation-dialog',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal [heading]="texts().title" [subtitle]="member().name" width="max-w-md" (closed)="closed.emit()">
      <form id="moderation" class="space-y-4" (ngSubmit)="submit()">
        <div>
          <label class="field-label" for="moderation-group">Grupo</label>
          <select id="moderation-group" name="group" class="field" [(ngModel)]="groupId">
            <option value="">{{ action() === 'warn' ? 'Escolha o grupo' : 'Todos os grupos' }}</option>
            @for (group of groups(); track group.id) { <option [value]="group.id">{{ group.name }}</option> }
          </select>
        </div>
        @if (action() !== 'warn') {
          <div>
            <label class="field-label" for="moderation-hours">Duração em horas</label>
            <input id="moderation-hours" name="hours" type="number" min="1" max="8760" class="field" placeholder="Vazio: permanente" [(ngModel)]="hours">
          </div>
        }
        <div>
          <label class="field-label" for="moderation-reason">Motivo</label>
          <textarea id="moderation-reason" name="reason" rows="3" maxlength="500" class="field resize-none" [(ngModel)]="reason"></textarea>
        </div>
      </form>
      <div footer class="flex justify-end gap-2">
        <button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button>
        <button type="submit" form="moderation" class="btn-danger" [disabled]="saving() || !reason.trim() || (action() === 'warn' && !groupId)">{{ texts().button }}</button>
      </div>
    </app-modal>`,
})
export class ModerationDialogComponent {
  private readonly members = inject(MembersService);
  readonly member = input.required<Member>();
  readonly action = input.required<ModerationRequest['actionType']>();
  readonly closed = output<void>();
  readonly applied = output<void>();
  readonly groups = signal<GroupSummary[]>([]);
  readonly saving = signal(false);
  readonly texts = () => ACTIONS[this.action()];
  groupId = '';
  hours: number | null = null;
  reason = '';

  constructor() {
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
  }

  async submit() {
    this.saving.set(true);
    const result = await request(this.members.membersMemberIdActionsPost(this.member().id, {
      actionType: this.action(), reason: this.reason.trim(), durationHours: this.hours || null, groupId: this.groupId || null,
    }));
    this.saving.set(false);
    if (!result) return;
    if (result.failedGroups.length) toast('warning', `Registrado, mas o bot não conseguiu aplicar em: ${result.failedGroups.join(', ')}.`);
    else if (result.escalation) toast('warning', `Limite de ${result.warnLimit} advertências atingido: ${ESCALATION[result.escalation.type] ?? 'punição'} aplicado.`);
    else toast('success', this.texts().done);
    this.applied.emit();
  }
}
