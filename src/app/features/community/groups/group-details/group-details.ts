import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideBan as Ban, LucideLock as Lock, LucideLockOpen as LockOpen, LucideDynamicIcon, LucideSave as Save, LucideShieldAlert as ShieldAlert, LucideTrash2 as Trash2 } from '@lucide/angular';
import { AvailableChannel, BlacklistItem, GroupDetail, GroupsService, MemberPermissions, ModerationBotStatus, ModerationConfig } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { MessageEditorComponent } from '../../../../shared/ui/message-editor';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { AssetUrlPipe, isImageUrl } from '../../../../shared/utils/format';
import { isHttpUrl, TemplateVariable } from '../../../../shared/utils/telegram';
import { blockChat } from '../blocked-chats';
import { GroupForm, GroupFormComponent } from '../group-form';

type MessageKey = keyof ModerationConfig['messages'];
type TabId = 'geral' | 'moderacao' | 'permissoes' | 'mensagens' | 'noturno' | 'topicos' | 'bloqueios';

const username: TemplateVariable = { name: 'username', description: 'Nome da pessoa, com link para o perfil', sample: '<b>Maria</b>' };
const group: TemplateVariable = { name: 'group', description: 'Nome do grupo', sample: 'Fortnite Brasil' };
const start: TemplateVariable = { name: 'start', description: 'Hora em que o grupo fecha', sample: '23:00' };
const end: TemplateVariable = { name: 'end', description: 'Hora em que o grupo abre', sample: '07:00' };
const greeting: TemplateVariable = { name: 'greeting', description: 'Bom dia, boa tarde ou boa noite, conforme a hora', sample: '🌙 Boa noite' };
const warnVariables: TemplateVariable[] = [
  username, { name: 'warns', description: 'Advertências da pessoa', sample: '2' }, { name: 'limit', description: 'Limite de advertências', sample: '3' },
  { name: 'reason', description: 'Motivo informado', sample: 'Spam' }];

/** Cada texto só oferece as variáveis que o bot preenche naquele momento. */
const MESSAGES: { key: MessageKey; label: string; variables: TemplateVariable[]; buttons: boolean }[] = [
  { key: 'welcome', label: 'Boas-vindas', variables: [username, group, start, end], buttons: true },
  { key: 'welcomeNight', label: 'Boas-vindas à noite', variables: [username, group, start, end], buttons: true },
  { key: 'leave', label: 'Saída do grupo', variables: [username, group], buttons: true },
  { key: 'warn', label: 'Advertência', variables: warnVariables, buttons: false },
  { key: 'ban', label: 'Banimento', variables: [username, { name: 'reason', description: 'Motivo informado', sample: 'Spam' }], buttons: false },
  { key: 'close', label: 'Fechamento do grupo', variables: [greeting, start, end], buttons: true },
  { key: 'open', label: 'Abertura do grupo', variables: [greeting, start, end], buttons: true },
];

const DEFAULT_PERMS: MemberPermissions = {
  sendMessages: true, sendMedia: false, sendStickers: false, sendPolls: false,
  embedLinks: false, addUsers: true, pinMessages: false, changeInfo: false,
};

const RESTRICTED_PERMS: MemberPermissions = { ...DEFAULT_PERMS, sendMessages: false };

