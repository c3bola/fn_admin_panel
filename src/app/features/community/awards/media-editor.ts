import { Component, computed, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  LucideDynamicIcon, LucideFileText as FileText, LucideImage as ImageIcon, LucidePalette as Palette, LucideRefreshCw as Refresh, LucideVideo as Video,
} from '@lucide/angular';
import { AwardMediaFabric, AwardMediaType, AwardsService } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { MediaPickerComponent, PickedMedia } from '../../../shared/ui/media-picker';
import { request } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { extractYoutubeId, youtubeEmbedUrl } from './awards.helpers';

/**
 * Mídia de categorias e indicados: apenas texto, imagem ou vídeo do YouTube.
 * Nos indicados, a imagem é montada por padrão no modelo "Card do FNBR Awards" do Fabric; enviar um arquivo fica como alternativa.
 */
@Component({
  selector: 'app-award-media-editor',
  imports: [FormsModule, LucideDynamicIcon, ImageInputComponent, MediaPickerComponent, AssetUrlPipe],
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
          @if (mediaUrl() && mediaFabric(); as fabric) {
            <div class="flex flex-col sm:flex-row gap-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <img [src]="mediaUrl() | assetUrl" alt="Card montado pelo Fabric" class="h-48 w-36 shrink-0 self-center rounded-lg bg-black object-contain">
              <div class="flex-1 space-y-2">
                <p class="flex items-center gap-2 text-sm font-bold text-amber-200"><svg [lucideIcon]="Palette" class="h-4 w-4"></svg> Montada pelo Fabric</p>
                <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                  <dt class="text-gray-500">Modelo</dt><dd class="text-gray-200">{{ fabric.templateName }} · {{ versionLabel() }}</dd>
                  <dt class="text-gray-500">Arte</dt><dd class="text-gray-200">{{ fabric.cosmeticName ?? 'Não registrada' }}</dd>
                </dl>
                @if (outdated()) {
                  <p class="text-xs text-amber-300" role="status">O modelo foi publicado de novo (versão {{ fabric.publishedVersion }}). Redesenhe para o card usar a versão nova.</p>
                }
                <div class="flex flex-wrap gap-2 pt-1">
                  <button type="button" class="btn-primary !py-1.5 !px-3" [disabled]="drawing()" (click)="openCard()">
                    <svg [lucideIcon]="Palette" class="h-3.5 w-3.5"></svg> Trocar skin
                  </button>
                  @if (fabric.cosmeticId) {
                    <button type="button" class="btn-ghost !py-1.5 !px-3" [disabled]="drawing()" (click)="redraw(fabric.cosmeticId)">
                      <svg [lucideIcon]="Refresh" class="h-3.5 w-3.5"></svg> {{ drawing() ? 'Desenhando...' : 'Redesenhar com o modelo publicado' }}
                    </button>
                  }
                  <button type="button" class="btn-ghost !py-1.5 !px-3" [disabled]="drawing()" (click)="clearImage()">Usar outra imagem</button>
                </div>
              </div>
            </div>
          } @else {
            @if (fabricDefault()) {
              <div class="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-4">
                <button type="button" class="btn-primary" (click)="openCard()">
                  <svg [lucideIcon]="Palette" class="h-4 w-4"></svg> {{ mediaUrl() ? 'Trocar pelo card do Fabric' : 'Montar card no Fabric' }}
                </button>
                <p class="flex-1 min-w-56 text-xs text-gray-400">Escolha a skin na base de conhecimento: ela entra no modelo <b class="text-gray-300">Card do FNBR Awards</b> publicado no Fabric. É o formato padrão dos indicados.</p>
              </div>
            }
            <div class="space-y-2">
              @if (fabricDefault()) { <p class="text-xs font-semibold uppercase tracking-wide text-gray-500">{{ mediaUrl() ? 'Imagem atual (não montada pelo Fabric)' : 'Ou use uma imagem pronta' }}</p> }
              <app-image-input [url]="mediaUrl()" (urlChange)="setUploaded($event ?? null)" height="h-40" fit="object-contain" label="Enviar arquivo ou escolher na biblioteca"></app-image-input>
              <div class="flex flex-wrap items-center gap-3">
                <button type="button" class="btn-ghost !py-1.5 !px-3" (click)="picking.set('plain')">
                  <svg [lucideIcon]="ImageIcon" class="h-3.5 w-3.5"></svg> Escolher na base de conhecimento
                </button>
                <p class="text-xs text-gray-500 flex-1 min-w-56">Skin pura, temporadas (telas de carregamento), modos, notícias e estandartes. A imagem é copiada para os nossos arquivos.</p>
              </div>
            </div>
          }
          @if (picking(); as mode) {
            <app-media-picker [awardsCard]="mode === 'card'" [initialSearch]="mode === 'card' ? searchHint() : ''"
              (picked)="picked($event)" (closed)="picking.set(null)"></app-media-picker>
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
  private readonly awards = inject(AwardsService);
  readonly mediaType = model<AwardMediaType>('none');
  readonly mediaUrl = model<string | null>(null);
  readonly mediaCaption = model<string | null>(null);
  /** Preenchido quando a imagem atual foi montada por um modelo do Fabric. */
  readonly mediaFabric = model<AwardMediaFabric | null>(null);
  /** Nos indicados o card do Fabric é o caminho principal; nas categorias, não. */
  readonly fabricDefault = input(false);
  /** Busca inicial do seletor de skins, como o nome do indicado. */
  readonly searchHint = input('');
  readonly picking = signal<'card' | 'plain' | null>(null);
  readonly drawing = signal(false);

  readonly FileText = FileText;
  readonly ImageIcon = ImageIcon;
  readonly Video = Video;
  readonly Palette = Palette;
  readonly Refresh = Refresh;

  readonly youtubeId = computed(() => this.mediaType() === 'youtube' ? extractYoutubeId(this.mediaUrl()) : null);
  readonly safeEmbedUrl = computed<SafeResourceUrl | null>(() => {
    if (this.mediaType() !== 'youtube') return null;
    const url = youtubeEmbedUrl(this.mediaUrl());
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  readonly outdated = computed(() => {
    const fabric = this.mediaFabric();
    return Boolean(fabric?.version && fabric.publishedVersion && fabric.version !== fabric.publishedVersion);
  });
  readonly versionLabel = computed(() => {
    const fabric = this.mediaFabric();
    if (!fabric?.version) return 'versão publicada';
    return `versão ${fabric.version}${this.outdated() ? '' : ' (publicada)'}`;
  });

  setType(next: AwardMediaType): void {
    if (this.mediaType() === next) return;
    this.mediaType.set(next);
    this.mediaUrl.set(null);
    this.mediaFabric.set(null);
    if (next === 'none') this.mediaCaption.set(null);
  }

  openCard(): void {
    this.picking.set('card');
  }

  picked(media: PickedMedia): void {
    this.picking.set(null);
    this.apply(media);
  }

  /** Arquivo enviado ou escolhido na caixa de imagem: não tem o modelo registrado aqui. */
  setUploaded(url: string | null): void {
    this.mediaUrl.set(url);
    this.mediaFabric.set(null);
  }

  clearImage(): void {
    this.mediaUrl.set(null);
    this.mediaFabric.set(null);
  }

  async redraw(cosmeticId: number): Promise<void> {
    this.drawing.set(true);
    const asset = await request(this.awards.createAwardCosmeticCard({ cosmeticId }), 'Card redesenhado com o modelo publicado.');
    this.drawing.set(false);
    if (asset) this.apply(asset);
  }

  private apply(media: PickedMedia): void {
    this.mediaUrl.set(media.url);
    // Acabou de ser desenhado: é a versão publicada agora.
    this.mediaFabric.set(media.origin === 'fabric' ? {
      templateName: media.templateName ?? 'Modelo do Fabric', version: null, publishedVersion: null,
      cosmeticId: media.cosmeticId ?? null, cosmeticName: media.cosmeticName ?? null,
    } : null);
  }
}
