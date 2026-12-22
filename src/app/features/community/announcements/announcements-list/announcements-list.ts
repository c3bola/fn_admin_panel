import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideClock as Clock, LucideDynamicIcon, LucideMegaphone as Megaphone, LucidePencil as Pencil, LucidePlus as Plus, LucideSearch as Search, LucideSend as Send, LucideTrash2 as Trash2, LucideUsers as Users } from '@lucide/angular';
import { Announcement, AnnouncementList, AnnouncementsService, GroupsService, GroupSummary } from '../../../../core/api/generated';
import { SessionService } from '../../../../core/auth/session.service';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { StatCardComponent } from '../../../../shared/ui/stat-card';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';

/** O campo `datetime-local` trabalha com a hora local, sem fuso. */
const toLocalInput = (date: string) => {
  const local = new Date(date);
  return new Date(local.getTime() - local.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

const STATUS: Record<Announcement['status'], string> = {
  Rascunho: 'bg-gray-700/40 text-gray-400', Agendado: 'bg-orange-500/10 text-orange-400', Enviando: 'bg-blue-500/10 text-blue-400', Enviado: 'bg-green-500/10 text-green-400',
};

@Component({
  selector: 'app-announcements-list',
  imports: [DatePipe, DecimalPipe, FormsModule, LucideDynamicIcon, ModalComponent, PageHeaderComponent, StatCardComponent, ToggleComponent],
  templateUrl: './announcements-list.html',
})
export class AnnouncementsListComponent {
  private readonly api = inject(AnnouncementsService);
  readonly bots = inject(SessionService).botsAccess;
  readonly list = signal<AnnouncementList | null>(null);
  readonly groups = signal<GroupSummary[]>([]);
  readonly search = signal('');
  readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.list()?.data ?? []).filter((item) => `${item.title} ${item.content}`.toLowerCase().includes(text));
  });
  readonly statusClass = (status: Announcement['status']) => STATUS[status];

  readonly editing = signal<{ id: string | null } | null>(null);
  readonly saving = signal(false);
  readonly targets = signal<Set<string>>(new Set());
  form = { botId: '', title: '', content: '', schedule: false, scheduleDate: '' };

  readonly Megaphone = Megaphone;
  readonly Users = Users;
  readonly Clock = Clock;
  readonly Plus = Plus;
  readonly Search = Search;
  readonly Send = Send;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;

  constructor() {
    void this.load();
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set(groups ?? []));
  }

  async load() {
    const list = await request(this.api.announcementsGet());
    if (list) this.list.set(list);
  }

  canEdit(item: Announcement) { return item.status === 'Rascunho' || item.status === 'Agendado'; }

  open(item?: Announcement) {
    const scheduled = item?.status === 'Agendado';
    this.form = {
      botId: item?.botId ?? this.bots().find((bot) => bot.id === 'guardaoi')?.id ?? this.bots()[0]?.id ?? '',
      title: item?.title ?? '', content: item?.content ?? '', schedule: scheduled, scheduleDate: scheduled ? toLocalInput(item.date) : '',
    };
    this.targets.set(new Set(item?.targetIds));
    this.editing.set({ id: item?.id ?? null });
  }

  toggleTarget(id: string) {
    this.targets.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  toggleAll() {
    this.targets.set(new Set(this.targets().size === this.groups().length ? [] : this.groups().map((group) => group.id)));
  }

  get isValid() {
    return Boolean(this.form.botId && this.form.title.trim() && this.form.content.trim() && this.targets().size && (!this.form.schedule || this.form.scheduleDate));
  }

  async save(draft: boolean) {
    if (!draft && !this.form.schedule && !(await confirmAction('Enviar agora?', `A mensagem vai para ${this.targets().size} destino(s).`, 'Enviar', false))) return;
    this.saving.set(true);
    const input = {
      botId: this.form.botId, title: this.form.title.trim(), content: this.form.content.trim(), targetIds: [...this.targets()], draft,
      scheduleDate: this.form.schedule && this.form.scheduleDate ? new Date(this.form.scheduleDate).toISOString() : null,
    };
    const id = this.editing()!.id;
    const saved = await request(id ? this.api.announcementsIdPut(id, input) : this.api.announcementsPost(input),
      draft ? 'Rascunho salvo.' : this.form.schedule ? 'Envio agendado.' : 'Envio iniciado.');
    this.saving.set(false);
    if (!saved) return;
    this.editing.set(null);
    await this.load();
  }

  async remove(item: Announcement) {
    const text = item.status === 'Enviado' ? 'Sai só do histórico: as mensagens enviadas continuam nos grupos.' : 'O comunicado não será enviado.';
    if (!(await confirmAction(`Excluir "${item.title}"?`, text, 'Excluir'))) return;
    if (await request(this.api.announcementsIdDelete(item.id), 'Comunicado excluído.') !== undefined) await this.load();
  }
}
