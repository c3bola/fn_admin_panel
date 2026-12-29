import { Component, computed, inject, input, output } from '@angular/core';
import { LucideCopy as Copy, LucideDynamicIcon } from '@lucide/angular';
import { FortcardsService, FortcardsStoryDetail, FortcardsStoryPage } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { request, toast } from '../../shared/utils/feedback';
import { AudioInputComponent } from './audio-input';
import { bySeason, pageNumber, storyText } from './stories';

/** A história do álbum inteiro em texto, na ordem de leitura, com a narração de cada página. */
@Component({
  selector: 'app-story-text',
  imports: [AudioInputComponent, LucideDynamicIcon, ModalComponent],
  template: `
    <app-modal heading="História do álbum" [subtitle]="story().title" width="max-w-3xl" (closed)="closed.emit()">
      <div class="space-y-6">
        <p class="text-xs text-gray-500">São os textos da última versão salva de cada página; para mudá-los, use “Textos da página” no Fabric do álbum. A narração vale assim que é enviada e toca no site quando o Som do álbum está ligado: enquanto ela fala, a trilha abaixa.</p>
        @if (narrated() && !story().soundEnabled) { <p class="text-xs text-amber-400">Há narração enviada, mas o Som deste álbum está desligado nos ajustes: ela não toca no site.</p> }
        @for (group of groups(); track $index) {
          <section class="space-y-4">
            <h3 class="panel-title">{{ group.label }}</h3>
            @for (page of group.pages; track page.id) {
              <article class="rounded-xl border border-gray-800 p-4 space-y-3" [class.opacity-60]="page.isHidden">
                <p class="flex items-baseline justify-between gap-3"><b class="text-sm text-gray-100">{{ page.title }}</b><span class="text-[11px] text-gray-500 shrink-0">{{ number(page) }}{{ page.isHidden ? ' · oculta' : '' }}</span></p>
                @if (page.scene) { <p class="text-[11px] text-gray-500">{{ page.scene }}</p> }
                <p class="text-sm leading-relaxed whitespace-pre-line" [class]="page.story ? 'text-gray-300' : 'text-gray-600'">{{ page.story || 'Sem texto.' }}</p>
                <app-audio-input label="Narração" [url]="page.narrationUrl" (urlChange)="narrate(page, $event)"></app-audio-input>
              </article>
            }
          </section>
        }
      </div>
      <div footer class="flex justify-between gap-2"><button type="button" class="btn-ghost" (click)="copy()"><svg [lucideIcon]="Copy" class="h-4 w-4"></svg> Copiar o texto todo</button><button type="button" class="btn-primary" (click)="closed.emit()">Fechar</button></div>
    </app-modal>`,
})
export class StoryTextComponent {
  private readonly api = inject(FortcardsService);
  readonly story = input.required<FortcardsStoryDetail>();
  /** Uma narração mudou: quem abriu recarrega o álbum. */
  readonly changed = output<void>();
  readonly closed = output<void>();
  readonly groups = computed(() => bySeason(this.story().pages));
  readonly narrated = computed(() => this.story().pages.some((page) => page.narrationUrl));
  readonly number = pageNumber;
  readonly Copy = Copy;

  async narrate(page: FortcardsStoryPage, narrationUrl: string | null) {
    await request(this.api.updateFortcardsStoryPage(page.id, { narrationUrl }), narrationUrl ? 'Narração salva.' : 'Narração retirada.');
    this.changed.emit();
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(storyText(this.story().title, this.story().pages));
      toast('success', 'Texto copiado.');
    } catch { toast('error', 'O navegador não deixou copiar.'); }
  }
}
