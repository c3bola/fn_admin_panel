import { Component, computed, effect, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { environment } from '../../../environments/environment';
import { PreviewOrder } from './games';

/** A página do jogo no Elementário, num quadro: joga com os ajustes ainda não salvos ou passa uma partida gravada. */
@Component({
  selector: 'app-game-preview',
  host: { '(window:message)': 'ready($event)', class: 'block' },
  template: `<iframe #frame [src]="source()" title="Prévia do jogo no site" allow="autoplay" class="block border-0 bg-[#110e38]" [class]="isTall() ? 'w-72 max-w-full aspect-[9/16] mx-auto' : 'w-full aspect-video'"></iframe>`,
})
export class GamePreviewComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly code = input.required<string>();
  readonly order = input.required<PreviewOrder>();
  /** Na forma de um celular em pé. */
  readonly isTall = input(false);
  /** Quanto esperar depois de uma mudança. Nas proporções, mudar não recomeça nada, e a prévia acompanha de perto. */
  readonly wait = input(500);
  /** O efeito foi arrastado na prévia. */
  readonly placed = output<{ elemental: string; x: number; y: number }>();
  private readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  /** Um endereço novo a cada abertura: o navegador guarda a página do site, e a de antes de uma publicação não sabe passar as partidas de agora. */
  private readonly opened = Date.now();
  readonly source = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(`${environment.siteUrl}/previa/jogo/${encodeURIComponent(this.code())}?v=${this.opened}`));
  private isReady = false;

  constructor() {
    // Espera uma pausa nos ajustes: cada envio recomeça a prévia.
    effect((onCleanup) => {
      this.order();
      const timer = setTimeout(() => this.send(), this.wait());
      onCleanup(() => clearTimeout(timer));
    });
  }

  ready({ source, data }: MessageEvent) {
    if (source !== this.frame().nativeElement.contentWindow) return;
    if (data?.type === 'elementario:jogo:efeito' && Number.isFinite(data.x) && Number.isFinite(data.y)) return this.placed.emit({ elemental: String(data.elemental), x: data.x, y: data.y });
    if (data?.type !== 'elementario:jogo:pronto') return;
    this.isReady = true;
    this.send();
  }

  private send() { if (this.isReady) this.frame().nativeElement.contentWindow?.postMessage(this.order(), new URL(environment.siteUrl).origin); }
}
