import { Component, inject, input, output, signal } from '@angular/core';
import { FortcardsService, FortcardsStoryDetail, FortcardsStoryPage } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { request } from '../../shared/utils/feedback';
import { AudioInputComponent } from './audio-input';
import { settingsOf } from './stories';

/** A narração de uma página: enviar, ouvir e retirar. Também liga o Som do álbum, sem o qual ela não toca. */
@Component({
  selector: 'app-story-narration',
  imports: [AudioInputComponent, ModalComponent],
  template: `
    <app-modal heading="Narração da página" [subtitle]="page().title" width="max-w-lg" (closed)="closed.emit()">
      <div class="space-y-4">
        <app-audio-input label="Áudio da narração" [url]="page().narrationUrl" (urlChange)="narrate($event)"></app-audio-input>
        <p class="text-xs text-gray-500">MP3, OGG ou M4A, até 10 MB. Vale assim que é enviado, sem publicar a página de novo. Toca quando a pessoa chega nesta página, e a trilha do álbum abaixa enquanto a narração fala.</p>
        @if (!story().soundEnabled) {
          <div class="rounded-xl border border-amber-500/40 p-3 flex flex-wrap items-center justify-between gap-3"><p class="text-xs text-amber-400">O Som deste álbum está desligado: a narração não toca no site.</p>
            <button type="button" class="btn-ghost" [disabled]="saving()" (click)="turnSoundOn()">Ligar o som do álbum</button></div>
        }
        @if (page().story) { <div><p class="field-label">Texto da página</p><p class="text-sm leading-relaxed whitespace-pre-line text-gray-300">{{ page().story }}</p></div> }
      </div>
      <div footer class="flex justify-end"><button type="button" class="btn-primary" (click)="closed.emit()">Fechar</button></div>
    </app-modal>`,
})
export class StoryNarrationComponent {
  private readonly api = inject(FortcardsService);
  readonly story = input.required<FortcardsStoryDetail>();
  readonly page = input.required<FortcardsStoryPage>();
  /** Algo mudou: quem abriu recarrega o álbum. */
  readonly changed = output<void>();
  readonly closed = output<void>();
  readonly saving = signal(false);

  async narrate(narrationUrl: string | null) {
    await request(this.api.updateFortcardsStoryPage(this.page().id, { narrationUrl }), narrationUrl ? 'Narração salva.' : 'Narração retirada.');
    this.changed.emit();
  }

  async turnSoundOn() {
    this.saving.set(true);
    await request(this.api.updateFortcardsStory(this.story().id, { ...settingsOf(this.story()), soundEnabled: true }), 'Som do álbum ligado.');
    this.saving.set(false);
    this.changed.emit();
  }
}
