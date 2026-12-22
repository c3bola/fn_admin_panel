import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideExternalLink as ExternalLink, LucideLayers as Layers, LucideDynamicIcon, LucidePlus as Plus, LucideSearch as Search, LucideSparkles as Sparkles } from '@lucide/angular';
import { ContentsService, ContentSummary, Skin } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';
import { SkinEditorComponent } from './skin-editor';

@Component({
  selector: 'app-contents-page',
  imports: [FormsModule, RouterLink, LucideDynamicIcon, AssetUrlPipe, PageHeaderComponent, SkinEditorComponent],
  templateUrl: './contents-page.html',
})
export class ContentsPageComponent {
  private readonly api = inject(ContentsService);

  readonly skins = signal<ContentSummary[] | null>(null);
  readonly search = signal('');
  readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.skins() ?? []).filter((item) => `${item.name} ${item.category ?? ''}`.toLowerCase().includes(text));
  });

  readonly skin = signal<Skin | null>(null);

  readonly Plus = Plus;
  readonly Search = Search;
  readonly Sparkles = Sparkles;
  readonly Layers = Layers;
  readonly ExternalLink = ExternalLink;

  constructor() {
    void this.loadSkins();
  }

  private async loadSkins() {
    this.skins.set(await request(this.api.listContents('skin')) ?? []);
  }

  createSkin() {
    this.skin.set({ feature: 'fortme', name: '', text: '', tag: null, mediaType: 'photo', isActive: true });
  }

  async openSkin(item: ContentSummary) {
    this.skin.set(await request(this.api.getSkin(item.id)) ?? null);
  }

  saved() {
    void this.loadSkins();
    this.skin.set(null);
  }
}
