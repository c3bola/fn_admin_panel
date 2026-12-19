import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BotCopyPreview, BotDetail, BotsService } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { request } from '../../../../shared/utils/feedback';

/** Cria outro bot com o mesmo código e conteúdo, em uma conta nova do Telegram. */
@Component({
  selector: 'app-bot-copy',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal [heading]="'Copiar ' + source().name" subtitle="O bot novo começa desligado" (closed)="closed.emit()">
      <form id="bot-copy" class="space-y-5" autocomplete="off" (ngSubmit)="create()">
        <div class="grid sm:grid-cols-2 gap-4">
          <div><label class="field-label" for="bc-name">Nome no painel</label><input id="bc-name" name="name" maxlength="100" class="field" [ngModel]="form().name" (ngModelChange)="change({ name: $event })"></div>
          <div>
            <label class="field-label" for="bc-id">Identificador</label>
            <input id="bc-id" name="id" maxlength="30" class="field font-mono" placeholder="fortme-girls" [ngModel]="form().id" (ngModelChange)="change({ id: $event.trim().toLowerCase() })">
            <p class="mt-1 text-xs text-gray-500">Letras minúsculas, números, "-" ou "_". Não muda depois.</p>
          </div>
        </div>
        <div>
          <label class="field-label" for="bc-token">Token do BotFather</label>
          <input id="bc-token" name="token" type="password" autocomplete="new-password" class="field font-mono" [ngModel]="form().token" (ngModelChange)="change({ token: $event.trim() })">
          <p class="mt-1 text-xs text-gray-500">Crie o bot no &#64;BotFather e cole o token dele. O painel confere no Telegram e nunca mostra o token de volta.</p>
        </div>
        @if (preview(); as content) {
          <fieldset class="space-y-2 text-sm text-gray-300">
            <legend class="field-label">O que copiar</legend>
            <p>{{ content.commands }} comandos em {{ content.modules }} módulos vão sempre, com nomes, apelidos e níveis de acesso.</p>
            <label class="flex gap-2"><input type="checkbox" name="responses" class="accent-purple-500" [ngModel]="form().responses" (ngModelChange)="change({ responses: $event })"> Respostas personalizadas ({{ content.responses }})</label>
            <label class="flex gap-2"><input type="checkbox" name="templates" class="accent-purple-500" [ngModel]="form().templates" (ngModelChange)="change({ templates: $event })"> Modelos de imagem publicados ({{ content.templates }})</label>
            <label class="flex gap-2"><input type="checkbox" name="settings" class="accent-purple-500" [ngModel]="form().settings" (ngModelChange)="change({ settings: $event })"> Configurações gerais e dos comandos</label>
            <p class="text-xs text-gray-500">Não são copiados: grupos, administradores, canais de log e atendimento, histórico e arquivos enviados ao Telegram. Coleção de elementais e assinaturas são da comunidade e valem nos dois bots.</p>
          </fieldset>
        }
      </form>
      <div footer class="flex justify-end gap-2">
        <button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button>
        <button type="submit" form="bot-copy" class="btn-primary" [disabled]="!canCreate()">{{ saving() ? 'Criando...' : 'Criar bot' }}</button>
      </div>
    </app-modal>`,
})
export class BotCopyComponent {
  private readonly api = inject(BotsService);
  readonly source = input.required<BotDetail>();
  readonly created = output<BotDetail>();
  readonly closed = output<void>();
  readonly preview = signal<BotCopyPreview | null>(null);
  readonly saving = signal(false);
  readonly form = signal({ id: '', name: '', token: '', responses: true, settings: true, templates: true });
  readonly canCreate = computed(() => {
    const { id, name, token } = this.form();
    return !this.saving() && Boolean(name.trim()) && /^[a-z][a-z0-9_-]{2,29}$/.test(id) && /^\d{5,15}:[A-Za-z0-9_-]{20,80}$/.test(token);
  });

  constructor() {
    effect(() => void request(this.api.previewBotCopy(this.source().id)).then((preview) => this.preview.set(preview ?? null)));
  }

  change(values: Partial<ReturnType<typeof this.form>>) { this.form.update((current) => ({ ...current, ...values })); }

  async create() {
    if (!this.canCreate()) return;
    this.saving.set(true);
    const bot = await request(this.api.copyBot({ sourceBotId: this.source().id, ...this.form() }), 'Bot criado. Configure os destinos e ative quando estiver pronto.');
    this.saving.set(false);
    if (bot) this.created.emit(bot);
  }
}
