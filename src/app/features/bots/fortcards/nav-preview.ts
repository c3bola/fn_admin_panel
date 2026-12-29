import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import {
  LucideArrowLeftRight, LucideBell, LucideBookImage, LucideBookOpen, LucideCircleQuestionMark, LucideCrown, LucideDna, LucideDynamicIcon, LucideGem, LucideGift, LucideHeart, LucideHouse, LucideIcon, LucideInfo, LucideLayoutGrid,
  LucideLink, LucideListChecks, LucideMenu, LucidePackage, LucideRepeat, LucideSend, LucideSettings, LucideShoppingBag, LucideStar, LucideTicket, LucideTrophy, LucideUsers, LucideX,
} from '@lucide/angular';
import { FortcardsMenuIcon, FortcardsSiteMenu } from '../../../core/api/generated';
import { LinkRuler } from './link-ruler';
import { navSpace, Screen, SCREENS, splitTop } from './site-menu';

/** Os mesmos ícones do site (`layout/navigation.ts`). */
const ICONS: Record<FortcardsMenuIcon, LucideIcon> = {
  home: LucideHouse, cards: LucideLayoutGrid, book: LucideBookOpen, album: LucideBookImage, shop: LucideShoppingBag, trades: LucideArrowLeftRight, repeat: LucideRepeat, users: LucideUsers,
  trophy: LucideTrophy, help: LucideCircleQuestionMark, package: LucidePackage, evolution: LucideDna, quests: LucideListChecks, bell: LucideBell, settings: LucideSettings, heart: LucideHeart,
  star: LucideStar, ticket: LucideTicket, gem: LucideGem, gift: LucideGift, crown: LucideCrown, info: LucideInfo, send: LucideSend, link: LucideLink,
};
const HEIGHT = { desktop: 720, phone: 700 };

