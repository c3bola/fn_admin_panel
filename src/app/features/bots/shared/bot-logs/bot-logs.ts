import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucidePencil as Pencil, LucideSend as Send, LucideSettings as Settings } from '@lucide/angular';
import { BotEvent, BotEventDestination, BotEventList, BotsService } from '../../../../core/api/generated';
import { MessageEditorComponent } from '../../../../shared/ui/message-editor';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { StatCardComponent } from '../../../../shared/ui/stat-card';
import { confirmAction, request } from '../../../../shared/utils/feedback';

const PAGE_SIZE = 50;

/** O que o bot fez e se o aviso chegou ao tópico da equipe. */
@Component({
  selector: 'app-bot-logs',
  imports: [DatePipe, FormsModule, RouterLink, LucideDynamicIcon, MessageEditorComponent, ModalComponent, PageHeaderComponent, StatCardComponent],
  templateUrl: './bot-logs.html',
})
export class BotLogsComponent {
  private readonly api = inject(BotsService);
  readonly botId = input.required<string>();
  readonly list = signal<BotEventList | null>(null);
  readonly events = signal<BotEvent[]>([]);
  readonly hasMore = signal(false);
  readonly loading = signal(false);
  readonly testing = signal<string | null>(null);

  kind = '';
  delivery: BotEvent['delivery'] | '' = '';

  readonly deliveryLabel: Record<BotEvent['delivery'], { text: string; color: string }> = {
    delivered: { text: 'Entregue', color: 'text-green-400' }, no_channel: { text: 'Sem destino', color: 'text-yellow-400' },
    failed: { text: 'Falhou', color: 'text-red-400' }, skipped: { text: 'Não enviado', color: 'text-gray-500' },
  };
  readonly outcomeLabel: Record<string, string> = { requested: 'Solicitado', applied: 'Aplicado', failed: 'Falhou', reverted: 'Revertido', pending: 'Pendente' };
  readonly destinationLabel: Record<BotEventDestination['status'], { text: string; color: string }> = {
    configured: { text: 'Configurado', color: 'text-green-400' }, fallback: { text: 'Usa o padrão', color: 'text-blue-400' }, missing: { text: 'Sem destino', color: 'text-yellow-400' },
  };
  readonly Send = Send;
  readonly Settings = Settings;
  readonly Pencil = Pencil;
  readonly editing = signal<{ event: BotEvent; html: string } | null>(null);
  readonly saving = signal(false);

  constructor() {
    effect(() => {
      this.botId();
      untracked(() => {
        this.kind = '';
        this.delivery = '';
        void this.load();
      });
    });
  }

  get kinds() { return (this.list()?.destinations ?? []).filter((item) => item.purpose.startsWith('log:')); }

  async load(more = false) {
    const botId = this.botId();
    const before = more ? this.events().at(-1)?.id : undefined;
    this.loading.set(true);
    const list = await request(this.api.listBotEvents(botId, this.kind || undefined, this.delivery || undefined, before));
    this.loading.set(false);
    if (!list || botId !== this.botId()) return;
    this.list.set(list);
    this.events.set(more ? [...this.events(), ...list.events] : list.events);
    this.hasMore.set(list.events.length === PAGE_SIZE);
  }

  edit(event: BotEvent) { this.editing.set({ event, html: event.messageHtml ?? '' }); }

  setText(html: string) { this.editing.update((current) => current && { ...current, html }); }

  /** A API só guarda o texto novo depois que o Telegram aceita a edição. */
  async saveText() {
    const current = this.editing();
    if (!current?.html.trim() || this.saving()) return;
    this.saving.set(true);
    const updated = await request(this.api.editBotEvent(this.botId(), current.event.id, { messageHtml: current.html.trim() }), 'Mensagem do log atualizada.');
    this.saving.set(false);
    if (!updated) return;
    this.events.update((events) => events.map((event) => event.id === updated.id ? updated : event));
    this.editing.set(null);
  }

  async test(destination: BotEventDestination) {
    if (!(await confirmAction('Enviar mensagem de teste?', `Um aviso de teste sai no destino de "${destination.label}", pelo mesmo bot que publica esse log. Os erros saem pelo bot registrador, quando o servidor tem um.`, 'Enviar', false))) return;
    this.testing.set(destination.purpose);
    await request(this.api.testBotLog(this.botId(), { purpose: destination.purpose }), 'Mensagem de teste enviada.');
    this.testing.set(null);
  }
}
