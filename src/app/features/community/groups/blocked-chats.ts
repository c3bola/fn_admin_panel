import { DatePipe } from '@angular/common';
import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BlockChatResult, BlockedChat, GroupsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, promptText, request, toast } from '../../../shared/utils/feedback';

/** Conta o que aconteceu com cada bot: o bloqueio vale mesmo quando algum não conseguiu sair na hora. */
function reportBlock({ bots, error }: BlockChatResult): void {
  const failed = bots.filter((bot) => bot.status === 'failed').map((bot) => bot.name);
  const left = bots.filter((bot) => bot.status === 'left').map((bot) => bot.name);
  if (error) toast('warning', 'Bloqueado. Os bots saem quando o gateway voltar a responder.');
  else if (failed.length) toast('warning', `Bloqueado, mas ainda não saíram: ${failed.join(', ')}. Eles tentam de novo na próxima mensagem do grupo.`);
  else toast('success', left.length ? `Bloqueado. Saíram: ${left.join(', ')}.` : 'Bloqueado. Nenhum bot estava lá.');
}

/** Pede o motivo, bloqueia e tira os bots. Falso quando a pessoa desiste ou a API recusa. */
export async function blockChat(api: GroupsService, chatId: string, name: string): Promise<boolean> {
  const reason = await promptText(`Bloquear ${name}?`, {
    label: 'Todos os bots saem agora e não ficam mais lá se alguém os adicionar. Motivo (opcional):', placeholder: 'Spam', confirm: 'Bloquear e sair', required: false, maxLength: 300,
  });
  if (reason === null) return false;
  const result = await request(api.groupsBlockedPost({ chatId, reason: reason || null }));
  if (result) reportBlock(result);
  return Boolean(result);
}

/** Lista dos grupos e canais bloqueados, para desfazer um engano ou bloquear pelo ID. */
@Component({
  selector: 'app-blocked-chats',
  imports: [DatePipe, FormsModule, ModalComponent],
  template: `
    <app-modal heading="Grupos e canais bloqueados" subtitle="Nenhum bot fica nestes chats, mesmo que alguém o adicione" (closed)="closed.emit()">
      <form class="flex flex-col sm:flex-row gap-2 mb-5" (ngSubmit)="add()">
        <input class="field flex-1" name="chatId" aria-label="ID do Telegram" placeholder="ID do Telegram, como -1001234567890" [(ngModel)]="chatId">
        <button type="submit" class="btn-primary" [disabled]="busy() || !chatId.trim()">Bloquear</button>
      </form>
      <ul class="divide-y divide-gray-800/60">
        @for (chat of chats(); track chat.chatId) {
          <li class="py-3 flex items-center gap-4">
            <div class="flex-1 min-w-0 text-sm">
              <p class="font-bold text-white truncate">{{ chat.name || 'Sem nome' }}@if (chat.type === 'channel') { <span class="badge bg-gray-500/10 text-gray-400 ml-2">Canal</span> }</p>
              <p class="text-xs text-gray-500"><span class="select-all">{{ chat.chatId }}</span> · {{ chat.createdAt | date:'dd/MM/yyyy HH:mm' }}{{ chat.blockedBy ? ' · ' + chat.blockedBy : '' }}</p>
              @if (chat.reason) { <p class="text-xs text-gray-400 break-words mt-0.5">{{ chat.reason }}</p> }
            </div>
            <button type="button" class="btn-ghost shrink-0" [disabled]="busy()" (click)="unblock(chat)">Desbloquear</button>
          </li>
        } @empty { <li class="py-8 text-center text-sm text-gray-500">{{ chats() ? 'Nenhum grupo ou canal bloqueado.' : 'Carregando...' }}</li> }
      </ul>
    </app-modal>`,
})
export class BlockedChatsComponent {
  private readonly api = inject(GroupsService);
  readonly closed = output<void>();
  /** Bloquear ou desbloquear muda a lista de grupos da página. */
  readonly changed = output<void>();
  readonly chats = signal<BlockedChat[] | null>(null);
  readonly busy = signal(false);
  chatId = '';

  constructor() {
    void this.load();
  }

  async add() {
    const chatId = this.chatId.trim();
    if (!/^-\d{1,20}$/.test(chatId)) return toast('warning', 'O ID de um grupo ou canal começa com sinal de menos, como -1001234567890.');
    this.busy.set(true);
    if (await blockChat(this.api, chatId, chatId)) {
      this.chatId = '';
      await this.load();
      this.changed.emit();
    }
    this.busy.set(false);
  }

  async unblock(chat: BlockedChat) {
    if (!(await confirmAction(`Desbloquear ${chat.name || chat.chatId}?`, 'Os bots não voltam sozinhos: alguém precisa adicioná-los de novo. As configurações que o grupo tinha continuam guardadas.', 'Desbloquear', false))) return;
    this.busy.set(true);
    if (await request(this.api.groupsBlockedChatIdDelete(chat.chatId), 'Desbloqueado.') !== undefined) {
      this.chats.update((chats) => chats?.filter((item) => item.chatId !== chat.chatId) ?? null);
      this.changed.emit();
    }
    this.busy.set(false);
  }

  private async load() {
    const chats = await request(this.api.groupsBlockedGet());
    if (chats) this.chats.set(chats);
  }
}