/** Os menus do site como ficam em cada tela, com o que ainda não foi salvo. É um desenho: os links não abrem nada. */
@Component({
  selector: 'app-nav-preview',
  host: { class: 'block space-y-3' },
  imports: [LucideDynamicIcon],
  template: `
    <div class="flex flex-wrap gap-2" role="group" aria-label="Tela da prévia">@for (item of screens; track item.id) {
      <button type="button" class="rounded-lg border px-3 py-1.5 text-xs" [class]="screen().id === item.id ? 'border-purple-500 text-white bg-purple-500/15' : 'border-gray-700 text-gray-400 hover:text-white'" [attr.aria-pressed]="screen().id === item.id" (click)="screen.set(item)">{{ item.label }} <span class="opacity-60">{{ item.width }}px</span></button> }</div>
    <div #frame class="frame" [style.height.px]="height() * scale()">
      <div class="site" [class.phone]="isPhone()" [style.width.px]="screen().width" [style.height.px]="height()" [style.scale]="scale()">
        @if (!isPhone()) {
          <div class="rail"><i class="mark">FC</i>
            @if (split().extra.length) { <button type="button" [attr.aria-expanded]="isOpen()" aria-label="Mais páginas" (click)="isOpen.set(!isOpen())"><svg [lucideIcon]="Menu"></svg></button> }
            @for (item of menu().side; track $index) { <span [title]="item.label"><svg [lucideIcon]="icons[item.icon]"></svg></span> }</div>
          <div class="bar"><b class="logo"><i class="mark"></i>FORT<em>CARDS</em></b>
            <div class="links">@for (item of split().shown; track $index) { <span>{{ item.label }}</span> }</div>
            <div class="wallet"><i></i>12<i></i>1<i></i>2.400</div><svg class="bell" [lucideIcon]="icons.bell"></svg><i class="me"></i></div>
        } @else {
          <div class="bar"><i class="mark"></i><div class="wallet"><i></i>12<i></i>1<i></i>2.400</div><i class="me"></i></div>
          <div class="bottom">@for (item of menu().bottom; track $index) { <span><svg [lucideIcon]="icons[item.icon]"></svg><small>{{ item.label }}</small></span> }
            @if (hasDrawer()) { <button type="button" [attr.aria-expanded]="isOpen()" (click)="isOpen.set(!isOpen())"><svg [lucideIcon]="Menu"></svg><small>Menu</small></button> }</div>
        }
        <div class="body"><i></i><i></i><i></i></div>
        @if (isOpen() && drawer().length) { <div class="shade" (click)="isOpen.set(false)"></div>
          <div class="drawer"><p><b>Menu</b><button type="button" aria-label="Fechar o menu" (click)="isOpen.set(false)"><svg [lucideIcon]="X"></svg></button></p>@for (item of drawer(); track $index) { <span><svg [lucideIcon]="icons[item.icon]"></svg>{{ item.label }}</span> }</div> }
      </div>
    </div>
    <p class="text-xs text-gray-500">{{ summary() }}</p>`,
  styles: `
    .frame { width: 100%; overflow: hidden; border-radius: 12px; border: 1px solid #2e3838; background: #0f1313; }
    .site { position: relative; transform-origin: 0 0; overflow: hidden; background: #0f1313; color: #fff; font: 600 14px Poppins, sans-serif; } .site.phone { margin-inline: auto; transform-origin: 50% 0; }
    svg { width: 22px; height: 22px; flex: none; } button { cursor: pointer; } i { display: block; font-style: normal; } .mark { display: grid; place-items: center; width: 42px; height: 42px; flex: none; border-radius: 10px; background: linear-gradient(90deg, #00e1e6, #00ffb4); color: #06211f; }
    .rail { position: absolute; inset: 0 auto 0 0; width: 88px; display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 28px 0; background: #1a2020; overflow-y: auto; scrollbar-width: none; } .rail .mark { width: 52px; height: 52px; margin-bottom: 18px; }
    .rail span, .rail button { display: grid; place-items: center; flex: none; width: 50px; height: 50px; border-radius: 10px; background: #232b2b; color: #a9b8b6; } .rail button { color: #3df2d6; outline: 2px solid #00e1d4; }
    .bar { position: absolute; top: 26px; left: calc(88px + (100% - 88px) / 2); translate: -50%; width: min(100% - 143px, 1240px); display: flex; align-items: center; gap: 22px; min-height: 78px; padding: 12px 24px; border-radius: 10px; background: #1a2020; outline: 1px solid #465655; outline-offset: 7px; }
    .phone .bar { top: 14px; left: 50%; width: calc(100% - 28px); min-height: 60px; padding: 8px 14px; gap: 12px; outline: none; } .phone .wallet { margin-left: auto; }
    .logo { display: flex; align-items: center; gap: 10px; font-size: 20px; } .logo em { margin-left: -10px; font-style: normal; color: #3df2d6; } .links { flex: 1; min-width: 0; display: flex; justify-content: flex-end; gap: 26px; white-space: nowrap; }
    .wallet { display: flex; align-items: center; gap: 7px; } .wallet i { width: 20px; height: 20px; margin-left: 7px; border-radius: 50%; background: #3df2d6; } .bell { color: #a9b8b6; } .me { width: 42px; height: 42px; flex: none; border-radius: 50%; background: #465655; }
    .body { position: absolute; inset: 160px 60px 90px 148px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; } .phone .body { inset: 100px 20px 90px; grid-template-columns: 1fr; } .body i { border-radius: 15px; background: #141919; border: 1px solid #2e3838; }
    .bottom { position: absolute; inset: auto 0 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); background: #1a2020; border-top: 1px solid #465655; } .bottom > * { display: grid; justify-items: center; gap: 2px; padding: 10px 2px 8px; color: #a9b8b6; font: inherit; } .bottom small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
    .shade { position: absolute; inset: 0; background: rgb(9 13 13 / 86%); } .drawer { position: absolute; inset: 0 auto 0 0; width: 310px; display: flex; flex-direction: column; gap: 4px; padding: 14px; background: #1a2020; border-right: 1px solid #465655; overflow-y: auto; } .phone .drawer { inset: 0 0 0 auto; border-right: 0; border-left: 1px solid #465655; }
    .drawer p { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; font-size: 18px; } .drawer span { display: flex; align-items: center; gap: 14px; min-height: 50px; padding: 8px 12px; } .drawer span svg { color: #3df2d6; }`,
})
export class NavPreviewComponent {
  readonly menu = input.required<FortcardsSiteMenu>();
  private readonly ruler = inject(LinkRuler);
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly room = signal(0);
  readonly screens = SCREENS;
  readonly screen = signal<Screen>(SCREENS[1]);
  readonly isPhone = computed(() => this.screen().id === 'phone');
  readonly height = computed(() => this.isPhone() ? HEIGHT.phone : HEIGHT.desktop);
  readonly scale = computed(() => this.isPhone() ? 0.8 : this.room() / this.screen().width);
  readonly split = computed(() => splitTop(this.menu().top, this.ruler.widths(this.menu().top.map(({ label }) => label)), navSpace(this.screen().width)));
  readonly hasDrawer = computed(() => this.menu().isDrawerEnabled && this.menu().drawer.length > 0);
  readonly drawer = computed(() => this.isPhone() ? this.hasDrawer() ? this.menu().drawer : [] : this.split().extra);
  /** Trocar de tela fecha o menu. */
  readonly isOpen = linkedSignal({ source: this.screen, computation: () => false });
  readonly summary = computed(() => {
    const text = this.isPhone() ? this.hasDrawer() ? 'Toque em “Menu”, na prévia, para abrir o menu lateral do celular.' : 'O menu lateral do celular está desligado.'
      : this.split().extra.length ? `Nesta tela, ${this.split().extra.length} ${this.split().extra.length === 1 ? 'link vai' : 'links vão'} para o botão de menu da barra lateral. Clique nele, na prévia, para ver.` : 'Nesta tela, todos os links cabem no menu superior.';
    return `${text} A prévia mostra quem já entrou na conta, com o mínimo de espaço para os links. O Clubinho só aparece no site com a página dele ligada.`;
  });
  readonly icons = ICONS;
  readonly Menu = LucideMenu;
  readonly X = LucideX;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const frame = this.frame().nativeElement;
      const sizes = new ResizeObserver(() => this.room.set(frame.clientWidth));
      sizes.observe(frame);
      destroy.onDestroy(() => sizes.disconnect());
    });
  }
}
