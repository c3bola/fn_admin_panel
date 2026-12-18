import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChevronRight, LucideAngularModule, Plus, Search, Trash2 } from 'lucide-angular';
import { Command, DynamicVariable, GroupsService, GroupSummary, Module, ResourcesService } from '../../../../core/api/generated';
import { SessionService } from '../../../../core/auth/session.service';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { iconByName, RESOURCE_ICONS } from '../../../../shared/utils/icons';
import { CommandEditorComponent } from './command-editor';

const slug = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50);

@Component({
  selector: 'app-bot-commands-page',
  imports: [DecimalPipe, FormsModule, LucideAngularModule, CommandEditorComponent, ModalComponent, PageHeaderComponent],
  templateUrl: './bot-commands-page.html',
})
export class BotCommandsPageComponent {
  private readonly api = inject(ResourcesService);
  private readonly session = inject(SessionService);
  readonly botId = input.required<string>();
  readonly botName = computed(() => this.session.botsAccess().find((bot) => bot.id === this.botId())?.name ?? this.botId());

  readonly modules = signal<Module[] | null>(null);
  readonly commands = signal<Command[]>([]);
  readonly groups = signal<GroupSummary[]>([]);
  readonly variables = signal<DynamicVariable[]>([]);
  readonly search = signal('');
  readonly sections = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.modules() ?? []).map((module) => {
      const commands = this.commands().filter((command) => command.moduleId === module.id);
      return {
        module, isCustom: commands.length > 0 && commands.every((command) => command.isCustom),
        commands: commands.filter((command) => `${module.name} ${command.commandTrigger} ${command.aliases.join(' ')} ${command.description}`.toLowerCase().includes(text)),
      };
    }).filter((section) => !text || section.commands.length);
  });

  readonly editing = signal<Command | null>(null);
  readonly creating = signal<'module' | Module | null>(null);
  readonly saving = signal(false);
  form = { name: '', description: '', icon: 'Box', commandTrigger: '', commandDescription: '' };
  readonly accessLabel: Record<Command['accessLevel'], string> = { community: 'Todos', club: 'Clubinho', admin: 'Administradores' };
  readonly icons = RESOURCE_ICONS;
  readonly iconByName = iconByName;

  readonly Plus = Plus;
  readonly Search = Search;
  readonly Trash2 = Trash2;
  readonly ChevronRight = ChevronRight;

  constructor() {
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
    void request(this.api.dynamicVariablesGet('command')).then((variables) => this.variables.set(variables ?? []));
    effect(() => void this.load(this.botId()));
  }

  async load(botId = this.botId()) {
    const modules = await request(this.api.modulesGet(botId));
    if (!modules || botId !== this.botId()) return;
    const commands = await Promise.all(modules.map((module) => request(this.api.modulesModuleIdCommandsGet(module.id))));
    if (botId !== this.botId()) return;
    this.commands.set(commands.flatMap((list) => list ?? []));
    this.modules.set(modules);
  }

  async setStatus(module: Module, select: HTMLSelectElement) {
    const status = select.value as Module['status'];
    if (await request(this.api.modulesModuleIdStatusPatch(module.id, { status }), 'Módulo atualizado.') === undefined) {
      select.value = module.status;
      return;
    }
    this.modules.update((modules) => modules?.map((item) => item.id === module.id ? { ...item, status } : item) ?? null);
  }

  async removeModule(module: Module) {
    if (!(await confirmAction(`Excluir ${module.name}?`, 'Os comandos criados nele também são excluídos.', 'Excluir'))) return;
    if (await request(this.api.modulesModuleIdDelete(module.id), 'Módulo excluído.') !== undefined) await this.load();
  }

  openForm(target: 'module' | Module) {
    this.form = { name: '', description: '', icon: 'Box', commandTrigger: '', commandDescription: '' };
    this.creating.set(target);
  }

  get canCreate() { return Boolean(this.form.commandTrigger.trim().replace(/^\/+/, '') && (this.creating() !== 'module' || slug(this.form.name))); }

  async create() {
    const target = this.creating()!;
    const command = { commandTrigger: this.form.commandTrigger.trim(), description: this.form.commandDescription.trim() || undefined };
    this.saving.set(true);
    const created = target === 'module'
      ? await request(this.api.modulesPost({ botId: this.botId(), module: { code: slug(this.form.name), name: this.form.name.trim(), description: this.form.description.trim() || null, icon: this.form.icon }, command }), 'Módulo criado.')
      : await request(this.api.modulesModuleIdCommandsPost(target.id, command), 'Comando criado. Agora defina a resposta.');
    this.saving.set(false);
    if (!created) return;
    this.creating.set(null);
    await this.load();
    if (target !== 'module') this.editing.set(this.commands().find((item) => item.id === (created as Command).id) ?? null);
  }

  saved(command: Command) {
    this.commands.update((commands) => commands.map((item) => item.id === command.id ? command : item));
    this.editing.set(null);
  }

  deleted(command: Command) {
    this.commands.update((commands) => commands.filter((item) => item.id !== command.id));
    this.editing.set(null);
  }
}
