import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePencil as Pencil, LucideLink2Off as Unlink, LucidePlus as Plus, LucideSend as Send, LucideTrash2 as Trash2 } from '@lucide/angular';
import { MessageExtra, SupportService, Ticket, TicketDetail } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { AvatarPipe, isImageUrl } from '../../../shared/utils/format';

const KEYWORD_RE = /^[\p{L}\p{N}_-]{1,50}$/u;

@Component({
  selector: 'app-support',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, AvatarPipe, ImageInputComponent, ModalComponent, PageHeaderComponent],
  templateUrl: './support.html',
})
export class SupportComponent {
  private readonly api = inject(SupportService);
  readonly tab = signal<'tickets' | 'extras'>('tickets');
  readonly tabs = [{ id: 'tickets', label: 'Atendimentos' }, { id: 'extras', label: 'Respostas rápidas' }] as const;
  readonly tickets = signal<Ticket[] | null>(null);
  readonly extras = signal<MessageExtra[] | null>(null);
  readonly detail = signal<TicketDetail | null>(null);
  readonly editing = signal<{ isNew: boolean; extra: MessageExtra | null } | null>(null);
  readonly saving = signal(false);
  readonly statusLabel: Record<Ticket['status'], string> = { open: 'Aguardando', in_progress: 'Em atendimento', closed: 'Encerrado' };
  readonly statusClass: Record<Ticket['status'], string> = { open: 'bg-orange-500/10 text-orange-400', in_progress: 'bg-blue-500/10 text-blue-400', closed: 'bg-gray-700/40 text-gray-400' };
  /** Links do grupo da equipe que ainda não foram revogados. */
  readonly activeInvites = signal(0);
  readonly revoking = signal(false);
  status: Ticket['status'] | '' = '';
  readonly mediaLabel: Record<string, string> = { photo: 'Foto', video: 'Vídeo', animation: 'GIF', sticker: 'Figurinha', document: 'Arquivo', audio: 'Áudio', voice: 'Mensagem de voz' };
  form = { keyword: '', text: '', image: null as string | null | undefined, keepsTelegram: false };
  replyText = '';

  readonly Unlink = Unlink;
  readonly Plus = Plus;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly Send = Send;

  constructor() {
    void this.loadTickets();
    void this.loadExtras();
    void this.loadInvites();
  }

  private async loadInvites() {
    const invites = await request(this.api.countTicketInvites());
    if (invites) this.activeInvites.set(invites.active);
  }

  async revokeInvites() {
    if (!(await confirmAction('Revogar todos os links?', 'Nenhum link de atendimento já enviado vai abrir o grupo da equipe. Quem ainda não entrou precisa de um link novo.', 'Revogar'))) return;
    this.revoking.set(true);
    const result = await request(this.api.revokeTicketInvites());
    this.revoking.set(false);
    if (!result) return;
    this.activeInvites.set(result.remaining);
    const done = result.revoked === 1 ? '1 link revogado.' : `${result.revoked} links revogados.`;
    toast(result.remaining ? 'warning' : 'success', result.remaining ? `${done} ${result.remaining} ainda valem${result.error ? `: ${result.error}` : '. Revogue de novo para continuar.'}` : done);
  }

  async loadTickets() {
    const tickets = await request(this.api.listTickets(this.status || undefined));
    if (tickets) this.tickets.set(tickets);
  }

  async loadExtras() {
    const extras = await request(this.api.listExtras());
    if (extras) this.extras.set(extras);
  }

  async openTicket(ticket: Ticket) {
    this.replyText = '';
    const detail = await request(this.api.getTicket(ticket.id));
    if (detail) this.detail.set(detail);
  }

  async sendReply() {
    const current = this.detail();
    const text = this.replyText.trim();
    if (!current || !text || this.saving()) return;
    this.saving.set(true);
    const message = await request(this.api.replyTicket(current.ticket.id, { text }), 'Resposta enviada.');
    this.saving.set(false);
    if (!message) return;
    this.replyText = '';
    this.detail.update((item) => item ? {
      ticket: { ...item.ticket, status: item.ticket.status === 'open' ? 'in_progress' : item.ticket.status },
      messages: [...item.messages, message],
    } : null);
    void this.loadTickets();
  }

  async closeTicket(ticket: Ticket) {
    if (!(await confirmAction('Encerrar atendimento?', `O chamado de ${ticket.user.name} sai da fila e é encerrado no Telegram.`, 'Encerrar'))) return;
    if (!(await request(this.api.closeTicket(ticket.id), 'Atendimento encerrado.'))) return;
    this.detail.set(null);
    await this.loadTickets();
  }

  editExtra(extra?: MessageExtra) {
    this.form = { keyword: extra?.keyword ?? '', text: extra?.text ?? '', ...this.mediaOf(extra) };
    this.editing.set({ isNew: !extra, extra: extra ?? null });
  }

  /** A mídia é uma imagem da biblioteca (endereço) ou um arquivo que só existe no Telegram (identificador). */
  private mediaOf(extra?: MessageExtra) {
    const file = extra?.telegramFileId ?? null;
    const isImage = isImageUrl(file);
    return { image: isImage ? file : null, keepsTelegram: Boolean(file) && !isImage };
  }

  get normalizedKeyword() {
    return this.form.keyword.trim().replace(/^#+/, '').toLowerCase();
  }

  get canSaveExtra() {
    const current = this.editing();
    if (!current || this.saving()) return false;
    const validKey = current.isNew ? KEYWORD_RE.test(this.normalizedKeyword) : Boolean(this.normalizedKeyword);
    return validKey && Boolean(this.form.text.trim() || this.form.image || this.form.keepsTelegram);
  }

  async saveExtra() {
    if (!this.canSaveExtra) return;
    const extra = this.editing()!.extra;
    const keyword = this.normalizedKeyword;
    this.saving.set(true);
    const media = this.form.image ? { mediaType: 'photo' as const, telegramFileId: this.form.image }
      : this.form.keepsTelegram ? { mediaType: extra!.mediaType, telegramFileId: extra!.telegramFileId } : { mediaType: null, telegramFileId: null };
    const saved = await request(this.api.saveExtra(keyword, { text: this.form.text.trim() || null, ...media }), 'Resposta salva.');
    this.saving.set(false);
    if (!saved) return;
    this.editing.set(null);
    await this.loadExtras();
  }

  async deleteExtra(extra: MessageExtra) {
    if (!(await confirmAction(`Excluir #${extra.keyword}?`, 'O bot deixa de responder a esta palavra.', 'Excluir'))) return;
    if (await request(this.api.deleteExtra(extra.keyword), 'Resposta excluída.') !== undefined) await this.loadExtras();
  }
}
