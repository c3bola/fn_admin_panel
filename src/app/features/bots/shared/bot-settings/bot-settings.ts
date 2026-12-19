import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Copy, LucideAngularModule, Plus, Save, Trash2, UserPlus } from 'lucide-angular';
import { BotAdmin, BotChannel, BotDetail, BotsService, GroupsService, GroupSummary } from '../../../../core/api/generated';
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
  imports: [BotCopyComponent, FormsModule, LucideAngularModule, PageHeaderComponent, AvatarPipe],
  templateUrl: './bot-settings.html',
})
export class BotSettingsComponent {
  private readonly api = inject(BotsService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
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
  readonly isNewCopy = computed(() => Boolean(this.bot()?.sourceBotId) && this.bot()?.status === 'offline');
  readonly channelPresets = signal<ChannelPreset[]>([]);

  form: { name: string; status: BotDetail['status'] } = { name: '', status: 'online' };
  newAdmin = this.emptyAdmin();
  newChannel = this.emptyChannel();
  readonly roleLabel: Record<BotAdmin['role'], string> = { owner: 'Dono', admin: 'Administrador', moderator: 'Moderador' };

  readonly Copy = Copy;
  readonly Plus = Plus;
  readonly Save = Save;
  readonly Trash2 = Trash2;
  readonly UserPlus = UserPlus;

  constructor() {
    void request(inject(GroupsService).groupsGet()).then((groups) => this.allChats.set(groups ?? []));
    effect(() => void this.load(this.botId()));
  }

  private emptyAdmin() { return { telegramId: '', role: 'moderator' as BotAdmin['role'], groupId: '' }; }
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
    this.form = { name: bot.name, status: bot.status };
    this.bot.set(bot);
    this.admins.set(admins ?? []);
    this.channels.set(channels ?? []);
    this.channelPresets.set(logs?.destinations ?? []);
    this.newChannel = { ...this.emptyChannel(), purpose: logs?.destinations[0]?.purpose ?? 'log' };
  }

  async save() {
    this.saving.set(true);
    const bot = await request(this.api.updateBot(this.botId(), this.form), 'Configurações salvas.');
    this.saving.set(false);
    if (bot) {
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
    this.form = { name: bot.name, status: bot.status };
    this.bot.set(bot);
    void this.session.refresh();
  }

  get canAdd() { return /^\d{1,15}$/.test(this.newAdmin.telegramId.trim()); }

  async add() {
    const { telegramId, role, groupId } = this.newAdmin;
    const added = await request(this.api.addBotAdmin(this.botId(), { telegramId: Number(telegramId), role, groupId: groupId || null }), 'Acesso concedido.');
    if (!added) return;
    this.newAdmin = this.emptyAdmin();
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
