import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideArrowLeft as Back, LucideCopy as Copy, LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { FortcardsChat, FortcardsQuest, FortcardsQuestChannel, FortcardsQuestInput, FortcardsQuestKind, FortcardsQuestOrder, FortcardsQuestRepeat, FortcardsService } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { CoinNames } from './coin-names';
import { MAX_QUEST_TARGET, QUEST_GROUPS, QUEST_KINDS, QUEST_ORDERS, questGroup, questState, questText, REPEAT_OPTIONS, repeatLabel, rewardProblem, toLocalInput } from './labels';

/** As datas ficam como o campo `datetime-local` as escreve; vazias, não há data. */
type QuestForm = Omit<FortcardsQuest, 'id' | 'completions'> & { id: number | null; start: string; end: string };

@Component({
  selector: 'app-fortcards-quests',
  host: { class: 'block space-y-4' },
  imports: [DatePipe, FormsModule, LucideDynamicIcon, ToggleComponent],
  template: `
    @if (form(); as item) {
      <div class="grid lg:grid-cols-[1fr_20rem] gap-6 items-start">
        <div class="space-y-4 min-w-0">
          <button type="button" class="btn-ghost" (click)="leave()"><svg [lucideIcon]="Back" class="h-4 w-4"></svg> Todas as missões</button>
          <section class="panel p-5 space-y-4"><h2 class="panel-title">1. O que a pessoa precisa fazer</h2>
            <div class="flex flex-wrap gap-2" role="tablist">@for (group of groups; track group.label) { <button type="button" role="tab" class="px-3 py-1.5 rounded-lg text-xs font-semibold" [attr.aria-selected]="group.label === kindGroup()" [class]="group.label === kindGroup() ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-gray-200'" (click)="kindGroup.set(group.label)">{{ group.label }}</button> }</div>
            <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">@for (kind of groupKinds(); track kind) { <button type="button" class="text-left text-sm rounded-xl border px-3 py-2.5 transition-colors" [attr.aria-pressed]="kind === item.kind" [class]="kind === item.kind ? 'border-purple-500 bg-purple-600/20 text-white' : 'border-gray-800 text-gray-300 hover:border-gray-600'" (click)="setKind(kind)">{{ kinds[kind].label }}</button> }</div>
            <p class="text-xs text-gray-400 rounded-xl bg-white/5 px-3 py-2"><b class="text-gray-200">{{ kinds[item.kind].label }}.</b> {{ kinds[item.kind].hint }}</p>
            @if (targetLabel(); as label) { <div class="max-w-xs"><label class="field-label" for="fc-q-target">{{ label }}</label><input id="fc-q-target" name="target" type="number" min="1" [max]="maxTarget" class="field" [ngModel]="item.target" (ngModelChange)="edit({ target: $event })"></div> }
          @if (item.kind === 'follow') {
            <div><label class="field-label" for="fc-q-channel">Canal da Twitch</label>
              <select id="fc-q-channel" class="field" [ngModel]="item.chat ?? null" (ngModelChange)="edit({ chat: $event })">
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
              @if (isTyping()) { <input id="fc-q-chat" aria-label="Usuário ou ID do canal ou grupo" maxlength="64" class="field mt-2" placeholder="@usuario ou -100..." [ngModel]="item.chat" (ngModelChange)="edit({ chat: $event })"> }
              @if (chosen(); as chat) { @if (!chat.isBotAdmin) { <p class="text-[11px] text-amber-400 mt-1" role="status">Não consta um bot FortCards como administrador de {{ chat.name }}. Sem isso, ninguém consegue concluir a missão.</p> } }</div>
          }
          </section>
          <section class="panel p-5 space-y-4"><h2 class="panel-title">2. Como ela aparece</h2>
            <div><label class="field-label" for="fc-q-title">Título</label><input id="fc-q-title" name="title" maxlength="100" class="field" [ngModel]="item.title" (ngModelChange)="edit({ title: $event }, true)"></div>
            <div><label class="field-label" for="fc-q-text">Descrição</label><textarea id="fc-q-text" name="description" rows="2" maxlength="190" class="field resize-none" [ngModel]="item.description" (ngModelChange)="edit({ description: $event }, true)"></textarea></div>
            @if (isWritten()) { <button type="button" class="text-xs text-purple-300 hover:underline" (click)="suggest()">Usar o texto sugerido</button> } @else { <p class="text-[11px] text-gray-500">O texto acompanha a sua escolha até você escrever o seu.</p> }</section>
          <section class="panel p-5 space-y-4"><h2 class="panel-title">3. O que ela ganha</h2>
            <div><p class="field-label">Quem recebe?</p>
              <div class="grid sm:grid-cols-3 gap-2" role="group" aria-label="Quem recebe a recompensa">
                @for (option of audiences; track option.value) { <button type="button" class="text-left rounded-xl border p-3" [attr.aria-pressed]="option.value === audience()" [class]="option.value === audience() ? 'border-purple-500 bg-purple-600/20' : 'border-gray-800 hover:border-gray-600'" (click)="setAudience(option.value)">
                  <span class="block text-sm text-white">{{ option.label }}</span><small class="block text-[11px] text-gray-400 mt-0.5">{{ option.hint }}</small></button> }</div></div>
            @if (item.firstCount) {
              <div><p class="field-label">{{ item.rewardAmount !== 0 ? 'As primeiras pessoas' : 'A recompensa' }}</p>
                <div class="grid sm:grid-cols-[10rem_1fr_8rem] gap-4 items-end">
                  <div><label class="field-label" for="fc-q-first">Quantas pessoas recebem</label><input id="fc-q-first" type="number" min="1" max="10000" class="field" [ngModel]="item.firstCount" (ngModelChange)="edit({ firstCount: $event || 1 })"></div>
                  <div class="flex flex-wrap gap-2">@for (option of coins.options(); track option.value) { <button type="button" class="text-sm rounded-xl border px-4 py-2" [attr.aria-pressed]="option.value === item.firstCoin" [class]="option.value === item.firstCoin ? 'border-purple-500 bg-purple-600/20 text-white' : 'border-gray-800 text-gray-300 hover:border-gray-600'" (click)="edit({ firstCoin: option.value })">{{ option.label }}</button> }</div>
                  <div><label class="field-label" for="fc-q-first-amount">Cada uma ganha</label><input id="fc-q-first-amount" type="number" min="1" max="1000000" class="field" [ngModel]="item.firstAmount" (ngModelChange)="edit({ firstAmount: $event })"></div></div>
                <p class="text-[11px] text-gray-500 mt-2">Cada uma é entregue uma única vez, para quem concluir primeiro, mesmo em uma missão que se repete.</p></div> }
            @if (!item.firstCount || item.rewardAmount !== 0) {
              <div><p class="field-label">{{ item.firstCount ? 'As demais pessoas' : 'Cada pessoa' }}</p>
                <div class="grid sm:grid-cols-[1fr_8rem] gap-4"><div class="flex flex-wrap gap-2">@for (option of coins.options(); track option.value) { <button type="button" class="text-sm rounded-xl border px-4 py-2" [attr.aria-pressed]="option.value === item.rewardCoin" [class]="option.value === item.rewardCoin ? 'border-purple-500 bg-purple-600/20 text-white' : 'border-gray-800 text-gray-300 hover:border-gray-600'" (click)="edit({ rewardCoin: option.value })">{{ option.label }}</button> }</div>
                <input name="amount" type="number" min="1" max="1000000" aria-label="Quantidade da recompensa" class="field" [ngModel]="item.rewardAmount" (ngModelChange)="edit({ rewardAmount: $event })"></div></div> }
            @if (item.firstCount) {
              @if (item.id) {
                <p class="text-[11px]" [class]="(item.firstGiven ?? 0) >= item.firstCount ? 'text-amber-300' : 'text-gray-400'" role="status">{{ firstStatus(item) }}</p>
                @if (item.firstPeople?.length) { <ol class="text-xs text-gray-300 space-y-1">@for (person of item.firstPeople; track person.id) { <li>🏆 {{ person.name }} <span class="text-gray-500">· {{ person.at | date: "dd/MM/yy 'às' HH:mm" }}</span></li> }</ol> } }
            }</section>
          <section class="panel p-5 space-y-3"><h2 class="panel-title">4. Quando vale</h2>
            @if (kinds[item.kind].once) { <p class="text-[11px] text-gray-500">Este tipo vale uma vez só: repetido, pagaria de novo sem a pessoa fazer nada.</p> } @else {
              <div class="flex flex-wrap items-end gap-3">
                <div><label class="field-label" for="fc-q-repeat">Vale</label><select id="fc-q-repeat" class="field" [ngModel]="item.repeatUnit ?? null" (ngModelChange)="edit({ repeatUnit: $event })"><option [ngValue]="null">Uma vez só</option>@for (option of repeatOptions; track option.value) { <option [ngValue]="option.value">De novo a cada: {{ option.label.toLowerCase() }}</option> }</select></div>
                @if (item.repeatUnit) { <div><label class="field-label" for="fc-q-every">Intervalo</label><input id="fc-q-every" type="number" min="1" max="365" class="field !w-24" [ngModel]="item.repeatEvery" (ngModelChange)="edit({ repeatEvery: $event })"></div> }
              </div>
              @if (item.repeatUnit) { <p class="text-[11px] text-gray-500">Volta {{ repeat(item) }}, no horário de Brasília: {{ item.repeatUnit === 'hour' ? 'no início da hora' : item.repeatUnit === 'day' ? 'à meia-noite' : item.repeatUnit === 'week' ? 'na segunda-feira' : 'no dia 1º' }}. A contagem de quem não terminou também recomeça.</p> }
            }
            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="field-label" for="fc-q-start">Entra no ar em</label><input id="fc-q-start" type="datetime-local" class="field" [ngModel]="item.start" (ngModelChange)="edit({ start: $event })"></div>
              <div><label class="field-label" for="fc-q-end">Sai do ar em</label><input id="fc-q-end" type="datetime-local" class="field" [ngModel]="item.end" (ngModelChange)="edit({ end: $event })"></div>
            </div>
            <p class="text-[11px] text-gray-500">Em branco, começa quando for ligada e não tem prazo. O que a pessoa fez antes do início não conta.@if (item.activatedAt && !item.start && !item.isRetroactive) { No ar desde {{ item.activatedAt | date: "dd/MM/yyyy 'às' HH:mm" }}. }</p>
            @if (kinds[item.kind].now) { <p class="text-[11px] text-amber-300">Este tipo olha como a pessoa está agora: quem já cumpre recebe assim que a missão entra no ar.</p> }
            @else if (!item.start) { <div class="flex items-center justify-between gap-3 text-sm text-gray-300"><span>Contar também o que já foi feito<small class="block text-[11px] text-gray-500">{{ item.repeatUnit ? 'Vale desde o começo do período atual, mesmo antes de a missão existir.' : 'Quem já fez o que a missão pede recebe na hora, sem limite de data.' }}</small></span><app-toggle label="Contar também o que já foi feito" [checked]="!!item.isRetroactive" (checkedChange)="edit({ isRetroactive: $event })"></app-toggle></div> }
          </section>
        </div>
        <aside class="space-y-4 lg:sticky lg:top-6">
          <section class="panel p-5 space-y-3"><h2 class="panel-title">Prévia</h2>
            <div class="rounded-xl border border-gray-800 bg-[#06040e] p-4 space-y-2"><p class="font-bold text-sm break-words">{{ item.title || 'Sem título' }}</p><p class="text-xs text-gray-400 break-words">{{ item.description }}</p>
              <div class="h-1.5 rounded-full bg-gray-800 overflow-hidden"></div>
              <p class="flex justify-between gap-3 text-xs"><span class="text-gray-500 whitespace-nowrap">{{ targetLabel() ? '0 de ' + (item.target || 1).toLocaleString('pt-BR') : 'Ainda não feita' }}</span><span class="text-right space-y-1">@if (item.firstCount) { <span class="badge bg-amber-500/10 text-amber-300">🏆 {{ coins.labels()[item.firstCoin ?? 'star'] }} x{{ item.firstAmount || 0 }}</span> }@if (!item.firstCount || item.rewardAmount) { <span class="badge bg-purple-600/20 text-purple-300">{{ coins.labels()[item.rewardCoin] }} x{{ item.rewardAmount || 0 }}</span> }</span></p></div>
            <p class="text-[11px] text-gray-500">{{ item.repeatUnit ? 'Vale ' + repeat(item) + '.' : 'Vale uma vez só.' }}</p></section>
          <section class="panel p-5 space-y-4">
            <div class="flex items-center justify-between text-sm text-gray-300">Ativa <app-toggle label="Ativa" [checked]="item.isActive" (checkedChange)="edit({ isActive: $event })" /></div>
            <div><label class="field-label" for="fc-q-order">Número na ordem</label><input id="fc-q-order" name="order" type="number" min="0" max="999" class="field" [ngModel]="item.displayOrder" (ngModelChange)="edit({ displayOrder: $event })"></div>
            @if (problem(); as text) { <p class="text-xs text-amber-400" role="status">{{ text }}</p> }
            <button type="button" class="btn-primary w-full" (click)="save(item)" [disabled]="saving() || !!problem()">{{ saving() ? 'Salvando...' : 'Salvar missão' }}</button>
            @if (item.id) { <button type="button" class="btn-ghost w-full" (click)="duplicate(item)">Fazer uma cópia</button> }
            @if (item.id && !item.completedBy) { <button type="button" class="btn-danger w-full" [disabled]="saving()" (click)="remove(item)">Excluir</button> }
          </section>
        </aside>
      </div>
    } @else {
      <div class="flex flex-wrap items-center justify-between gap-4"><p class="text-sm text-gray-500 max-w-2xl">Missões do comando /tarefas e do site. Elas podem valer uma vez ou voltar de tempos em tempos, e ter data para começar e acabar.</p>
        <button type="button" class="btn-primary" [disabled]="!quests()" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova missão</button></div>
      <div class="flex flex-wrap items-center gap-3">
        <input type="search" class="field !w-56" aria-label="Buscar missão" placeholder="Buscar missão" [ngModel]="search()" (ngModelChange)="search.set($event)">
        <select class="field !w-auto" aria-label="Assunto" [ngModel]="group()" (ngModelChange)="group.set($event)"><option value="">Todos os assuntos</option>@for (option of groups; track option.label) { <option [value]="option.label">{{ option.label }}</option> }</select>
        <select class="field !w-auto" aria-label="Situação" [ngModel]="status()" (ngModelChange)="status.set($event)"><option value="">Todas as situações</option>@for (option of states; track option) { <option [value]="option">{{ option }}</option> }</select>
        @if (order(); as chosen) { <label class="text-xs text-gray-400 flex items-center gap-2 ml-auto" title="Vale no site, no /tarefas e nesta lista">Ordem <select class="field !w-auto" aria-label="Ordem das missões" [disabled]="ordering()" [ngModel]="chosen.by + '-' + chosen.direction" (ngModelChange)="setOrder($event)">@for (option of orders; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></label> }
      </div>
      <ul class="panel divide-y divide-gray-800/40">
        @for (quest of shown(); track quest.id) {
          <li class="flex items-center gap-3 pr-4 hover:bg-white/5 transition-colors"><button type="button" class="flex-1 min-w-0 p-4 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-2 text-left" [class.opacity-50]="!quest.isActive" (click)="open(quest)">
          <span class="flex-1 min-w-0"><span class="block font-bold text-sm truncate">{{ quest.title }}</span><span class="block text-xs text-gray-500 truncate">{{ kinds[quest.kind].label }}{{ kinds[quest.kind].target && !quest.chat ? ': ' + quest.target : '' }}{{ quest.chat ? ': ' + chatName(quest.chat) : '' }}{{ quest.repeatUnit ? ' · ' + repeat(quest) : '' }}@if (quest.startsAt && state(quest).label === 'Agendada') { · começa em {{ quest.startsAt | date:'dd/MM HH:mm' }} }@if (quest.endsAt) { · até {{ quest.endsAt | date:'dd/MM HH:mm' }} }</span></span>
          <span class="badge" [class]="state(quest).badge">{{ state(quest).label }}</span>
          @if (quest.firstCount) { <span class="badge bg-amber-500/10 text-amber-300" [title]="'Prêmio dos primeiros: ' + quest.firstGiven + ' de ' + quest.firstCount + ' entregues'">🏆 {{ coins.labels()[quest.firstCoin ?? 'star'] }} x{{ quest.firstAmount }} · {{ quest.firstGiven }}/{{ quest.firstCount }}</span> }
          @if (quest.rewardAmount) { <span class="badge bg-purple-600/20 text-purple-300">{{ coins.labels()[quest.rewardCoin] }} x{{ quest.rewardAmount }}</span> }
          <span class="text-[11px] text-gray-500 w-24 text-right">{{ quest.completedBy }} {{ quest.completedBy === 1 ? 'concluiu' : 'concluíram' }}@if (quest.repeatUnit) { <span class="block">{{ quest.completions }} {{ quest.completions === 1 ? 'vez' : 'vezes' }}</span> }</span>
          </button>
          <button type="button" class="btn-icon" title="Fazer uma cópia" [attr.aria-label]="'Copiar ' + quest.title" (click)="duplicate(quest)"><svg [lucideIcon]="Copy" class="h-4 w-4"></svg></button>
          <app-toggle [label]="quest.title + ' ativa'" [checked]="quest.isActive" [disabled]="saving()" (checkedChange)="toggle(quest, $event)" /></li>
        } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ !quests() ? 'Carregando...' : quests()!.length ? 'Nenhuma missão com estes filtros.' : 'Nenhuma missão cadastrada.' }}</li> }
      </ul>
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
  readonly groups = QUEST_GROUPS;
  readonly maxTarget = MAX_QUEST_TARGET;
  readonly states = ['No ar', 'Agendada', 'Encerrada', 'Desligada'];
  readonly search = signal('');
  readonly group = signal('');
  readonly status = signal('');
  readonly shown = computed(() => { const text = this.search().trim().toLowerCase(); return (this.quests() ?? []).filter((quest) => (!text || `${quest.title} ${quest.description}`.toLowerCase().includes(text)) && (!this.group() || questGroup(quest.kind) === this.group()) && (!this.status() || questState(quest).label === this.status())); });
  /** A aba aberta na escolha do tipo, que pode não ser a do tipo escolhido. */
  readonly kindGroup = signal('');
  readonly groupKinds = computed(() => QUEST_GROUPS.find(({ label }) => label === this.kindGroup())?.kinds ?? []);
  /** Se a pessoa já escreveu o texto dela: o sugerido para de acompanhar a escolha. */
  readonly isWritten = signal(false);
  private readonly opened = signal('');
  readonly hasChanges = computed(() => { const form = this.form(); return Boolean(form) && JSON.stringify(form) !== this.opened(); });
  readonly problem = computed(() => {
    const item = this.form();
    if (!item) return null;
    if (this.targetLabel() && !(item.target >= 1 && item.target <= MAX_QUEST_TARGET)) return `Diga a quantidade, de 1 a ${MAX_QUEST_TARGET.toLocaleString('pt-BR')}.`;
    if (item.kind === 'join' && !item.chat?.trim()) return 'Escolha o canal ou o grupo.';
    if (!item.title.trim()) return 'Dê um título à missão.';
    const reward = rewardProblem(item);
    if (reward) return reward;
    return item.start && item.end && new Date(item.end) <= new Date(item.start) ? 'A missão precisa sair do ar depois de entrar.' : null;
  });
  readonly Back = Back;
  readonly Copy = Copy;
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
  setKind(kind: FortcardsQuestKind) { this.isTyping.set(false); this.edit({ kind, chat: null, target: QUEST_KINDS[kind].target ? this.form()!.target : 1, ...(QUEST_KINDS[kind].once && { repeatUnit: null }) }); }
  chatName(value: string) { return this.findChat(value)?.name ?? this.channels().find(({ chat }) => chat === value)?.name ?? value; }

  /** Muda a missão aberta. O texto sugerido acompanha, enquanto a pessoa não escreve o dela. */
  edit(changes: Partial<QuestForm>, isText = false) {
    if (isText) this.isWritten.set(true);
    this.form.update((item) => { if (!item) return item; const next = { ...item, ...changes }; return this.isWritten() ? next : { ...next, ...this.textOf(next) }; });
  }
  readonly audiences = [
    { value: 'all', label: 'Todas as pessoas', hint: 'Quem concluir ganha, sem limite.' },
    { value: 'some', label: 'Só as primeiras', hint: 'Você diz quantas. Quando acabam, a missão sai do ar.' },
    { value: 'both', label: 'As primeiras ganham mais', hint: 'Um prêmio especial para elas e outro para as demais.' },
  ] as const;
  readonly audience = computed(() => { const item = this.form(); return !item?.firstCount ? 'all' : item.rewardAmount === 0 ? 'some' : 'both'; });
  /** Começa com uma pessoa e com a recompensa que já estava escolhida. */
  setAudience(audience: 'all' | 'some' | 'both') {
    const { firstCount, firstCoin, firstAmount, rewardCoin, rewardAmount, firstGiven } = this.form()!;
    const isNew = !firstCount && !firstGiven && rewardAmount;
    const first = { firstCount: firstCount || Math.max(1, firstGiven ?? 0), firstCoin: isNew ? rewardCoin : firstCoin, firstAmount: (isNew ? rewardAmount : firstAmount) || 1 };
    this.edit(audience === 'all' ? { firstCount: 0, rewardAmount: rewardAmount || firstAmount || 1 } : { ...first, rewardAmount: audience === 'some' ? 0 : rewardAmount || 1 });
  }
  firstStatus({ firstCount = 0, firstGiven = 0, completedBy }: QuestForm): string {
    const before = completedBy - firstGiven;
    if (firstGiven >= firstCount) return `Todos os prêmios já saíram (${firstGiven}). Para entregar mais, aumente a quantidade.`;
    return `${firstGiven} de ${firstCount} entregues.${before > 0 ? ` ${before === 1 ? 'Uma pessoa já concluiu' : `${before.toLocaleString('pt-BR')} pessoas já concluíram`} esta missão sem ele e não ${before === 1 ? 'concorre' : 'concorrem'}: o prêmio vai para quem concluir a partir de agora.` : ''}`;
  }
  private textOf({ kind, target, chat }: QuestForm) { return questText(kind, target, chat && chat !== 'other' ? this.chatName(chat) : undefined); }
  suggest() { this.isWritten.set(false); this.edit({}); }

  private show(form: QuestForm, isWritten: boolean) {
    this.isWritten.set(isWritten);
    this.kindGroup.set(questGroup(form.kind));
    this.form.set(form);
    this.opened.set(JSON.stringify(form));
  }
  private formOf(quest: FortcardsQuest): QuestForm {
    return { ...quest, chat: this.findChat(quest.chat)?.chat ?? quest.chat, repeatUnit: quest.repeatUnit ?? null, repeatEvery: quest.repeatEvery ?? 1, start: toLocalInput(quest.startsAt), end: toLocalInput(quest.endsAt) };
  }
  open(quest: FortcardsQuest) {
    this.isTyping.set(quest.kind === 'join' && Boolean(quest.chat) && !this.findChat(quest.chat));
    this.show(this.formOf(quest), true);
  }
  /** A cópia começa desligada e com a mesma configuração, para trocar só o que muda. */
  async duplicate(quest: FortcardsQuest | QuestForm) {
    if (!(await this.canLeave())) return;
    this.isTyping.set(quest.kind === 'join' && Boolean(quest.chat) && !this.findChat(quest.chat));
    const form = 'start' in quest ? quest : this.formOf(quest);
    this.show({ ...form, id: null, title: `${form.title} (cópia)`.slice(0, 100), isActive: false, activatedAt: null, completedBy: 0, firstGiven: 0, firstPeople: [], displayOrder: this.quests()?.length ?? 0 }, true);
  }
  private async canLeave(): Promise<boolean> { return !this.hasChanges() || confirmAction('Sair sem salvar?', 'O que você mudou nesta missão se perde.', 'Sair'); }
  async leave() { if (await this.canLeave()) this.form.set(null); }

  chooseChat(value: string) {
    this.isTyping.set(value === 'other');
    this.edit({ chat: value === 'other' ? '' : value });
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
    const kind = 'pack';
    this.show({
      id: null, kind, ...questText(kind, 1), target: 1, chat: null, rewardCoin: 'coupon', rewardAmount: 1, firstCount: 0, firstCoin: 'star', firstAmount: 1, firstGiven: 0, firstPeople: [], isActive: true, displayOrder: this.quests()?.length ?? 0, completedBy: 0, isRetroactive: false, activatedAt: null,
      repeatUnit: null, repeatEvery: 1, start: '', end: '' }, false);
  }

  private inputOf({ start, end, kind, title, description, target, chat, rewardCoin, rewardAmount, firstCount, firstCoin, firstAmount, isActive, displayOrder, repeatUnit, repeatEvery, isRetroactive }: QuestForm): FortcardsQuestInput {
    return {
      kind, title: title.trim(), description, target: target || 1, chat: kind === 'join' || kind === 'follow' ? chat?.trim() || null : null, rewardCoin, rewardAmount, firstCount: firstCount ?? 0, firstCoin: firstCoin ?? 'star', firstAmount: firstAmount || 1, isActive, displayOrder: displayOrder ?? 0,
      isRetroactive: Boolean(isRetroactive), repeatUnit: repeatUnit ?? null, repeatEvery: repeatEvery || 1, startsAt: start ? new Date(start).toISOString() : null, endsAt: end ? new Date(end).toISOString() : null,
    };
  }

  async save(form: QuestForm) {
    if (this.saving() || this.problem()) return;
    this.saving.set(true);
    const input = this.inputOf(form);
    const saved = await request(form.id ? this.api.updateFortcardsQuest(form.id, input) : this.api.createFortcardsQuest(input), 'Missão salva.');
    this.saving.set(false);
    if (saved) this.close();
  }

  /** Só liga ou desliga. As datas vão como vieram, sem passar pelo campo, que perde os segundos. */
  async toggle(quest: FortcardsQuest, isActive: boolean) {
    this.saving.set(true);
    const input = { ...this.inputOf(this.formOf({ ...quest, isActive })), startsAt: quest.startsAt ?? null, endsAt: quest.endsAt ?? null };
    const saved = await request(this.api.updateFortcardsQuest(quest.id, input), isActive ? 'Missão ligada.' : 'Missão desligada.');
    this.saving.set(false);
    if (saved) await this.load();
  }

  async remove(quest: QuestForm) {
    if (!(await confirmAction(`Excluir a missão ${quest.title}?`, 'Ela deixa de aparecer em /tarefas.', 'Excluir'))) return;
    if (await request(this.api.deleteFortcardsQuest(quest.id!), 'Missão excluída.') !== undefined) this.close();
  }

  private close() { this.form.set(null); void this.load(); }
}
