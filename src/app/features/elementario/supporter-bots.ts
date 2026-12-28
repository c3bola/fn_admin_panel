import { Component, computed, inject, input, signal } from '@angular/core';
import { ContentsService, SupporterBot, SupporterCode } from '../../core/api/generated';
import { MessageEditorComponent } from '../../shared/ui/message-editor';
import { ModalComponent } from '../../shared/ui/modal';
import { ToggleComponent } from '../../shared/ui/toggle';
import { request } from '../../shared/utils/feedback';
import { escapeHtml } from '../../shared/utils/telegram';
import { codesOf, isRuleComplete, SupporterRuleComponent } from './supporter-rule';

/** Código de apoiador nas mensagens de cada bot. A lista vem da API: um bot novo aparece aqui sozinho, desligado. */
@Component({
  selector: 'app-supporter-bots',
  host: { class: 'block space-y-3' },
  imports: [MessageEditorComponent, ModalComponent, SupporterRuleComponent, ToggleComponent],
  template: `
    <div><h2 class="text-sm font-bold text-gray-200">Mensagens dos bots</h2>
      <p class="text-xs text-gray-500">Cada bot liga ou desliga o código, escolhe quais mostrar e tem a própria mensagem.</p></div>
    <ul class="panel divide-y divide-gray-800/40">
      @for (bot of bots(); track bot.botId) {
        <li class="p-4 flex items-center gap-4">
          <button type="button" class="flex-1 min-w-0 text-left" (click)="open(bot)">
            <span class="block font-bold text-sm truncate">{{ bot.botName }}</span>
            <span class="block text-xs text-gray-500 truncate">{{ summary(bot) }}</span>
          </button>
          <button type="button" class="btn-ghost !py-1.5 text-xs shrink-0" (click)="open(bot)">Configurar</button>
          <app-toggle [label]="'Código de apoiador em ' + bot.botName" [checked]="bot.isActive" (checkedChange)="switch(bot, $event)"></app-toggle>
        </li>
      } @empty { <li class="p-8 text-center text-sm text-gray-500">Carregando...</li> }
    </ul>

    @if (form(); as item) {
      <app-modal [heading]="'Código de apoiador · ' + item.botName" subtitle="A mensagem aparece onde o texto do bot tem a variável support e nos comandos marcados." width="max-w-4xl" (closed)="form.set(null)">
        <div class="space-y-6">
          <div class="flex items-center justify-between text-sm text-gray-300">Ligado neste bot <app-toggle label="Ligado neste bot" [checked]="item.isActive" (checkedChange)="patch({ isActive: $event })"></app-toggle></div>
          <section><h4 class="field-label">Quais códigos mostrar</h4>
            <app-supporter-rule [label]="item.botName" [codes]="codes()" [rule]="item" (changed)="patch($event)"></app-supporter-rule></section>
          <section><h4 class="field-label">Mensagem</h4>
            <app-message-editor label="Mensagem do código" [buttons]="false" [variables]="variables()" [maxLength]="1000" [text]="item.message ?? item.defaultMessage" (textChange)="patch({ message: $event })"></app-message-editor>
            <p class="text-[11px] text-gray-500 mt-2">Até 300 caracteres. Vazia, usa a mensagem padrão.</p></section>
          <section><h4 class="field-label">Entra sozinha no fim destes comandos</h4>
            <div class="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto custom-scrollbar">
              @for (command of item.availableCommands; track command.trigger) {
                <label class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer" [title]="command.description"
                  [class]="item.commands.includes(command.trigger) ? 'border-purple-500 bg-purple-600/20 text-white' : 'border-gray-800 text-gray-400'">
                  <input type="checkbox" class="accent-purple-500" [checked]="item.commands.includes(command.trigger)" (change)="toggleCommand(command.trigger)"> {{ command.trigger }}</label>
              } @empty { <p class="text-xs text-gray-500">Este bot não tem comandos com texto editável.</p> }
            </div>
            <p class="text-[11px] text-gray-500 mt-2">Para escolher o ponto exato, escreva <code>{{ '{{support}}' }}</code> no texto do comando, em Recursos do bot.</p></section>
        </div>
        <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="form.set(null)">Cancelar</button>
          <button type="button" class="btn-primary" [disabled]="saving() || !complete(item)" (click)="save(item)">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class SupporterBotsComponent {
  private readonly api = inject(ContentsService);
  readonly codes = input.required<SupporterCode[]>();
  readonly bots = signal<SupporterBot[]>([]);
  readonly form = signal<SupporterBot | null>(null);
  readonly saving = signal(false);
  readonly complete = isRuleComplete;

  /** Exemplo com os códigos da regra que está sendo editada. */
  readonly variables = computed(() => {
    const item = this.form();
    const chosen = item ? codesOf(item, this.codes()) : [];
    const shown = item?.mode === 'random' || item?.mode === 'fixed' ? chosen.slice(0, 1) : chosen;
    return [
      { name: 'code', description: 'O código, ou os códigos separados por vírgula', sample: shown.map(({ code }) => `<code>${escapeHtml(code)}</code>`).join(', ') },
      { name: 'owner', description: 'De quem é o código', sample: shown.map(({ ownerName }) => escapeHtml(ownerName)).join(', ') },
    ];
  });

  constructor() { void request(this.api.listSupporterBots()).then((bots) => this.bots.set(bots ?? [])); }

  summary(bot: SupporterBot): string {
    if (!bot.isActive) return 'Desligado';
    const chosen = codesOf(bot, this.codes()).map(({ code }) => code).join(', ') || 'nenhum código ativo';
    return `${bot.mode === 'random' ? 'Sorteia entre' : 'Mostra'}: ${chosen}${bot.commands.length ? ` · ${bot.commands.join(' ')}` : ''}`;
  }

  open(bot: SupporterBot) { this.form.set({ ...bot, codeIds: [...bot.codeIds], commands: [...bot.commands] }); }

  patch(change: Partial<SupporterBot>) { this.form.update((item) => item && { ...item, ...change }); }

  toggleCommand(trigger: string) {
    const commands = this.form()!.commands;
    this.patch({ commands: commands.includes(trigger) ? commands.filter((item) => item !== trigger) : [...commands, trigger] });
  }

  switch(bot: SupporterBot, isActive: boolean) { void this.save({ ...bot, isActive }); }

  async save({ botId, botName, isActive, mode, codeIds, message, commands }: SupporterBot) {
    this.saving.set(true);
    const saved = await request(this.api.updateSupporterBot(botId, { isActive, mode, codeIds, message, commands }), `${botName}: código de apoiador ${isActive ? 'ligado' : 'desligado'}.`);
    this.saving.set(false);
    // Numa falha a lista é refeita, para o botão voltar ao que está salvo.
    this.bots.update((bots) => bots.map((item) => item.botId === botId ? saved ?? { ...item } : item));
    if (saved) this.form.set(null);
  }
}
