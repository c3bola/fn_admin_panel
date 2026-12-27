import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideBookImage as BookImage, LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { FortcardsService, FortcardsStory } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { request } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';
import { slugify } from '../community/awards/awards.helpers';

/** Álbuns ilustrados do site do FortCards. */
@Component({
  selector: 'app-fortcards-stories-page',
  imports: [AssetUrlPipe, FormsModule, LucideDynamicIcon, ModalComponent, PageHeaderComponent, RouterLink],
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="FortCards" page="Álbuns"><button type="button" class="btn-primary" (click)="open()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo álbum</button></app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">Cada álbum conta uma história em páginas, e cada página tem o próprio modelo no Fabric. No site, a página aparece como uma imagem pronta e só os cards mudam, conforme a coleção de cada pessoa.</p>
      @if (stories(); as list) {
        <ul class="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          @for (story of list; track story.id) {
            <li><a [routerLink]="['/fortcards/albuns', story.id]" class="panel block overflow-hidden hover:border-purple-500/50 transition-colors">
              <span class="block aspect-[3/2] bg-[#06040e]">@if (story.coverUrl) { <img [src]="story.coverUrl | assetUrl" alt="" class="h-full w-full object-cover"> } @else { <span class="h-full flex items-center justify-center text-gray-700"><svg [lucideIcon]="BookImage" class="h-10 w-10"></svg></span> }</span>
              <span class="block p-4 space-y-2">
                <span class="flex items-center justify-between gap-3"><b class="text-gray-100 truncate">{{ story.title }}</b>
                  <span class="badge" [class]="story.isPublished ? 'bg-green-500/10 text-green-400' : 'bg-gray-700/40 text-gray-400'">{{ story.isPublished ? 'No ar' : 'Fora do ar' }}</span></span>
                <span class="block text-xs text-gray-500">{{ story.pageCount }} páginas duplas · {{ story.cardCount }} cards</span>
                @if (story.pendingPages) { <span class="block text-xs text-amber-400">{{ story.pendingPages }} página(s) esperando o desenho</span> }
                @if (story.failedPages) { <span class="block text-xs text-red-400">{{ story.failedPages }} página(s) com erro no desenho</span> }
              </span></a></li>
          } @empty { <li class="col-span-full panel p-10 text-center text-sm text-gray-500">Nenhum álbum. Os que vêm prontos são criados quando a API inicia.</li> }
        </ul>
      }
    </div>
    @if (creating()) {
      <app-modal heading="Novo álbum" width="max-w-lg" (closed)="creating.set(false)">
        <form id="new-story" class="space-y-4" (ngSubmit)="create()">
          <div><label class="field-label" for="st-title">Título</label><input id="st-title" name="title" class="field" maxlength="80" required [(ngModel)]="form.title" (ngModelChange)="suggest($event)"></div>
          <div><label class="field-label" for="st-code">Endereço no site</label><input id="st-code" name="code" class="field" maxlength="40" required [(ngModel)]="form.code" (ngModelChange)="typedCode = true"><p class="text-[11px] text-gray-500 mt-1">fortcards.me/album/{{ form.code || '...' }}. Não muda depois.</p></div>
          <div class="grid grid-cols-2 gap-4">
            <div><label class="field-label" for="st-chapter">Capítulo do jogo</label><input id="st-chapter" name="chapter" type="number" min="1" max="100" class="field" [(ngModel)]="form.chapter"><p class="text-[11px] text-gray-500 mt-1">Para conferir se todas as skins entraram.</p></div>
            <div><label class="field-label" for="st-label">Rodapé das páginas</label><input id="st-label" name="label" class="field" maxlength="40" placeholder="Capítulo 2" [(ngModel)]="form.chapterLabel"></div>
          </div>
          <div><label class="field-label" for="st-text">Descrição</label><textarea id="st-text" name="description" rows="3" class="field resize-none" maxlength="300" [(ngModel)]="form.description"></textarea></div>
        </form>
        <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="creating.set(false)">Cancelar</button><button type="submit" form="new-story" class="btn-primary" [disabled]="saving() || !form.title.trim() || !form.code">Criar</button></div>
      </app-modal>
    }`,
})
export class StoriesPageComponent {
  private readonly api = inject(FortcardsService);
  private readonly router = inject(Router);
  readonly stories = signal<FortcardsStory[] | null>(null);
  readonly creating = signal(false);
  readonly saving = signal(false);
  form = this.empty();
  typedCode = false;
  readonly BookImage = BookImage;
  readonly Plus = Plus;

  constructor() { void request(this.api.listFortcardsStories()).then((stories) => this.stories.set(stories ?? [])); }

  private empty() { return { title: '', code: '', chapter: null as number | null, chapterLabel: '', description: '' }; }

  open() {
    this.form = this.empty();
    this.typedCode = false;
    this.creating.set(true);
  }

  suggest(title: string) { if (!this.typedCode) this.form.code = slugify(title).slice(0, 40).replace(/-+$/, ''); }

  async create() {
    this.saving.set(true);
    const story = await request(this.api.createFortcardsStory({ ...this.form, isPublished: false, effectsEnabled: true, soundEnabled: false, musicUrl: null, turnSoundUrl: null }), 'Álbum criado, fora do ar.');
    this.saving.set(false);
    if (story) await this.router.navigate(['/fortcards/albuns', story.id]);
  }
}
