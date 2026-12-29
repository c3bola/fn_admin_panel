import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideArrowLeft as Left, LucideArrowRight as Right, LucideDynamicIcon, LucidePlus as Plus, LucideTrash2 as Trash } from '@lucide/angular';
import { FortcardsHomeCard, FortcardsService, FortcardsSiteMenu, FortcardsSiteOptions } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { PickedCard, StoryCardPickerComponent } from '../../fortcards/card-picker';
import { MenuLinksComponent } from './menu-links';
import { LinkRuler } from './link-ruler';
import { NavPreviewComponent } from './nav-preview';
import { DEFAULT_DRAWER, MAX_BOTTOM, MAX_DRAWER, MAX_SIDE, MAX_TOP, menuError, moved, overflowWarning } from './site-menu';

const MAX_HOME_CARDS = 3;

/** Os cards da abertura e os menus, no computador e no celular, do site fortcards.me. */
@Component({
  selector: 'app-fortcards-site',
  host: { class: 'block' },
  imports: [AssetUrlPipe, FormsModule, LucideDynamicIcon, MenuLinksComponent, NavPreviewComponent, StoryCardPickerComponent, ToggleComponent],
  template: `
    @if (menu(); as current) {
      <form class="space-y-6" (ngSubmit)="save()">
        <section class="panel p-5 space-y-4" aria-labelledby="st-home"><div><h2 id="st-home" class="panel-title">Cards da página inicial</h2><p class="text-xs text-gray-500 mt-1">Os três do leque da abertura, da esquerda para a direita. Um lugar vazio é preenchido com um dos cards mais novos.</p></div>
          <ul class="flex flex-wrap gap-4">
            @for (card of cards(); track card.id) {
              <li class="w-40 rounded-xl border border-gray-800 p-3 space-y-2 text-center">
                @if (card.imageUrl) { <img [src]="card.imageUrl | assetUrl" alt="" class="h-28 w-full object-contain" loading="lazy"> } @else { <span class="h-28 grid place-items-center text-xs text-gray-600">Sem imagem</span> }
                <b class="block text-xs text-gray-100 truncate" [title]="card.name">#{{ card.id }} {{ card.name }}</b>
                @if (!card.isAvailable) { <p class="text-[11px] text-amber-400">Fora dos pacotinhos: o site mostra outro no lugar.</p> }
                <span class="flex justify-center"><button type="button" class="p-1.5 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$first" [attr.aria-label]="'Mover ' + card.name + ' para a esquerda'" (click)="move($index, -1)"><svg [lucideIcon]="Left" class="h-4 w-4"></svg></button>
                  <button type="button" class="p-1.5 text-gray-400 hover:text-red-400" [attr.aria-label]="'Tirar ' + card.name" (click)="remove(card.id)"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg></button>
                  <button type="button" class="p-1.5 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$last" [attr.aria-label]="'Mover ' + card.name + ' para a direita'" (click)="move($index, 1)"><svg [lucideIcon]="Right" class="h-4 w-4"></svg></button></span></li>
            }
            @if (cards().length < maxCards) { <li><button type="button" class="w-40 h-full min-h-44 rounded-xl border-2 border-dashed border-gray-700 hover:border-purple-500 text-xs text-gray-500 hover:text-purple-400 flex flex-col items-center justify-center gap-2" (click)="picking.set(true)"><svg [lucideIcon]="Plus" class="h-5 w-5"></svg> Escolher card</button></li> }
          </ul></section>

        <section class="panel p-5 space-y-4" aria-labelledby="st-preview"><div><h2 id="st-preview" class="panel-title">Prévia dos menus</h2><p class="text-xs text-gray-500 mt-1">Muda junto com as listas abaixo. No site, só depois de salvar.</p></div>
          <app-nav-preview [menu]="current" /></section>

        <div class="grid xl:grid-cols-2 gap-6 items-start">
          <section class="panel p-5 space-y-4" aria-labelledby="st-top"><div><h2 id="st-top" class="panel-title">Menu superior, no computador</h2><p class="text-xs text-gray-500 mt-1">Até {{ maxTop }} links, da esquerda para a direita, só com o nome.</p></div>
            <div aria-live="polite">@if (warning(); as text) { <p class="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">{{ text }}</p> }</div>
            <app-menu-links id="top" [limit]="maxTop" [items]="current.top" (itemsChange)="change({ top: $event })" /></section>
          <section class="panel p-5 space-y-4" aria-labelledby="st-side"><div><h2 id="st-side" class="panel-title">Barra lateral, no computador</h2><p class="text-xs text-gray-500 mt-1">Até {{ maxSide }} links, de cima para baixo, só com o ícone; o nome aparece com o mouse em cima. Se faltar altura, a barra rola.</p></div>
            <app-menu-links id="side" [limit]="maxSide" [items]="current.side" (itemsChange)="change({ side: $event })" /></section>
          <section class="panel p-5 space-y-4" aria-labelledby="st-bottom"><div><h2 id="st-bottom" class="panel-title">Barra de baixo, no celular</h2><p class="text-xs text-gray-500 mt-1">De 2 a {{ maxBottom }} links, da esquerda para a direita. Nomes curtos cabem melhor. Um endereço https:// abre em outra aba.</p></div>
            <app-menu-links id="bottom" [limit]="maxBottom" [items]="current.bottom" (itemsChange)="change({ bottom: $event })" /></section>
          <section class="panel p-5 space-y-4" aria-labelledby="st-drawer">
            <div class="flex items-start justify-between gap-3"><div><h2 id="st-drawer" class="panel-title">Menu lateral, no celular</h2><p class="text-xs text-gray-500 mt-1">Ligado, o botão “Menu” aparece no fim da barra e abre esta lista, sem mudar os links dela. Organize, renomeie ou tire os que já estão aqui, e adicione outros endereços. Desligado, a lista fica guardada.</p></div>
              <app-toggle label="Menu lateral" [checked]="current.isDrawerEnabled" (checkedChange)="turnDrawer($event)" /></div>
            <app-menu-links id="drawer" [limit]="maxDrawer" [items]="current.drawer" (itemsChange)="change({ drawer: $event })" /></section>
        </div>
        <div class="flex justify-end"><button type="submit" class="btn-primary" [disabled]="saving() || !isChanged()">{{ saving() ? 'Salvando...' : 'Salvar o site' }}</button></div>
      </form>
      @if (picking()) { <app-story-card-picker heading="Card da página inicial" [single]="true" (picked)="add($event)" (closed)="picking.set(false)"></app-story-card-picker> }
    } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }`,
})
export class FortcardsSiteComponent {
  private readonly api = inject(FortcardsService);
  readonly cards = signal<FortcardsHomeCard[]>([]);
  readonly menu = signal<FortcardsSiteMenu | null>(null);
  private readonly saved = signal('');
  private readonly input = computed(() => ({ homeCards: this.cards().map(({ id }) => id), menu: this.menu()! }));
  readonly isChanged = computed(() => JSON.stringify(this.input()) !== this.saved());
  readonly picking = signal(false);
  readonly saving = signal(false);
  private readonly ruler = inject(LinkRuler);
  readonly warning = computed(() => { const top = this.menu()?.top ?? []; return overflowWarning(top, this.ruler.widths(top.map(({ label }) => label))); });
  readonly maxTop = MAX_TOP;
  readonly maxSide = MAX_SIDE;
  readonly maxCards = MAX_HOME_CARDS;
  readonly maxBottom = MAX_BOTTOM;
  readonly maxDrawer = MAX_DRAWER;
  readonly Left = Left;
  readonly Plus = Plus;
  readonly Right = Right;
  readonly Trash = Trash;

