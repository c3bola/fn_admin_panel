import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Combo, ComboPage, ContentsService } from '../../core/api/generated';
import { request } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';

const PAGE_SIZE = 24;
type Status = 'all' | 'published' | 'private' | 'hidden';

/** Histórico de todos os combos gerados no bot. No site aparecem só os publicados por membros do Clubinho. */
@Component({
  selector: 'app-combos',
  host: { class: 'block space-y-4' },
  imports: [DatePipe, DecimalPipe, FormsModule, AssetUrlPipe],
  template: `
    <p class="text-sm text-gray-500">Todos os combos gerados com /combo. No site aparecem só os publicados por quem é membro do Clubinho.</p>
    <div class="flex flex-wrap gap-3">
      <input type="search" aria-label="Buscar combo" placeholder="Buscar por skin ou pessoa..." maxlength="100" class="field flex-1 min-w-[240px] max-w-md" [ngModel]="search()" (ngModelChange)="searchFor($event)">
      <select aria-label="Situação" class="field !w-52" [ngModel]="status()" (ngModelChange)="filter($event)"><option value="all">Todos</option><option value="published">Publicados</option><option value="private">Não publicados</option><option value="hidden">Ocultados</option></select>
    </div>
    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
      @for (item of data()?.items; track item.id) {
        <article class="panel overflow-hidden flex flex-col">
          <div class="aspect-[4/5] bg-[#06040e] flex items-center justify-center p-3 text-center text-xs text-gray-600">
            @if (item.imageUrl) { <a [href]="item.imageUrl | assetUrl" target="_blank" rel="noreferrer" class="-m-3 block"><img [src]="item.imageUrl | assetUrl" [alt]="'Combo de ' + item.name" loading="lazy" class="h-full w-full object-cover"></a> } @else { Sem imagem guardada }
          </div>
          <div class="p-3 flex-1 flex flex-col gap-1">
            <h2 class="text-sm font-bold text-white truncate">{{ item.name }}</h2>
            <p class="text-xs text-gray-400 truncate">{{ item.user.name }}@if (item.user.username) { <span class="text-gray-600"> · &#64;{{ item.user.username }}</span> }</p>
            <p class="text-[11px] text-gray-500 truncate">{{ item.createdAt | date: 'dd/MM/yyyy HH:mm' }} · {{ item.source === 'site' ? 'Site' : (item.groupName || 'Bot') }}@if (item.rating.count) { · ★ {{ item.rating.average | number: '1.1-1' }} ({{ item.rating.count }}) }</p>
            <p class="text-[11px] text-gray-500 line-clamp-2">{{ itemNames(item) }}</p>
            <div class="mt-auto pt-2 flex items-center justify-between gap-2">
              @if (item.hiddenAt) { <span class="badge bg-red-500/10 text-red-400">Ocultado</span> }
              @else if (!item.publishedAt) { <span class="badge bg-gray-700/40 text-gray-400">Não publicado</span> }
              @else if (!item.isMember) { <span class="badge bg-amber-500/10 text-amber-400" title="A pessoa não tem agora o benefício Publicar combos (assinatura vencida, punição em vigor ou plano sem ele). Volta ao site quando tiver de novo.">Fora do site</span> }
              @else { <span class="badge bg-green-500/10 text-green-400">No site</span> }
              @if (item.hiddenAt || item.publishedAt) { <button type="button" class="btn-ghost !py-1 !px-2 text-xs" [disabled]="busy() === item.id" (click)="toggle(item)">{{ item.hiddenAt ? 'Mostrar' : 'Ocultar' }}</button> }
            </div>
          </div>
        </article>
      } @empty { <p class="col-span-full py-12 text-center text-sm text-gray-500">{{ data() ? 'Nenhum combo encontrado.' : 'Carregando...' }}</p> }
    </div>
    @if (pages() > 1) {
      <div class="flex items-center justify-center gap-3 text-sm text-gray-400"><button type="button" class="btn-ghost" [disabled]="page() === 1" (click)="open(page() - 1)">Anterior</button>{{ page() }} de {{ pages() }}<button type="button" class="btn-ghost" [disabled]="page() === pages()" (click)="open(page() + 1)">Próxima</button></div>
    }`,
})
export class CombosComponent {
  private readonly api = inject(ContentsService);
  readonly data = signal<ComboPage | null>(null);
  readonly search = signal('');
  readonly status = signal<Status>('all');
  readonly page = signal(1);
  readonly busy = signal<string | null>(null);
  readonly pages = computed(() => Math.ceil((this.data()?.total ?? 0) / PAGE_SIZE));
  private timer?: ReturnType<typeof setTimeout>;
  private lastLoad = 0;

  constructor() { void this.load(); }

  private async load() {
    const current = ++this.lastLoad;
    const data = await request(this.api.listCombos(this.search().trim() || undefined, this.page(), PAGE_SIZE, this.status()));
    if (current === this.lastLoad) this.data.set(data ?? { total: 0, items: [] });
  }

  open(page: number) { this.page.set(page); void this.load(); }
  filter(status: Status) { this.status.set(status); this.open(1); }
  searchFor(text: string) {
    this.search.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(1), 300);
  }

  itemNames(item: Combo) { return item.items.map((entry) => entry.name).join(' · '); }

  async toggle(item: Combo) {
    this.busy.set(item.id);
    const isHidden = !item.hiddenAt;
    const result = await request(this.api.updateCombo(item.id, { isHidden }), isHidden ? 'Combo ocultado do site.' : 'Combo liberado.');
    this.busy.set(null);
    if (result) void this.load();
  }
}
