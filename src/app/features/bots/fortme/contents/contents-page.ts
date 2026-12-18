import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Plus, Search } from 'lucide-angular';
import { ContentsService, ContentSummary, Elemental, ElementalCategory, ElementalSeason, Skin } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { CalendarComponent } from './calendar';
import { CategoryEditorComponent } from './category-editor';
import { CoversComponent } from './covers';
import { ElementalEditorComponent } from './elemental-editor';
import { NewsComponent } from './news';
import { SeasonsComponent } from './seasons';
import { SkinEditorComponent } from './skin-editor';

type Tab = 'elemental' | 'skin' | 'category' | 'season' | 'covers' | 'news' | 'calendar';

@Component({
  selector: 'app-contents-page',
  imports: [FormsModule, LucideAngularModule, AssetUrlPipe, PageHeaderComponent, ElementalEditorComponent, SkinEditorComponent, CategoryEditorComponent, CoversComponent, SeasonsComponent, NewsComponent, CalendarComponent],
  templateUrl: './contents-page.html',
})
export class ContentsPageComponent {
  private readonly api = inject(ContentsService);

  readonly contents = signal<ContentSummary[] | null>(null);
  readonly categories = signal<ElementalCategory[]>([]);
  readonly seasons = signal<ElementalSeason[]>([]);
  readonly currentSeason = computed(() => this.seasons().find((season) => season.isActive) ?? null);

  readonly tab = signal<Tab>('elemental');
  readonly search = signal('');
  readonly tabs: { id: Tab; label: string; create?: string }[] = [
    { id: 'elemental', label: 'Elementais', create: 'Novo elemental' }, { id: 'skin', label: 'Skins', create: 'Nova skin' },
    { id: 'category', label: 'Categorias', create: 'Nova categoria' }, { id: 'season', label: 'Temporadas' },
    { id: 'covers', label: 'Capas do Jardim' }, { id: 'news', label: 'Notícias do site' }, { id: 'calendar', label: 'Calendário do site' }];
  readonly createLabel = computed(() => this.tabs.find((tab) => tab.id === this.tab())?.create);
  readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.contents() ?? []).filter((item) => item.type === this.tab() && `${item.name} ${item.category ?? ''}`.toLowerCase().includes(text));
  });

  readonly elemental = signal<Elemental | null>(null);
  readonly skin = signal<Skin | null>(null);
  readonly category = signal<ElementalCategory | null>(null);

  readonly Plus = Plus;
  readonly Search = Search;

  constructor() {
    void this.loadContents();
    void this.loadCategories();
    void this.loadSeasons();
  }

  private async loadContents() { this.contents.set(await request(this.api.listContents()) ?? []); }
  private async loadCategories() { this.categories.set(await request(this.api.listElementalCategories()) ?? []); }
  async loadSeasons() { this.seasons.set(await request(this.api.listElementalSeasons()) ?? []); }

  create() {
    if (this.tab() === 'elemental') this.elemental.set({ name: '', description: '', isActive: true, variants: [] });
    if (this.tab() === 'skin') this.skin.set({ feature: 'fortme', name: '', text: '', tag: null, mediaType: 'photo', isActive: true });
    if (this.tab() === 'category') this.category.set({ code: '', name: '', displayOrder: this.categories().length + 1, isActive: true });
  }

  async open(item: ContentSummary) {
    if (item.type === 'elemental') this.elemental.set(await request(this.api.getElemental(Number(item.id))) ?? null);
    else this.skin.set(await request(this.api.getSkin(item.id)) ?? null);
  }

  saved() {
    if (this.category()) void this.loadCategories();
    if (this.elemental()) void this.loadSeasons();
    void this.loadContents();
    this.close();
  }

  close() {
    this.elemental.set(null);
    this.skin.set(null);
    this.category.set(null);
  }
}
