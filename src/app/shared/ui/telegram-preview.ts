import { Component, computed, input } from '@angular/core';
import { AssetUrlPipe } from '../utils/format';
import { previewTemplate, TemplateVariable } from '../utils/telegram';

/** Mensagem como o Telegram a mostra: imagem, texto com as variáveis preenchidas e botões. */
@Component({
  selector: 'app-telegram-preview',
  imports: [AssetUrlPipe],
  template: `
    <div class="bg-[#212121] rounded-xl overflow-hidden border border-[#303030] text-[13px]">
      @if (image()) { <img [src]="image() | assetUrl" alt="Imagem da mensagem" [class]="fullImage() ? 'w-full' : 'w-full max-h-48 object-cover'"> }
      <ng-content></ng-content>
      <p class="p-3 break-words [&_a]:text-[#8774e1] [&_code]:font-mono [&_code]:text-[#8774e1]" [innerHTML]="rendered().html || 'Sem texto'"></p>
    </div>
    @for (button of rendered().buttons; track $index) { <p class="mt-1 bg-[#8774e1]/30 text-center font-medium py-2 rounded-lg text-xs truncate px-2" [title]="button.url">{{ button.text }}</p> }`,
})
export class TelegramPreviewComponent {
  readonly text = input.required<string>();
  readonly variables = input<TemplateVariable[]>([]);
  readonly image = input<string | null | undefined>(null);
  /** Mostra a imagem inteira, em vez de só uma faixa dela. */
  readonly fullImage = input(false);
  readonly rendered = computed(() => previewTemplate(this.text(), this.variables()));
}
