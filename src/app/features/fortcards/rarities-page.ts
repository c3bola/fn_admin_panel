import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucideRotateCcw as Reset } from '@lucide/angular';
import { FortcardsRarity, FortcardsRarityStyle, FortcardsService } from '../../core/api/generated';
import { ImageInputComponent } from '../../shared/ui/image-input';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { confirmAction, request } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';
import { RARITY_ARTS, RARITY_COLORS, sameStyle } from './rarities';

/** Como cada raridade do jogo aparece nos cards do bot e do site. */
@Component({
  selector: 'app-fortcards-rarities-page',
  imports: [AssetUrlPipe, DecimalPipe, FormsModule, ImageInputComponent, LucideDynamicIcon, PageHeaderComponent],
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="FortCards" page="Raridades"></app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">Nome, selo, ícone, cores e artes de cada raridade nos cards do bot e do site. As 15 raridades são as do jogo e não podem ser criadas nem excluídas. Para mudar a raridade de um card, abra a página Cards da coleção.</p>

      @if (rarities(); as all) {
        <div class="grid lg:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
          <ul class="panel divide-y divide-gray-800/60 max-h-[760px] overflow-y-auto custom-scrollbar" aria-label="Raridades">
            @for (rarity of all; track rarity.key) {
              <li><button type="button" class="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors" [class.bg-white/10]="rarity.key === selectedKey()" [attr.aria-pressed]="rarity.key === selectedKey()" (click)="select(rarity)">
                <i class="h-8 w-8 rounded-lg shrink-0 border border-black/40" [style.background]="'linear-gradient(135deg, ' + rarity.style.glow + ', ' + rarity.style.base + ' 60%, ' + rarity.style.deep + ')'"></i>
                <span class="min-w-0"><b class="block text-sm text-gray-100 truncate">{{ rarity.style.icon }} {{ rarity.style.name }}</b>
                  <span class="block text-[11px] text-gray-500">{{ rarity.cards | number: '1.0-0' : 'pt-BR' }} {{ rarity.cards === 1 ? 'card' : 'cards' }}@if (rarity.isCustomized) { · <span class="text-purple-300">editada</span> }</span></span>
              </button></li>
            }
          </ul>

          @if (form(); as item) {
            <div class="grid xl:grid-cols-[minmax(0,1fr)_280px] gap-6 items-start">
              <form class="panel p-5 space-y-5" (ngSubmit)="save()">
                <div><h2 class="panel-title">{{ selected()!.defaults.name }}</h2>
                  <p class="text-xs text-gray-500 mt-1">{{ selected()!.availableCards | number: '1.0-0' : 'pt-BR' }} disponíveis nos pacotinhos, {{ selected()!.customCards | number: '1.0-0' : 'pt-BR' }} com a raridade escolhida no painel.</p></div>
                <div class="grid sm:grid-cols-[minmax(0,1fr)_150px_90px] gap-4">
                  <div><label class="field-label" for="ra-name">Nome</label><input id="ra-name" name="name" class="field" maxlength="40" required [ngModel]="item.name" (ngModelChange)="change({ name: $event })"></div>
                  <div><label class="field-label" for="ra-seal">Texto do selo</label><input id="ra-seal" name="seal" class="field" maxlength="14" required [ngModel]="item.seal" (ngModelChange)="change({ seal: $event })"></div>
                  <div><label class="field-label" for="ra-icon">Ícone</label><input id="ra-icon" name="icon" class="field text-center" maxlength="16" required [ngModel]="item.icon" (ngModelChange)="change({ icon: $event })"></div>
                </div>
                <p class="text-[11px] text-gray-500">O ícone é o emoji das listas do bot. As skins do Clube mostram “CLUBE” no selo, qualquer que seja a raridade.</p>
                <fieldset><legend class="field-label">Cores</legend>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">@for (color of colors; track color.field) {
                    <label class="flex items-center gap-2 text-xs text-gray-400"><input type="color" class="h-9 w-11 rounded-lg border border-gray-700 bg-transparent cursor-pointer" [value]="item[color.field]" (input)="set(color.field, $any($event.target).value)"> {{ color.label }}</label> }</div>
                  <p class="text-[11px] text-gray-500 mt-2">Valem no desenho do site e nos modelos Medalha, Pôster e nos traços do Órbita. Uma cor que alguém mudou no Editor Fabric continua como está lá.</p></fieldset>
                <fieldset><legend class="field-label">Artes (822 × 1122)</legend>
                  <div class="grid sm:grid-cols-3 gap-4">@for (art of arts; track art.field) {
                    <div><span class="block text-xs text-gray-400 mb-1">{{ art.label }}</span>
                      <app-image-input height="h-44" fit="object-contain" [url]="item[art.field]" [clearable]="item[art.field] !== selected()!.defaults[art.field]" (urlChange)="set(art.field, $event || selected()!.defaults[art.field])"></app-image-input></div> }</div>
                  <p class="text-[11px] text-gray-500 mt-2">Usadas pelo modelo clássico, pelo Órbita (só o fundo) e pela imagem das trocas. A lixeira volta à arte original.</p></fieldset>
                <div class="flex flex-wrap justify-end gap-2">
                  @if (selected()!.isCustomized) { <button type="button" class="btn-ghost mr-auto" [disabled]="saving()" (click)="reset()"><svg [lucideIcon]="Reset" class="h-4 w-4"></svg> Voltar ao original</button> }
                  <button type="submit" class="btn-primary" [disabled]="saving() || !hasUnsavedChanges() || !item.name.trim() || !item.seal.trim() || !item.icon.trim()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
              </form>

              <div class="panel p-5 grid grid-cols-2 xl:grid-cols-1 gap-5" aria-label="Prévia">
                <figure class="space-y-2"><div class="relative aspect-[822/1122] rounded-xl overflow-hidden border-4" [style.border-color]="item.line" [style.background]="'radial-gradient(circle at 50% 37%, ' + item.glow + ', ' + item.base + ' 55%, ' + item.deep + ')'">
                    <span class="absolute top-[6%] left-[6%] h-14 w-14 rounded-full border-2 flex items-center justify-center text-center text-[8px] font-bold text-white -rotate-6" [style.background]="item.deep" [style.border-color]="item.line">{{ item.seal }}</span>
                    <span class="absolute inset-x-[5%] bottom-[4%] h-[30%] rounded-lg border p-2 text-xs font-bold text-white" [style.background]="item.deep" [style.border-color]="item.line">{{ item.name }}</span></div>
                  <figcaption class="text-[11px] text-gray-500 text-center">Cores</figcaption></figure>
                <figure class="space-y-2"><div class="relative aspect-[822/1122] rounded-xl overflow-hidden bg-[#06040e]">
                    <img [src]="item.backgroundUrl | assetUrl" alt="" class="absolute inset-0 h-full w-full object-cover"><img [src]="item.gradientUrl | assetUrl" alt="" class="absolute inset-0 h-full w-full"><img [src]="item.frameUrl | assetUrl" alt="" class="absolute inset-0 h-full w-full"></div>
                  <figcaption class="text-[11px] text-gray-500 text-center">Artes do modelo clássico</figcaption></figure>
              </div>
            </div>
          }
        </div>
      } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar as raridades.' }}</p> }
    </div>`,
})
export class RaritiesPageComponent {
  private readonly api = inject(FortcardsService);
  readonly rarities = signal<FortcardsRarity[] | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly selectedKey = signal<FortcardsRarity['key'] | null>(null);
  readonly form = signal<FortcardsRarityStyle | null>(null);
  readonly selected = computed(() => this.rarities()?.find((rarity) => rarity.key === this.selectedKey()));
  readonly colors = RARITY_COLORS;
  readonly arts = RARITY_ARTS;
  readonly Reset = Reset;

  constructor() {
    void request(this.api.listFortcardsRarities()).then((rarities) => {
      this.loading.set(false);
      if (!rarities) return;
      this.rarities.set(rarities);
      if (rarities[0]) this.open(rarities[0]);
    });
  }

  /** Sem devolver `false`: o Angular entenderia como um pedido para segurar a página, mesmo sem mudanças. */
  warnUnsaved(event: Event): void { if (this.hasUnsavedChanges()) event.preventDefault(); }
  hasUnsavedChanges(): boolean {
    const [form, rarity] = [this.form(), this.selected()];
    return Boolean(form && rarity && !sameStyle(form, rarity.style));
  }

  change(changes: Partial<FortcardsRarityStyle>) { this.form.update((form) => form && { ...form, ...changes }); }

  set(field: keyof FortcardsRarityStyle, value: string) { this.change({ [field]: value }); }

  private open(rarity: FortcardsRarity) {
    this.selectedKey.set(rarity.key);
    this.form.set({ ...rarity.style });
  }

  async select(rarity: FortcardsRarity) {
    if (rarity.key === this.selectedKey()) return;
    if (this.hasUnsavedChanges() && !await confirmAction('Descartar as mudanças?', 'O que você mudou nesta raridade ainda não foi salvo.', 'Descartar')) return;
    this.open(rarity);
  }

  async save() {
    const [form, key] = [this.form(), this.selectedKey()];
    if (!form || !key || this.saving()) return;
    this.saving.set(true);
    this.replace(await request(this.api.updateFortcardsRarity(key, form), 'Raridade salva. As imagens mudam aos poucos.'));
  }

  async reset() {
    const rarity = this.selected();
    if (!rarity || !await confirmAction('Voltar ao original?', `${rarity.style.name} volta ao nome, às cores e às artes que vieram com o sistema. Os cards continuam nela.`, 'Voltar')) return;
    this.saving.set(true);
    this.replace(await request(this.api.resetFortcardsRarity(rarity.key), 'Raridade de volta ao original.'));
  }

  private replace(rarity: FortcardsRarity | undefined | null) {
    this.saving.set(false);
    if (!rarity) return;
    this.rarities.update((all) => all && all.map((item) => item.key === rarity.key ? rarity : item));
    this.open(rarity);
  }
}
