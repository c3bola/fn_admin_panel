import { Component, inject, input, model, signal } from '@angular/core';
import { LucideImages as Images, LucideImagePlus as ImagePlus, LucideDynamicIcon, LucideTrash2 as Trash2 } from '@lucide/angular';
import { RenderTemplatesService } from '../../core/api/generated';
import { request, toast } from '../utils/feedback';
import { AssetUrlPipe } from '../utils/format';
import { MediaPickerComponent } from './media-picker';

const MAX_BYTES = 10 * 1024 * 1024;

/** Envia a imagem escolhida à API, ou usa uma da biblioteca, e guarda o endereço. */
@Component({
  selector: 'app-image-input',
  imports: [LucideDynamicIcon, AssetUrlPipe, MediaPickerComponent],
  template: `
    <div class="relative group border-2 border-dashed border-gray-700 hover:border-purple-500 bg-[#06040e] rounded-xl overflow-hidden transition-colors" [class]="height()">
      <label class="absolute inset-0 flex flex-col items-center justify-center gap-1 cursor-pointer">
        <input type="file" class="hidden" accept="image/png,image/jpeg,image/webp" [disabled]="uploading()" (change)="upload($event)">
        @if (url()) {
          <img [src]="url() | assetUrl" alt="Imagem escolhida" class="w-full h-full" [class]="fit()">
          <span class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-xs font-bold text-white">{{ uploading() ? 'Enviando...' : 'Trocar imagem' }}</span>
        } @else {
          <svg [lucideIcon]="ImagePlus" class="h-6 w-6 text-gray-500 group-hover:text-purple-400"></svg>
          <span class="text-xs text-gray-500 group-hover:text-purple-400">{{ uploading() ? 'Enviando...' : label() }}</span>
        }
      </label>
      @if (url() && clearable()) {
        <button type="button" (click)="url.set(null)" aria-label="Remover imagem" class="absolute top-2 right-2 p-1.5 bg-black/70 hover:bg-red-600 text-white rounded-lg"><svg [lucideIcon]="Trash2" class="h-3.5 w-3.5"></svg></button>
      }
      <button type="button" (click)="picking.set(true)" title="Escolher da biblioteca" aria-label="Escolher da biblioteca" class="absolute bottom-2 right-2 p-1.5 bg-black/70 hover:bg-purple-600 text-white rounded-lg"><svg [lucideIcon]="Images" class="h-3.5 w-3.5"></svg></button>
    </div>
    @if (picking()) { <app-media-picker (picked)="url.set($event.url); picking.set(false)" (closed)="picking.set(false)"></app-media-picker> }`,
})
export class ImageInputComponent {
  private readonly assets = inject(RenderTemplatesService);
  readonly url = model<string | null | undefined>(null);
  readonly label = input('Clique para enviar uma imagem');
  readonly height = input('h-32');
  readonly fit = input('object-cover');
  readonly clearable = input(true);
  readonly uploading = signal(false);
  readonly picking = signal(false);
  readonly Images = Images;
  readonly ImagePlus = ImagePlus;
  readonly Trash2 = Trash2;

  async upload(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = ''; // Permite escolher o mesmo arquivo de novo.
    if (!file) return;
    if (file.size > MAX_BYTES) return toast('warning', 'A imagem passa de 10 MB.');
    this.uploading.set(true);
    const asset = await request(this.assets.uploadRenderAsset(file));
    this.uploading.set(false);
    if (asset) this.url.set(asset.url);
  }
}
