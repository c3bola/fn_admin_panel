import { Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { AwardsService, CosmeticsService, KnowledgeImageSource, KnowledgeSeason, KnowledgeService, RenderAsset, RenderTemplatesService } from '../../core/api/generated';
import { request } from '../utils/feedback';
import { assetUrl } from '../utils/format';
import { ModalComponent } from './modal';

const PAGE_SIZE = 24;
type Source = 'uploads' | 'cosmetics' | KnowledgeImageSource;
interface Option { id: string; name: string; detail: string; thumbnail: string | null; asset?: RenderAsset }
/** A imagem escolhida. `origin` diz se foi enviada, copiada da base de conhecimento ou montada no Fabric. */
export type PickedMedia = Pick<RenderAsset, 'url' | 'reference' | 'origin' | 'templateName' | 'cosmeticId' | 'cosmeticName'>;

const ORIGINS: Record<RenderAsset.OriginEnum, string> = { upload: 'Enviada', knowledge: 'Base de conhecimento', fabric: 'Montada no Fabric' };

/** Abas do seletor. Tudo que não é "Biblioteca" vem da base de conhecimento e é copiado para a biblioteca antes do uso. */
const SOURCES: { value: Source; label: string; placeholder: string }[] = [
  { value: 'uploads', label: 'Biblioteca', placeholder: 'Nome do arquivo' },
  { value: 'cosmetics', label: 'Cosméticos', placeholder: 'Nome ou ID do jogo' },
  { value: 'seasons', label: 'Temporadas', placeholder: 'Nome da tela de carregamento' },
  { value: 'playlists', label: 'Modos', placeholder: 'Nome do modo' },
  { value: 'news', label: 'Notícias', placeholder: 'Título ou texto' },
  { value: 'banners', label: 'Estandartes', placeholder: 'Nome do estandarte' },
];

/** Escolhe uma imagem da biblioteca ou uma arte da base de conhecimento, que é copiada para a biblioteca antes do uso. */
@Component({
  selector: 'app-media-picker',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal heading="Biblioteca de mídias" width="max-w-4xl" (closed)="closed.emit()">
      <div class="space-y-4">
        <div class="flex flex-wrap gap-1" role="tablist">
          @for (tab of sources; track tab.value) {
            <button type="button" role="tab" [attr.aria-selected]="source() === tab.value" [class]="source() === tab.value ? 'btn-primary' : 'btn-ghost'" (click)="show(tab.value)">{{ tab.label }}</button>
          }
        </div>
        <div class="flex flex-wrap gap-3">
          <input type="search" maxlength="100" aria-label="Buscar mídia" class="field flex-1 min-w-48" [placeholder]="placeholder()" [(ngModel)]="search" (ngModelChange)="typed.next()">
          @if (source() === 'seasons') {
            <select aria-label="Temporada" class="field sm:w-64" [ngModel]="season()" (ngModelChange)="season.set($event); load(1)">
              <option value="">Todas as temporadas</option>
              @for (item of seasons(); track item.label) { <option [value]="item.chapter + '|' + item.season">{{ item.label }} ({{ item.total }})</option> }
            </select>
          }
        </div>
        @if (awardsCard() && source() === 'cosmetics') {
          <fieldset class="flex flex-wrap items-center gap-4 text-sm text-gray-300">
            <legend class="sr-only">Formato da imagem do cosmético</legend>
            <label class="flex items-center gap-2"><input type="radio" name="awards-format" [checked]="withCard()" (change)="withCard.set(true)"> Card do FNBR Awards</label>
            <label class="flex items-center gap-2"><input type="radio" name="awards-format" [checked]="!withCard()" (change)="withCard.set(false)"> Skin pura</label>
            @if (withCard()) { <span class="text-xs text-gray-500">A arte entra no modelo "Card do FNBR Awards" publicado no Fabric.</span> }
          </fieldset>
        }
        @if (drawing()) { <p class="text-sm text-amber-300" role="status">Desenhando o card, isso leva alguns segundos...</p> }
        <ul class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 min-h-48" [class.opacity-60]="busy()" [attr.aria-busy]="busy()">
          @for (item of options(); track item.id) {
            <li><button type="button" class="w-full text-left bg-[#06040e] border border-gray-800 hover:border-purple-500 rounded-xl overflow-hidden" [disabled]="busy()" (click)="pick(item)">
              @if (item.thumbnail) { <img [src]="item.thumbnail" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-full aspect-square object-contain"> }
              <span class="block p-2"><span class="block text-xs font-bold text-gray-200 truncate" [title]="item.name">{{ item.name }}</span><span class="block text-[11px] truncate" [class]="item.asset?.origin === 'fabric' ? 'text-amber-300' : 'text-gray-500'" [title]="item.detail">{{ item.detail }}</span></span>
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
export class MediaPickerComponent implements OnInit {
  private readonly assets = inject(RenderTemplatesService);
  private readonly cosmetics = inject(CosmeticsService);
  private readonly knowledge = inject(KnowledgeService);
  private readonly awards = inject(AwardsService);
  /** No FNBR Awards, um cosmético pode entrar puro ou desenhado no card do evento (o padrão). */
  readonly awardsCard = input(false);
  /** Busca já preenchida ao abrir, como o nome do indicado. */
  readonly initialSearch = input('');
  readonly withCard = signal(true);
  readonly drawing = signal(false);
  readonly picked = output<PickedMedia>();
  readonly closed = output<void>();
  readonly sources = SOURCES;
  readonly source = signal<Source>('uploads');
  readonly placeholder = computed(() => SOURCES.find((tab) => tab.value === this.source())?.placeholder ?? '');
  readonly options = signal<Option[]>([]);
  readonly busy = signal(true);
  readonly page = signal(1);
  readonly seasons = signal<KnowledgeSeason[]>([]);
  readonly season = signal('');
  private readonly total = signal(0);
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  readonly typed = new Subject<void>();
  search = '';
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.load(1));
  }

  ngOnInit() {
    if (this.awardsCard()) this.source.set('cosmetics');
    this.search = this.initialSearch().trim();
    void this.load(1);
  }

  show(source: Source) {
    this.source.set(source);
    this.options.set([]);
    if (source === 'seasons' && !this.seasons().length) {
      void request(this.knowledge.listKnowledgeSeasons()).then((list) => this.seasons.set(list ?? []));
    }
    void this.load(1);
  }

  async load(page: number) {
    const current = ++this.lastLoad;
    const search = this.search.trim() || undefined;
    const source = this.source();
    this.busy.set(true);
    this.page.set(page);
    let options: Option[] = [];
    let total = 0;
    if (source === 'uploads') {
      const result = await request(this.assets.listRenderAssets(search, page, PAGE_SIZE));
      options = (result?.data ?? []).map((item) => ({ id: item.id, name: item.fileName, detail: describe(item), thumbnail: assetUrl(item.url) || null, asset: item }));
      total = result?.pagination.total ?? 0;
    } else if (source === 'cosmetics') {
      const result = await request(this.cosmetics.searchCosmetics(search, undefined, undefined, undefined, 'with', page, PAGE_SIZE));
      options = (result?.data ?? []).map((item) => ({ id: String(item.id), name: item.name, detail: item.type ?? item.family, thumbnail: item.thumbnailUrl }));
      total = result?.pagination.total ?? 0;
    } else {
      const [chapter, season] = source === 'seasons' && this.season() ? this.season().split('|') : [undefined, undefined];
      const result = await request(this.knowledge.searchKnowledgeImages(source, search, chapter ? Number(chapter) : undefined, season, page, PAGE_SIZE));
      options = (result?.data ?? []).map((item) => ({ id: item.id, name: item.name, detail: item.detail ?? '', thumbnail: item.thumbnailUrl }));
      total = result?.pagination.total ?? 0;
    }
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.options.set(options);
    this.total.set(total);
    this.busy.set(false);
  }

  async pick(item: Option) {
    const source = this.source();
    if (source === 'uploads') return this.picked.emit(item.asset ?? { url: `/uploads/assets/${item.id}`, reference: `asset://${item.id}` });
    this.busy.set(true);
    const card = source === 'cosmetics' && this.awardsCard() && this.withCard();
    this.drawing.set(card);
    const asset = card
      ? await request(this.awards.createAwardCosmeticCard({ cosmeticId: Number(item.id) }))
      : source === 'cosmetics'
        ? await request(this.assets.importCosmeticAsset({ cosmeticId: Number(item.id) }))
        : await request(this.assets.importKnowledgeAsset({ source, id: Number(item.id) }));
    this.busy.set(false);
    this.drawing.set(false);
    if (asset) this.picked.emit(asset);
  }
}

/** Origem e tamanho; nas montadas no Fabric, o modelo usado. */
function describe(asset: RenderAsset): string {
  const origin = asset.origin === 'fabric' && asset.templateName ? `Fabric · ${asset.templateName}` : ORIGINS[asset.origin ?? 'upload'];
  return `${origin} · ${asset.width} × ${asset.height}`;
}
