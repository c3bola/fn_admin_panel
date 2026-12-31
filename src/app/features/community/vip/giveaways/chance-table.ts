import { DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GiveawayChancePreview, GiveawayChancePreviewRequest, GiveawaysService } from '../../../../core/api/generated';
import { request } from '../../../../shared/utils/feedback';
import { AvatarPipe } from '../../../../shared/utils/format';
import { REASONS } from './chances';

const WAIT_MS = 400;

/** Quem concorre e a chance de cada um com as regras informadas, calculada pela API. Nada é salvo. */
@Component({
  selector: 'app-chance-table',
  imports: [AvatarPipe, DatePipe, DecimalPipe, FormsModule, PercentPipe],
  template: `
    @if (preview(); as data) {
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p class="text-xs text-gray-400">{{ data.source === 'participants' ? 'Quem já entrou neste sorteio' : 'Como ficaria se todos os assinantes entrassem' }} · {{ data.people.length }} {{ data.people.length === 1 ? 'pessoa' : 'pessoas' }}</p>
        <input type="search" aria-label="Buscar pessoa" placeholder="Buscar" class="field max-w-[200px]" [ngModel]="search()" (ngModelChange)="search.set($event)">
      </div>
      <p class="text-xs text-gray-300 bg-[#06040e] border border-gray-800 rounded-xl px-4 py-3 mb-3">No grupo: {{ data.summary }}</p>
      <div class="overflow-auto custom-scrollbar max-h-[420px] transition-opacity" [class.opacity-50]="loading()">
        <table class="w-full text-left text-xs">
          <thead class="sticky top-0 bg-[#130d24] text-[10px] uppercase tracking-widest text-gray-500">
            <tr><th class="py-2 pr-3">Pessoa</th><th class="py-2 pr-3">Situação</th><th class="py-2 pr-3 text-right">Participou</th><th class="py-2 pr-3 text-right">Ganhou</th><th class="py-2 pr-3">Última vitória</th><th class="py-2 pr-3 text-right">Peso</th><th class="py-2 text-right">Chance</th></tr>
          </thead>
          <tbody>
            @for (person of people(); track person.id) {
              <tr class="border-t border-gray-800/70 text-gray-300">
                <td class="py-2 pr-3"><span class="flex items-center gap-2 min-w-0"><img [src]="person | avatar" alt="" class="h-6 w-6 rounded-full"> <span class="truncate max-w-[180px] font-bold">{{ person.name }}</span></span></td>
                <td class="py-2 pr-3"><span class="badge whitespace-nowrap" [class]="reasons[person.reason].color">{{ reasons[person.reason].label }}</span></td>
                <td class="py-2 pr-3 text-right">{{ person.joined }}</td>
                <td class="py-2 pr-3 text-right">{{ person.wins }}</td>
                <td class="py-2 pr-3 whitespace-nowrap">{{ person.lastWinAt ? (person.lastWinAt | date:'dd/MM/yyyy') : 'Nunca' }}</td>
                <td class="py-2 pr-3 text-right">{{ person.weight | number:'1.0-2' }}×</td>
                <td class="py-2 text-right font-bold text-white">{{ person.chance | percent:'1.0-1' }}</td>
              </tr>
            } @empty { <tr><td colspan="7" class="py-6 text-center text-gray-500">{{ data.people.length ? 'Ninguém encontrado.' : 'Ninguém assina o Clubinho agora.' }}</td></tr> }
          </tbody>
        </table>
      </div>
    } @else { <p class="text-sm text-gray-500 py-6 text-center">{{ loading() ? 'Calculando...' : 'Não foi possível calcular as chances.' }}</p> }`,
  host: { class: 'block' },
})
export class ChanceTableComponent {
  private readonly api = inject(GiveawaysService);
  readonly rules = input.required<GiveawayChancePreviewRequest>();
  readonly preview = signal<GiveawayChancePreview | null>(null);
  readonly loading = signal(true);
  readonly search = signal('');
  readonly people = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.preview()?.people ?? []).filter((person) => `${person.name} ${person.username ?? ''}`.toLowerCase().includes(text));
  });
  readonly reasons = REASONS;
  private readonly key = computed(() => JSON.stringify(this.rules()));

  constructor() {
    let isFirst = true;
    effect((onCleanup) => {
      const body = JSON.parse(this.key()) as GiveawayChancePreviewRequest;
      let isCurrent = true;
      const timer = setTimeout(async () => {
        this.loading.set(true);
        const preview = await request(this.api.giveawaysChancesPreviewPost(body));
        if (!isCurrent) return;
        if (preview) this.preview.set(preview);
        this.loading.set(false);
      }, isFirst ? 0 : WAIT_MS);
      isFirst = false;
      onCleanup(() => { isCurrent = false; clearTimeout(timer); });
    });
  }
}
