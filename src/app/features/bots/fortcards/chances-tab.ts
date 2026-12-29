import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FcRarity, FortcardsDraw, FortcardsDrawMode, FortcardsRarity, FortcardsService } from '../../../core/api/generated';
import { request, toast } from '../../../shared/utils/feedback';
import { Chances, coinOf, isChance, percent, realChance } from './chances';
import { CoinNames } from './coin-names';

const MODES: { value: FortcardsDrawMode; label: string; text: string }[] = [
  { value: 'equal', label: 'Totalmente aleatório', text: 'Todo card liberado tem a mesma chance. A raridade que tem mais cards sai mais.' },
  { value: 'rarity', label: 'Por raridade ou série', text: 'Primeiro sai a raridade, pela chance que você definir. Depois, um card qualquer dela.' },
];

/** Como o pacotinho escolhe o card. As duas últimas colunas mostram o resultado antes de salvar. */
@Component({
  selector: 'app-fortcards-chances',
  host: { class: 'block' },
  imports: [FormsModule],
  template: `
    @if (draw(); as saved) {
      <form class="space-y-6" (ngSubmit)="save()">
        <fieldset class="grid md:grid-cols-2 gap-4"><legend class="sr-only">Como o card é escolhido</legend>
          @for (option of modes; track option.value) {
            <label class="panel p-5 flex gap-3 cursor-pointer transition-colors" [class.border-purple-500]="mode() === option.value">
              <input type="radio" name="mode" class="mt-1 accent-purple-500" [value]="option.value" [ngModel]="mode()" (ngModelChange)="mode.set($event)">
              <span><b class="text-sm text-gray-100">{{ option.label }}</b><span class="block text-xs text-gray-400 mt-1">{{ option.text }}</span></span></label>
          }</fieldset>
        <div class="panel overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-left text-xs text-gray-400 border-b border-gray-800/60">
              <th class="p-4 font-semibold">Raridade</th><th class="p-4 font-semibold">Chance definida</th>
              @for (pack of saved.packs; track pack.source) { <th class="p-4 font-semibold">{{ names.labels()[coinOf(pack)] }}, chance real <span class="block font-normal text-gray-500">{{ pack.cards }} cards</span></th> }</tr></thead>
            <tbody>
              @for (row of rows(); track row.key) {
                <tr class="border-b border-gray-800/40 last:border-0">
                  <th scope="row" class="p-4 font-semibold text-gray-100 whitespace-nowrap text-left"><i class="inline-block h-2.5 w-2.5 rounded-full mr-2" [style.background]="row.color"></i>{{ row.name }}</th>
                  <td class="p-4"><span class="flex items-center gap-2"><input type="number" min="0" max="100" step="0.01" class="field w-24!" [name]="'chance-' + row.key" [attr.aria-label]="'Chance de ' + row.name + ', em %'" [disabled]="mode() === 'equal'"
                    [ngModel]="chances()[row.key]" (ngModelChange)="setChance(row.key, $event)"> <span class="text-gray-500">%</span></span></td>
                  @for (cell of row.cells; track $index) {
                    <td class="p-4 min-w-36">@if (cell.real === null) { <span class="text-xs text-gray-600">sem cards</span> } @else {
                      <span class="flex items-baseline justify-between gap-2"><b class="text-gray-100">{{ percent(cell.real) }}</b><small class="text-gray-500">{{ cell.cards }} {{ cell.cards === 1 ? 'card' : 'cards' }}</small></span>
                      <span class="block h-1.5 mt-1 rounded-full bg-gray-800 overflow-hidden"><i class="block h-full rounded-full" [style.width.%]="cell.real" [style.background]="row.color"></i></span> }</td>
                  }</tr>
              }
            </tbody>
          </table>
        </div>
        <div class="flex flex-wrap items-start justify-between gap-4">
          <ul class="text-xs text-gray-400 space-y-1 max-w-3xl list-disc pl-4">
            @if (mode() === 'rarity') { <li>As chances somam {{ percent(total()) }}. Não precisam somar 100%: a chance real já faz a conta.</li><li>Zero faz a raridade não sair nos pacotinhos. Ela continua na loja, nas trocas e nas entregas.</li> }
            <li>A parte de uma raridade sem cards no pacotinho é dividida entre as outras.</li>
            <li>Vale para o /card, o /estrela e o site. A skin do Clube (/clube) não segue esta tabela: primeiro saem as que a pessoa ainda não tem.</li>
            <li>Os números são os de quem não assina o Clubinho nem está em algum grupo. A página “Como jogar” do site mostra essas chances a todos.</li>
          </ul>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar chances' }}</button>
        </div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }`,
})
export class FortcardsChancesComponent {
  private readonly api = inject(FortcardsService);
  private readonly rarities = signal<FortcardsRarity[]>([]);
  readonly draw = signal<FortcardsDraw | null>(null);
  readonly mode = signal<FortcardsDrawMode>('equal');
  readonly chances = signal<Chances>({});
  readonly saving = signal(false);
  readonly modes = MODES;
  readonly names = inject(CoinNames);
  readonly coinOf = coinOf;
  readonly percent = percent;
  readonly total = computed(() => Object.values(this.chances()).reduce((sum, chance) => sum + (chance || 0), 0));
  readonly rows = computed(() => (this.draw()?.chances ?? []).map(({ rarity: key }) => {
    const style = this.rarities().find((item) => item.key === key)?.style;
    return { key, name: style?.name ?? key, color: style?.glow ?? '#9ca3af', cells: this.draw()!.packs.map((pack) => ({
      real: realChance(pack, key, this.mode(), this.chances()), cards: pack.rarities.find((item) => item.rarity === key)?.cards ?? 0 })) };
  }));

  constructor() {
    void request(this.api.listFortcardsRarities()).then((list) => list && this.rarities.set(list));
    void request(this.api.getFortcardsDraw()).then((draw) => draw && this.show(draw));
  }

  private show(draw: FortcardsDraw) {
    this.mode.set(draw.mode);
    this.chances.set(Object.fromEntries(draw.chances.map(({ rarity, chance }) => [rarity, chance])));
    this.draw.set(draw);
  }

  setChance(rarity: FcRarity, chance: number) { this.chances.update((all) => ({ ...all, [rarity]: chance })); }

  async save() {
    const chances = this.draw()!.chances.map(({ rarity }) => ({ rarity, chance: this.chances()[rarity] }));
    if (!chances.every(({ chance }) => isChance(chance))) return toast('warning', 'Cada chance deve ficar entre 0 e 100.');
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsDraw({ mode: this.mode(), chances }), 'Chances salvas. Já valem no próximo pacotinho.');
    this.saving.set(false);
    if (saved) this.show(saved);
  }
}
