import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideCopy as Copy, LucideDynamicIcon, LucidePlus as Plus, LucideSave as Save, LucideTrash2 as Trash2, LucideUserPlus as UserPlus } from '@lucide/angular';
import { debounceTime, Subject } from 'rxjs';
import { BotAdmin, BotChannel, BotDetail, BotsService, GroupsService, GroupSummary, Member, MembersService, NewBotAdmin } from '../../../../core/api/generated';
import { SessionService } from '../../../../core/auth/session.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';
import { BotCopyComponent } from './bot-copy';

interface ChannelPreset {
  purpose: string;
  label: string;
}

@Component({
  selector: 'app-bot-settings',
  imports: [BotCopyComponent, FormsModule, LucideDynamicIcon, PageHeaderComponent, AvatarPipe],
  templateUrl: './bot-settings.html',
})
export class BotSettingsComponent {
  private readonly api = inject(BotsService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly members = inject(MembersService);
  readonly botId = input.required<string>();
  readonly bot = signal<BotDetail | null>(null);
  readonly admins = signal<BotAdmin[]>([]);
  readonly channels = signal<BotChannel[]>([]);
  readonly allChats = signal<GroupSummary[]>([]);
  readonly groups = computed(() => this.allChats().filter((group) => group.type !== 'channel'));
  readonly saving = signal(false);
  readonly savingChannel = signal(false);
  readonly isOwner = computed(() => Boolean(this.session.currentUser()?.is_owner));
  readonly copying = signal(false);
  readonly activating = signal(false);
  readonly isCopy = computed(() => Boolean(this.bot()?.sourceBotId));
  /** Só a ativação registra o endereço do bot no Telegram: vale para as cópias e para os bots que entram no ar pela primeira vez. */
  readonly needsActivation = computed(() => (this.isCopy() || ['fortcards', 'lojarl', 'lojafortnite'].includes(this.botId())) && this.bot()?.status === 'offline');
  readonly channelPresets = signal<ChannelPreset[]>([]);

  form: Pick<BotDetail, 'name' | 'status' | 'statusMessages'> = { name: '', status: 'online', statusMessages: { maintenance: '', offline: '' } };
  newAdmin = this.emptyAdmin();
  newChannel = this.emptyChannel();
  readonly people = signal<Member[]>([]);
  readonly adding = signal(false);
  readonly typed = new Subject<string>();
  readonly roleLabel: Record<BotAdmin['role'], string> = { owner: 'Dono', admin: 'Administrador', moderator: 'Moderador' };

  readonly Copy = Copy;
  readonly Plus = Plus;
  readonly Save = Save;
  readonly Trash2 = Trash2;
  readonly UserPlus = UserPlus;

  constructor() {
    void request(inject(GroupsService).groupsGet()).then((groups) => this.allChats.set(groups ?? []));
    this.typed.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe((text) => void this.findPeople(text));
    effect(() => void this.load(this.botId()));
  }

  private emptyAdmin() { return { person: '', role: 'moderator' as BotAdmin['role'], groupId: '' }; }
  private emptyChannel() { return { purpose: '', customPurpose: '', chatId: '', threadId: '' }; }

  private async load(botId: string) {
    this.bot.set(null);
    this.admins.set([]);
    this.channels.set([]);
    const [bot, admins, channels, logs] = await Promise.all([
      request(this.api.getBot(botId)),
      request(this.api.listBotAdmins(botId)),
      request(this.api.listBotChannels(botId)),
      request(this.api.listBotEvents(botId)),
    ]);
    if (botId !== this.botId() || !bot) return;
    this.fill(bot);
    this.bot.set(bot);
    this.admins.set(admins ?? []);
    this.channels.set(channels ?? []);
    this.channelPresets.set(logs?.destinations ?? []);
    this.newChannel = { ...this.emptyChannel(), purpose: logs?.destinations[0]?.purpose ?? 'log' };
  }

  private fill({ name, status, statusMessages }: BotDetail) { this.form = { name, status, statusMessages: { ...statusMessages } }; }

  async save() {
    this.saving.set(true);
    const bot = await request(this.api.updateBot(this.botId(), this.form), 'Configurações salvas.');
    this.saving.set(false);
    if (bot) {
      this.fill(bot);
      this.bot.set(bot);
      void this.session.refresh();
    }
  }

  opened(bot: BotDetail) {
    this.copying.set(false);
    void this.session.refresh();
    void this.router.navigate(['/bots', bot.id, 'configuracoes']);
  }

  async activate() {
    if (!(await confirmAction(`Ativar ${this.bot()?.name}?`, 'O bot passa a responder nos grupos em que estiver.', 'Ativar', false))) return;
    this.activating.set(true);
    const bot = await request(this.api.activateBot(this.botId()), 'Bot ativado.');
    this.activating.set(false);
    if (!bot) return;
    this.fill(bot);
    this.bot.set(bot);
    void this.session.refresh();
  }

  /** Aceita o ID do Telegram ou o @usuário. */
  private get newPerson(): Pick<NewBotAdmin, 'telegramId' | 'username'> | null {
    const text = this.newAdmin.person.trim();
    if (/^\d{1,15}$/.test(text)) return { telegramId: Number(text) };
    return /^@[A-Za-z0-9_]{4,32}$/.test(text) ? { username: text.slice(1) } : null;
  }

  get canAdd() { return Boolean(this.newPerson) && !this.adding(); }

  private async findPeople(text: string) {
    const search = text.trim().replace(/^@/, '');
    if (search.length < 2 || /^\d+$/.test(search)) return this.people.set([]);
    const result = await request(this.members.membersGet(search, undefined, undefined, undefined, 1, 6));
    if (this.newAdmin.person === text) this.people.set((result?.data ?? []).filter((person) => person.telegramId));
  }

  choose(person: Member) {
    this.newAdmin.person = String(person.telegramId);
    this.people.set([]);
  }

  async add() {
    const person = this.newPerson;
    if (!person) return;
    const { role, groupId } = this.newAdmin;
    this.adding.set(true);
    const added = await request(this.api.addBotAdmin(this.botId(), { ...person, role, groupId: groupId || null }), 'Acesso concedido.');
    this.adding.set(false);
    if (!added) return;
    this.newAdmin = this.emptyAdmin();
    this.people.set([]);
    this.admins.update((admins) => [...admins.filter((admin) => admin.id !== added.id), added]);
  }

  async remove(admin: BotAdmin) {
    if (!(await confirmAction(`Remover o acesso de ${admin.user.name}?`, 'A pessoa deixa de usar os comandos de administração deste bot.', 'Remover'))) return;
    if (await request(this.api.removeBotAdmin(this.botId(), admin.id), 'Acesso removido.') !== undefined) this.admins.update((admins) => admins.filter((item) => item.id !== admin.id));
  }

  get effectivePurpose() {
    return (this.newChannel.purpose === '__custom__' ? this.newChannel.customPurpose : this.newChannel.purpose).trim();
  }

  get canSaveChannel() {
    const thread = this.newChannel.threadId.trim();
    return Boolean(this.effectivePurpose) && /^-?\d+$/.test(this.newChannel.chatId.trim()) && (!thread || /^\d+$/.test(thread));
  }

  selectChat(platformId: string) {
    if (platformId) this.newChannel.chatId = platformId;
  }

  editChannel(channel: BotChannel) {
    const preset = this.channelPresets().some((item) => item.purpose === channel.purpose);
    this.newChannel = {
      purpose: preset ? channel.purpose : '__custom__',
      customPurpose: preset ? '' : channel.purpose,
      chatId: String(channel.chatId),
      threadId: channel.threadId != null ? String(channel.threadId) : '',
    };
  }

  purposeLabel(purpose: string) {
    return this.channelPresets().find((item) => item.purpose === purpose)?.label ?? purpose;
  }

  chatName(chatId: number) {
    return this.allChats().find((chat) => chat.platformId === String(chatId))?.name ?? null;
  }

  async saveChannel() {
    if (!this.canSaveChannel) return;
    this.savingChannel.set(true);
    const purpose = this.effectivePurpose;
    const threadId = this.newChannel.threadId.trim() ? Number(this.newChannel.threadId.trim()) : null;
    const saved = await request(this.api.saveBotChannel(this.botId(), purpose, { chatId: Number(this.newChannel.chatId.trim()), threadId }), 'Canal vinculado.');
    this.savingChannel.set(false);
    if (!saved) return;
    this.channels.update((items) => [...items.filter((item) => item.purpose !== saved.purpose), saved].sort((a, b) => a.purpose.localeCompare(b.purpose)));
    this.newChannel = { ...this.newChannel, chatId: '', threadId: '' };
  }

  async removeChannel(channel: BotChannel) {
    if (!(await confirmAction(`Remover o vínculo "${this.purposeLabel(channel.purpose)}"?`, 'O bot deixa de enviar eventos ou verificar regras neste destino.', 'Remover'))) return;
    if (await request(this.api.deleteBotChannel(this.botId(), channel.purpose), 'Vínculo removido.') !== undefined) {
      this.channels.update((items) => items.filter((item) => item.purpose !== channel.purpose));
    }
  }
}
