import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FortcardsAutoRelease, FortcardsService, FortcardsSettings } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { request, toast } from '../../../shared/utils/feedback';
import { parseTimes } from './labels';

/** A cota de skins do Clube fica nos planos do Clubinho. O contrato deixa `autoRelease`, a evolução e `signature` opcionais para quem ainda não os conhece; a API sempre responde com eles. */
type Settings = Required<Omit<FortcardsSettings, 'crewPerMonth'>>;
type NumberSetting = Exclude<keyof Settings, 'freeCouponTimes' | 'autoRelease' | 'evolutionEnabled' | 'homeStatsEnabled' | 'signature'>;

const FIELDS: { key: NumberSetting; label: string; hint: string; min: number; max: number }[] = [
  { key: 'startCoupons', label: 'Cupons de boas-vindas', hint: 'Ganhos uma vez, no primeiro contato.', min: 0, max: 100 },
  { key: 'couponLimit', label: 'Limite de cupons', hint: 'Os cupons grátis param de chegar neste saldo.', min: 1, max: 1000 },
  { key: 'couponsPerStar', label: 'Pacotinhos por estrela', hint: 'Quantos abrir no mesmo dia para ganhar uma estrela.', min: 1, max: 100 },
  { key: 'starLimit', label: 'Limite de estrelas', hint: 'Com este saldo, abrir pacotinhos não rende outra estrela.', min: 1, max: 100 },
  { key: 'tradeCards', label: 'Cards por troca', hint: 'O máximo de cada lado numa troca direta.', min: 1, max: 5 },
  { key: 'tradeMinutes', label: 'Prazo da troca (minutos)', hint: 'Tempo para a outra pessoa aceitar.', min: 1, max: 1440 },
  { key: 'offerDays', label: 'Prazo da oferta (dias)', hint: 'Tempo que a oferta vale na vitrine.', min: 1, max: 90 },
  { key: 'evolutionCopies', label: 'Cópias para evoluir', hint: 'Quantas de um estilo viram uma do seguinte. Elas são gastas.', min: 2, max: 50 },
];

@Component({
  selector: 'app-fortcards-settings',
  host: { class: 'block' },
  imports: [FormsModule, RouterLink, ToggleComponent],
  template: `
    @if (form(); as item) {
      <form class="panel p-6 space-y-5" (ngSubmit)="save(item)">
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          @for (field of fields; track field.key) {
            <div><label class="field-label" [for]="'fc-s-' + field.key">{{ field.label }}</label><input [id]="'fc-s-' + field.key" [name]="field.key" type="number" required [min]="field.min" [max]="field.max" class="field" [(ngModel)]="item[field.key]"><p class="text-[11px] text-gray-500 mt-1">{{ field.hint }}</p></div>
          }
          <div class="sm:col-span-2"><label class="field-label" for="fc-s-times">Horários dos cupons grátis (Brasília)</label><input id="fc-s-times" name="times" class="field" placeholder="03:15, 09:15, 15:15, 21:15" [(ngModel)]="times"><p class="text-[11px] text-gray-500 mt-1">Um cupom por horário, separados por vírgula. Vazio desliga os cupons grátis.</p></div>
          <div><label class="field-label" for="fc-s-release">Skins novas do jogo</label><select id="fc-s-release" name="autoRelease" class="field" [(ngModel)]="item.autoRelease">@for (option of releases; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select><p class="text-[11px] text-gray-500 mt-1">O que a atualização diária faz com elas. “Liberar todas” também libera as lançadas que ficaram pendentes.</p></div>
          <div><label class="field-label" for="fc-s-evolution">Evolução das skins</label><select id="fc-s-evolution" name="evolutionEnabled" class="field" [(ngModel)]="item.evolutionEnabled"><option [ngValue]="true">Ligada</option><option [ngValue]="false">Desligada</option></select><p class="text-[11px] text-gray-500 mt-1">Vale para skins que têm estilos no jogo. Desligar esconde a evolução, sem apagar o que já foi liberado.</p></div>
          <div><span class="field-label">Números na página inicial do site</span><span class="flex items-center gap-3 min-h-10 text-sm text-gray-300"><app-toggle label="Mostrar os números na página inicial" [checked]="item.homeStatsEnabled" (checkedChange)="form.set({ ...item, homeStatsEnabled: $event })" /> {{ item.homeStatsEnabled ? 'Aparecem' : 'Ocultos' }}</span><p class="text-[11px] text-gray-500 mt-1">Total de cards, de colecionadores e de trocas feitas, abaixo dos botões.</p></div>
          <div class="sm:col-span-2 lg:col-span-3"><label class="field-label" for="fc-s-signature">Assinatura do card</label><input id="fc-s-signature" name="signature" maxlength="80" class="field" [(ngModel)]="item.signature"><p class="text-[11px] text-gray-500 mt-1">Texto do rodapé de todos os cards. Vazio tira a assinatura. As imagens já enviadas são desenhadas de novo no próximo pedido.</p></div>
        </div>
        <p class="text-xs text-gray-400">A quantidade de skins do Clube por mês é definida em cada plano, em <a routerLink="/vip/planos" class="text-purple-400 underline">Clubinho (VIPs) &gt; Planos</a>.</p>
        <div class="flex justify-end"><button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar ajustes' }}</button></div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }`,
})
export class FortcardsSettingsComponent {
  private readonly api = inject(FortcardsService);
  readonly form = signal<Settings | null>(null);
  readonly saving = signal(false);
  readonly fields = FIELDS;
  readonly releases: { value: FortcardsAutoRelease; label: string }[] = [
    { value: 'all', label: 'Liberar todas' }, { value: 'crew', label: 'Só as do Clube do Fortnite' }, { value: 'none', label: 'Deixar todas pendentes' }];
  times = '';

  constructor() { void request(this.api.getFortcardsSettings()).then((settings) => settings && this.show(settings)); }

  private show(settings: FortcardsSettings) {
    this.times = settings.freeCouponTimes.join(', ');
    this.form.set({ ...settings, autoRelease: settings.autoRelease ?? 'all', evolutionEnabled: settings.evolutionEnabled ?? true, evolutionCopies: settings.evolutionCopies ?? 4, homeStatsEnabled: settings.homeStatsEnabled ?? false, signature: settings.signature ?? '' });
  }

  async save(item: Settings) {
    const freeCouponTimes = parseTimes(this.times);
    if (!freeCouponTimes) return toast('warning', 'Escreva os horários como 09:15, separados por vírgula.');
    const wrong = FIELDS.find(({ key, min, max }) => !Number.isInteger(item[key]) || item[key] < min || item[key] > max);
    if (wrong) return toast('warning', `${wrong.label}: use de ${wrong.min} a ${wrong.max}.`);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsSettings({ ...item, freeCouponTimes }), 'Ajustes salvos.');
    this.saving.set(false);
    if (saved) this.show(saved);
  }
}
