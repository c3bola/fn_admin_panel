import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SupporterCode, SupporterPlacement } from '../../core/api/generated';

export interface CodeRule { mode: SupporterPlacement.ModeEnum; codeIds: number[] }

const MODES: { id: SupporterPlacement.ModeEnum; label: string; hint: string }[] = [
  { id: 'all', label: 'Todos', hint: 'Todos os códigos ativos, na ordem.' },
  { id: 'fixed', label: 'Um fixo', hint: 'Sempre o código escolhido.' },
  { id: 'random', label: 'Um aleatório', hint: 'Sorteado a cada exibição entre os marcados. Sem nenhum marcado, entre todos.' },
  { id: 'group', label: 'Um grupo', hint: 'Só os códigos marcados, na ordem.' },
];

export const isRuleComplete = ({ mode, codeIds }: CodeRule): boolean => mode === 'all' || mode === 'random' || codeIds.length > 0;

/** Códigos que a regra mostra. Num sorteio, os candidatos. */
export function codesOf({ mode, codeIds }: CodeRule, codes: SupporterCode[]): SupporterCode[] {
  const active = codes.filter((code) => code.isActive);
  return mode === 'all' || (mode === 'random' && !codeIds.length) ? active : active.filter((code) => codeIds.includes(code.id));
}

/** Escolha dos códigos de um lugar do site ou de um bot. */
@Component({
  selector: 'app-supporter-rule',
  host: { class: 'block space-y-3' },
  imports: [FormsModule],
  template: `
    <div class="flex flex-wrap gap-1.5" role="radiogroup" [attr.aria-label]="'Regra de ' + label()">
      @for (mode of modes(); track mode.id) {
        <button type="button" role="radio" [attr.aria-checked]="rule().mode === mode.id" class="px-3 py-1.5 rounded-full border text-xs transition-colors"
          [class]="rule().mode === mode.id ? 'border-purple-500 bg-purple-600/30 text-white' : 'border-gray-800 text-gray-400 hover:text-white'" (click)="setMode(mode.id)">{{ mode.label }}</button>
      }
    </div>
    <p class="text-[11px] text-gray-500">{{ hint() }}</p>
    @if (rule().mode === 'fixed') {
      <select class="field" [attr.aria-label]="'Código fixo de ' + label()" [ngModel]="rule().codeIds[0]" (ngModelChange)="changed.emit({ codeIds: [+$event] })">
        <option [ngValue]="undefined" disabled>Escolha o código</option>
        @for (code of codes(); track code.id) { <option [ngValue]="code.id">{{ code.code }} · {{ code.ownerName }}{{ code.isActive ? '' : ' (desativado)' }}</option> }
      </select>
    } @else if (rule().mode !== 'all') {
      <div class="flex flex-wrap gap-1.5">
        @for (code of codes(); track code.id) {
          <label class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-800 text-xs text-gray-300" [class.opacity-50]="!code.isActive">
            <input type="checkbox" class="accent-purple-500" [checked]="rule().codeIds.includes(code.id)" (change)="toggle(code.id)"> {{ code.code }}</label>
        } @empty { <p class="text-xs text-gray-500">Cadastre um código primeiro.</p> }
      </div>
    }`,
})
export class SupporterRuleComponent {
  readonly label = input.required<string>();
  readonly codes = input.required<SupporterCode[]>();
  readonly rule = input.required<CodeRule>();
  readonly changed = output<Partial<CodeRule>>();
  /** Os lugares que não aceitam todas as regras dizem quais aceitam. */
  readonly only = input<SupporterPlacement.ModeEnum[] | null>(null);
  readonly modes = computed(() => MODES.filter(({ id }) => this.only()?.includes(id) ?? true));

  hint() { return MODES.find((item) => item.id === this.rule().mode)?.hint; }

  setMode(mode: SupporterPlacement.ModeEnum) {
    const { codeIds } = this.rule();
    this.changed.emit({ mode, codeIds: mode === 'all' ? [] : mode === 'fixed' ? codeIds.slice(0, 1) : codeIds });
  }

  toggle(id: number) {
    const { codeIds } = this.rule();
    this.changed.emit({ codeIds: codeIds.includes(id) ? codeIds.filter((value) => value !== id) : [...codeIds, id] });
  }
}
