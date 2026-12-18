import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ExternalLink, List, LucideAngularModule, Pencil, Plus, Send, Trash2 } from 'lucide-angular';
import { MessageExtra, Partner, PartnerPost, SupportService, Ticket, TicketDetail } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { AvatarPipe } from '../../../shared/utils/format';

const KEYWORD_RE = /^[\p{L}\p{N}_-]{1,50}$/u;

@Component({
  selector: 'app-support',
  imports: [DatePipe, FormsModule, LucideAngularModule, AvatarPipe, ModalComponent, PageHeaderComponent],
  templateUrl: './support.html',
})
export class SupportComponent {
  private readonly api = inject(SupportService);
  readonly tab = signal<'tickets' | 'extras' | 'partners'>('tickets');
  readonly tabs = [{ id: 'tickets', label: 'Atendimentos' }, { id: 'extras', label: 'Respostas rápidas' }, { id: 'partners', label: 'Parceiros' }] as const;
  readonly tickets = signal<Ticket[] | null>(null);
  readonly extras = signal<MessageExtra[] | null>(null);
  readonly partners = signal<Partner[] | null>(null);
  readonly detail = signal<TicketDetail | null>(null);
  readonly editing = signal<{ isNew: boolean; extra: MessageExtra | null } | null>(null);
  readonly addingPartner = signal(false);
  readonly partnerPosts = signal<{ partner: Partner; posts: PartnerPost[] | null } | null>(null);
  readonly saving = signal(false);
  readonly statusLabel: Record<Ticket['status'], string> = { open: 'Aguardando', in_progress: 'Em atendimento', closed: 'Encerrado' };
  readonly statusClass: Record<Ticket['status'], string> = { open: 'bg-orange-500/10 text-orange-400', in_progress: 'bg-blue-500/10 text-blue-400', closed: 'bg-gray-700/40 text-gray-400' };
  status: Ticket['status'] | '' = '';
  form = { keyword: '', text: '' };
  replyText = '';
  partnerForm = { telegramId: '', name: '', description: '', inviteLink: '' };

  readonly Plus = Plus;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly ExternalLink = ExternalLink;
  readonly Send = Send;
  readonly List = List;

  constructor() {
    void this.loadTickets();
    void this.loadExtras();
    void this.loadPartners();
  }

  async loadTickets() {
    const tickets = await request(this.api.listTickets(this.status || undefined));
    if (tickets) this.tickets.set(tickets);
  }

  async loadExtras() {
    const extras = await request(this.api.listExtras());
    if (extras) this.extras.set(extras);
  }

  async loadPartners() {
    const partners = await request(this.api.listPartners());
    if (partners) this.partners.set(partners);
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
    this.form = { keyword: extra?.keyword ?? '', text: extra?.text ?? '' };
    this.editing.set({ isNew: !extra, extra: extra ?? null });
  }

  get normalizedKeyword() {
    return this.form.keyword.trim().replace(/^#+/, '').toLowerCase();
  }

  get canSaveExtra() {
    const current = this.editing();
    if (!current || this.saving()) return false;
    const validKey = current.isNew ? KEYWORD_RE.test(this.normalizedKeyword) : Boolean(this.normalizedKeyword);
    return validKey && Boolean(this.form.text.trim() || current.extra?.mediaType);
  }

  async saveExtra() {
    if (!this.canSaveExtra) return;
    const extra = this.editing()!.extra;
    const keyword = this.normalizedKeyword;
    this.saving.set(true);
    // A mídia só pode ser trocada pelo Telegram; aqui ela é mantida.
    const saved = await request(this.api.saveExtra(keyword, { text: this.form.text.trim() || null, mediaType: extra?.mediaType ?? null, telegramFileId: extra?.telegramFileId ?? null }), 'Resposta salva.');
    this.saving.set(false);
    if (!saved) return;
    this.editing.set(null);
    await this.loadExtras();
  }

  async deleteExtra(extra: MessageExtra) {
    if (!(await confirmAction(`Excluir #${extra.keyword}?`, 'O bot deixa de responder a esta palavra.', 'Excluir'))) return;
    if (await request(this.api.deleteExtra(extra.keyword), 'Resposta excluída.') !== undefined) await this.loadExtras();
  }

  openPartnerForm() {
    this.partnerForm = { telegramId: '', name: '', description: '', inviteLink: '' };
    this.addingPartner.set(true);
  }

  get canSavePartner() {
    return !this.saving() && /^\d{1,15}$/.test(this.partnerForm.telegramId.trim()) && Boolean(this.partnerForm.name.trim());
  }

  async savePartner() {
    if (!this.canSavePartner) return toast('warning', 'Informe um ID do Telegram numérico e o nome do parceiro.');
    this.saving.set(true);
    const saved = await request(this.api.savePartner({
      telegramId: Number(this.partnerForm.telegramId.trim()),
      name: this.partnerForm.name.trim(),
      description: this.partnerForm.description.trim() || null,
      inviteLink: this.partnerForm.inviteLink.trim() || null,
    }), 'Parceiro salvo.');
    this.saving.set(false);
    if (!saved) return;
    this.addingPartner.set(false);
    await this.loadPartners();
  }

  async openPartnerPosts(partner: Partner) {
    this.partnerPosts.set({ partner, posts: null });
    const posts = await request(this.api.listPartnerPosts(partner.id));
    if (this.partnerPosts()?.partner.id === partner.id) {
      this.partnerPosts.set({ partner, posts: posts ?? [] });
    }
  }

  async removePartner(partner: Partner) {
    if (!(await confirmAction(`Remover ${partner.name}?`, 'A pessoa deixa de poder divulgar como parceira.', 'Remover'))) return;
    if (await request(this.api.removePartner(partner.id), 'Parceria removida.') === undefined) return;
    this.partners.update((partners) => partners?.filter((item) => item.id !== partner.id) ?? null);
  }
}
