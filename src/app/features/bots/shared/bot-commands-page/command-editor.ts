import { Component, computed, effect, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ExternalLink, Layers, LucideAngularModule, Plus, Trash2, X } from 'lucide-angular';
import {
  Command,
  CommandResponseButton,
  CommandResponseConfig,
  DynamicVariable,
  GroupSummary,
  RenderTemplate,
  RenderTemplatesService,
  ResourcesService,
} from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { MessageEditorComponent } from '../../../../shared/ui/message-editor';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';

interface EditableButton {
  text: string;
  type: CommandResponseButton.TypeEnum;
  value: string;
  color: NonNullable<CommandResponseButton['color']>;
  row: number;
}

const DEFAULT_FABRIC_BY_TRIGGER: Record<string, string> = {
  '/sprite': 'elemental_card',
  '/elementais': 'elemental_card',
  '/ajuda': 'elemental_card',
  '/colecao': 'elemental_mosaic',
  '/faltam': 'elemental_mosaic',
  '/jardim': 'garden_cover',
  '/fortme': 'fortme_skin',
  '/fortgirl': 'fortme_skin',
  '/jonesyme': 'fortme_skin',
  '/tryhardme': 'tryhardme_card',
};

@Component({
  selector: 'app-command-editor',
  imports: [FormsModule, RouterLink, LucideAngularModule, ImageInputComponent, MessageEditorComponent, ModalComponent, ToggleComponent],
  templateUrl: './command-editor.html',
})
export class CommandEditorComponent {
  private readonly api = inject(ResourcesService);
  private readonly renderApi = inject(RenderTemplatesService);

  readonly botId = input.required<string>();
  readonly command = input.required<Command>();
  readonly groups = input.required<GroupSummary[]>();
  readonly variables = input.required<DynamicVariable[]>();
  readonly closed = output<void>();
  readonly saved = output<Command>();
  readonly deleted = output<Command>();

  readonly tab = signal<'geral' | 'resposta' | 'permissoes'>('geral');
  readonly tabs = [
    { id: 'geral' as const, label: 'Geral' },
    { id: 'resposta' as const, label: 'Resposta' },
    { id: 'permissoes' as const, label: 'Permissões' },
  ];

  readonly templates = signal<RenderTemplate[]>([]);
  readonly buttonColors: { value: NonNullable<CommandResponseButton['color']>; label: string; dot: string }[] = [
    { value: 'default', label: 'Padrão', dot: 'bg-gray-400' },
    { value: 'primary', label: 'Azul (destaque)', dot: 'bg-blue-500' },
    { value: 'success', label: 'Verde (sucesso)', dot: 'bg-emerald-500' },
    { value: 'danger', label: 'Vermelho (alerta)', dot: 'bg-red-500' },
  ];

  readonly templateVariables = computed(() => {
    const base = this.variables().map((item) => ({ name: item.tag, description: item.description ?? item.name, sample: item.examplePreview ?? '' }));
    if (this.command().isCustom) return base;
    return [
      { name: 'default', description: 'Texto automático gerado pelo bot para este comando', sample: 'Texto padrão do comando' },
      ...base,
    ];
  });

  readonly defaultFabricCode = computed(() => DEFAULT_FABRIC_BY_TRIGGER[this.command().commandTrigger] ?? null);

  /** Cópia de trabalho: fechar sem salvar não altera a lista. */
  readonly form = linkedSignal(() => {
    const command = this.command();
    const cfg = command.responseConfig ?? {};
    const buttons: EditableButton[] = (cfg.buttons ?? []).map((item, index) => ({
      text: item.text ?? '',
      type: item.type ?? 'callback',
      value: item.value ?? '',
      color: item.color ?? 'default',
      row: typeof item.row === 'number' ? item.row + 1 : index + 1,
    }));
    const defaultImageMode: CommandResponseConfig.ImageModeEnum = command.isCustom
      ? (cfg.mediaUrl ? 'fixed' : 'fixed')
      : (cfg.imageMode ?? (cfg.fabricTemplateCode ? 'fabric' : cfg.mediaUrl ? 'fixed' : 'default'));

    return {
      commandTrigger: command.commandTrigger,
      description: command.description,
      isActive: command.isActive,
      aliases: [...command.aliases],
      accessLevel: command.accessLevel,
      groupIds: [...command.authorizedGroupIds],
      textEnabled: cfg.textEnabled ?? true,
      text: cfg.text ?? '',
      imageEnabled: cfg.imageEnabled ?? (command.isCustom ? Boolean(cfg.mediaUrl) : true),
      imageMode: defaultImageMode,
      fabricTemplateCode: cfg.fabricTemplateCode ?? DEFAULT_FABRIC_BY_TRIGGER[command.commandTrigger] ?? '',
      mediaUrl: cfg.mediaUrl as string | null | undefined,
      buttonsEnabled: cfg.buttonsEnabled ?? true,
      buttonsMode: (cfg.buttonsMode ?? 'append') as CommandResponseConfig.ButtonsModeEnum,
      buttons,
    };
  });

