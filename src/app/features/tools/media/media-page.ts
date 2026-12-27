import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideCopy as Copy, LucideDynamicIcon, LucideSearch as Search, LucideUpload as Upload } from '@lucide/angular';
import { debounceTime, Subject } from 'rxjs';
import { CosmeticDetail, CosmeticFilters, CosmeticPage, CosmeticsService, RenderAssetPage, RenderTemplatesService } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { LogosPanelComponent } from './logos-panel';

const PAGE_SIZE = 40;
const ROLES: Record<string, string> = {
  smallIcon: 'Ícone pequeno', icon: 'Ícone', featured: 'Destaque', small: 'Pequena', large: 'Grande', wide: 'Larga', albumArt: 'Capa do álbum',
};

/** Biblioteca de imagens enviadas e catálogo de cosméticos. As artes do catálogo vêm da origem só quando aparecem na tela. */
@Component({
  selector: 'app-media-page',
  imports: [AssetUrlPipe, DatePipe, DecimalPipe, FormsModule, LogosPanelComponent, LucideDynamicIcon, ModalComponent, PageHeaderComponent],
  templateUrl: './media-page.html',
})
export class MediaPageComponent {
  private readonly api = inject(CosmeticsService);
  private readonly library = inject(RenderTemplatesService);
  /** Os logos são das aplicações inteiras: só os SuperAdmins os trocam. */
  readonly canEditLogos = inject(SessionService).currentUser()?.is_owner ?? false;
  readonly source = signal<'cosmetics' | 'uploads' | 'logos'>('cosmetics');
  readonly uploads = signal<RenderAssetPage | null>(null);
  readonly busy = signal(false);
  readonly Upload = Upload;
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

  get total() { return (this.source() === 'uploads' ? this.uploads() : this.result())?.pagination.total ?? 0; }
  get pages() { return Math.max(1, Math.ceil((this.total ?? 0) / PAGE_SIZE)); }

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
    if (this.source() === 'uploads') {
      const uploads = await request(this.library.listRenderAssets(this.search.trim() || undefined, page, PAGE_SIZE));
      if (current !== this.lastLoad) return;
      this.loading.set(false);
      if (uploads) this.uploads.set(uploads);
      return;
    }
    const result = await request(this.api.searchCosmetics(
      this.search.trim() || undefined, this.family() || undefined, this.type || undefined, this.rarity || undefined, this.image || undefined, page, PAGE_SIZE));
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.loading.set(false);
    if (result) this.result.set(result);
  }

  show(source: 'cosmetics' | 'uploads' | 'logos') {
    this.source.set(source);
    this.search = '';
    if (source === 'logos') return;
    void this.load(1);
  }

  async upload(event: Event) {
    const field = event.target as HTMLInputElement;
    const files = [...field.files ?? []];
    field.value = '';
    this.busy.set(true);
    let saved = 0;
    for (const file of files) if (await request(this.library.uploadRenderAsset(file))) saved++;
    this.busy.set(false);
    if (!saved) return;
    toast('success', saved === 1 ? 'Imagem enviada.' : `${saved} imagens enviadas.`);
    this.show('uploads');
  }

  /** Copia a arte para a biblioteca, de onde os modelos e os conteúdos podem usá-la. */
  async keep(cosmeticId: number, role: string) {
    this.busy.set(true);
    await request(this.library.importCosmeticAsset({ cosmeticId, role }), 'Arte salva na biblioteca.');
    this.busy.set(false);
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