function normalizeConfig(raw: Partial<ModerationConfig>): ModerationConfig {
  const perms = (raw.permissions ?? {}) as Partial<Record<keyof ModerationConfig['permissions'], Partial<MemberPermissions>>>;
  const auto = (raw.autoDetection ?? {}) as Partial<ModerationConfig['autoDetection']>;
  const msgs = (raw.messages ?? {}) as Partial<ModerationConfig['messages']>;
  return {
    rulesCheck: Object.assign({ status: false, action: 'mute' as const }, raw.rulesCheck),
    gifs: Object.assign({ status: false, count: 0, time: 10 }, raw.gifs),
    autoDetection: {
      russian: Object.assign({ status: false }, auto.russian),
      arabic: Object.assign({ status: false }, auto.arabic),
      oriental: Object.assign({ status: false }, auto.oriental),
      globalAction: auto.globalAction ?? 'delete',
    },
    permissions: {
      general: { ...DEFAULT_PERMS, ...perms.general },
      newMembers: { ...RESTRICTED_PERMS, ...perms.newMembers },
      nightMode: { ...RESTRICTED_PERMS, ...perms.nightMode },
      restricted: { ...RESTRICTED_PERMS, ...perms.restricted },
    },
    punishments: Object.assign(
      { warnLimit: 3, banType: 'permanente' as const, banTimeHours: 24, preWarnAction: 'nada' as const, preWarnTimeHours: 24 },
      raw.punishments,
    ),
    messages: {
      welcome: msgs.welcome ?? '',
      welcomeNight: msgs.welcomeNight ?? '',
      leave: msgs.leave ?? '',
      warn: msgs.warn ?? '',
      ban: msgs.ban ?? '',
      open: msgs.open ?? '',
      close: msgs.close ?? '',
    },
    welcome: Object.assign({ status: false, deletePrevious: false, deleteNative: true, mediaType: 'photo' as const, media: '' }, raw.welcome),
    nightMode: Object.assign({ status: false, start: '23:00', end: '07:00' }, raw.nightMode),
    profileCheck: Object.assign({ status: false, firstName: true, lastName: true, bio: true, words: [], action: 'ban' as const }, raw.profileCheck),
    banVote: Object.assign({ status: false, minutes: 10, votes: 3 }, raw.banVote),
    buttons: Array.isArray(raw.buttons) ? raw.buttons : [],
    topics: Array.isArray(raw.topics) ? raw.topics : [],
  };
}

@Component({
  selector: 'app-group-details',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, LucideDynamicIcon, AssetUrlPipe, GroupFormComponent, ImageInputComponent, MessageEditorComponent, PageHeaderComponent, ToggleComponent],
  templateUrl: './group-details.html',
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
})
export class GroupDetailsComponent {
  private readonly api = inject(GroupsService);
  private readonly router = inject(Router);
  readonly id = input.required<string>();

  readonly group = signal<GroupDetail | null>(null);
  readonly form = signal<GroupForm | null>(null);
  readonly links = signal<AvailableChannel[]>([]);
  readonly bots = signal<ModerationBotStatus[]>([]);
  readonly botId = signal('');
  readonly bot = computed(() => this.bots().find((bot) => bot.id === this.botId()));
  readonly config = signal<ModerationConfig | null>(null);
  readonly blacklist = signal<BlacklistItem[]>([]);
  readonly saving = signal(false);
  readonly togglingState = signal(false);
  private savedSnapshot = '';
  readonly isChannel = computed(() => this.group()?.type === 'channel');
  readonly isForum = signal(false);

  readonly tab = signal<TabId>('geral');
  readonly tabs = computed(() => [
    { id: 'geral' as TabId, label: 'Geral' },
    ...(this.config() ? [
      { id: 'moderacao' as TabId, label: 'Moderação' }, { id: 'permissoes' as TabId, label: 'Permissões' }, { id: 'mensagens' as TabId, label: 'Mensagens' },
      { id: 'noturno' as TabId, label: 'Modo noturno' },
      ...(this.isForum() ? [{ id: 'topicos' as TabId, label: 'Tópicos' }] : []),
      { id: 'bloqueios' as TabId, label: 'Lista negra' }] : []),
  ]);
  readonly message = signal(MESSAGES[0]);
  readonly messages = MESSAGES;

  linkedId = '';
  newButton = { text: '', url: '' };
  newTopic = { id: null as number | null, name: '' };
  newBlock = { kind: 'url' as 'url' | 'word', pattern: '', reason: '', allGroups: false };

  readonly permissionSets: { key: keyof ModerationConfig['permissions']; label: string; hint: string }[] = [
    { key: 'general', label: 'Geral', hint: 'Grupo aberto' }, { key: 'newMembers', label: 'Novatos', hint: 'Antes de aceitar as regras' },
    { key: 'nightMode', label: 'Modo noturno', hint: 'Grupo fechado' }, { key: 'restricted', label: 'Restritos', hint: 'Durante um silenciamento' }];
  readonly permissions: { key: keyof MemberPermissions; label: string }[] = [
    { key: 'sendMessages', label: 'Enviar mensagens' }, { key: 'sendMedia', label: 'Enviar mídias' }, { key: 'sendStickers', label: 'Figurinhas e GIFs' },
    { key: 'sendPolls', label: 'Criar enquetes' }, { key: 'embedLinks', label: 'Prévia de links' }, { key: 'addUsers', label: 'Adicionar membros' },
    { key: 'pinMessages', label: 'Fixar mensagens' }, { key: 'changeInfo', label: 'Alterar dados do grupo' }];
  readonly scripts = [{ key: 'russian', label: 'Cirílico (russo)' }, { key: 'arabic', label: 'Árabe' }, { key: 'oriental', label: 'Chinês, japonês e coreano' }] as const;

