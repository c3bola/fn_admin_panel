import { Component, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';

/** Um ajuste em número: barra, valor e a dica embaixo. */
@Component({
  selector: 'app-game-slider',
  imports: [DecimalPipe],
  host: { class: 'block' },
  template: `<label class="block"><span class="field-label flex justify-between gap-3"><span>{{ label() }}</span><span class="text-purple-300 whitespace-nowrap">{{ value() | number: '1.0-1' : 'pt-BR' }} {{ unit() }}</span></span>
    <input #bar type="range" class="w-full accent-purple-500" [min]="min()" [max]="max()" [step]="step()" [value]="value()" (input)="valueChange.emit(+bar.value)"></label>
    @if (hint()) { <p class="text-[11px] text-gray-500 mt-1">{{ hint() }}</p> }`,
})
export class GameSliderComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly valueChange = output<number>();
  readonly hint = input('');
  readonly unit = input('');
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(1);
}
