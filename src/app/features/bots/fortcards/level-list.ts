import { Component, input, output } from '@angular/core';
import { LucideDynamicIcon, LucidePlus as Plus, LucideTrash2 as Trash } from '@lucide/angular';
import { addStep, removeStep, Step } from './levels';

/** Uma lista de níveis para criar, mudar e tirar. O primeiro começa sempre em zero. */
@Component({
  selector: 'app-level-list',
  host: { class: 'block' },
  imports: [LucideDynamicIcon],
  template: `
    <table class="table-fixed w-full max-w-2xl text-sm">
      <thead><tr class="text-left text-xs text-gray-400"><th class="py-2 pr-2 w-8 sm:w-12 font-semibold"><span class="sr-only">Nível</span><span aria-hidden="true">Nº</span></th><th class="py-2 pr-2 font-semibold">Nome</th><th class="py-2 pr-2 w-24 sm:w-36 font-semibold">{{ unit() }}</th><th class="w-10"><span class="sr-only">Excluir</span></th></tr></thead>
      <tbody>
        @for (step of steps(); track $index) {
          <tr><td class="py-1 pr-2 text-gray-400">{{ $index + 1 }}</td>
            <td class="py-1 pr-2"><input class="field" maxlength="40" [attr.aria-label]="'Nome do nível ' + ($index + 1) + of()" [value]="step.name" (input)="set($index, { name: $any($event.target).value })"></td>
            <td class="py-1 pr-2"><input type="number" class="field" min="0" [max]="max()" step="1" [disabled]="$first" [attr.aria-label]="unit() + ' do nível ' + ($index + 1) + of()" [value]="step.value" (input)="set($index, { value: $any($event.target).valueAsNumber })"></td>
            <td class="py-1"><button type="button" class="p-2 rounded-lg text-gray-400 hover:text-red-400 disabled:opacity-30" [disabled]="steps().length === 1" [attr.aria-label]="'Excluir o nível ' + ($index + 1) + of()" (click)="changed.emit(remove(steps(), $index))"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg></button></td></tr>
        }
      </tbody>
    </table>
    <button type="button" class="btn-ghost mt-3" [disabled]="steps().length >= limit()" (click)="changed.emit(add(steps(), max()))"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Adicionar nível</button>`,
})
export class LevelListComponent {
  readonly steps = input.required<Step[]>();
  readonly unit = input.required<string>();
  readonly max = input.required<number>();
  /** Quantos níveis a lista pode ter. */
  readonly limit = input(20);
  /** Completa o nome dos campos para o leitor de tela: ", Capítulo 1 · Temporada 2". */
  readonly of = input('');
  readonly changed = output<Step[]>();
  readonly add = addStep;
  readonly remove = removeStep;
  readonly Plus = Plus;
  readonly Trash = Trash;

  set(index: number, changes: Partial<Step>) { this.changed.emit(this.steps().map((step, i) => i === index ? { ...step, ...changes } : step)); }
}
