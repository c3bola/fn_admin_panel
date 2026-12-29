import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { LucideDynamicIcon, LucidePlay as Play } from '@lucide/angular';
import { environment } from '../../../environments/environment';
import { FortcardsEffect, FortcardsPackAnimation, FortcardsService } from '../../core/api/generated';
import { ToggleComponent } from '../../shared/ui/toggle';
import { request } from '../../shared/utils/feedback';
import { CONTROLS, DEFAULT_PACK, DELIVERIES, LAYOUTS, PACKS, packPreviewUrl, Timing, valueText } from './packs';

/** O pacotinho que o site rasga antes de mostrar o card do cupom ou da estrela. */
@Component({
  selector: 'app-fortcards-pack-animation',
  host: { class: 'block' },
  imports: [FormsModule, LucideDynamicIcon, ToggleComponent],
  template: `
    @if (form(); as item) {
      <section class="grid xl:grid-cols-2 gap-6 items-start" aria-labelledby="pack-title">
        <form class="panel p-5 space-y-5" (ngSubmit)="save()">
          <div class="flex items-center justify-between gap-3"><h2 id="pack-title" class="panel-title">Abertura do pacotinho</h2>
            <span class="flex items-center gap-2 text-xs text-gray-400">{{ item.isEnabled ? 'Ligada' : 'Desligada' }} <app-toggle label="Animação do pacotinho" [checked]="item.isEnabled" (checkedChange)="change({ isEnabled: $event })" /></span></div>
          <p class="text-xs text-gray-500">Ao usar um cupom ou uma estrela, o pacotinho sobe, para no centro e sacode. Ele se rasga quando a pessoa toca ou quando a espera acaba; aí os cards saem de dentro dele, o efeito começa e o pacotinho cai. Desligada, os cards aparecem direto. Cada pessoa também pode desligar a animação para si, nas configurações do site.</p>
          <div class="grid sm:grid-cols-2 gap-4">
            @for (coin of coins; track coin.key) {
              <div><label class="field-label" [for]="'pk-' + coin.key">{{ coin.label }}</label>
                <select [id]="'pk-' + coin.key" [name]="coin.key" class="field" [ngModel]="item[coin.key]" (ngModelChange)="pick(coin.key, $event)"><option value="random">Sorteado a cada abertura</option>@for (pack of packs; track pack.code) { <option [value]="pack.code">{{ pack.label }}</option> }</select></div> }
            @for (control of controls; track control.key) {
              <div><label class="field-label" [for]="'pk-' + control.key">{{ control.label }}: {{ text(item[control.key], control.isTime) }}</label>
                <input [id]="'pk-' + control.key" [name]="control.key" type="range" class="w-full accent-purple-500" [min]="control.min" [max]="control.max" [step]="control.step" [ngModel]="item[control.key]" (ngModelChange)="set(control.key, +$event)"></div> }
          </div>
          <fieldset class="space-y-4 rounded-xl border border-gray-800 p-4"><legend class="field-label px-1 !mb-0">Quando vem mais de um card</legend>
            <div><label class="field-label" for="pk-layout">Como os cards aparecem</label><select id="pk-layout" name="layout" class="field" [ngModel]="item.layout" (ngModelChange)="change({ layout: $event })">@for (layout of layouts; track layout.code) { <option [value]="layout.code">{{ layout.label }}</option> }</select></div>
            <div class="grid sm:grid-cols-2 gap-4">
              <div><label class="field-label" for="pk-bonus">Texto do bônus</label><input id="pk-bonus" name="bonusText" class="field" maxlength="40" [ngModel]="item.bonusText" (ngModelChange)="change({ bonusText: $event })"></div>
              <div><label class="field-label" for="pk-max">Texto do máximo</label><input id="pk-max" name="maxBonusText" class="field" maxlength="40" [ngModel]="item.maxBonusText" (ngModelChange)="change({ maxBonusText: $event })"></div></div>
            <p class="text-[11px] text-gray-500">Num sorteio de 1 a 6: com 1 card não há texto, de 2 a 5 aparece o do bônus e com 6, o do máximo. Quantidade fixa mostra o do bônus. Em branco, o texto não aparece. Vale também com a animação desligada. Quantos cards vêm é definido em Coleção &gt; Cards por pacotinho.</p></fieldset>
          <div class="flex flex-wrap justify-end gap-2"><button type="button" class="btn-ghost mr-auto" (click)="reset()">Animação padrão</button>
            <button type="submit" class="btn-primary" [disabled]="saving() || !hasUnsavedChanges()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
        </form>
        <div class="panel overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><h2 class="panel-title">Prévia no site</h2>
            <span class="flex flex-wrap gap-2"><select class="field w-auto!" aria-label="Quantos cards na prévia" [ngModel]="count()" (ngModelChange)="count.set(+$event)">@for (option of deliveries; track option.count) { <option [value]="option.count">{{ option.label }}</option> }</select>@for (coin of coins; track coin.key) { <button type="button" class="btn-ghost" [attr.aria-label]="'Tocar com ' + coin.play" (click)="play(coin.key)"><svg [lucideIcon]="Play" class="h-4 w-4"></svg> {{ coin.play }}</button> }</span></div>
          <iframe [src]="frame()" title="Prévia do pacotinho no site" class="block w-full h-[600px] border-0 bg-[#0f1313]"></iframe>
        </div>
      </section>
    }`,
})
export class PackAnimationComponent {
  /** Efeito de card novo, para a prévia terminar como no site. */
  readonly effect = input<FortcardsEffect>();
  private readonly api = inject(FortcardsService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly form = signal<Required<FortcardsPackAnimation> | null>(null);
  private readonly saved = signal('');
  readonly saving = signal(false);
  private readonly shown = signal<{ coin: Coin; run: number }>({ coin: 'couponDesign', run: 0 });
  private readonly preview = computed(() => {
    const { coin, run } = this.shown();
    const form = this.form() ?? DEFAULT_PACK;
    return packPreviewUrl(environment.fortcardsUrl, form, form[coin], this.effect(), run, this.count());
  });
  readonly frame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.preview()));

  readonly coins: { key: Coin; label: string; play: string }[] = [{ key: 'couponDesign', label: 'Pacotinho do cupom', play: 'Cupom' }, { key: 'starDesign', label: 'Pacotinho da estrela', play: 'Estrela' }];
  readonly packs = PACKS;
  readonly layouts = LAYOUTS;
  readonly deliveries = DELIVERIES;
  readonly count = signal(1);
  readonly controls = CONTROLS;
  readonly text = valueText;
  readonly Play = Play;

  constructor() { void request(this.api.getFortcardsPackAnimation()).then((data) => data && this.open(data)); }

  hasUnsavedChanges(): boolean { return this.form() !== null && JSON.stringify(this.form()) !== this.saved(); }
  change(changes: Partial<FortcardsPackAnimation>) { this.form.update((form) => form && { ...form, ...changes }); }
  set(key: Timing, value: number) { this.change({ [key]: value }); }
  pick(coin: Coin, design: FortcardsPackAnimation[Coin]) { this.change({ [coin]: design }); this.play(coin); }
  play(coin: Coin) { this.shown.update(({ run }) => ({ coin, run: run + 1 })); }
  /** Só preenche o formulário; vale depois de salvar. */
  reset() { this.form.set({ ...DEFAULT_PACK }); this.play(this.shown().coin); }

  async save() {
    const form = this.form();
    if (!form || this.saving()) return;
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsPackAnimation(form), 'Animação salva.');
    this.saving.set(false);
    if (saved) this.open(saved);
  }

  /** Na ordem de `DEFAULT_PACK`, para comparar o que mudou. */
  private open(data: FortcardsPackAnimation) {
    this.form.set({ ...DEFAULT_PACK, ...data });
    this.saved.set(JSON.stringify(this.form()));
  }
}

type Coin = 'couponDesign' | 'starDesign';