  constructor() { void request(this.api.getFortcardsSiteOptions()).then((options) => options && this.show(options)); }

  private show({ homeCards, menu }: FortcardsSiteOptions) {
    this.cards.set(homeCards);
    this.menu.set(menu);
    this.saved.set(JSON.stringify(this.input()));
  }

  change(changes: Partial<FortcardsSiteMenu>) { this.menu.update((menu) => menu && { ...menu, ...changes }); }
  turnDrawer(isDrawerEnabled: boolean) { this.change({ isDrawerEnabled, ...(isDrawerEnabled && !this.menu()!.drawer.length ? { drawer: DEFAULT_DRAWER } : {}) }); }
  move(index: number, step: -1 | 1) { this.cards.update((cards) => moved(cards, index, step)); }
  remove(id: number) { this.cards.update((cards) => cards.filter((card) => card.id !== id)); }
  add([card]: PickedCard[]) {
    this.picking.set(false);
    if (this.cards().some(({ id }) => id === card.id)) return toast('warning', `${card.name} já está na página inicial.`);
    this.cards.update((cards) => [...cards, { id: card.id, name: card.name, imageUrl: card.imageUrl, isAvailable: card.isAvailable }]);
  }

  async save() {
    const error = menuError(this.menu()!);
    if (error) return toast('warning', error);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsSiteOptions(this.input()), 'Site salvo. Quem já está com ele aberto vê ao recarregar.');
    this.saving.set(false);
    if (saved) this.show(saved);
  }
}