  readonly saving = signal(false);
  alias = '';

  readonly ExternalLink = ExternalLink;
  readonly Layers = Layers;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly X = X;

  constructor() {
    effect(() => {
      const botId = this.botId();
      if (!botId) return;
      void request(this.renderApi.listRenderTemplates(botId)).then((list) => this.templates.set(list ?? []));
    });
  }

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

  addButton() {
    const current = this.form().buttons;
    const nextRow = current.length ? Math.max(...current.map((b) => b.row)) + 1 : 1;
    current.push({
      text: '',
      type: 'callback',
      value: '',
      color: 'default',
      row: nextRow,
    });
  }

  removeButton(index: number) {
    this.form().buttons.splice(index, 1);
  }

  colorDot(color: NonNullable<CommandResponseButton['color']>): string {
    return this.buttonColors.find((item) => item.value === color)?.dot ?? 'bg-gray-400';
  }

  private buildResponseConfig(): CommandResponseConfig | null {
    const form = this.form();
    const command = this.command();

    const buttons: CommandResponseButton[] = [];
    for (const item of form.buttons) {
      const text = item.text.trim();
      const value = item.value.trim();
      if (!text && !value) continue;
      if (!text || !value) {
        toast('warning', 'Preencha o texto e o destino (callback ou URL) de todos os botões.');
        return null;
      }
      if (item.type === 'url' && !/^https?:\/\//i.test(value)) {
        toast('warning', `O link do botão "${text}" precisa começar com http:// ou https://.`);
        return null;
      }
      if (item.type === 'callback' && value.length > 64) {
        toast('warning', `O callback do botão "${text}" passa do limite de 64 caracteres do Telegram.`);
        return null;
      }
      buttons.push({
        text,
        type: item.type,
        value,
        color: item.color,
        row: Math.max(0, Math.min(20, Math.round((Number(item.row) || 1) - 1))),
      });
    }

    if (form.imageEnabled && form.imageMode === 'fabric' && !form.fabricTemplateCode) {
      toast('warning', 'Escolha qual modelo do Fabric será usado na imagem.');
      return null;
    }

    const imageMode: CommandResponseConfig.ImageModeEnum = command.isCustom ? 'fixed' : form.imageMode;
    return {
      textEnabled: form.textEnabled,
      text: form.text.trim() || null,
      imageEnabled: form.imageEnabled,
      imageMode,
      fabricTemplateCode: imageMode === 'fabric' ? (form.fabricTemplateCode || null) : null,
      mediaUrl: imageMode === 'fixed' ? (form.mediaUrl ?? null) : null,
      buttonsEnabled: form.buttonsEnabled,
      buttonsMode: form.buttonsMode,
      buttons,
    };
  }

  async save() {
    const responseConfig = this.buildResponseConfig();
    if (!responseConfig) return;

    const form = this.form();
    const command = this.command();
    this.saving.set(true);
    const updated = await request(this.api.commandsCommandIdPut(command.id, {
      description: form.description.trim(),
      isActive: form.isActive,
      aliases: form.aliases,
      ...(command.isCustom ? { commandTrigger: form.commandTrigger.trim() } : {}),
      responseConfig,
    }));
    const saved = updated && await request(
      this.api.commandsCommandIdPermissionsPut(command.id, { accessLevel: form.accessLevel, authorizedGroupIds: form.groupIds }),
      'Comando salvo.',
    );
    this.saving.set(false);
    if (saved) this.saved.emit(saved);
  }

  async remove() {
    const command = this.command();
    if (!(await confirmAction(`Excluir ${command.commandTrigger}?`, 'O bot deixa de responder a ele.', 'Excluir'))) return;
    if (await request(this.api.commandsCommandIdDelete(command.id), 'Comando excluído.') !== undefined) this.deleted.emit(command);
  }
}
