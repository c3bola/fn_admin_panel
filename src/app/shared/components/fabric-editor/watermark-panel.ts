import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MediaPickerComponent } from '../../ui/media-picker';
import { referenceUrl } from './card-canvas';
import { NEW_WATERMARK, Watermark, WATERMARK_POSITIONS } from './watermark';

/** Ajustes da marca d'água do modelo. O editor a mostra na tela enquanto eles mudam. */
@Component({
  selector: 'app-watermark-panel',
  imports: [FormsModule, MediaPickerComponent],
  template: `
    @let mark = value() ?? initial;
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-2"><h3 class="panel-title">Marca d'água</h3><button type="button" class="btn-ghost !py-1" (click)="closed.emit()">Fechar</button></div>
      <label class="flex items-center gap-2 text-sm text-gray-300"><input type="checkbox" class="accent-purple-500" [ngModel]="mark.isEnabled" (ngModelChange)="set({ isEnabled: $event })"> Colocar nas imagens deste modelo</label>
      @if (mark.isEnabled) {
        <div><label class="field-label" for="wm-kind">Tipo</label><select id="wm-kind" class="field" [ngModel]="mark.kind" (ngModelChange)="set({ kind: $event })"><option value="text">Texto</option><option value="image">Imagem</option></select></div>
        @if (mark.kind === 'text') {
          <div><label class="field-label" for="wm-text">Texto</label><input id="wm-text" class="field" maxlength="80" [ngModel]="mark.text" (ngModelChange)="set({ text: $event })">@if (!mark.text.trim()) { <p class="mt-1 text-xs text-orange-400">Escreva o texto da marca.</p> }</div>
          <div><label class="field-label" for="wm-color">Cor</label><input id="wm-color" type="color" class="h-9 w-12 bg-transparent cursor-pointer" [ngModel]="mark.color" (ngModelChange)="set({ color: $event })"></div>
        } @else {
          <div class="space-y-2">
            @if (mark.src) { <img [src]="url(mark.src)" alt="Imagem da marca d'água" class="h-20 w-full object-contain rounded-lg bg-[#06040e] p-2"> }
            <button type="button" class="btn-ghost w-full" (click)="picking.set(true)">{{ mark.src ? 'Trocar a imagem' : 'Escolher a imagem' }}</button>
            @if (!mark.src) { <p class="text-xs text-orange-400">Escolha uma imagem. As de fundo transparente ficam melhores.</p> }
          </div>
        }
        <div><label class="field-label" for="wm-position">Posição</label><select id="wm-position" class="field" [ngModel]="mark.position" (ngModelChange)="set({ position: $event })">@for (item of positions; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
        <div><label class="field-label" for="wm-size">Largura: {{ mark.size }}% da imagem</label><input id="wm-size" type="range" min="3" max="100" class="w-full accent-purple-500" [ngModel]="mark.size" (ngModelChange)="set({ size: +$event })"></div>
        <div><label class="field-label" for="wm-opacity">Opacidade: {{ percent(mark.opacity) }}%</label><input id="wm-opacity" type="range" min="0.05" max="1" step="0.05" class="w-full accent-purple-500" [ngModel]="mark.opacity" (ngModelChange)="set({ opacity: +$event })"></div>
        <div><label class="field-label" for="wm-angle">Giro: {{ mark.angle }}°</label><input id="wm-angle" type="range" min="-90" max="90" step="5" class="w-full accent-purple-500" [ngModel]="mark.angle" (ngModelChange)="set({ angle: +$event })"></div>
        <label class="flex items-center gap-2 text-sm text-gray-300"><input type="checkbox" class="accent-purple-500" [ngModel]="mark.hasShadow" (ngModelChange)="set({ hasShadow: $event })"> Sombra, para aparecer em fundo claro</label>
      }
      <p class="text-[11px] text-gray-500">Fica por cima de tudo e só entra nas imagens depois de publicar.</p>
      @if (canSpread() && value()) { <button type="button" class="btn-ghost w-full" (click)="spread.emit()">Aplicar em outros modelos</button> }
    </div>
    @if (picking()) { <app-media-picker (picked)="pick($event.reference)" (closed)="picking.set(false)"></app-media-picker> }`,
})
export class WatermarkPanelComponent {
  readonly value = input.required<Watermark | null>();
  readonly canSpread = input(false);
  readonly changed = output<Watermark>();
  readonly spread = output<void>();
  readonly closed = output<void>();
  readonly picking = signal(false);
  readonly positions = WATERMARK_POSITIONS;
  readonly initial: Watermark = { ...NEW_WATERMARK, isEnabled: false };
  readonly url = referenceUrl;
  readonly percent = (value: number) => Math.round(value * 100);

  set(change: Partial<Watermark>) { this.changed.emit({ ...(this.value() ?? this.initial), ...change }); }
  pick(reference: string) {
    this.picking.set(false);
    this.set({ src: reference });
  }
}