  readonly profileFields = [{ key: 'firstName', label: 'Nome' }, { key: 'lastName', label: 'Sobrenome' }, { key: 'bio', label: 'Bio' }] as const;

  readonly Ban = Ban;
  readonly Lock = Lock;
  readonly LockOpen = LockOpen;
  readonly Save = Save;
  readonly ShieldAlert = ShieldAlert;
  readonly Trash2 = Trash2;

  constructor() {
    effect(() => void this.load(this.id()));
  }

  private async load(id: string) {
    this.group.set(null);
    this.config.set(null);
    this.tab.set('geral');
    const group = await request(this.api.groupsGroupIdGet(id));
    if (!group || id !== this.id()) return;
    this.apply(group);
    const [links, bots, blacklist] = await Promise.all([
      request(group.type === 'channel' ? this.api.groupsAvailableGroupsGet(id) : this.api.groupsChannelsAvailableGet(id)),
      group.type === 'channel' ? [] : request(this.api.groupsGroupIdModerationBotsGet(id)),
      group.type === 'channel' ? [] : request(this.api.groupsGroupIdBlacklistGet(id)),
    ]);
    if (id !== this.id()) return;
    this.links.set(links ?? []);
    this.bots.set(bots ?? []);
    this.blacklist.set(blacklist ?? []);
    await this.selectBot((bots?.find((bot) => bot.isEnabled) ?? bots?.[0])?.id ?? '');
  }

  private apply(group: GroupDetail) {
    this.group.set(group);
    this.form.set({
      name: group.name, description: group.description, language: group.language, mode: group.mode, visibility: group.visibility,
      themeColor: group.themeColor, iconName: group.iconName, coverImageUrl: group.coverImageUrl, isVip: group.isVip, isOfficial: group.isOfficial,
    });
    this.linkedId = group.linkedChannelId ?? '';
    this.isForum.set(group.isForum);
    if (!group.isForum && this.tab() === 'topicos') this.tab.set('geral');
    this.captureSnapshot();
  }

  private captureSnapshot() {
    this.savedSnapshot = JSON.stringify({ form: this.form(), linkedId: this.linkedId, isForum: this.isForum(), config: this.config() });
  }

  hasUnsavedChanges(): boolean {
    if (!this.form() || !this.savedSnapshot) return false;
    return JSON.stringify({ form: this.form(), linkedId: this.linkedId, isForum: this.isForum(), config: this.config() }) !== this.savedSnapshot;
  }

