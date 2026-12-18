import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ExternalLink, LucideAngularModule, Pencil, Plus, Trash2 } from 'lucide-angular';
import { MessageExtra, Partner, SupportService, Ticket, TicketDetail } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { AvatarPipe } from '../../../shared/utils/format';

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
  readonly statusLabel: Record<Ticket['status'], string> = { open: 'Aguardando', in_progress: 'Em atendimento', closed: 'Encerrado' };
  readonly statusClass: Record<Ticket['status'], string> = { open: 'bg-orange-500/10 text-orange-400', in_progress: 'bg-blue-500/10 text-blue-400', closed: 'bg-gray-700/40 text-gray-400' };
  status: Ticket['status'] | '' = '';
  form = { keyword: '', text: '' };

  readonly Plus = Plus;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly ExternalLink = ExternalLink;

  constructor() {
    void this.loadTickets();
    void this.loadExtras();
    void request(this.api.listPartners()).then((partners) => partners && this.partners.set(partners));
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
    const detail = await request(this.api.getTicket(ticket.id));
    if (detail) this.detail.set(detail);
  }

  async closeTicket(ticket: Ticket) {
    if (!(await confirmAction('Encerrar atendimento?', `O chamado de ${ticket.user.name} sai da fila.`, 'Encerrar'))) return;
    if (!(await request(this.api.closeTicket(ticket.id), 'Atendimento encerrado.'))) return;
    this.detail.set(null);
    await this.loadTickets();
  }

  editExtra(extra?: MessageExtra) {
    this.form = { keyword: extra?.keyword ?? '', text: extra?.text ?? '' };
    this.editing.set({ isNew: !extra, extra: extra ?? null });
  }

  async saveExtra() {
    const extra = this.editing()!.extra;
    const keyword = this.form.keyword.trim().replace(/^#/, '').toLowerCase();
    // A mídia só pode ser trocada pelo Telegram; aqui ela é mantida.
    const saved = await request(this.api.saveExtra(keyword, { text: this.form.text.trim() || null, mediaType: extra?.mediaType ?? null, telegramFileId: extra?.telegramFileId ?? null }), 'Resposta salva.');
    if (!saved) return;
    this.editing.set(null);
    await this.loadExtras();
  }

  async deleteExtra(extra: MessageExtra) {
    if (!(await confirmAction(`Excluir #${extra.keyword}?`, 'O bot deixa de responder a esta palavra.', 'Excluir'))) return;
    if (await request(this.api.deleteExtra(extra.keyword), 'Resposta excluída.') !== undefined) await this.loadExtras();
  }

  async removePartner(partner: Partner) {
    if (!(await confirmAction(`Remover ${partner.name}?`, 'A pessoa deixa de poder divulgar como parceira.', 'Remover'))) return;
    if (await request(this.api.removePartner(partner.id), 'Parceria removida.') === undefined) return;
    this.partners.update((partners) => partners?.filter((item) => item.id !== partner.id) ?? null);
  }
}
