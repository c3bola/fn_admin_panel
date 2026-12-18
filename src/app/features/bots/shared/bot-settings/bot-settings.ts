import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Save, Trash2, UserPlus } from 'lucide-angular';
import { BotAdmin, BotDetail, BotsService, GroupsService, GroupSummary } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';

@Component({
  selector: 'app-bot-settings',
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, AvatarPipe],
  templateUrl: './bot-settings.html',
})
export class BotSettingsComponent {
  private readonly api = inject(BotsService);
  readonly botId = input.required<string>();
  readonly bot = signal<BotDetail | null>(null);
  readonly admins = signal<BotAdmin[]>([]);
  readonly groups = signal<GroupSummary[]>([]);
  readonly saving = signal(false);

  form: { name: string; status: BotDetail['status'] } = { name: '', status: 'online' };
  newAdmin = this.emptyAdmin();
  readonly roleLabel: Record<BotAdmin['role'], string> = { owner: 'Dono', admin: 'Administrador', moderator: 'Moderador' };

  readonly Save = Save;
  readonly Trash2 = Trash2;
  readonly UserPlus = UserPlus;

  constructor() {
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
    effect(() => void this.load(this.botId()));
  }

  private emptyAdmin() { return { telegramId: '', role: 'moderator' as BotAdmin['role'], groupId: '' }; }

  private async load(botId: string) {
    this.bot.set(null);
    this.admins.set([]);
    const [bot, admins] = await Promise.all([request(this.api.getBot(botId)), request(this.api.listBotAdmins(botId))]);
    if (botId !== this.botId() || !bot) return;
    this.form = { name: bot.name, status: bot.status };
    this.bot.set(bot);
    this.admins.set(admins ?? []);
  }

  async save() {
    this.saving.set(true);
    const bot = await request(this.api.updateBot(this.botId(), this.form), 'Configurações salvas.');
    this.saving.set(false);
    if (bot) this.bot.set(bot);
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
}
