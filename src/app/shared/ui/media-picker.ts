import { Component, computed, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { CosmeticsService, RenderTemplatesService } from '../../core/api/generated';
import { request } from '../utils/feedback';
import { assetUrl } from '../utils/format';
import { ModalComponent } from './modal';

const PAGE_SIZE = 24;
interface Option { id: string; name: string; detail: string; thumbnail: string | null }
export interface PickedMedia { url: string; reference: string }

/** Escolhe uma imagem já enviada ou uma arte do catálogo, que é copiada para a biblioteca antes do uso. */
@Component({
  selector: 'app-media-picker',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal heading="Biblioteca de mídias" width="max-w-4xl" (closed)="closed.emit()">
      <div class="space-y-4">
        <div class="flex flex-wrap gap-3">
          <div class="flex gap-1" role="tablist">
            <button type="button" role="tab" [attr.aria-selected]="source() === 'uploads'" [class]="source() === 'uploads' ? 'btn-primary' : 'btn-ghost'" (click)="show('uploads')">Enviadas</button>
            <button type="button" role="tab" [attr.aria-selected]="source() === 'cosmetics'" [class]="source() === 'cosmetics' ? 'btn-primary' : 'btn-ghost'" (click)="show('cosmetics')">Cosméticos</button>
          </div>
          <input type="search" maxlength="100" aria-label="Buscar mídia" class="field flex-1 min-w-48" [placeholder]="source() === 'uploads' ? 'Nome do arquivo' : 'Nome ou ID do jogo'" [(ngModel)]="search" (ngModelChange)="typed.next()">
        </div>
        <ul class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 min-h-48" [class.opacity-60]="busy()" [attr.aria-busy]="busy()">
          @for (item of options(); track item.id) {
            <li><button type="button" class="w-full text-left bg-[#06040e] border border-gray-800 hover:border-purple-500 rounded-xl overflow-hidden" [disabled]="busy()" (click)="pick(item)">
              @if (item.thumbnail) { <img [src]="item.thumbnail" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-full aspect-square object-contain"> }
              <span class="block p-2"><span class="block text-xs font-bold text-gray-200 truncate" [title]="item.name">{{ item.name }}</span><span class="block text-[11px] text-gray-500 truncate">{{ item.detail }}</span></span>
            </button></li>
          } @empty { <li class="col-span-full py-12 text-center text-sm text-gray-500">{{ busy() ? 'Carregando...' : 'Nenhuma imagem encontrada.' }}</li> }
        </ul>
      </div>
      <div footer class="flex items-center justify-end gap-3 text-xs text-gray-500">
        <button type="button" class="btn-ghost" [disabled]="page() <= 1 || busy()" (click)="load(page() - 1)">Anterior</button>
        <span>Página {{ page() }} de {{ pages() }}</span>
        <button type="button" class="btn-ghost" [disabled]="page() >= pages() || busy()" (click)="load(page() + 1)">Próxima</button>
      </div>
    </app-modal>`,
})
export class MediaPickerComponent {
  private readonly assets = inject(RenderTemplatesService);
  private readonly cosmetics = inject(CosmeticsService);
  readonly picked = output<PickedMedia>();
  readonly closed = output<void>();
  readonly source = signal<'uploads' | 'cosmetics'>('uploads');
  readonly options = signal<Option[]>([]);
  readonly busy = signal(true);
  readonly page = signal(1);
  private readonly total = signal(0);
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  readonly typed = new Subject<void>();
  search = '';
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.load(1));
    void this.load(1);
  }

  show(source: 'uploads' | 'cosmetics') {
    this.source.set(source);
    this.options.set([]);
    void this.load(1);
  }

  async load(page: number) {
    const current = ++this.lastLoad;
    const search = this.search.trim() || undefined;
    this.busy.set(true);
    this.page.set(page);
    let options: Option[] = [];
    let total = 0;
    if (this.source() === 'uploads') {
      const result = await request(this.assets.listRenderAssets(search, page, PAGE_SIZE));
      options = (result?.data ?? []).map((item) => ({ id: item.id, name: item.fileName, detail: `${item.width} × ${item.height}`, thumbnail: assetUrl(item.url) || null }));
      total = result?.pagination.total ?? 0;
    } else {
      const result = await request(this.cosmetics.searchCosmetics(search, undefined, undefined, undefined, 'with', page, PAGE_SIZE));
      options = (result?.data ?? []).map((item) => ({ id: String(item.id), name: item.name, detail: item.type ?? item.family, thumbnail: item.thumbnailUrl }));
      total = result?.pagination.total ?? 0;
    }
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.options.set(options);
    this.total.set(total);
    this.busy.set(false);
  }

  async pick(item: Option) {
    if (this.source() === 'uploads') return this.picked.emit({ url: `/uploads/assets/${item.id}`, reference: `asset://${item.id}` });
    this.busy.set(true);
    const asset = await request(this.assets.importCosmeticAsset({ cosmeticId: Number(item.id) }));
    this.busy.set(false);
    if (asset) this.picked.emit(asset);
  }
}
