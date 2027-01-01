import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideChevronDown as Down, LucideChevronUp as Up, LucideDynamicIcon, LucideTrash2 as Trash2 } from '@lucide/angular';
import { GameTrackSettings } from '../../core/api/generated';
import { ToggleComponent } from '../../shared/ui/toggle';
import { hasPrice, SECRET_UNLOCK, UNLOCKS } from './games';

/** O que um personagem e uma música têm em comum: nome, como conseguir, preço, se está no jogo e o lugar na lista. */
@Component({
  selector: 'app-game-item-fields',
  imports: [FormsModule, LucideDynamicIcon, ToggleComponent],
  host: { class: 'block space-y-3' },
  template: `
    @let row = item();
    <div class="flex items-center gap-2"><input class="field" maxlength="30" [attr.aria-label]="'Nome de ' + row.name" [ngModel]="row.name" (ngModelChange)="changed.emit({ name: $event })"><app-toggle [label]="row.name + ' no jogo'" [checked]="row.isEnabled" (checkedChange)="changed.emit({ isEnabled: $event })" /></div>
    <div class="flex flex-wrap items-center gap-2">
      <select class="field !w-auto" [attr.aria-label]="'Como conseguir ' + row.name" [ngModel]="row.unlock" (ngModelChange)="changed.emit({ unlock: $event })">@for (option of unlocks(); track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select>
      @if (hasPrice(row.unlock)) { <span class="inline-flex items-center gap-2 text-xs text-gray-400"><input type="number" min="1" max="1000000" class="field !w-28" [attr.aria-label]="'Pontos para ' + row.name" [ngModel]="row.amount" (ngModelChange)="changed.emit({ amount: $event })"> pontos</span> }
      <span class="ml-auto flex"><button type="button" class="btn-icon disabled:opacity-30" title="Subir" [attr.aria-label]="'Subir ' + row.name" [disabled]="isFirst()" (click)="moved.emit(-1)"><svg [lucideIcon]="Up" class="h-4 w-4"></svg></button><button type="button" class="btn-icon disabled:opacity-30" title="Descer" [attr.aria-label]="'Descer ' + row.name" [disabled]="isLast()" (click)="moved.emit(1)"><svg [lucideIcon]="Down" class="h-4 w-4"></svg></button>
        @if (isRemovable()) { <button type="button" class="btn-icon hover:!text-red-400" title="Excluir" [attr.aria-label]="'Excluir ' + row.name" (click)="removed.emit()"><svg [lucideIcon]="Trash2" class="h-4 w-4"></svg></button> }</span>
    </div>`,
})
export class GameItemFieldsComponent {
  readonly item = input.required<GameTrackSettings>();
  readonly isFirst = input(false);
  readonly isLast = input(false);
  readonly isRemovable = input(true);
  readonly changed = output<Partial<GameTrackSettings>>();
  readonly moved = output<number>();
  readonly removed = output<void>();
  /** Só os personagens têm o segredo. */
  readonly canBeSecret = input(false);
  readonly unlocks = computed(() => this.canBeSecret() ? [...UNLOCKS, SECRET_UNLOCK] : UNLOCKS);
  readonly hasPrice = hasPrice;
  readonly Down = Down;
  readonly Up = Up;
  readonly Trash2 = Trash2;
}
