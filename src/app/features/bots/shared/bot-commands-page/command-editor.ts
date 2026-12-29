import { Component, computed, DoCheck, effect, inject, input, linkedSignal, OnDestroy, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideExternalLink as ExternalLink, LucideLayers as Layers, LucideDynamicIcon, LucidePlus as Plus, LucideTrash2 as Trash2, LucideX as X } from '@lucide/angular';
import {
  Command,
  CommandCapabilities,
  CommandPreview,
  CommandResponseButton,
  CommandResponseConfig,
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
import { CommandPreviewComponent } from './command-preview';

interface EditableButton {
  text: string;
  type: CommandResponseButton.TypeEnum;
  value: string;
  color: NonNullable<CommandResponseButton['color']>;
  row: number;
}

@Component({
  selector: 'app-command-editor',
  imports: [FormsModule, RouterLink, LucideDynamicIcon, ImageInputComponent, MessageEditorComponent, ModalComponent, ToggleComponent, CommandPreviewComponent],
  templateUrl: './command-editor.html',
})
export class CommandEditorComponent implements DoCheck, OnDestroy {
  private readonly api = inject(ResourcesService);
  private readonly renderApi = inject(RenderTemplatesService);

  readonly botId = input.required<string>();
  readonly command = input.required<Command>();
  readonly groups = input.required<GroupSummary[]>();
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

  /** O que o bot usa de fato neste comando. O editor não oferece o que seria ignorado. */
  readonly capabilities = signal<CommandCapabilities | null>(null);
  readonly variantCode = signal('main');
  readonly variant = computed(() => this.capabilities()?.variants.find((item) => item.code === this.variantCode()) ?? null);
  readonly templateVariables = computed(() =>
    (this.variant()?.variables ?? []).map((item) => ({ name: item.tag, description: item.name, sample: item.example })));
  readonly defaultFabricCode = computed(() => this.capabilities()?.defaultTemplate ?? null);

  /** Só modelos que recebem os dados deste comando. O que já está escolhido continua na lista. */
  readonly compatibleTemplates = computed(() => this.templates().filter((item) =>
    !this.defaultFabricCode() || item.baseCode === this.defaultFabricCode() || item.code === this.form().fabricTemplateCode));

  readonly preview = signal<CommandPreview | null>(null);
  readonly previewing = signal(false);
  scenario = '';
  previewGroupId = '';
  private lastDraft = '';
  private timer?: ReturnType<typeof setTimeout>;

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
      isEphemeral: command.isEphemeral,
      isPrivateOnly: command.isPrivateOnly,
      aliases: [...command.aliases],
      accessLevel: command.accessLevel,
      groupIds: [...command.authorizedGroupIds],
      textEnabled: cfg.textEnabled ?? true,
      texts: { ...cfg.variants, main: cfg.text ?? '' } as Record<string, string>,
      rowText: cfg.rowText ?? '',
      imageEnabled: cfg.imageEnabled ?? (command.isCustom ? Boolean(cfg.mediaUrl) : true),
      imageMode: defaultImageMode,
      fabricTemplateCode: cfg.fabricTemplateCode ?? '',
      mediaUrl: cfg.mediaUrl as string | null | undefined,
      buttonsEnabled: cfg.buttonsEnabled ?? true,
      buttonsMode: (cfg.buttonsMode ?? 'append') as CommandResponseConfig.ButtonsModeEnum,
      buttons,
    };
  });

  readonly rowDefault = '{{medal}} {{season_code}}: {{bar}} {{owned}}/{{total}}';
  readonly rowVariables = '{{medal}}, {{season_code}}, {{season_name}}, {{bar}}, {{owned}}, {{total}} e {{dominated}}';
  readonly saving = signal(false);
  alias = '';

  readonly ExternalLink = ExternalLink;
  readonly Layers = Layers;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;
  readonly X = X;

  constructor() {
    effect(() => {
      const { id } = this.command();
      void request(this.api.getCommandCapabilities(id)).then((capabilities) => {
        // O editor abre com o que o bot envia hoje, mesmo quando ninguém mudou o texto.
        const { texts } = this.form();
        for (const { code, defaultText } of capabilities?.variants ?? []) texts[code] ||= defaultText;
        this.capabilities.set(capabilities ?? null);
      });
    });
    effect(() => {
      const botId = this.botId();
      if (!botId) return;
      void request(this.renderApi.listRenderTemplates(botId)).then((list) => this.templates.set(list ?? []));
    });
  }

  /** Os campos são editados no próprio objeto do formulário: a cada interação se confere se o rascunho mudou. */
  ngDoCheck() {
    if (this.tab() !== 'resposta' || !this.capabilities()?.variants.length) return;
    const draft = JSON.stringify([this.responseConfig(), this.variantCode(), this.scenario, this.previewGroupId]);
    if (draft === this.lastDraft) return;
    this.lastDraft = draft;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.loadPreview(draft), 400);
  }

  ngOnDestroy() { clearTimeout(this.timer); }

  private async loadPreview(draft: string) {
    this.previewing.set(true);
    const preview = await request(this.api.previewCommand(this.command().id, {
      responseConfig: this.responseConfig(), variant: this.variantCode(),
      ...(this.scenario ? { scenario: this.scenario } : {}), ...(this.previewGroupId ? { groupId: this.previewGroupId } : {}),
    }));
    // Uma resposta atrasada não substitui a prévia do texto mais novo.
    if (draft !== this.lastDraft) return;
    this.previewing.set(false);
    if (preview) this.preview.set(preview);
  }

  selectVariant(code: string) {
    this.variantCode.set(code);
    this.scenario = '';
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

  /** Botões ainda incompletos ficam fora da prévia; ao salvar, eles são cobrados. */
  private validButtons(): CommandResponseButton[] {
    return this.form().buttons.filter((item) => item.text.trim() && item.value.trim()).map((item) => ({
      text: item.text.trim(), type: item.type, value: item.value.trim(), color: item.color,
      row: Math.max(0, Math.min(20, Math.round((Number(item.row) || 1) - 1))),
    }));
  }

  /** Um texto igual ao padrão não é gravado: assim ele acompanha as próximas versões do bot. */
  private customText(code: string): string {
    const text = this.form().texts[code]?.trim() ?? '';
    return text === this.capabilities()?.variants.find((item) => item.code === code)?.defaultText.trim() ? '' : text;
  }

  isCustomText(): boolean { return Boolean(this.customText(this.variantCode())); }

  private responseConfig(): CommandResponseConfig {
    const form = this.form();
    const imageMode: CommandResponseConfig.ImageModeEnum = this.command().isCustom ? 'fixed' : form.imageMode;
    const variants = Object.fromEntries(Object.keys(form.texts).filter((code) => code !== 'main').map((code) => [code, this.customText(code)]).filter(([, text]) => text));
    return {
      textEnabled: form.textEnabled,
      text: this.customText('main') || null,
      ...(Object.keys(variants).length ? { variants } : {}),
      ...(form.rowText.trim() ? { rowText: form.rowText.trim() } : {}),
      imageEnabled: form.imageEnabled,
      imageMode,
      fabricTemplateCode: imageMode === 'fabric' ? (form.fabricTemplateCode || null) : null,
      mediaUrl: imageMode === 'fixed' ? (form.mediaUrl ?? null) : null,
      buttonsEnabled: form.buttonsEnabled,
      buttonsMode: form.buttonsMode,
      buttons: this.validButtons(),
    };
  }

  private buildResponseConfig(): CommandResponseConfig | null {
    const form = this.form();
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
      if (item.type === 'callback' && new TextEncoder().encode(value).length > 64) {
        toast('warning', `O callback do botão "${text}" passa de 64 bytes, o limite do Telegram (letras com acento contam mais).`);
        return null;
      }
    }

    if (form.imageEnabled && form.imageMode === 'fabric' && !form.fabricTemplateCode) {
      toast('warning', 'Escolha qual modelo do Fabric será usado na imagem.');
      return null;
    }

    return this.responseConfig();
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
      isEphemeral: form.isEphemeral,
      isPrivateOnly: form.isPrivateOnly,
      aliases: form.aliases,
      ...(command.isCustom ? { commandTrigger: form.commandTrigger.trim() } : {}),
      ...(this.capabilities()?.variants.length ? { responseConfig } : {}),
      expectedUpdatedAt: command.updatedAt,
    }));
    // Só regrava as permissões quando mudaram: editar o texto não pode reabrir um acesso alterado por outra pessoa.
    const groupIds = [...form.groupIds].sort().join();
    const permissionsChanged = form.accessLevel !== command.accessLevel || groupIds !== [...command.authorizedGroupIds].sort().join();
    const saved = updated && (permissionsChanged
      ? await request(this.api.commandsCommandIdPermissionsPut(command.id, { accessLevel: form.accessLevel, authorizedGroupIds: form.groupIds }), 'Comando salvo.')
      : updated);
    if (saved && !permissionsChanged) toast('success', 'Comando salvo.');
    this.saving.set(false);
    if (saved) this.saved.emit(saved);
  }

  async remove() {
    const command = this.command();
    if (!(await confirmAction(`Excluir ${command.commandTrigger}?`, 'O bot deixa de responder a ele.', 'Excluir'))) return;
    if (await request(this.api.commandsCommandIdDelete(command.id), 'Comando excluído.') !== undefined) this.deleted.emit(command);
  }
}
