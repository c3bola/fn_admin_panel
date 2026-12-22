import { Component, computed, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { LucideDynamicIcon, LucideFileText as FileText, LucideImage as ImageIcon, LucideVideo as Video } from '@lucide/angular';
import type { AwardMediaType } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { MediaPickerComponent } from '../../../shared/ui/media-picker';
import { extractYoutubeId, youtubeEmbedUrl } from './awards.helpers';

/** Seletor de mídia reutilizado por categorias e indicados: apenas texto, imagem ou vídeo do YouTube. */
@Component({
  selector: 'app-award-media-editor',
  imports: [FormsModule, LucideDynamicIcon, ImageInputComponent, MediaPickerComponent],
  template: `
    <div class="space-y-3 rounded-xl border border-gray-800/80 bg-[#080512] p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="field-label !mb-0">Mídia opcional</span>
        <div class="flex gap-1" role="radiogroup" aria-label="Tipo de mídia">
          <button type="button" (click)="setType('none')"
            [class]="mediaType() === 'none' ? 'btn-primary !py-1.5 !px-3' : 'btn-ghost !py-1.5 !px-3'">
            <svg [lucideIcon]="FileText" class="h-3.5 w-3.5"></svg> Apenas texto
          </button>
          <button type="button" (click)="setType('image')"
            [class]="mediaType() === 'image' ? 'btn-primary !py-1.5 !px-3' : 'btn-ghost !py-1.5 !px-3'">
            <svg [lucideIcon]="ImageIcon" class="h-3.5 w-3.5"></svg> Imagem
          </button>
          <button type="button" (click)="setType('youtube')"
            [class]="mediaType() === 'youtube' ? 'btn-primary !py-1.5 !px-3' : 'btn-ghost !py-1.5 !px-3'">
            <svg [lucideIcon]="Video" class="h-3.5 w-3.5"></svg> YouTube
          </button>
        </div>
      </div>

      @if (mediaType() === 'image') {
        <div class="space-y-3">
          <app-image-input [url]="mediaUrl()" (urlChange)="mediaUrl.set($event ?? null)" height="h-40" fit="object-contain" label="Enviar imagem ou escolher na biblioteca"></app-image-input>
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" class="btn-ghost !py-1.5 !px-3" (click)="picking.set(true)">
              <svg [lucideIcon]="ImageIcon" class="h-3.5 w-3.5"></svg> Escolher na base de conhecimento
            </button>
            <p class="text-xs text-gray-500 flex-1 min-w-56">Cosméticos, temporadas (telas de carregamento), modos, notícias e estandartes. A imagem escolhida é copiada para os nossos arquivos.</p>
          </div>
          @if (picking()) {
            <app-media-picker [awardsCard]="true" (picked)="mediaUrl.set($event.url); picking.set(false)" (closed)="picking.set(false)"></app-media-picker>
          }
          <div>
            <label class="field-label">Legenda / texto alternativo (opcional)</label>
            <input type="text" maxlength="255" class="field" placeholder="Descrição breve exibida abaixo da imagem" [ngModel]="mediaCaption() ?? ''" (ngModelChange)="mediaCaption.set($event || null)">
          </div>
        </div>
      }

      @if (mediaType() === 'youtube') {
        <div class="space-y-3">
          <div>
            <label class="field-label">Link do YouTube</label>
            <input type="url" class="field" placeholder="https://www.youtube.com/watch?v=... ou https://youtu.be/..." [ngModel]="mediaUrl() ?? ''" (ngModelChange)="mediaUrl.set($event || null)">
            @if (mediaUrl() && !youtubeId()) {
              <p class="text-xs text-red-400 mt-1">Não reconhecemos esse link do YouTube. Use youtube.com/watch?v=..., youtu.be/... ou shorts/...</p>
            }
          </div>
          @if (safeEmbedUrl(); as embed) {
            <div class="aspect-video w-full overflow-hidden rounded-xl border border-gray-800 bg-black">
              <iframe [src]="embed" title="Prévia do vídeo do YouTube" class="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen loading="lazy"></iframe>
            </div>
          }
          <div>
            <label class="field-label">Legenda do vídeo (opcional)</label>
            <input type="text" maxlength="255" class="field" placeholder="Ex.: Clipe oficial do evento ao vivo" [ngModel]="mediaCaption() ?? ''" (ngModelChange)="mediaCaption.set($event || null)">
          </div>
        </div>
      }
    </div>`,
})
export class AwardMediaEditorComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly mediaType = model<AwardMediaType>('none');
  readonly mediaUrl = model<string | null>(null);
  readonly mediaCaption = model<string | null>(null);
  readonly picking = signal(false);

  readonly FileText = FileText;
  readonly ImageIcon = ImageIcon;
  readonly Video = Video;

  readonly youtubeId = computed(() => this.mediaType() === 'youtube' ? extractYoutubeId(this.mediaUrl()) : null);
  readonly safeEmbedUrl = computed<SafeResourceUrl | null>(() => {
    if (this.mediaType() !== 'youtube') return null;
    const url = youtubeEmbedUrl(this.mediaUrl());
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  setType(next: AwardMediaType): void {
    if (this.mediaType() === next) return;
    this.mediaType.set(next);
    if (next === 'none') {
      this.mediaUrl.set(null);
      this.mediaCaption.set(null);
    } else {
      this.mediaUrl.set(null);
    }
  }
}
