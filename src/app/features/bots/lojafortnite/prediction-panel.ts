import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LojafortnitePrediction, LojafortnitePredictionItem, LojafortniteSummary } from '../../../core/api/generated';
import { brDate, percent } from './options';

/** O que a previsão usa e publica. */
export interface PredictionOptions { postPrediction: boolean; postPredictionResult: boolean; predictionHour: number; predictionSize: number }

/** Placar, configurações e histórico da previsão da loja. */
@Component({
  selector: 'app-lojafortnite-prediction',
  host: { class: 'block' },
  imports: [FormsModule],
  template: `
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <section class="panel p-5 space-y-4">
        <div>
          <h2 class="text-sm font-bold text-white">Quanto a previsão acerta</h2>
          <p class="text-xs text-gray-400 mt-0.5">O modelo já aprendeu com {{ data().nights }} noites. Depois de cada virada ele confere os palpites e ajusta os pesos.</p>
        </div>
        @if (data().score; as score) {
          <table class="w-full text-xs text-left">
            <thead class="text-gray-500"><tr><th class="py-1.5 font-semibold">Últimas {{ score.nights }} noites</th><th class="font-semibold">Na própria noite</th><th class="font-semibold">Em até 7 dias</th></tr></thead>
            <tbody class="text-gray-200">
              <tr class="border-t border-gray-800/70"><td class="py-2 text-gray-400">Palpites certos</td><td><strong>{{ percent(score.nightRate) }}</strong></td><td><strong>{{ percent(score.weekRate) }}</strong></td></tr>
              <tr class="border-t border-gray-800/70"><td class="py-2 text-gray-400">Se fosse sorteio</td><td>{{ percent(score.nightChance) }}</td><td>{{ percent(score.weekChance) }}</td></tr>
              <tr class="border-t border-gray-800/70"><td class="py-2 text-gray-400">Listas com algum acerto</td><td>{{ score.nightsWithHit }} de {{ score.nights }}</td><td>{{ score.weeksWithHit }} de {{ score.weeks }}</td></tr>
            </tbody>
          </table>
          @if (score.isSimulated) { <p class="text-xs text-amber-400">Ainda é uma simulação: as previsões do passado foram refeitas só com o que se sabia em cada dia. As de verdade entram depois da primeira semana.</p> }
        } @else {
          <p class="text-xs text-gray-500">O placar aparece depois que a API ler o histórico da loja.</p>
        }
      </section>

      <section class="panel p-5 space-y-4">
        <h2 class="text-sm font-bold text-white">Configurações da previsão</h2>
        <div class="grid sm:grid-cols-2 gap-4">
          <label class="block"><span class="field-label">Hora da previsão (Brasília)</span>
            <select class="field" [ngModel]="options().predictionHour" (ngModelChange)="patch({ predictionHour: $event })">
              @for (hour of hours; track hour) { <option [ngValue]="hour">{{ hour }}h</option> }
            </select></label>
          <label class="block"><span class="field-label">Quantas skins</span>
            <select class="field" [ngModel]="options().predictionSize" (ngModelChange)="patch({ predictionSize: $event })">
              @for (size of sizes; track size) { <option [ngValue]="size">{{ size }}</option> }
            </select></label>
        </div>
        <label class="flex items-start gap-3 text-xs text-gray-300 cursor-pointer">
          <input type="checkbox" class="accent-purple-500 h-4 w-4 mt-0.5" [ngModel]="options().postPrediction" (ngModelChange)="patch({ postPrediction: $event })">
          <span><strong class="block text-white">Publicar a previsão</strong>Nos mesmos destinos da loja, quando ela fica pronta.</span>
        </label>
        <label class="flex items-start gap-3 text-xs text-gray-300 cursor-pointer">
          <input type="checkbox" class="accent-purple-500 h-4 w-4 mt-0.5" [ngModel]="options().postPredictionResult" (ngModelChange)="patch({ postPredictionResult: $event })">
          <span><strong class="block text-white">Publicar o resultado</strong>Depois da virada das 21h, com o que acertou, logo após a loja.</span>
        </label>
        <p class="text-[11px] text-gray-500">Os textos são os do comando <code>/previsao</code>, em Recursos.</p>
        <ng-content></ng-content>
      </section>
    </div>

    <section class="panel p-5 mt-6 space-y-4">
      <h2 class="text-sm font-bold text-white">Previsões feitas</h2>
      @for (prediction of data().history; track prediction.shopDate) {
        <div class="border-t border-gray-800/70 pt-3">
          <p class="text-xs text-gray-400 mb-2"><strong class="text-gray-200">Loja de {{ brDate(prediction.shopDate) }}</strong> · {{ resultOf(prediction) }}</p>
          <div class="flex flex-wrap gap-2">
            @for (item of prediction.items; track item.id) {
              <span class="badge border" [class]="styleOf(prediction, item)" [title]="hintOf(item)">{{ item.name }}</span>
            }
          </div>
        </div>
      } @empty {
        <p class="text-xs text-gray-500">Nenhuma ainda. A primeira sai na hora marcada, com a API no ar.</p>
      }
      <p class="text-[11px] text-gray-500">Verde: voltou na noite prevista. Azul: voltou nos dias seguintes, até uma semana.</p>
    </section>`,
})
export class LojafortnitePredictionComponent {
  readonly summary = input.required<LojafortniteSummary>();
  readonly options = model.required<PredictionOptions>();
  readonly data = computed(() => this.summary().prediction);
  readonly hours = [12, 13, 14, 15, 16, 17, 18, 19, 20];
  readonly sizes = [5, 8, 10, 12, 15, 20];
  readonly percent = percent;
  readonly brDate = brDate;

  patch(changes: Partial<PredictionOptions>) { this.options.set({ ...this.options(), ...changes }); }

  resultOf({ hitsNight, hitsWeek, items }: LojafortnitePrediction): string {
    return hitsNight === null ? 'aguardando a virada' : `${hitsNight} de ${items.length} na noite, ${hitsWeek ?? hitsNight} até agora`;
  }
  styleOf({ shopDate }: LojafortnitePrediction, { returnedOn }: LojafortnitePredictionItem): string {
    if (!returnedOn) return 'bg-white/5 text-gray-300 border-gray-800';
    return returnedOn === shopDate ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-blue-500/15 text-blue-300 border-blue-500/30';
  }
  hintOf({ daysAway, returnedOn }: LojafortnitePredictionItem): string {
    return returnedOn ? `Voltou em ${brDate(returnedOn)}. Estava fora há ${daysAway} dias` : `Estava fora há ${daysAway} dias`;
  }
}
