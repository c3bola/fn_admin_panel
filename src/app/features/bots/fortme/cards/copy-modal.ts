import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RenderTemplate, RenderTemplateDetail, RenderTemplatesService } from '../../../../core/api/generated';
import { ModalComponent } from '../../../../shared/ui/modal';
import { request } from '../../../../shared/utils/feedback';

export interface TemplateGroup { id: string; name: string; items: RenderTemplate[] }

/** Cria um modelo a partir de outro, no mesmo bot ou em outro. */
@Component({
  selector: 'app-copy-modal',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal [heading]="source() === 'latest' ? 'Copiar modelo' : 'Novo modelo'" [subtitle]="source() === 'latest' ? 'Copia a última versão salva de ' + template().name : 'Começa no formato padrão de ' + template().name" width="max-w-md" (closed)="closed.emit()">
      <form id="copy-template" class="space-y-4" (ngSubmit)="create()">
        <div><label class="field-label" for="cp-name">Nome</label><input id="cp-name" name="name" class="field" maxlength="100" [ngModel]="name()" (ngModelChange)="name.set($event)"></div>
        <div><label class="field-label" for="cp-bot">Bot</label><select id="cp-bot" name="bot" class="field" [ngModel]="botId()" (ngModelChange)="botId.set($event); baseCode.set('')">@for (group of groups(); track group.id) { <option [value]="group.id">{{ group.name }}{{ group.id === template().botId ? ' (este)' : '' }}</option> }</select></div>
        @if (needsBase()) {
          <div>
            <label class="field-label" for="cp-base">Recebe os dados de</label>
            <select id="cp-base" name="base" class="field" [ngModel]="baseCode()" (ngModelChange)="baseCode.set($event)"><option value="">Escolha um modelo do bot</option>@for (item of bases(); track item.id) { <option [value]="item.code">{{ item.name }}</option> }</select>
            <p class="mt-2 text-xs text-gray-500">Este bot não tem um modelo do mesmo tipo. Os campos são ligados pelo nome: textos sem par ficam fixos, com "(sem campo)" na camada, e imagens sem par saem. Confira no editor antes de publicar.</p>
          </div>
        }
      </form>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="submit" form="copy-template" class="btn-primary" [disabled]="busy() || !name().trim() || (needsBase() && !baseCode())">Criar</button></div>
    </app-modal>`,
})
export class CopyModalComponent implements OnInit {
  private readonly api = inject(RenderTemplatesService);
  readonly template = input.required<RenderTemplateDetail>();
  readonly source = input.required<'latest' | 'default'>();
  readonly groups = input.required<TemplateGroup[]>();
  readonly created = output<RenderTemplateDetail>();
  readonly closed = output<void>();
  readonly name = signal('');
  readonly botId = signal('');
  readonly baseCode = signal('');
  readonly busy = signal(false);
  /** Modelos do bot que têm os próprios dados: as cópias recebem os de um deles. */
  readonly bases = computed(() => this.groups().find((group) => group.id === this.botId())?.items.filter((item) => item.code === item.baseCode) ?? []);
  readonly needsBase = computed(() => this.botId() !== this.template().botId && !this.bases().some((item) => item.code === this.template().baseCode));

  ngOnInit() {
    this.botId.set(this.template().botId);
    if (this.source() === 'latest') this.name.set(`${this.template().name} (cópia)`.slice(0, 100));
  }

  async create() {
    this.busy.set(true);
    const created = await request(this.api.copyRenderTemplate(this.template().id, {
      name: this.name().trim(), source: this.source(), ...(this.botId() === this.template().botId ? {} : { targetBotId: this.botId(), ...(this.needsBase() ? { targetBaseCode: this.baseCode() } : {}) }),
    }), 'Modelo criado. Publique e escolha-o na resposta do comando.');
    this.busy.set(false);
    if (created) this.created.emit(created);
  }
}
