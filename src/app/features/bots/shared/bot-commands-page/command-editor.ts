import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Trash2, X } from 'lucide-angular';
import { Command, DynamicVariable, GroupSummary, ResourcesService } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { MessageEditorComponent } from '../../../../shared/ui/message-editor';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';

@Component({
  selector: 'app-command-editor',
  imports: [FormsModule, LucideAngularModule, ImageInputComponent, MessageEditorComponent, ModalComponent, ToggleComponent],
  templateUrl: './command-editor.html',
})
export class CommandEditorComponent {
  private readonly api = inject(ResourcesService);
  readonly command = input.required<Command>();
  readonly groups = input.required<GroupSummary[]>();
  readonly variables = input.required<DynamicVariable[]>();
  readonly closed = output<void>();
  readonly saved = output<Command>();
  readonly deleted = output<Command>();

  readonly tab = signal<'geral' | 'resposta' | 'permissoes'>('geral');
  readonly tabs = computed(() => [
    { id: 'geral' as const, label: 'Geral' },
    ...(this.command().isCustom ? [{ id: 'resposta' as const, label: 'Resposta' }] : []),
    { id: 'permissoes' as const, label: 'Permissões' },
  ]);
  readonly templateVariables = computed(() => this.variables().map((item) => ({ name: item.tag, description: item.description ?? item.name, sample: item.examplePreview ?? '' })));
  /** Cópia de trabalho: fechar sem salvar não altera a lista. */
  readonly form = linkedSignal(() => {
    const command = this.command();
    return {
      commandTrigger: command.commandTrigger, description: command.description, isActive: command.isActive, aliases: [...command.aliases], accessLevel: command.accessLevel,
      text: command.responseConfig.text ?? '', mediaUrl: command.responseConfig.mediaUrl as string | null | undefined, groupIds: [...command.authorizedGroupIds],
    };
  });
  readonly saving = signal(false);
  alias = '';

  readonly Trash2 = Trash2;
  readonly X = X;

  addAlias() {
    const alias = `/${this.alias.trim().replace(/^\/+/, '').toLowerCase()}`;
    if (alias.length > 1 && !this.form().aliases.includes(alias)) this.form().aliases.push(alias);
    this.alias = '';
  }

  toggleGroup(id: string) {
    const { groupIds } = this.form();
    const index = groupIds.indexOf(id);
    if (index < 0) groupIds.push(id);
    else groupIds.splice(index, 1);
  }

  async save() {
    const { form, command } = { form: this.form(), command: this.command() };
    this.saving.set(true);
    const updated = await request(this.api.commandsCommandIdPut(command.id, {
      description: form.description.trim(), isActive: form.isActive, aliases: form.aliases,
      ...(command.isCustom ? { commandTrigger: form.commandTrigger.trim(), responseConfig: { text: form.text.trim() || null, mediaUrl: form.mediaUrl ?? null } } : {}),
    }));
    const saved = updated && await request(this.api.commandsCommandIdPermissionsPut(command.id, { accessLevel: form.accessLevel, authorizedGroupIds: form.groupIds }), 'Comando salvo.');
    this.saving.set(false);
    if (saved) this.saved.emit(saved);
  }

  async remove() {
    const command = this.command();
    if (!(await confirmAction(`Excluir ${command.commandTrigger}?`, 'O bot deixa de responder a ele.', 'Excluir'))) return;
    if (await request(this.api.commandsCommandIdDelete(command.id), 'Comando excluído.') !== undefined) this.deleted.emit(command);
  }
}
