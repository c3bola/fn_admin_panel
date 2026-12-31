import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAlertTriangle as AlertTriangle, LucideBan as Ban, LucideClock as Clock, LucideCrown as Crown, LucideFileText as FileText, LucideGift as Gift, LucideDynamicIcon, LucideIconInput, LucidePencil as Pencil, LucidePlus as Plus, LucideShieldAlert as ShieldAlert, LucideTerminal as Terminal, LucideTrash2 as Trash2, LucideUndo2 as Undo2, LucideUsers as Users, LucideVolumeX as VolumeX } from '@lucide/angular';
import { Member, MembersService, ModerationRecord, ModerationRequest, Role, StaffNote, TimelineEvent } from '../../../../core/api/generated';
import { SessionService } from '../../../../core/auth/session.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, promptText, request, toast } from '../../../../shared/utils/feedback';
import { AvatarPipe, RelativeTimePipe } from '../../../../shared/utils/format';
import { themeClasses } from '../../../../shared/utils/icons';
import { ModerationDialogComponent } from '../moderation-dialog';
import { MemberAccessComponent } from './member-access';

const EVENTS: Record<TimelineEvent['type'], { icon: LucideIconInput; color: string }> = {
  warn: { icon: AlertTriangle, color: 'yellow' },
  mute: { icon: VolumeX, color: 'orange' },
  ban: { icon: Ban, color: 'red' },
  command: { icon: Terminal, color: 'green' },
  group: { icon: Users, color: 'purple' },
  subscription: { icon: Crown, color: 'yellow' },
  giveaway: { icon: Gift, color: 'pink' },
};

@Component({
  selector: 'app-member-details',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, PageHeaderComponent, AvatarPipe, RelativeTimePipe, MemberAccessComponent, ModerationDialogComponent],
  templateUrl: './member-details.html',
})
export class MemberDetailsComponent {
  private readonly members = inject(MembersService);
  private readonly session = inject(SessionService);
  readonly id = input.required<string>();

  readonly member = signal<Member | null>(null);
  readonly timeline = signal<TimelineEvent[]>([]);
  readonly actions = signal<ModerationRecord[]>([]);
  readonly notes = signal<StaffNote[]>([]);
  readonly roles = signal<Role[]>([]);
  readonly moderating = signal<ModerationRequest['actionType'] | null>(null);
  readonly savingNote = signal(false);
  readonly undoing = signal(false);
  readonly isOwner = computed(() => Boolean(this.session.currentUser()?.is_owner));
  readonly canChangeRole = computed(() => {
    const member = this.member();
    const current = this.session.currentUser();
    return Boolean(member && current?.is_owner && member.id !== current.id);
  });
  readonly canModerate = computed(() => {
    const member = this.member();
    const current = this.session.currentUser();
    if (!member || (current && member.id === current.id)) return false;
    if (member.role === 'SuperAdmin') return false;
    if (member.role === 'Admin') return Boolean(current?.is_owner);
    return true;
  });
  readonly event = (type: TimelineEvent['type']) => EVENTS[type] ?? EVENTS['command'];
  readonly themeClasses = themeClasses;
  readonly actionLabel: Record<string, string> = { warn: 'Advertência', mute: 'Silenciamento', ban: 'Banimento' };
  readonly actionStatus: Record<string, string> = { active: 'Ativa', revoked: 'Retirada', expired: 'Encerrada', failed: 'Não aplicada' };
  newNote = '';

  readonly AlertTriangle = AlertTriangle;
  readonly Ban = Ban;
  readonly VolumeX = VolumeX;
  readonly Clock = Clock;
  readonly FileText = FileText;
  readonly ShieldAlert = ShieldAlert;
  readonly Pencil = Pencil;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly Undo2 = Undo2;

  constructor() {
    effect(() => {
      if (this.isOwner() && !this.roles().length) {
        void request(this.members.membersRolesGet()).then((roles) => this.roles.set(roles ?? []));
      }
    });
    effect(() => {
      this.member.set(null);
      void this.load(this.id());
    });
  }

