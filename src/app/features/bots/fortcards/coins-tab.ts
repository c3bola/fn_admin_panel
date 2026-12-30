import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsCoin, FortcardsCoinInfo, FortcardsService, FortcardsSource } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { request, toast } from '../../../shared/utils/feedback';
import { CoinNames } from './coin-names';
import { SOURCE_OPTIONS } from './labels';

const TITLES: Record<FortcardsCoin, { title: string; use: string }> = {
  coupon: { title: 'Moeda do /card', use: 'Abre um pacotinho. É a que chega de graça todo dia.' },
  star: { title: 'Moeda do /estrela', use: 'Abre um pacotinho. É ganha ao abrir vários no mesmo dia.' },
  vbuck: { title: 'Moeda da loja', use: 'Compra cards na loja do bot e do site.' },
};
/** As skins do Clube só saem no /clube. */
const PACK_SOURCES = SOURCE_OPTIONS.filter(({ value }) => value !== 'crew');

/** Nome, ícone, imagem e o que cada moeda rende. O bot, o site e a página “Como jogar” seguem o que é salvo aqui. */
@Component({
  selector: 'app-fortcards-coins',
  host: { class: 'block space-y-4' },
  imports: [FormsModule, ImageInputComponent],
  template: `
    <p class="text-sm text-gray-500 max-w-4xl">Como cada moeda se chama, a figura dela e de onde vêm as skins do seu pacotinho. O bot, o site e a página “Como jogar” mudam sozinhos ao salvar. No alto do site, tocar no saldo leva para onde a moeda é usada.</p>
    @if (form(); as coins) {
      <form class="space-y-4" (ngSubmit)="save()">
        <div class="grid xl:grid-cols-3 gap-4 items-start">
          @for (item of coins; track item.coin) {
            <fieldset class="panel p-5 space-y-4"><legend class="sr-only">{{ titles[item.coin].title }}</legend>
              <div><h2 class="panel-title">{{ item.icon }} {{ item.name }}</h2><p class="text-xs text-gray-500 mt-1">{{ titles[item.coin].title }}. {{ titles[item.coin].use }}</p></div>
              <div class="grid grid-cols-2 gap-3">
                <div><label class="field-label" [for]="'co-name-' + item.coin">Nome</label><input [id]="'co-name-' + item.coin" [name]="'name-' + item.coin" class="field" maxlength="30" [ngModel]="item.name" (ngModelChange)="change(item.coin, { name: $event })"></div>
                <div><label class="field-label" [for]="'co-plural-' + item.coin">Plural</label><input [id]="'co-plural-' + item.coin" [name]="'plural-' + item.coin" class="field" maxlength="30" [ngModel]="item.plural" (ngModelChange)="change(item.coin, { plural: $event })"></div></div>
              <div><label class="field-label" [for]="'co-icon-' + item.coin">Ícone (emoji)</label><input [id]="'co-icon-' + item.coin" [name]="'icon-' + item.coin" class="field w-24! text-lg" maxlength="8" [ngModel]="item.icon" (ngModelChange)="change(item.coin, { icon: $event })">
                <p class="text-[11px] text-gray-500 mt-1">Vai nas mensagens do bot. O site também o usa quando ele muda e não há imagem.</p></div>
              <div><span class="field-label">Imagem no site (opcional)</span><app-image-input height="h-28" fit="object-contain p-2" label="Quadrada, com fundo transparente" [url]="item.imageUrl" (urlChange)="change(item.coin, { imageUrl: $event ?? null })"></app-image-input></div>
              <div><label class="field-label" [for]="'co-text-' + item.coin">Descrição (opcional)</label><textarea [id]="'co-text-' + item.coin" [name]="'text-' + item.coin" rows="3" maxlength="300" class="field resize-none" [ngModel]="item.description" (ngModelChange)="change(item.coin, { description: $event })"></textarea>
                <p class="text-[11px] text-gray-500 mt-1">Aparece em “Como jogar”, depois do texto do que ela faz, que é escrito sozinho.</p></div>
              @if (item.coin !== 'vbuck') {
                <div><span class="field-label">O pacotinho traz skins de</span><div class="flex flex-wrap gap-2">@for (source of sources; track source.value) {
                  <button type="button" class="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors" [class]="item.sources.includes(source.value) ? 'border-purple-500 bg-purple-500/20 text-white' : 'border-gray-700 text-gray-400 hover:text-white'" [attr.aria-pressed]="item.sources.includes(source.value)" (click)="toggle(item, source.value)">{{ source.label }}</button> }</div></div>
              }</fieldset>
          }
        </div>
        <div class="flex flex-wrap items-start justify-between gap-4">
          <ul class="text-xs text-gray-400 space-y-1 max-w-3xl list-disc pl-4">
            <li>Mudar a origem vale no próximo pacotinho, no bot e no site. As chances de cada raridade são recalculadas: confira a página Chances.</li>
            <li>Os saldos das pessoas não mudam ao trocar o nome, e os comandos continuam /card e /estrela.</li>
            <li>Um texto que você escreveu em Comandos do bot fica como está: se ele cita o nome antigo, troque lá também.</li>
          </ul>
          <button type="submit" class="btn-primary" [disabled]="saving() || !isChanged()">{{ saving() ? 'Salvando...' : 'Salvar moedas' }}</button></div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }`,
})
export class FortcardsCoinsComponent {
  private readonly api = inject(FortcardsService);
  private readonly names = inject(CoinNames);
  readonly form = linkedSignal<FortcardsCoinInfo[] | null>(() => this.names.list());
  readonly isChanged = computed(() => JSON.stringify(this.form()) !== JSON.stringify(this.names.list()));
  readonly saving = signal(false);
  readonly titles = TITLES;
  readonly sources = PACK_SOURCES;

  change(coin: FortcardsCoin, changes: Partial<FortcardsCoinInfo>) { this.form.update((coins) => coins && coins.map((item) => item.coin === coin ? { ...item, ...changes } : item)); }
  toggle({ coin, sources }: FortcardsCoinInfo, source: FortcardsSource) { this.change(coin, { sources: sources.includes(source) ? sources.filter((item) => item !== source) : [...sources, source] }); }

  async save() {
    const coins = this.form();
    if (!coins || this.saving()) return;
    const incomplete = coins.find(({ name, plural, icon }) => ![name, plural, icon].every((value) => value.trim()));
    if (incomplete) return toast('warning', `Preencha o nome, o plural e o ícone de: ${TITLES[incomplete.coin].title}.`);
    const empty = coins.find(({ coin, sources }) => coin !== 'vbuck' && !sources.length);
    if (empty) return toast('warning', `Escolha de onde vêm as skins de ${empty.name}.`);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsCoins({ coins }), 'Moedas salvas. O bot e o site já usam os nomes novos.');
    this.saving.set(false);
    if (saved) this.names.list.set(saved.coins);
  }
}
