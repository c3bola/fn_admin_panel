import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Caminho da página à esquerda e as ações dela à direita. */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink],
  template: `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <h1 class="flex items-center gap-2 text-[10px] font-bold tracking-widest uppercase text-gray-500">
        <span>{{ section() }}</span> <span class="text-gray-700">/</span>
        @if (parent(); as parent) {
          <a [routerLink]="parent.link" class="hover:text-gray-300 transition-colors">{{ parent.label }}</a> <span class="text-gray-700">/</span>
        }
        <span class="text-purple-400 truncate">{{ page() }}</span>
      </h1>
      <div class="flex flex-wrap items-center gap-3"><ng-content></ng-content></div>
    </div>`,
})
export class PageHeaderComponent {
  readonly section = input('Comunidade');
  readonly page = input.required<string>();
  readonly parent = input<{ label: string; link: string } | null>(null);
}
