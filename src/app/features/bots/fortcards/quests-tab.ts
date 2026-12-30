import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { FortcardsChat, FortcardsQuest, FortcardsQuestChannel, FortcardsQuestKind, FortcardsQuestOrder, FortcardsQuestRepeat, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { CoinNames } from './coin-names';
import { QUEST_KINDS, QUEST_ORDERS, QUEST_OPTIONS, questState, REPEAT_OPTIONS, repeatLabel, toLocalInput } from './labels';

/** As datas ficam como o campo `datetime-local` as escreve; vazias, não há data. */
type QuestForm = Omit<FortcardsQuest, 'id' | 'completions'> & { id: number | null; start: string; end: string };

@Component({
  selector: 'app-fortcards-quests',
  host: { class: 'block space-y-4' },
  imports: [DatePipe, FormsModule, LucideDynamicIcon, ModalComponent, ToggleComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Missões do comando /tarefas. Elas podem valer uma vez ou voltar de tempos em tempos, e ter data para começar e acabar.</p>
      <div class="flex flex-wrap items-center justify-end gap-3 shrink-0">
        @if (order(); as chosen) { <label class="text-xs text-gray-400 flex items-center gap-2" title="Vale no site, no /tarefas e nesta lista">Ordem <select class="field w-auto!" aria-label="Ordem das missões" [disabled]="ordering()" [ngModel]="chosen.by + '-' + chosen.direction" (ngModelChange)="setOrder($event)">@for (option of orders; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></label> }
      <button type="button" class="btn-primary" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova missão</button></div></div>
    <ul class="panel divide-y divide-gray-800/40">
      @for (quest of quests(); track quest.id) {
        <li><button type="button" class="w-full p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-colors" [class.opacity-50]="!quest.isActive" (click)="edit(quest)">
          <span class="flex-1 min-w-0"><span class="block font-bold text-sm truncate">{{ quest.title }}</span><span class="block text-xs text-gray-500 truncate">{{ kinds[quest.kind].label }}{{ kinds[quest.kind].target && !quest.chat ? ': ' + quest.target : '' }}{{ quest.chat ? ': ' + chatName(quest.chat) : '' }}{{ quest.repeatUnit ? ' · ' + repeat(quest) : '' }}@if (quest.startsAt && state(quest).label === 'Agendada') { · começa em {{ quest.startsAt | date:'dd/MM HH:mm' }} }@if (quest.endsAt) { · até {{ quest.endsAt | date:'dd/MM HH:mm' }} }</span></span>
          <span class="badge" [class]="state(quest).badge">{{ state(quest).label }}</span>
          <span class="badge bg-purple-600/20 text-purple-300">{{ coins.labels()[quest.rewardCoin] }} x{{ quest.rewardAmount }}</span>
          <span class="text-[11px] text-gray-500 w-24 text-right">{{ quest.completedBy }} {{ quest.completedBy === 1 ? 'concluiu' : 'concluíram' }}@if (quest.repeatUnit) { <span class="block">{{ quest.completions }} {{ quest.completions === 1 ? 'vez' : 'vezes' }}</span> }</span>
        </button></li>
      } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ quests() ? 'Nenhuma missão cadastrada.' : 'Carregando...' }}</li> }
    </ul>
    @if (form(); as item) {
      <app-modal [heading]="item.id ? 'Editar missão' : 'Nova missão'" width="max-w-lg" (closed)="form.set(null)">
        <div class="space-y-4">
          <div><label class="field-label" for="fc-q-title">Título</label><input id="fc-q-title" maxlength="100" class="field" [(ngModel)]="item.title"></div>
          <div><label class="field-label" for="fc-q-text">Descrição</label><textarea id="fc-q-text" rows="2" maxlength="190" class="field resize-none" [(ngModel)]="item.description"></textarea></div>
          <div><label class="field-label" for="fc-q-kind">O que a pessoa precisa fazer</label><select id="fc-q-kind" class="field" [ngModel]="item.kind" (ngModelChange)="setKind($event)">@for (option of kindOptions; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select>
            <p class="text-[11px] text-gray-500 mt-1">{{ kinds[item.kind].hint }}</p></div>
          @if (targetLabel(); as label) { <div><label class="field-label" for="fc-q-target">{{ label }}</label><input id="fc-q-target" type="number" min="1" max="10000" class="field" [(ngModel)]="item.target"></div> }
          @if (item.kind === 'follow') {
            <div><label class="field-label" for="fc-q-channel">Canal da Twitch</label>
              <select id="fc-q-channel" class="field" [ngModel]="item.chat ?? null" (ngModelChange)="form.set({ ...item, chat: $event })">
                <option [ngValue]="null">Qualquer canal de quem assina o Clubinho</option>
                @for (channel of channels(); track channel.chat) { <option [ngValue]="channel.chat" [disabled]="channel.isBlocked">{{ channel.name }}{{ channel.login ? ' (twitch.tv/' + channel.login + ')' : '' }} · {{ channel.isBlocked ? 'bloqueado' : channel.isMember ? 'Clubinho' : 'fora do Clubinho' }}{{ channel.canCheck || channel.isBlocked ? '' : ' · falta permitir a conferência' }}</option> }
                @if (item.chat && !channel()) { <option [ngValue]="item.chat">{{ chatName(item.chat) }} · não está mais na lista</option> }</select>
              <p class="text-[11px] text-gray-500 mt-1">{{ item.chat ? 'O link da missão abre este canal. Quem deixa de seguir perde a recompensa, e os cards comprados com ela ficam bloqueados até a pessoa voltar.' : 'O site mostra os canais que a pessoa ainda não segue. Deixar de seguir depois não tira a recompensa.' }} A lista tem todos os que ligaram “Sou streamer” em Conta > Streamer, no site.</p>
              @if (item.chat && !channel()?.canCheck) { <p class="text-[11px] text-amber-400 mt-1" role="status">{{ channel()?.name ?? 'Este canal' }} ainda não permite conferir quem o segue, e a missão não pode ficar ativa. Peça para a pessoa abrir Conta > Streamer no site e tocar em “Permitir a conferência”.</p> }</div>
          }
          @if (item.kind === 'join') {
            <div><label class="field-label" for="fc-q-community">Canal ou grupo</label>
              <select id="fc-q-community" class="field" [ngModel]="isTyping() ? 'other' : item.chat" (ngModelChange)="chooseChat($event)">
                <option [ngValue]="null" disabled>Escolha na lista...</option>
                @for (section of chatSections(); track section.label) { <optgroup [label]="section.label">@for (chat of section.chats; track chat.chat) { <option [ngValue]="chat.chat">{{ chat.name }}{{ chat.username ? ' (@' + chat.username + ')' : '' }}{{ chat.isBotAdmin ? '' : ' · bot não é administrador' }}</option> }</optgroup> }
                <option ngValue="other">Outro: digitar @usuario ou ID</option></select>
              @if (isTyping()) { <input id="fc-q-chat" aria-label="Usuário ou ID do canal ou grupo" maxlength="64" class="field mt-2" placeholder="@usuario ou -100..." [ngModel]="item.chat" (ngModelChange)="form.set({ ...item, chat: $event })"> }
              @if (chosen(); as chat) { @if (!chat.isBotAdmin) { <p class="text-[11px] text-amber-400 mt-1" role="status">Não consta um bot FortCards como administrador de {{ chat.name }}. Sem isso, ninguém consegue concluir a missão.</p> } }</div>
          }
          <fieldset class="space-y-3 rounded-xl border border-gray-800 p-3"><legend class="field-label px-1 !mb-0">Repetição e datas</legend>
            @if (kinds[item.kind].once) { <p class="text-[11px] text-gray-500">Este tipo vale uma vez só: repetido, pagaria de novo sem a pessoa fazer nada.</p> } @else {
              <div class="flex flex-wrap items-end gap-3">
                <div><label class="field-label" for="fc-q-repeat">Vale</label><select id="fc-q-repeat" class="field" [ngModel]="item.repeatUnit ?? null" (ngModelChange)="form.set({ ...item, repeatUnit: $event })"><option [ngValue]="null">Uma vez só</option>@for (option of repeatOptions; track option.value) { <option [ngValue]="option.value">De novo a cada: {{ option.label.toLowerCase() }}</option> }</select></div>
                @if (item.repeatUnit) { <div><label class="field-label" for="fc-q-every">Intervalo</label><input id="fc-q-every" type="number" min="1" max="365" class="field w-24!" [ngModel]="item.repeatEvery" (ngModelChange)="form.set({ ...item, repeatEvery: $event })"></div> }
              </div>
              @if (item.repeatUnit) { <p class="text-[11px] text-gray-500">Volta {{ repeat(item) }}, no horário de Brasília: {{ item.repeatUnit === 'hour' ? 'no início da hora' : item.repeatUnit === 'day' ? 'à meia-noite' : item.repeatUnit === 'week' ? 'na segunda-feira' : 'no dia 1º' }}. A contagem de quem não terminou também recomeça.</p> }
            }
            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="field-label" for="fc-q-start">Entra no ar em</label><input id="fc-q-start" type="datetime-local" class="field" [(ngModel)]="item.start"></div>
              <div><label class="field-label" for="fc-q-end">Sai do ar em</label><input id="fc-q-end" type="datetime-local" class="field" [(ngModel)]="item.end"></div>
            </div>
            <p class="text-[11px] text-gray-500">Em branco, começa quando for ligada e não tem prazo. O que a pessoa fez antes do início não conta.@if (item.activatedAt && !item.start && !item.isRetroactive) { No ar desde {{ item.activatedAt | date: "dd/MM/yyyy 'às' HH:mm" }}. }</p>
            @if (kinds[item.kind].now) { <p class="text-[11px] text-amber-300">Este tipo olha como a pessoa está agora: quem já cumpre recebe assim que a missão entra no ar.</p> }
            @else if (!item.start) { <div class="flex items-center justify-between gap-3 text-sm text-gray-300"><span>Contar também o que já foi feito<small class="block text-[11px] text-gray-500">{{ item.repeatUnit ? 'Vale desde o começo do período atual, mesmo antes de a missão existir.' : 'Quem já fez o que a missão pede recebe na hora, sem limite de data.' }}</small></span><app-toggle label="Contar também o que já foi feito" [checked]="!!item.isRetroactive" (checkedChange)="form.set({ ...item, isRetroactive: $event })"></app-toggle></div> }
          </fieldset>
          <div class="grid grid-cols-2 gap-4">
            <div><label class="field-label" for="fc-q-coin">Recompensa</label><select id="fc-q-coin" class="field" [(ngModel)]="item.rewardCoin">@for (option of coins.options(); track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></div>
            <div><label class="field-label" for="fc-q-amount">Quantidade</label><input id="fc-q-amount" type="number" min="1" max="1000000" class="field" [(ngModel)]="item.rewardAmount"></div>
            <div><label class="field-label" for="fc-q-order">Número na ordem</label><input id="fc-q-order" type="number" min="0" max="999" class="field" [(ngModel)]="item.displayOrder"></div>
            <div class="flex items-end justify-between text-sm text-gray-300 pb-2">Ativa <app-toggle label="Ativa" [checked]="item.isActive" (checkedChange)="item.isActive = $event"></app-toggle></div>
          </div>
        </div>
        <div footer class="flex gap-2">@if (item.id && !item.completedBy) { <button type="button" class="btn-danger" [disabled]="saving()" (click)="remove(item)">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="form.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.title.trim() || !item.rewardAmount || (item.kind === 'join' && !item.chat?.trim()) || (!!targetLabel() && !item.target)" (click)="save(item)">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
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
  readonly channels = signal<FortcardsQuestChannel[]>([]);
  readonly channel = computed(() => this.channels().find(({ chat }) => chat === this.form()?.chat));
  /** Seguir um canal escolhido é uma coisa só: não há quantidade para informar. */
  readonly targetLabel = computed(() => { const item = this.form(); return item && !(item.kind === 'follow' && item.chat) ? QUEST_KINDS[item.kind].target : undefined; });
  readonly chosen = computed(() => this.findChat(this.form()?.chat));
  readonly chatSections = computed(() => [
    { label: 'Canais', chats: this.chats().filter((chat) => chat.type === 'channel') }, { label: 'Grupos', chats: this.chats().filter((chat) => chat.type === 'group') },
  ].filter((section) => section.chats.length));
  readonly kinds = QUEST_KINDS;
  readonly kindOptions = QUEST_OPTIONS;
  readonly repeatOptions = REPEAT_OPTIONS;
  readonly state = questState;
  readonly coins = inject(CoinNames);
  readonly orders = QUEST_ORDERS;
  readonly order = signal<FortcardsQuestOrder | null>(null);
  readonly ordering = signal(false);
  readonly Plus = Plus;

  constructor() {
    void this.load();
    void request(this.api.getFortcardsQuestOrder()).then((order) => order && this.order.set(order));
    void request(this.api.listFortcardsQuestChannels()).then((channels) => this.channels.set(channels ?? []));
    void request(this.api.listFortcardsChats()).then((chats) => this.chats.set(chats ?? []));
  }

  /** Missões antigas podem guardar o @usuario em vez do ID. */
  private findChat(value?: string | null) {
    return value ? this.chats().find((chat) => chat.chat === value || `@${chat.username}`.toLowerCase() === value.toLowerCase()) : undefined;
  }
  repeat({ repeatUnit, repeatEvery }: Pick<FortcardsQuest, 'repeatUnit' | 'repeatEvery'>) { return repeatLabel(repeatUnit as FortcardsQuestRepeat | null, repeatEvery ?? 1); }
  setKind(kind: FortcardsQuestKind) { this.isTyping.set(false); this.form.update((item) => item && { ...item, kind, chat: null, repeatUnit: QUEST_KINDS[kind].once ? null : item.repeatUnit }); }
  chatName(value: string) { return this.findChat(value)?.name ?? this.channels().find(({ chat }) => chat === value)?.name ?? value; }

  edit(quest: FortcardsQuest) {
    const known = this.findChat(quest.chat);
    this.isTyping.set(quest.kind === 'join' && Boolean(quest.chat) && !known);
    this.form.set({ ...quest, chat: known?.chat ?? quest.chat, repeatUnit: quest.repeatUnit ?? null, repeatEvery: quest.repeatEvery ?? 1, start: toLocalInput(quest.startsAt), end: toLocalInput(quest.endsAt) });
  }

  chooseChat(value: string) {
    this.isTyping.set(value === 'other');
    this.form.update((item) => item && { ...item, chat: value === 'other' ? '' : value });
  }

  private async load() { this.quests.set(await request(this.api.listFortcardsQuests()) ?? []); }

  async setOrder(value: string) {
    const [by, direction] = value.split('-') as [FortcardsQuestOrder['by'], FortcardsQuestOrder['direction']];
    this.ordering.set(true);
    const saved = await request(this.api.updateFortcardsQuestOrder({ by, direction }), 'Ordem das missões salva.');
    this.ordering.set(false);
    // Recusada, a lista de opções volta ao que está gravado.
    this.order.update((current) => saved ?? (current && { ...current }));
    if (saved) await this.load();
  }

  create() {
    this.isTyping.set(false);
    this.form.set({
      id: null, kind: 'cards', title: '', description: '', target: 10, chat: null, rewardCoin: 'coupon', rewardAmount: 1, isActive: true, displayOrder: this.quests()?.length ?? 0, completedBy: 0, isRetroactive: false, activatedAt: null,
      repeatUnit: null, repeatEvery: 1, start: '', end: '' });
  }

  async save({ id, start, end, kind, title, description, target, chat, rewardCoin, rewardAmount, isActive, displayOrder, repeatUnit, repeatEvery, isRetroactive }: QuestForm) {
    if (start && end && new Date(end) <= new Date(start)) return toast('warning', 'A missão precisa sair do ar depois de entrar.');
    const input = {
      kind, title: title.trim(), description, target: target || 1, chat: kind === 'join' || kind === 'follow' ? chat?.trim() || null : null, rewardCoin, rewardAmount, isActive, displayOrder: displayOrder ?? 0,
      isRetroactive: Boolean(isRetroactive), repeatUnit: repeatUnit ?? null, repeatEvery: repeatEvery || 1, startsAt: start ? new Date(start).toISOString() : null, endsAt: end ? new Date(end).toISOString() : null,
    };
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
