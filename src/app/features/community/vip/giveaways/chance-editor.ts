import { Component, computed, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { GiveawayChances } from '../../../../core/api/generated';
import { CHANCE_FIELDS, CHANCE_MODES, ChanceField, chanceNumber, ChanceMode } from './chances';

/** Como os ganhadores são escolhidos: o modo e os números dele. Os números dos outros modos são mantidos. */
@Component({
  selector: 'app-chance-editor',
  imports: [LucideDynamicIcon],
  template: `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Modo de chance">
      @for (item of modes; track item.mode) {
        <button type="button" role="radio" [attr.aria-checked]="value().mode === item.mode" (click)="pick(item.mode)" class="flex flex-col items-start text-left rounded-xl border p-4 transition-colors"
          [class]="value().mode === item.mode ? 'border-pink-500 bg-pink-500/10' : 'border-gray-800 bg-[#06040e] hover:border-gray-600'">
          <span class="flex items-center gap-2 text-sm font-bold text-white"><svg [lucideIcon]="item.icon" class="h-4 w-4 text-pink-400"></svg> {{ item.label }}</span>
          <span class="block text-[11px] leading-relaxed text-gray-400 mt-1.5">{{ item.hint }}</span>
        </button>
      }
    </div>
    @if (fields().length) {
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
        @for (field of fields(); track field.key) {
          <div>
            <label class="field-label" [attr.for]="'chance-' + field.key">{{ field.label }}</label>
            <input #box [id]="'chance-' + field.key" type="number" class="field" [min]="field.min" [max]="field.max" [step]="field.step" [value]="value()[field.key]" (change)="set(field, box)">
            <p class="text-[11px] text-gray-500 mt-1">{{ field.hint }}</p>
          </div>
        }
      </div>
    }`,
  host: { class: 'block' },
})
export class ChanceEditorComponent {
  readonly value = input.required<GiveawayChances>();
  readonly valueChange = output<GiveawayChances>();
  readonly modes = CHANCE_MODES;
  readonly fields = computed(() => CHANCE_FIELDS[this.value().mode]);

  pick(mode: ChanceMode) {
    if (mode !== this.value().mode) this.valueChange.emit({ ...this.value(), mode });
  }

  set(field: ChanceField, box: HTMLInputElement) {
    const number = chanceNumber(field, box.value) ?? this.value()[field.key];
    // O campo mostra o que de fato vale, mesmo quando o valor digitado passou do limite.
    box.value = String(number);
    if (number !== this.value()[field.key]) this.valueChange.emit({ ...this.value(), [field.key]: number });
  }
}
