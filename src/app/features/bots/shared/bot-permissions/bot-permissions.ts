import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideLock as Lock, LucideDynamicIcon, LucideRefreshCw as RefreshCw, LucideSave as Save, LucideSearch as Search } from '@lucide/angular';
import { BotGroupCommandRule, BotGroupModuleRule, BotGroupPermissions, BotGroupPolicyInput, BotGroupPresence, BotsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { iconByName } from '../../../../shared/utils/icons';
import { RelativeTimePipe } from '../../../../shared/utils/format';
import { previewTemplate } from '../../../../shared/utils/telegram';

type State = BotGroupPolicyInput['state'];
interface Rule { state: State; blockMessage: string }
type Kind = 'module' | 'command';

const RIGHTS: Record<string, string> = {
  can_delete_messages: 'apagar mensagens', can_restrict_members: 'restringir membros', can_pin_messages: 'fixar mensagens',
  can_invite_users: 'convidar pessoas', can_promote_members: 'promover membros',
};
const REASONS: Record<string, string> = {
  ok: 'Liberado aqui', bot_unavailable: 'Bot fora ou desligado neste grupo', disabled: 'Desligado para todos os grupos', module_blocked: 'Bloqueado pelo módulo',
  command_blocked: 'Bloqueado neste grupo', list_blocked: 'Fora da lista de grupos do comando',
};

/** O que cada grupo pode usar deste bot. Nada é gravado até salvar. */
@Component({
  selector: 'app-bot-permissions',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, PageHeaderComponent, RelativeTimePipe],
  templateUrl: './bot-permissions.html',
})
export class BotPermissionsComponent {
  private readonly api = inject(BotsService);
  readonly botId = input.required<string>();
  readonly groups = signal<BotGroupPresence[] | null>(null);
  readonly selectedId = signal<string | null>(null);
  readonly matrix = signal<BotGroupPermissions | null>(null);
  /** Regras alteradas na tela, por "module:ID" ou "command:ID". */
  readonly draft = signal<ReadonlyMap<string, Rule>>(new Map());
  readonly search = signal('');
  readonly syncing = signal(false);
  readonly saving = signal(false);

  readonly sections = computed(() => {
    const text = this.search().trim().toLowerCase();
    const groups = (this.groups() ?? []).filter((group) => group.name.toLowerCase().includes(text));
    return [
      { title: 'Comunidade', hint: 'Grupos oficiais', groups: groups.filter((group) => group.isOfficial && !group.isStaff) },
      { title: 'Terceiros', hint: 'Adicionados por outras pessoas', groups: groups.filter((group) => !group.isOfficial && !group.isStaff) },
      { title: 'Equipe', hint: 'Logs e atendimento', groups: groups.filter((group) => group.isStaff) },
    ].filter((section) => section.groups.length);
  });
  readonly selected = computed(() => this.groups()?.find((group) => group.id === this.selectedId()) ?? null);

  readonly iconByName = iconByName;
  readonly Lock = Lock;
  readonly RefreshCw = RefreshCw;
  readonly Save = Save;
  readonly Search = Search;

  constructor() {
    effect(() => {
      const botId = this.botId();
      untracked(() => {
        this.groups.set(null);
        this.matrix.set(null);
        this.selectedId.set(null);
        this.draft.set(new Map());
        void this.loadGroups(botId);
      });
    });
  }

  hasUnsavedChanges() { return this.draft().size > 0; }

  private async loadGroups(botId: string) {
    const list = await request(this.api.getBotGroupPresence(botId));
    if (botId === this.botId()) this.groups.set(list?.groups ?? []);
  }

  async open(group: BotGroupPresence) {
    if (group.id === this.selectedId()) return;
    if (this.hasUnsavedChanges() && !(await confirmAction('Trocar de grupo sem salvar?', 'As alterações deste grupo serão perdidas.', 'Trocar'))) return;
    this.draft.set(new Map());
    this.selectedId.set(group.id);
    await this.loadMatrix(group.id);
  }

