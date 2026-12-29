import { Component, computed, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideArrowDown as Down, LucideArrowUp as Up, LucideDynamicIcon, LucidePlus as Plus, LucideTrash2 as Trash } from '@lucide/angular';
import { FortcardsMenuItem } from '../../../core/api/generated';
import { ICON_OPTIONS, moved, SITE_PAGES } from './site-menu';

/** A lista de links de um dos menus do celular: escolher, renomear, mudar a ordem e tirar. */
@Component({
  selector: 'app-menu-links',
  host: { class: 'block space-y-3' },
  imports: [FormsModule, LucideDynamicIcon],
  template: `
    <ol class="space-y-2">@for (item of items(); track $index) {
      <li class="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_150px_auto] gap-2 items-center rounded-xl border border-gray-800 p-2">
        <input class="field" maxlength="24" placeholder="Nome" [attr.aria-label]="'Nome do link ' + ($index + 1)" [name]="id() + '-label-' + $index" [ngModel]="item.label" (ngModelChange)="change($index, { label: $event })">
        <input class="field order-4 col-span-2 sm:col-span-3" maxlength="300" placeholder="/pagina ou https://..." [attr.aria-label]="'Endereço de ' + item.label" [name]="id() + '-path-' + $index" [ngModel]="item.path" (ngModelChange)="change($index, { path: $event.trim() })">
        <select class="field order-3 sm:order-none col-span-2 sm:col-span-1" [attr.aria-label]="'Ícone de ' + item.label" [name]="id() + '-icon-' + $index" [ngModel]="item.icon" (ngModelChange)="change($index, { icon: $event })">@for (icon of icons; track icon.value) { <option [value]="icon.value">{{ icon.label }}</option> }</select>
        <span class="flex"><button type="button" class="p-2 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$first" [attr.aria-label]="'Subir ' + item.label" (click)="move($index, -1)"><svg [lucideIcon]="Up" class="h-4 w-4"></svg></button>
          <button type="button" class="p-2 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$last" [attr.aria-label]="'Descer ' + item.label" (click)="move($index, 1)"><svg [lucideIcon]="Down" class="h-4 w-4"></svg></button>
          <button type="button" class="p-2 text-gray-400 hover:text-red-400" [attr.aria-label]="'Tirar ' + item.label" (click)="remove($index)"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg></button></span></li>
    } @empty { <li class="text-xs text-gray-500">Nenhum link ainda.</li> }</ol>
    @if (items().length < limit()) {
      <div class="flex flex-wrap gap-2"><select class="field w-auto!" aria-label="Página para adicionar" [name]="id() + '-page'" [ngModel]="page()" (ngModelChange)="page.set($event)">@for (option of pages(); track option.path) { <option [value]="option.path">{{ option.label }}</option> }<option value="">Outro endereço</option></select>
        <button type="button" class="btn-ghost" (click)="add()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Adicionar</button></div>
    } @else { <p class="text-[11px] text-gray-500">Limite de {{ limit() }} links. Tire um para colocar outro.</p> }`,
})
export class MenuLinksComponent {
  readonly id = input.required<string>();
  readonly limit = input.required<number>();
  readonly items = model.required<FortcardsMenuItem[]>();
  /** Só o que ainda não está na lista. */
  readonly pages = computed(() => SITE_PAGES.filter(({ path }) => !this.items().some((item) => item.path === path)));
  private readonly choice = signal<string | null>(null);
  readonly page = Object.assign(computed(() => { const choice = this.choice(); return choice === '' || this.pages().some(({ path }) => path === choice) ? choice! : this.pages()[0]?.path ?? ''; }), { set: (value: string) => this.choice.set(value) });
  readonly icons = ICON_OPTIONS;
  readonly Down = Down;
  readonly Up = Up;
  readonly Plus = Plus;
  readonly Trash = Trash;

  change(index: number, changes: Partial<FortcardsMenuItem>) { this.items.update((items) => items.map((item, at) => at === index ? { ...item, ...changes } : item)); }
  move(index: number, step: -1 | 1) { this.items.update((items) => moved(items, index, step)); }
  remove(index: number) { this.items.update((items) => items.filter((_, at) => at !== index)); }
  add() { this.items.update((items) => [...items, { ...(SITE_PAGES.find(({ path }) => path === this.page()) ?? { label: '', path: 'https://', icon: 'link' as const }) }]); }
}
