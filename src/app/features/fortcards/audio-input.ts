import { Component, inject, input, model, signal } from '@angular/core';
import { LucideDynamicIcon, LucideMusic as Music, LucideTrash2 as Trash2 } from '@lucide/angular';
import type { Observable } from 'rxjs';
import { FortcardsService } from '../../core/api/generated';
import { request, toast } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';

const MAX_BYTES = 10 * 1024 * 1024;

/** Envia um áudio à API e guarda o endereço. */
@Component({
  selector: 'app-audio-input',
  imports: [AssetUrlPipe, LucideDynamicIcon],
  template: `
    <span class="field-label">{{ label() }}</span>
    <div class="flex items-center gap-2">
      @if (url()) {
        <audio controls preload="none" class="h-9 flex-1 min-w-0" [src]="url() | assetUrl"></audio>
        <button type="button" class="btn-icon hover:!text-red-400" [attr.aria-label]="'Remover: ' + label()" (click)="url.set(null)"><svg [lucideIcon]="Trash2" class="h-4 w-4"></svg></button>
      } @else {
        <label class="btn-ghost w-full cursor-pointer"><input type="file" class="hidden" accept="audio/mpeg,audio/ogg,audio/mp4,.mp3,.ogg,.m4a" [disabled]="uploading()" (change)="upload($event)"><svg [lucideIcon]="Music" class="h-4 w-4"></svg> {{ uploading() ? 'Enviando...' : 'Enviar MP3, OGG ou M4A' }}</label>
      }
    </div>`,
})
export class AudioInputComponent {
  private readonly api = inject(FortcardsService);
  readonly label = input.required<string>();
  readonly url = model<string | null>(null);
  /** Quem recebe o arquivo. Sem isto, a narração dos álbuns. */
  readonly send = input((file: File): Observable<{ url: string }> => this.api.uploadFortcardsStoryAudio(file));
  readonly uploading = signal(false);
  readonly Music = Music;
  readonly Trash2 = Trash2;

  async upload(event: Event) {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) return toast('warning', 'O áudio passa de 10 MB.');
    this.uploading.set(true);
    const sent = await request(this.send()(file));
    this.uploading.set(false);
    if (sent) this.url.set(sent.url);
  }
}