  private async loadMatrix(groupId: string) {
    this.matrix.set(null);
    const matrix = await request(this.api.getBotGroupPermissions(this.botId(), groupId));
    if (matrix && groupId === this.selectedId()) this.matrix.set(matrix);
  }

  async sync(groupId?: string) {
    if (this.syncing()) return;
    this.syncing.set(true);
    const result = await request(this.api.reconcileBotGroups(this.botId(), groupId ? { groupId } : {}));
    this.syncing.set(false);
    if (!result) return;
    this.groups.set(result.groups);
    toast(result.failed ? 'warning' : 'success', `${result.present} com o bot, ${result.absent} sem o bot${result.failed ? `, ${result.failed} sem resposta do Telegram` : ''}.`);
    if (this.selectedId() && !this.hasUnsavedChanges()) await this.loadMatrix(this.selectedId()!);
  }

  // ---- Regras ----
  rule(kind: Kind, item: BotGroupModuleRule | BotGroupCommandRule): Rule {
    return this.draft().get(`${kind}:${item.id}`) ?? { state: item.state, blockMessage: item.blockMessage ?? '' };
  }

  change(kind: Kind, item: BotGroupModuleRule | BotGroupCommandRule, changes: Partial<Rule>) {
    const next = { ...this.rule(kind, item), ...changes };
    this.draft.update((draft) => {
      const updated = new Map(draft);
      const isSame = next.state === item.state && (next.state !== 'block' || next.blockMessage.trim() === (item.blockMessage ?? ''));
      if (isSame) updated.delete(`${kind}:${item.id}`);
      else updated.set(`${kind}:${item.id}`, next);
      return updated;
    });
  }

  /** Resultado com o que está na tela, antes de salvar. O servidor aplica a mesma ordem. */
  effective(module: BotGroupModuleRule, command: BotGroupCommandRule): { allowed: boolean; label: string } {
    const { effectiveReason } = command;
    if (effectiveReason === 'bot_unavailable' || effectiveReason === 'disabled') return { allowed: false, label: REASONS[effectiveReason] };
    if (command.isLocked) return { allowed: true, label: 'Sempre liberado (diagnóstico)' };
    if (this.rule('module', module).state === 'block') return { allowed: false, label: REASONS['module_blocked'] };
    const { state } = this.rule('command', command);
    if (state === 'block') return { allowed: false, label: REASONS['command_blocked'] };
    if (state === 'inherit' && !command.inheritedAllowed) return { allowed: false, label: REASONS['list_blocked'] };
    return { allowed: true, label: REASONS['ok'] };
  }

  preview(message: string) { return previewTemplate(message, []).html; }
  rights(group: BotGroupPresence) { return group.missingRights.map((right) => RIGHTS[right] ?? right).join(', '); }

  presenceLabel(group: BotGroupPresence): { text: string; color: string } {
    if (group.presence === 'absent') return { text: 'Bot fora', color: 'text-red-400' };
    if (group.presence === 'unknown') return { text: 'Não conferido', color: 'text-gray-500' };
    if (!group.isEnabled) return { text: 'Desligado', color: 'text-yellow-400' };
    return { text: group.botStatus === 'administrator' ? 'Administrador' : 'Presente', color: 'text-green-400' };
  }

  async save() {
    const matrix = this.matrix();
    if (!matrix || this.saving()) return;
    const policy = (kind: Kind, item: BotGroupModuleRule | BotGroupCommandRule): BotGroupPolicyInput => {
      const { state, blockMessage } = this.rule(kind, item);
      return { id: item.id, state, blockMessage: state === 'block' ? blockMessage.trim() || null : null };
    };
    this.saving.set(true);
    const saved = await request(this.api.saveBotGroupPermissions(this.botId(), matrix.groupId, {
      revision: matrix.revision,
      modules: matrix.modules.map((module) => policy('module', module)),
      commands: matrix.modules.flatMap((module) => module.commands).filter((command) => !command.isLocked).map((command) => policy('command', command)),
    }), 'Permissões salvas.');
    this.saving.set(false);
    if (!saved) return;
    this.draft.set(new Map());
    this.matrix.set(saved);
    await this.loadGroups(this.botId());
  }
}
