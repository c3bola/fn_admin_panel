import { Component, inject, signal } from '@angular/core';
import { FortcardsService, FortcardsTradeOptions } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { request } from '../../../shared/utils/feedback';

type Switch = 'showCounts' | 'pickFilters' | 'missingFilter' | 'lastCopyWarning';
const SWITCHES: { key: Switch; label: string; hint: string }[] = [
  { key: 'showCounts', label: 'Mostrar a quantidade de cards', hint: 'O número de cópias em cada card e o total de cada lado da troca.' },
  { key: 'pickFilters', label: 'Filtros ao escolher os cards', hint: 'Raridade, origem, evento, ordem e as marcas do próprio álbum. Desligado, fica só a busca.' },
  { key: 'missingFilter', label: 'Filtro “Só os que não tenho”', hint: 'Aparece no lado do que a pessoa recebe: ao abrir uma troca, na contraproposta e ao escolher o card de um pedido.' },
  { key: 'lastCopyWarning', label: 'Aviso do único card', hint: 'Avisa que o card sai do álbum quando a pessoa vai entregar a única cópia que tem.' },
];

/** O que o site mostra nas trocas e o que uma contraproposta pode pedir. */
@Component({
  selector: 'app-fortcards-trade-options',
  host: { class: 'block' },
  imports: [ToggleComponent],
  template: `
    @if (options(); as value) {
      <form class="space-y-6 max-w-3xl" (submit)="$event.preventDefault(); save()">
        <section class="panel p-5 space-y-5" aria-labelledby="fc-to-site"><h2 id="fc-to-site" class="font-bold text-gray-100">No site</h2>
          @for (item of switches; track item.key) {
            <div class="flex items-start justify-between gap-6"><div><p class="text-sm font-semibold text-gray-200">{{ item.label }}</p><p class="text-xs text-gray-400 mt-0.5">{{ item.hint }}</p></div>
              <app-toggle [label]="item.label" [checked]="value[item.key]" (checkedChange)="flip(item.key, $event)"></app-toggle></div>
          }
        </section>
        <section class="panel p-5 space-y-5" aria-labelledby="fc-to-counter"><h2 id="fc-to-counter" class="font-bold text-gray-100">Contraproposta</h2>
          <div class="max-w-md"><label class="field-label" for="fc-to-from">Cards que podem ser pedidos</label>
            <select id="fc-to-from" class="field" (change)="change({ counterFrom: $any($event.target).value })">
              <option value="marked" [selected]="value.counterFrom === 'marked'">Só os marcados para troca</option>
              <option value="album" [selected]="value.counterFrom === 'album'">Qualquer card de um álbum público</option></select>
            <p class="text-xs text-gray-400 mt-1.5">De um álbum privado, só dá para pedir os marcados, nas duas opções.</p></div>
          <div class="flex items-start justify-between gap-6"><div><p class="text-sm font-semibold text-gray-200">Incluir os cards da própria oferta</p><p class="text-xs text-gray-400 mt-0.5">Deixa pedir o que o dono já ofereceu, mesmo sem a marca de troca.</p></div>
            <app-toggle label="Incluir os cards da própria oferta" [checked]="value.counterOffered" (checkedChange)="change({ counterOffered: $event })"></app-toggle></div>
        </section>
        <div class="flex flex-wrap items-center justify-between gap-4"><p class="text-xs text-gray-400">As propostas já abertas não mudam.</p>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar opções' }}</button></div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar as opções.' }}</p> }`,
})
export class FortcardsTradeOptionsComponent {
  private readonly api = inject(FortcardsService);
  readonly options = signal<FortcardsTradeOptions | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly switches = SWITCHES;

  constructor() {
    void request(this.api.getFortcardsTradeOptions()).then((options) => { this.loading.set(false); if (options) this.options.set(options); });
  }

  change(changes: Partial<FortcardsTradeOptions>) { this.options.update((all) => all && { ...all, ...changes }); }
  flip(key: Switch, isOn: boolean) { this.change({ [key]: isOn }); }

  async save() {
    const options = this.options();
    if (!options || this.saving()) return;
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsTradeOptions(options), 'Opções salvas. O site já usa as novas.');
    this.saving.set(false);
    if (saved) this.options.set(saved);
  }
}
