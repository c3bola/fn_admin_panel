import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Copy, LucideAngularModule, Search } from 'lucide-angular';
import { debounceTime, Subject } from 'rxjs';
import { CosmeticDetail, CosmeticFilters, CosmeticPage, CosmeticsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { request, toast } from '../../../shared/utils/feedback';

const PAGE_SIZE = 40;
const ROLES: Record<string, string> = {
  smallIcon: 'Ícone pequeno', icon: 'Ícone', featured: 'Destaque', small: 'Pequena', large: 'Grande', wide: 'Larga', albumArt: 'Capa do álbum',
};

/** Catálogo de cosméticos. As imagens são carregadas da origem só quando aparecem na tela. */
@Component({
  selector: 'app-media-page',
  imports: [DatePipe, DecimalPipe, FormsModule, LucideAngularModule, ModalComponent, PageHeaderComponent],
  templateUrl: './media-page.html',
})
export class MediaPageComponent {
  private readonly api = inject(CosmeticsService);
  readonly result = signal<CosmeticPage | null>(null);
  readonly filters = signal<CosmeticFilters | null>(null);
  readonly detail = signal<CosmeticDetail | null>(null);
  readonly loading = signal(true);
  readonly typed = new Subject<void>();
  readonly family = signal('');
  readonly types = computed(() => (this.filters()?.types ?? []).filter((item) => item.family === this.family()));
  readonly Search = Search;
  readonly Copy = Copy;

  search = '';
  type = '';
  rarity = '';
  image: '' | 'with' | 'without' = '';
  page = 1;
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.load(1));
    void request(this.api.getCosmeticFilters()).then((filters) => this.filters.set(filters ?? null));
    void this.load(1);
  }

  get pages() { return Math.max(1, Math.ceil((this.result()?.pagination.total ?? 0) / PAGE_SIZE)); }

  familyName(code: string) { return this.filters()?.families.find((item) => item.code === code)?.name ?? code; }
  roleName(role: string) { return ROLES[role] ?? role; }

  selectFamily(code: string) {
    this.family.set(code);
    this.type = '';
    void this.load(1);
  }

  async load(page = this.page) {
    this.page = page;
    const current = ++this.lastLoad;
    this.loading.set(true);
    const result = await request(this.api.searchCosmetics(
      this.search.trim() || undefined, this.family() || undefined, this.type || undefined, this.rarity || undefined, this.image || undefined, page, PAGE_SIZE));
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.loading.set(false);
    if (result) this.result.set(result);
  }

  async open(id: number) { this.detail.set(await request(this.api.getCosmetic(id)) ?? null); }

  async copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast('success', 'Endereço copiado.');
    } catch {
      toast('warning', 'O navegador não permitiu copiar. Abra a imagem e copie o endereço.');
    }
  }
}
