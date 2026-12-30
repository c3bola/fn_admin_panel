import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsService, FortcardsTradeLimit, FortcardsTradeLimits, FortcardsTradePeriod } from '../../../core/api/generated';
import { request, toast } from '../../../shared/utils/feedback';

type Mode = 'exact' | 'wanted';
const PERIODS: { value: FortcardsTradePeriod; label: string }[] = [
  { value: 'day', label: 'Todo dia, à meia-noite' }, { value: 'week', label: 'Toda segunda-feira' }, { value: 'month', label: 'Todo dia 1º' }];
const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: 'exact', label: 'Cards definidos', hint: 'Diz os cards que envia e os que recebe' },
  { value: 'wanted', label: 'Só o que quer', hint: 'Quem aceita escolhe um dos cards marcados' }];
const MAX = 10_000;
const isLimit = (value: number | null) => value === null || (Number.isInteger(value) && value >= 0 && value <= MAX);

/** Quantas trocas cada pessoa pode abrir por período, para quem não assina e para cada plano do Clubinho. */
@Component({
  selector: 'app-fortcards-trade-limits',
  host: { class: 'block' },
  imports: [FormsModule],
  template: `
    @if (groups().length) {
      <form class="space-y-6" (ngSubmit)="save()">
        <div class="max-w-xs"><label class="field-label" for="fc-tl-period">O contador recomeça</label>
          <select id="fc-tl-period" name="period" class="field" [ngModel]="period()" (ngModelChange)="period.set($event)">@for (item of periods; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
        <div class="panel overflow-x-auto">
          <table class="w-full text-sm">
            <thead><tr class="text-left text-xs text-gray-400 border-b border-gray-800/60"><th class="p-4 font-semibold">Quem</th>
              @for (mode of modes; track mode.value) { <th class="p-4 font-semibold">{{ mode.label }}<span class="block font-normal text-gray-500">{{ mode.hint }}</span></th> }</tr></thead>
            <tbody>
              @for (group of groups(); track group.planId) {
                <tr class="border-b border-gray-800/40 last:border-0"><th scope="row" class="p-4 font-semibold text-gray-100 text-left">{{ group.planId === null ? group.name : 'Clubinho: ' + group.name }}</th>
                  @for (mode of modes; track mode.value) {
                    <td class="p-4"><input type="number" min="0" [max]="max" step="1" class="field w-36!" placeholder="Sem limite" [name]="mode.value + '-' + group.planId" [attr.aria-label]="mode.label + ', ' + group.name"
                      [ngModel]="group[mode.value]" (ngModelChange)="set(group.planId, mode.value, $event)"></td>
                  }</tr>
              }
            </tbody>
          </table>
        </div>
        <div class="flex flex-wrap items-start justify-between gap-4">
          <ul class="text-xs text-gray-400 space-y-1 max-w-3xl list-disc pl-4">
            <li>Deixe em branco para não ter limite. Zero não deixa abrir esse tipo de troca.</li>
            <li>Conta para quem abre a troca, no bot e no site. Aceitar a troca de outra pessoa não conta.</li>
            <li>Uma troca recusada, cancelada ou vencida devolve a vez.</li>
            <li>Os números de um plano só valem com o benefício “Mais trocas no FortCards” ligado nele. Sem o benefício, valem os de quem não assina.</li>
            <li>Um plano criado depois segue os números de quem não assina, até você salvar os dele aqui.</li>
          </ul>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar limites' }}</button>
        </div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os limites.' }}</p> }`,
})
export class FortcardsTradeLimitsComponent {
  private readonly api = inject(FortcardsService);
  readonly period = signal<FortcardsTradePeriod>('month');
  readonly groups = signal<FortcardsTradeLimit[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly periods = PERIODS;
  readonly modes = MODES;
  readonly max = MAX;

  constructor() {
    void request(this.api.getFortcardsTradeLimits()).then((limits) => { this.loading.set(false); this.show(limits); });
  }

  private show(limits?: FortcardsTradeLimits) {
    if (!limits) return;
    this.period.set(limits.period);
    this.groups.set(limits.groups);
  }

  set(planId: number | null, mode: Mode, value: number | null) {
    this.groups.update((all) => all.map((group) => group.planId === planId ? { ...group, [mode]: value } : group));
  }

  async save() {
    const groups = this.groups().map(({ planId, exact, wanted }) => ({ planId, exact, wanted }));
    if (!groups.every(({ exact, wanted }) => isLimit(exact) && isLimit(wanted))) return toast('warning', `Use números inteiros de 0 a ${MAX.toLocaleString('pt-BR')}, ou deixe em branco.`);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsTradeLimits({ period: this.period(), groups }), 'Limites salvos. Já valem na próxima troca.');
    this.saving.set(false);
    this.show(saved);
  }
}
