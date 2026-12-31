import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameAssetSlot } from '../../core/api/generated';
import { ImageInputComponent } from '../../shared/ui/image-input';
import { assetUrl } from '../../shared/utils/format';
import { GameDraft } from './game-draft';

/** Quantos quadros uma imagem que passa a ser animada tem, até alguém dizer outra coisa. */
const USUAL_FRAMES = 6;

/** A arte de uma peça: uma imagem fixa ou uma tira animada, com a prévia dela se mexendo. */
@Component({
  selector: 'app-game-piece',
  imports: [FormsModule, ImageInputComponent],
  host: { class: 'block space-y-2' },
  styles: `
    .piece { height: 84px; max-width: 100%; margin: auto; background-repeat: no-repeat; background-position-x: 0; }
    .piece.moving { animation: piece var(--time) steps(var(--steps), jump-none) infinite; }
    @keyframes piece { to { background-position-x: 100%; } }`,
  template: `
    @let item = slot(); @let isChanged = !!draft.config()!.assets[item.key]; @let sprite = look();
    <div class="flex items-center justify-between gap-2"><span class="field-label !mb-0">{{ item.label }}</span>
      <div class="flex rounded-lg overflow-hidden border border-gray-700 text-[11px]" role="group" [attr.aria-label]="'Tipo de imagem de ' + item.label">
        <button type="button" class="px-2 py-1" [class]="sprite.frames === 1 ? 'bg-purple-600 text-white' : 'text-gray-400'" [attr.aria-pressed]="sprite.frames === 1" [disabled]="isBusy()" (click)="setFrames(1)">Fixa</button>
        <button type="button" class="px-2 py-1" [class]="sprite.frames > 1 ? 'bg-purple-600 text-white' : 'text-gray-400'" [attr.aria-pressed]="sprite.frames > 1" [disabled]="isBusy()" (click)="setFrames(sprite.frames > 1 ? sprite.frames : usual)">Animada</button></div></div>
    <app-image-input fit="object-contain p-2" height="h-24" [clearable]="isChanged" [url]="draft.url(item.key)" (urlChange)="draft.setPiece(item, $event)" />
    @if (sprite.frames > 1 && url()) {
      <div class="rounded-lg bg-[#2a3350] p-2"><div class="piece moving" [style.aspect-ratio]="ratio()" [style.background-image]="'url(' + url() + ')'" [style.background-size]="sprite.frames * 100 + '% 100%'" [style.--time]="sprite.frames / sprite.fps + 's'" [style.--steps]="sprite.frames"></div>
        <img class="hidden" alt="" [src]="url()" (load)="measure($event)"></div>
      <div class="grid grid-cols-2 gap-2">
        <label class="block text-[11px] text-gray-400">Quadros<select class="field !py-1" [disabled]="isBusy() || (!isChanged && !!item.defaultUrl)" [ngModel]="sprite.frames" (ngModelChange)="setFrames($event)">@for (count of counts; track count) { <option [ngValue]="count">{{ count }}</option> }</select></label>
        <label class="block text-[11px] text-gray-400">Quadros por segundo<input type="number" min="1" max="30" class="field !py-1" [ngModel]="sprite.fps" (ngModelChange)="setNumber('fps', $event, 1, 30)"></label></div>
    }
    <label class="block text-[11px] text-gray-400"><span class="flex justify-between"><span>Tamanho no jogo</span><span class="text-purple-300">{{ sprite.size }}%</span></span><input #size type="range" min="30" max="300" step="5" class="w-full accent-purple-500" [value]="sprite.size" (input)="setNumber('size', +size.value, 30, 300)"></label>
    @if (isChanged) { <button type="button" class="text-xs text-purple-300 hover:underline disabled:opacity-50" [disabled]="isBusy()" (click)="draft.fitPiece(item)">{{ draft.fitting() === item.key ? 'Ajustando...' : sprite.frames > 1 ? 'Ajustar os quadros' : 'Aparar as sobras' }}</button> }
    <p class="text-[11px] text-gray-500">{{ isChanged ? 'Trocada. ' : item.defaultUrl ? '' : 'Vazia. ' }}{{ measureText() }} {{ item.hint }}</p>`,
})
export class GamePieceComponent {
  readonly draft = inject(GameDraft);
  readonly slot = input.required<GameAssetSlot>();
  readonly look = computed(() => { this.draft.config(); return this.draft.sprite(this.slot()); });
  readonly url = computed(() => assetUrl(this.draft.url(this.slot().key)));
  readonly isBusy = computed(() => !!this.draft.fitting());
  readonly counts = Array.from({ length: 11 }, (_, index) => index + 2);
  readonly usual = USUAL_FRAMES;
  private readonly natural = signal({ width: 1, height: 1 });
  readonly ratio = computed(() => { const { width, height } = this.natural(); return `${width / this.look().frames} / ${height}`; });
  readonly measureText = computed(() => { const { frame } = this.slot(); const { frames } = this.look(); return !frame ? '' : frames > 1 ? `Tira de ${frame.width * frames} × ${frame.height} px: ${frames} quadros de ${frame.width} × ${frame.height} px lado a lado.` : `${frame.width} × ${frame.height} px.`; });

  measure({ target }: Event) { const { naturalWidth, naturalHeight } = target as HTMLImageElement; this.natural.set({ width: naturalWidth, height: naturalHeight }); }
  setFrames(frames: number) { if (frames !== this.look().frames) void this.draft.setFrames(this.slot(), frames); }
  setNumber(key: 'fps' | 'size', value: number, min: number, max: number) { if (value >= min && value <= max) this.draft.setSprite(this.slot(), { [key]: value }); }
}
