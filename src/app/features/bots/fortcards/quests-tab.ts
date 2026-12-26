import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { FortcardsChat, FortcardsQuest, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { COIN_OPTIONS, COINS, QUEST_KINDS, QUEST_OPTIONS } from './labels';

type QuestForm = Omit<FortcardsQuest, 'id' | 'completedBy'> & { id: number | null; completedBy: number };

@Component({
  selector: 'app-fortcards-quests',
  host: { class: 'block space-y-4' },
  imports: [FormsModule, LucideDynamicIcon, ModalComponent, ToggleComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Missões do comando /tarefas. Cada pessoa recebe a recompensa uma única vez.</p>
      <button type="button" class="btn-primary shrink-0" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova missão</button></div>
    <ul class="panel divide-y divide-gray-800/40">
      @for (quest of quests(); track quest.id) {
        <li><button type="button" class="w-full p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-colors" [class.opacity-50]="!quest.isActive" (click)="edit(quest)">
          <span class="flex-1 min-w-0"><span class="block font-bold text-sm truncate">{{ quest.title }}</span><span class="block text-xs text-gray-500 truncate">{{ kinds[quest.kind].label }}{{ quest.kind === 'cards' ? ': ' + quest.target : '' }}{{ quest.chat ? ': ' + chatName(quest.chat) : '' }}</span></span>
          <span class="badge bg-purple-600/20 text-purple-300">{{ coins[quest.rewardCoin] }} x{{ quest.rewardAmount }}</span>
          <span class="text-[11px] text-gray-500 w-24 text-right">{{ quest.completedBy }} {{ quest.completedBy === 1 ? 'concluiu' : 'concluíram' }}</span>
        </button></li>
      } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ quests() ? 'Nenhuma missão cadastrada.' : 'Carregando...' }}</li> }
    </ul>
    @if (form(); as item) {
      <app-modal [heading]="item.id ? 'Editar missão' : 'Nova missão'" width="max-w-lg" (closed)="form.set(null)">
        <div class="space-y-4">
          <div><label class="field-label" for="fc-q-title">Título</label><input id="fc-q-title" maxlength="100" class="field" [(ngModel)]="item.title"></div>
          <div><label class="field-label" for="fc-q-text">Descrição</label><textarea id="fc-q-text" rows="2" maxlength="190" class="field resize-none" [(ngModel)]="item.description"></textarea></div>
          <div><label class="field-label" for="fc-q-kind">O que a pessoa precisa fazer</label><select id="fc-q-kind" class="field" [ngModel]="item.kind" (ngModelChange)="form.set({ ...item, kind: $event })">@for (option of kindOptions; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select>
            <p class="text-[11px] text-gray-500 mt-1">{{ kinds[item.kind].hint }}</p></div>
          @if (item.kind === 'cards') { <div><label class="field-label" for="fc-q-target">Cards diferentes</label><input id="fc-q-target" type="number" min="1" max="10000" class="field" [(ngModel)]="item.target"></div> }
          @if (item.kind === 'join') {
            <div><label class="field-label" for="fc-q-community">Canal ou grupo</label>
              <select id="fc-q-community" class="field" [ngModel]="isTyping() ? 'other' : item.chat" (ngModelChange)="chooseChat($event)">
                <option [ngValue]="null" disabled>Escolha na lista...</option>
                @for (section of chatSections(); track section.label) { <optgroup [label]="section.label">@for (chat of section.chats; track chat.chat) { <option [ngValue]="chat.chat">{{ chat.name }}{{ chat.username ? ' (@' + chat.username + ')' : '' }}{{ chat.isBotAdmin ? '' : ' · bot não é administrador' }}</option> }</optgroup> }
                <option ngValue="other">Outro: digitar @usuario ou ID</option></select>
              @if (isTyping()) { <input id="fc-q-chat" aria-label="Usuário ou ID do canal ou grupo" maxlength="64" class="field mt-2" placeholder="@usuario ou -100..." [ngModel]="item.chat" (ngModelChange)="form.set({ ...item, chat: $event })"> }
              @if (chosen(); as chat) { @if (!chat.isBotAdmin) { <p class="text-[11px] text-amber-400 mt-1" role="status">Não consta um bot FortCards como administrador de {{ chat.name }}. Sem isso, ninguém consegue concluir a missão.</p> } }</div>
          }
          <div class="grid grid-cols-2 gap-4">
            <div><label class="field-label" for="fc-q-coin">Recompensa</label><select id="fc-q-coin" class="field" [(ngModel)]="item.rewardCoin">@for (option of coinOptions; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></div>
            <div><label class="field-label" for="fc-q-amount">Quantidade</label><input id="fc-q-amount" type="number" min="1" max="1000" class="field" [(ngModel)]="item.rewardAmount"></div>
            <div><label class="field-label" for="fc-q-order">Ordem</label><input id="fc-q-order" type="number" min="0" max="999" class="field" [(ngModel)]="item.displayOrder"></div>
            <div class="flex items-end justify-between text-sm text-gray-300 pb-2">Ativa <app-toggle label="Ativa" [checked]="item.isActive" (checkedChange)="item.isActive = $event"></app-toggle></div>
          </div>
        </div>
        <div footer class="flex gap-2">@if (item.id && !item.completedBy) { <button type="button" class="btn-danger" [disabled]="saving()" (click)="remove(item)">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="form.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.title.trim() || !item.rewardAmount || (item.kind === 'join' && !item.chat?.trim()) || (item.kind === 'cards' && !item.target)" (click)="save(item)">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class FortcardsQuestsComponent {
  private readonly api = inject(FortcardsService);
  readonly quests = signal<FortcardsQuest[] | null>(null);
  readonly form = signal<QuestForm | null>(null);
  readonly saving = signal(false);
  readonly chats = signal<FortcardsChat[]>([]);
  readonly isTyping = signal(false);
  readonly chosen = computed(() => this.findChat(this.form()?.chat));
  readonly chatSections = computed(() => [
    { label: 'Canais', chats: this.chats().filter((chat) => chat.type === 'channel') }, { label: 'Grupos', chats: this.chats().filter((chat) => chat.type === 'group') },
  ].filter((section) => section.chats.length));
  readonly kinds = QUEST_KINDS;
  readonly kindOptions = QUEST_OPTIONS;
  readonly coins = COINS;
  readonly coinOptions = COIN_OPTIONS;
  readonly Plus = Plus;

  constructor() {
    void this.load();
    void request(this.api.listFortcardsChats()).then((chats) => this.chats.set(chats ?? []));
  }

  /** Missões antigas podem guardar o @usuario em vez do ID. */
  private findChat(value?: string | null) {
    return value ? this.chats().find((chat) => chat.chat === value || `@${chat.username}`.toLowerCase() === value.toLowerCase()) : undefined;
  }
  chatName(value: string) { return this.findChat(value)?.name ?? value; }

  edit(quest: FortcardsQuest) {
    const known = this.findChat(quest.chat);
    this.isTyping.set(Boolean(quest.chat) && !known);
    this.form.set({ ...quest, chat: known?.chat ?? quest.chat });
  }

  chooseChat(value: string) {
    this.isTyping.set(value === 'other');
    this.form.update((item) => item && { ...item, chat: value === 'other' ? '' : value });
  }

  private async load() { this.quests.set(await request(this.api.listFortcardsQuests()) ?? []); }

  create() {
    this.isTyping.set(false);
    this.form.set({
      id: null, kind: 'cards', title: '', description: '', target: 10, chat: null, rewardCoin: 'coupon', rewardAmount: 1, isActive: true, displayOrder: this.quests()?.length ?? 0, completedBy: 0 });
  }

  async save({ id, completedBy: _completedBy, ...item }: QuestForm) {
    const input = { ...item, title: item.title.trim(), target: item.target || 1, chat: item.kind === 'join' ? item.chat?.trim() ?? null : null, displayOrder: item.displayOrder ?? 0 };
    this.saving.set(true);
    const saved = await request(id ? this.api.updateFortcardsQuest(id, input) : this.api.createFortcardsQuest(input), 'Missão salva.');
    this.saving.set(false);
    if (saved) this.close();
  }

  async remove(quest: QuestForm) {
    if (!(await confirmAction(`Excluir a missão ${quest.title}?`, 'Ela deixa de aparecer em /tarefas.', 'Excluir'))) return;
    if (await request(this.api.deleteFortcardsQuest(quest.id!), 'Missão excluída.') !== undefined) this.close();
  }

  private close() { this.form.set(null); void this.load(); }
}
