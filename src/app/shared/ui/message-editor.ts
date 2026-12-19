import { Component, computed, ElementRef, input, model, viewChild } from '@angular/core';
import { Bold, Code, Italic, Link, LucideAngularModule, RectangleHorizontal, Strikethrough, Underline } from 'lucide-angular';
import { promptText, toast } from '../utils/feedback';
import { AssetUrlPipe } from '../utils/format';
import { escapeHtml, isHttpUrl, previewTemplate, TemplateVariable } from '../utils/telegram';

/** Editor das mensagens enviadas pelos bots, no HTML aceito pelo Telegram, com prévia ao lado. */
@Component({
  selector: 'app-message-editor',
  imports: [LucideAngularModule, AssetUrlPipe],
  template: `
    <div class="grid gap-4" [class]="preview() ? 'lg:grid-cols-[1fr_260px]' : ''">
      <div class="border border-gray-800 rounded-xl overflow-hidden bg-[#06040e] focus-within:border-purple-500 transition-colors">
        <div class="flex flex-wrap items-center gap-1 p-1.5 border-b border-gray-800">
          @for (tool of tools; track tool.tag) {
            <button type="button" class="btn-icon !p-1.5" [title]="tool.label" [attr.aria-label]="tool.label" (click)="wrap('<' + tool.tag + '>', '</' + tool.tag + '>')"><lucide-icon [img]="tool.icon" class="h-4 w-4"></lucide-icon></button>
          }
          <button type="button" class="btn-icon !p-1.5" title="Link" aria-label="Link" (click)="addLink()"><lucide-icon [img]="Link" class="h-4 w-4"></lucide-icon></button>
          @if (buttons()) { <button type="button" class="btn-icon !p-1.5 flex items-center gap-1 text-xs" title="Botão abaixo da mensagem" (click)="addButton()"><lucide-icon [img]="RectangleHorizontal" class="h-4 w-4"></lucide-icon> Botão</button> }
        </div>
        <textarea #area class="w-full bg-transparent p-4 text-sm text-white focus:outline-none resize-y min-h-[180px] block" [attr.aria-label]="label()" [placeholder]="placeholder()" [attr.maxlength]="maxLength()"
          [value]="text()" (input)="text.set(area.value)"></textarea>
        @if (variables().length) {
          <div class="flex flex-wrap gap-1.5 p-2 border-t border-gray-800">
            @for (variable of variables(); track variable.name) {
              <button type="button" class="px-2 py-0.5 rounded bg-purple-600/10 text-purple-300 hover:bg-purple-600/30 text-[11px] font-mono" [title]="variable.description" (click)="insert(tag(variable.name))">{{ tag(variable.name) }}</button>
            }
          </div>
        }
      </div>
      @if (preview()) { <div>
        <span class="field-label">Prévia</span>
        <div class="bg-[#212121] rounded-xl overflow-hidden border border-[#303030] text-[13px]">
          @if (image()) { <img [src]="image() | assetUrl" alt="" class="w-full max-h-48 object-cover"> }
          <p class="p-3 break-words [&_a]:text-[#8774e1] [&_code]:font-mono [&_code]:text-[#8774e1]" [innerHTML]="rendered().html || 'Sem texto'"></p>
        </div>
        @for (button of rendered().buttons; track $index) { <p class="mt-1 bg-[#8774e1]/30 text-center font-medium py-2 rounded-lg text-xs truncate px-2" [title]="button.url">{{ button.text }}</p> }
      </div> }
    </div>`,
})
export class MessageEditorComponent {
  readonly text = model.required<string>();
  readonly label = input('Mensagem');
  readonly placeholder = input('Escreva a mensagem');
  readonly variables = input<TemplateVariable[]>([]);
  readonly buttons = input(true);
  readonly image = input<string | null | undefined>(null);
  readonly maxLength = input(4096);
  /** Desligada quando a tela já mostra a mensagem completa. */
  readonly preview = input(true);
  readonly rendered = computed(() => previewTemplate(this.text(), this.variables()));
  readonly tag = (name: string) => `{{${name}}}`;
  readonly tools = [
    { tag: 'b', label: 'Negrito', icon: Bold }, { tag: 'i', label: 'Itálico', icon: Italic }, { tag: 'u', label: 'Sublinhado', icon: Underline },
    { tag: 's', label: 'Riscado', icon: Strikethrough }, { tag: 'code', label: 'Código', icon: Code },
  ];
  readonly Link = Link;
  readonly RectangleHorizontal = RectangleHorizontal;
  private readonly area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');

  insert(text: string) { this.wrap(text, '', false); }

  /** Envolve a seleção, ou insere no cursor quando não há nada selecionado. */
  wrap(before: string, after: string, keepSelection = true) {
    const area = this.area().nativeElement;
    const { selectionStart: start, selectionEnd: end, value } = area;
    const selected = keepSelection ? value.slice(start, end) : '';
    area.value = value.slice(0, start) + before + selected + after + value.slice(end);
    this.text.set(area.value);
    area.focus();
    area.setSelectionRange(start + before.length, start + before.length + selected.length);
  }

  async addLink() {
    const url = await this.askUrl('Endereço do link');
    if (url) this.wrap(`<a href="${escapeHtml(url)}">`, '</a>');
  }

  async addButton() {
    const text = await promptText('Texto do botão', { maxLength: 60, confirm: 'Continuar' });
    if (!text) return;
    const url = await this.askUrl('Endereço do botão');
    if (url) this.insert(`\n{{button:${text.replace(/[|{}]/g, '')}|${url}}}`);
  }

  private async askUrl(title: string): Promise<string | null> {
    const url = await promptText(title, { placeholder: 'https://', confirm: 'Inserir' });
    if (!url || isHttpUrl(url)) return url;
    toast('warning', 'Use um endereço completo, começando com https://');
    return null;
  }
}