  warnUnsaved(event: BeforeUnloadEvent) {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  async selectBot(botId: string) {
    this.botId.set(botId);
    this.config.set(null);
    this.tab.set('geral');
    if (!this.bot()?.isEnabled) {
      this.captureSnapshot();
      return;
    }
    const config = await request(this.api.groupsGroupIdModerationBotsBotIdConfigGet(this.id(), botId));
    if (config && this.botId() === botId) {
      this.config.set(normalizeConfig(config));
      this.captureSnapshot();
    }
  }

  async toggleBot(isEnabled: boolean) {
    const bot = this.bot()!;
    if (!isEnabled && !(await confirmAction(`Desligar o ${bot.name} neste grupo?`, 'A moderação para. As configurações ficam guardadas.', 'Desligar'))) return;
    const result = await request(this.api.groupsGroupIdModerationBotsBotIdStatusPut(this.id(), bot.id, { isEnabled }), isEnabled ? 'Moderação ligada.' : 'Moderação desligada.');
    if (result === undefined) return;
    this.bots.update((bots) => bots.map((item) => item.id === bot.id ? { ...item, isEnabled } : item));
    await this.selectBot(bot.id);
  }

  async save() {
    const form = this.form();
    if (!form) return;
    this.saving.set(true);
    const group = await request(this.api.groupsGroupIdPut(this.id(), {
      ...form, name: form.name.trim(), coverImageUrl: form.coverImageUrl ?? null, isLinkedToChannel: Boolean(this.linkedId), linkedChannelId: this.linkedId || null,
      ...(this.isChannel() ? {} : { isForum: this.isForum() }),
    }));
    if (group) this.apply(group);
    const config = this.config();
    if (group && config) {
      const check = config.profileCheck;
      if (check) check.words = [...new Set(check.words.map((word) => word.trim().slice(0, 100)).filter((word) => word.length > 1))];
      const saved = await request(this.api.groupsGroupIdModerationBotsBotIdConfigPut(this.id(), this.botId(), config));
      if (saved) {
        this.config.set(normalizeConfig(saved));
        this.captureSnapshot();
        toast('success', 'Configurações salvas.');
      }
    } else if (group) {
      this.captureSnapshot();
      toast('success', 'Configurações salvas.');
    }
    this.saving.set(false);
  }

  async remove() {
    const name = this.group()!.name;
    if (!(await confirmAction(`Excluir ${name}?`, 'O grupo sai do painel e os bots deixam de atendê-lo. O histórico é mantido.', 'Excluir'))) return;
    if (await request(this.api.groupsGroupIdDelete(this.id()), 'Grupo excluído.') !== undefined) await this.router.navigate(['/groups']);
  }

  async block() {
    const { name, platformId } = this.group()!;
    if (!await blockChat(this.api, platformId, name)) return;
    // O grupo saiu do painel: não há mais o que salvar nele.
    this.captureSnapshot();
    await this.router.navigate(['/groups']);
  }

  readonly isImageUrl = isImageUrl;

  setWelcomeImage(url: string | null | undefined) {
    Object.assign(this.config()!.welcome, { media: url ?? '', mediaType: 'photo' });
  }

  setMessage(text: string) { this.config()!.messages[this.message().key] = text; }

  get canAddButton() { return Boolean(this.newButton.text.trim()) && isHttpUrl(this.newButton.url.trim()); }

  addButton() {
    this.config()!.buttons.push({ text: this.newButton.text.trim(), url: this.newButton.url.trim() });
    this.newButton = { text: '', url: '' };
  }

  get canAddTopic() { return Boolean(this.newTopic.id && this.newTopic.name.trim()) && !this.config()!.topics.some((topic) => topic.id === this.newTopic.id); }

  addTopic() {
    this.config()!.topics.push({ id: this.newTopic.id!, name: this.newTopic.name.trim(), status: 'open' });
    this.newTopic = { id: null, name: '' };
  }

  async setGroupOpenClose(action: 'open' | 'close', topicId?: number) {
    const label = topicId != null ? (action === 'open' ? 'Abrir este tópico no Telegram?' : 'Fechar este tópico no Telegram?')
      : (action === 'open' ? 'Abrir o grupo no Telegram?' : 'Fechar o grupo no Telegram?');
    const detail = topicId != null
      ? (action === 'open' ? 'O tópico volta a aceitar mensagens.' : 'O tópico é fechado para novos envios.')
      : (action === 'open' ? 'Aplica as permissões gerais e envia o aviso de abertura, se configurado.' : 'Aplica as permissões do modo noturno e envia o aviso de fechamento, se configurado.');
    if (!(await confirmAction(label, detail, action === 'open' ? 'Abrir' : 'Fechar'))) return;
    this.togglingState.set(true);
    const result = await request(
      this.api.groupsGroupIdOpenClosePost(this.id(), { action, botId: this.botId() || undefined, topicId: topicId ?? null }),
      topicId != null ? (action === 'open' ? 'Tópico aberto.' : 'Tópico fechado.') : (action === 'open' ? 'Grupo aberto.' : 'Grupo fechado.'),
    );
    this.togglingState.set(false);
    if (!result) return;
    if (topicId != null && this.config()) {
      this.config.update((cfg) => cfg ? {
        ...cfg,
        topics: cfg.topics.map((topic) => topic.id === topicId ? { ...topic, status: action } : topic),
      } : null);
    }
  }

  async addBlock() {
    const item = await request(this.api.groupsGroupIdBlacklistPost(this.id(), { ...this.newBlock, pattern: this.newBlock.pattern.trim(), reason: this.newBlock.reason.trim() || null }), 'Bloqueio adicionado.');
    if (!item) return;
    this.blacklist.update((items) => [item, ...items.filter((current) => current.id !== item.id)]);
    this.newBlock = { ...this.newBlock, pattern: '', reason: '' };
  }

  async removeBlock(item: BlacklistItem) {
    if (await request(this.api.groupsGroupIdBlacklistItemIdDelete(this.id(), item.id), 'Bloqueio removido.') === undefined) return;
    this.blacklist.update((items) => items.filter((current) => current.id !== item.id));
  }
}
