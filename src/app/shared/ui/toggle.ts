import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-toggle',
  template: `
    <button type="button" role="switch" [attr.aria-checked]="checked()" [attr.aria-label]="label()" [disabled]="disabled()" (click)="checkedChange.emit(!checked())"
      class="w-10 h-5 rounded-full relative transition-colors shrink-0 block disabled:opacity-40 disabled:cursor-not-allowed" [class]="checked() ? color() : 'bg-gray-700'">
      <span class="absolute top-0.5 h-4 w-4 bg-white rounded-full transition-all" [class]="checked() ? 'right-1' : 'left-1'"></span>
    </button>`,
})
export class ToggleComponent {
  /** Quem usa decide se aceita a mudança: se a gravação falhar, a chave volta sozinha ao valor anterior. */
  readonly checked = input.required<boolean>();
  readonly checkedChange = output<boolean>();
  readonly label = input('Ativar');
  readonly color = input('bg-purple-600');
  readonly disabled = input(false);
}
