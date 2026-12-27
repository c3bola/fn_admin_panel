import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideBan as Ban, LucideDynamicIcon, LucidePlus as Plus, LucideSearch as Search, LucideShieldAlert as ShieldAlert } from '@lucide/angular';
import { BotsService, BotSummary, GroupsService, GroupSummary } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { request, toast } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { iconByName, themeClasses } from '../../../../shared/utils/icons';
import { blockChat, BlockedChatsComponent } from '../blocked-chats';
import { emptyGroupForm, GroupFormComponent } from '../group-form';

const DEFAULT_COVER = 'assets/image/header/main_header.png';

@Component({
  selector: 'app-groups-list',
  imports: [DecimalPipe, FormsModule, RouterLink, LucideDynamicIcon, AssetUrlPipe, BlockedChatsComponent, GroupFormComponent, ModalComponent, PageHeaderComponent],
  templateUrl: './groups-list.html',
})
export class GroupsListComponent {
  private readonly api = inject(GroupsService);
  private readonly router = inject(Router);
  readonly groups = signal<GroupSummary[] | null>(null);
  readonly moderators = signal<BotSummary[]>([]);
  readonly search = signal('');
  readonly mode = signal('');
  readonly sort = signal<'members' | 'name'>('members');
  readonly modes = computed(() => [...new Set((this.groups() ?? []).map((group) => group.mode))].sort());
  readonly sections = computed(() => {
    const text = this.search().trim().toLowerCase();
    const visible = (this.groups() ?? [])
      .filter((group) => (!this.mode() || group.mode === this.mode()) && `${group.name} ${group.description ?? ''}`.toLowerCase().includes(text))
      .sort((a, b) => this.sort() === 'name' ? a.name.localeCompare(b.name) : b.memberCount - a.memberCount);
    return [
      { title: 'Grupos e canais oficiais', hint: 'Administrados pela equipe da comunidade.', groups: visible.filter((group) => group.isOfficial) },
      { title: 'Grupos de terceiros', hint: 'Outras pessoas adicionaram os bots a estes grupos.', groups: visible.filter((group) => !group.isOfficial) },
    ];
  });

  readonly showingBlocked = signal(false);
  readonly creating = signal(false);
  readonly saving = signal(false);
  form = emptyGroupForm();
  platformId = '';
  type: 'group' | 'channel' = 'group';
  botId = '';

  readonly DEFAULT_COVER = DEFAULT_COVER;
  readonly Ban = Ban;
  readonly Plus = Plus;
  readonly Search = Search;
  readonly ShieldAlert = ShieldAlert;
  readonly iconByName = iconByName;
  readonly themeClasses = themeClasses;

  constructor() {
    void this.load();
    void request(inject(BotsService).botsModerationGet()).then((bots) => this.moderators.set(bots ?? []));
  }

  async load() {
    const groups = await request(this.api.groupsGet());
    if (groups) this.groups.set(groups);
  }

  async block(group: GroupSummary) {
    if (await blockChat(this.api, group.platformId, group.name)) this.groups.update((groups) => groups?.filter((item) => item.id !== group.id) ?? null);
  }

  openForm() {
    this.form = emptyGroupForm();
    this.platformId = '';
    this.type = 'group';
    this.botId = this.moderators()[0]?.id ?? '';
    this.creating.set(true);
  }

  async create() {
    if (!/^-?\d+$/.test(this.platformId.trim())) return toast('warning', 'O ID do Telegram tem apenas números, como -1001234567890.');
    this.saving.set(true);
    const group = await request(this.api.groupsPost({
      ...this.form, name: this.form.name.trim(), platformId: this.platformId.trim(), type: this.type,
      language: this.form.language ?? undefined, themeColor: this.form.themeColor ?? undefined, iconName: this.form.iconName ?? undefined,
    }), 'Cadastro salvo.');
    if (group && this.type === 'group' && this.botId) await request(this.api.groupsGroupIdModerationBotsBotIdStatusPut(group.id, this.botId, { isEnabled: true }));
    this.saving.set(false);
    if (group) await this.router.navigate(['/groups', group.id]);
  }
}
