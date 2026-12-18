import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Plus, Save, Trash2, UserPlus } from 'lucide-angular';
import { BotAdmin, BotChannel, BotDetail, BotsService, GroupsService, GroupSummary } from '../../../../core/api/generated';
import { SessionService } from '../../../../core/auth/session.service';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';

interface ChannelPreset {
  purpose: string;
  label: string;
}

const CHANNEL_PRESETS: Record<string, ChannelPreset[]> = {
  guardaoi: [
    { purpose: 'rules', label: 'Canal de regras' },
    { purpose: 'log:boas-vindas', label: 'Log · Boas-vindas' },
    { purpose: 'log:ban', label: 'Log · Banimentos' },
    { purpose: 'log:liberacao', label: 'Log · Liberações' },
    { purpose: 'log:warn', label: 'Log · Advertências' },
    { purpose: 'log:mute', label: 'Log · Silenciamentos' },
    { purpose: 'log:deteccao', label: 'Log · Detecção automática' },
    { purpose: 'log:erro', label: 'Log · Erros' },
    { purpose: 'log:configuracao', label: 'Log · Configurações' },
    { purpose: 'log:rotinas', label: 'Log · Rotinas' },
    { purpose: 'log:divulgacao', label: 'Log · Divulgações' },
    { purpose: 'log:clubinho', label: 'Log · Clubinho VIP' },
    { purpose: 'log:extra', label: 'Log · Mensagens #extra' },
    { purpose: 'ticket:denuncia', label: 'Ticket · Denúncias' },
    { purpose: 'ticket:reclamacao', label: 'Ticket · Reclamações' },
    { purpose: 'ticket:elogio', label: 'Ticket · Elogios' },
    { purpose: 'ticket:sugestao', label: 'Ticket · Sugestões' },
    { purpose: 'ticket:parceria', label: 'Ticket · Parcerias' },
    { purpose: 'ticket:duvida', label: 'Ticket · Dúvidas' },
    { purpose: 'ticket:adms', label: 'Ticket · Falar com ADMs' },
  ],
  sorteio: [
    { purpose: 'log:settings', label: 'Log · Configurações' },
    { purpose: 'log:basic', label: 'Log · Comandos básicos' },
    { purpose: 'log:raffle', label: 'Log · Sorteios' },
    { purpose: 'log:subscription', label: 'Log · Assinaturas VIP' },
    { purpose: 'log:admin', label: 'Log · Administração' },
    { purpose: 'log:erro', label: 'Log · Erros' },
  ],
  fortme: [
    { purpose: 'log', label: 'Log · Geral' },
  ],
};

@Component({
  selector: 'app-bot-settings',
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, AvatarPipe],
  templateUrl: './bot-settings.html',
})
export class BotSettingsComponent {
  private readonly api = inject(BotsService);
  private readonly session = inject(SessionService);
  readonly botId = input.required<string>();
  readonly bot = signal<BotDetail | null>(null);
  readonly admins = signal<BotAdmin[]>([]);
  readonly channels = signal<BotChannel[]>([]);
  readonly allChats = signal<GroupSummary[]>([]);
  readonly groups = computed(() => this.allChats().filter((group) => group.type !== 'channel'));
  readonly saving = signal(false);
  readonly savingChannel = signal(false);
  readonly isOwner = computed(() => Boolean(this.session.currentUser()?.is_owner));
  readonly channelPresets = computed<ChannelPreset[]>(() => CHANNEL_PRESETS[this.botId()] ?? [{ purpose: 'log', label: 'Log · Geral' }]);

  form: { name: string; status: BotDetail['status'] } = { name: '', status: 'online' };
  newAdmin = this.emptyAdmin();
  newChannel = this.emptyChannel();
  readonly roleLabel: Record<BotAdmin['role'], string> = { owner: 'Dono', admin: 'Administrador', moderator: 'Moderador' };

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
    const [bot, admins, channels] = await Promise.all([
      request(this.api.getBot(botId)),
      request(this.api.listBotAdmins(botId)),
      request(this.api.listBotChannels(botId)),
    ]);
    if (botId !== this.botId() || !bot) return;
    this.form = { name: bot.name, status: bot.status };
    this.bot.set(bot);
    this.admins.set(admins ?? []);
    this.channels.set(channels ?? []);
    this.newChannel = { ...this.emptyChannel(), purpose: (CHANNEL_PRESETS[botId] ?? [{ purpose: 'log' }])[0].purpose };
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
