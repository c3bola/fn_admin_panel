import { Component, computed, inject, signal } from '@angular/core';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { sizeRange } from '../games';

/** Onde a animação de cada elemental aparece quando ele é pego: os dois eixos e o tamanho, com a prévia ao lado. */
@Component({
  selector: 'app-game-placing',
  imports: [GamePreviewComponent, GameSliderComponent, ImageInputComponent],
  host: { class: 'block space-y-6' },
  template: `
    <div class="flex flex-wrap gap-2" role="group" aria-label="Elemental">@for (item of draft.config()!.rules.elementals; track item.key) { <button type="button" [class]="item.key === elemental() ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="item.key === elemental()" (click)="elemental.set(item.key)">{{ item.name }}</button> }</div>
    <div class="grid xl:grid-cols-[22rem_1fr] gap-6 items-start">
      <section class="panel p-5 space-y-5">
        <div><h2 class="panel-title">Efeito</h2><p class="text-xs text-gray-500 mt-1">{{ slot().hint }}</p></div>
        <app-image-input fit="object-contain p-2" [clearable]="hasImage()" [url]="draft.url(key())" (urlChange)="draft.setAsset(slot(), $event)" />
        @if (hasImage()) {
          @let place = draft.offset(key());
          <app-game-slider label="Esquerda e direita" unit="%" hint="Negativo vai para a esquerda." [min]="-100" [max]="100" [step]="0.5" [value]="place.x" (valueChange)="draft.setOffset(key(), { x: $event })" />
          <app-game-slider label="Cima e baixo" unit="%" hint="Negativo sobe." [min]="-100" [max]="100" [step]="0.5" [value]="place.y" (valueChange)="draft.setOffset(key(), { y: $event })" />
          <app-game-slider [label]="range.label" unit="%" [min]="range.min" [max]="range.max" [step]="5" [value]="draft.size(key())" (valueChange)="draft.setSize(key(), $event)" />
          <button type="button" class="btn-ghost" [disabled]="!place.x && !place.y" (click)="draft.setOffset(key(), { x: 0, y: 0 })">Centralizar no elemental</button>
          <p class="text-[11px] text-gray-500">A posição é em relação ao tamanho do efeito, e por isso vale igual no celular e no computador.</p>
        } @else { <p class="text-xs text-amber-300">Sem imagem própria, o jogo desenha o efeito na tela inteira, e não há o que posicionar. Envie uma tira para ajustar.</p> }
      </section>
      @if (order(); as sent) {
        <section class="panel overflow-hidden xl:sticky xl:top-6">
          <div class="px-5 py-3 flex flex-wrap items-center justify-between gap-3"><div><h2 class="panel-title">Prévia</h2><p class="text-xs text-gray-500 mt-1">Arraste o efeito, ou use as barras. As linhas brancas cruzam no elemental, e a cruz amarela é o centro do efeito.</p></div>
            <button type="button" class="btn-ghost whitespace-nowrap" [attr.aria-pressed]="isTall()" (click)="isTall.set(!isTall())">{{ isTall() ? 'Ver no computador' : 'Ver no celular' }}</button></div>
          <div class="px-5 pb-3 flex flex-wrap items-center gap-1 text-xs" role="group" aria-label="Quadro do efeito"><button type="button" [class]="frame() === null ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="frame() === null" (click)="frame.set(null)">Animado</button>
            @for (index of frames; track index) { <button type="button" [class]="frame() === index ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="frame() === index" [attr.aria-label]="'Parar no quadro ' + (index + 1)" (click)="frame.set(index)">{{ index + 1 }}</button> }</div>
          <app-game-preview [code]="draft.saved()!.code" [order]="sent" [isTall]="isTall()" (placed)="draft.setOffset('effects/' + $event.elemental, { x: $event.x, y: $event.y })" />
        </section>
      }
    </div>`,
})
export class GamePlacingComponent {
  readonly draft = inject(GameDraft);
  readonly elemental = signal(this.draft.config()!.rules.elementals.find(({ key }) => this.draft.config()!.assets[`effects/${key}`])?.key ?? this.draft.config()!.rules.elementals[0].key);
  readonly key = computed(() => `effects/${this.elemental()}`);
  readonly slot = computed(() => this.draft.saved()!.slots.find(({ key }) => key === this.key())!);
  readonly hasImage = computed(() => !!this.draft.config()!.assets[this.key()]);
  /** Nulo passa a animação; um número a segura naquele quadro. */
  readonly frame = signal<number | null>(null);
  readonly frames = [0, 1, 2, 3, 4, 5];
  readonly isTall = signal(false);
  readonly range = sizeRange('image');
  readonly order = computed(() => { const order = this.draft.order(); return order && { ...order, place: { elemental: this.elemental(), frame: this.frame() } }; });
}
