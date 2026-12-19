import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommandPreview } from '../../../../core/api/generated';
import { AssetUrlPipe } from '../../../../shared/utils/format';

/** Mensagem como o Telegram mostraria, composta pela mesma função que responde aos comandos. */
@Component({
  selector: 'app-command-preview',
  imports: [RouterLink, AssetUrlPipe],
  template: `
    @let data = preview();
    <div class="space-y-3" aria-live="polite">
      <div class="bg-[#212121] rounded-xl overflow-hidden border border-[#303030] text-[13px]" [class.opacity-60]="loading()">
        @if (data?.image; as image) {
          @if (image.kind === 'fixed') { <img [src]="image.url | assetUrl" alt="Imagem da resposta" class="w-full max-h-56 object-cover"> }
          @else {
            <p class="bg-purple-600/10 text-center text-xs text-purple-200 px-3 py-8">
              Imagem desenhada pelo bot<br>
              @if (image.templateCode) { <a class="underline" [routerLink]="['/ferramentas/fabric']" [queryParams]="{ bot: botId(), modelo: image.templateCode }">modelo {{ image.templateCode }}</a> }
            </p>
          }
        }
        <p class="p-3 break-words [&_a]:text-[#8774e1] [&_blockquote]:border-l-2 [&_blockquote]:border-[#8774e1] [&_blockquote]:pl-2 [&_code]:font-mono" [innerHTML]="html() || (data ? 'Sem texto' : 'Carregando a prévia...')"></p>
      </div>
      @for (row of data?.buttons; track $index) {
        <div class="flex gap-1">
          @for (button of row; track $index) { <span class="flex-1 min-w-0 truncate text-center rounded-lg px-2 py-2 text-xs font-medium" [class]="color(button.style)" [title]="button.url ?? button.callback_data ?? ''">{{ button.text }}</span> }
        </div>
      }
      @if (data) {
        <p class="text-xs text-gray-500">{{ data.originLabel }} · {{ data.length }} de {{ data.limit }} caracteres</p>
        @for (error of data.errors; track error) { <p class="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">{{ error }}</p> }
      }
    </div>`,
})
export class CommandPreviewComponent {
  readonly botId = input.required<string>();
  readonly preview = input.required<CommandPreview | null>();
  readonly loading = input(false);
  readonly html = computed(() => this.preview()?.text.replace(/\n/g, '<br>') ?? '');

  color(style?: string) {
    return { primary: 'bg-blue-600/60', success: 'bg-emerald-600/60', danger: 'bg-red-600/60' }[style ?? ''] ?? 'bg-[#8774e1]/30';
  }
}