  async load(id = this.id()) {
    const [member, timeline, actions, notes] = await Promise.all([
      request(this.members.membersMemberIdGet(id)), request(this.members.membersMemberIdTimelineGet(id)),
      request(this.members.membersMemberIdActionsGet(id)), request(this.members.membersMemberIdNotesGet(id)),
    ]);
    if (id !== this.id()) return;
    this.member.set(member ?? null);
    this.timeline.set(timeline ?? []);
    this.actions.set(actions ?? []);
    this.notes.set(notes ?? []);
  }

  async moderated() {
    this.moderating.set(null);
    await this.load();
  }

  async revoke(action: ModerationRecord) {
    if (!(await confirmAction(`Retirar ${this.actionLabel[action.type].toLowerCase()}?`, 'O bot também desfaz a restrição no Telegram.', 'Retirar'))) return;
    if (await request(this.members.membersMemberIdActionsActionIdDelete(this.id(), action.id), 'Punição retirada.')) await this.load();
  }

  /** Em todos os grupos, o do Clubinho incluído. Serve também para quem foi banido direto no Telegram, de que o painel não tem registro. */
  async undoBan() {
    const member = this.member();
    if (!member || this.undoing()) return;
    if (!(await confirmAction('Desfazer o banimento?', `${member.name} é liberado em todos os grupos, incluindo o do Clubinho, e recebe um aviso no privado. Quem assina recupera os benefícios e recebe o convite do grupo.`, 'Desfazer banimento'))) return;
    this.undoing.set(true);
    const result = await request(this.members.membersMemberIdReleaseBanPost(member.id));
    this.undoing.set(false);
    if (!result) return;
    const notice = result.isNotified ? 'A pessoa foi avisada no privado.' : 'A pessoa não pôde ser avisada: ela nunca iniciou o bot ou o bloqueou.';
    if (result.failedGroups.length) toast('warning', `O Telegram recusou em: ${result.failedGroups.join(', ')}. Confira se o bot é administrador e tente de novo.`);
    else if (!result.wasBanned) toast('info', 'Esta pessoa não estava banida em nenhum grupo.');
    else toast('success', `Banimento desfeito. ${notice}`);
    await this.load(member.id);
  }

  async editReason(action: ModerationRecord) {
    const reason = await promptText(`Editar motivo (${this.actionLabel[action.type]})`, {
      value: action.reason ?? '',
      required: true,
      maxLength: 500,
    });
    if (!reason || reason.trim() === (action.reason ?? '').trim()) return;
    const updated = await request(
      this.members.membersMemberIdActionsActionIdPatch(this.id(), action.id, { reason: reason.trim() }),
      'Motivo atualizado.',
    );
    if (updated) this.actions.update((items) => items.map((item) => item.id === updated.id ? updated : item));
  }

  async changeRole(select: HTMLSelectElement) {
    const role = this.roles().find((item) => item.id === Number(select.value));
    select.value = '';
    const member = this.member();
    if (!role || !member) return;
    const text = role.isOwner
      ? `${member.name} passará a ser SuperAdmin, com acesso total para gerenciar papéis, painel e todos os bots.`
      : role.isAdmin
        ? `${member.name} passa a entrar no painel, mas só vê o que você liberar em "Acesso ao painel", nesta mesma página.`
        : `${member.name} ficará com o papel ${role.name}.`;
    if (!(await confirmAction(`Definir como ${role.name}?`, text, 'Alterar papel', role.isAdmin || role.isOwner))) return;
    const updated = await request(this.members.membersMemberIdPatch(member.id, { roleId: role.id }), 'Papel alterado.');
    if (updated) this.member.set(updated);
  }

  async addNote() {
    if (this.savingNote() || !this.newNote.trim()) return;
    this.savingNote.set(true);
    const note = await request(this.members.membersMemberIdNotesPost(this.id(), { text: this.newNote.trim() }), 'Observação salva.');
    this.savingNote.set(false);
    if (!note) return;
    this.newNote = '';
    this.notes.update((notes) => [note, ...notes]);
  }

  async deleteNote(note: StaffNote) {
    if (!(await confirmAction('Apagar observação?', note.text, 'Apagar'))) return;
    if (await request(this.members.membersMemberIdNotesNoteIdDelete(this.id(), note.id), 'Observação apagada.') === undefined) return;
    this.notes.update((notes) => notes.filter((item) => item.id !== note.id));
  }
}
