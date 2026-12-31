import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideCopy as Copy, LucideDynamicIcon, LucidePencil as Pencil, LucideReplace as Replace, LucideSearch as Search, LucideTrash2 as Trash2, LucideUpload as Upload } from '@lucide/angular';
import { debounceTime, Subject } from 'rxjs';
import { CosmeticDetail, CosmeticFilters, CosmeticPage, CosmeticsService, LibraryAsset, RenderAssetPage, RenderAssetUsage, RenderTemplatesService } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { confirmAction, promptText, request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';

const PAGE_SIZE = 40;
const ROLES: Record<string, string> = {
  smallIcon: 'Ícone pequeno', icon: 'Ícone', featured: 'Destaque', small: 'Pequena', large: 'Grande', wide: 'Larga', albumArt: 'Capa do álbum',
};

/** Biblioteca de imagens enviadas e catálogo de cosméticos. As artes do catálogo vêm da origem só quando aparecem na tela. */
@Component({
  selector: 'app-media-page',
  imports: [AssetUrlPipe, DatePipe, DecimalPipe, FormsModule, LucideDynamicIcon, ModalComponent, PageHeaderComponent, RouterLink],
  templateUrl: './media-page.html',
})
export class MediaPageComponent {
  private readonly api = inject(CosmeticsService);
  private readonly library = inject(RenderTemplatesService);
  /** Os logos são das aplicações inteiras: só os SuperAdmins os trocam. */
  readonly canEditLogos = inject(SessionService).currentUser()?.is_owner ?? false;
  readonly source = signal<'cosmetics' | 'uploads'>('cosmetics');
  readonly uploads = signal<RenderAssetPage | null>(null);
  readonly busy = signal(false);
  /** Quem só envia imagens vê a biblioteca, mas não mexe no que outros usam. */
  readonly canManage = inject(SessionService).can('tools.media');
  /** A imagem que está para ser excluída e os lugares que ficariam sem ela. */
  readonly removing = signal<{ asset: LibraryAsset; usage: RenderAssetUsage } | null>(null);
  readonly Pencil = Pencil;
  readonly Replace = Replace;
  readonly Trash2 = Trash2;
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

  show(source: 'cosmetics' | 'uploads') {
    this.source.set(source);
    this.search = '';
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

  async rename({ id, fileName }: LibraryAsset) {
    const name = await promptText('Renomear imagem', { label: 'Nome na biblioteca', value: fileName });
    if (!name || name === fileName) return;
    if (await request(this.library.renameRenderAsset(id, { fileName: name }), 'Imagem renomeada.')) await this.load();
  }

  /** A nova entra em todos os lugares onde a antiga está. */
  async replace(asset: LibraryAsset, event: Event) {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    this.busy.set(true);
    const usage = await request(this.library.getRenderAssetUsage(asset.id));
    this.busy.set(false);
    if (!usage) return;
    const where = usage.total ? `Ela troca em ${this.count(usage.total)}, inclusive no que já está publicado.` : 'Hoje ela não é usada em nenhum lugar.';
    if (!(await confirmAction(`Substituir "${asset.fileName}"?`, `${where} A imagem atual é apagada e não dá para desfazer.`, 'Substituir'))) return;
    this.busy.set(true);
    const saved = await request(this.library.replaceRenderAsset(asset.id, file), 'Imagem substituída.');
    this.busy.set(false);
    if (saved) await this.load();
  }

  count(total: number) { return total === 1 ? '1 lugar' : `${total} lugares`; }

  async remove(asset: LibraryAsset) {
    this.busy.set(true);
    const usage = await request(this.library.getRenderAssetUsage(asset.id));
    this.busy.set(false);
    if (!usage) return;
    if (usage.total) return this.removing.set({ asset, usage });
    if (await confirmAction(`Excluir "${asset.fileName}"?`, 'Ela não é usada em nenhum lugar. Não dá para desfazer.', 'Excluir')) await this.erase(asset, false);
  }

  async erase({ id }: LibraryAsset, force: boolean) {
    this.busy.set(true);
    const done = await request(this.library.deleteRenderAsset(id, force), 'Imagem excluída.');
    this.busy.set(false);
    if (done === undefined) return;
    this.removing.set(null);
    // A última da página deixa a página vazia.
    await this.load(this.uploads()?.data.length === 1 ? Math.max(1, this.page - 1) : this.page);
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
