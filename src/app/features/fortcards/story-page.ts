import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft as ArrowLeft, LucideArrowRight as ArrowRight, LucideBookOpen as BookOpen, LucideDynamicIcon, LucideEye as Eye, LucideEyeOff as EyeOff, LucideMic as Mic, LucidePalette as Palette, LucidePlus as Plus, LucideTrash2 as Trash2 } from '@lucide/angular';
import { FortcardsService, FortcardsStoryDetail, FortcardsStoryInput, FortcardsStoryPage, FortcardsStoryPageDetail } from '../../core/api/generated';
import { SessionService } from '../../core/auth/session.service';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';
import { AudioInputComponent } from './audio-input';
import { bySeason, clubPages, moved, pageNumber, settingsOf } from './stories';
import { StoryAddPageComponent } from './story-add-page';
import { StoryClubComponent } from './story-club';
import { StoryNarrationComponent } from './story-narration';
import { StoryTextComponent } from './story-text';

const REFRESH_MS = 5_000;

/** Um álbum: ajustes, ordem das páginas e a conferência com o catálogo. */
@Component({
  selector: 'app-fortcards-story-page',
  imports: [AssetUrlPipe, AudioInputComponent, FormsModule, LucideDynamicIcon, PageHeaderComponent, RouterLink, StoryAddPageComponent, StoryClubComponent, StoryNarrationComponent, StoryTextComponent, ToggleComponent],
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="FortCards" [parent]="{ label: 'Álbuns', link: '/fortcards/albuns' }" [page]="story()?.title ?? 'Álbum'">
        @if (story(); as item) {
          @if (!item.isBuiltin) { <button type="button" class="btn-danger" (click)="remove()"><svg [lucideIcon]="Trash2" class="h-4 w-4"></svg> Excluir</button> }
          <button type="button" class="btn-ghost" (click)="reading.set(true)"><svg [lucideIcon]="BookOpen" class="h-4 w-4"></svg> Ver a história</button>
          <button type="button" class="btn-ghost" (click)="adding.set(true)"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova página</button>
          @if (canDraw()) { <a class="btn-primary" routerLink="/fortcards/fabric" [queryParams]="{ pagina: item.pages[0].id }"><svg [lucideIcon]="Palette" class="h-4 w-4"></svg> Abrir no Fabric</a> }
        }
      </app-page-header>

      @if (story(); as item) {
        @if (item.pendingPages) { <p class="panel p-3 text-sm text-amber-400" role="status">{{ item.pendingPages }} página(s) esperando o desenho. A imagem anterior continua no site até a nova ficar pronta.</p> }
        <div class="grid lg:grid-cols-3 gap-5 items-start">
          @if (form(); as settings) {
            <form class="panel p-5 space-y-4 lg:col-span-2" (ngSubmit)="save()">
              <h2 class="panel-title">Ajustes</h2>
              <div class="grid sm:grid-cols-2 gap-4">
                <div><label class="field-label" for="sp-title">Título</label><input id="sp-title" name="title" class="field" maxlength="80" required [ngModel]="settings.title" (ngModelChange)="patch({ title: $event })"></div>
                <div><label class="field-label" for="sp-label">Rodapé das páginas</label><input id="sp-label" name="label" class="field" maxlength="40" [ngModel]="settings.chapterLabel" (ngModelChange)="patch({ chapterLabel: $event })"></div>
                <div class="sm:col-span-2"><label class="field-label" for="sp-text">Descrição no site</label><textarea id="sp-text" name="description" rows="2" maxlength="300" class="field resize-none" [ngModel]="settings.description" (ngModelChange)="patch({ description: $event })"></textarea></div>
                <div><label class="field-label" for="sp-chapter">Capítulo do jogo</label><input id="sp-chapter" name="chapter" type="number" min="1" max="100" class="field" [ngModel]="settings.chapter" (ngModelChange)="patch({ chapter: $event ?? null })"></div>
              </div>
              <div class="grid sm:grid-cols-2 gap-3">
                @for (option of switches; track option.key) {
                  <div class="rounded-xl border border-gray-800 p-3 flex items-start justify-between gap-3"><span><b class="block text-sm text-gray-200">{{ option.label }}</b><span class="block text-[11px] text-gray-500">{{ option.hint }}</span></span>
                    <app-toggle [label]="option.label" [checked]="settings[option.key] ?? false" (checkedChange)="toggle(option.key, $event)"></app-toggle></div>
                }
              </div>
              @if (settings.soundEnabled) {
                <div class="grid sm:grid-cols-2 gap-4">
                  <app-audio-input label="Som de virar a página" [url]="settings.turnSoundUrl" (urlChange)="patch({ turnSoundUrl: $event })"></app-audio-input>
                  <app-audio-input label="Trilha sonora do álbum" [url]="settings.musicUrl" (urlChange)="patch({ musicUrl: $event })"></app-audio-input>
                </div>
                <p class="text-xs text-gray-500">A trilha toca no álbum inteiro. A narração é de cada página, no botão “Narração” dela, mais abaixo: enquanto ela fala, a trilha abaixa.</p>
                @if (!settings.turnSoundUrl && !settings.musicUrl && !narrated()) { <p class="text-xs text-amber-400">Sem nenhum áudio enviado, o botão de som não aparece no site.</p> }
              }
              <div class="flex justify-end"><button type="submit" class="btn-primary" [disabled]="saving() || !changed() || !settings.title.trim()">Salvar ajustes</button></div>
            </form>
          }
          <section class="panel p-5 space-y-3">
            <h2 class="panel-title">Conferência</h2>
            <p class="text-sm text-gray-300">{{ item.pageCount }} páginas duplas e {{ item.cardCount }} cards.</p>
            @if (item.chapter) {
              @if (item.coverage.missing.length) {
                <details><summary class="text-sm text-amber-400 cursor-pointer">{{ item.coverage.missing.length }} de {{ item.coverage.total }} skins do capítulo sem lugar</summary>
                  <ul class="mt-2 max-h-60 overflow-y-auto custom-scrollbar text-xs text-gray-400 space-y-1">@for (card of item.coverage.missing; track card.code) { <li>#{{ card.cardId }} {{ card.name }} · Temporada {{ card.season }}</li> }</ul></details>
              } @else { <p class="text-sm text-green-400">As {{ item.coverage.total }} skins do capítulo têm lugar.</p> }
            } @else { <p class="text-xs text-gray-500">Informe o capítulo para conferir se faltou alguma skin.</p> }
            @if (item.coverage.repeated.length) { <details><summary class="text-sm text-amber-400 cursor-pointer">{{ item.coverage.repeated.length }} cards em mais de uma página</summary><ul class="mt-2 text-xs text-gray-400 space-y-1">@for (card of item.coverage.repeated; track card.code) { <li>#{{ card.cardId }} {{ card.name }}: {{ numbersOf(card.pageIds) }}</li> }</ul></details> }
            @if (item.coverage.unknown.length) { <details><summary class="text-sm text-red-400 cursor-pointer">{{ item.coverage.unknown.length }} espaços sem card no catálogo</summary><ul class="mt-2 text-xs text-gray-400 space-y-1 break-all">@for (slot of item.coverage.unknown; track slot.code) { <li>{{ slot.code }}: {{ numbersOf(slot.pageIds) }}</li> }</ul></details> }
          </section>
        </div>

        <app-story-club [story]="item" (saved)="show($event)"></app-story-club>

        @for (group of groups(); track $index) {
          <section class="space-y-3">
            <h2 class="panel-title">{{ group.label }}</h2>
            <ul class="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              @for (page of group.pages; track page.id) {
                <li class="panel overflow-hidden transition-opacity" [class.opacity-50]="page.isHidden" [class.ring-2]="over() === page.id" [class.ring-purple-500]="over() === page.id" [draggable]="!page.isCover && !saving()"
                  (dragstart)="dragged = page.id" (dragend)="dragged = null; over.set(null)" (dragover)="hover($event, page)" (dragleave)="over.set(null)" (drop)="drop($event, page)">
                  <a [routerLink]="canDraw() ? '/fortcards/fabric' : null" [queryParams]="{ pagina: page.id }" class="block aspect-[3/2] bg-[#06040e]" draggable="false">
                    @if (page.imageUrl) { <img [src]="page.imageUrl | assetUrl" [alt]="page.title" loading="lazy" draggable="false" class="h-full w-full object-cover"> } @else { <span class="h-full flex items-center justify-center text-xs text-gray-600">{{ page.isPending ? 'Desenhando...' : 'Ainda não publicada' }}</span> }</a>
                  <div class="p-3 space-y-2">
                    <p class="flex items-center justify-between gap-2"><b class="text-sm text-gray-200 truncate">{{ page.title }}</b><span class="text-[11px] text-gray-500 shrink-0">{{ number(page) }}</span></p>
                    <p class="flex flex-wrap gap-1.5 text-[11px] text-gray-500"><span>{{ page.cardCodes.length }} cards</span>
                      @if (page.publishedVersion === null) { <span class="badge bg-gray-700/40 text-gray-400">Rascunho</span> } @else if (page.latestVersion !== page.publishedVersion) { <span class="badge bg-purple-600/20 text-purple-300">Mudança não publicada</span> }
                      @if (club().has(page.id)) { <span class="badge bg-fuchsia-500/10 text-fuchsia-300">Clubinho</span> }
                      @if (page.isPending) { <span class="badge bg-amber-500/10 text-amber-400">Desenhando</span> }</p>
                    @if (page.renderError) { <p class="text-[11px] text-red-400">{{ page.renderError }}</p> }
                    <button type="button" class="btn-ghost w-full !py-1.5 text-xs" [class.!text-green-400]="page.narrationUrl" [attr.aria-label]="(page.narrationUrl ? 'Mudar a narração: ' : 'Adicionar narração: ') + page.title" (click)="narrating.set(page.id)"><svg [lucideIcon]="Mic" class="h-4 w-4"></svg> {{ page.narrationUrl ? 'Com narração' : 'Adicionar narração' }}</button>
                    @if (!page.isCover) {
                      <div class="flex items-center gap-1">
                        <button type="button" class="btn-icon !p-1.5" title="Mover para antes" [attr.aria-label]="'Mover para antes: ' + page.title" [disabled]="saving()" (click)="move(page, -1)"><svg [lucideIcon]="ArrowLeft" class="h-4 w-4"></svg></button>
                        <button type="button" class="btn-icon !p-1.5" title="Mover para depois" [attr.aria-label]="'Mover para depois: ' + page.title" [disabled]="saving()" (click)="move(page, 1)"><svg [lucideIcon]="ArrowRight" class="h-4 w-4"></svg></button>
                        <span class="flex-1"></span>
                        <button type="button" class="btn-icon !p-1.5" [title]="page.isHidden ? 'Mostrar no álbum' : 'Ocultar do álbum'" [attr.aria-label]="(page.isHidden ? 'Mostrar: ' : 'Ocultar: ') + page.title" [disabled]="saving()" (click)="hide(page)"><svg [lucideIcon]="page.isHidden ? EyeOff : Eye" class="h-4 w-4"></svg></button>
                        @if (!page.isBuiltin) { <button type="button" class="btn-icon !p-1.5 hover:!text-red-400" title="Excluir" [attr.aria-label]="'Excluir: ' + page.title" [disabled]="saving()" (click)="removePage(page)"><svg [lucideIcon]="Trash2" class="h-4 w-4"></svg></button> }
                      </div>
                    }
                  </div>
                </li>
              }
            </ul>
          </section>
        }
        <p class="text-xs text-gray-500">Arraste uma página para mudar a ordem. Os números das seguintes mudam, e as imagens delas são desenhadas de novo.</p>
      } @else { <p class="p-10 text-center text-sm text-gray-500">{{ failed() ? 'Não foi possível abrir o álbum.' : 'Carregando...' }}</p> }
    </div>
    @if (adding() && story(); as item) { <app-story-add-page [story]="item" (created)="created($event)" (closed)="adding.set(false)"></app-story-add-page> }
    @if (narratingPage(); as page) { <app-story-narration [story]="story()!" [page]="page" (changed)="load()" (closed)="narrating.set(null)"></app-story-narration> }
    @if (reading() && story(); as item) { <app-story-text [story]="item" (changed)="load()" (closed)="reading.set(false)"></app-story-text>
    }`,
})
export class StoryPageComponent implements OnInit {
  private readonly api = inject(FortcardsService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  readonly storyId = input.required<string>();
  readonly story = signal<FortcardsStoryDetail | null>(null);
  readonly form = signal<FortcardsStoryInput | null>(null);
  readonly failed = signal(false);
  readonly saving = signal(false);
  readonly adding = signal(false);
  readonly reading = signal(false);
  /** A página com a narração aberta. */
  readonly narrating = signal<number | null>(null);
  readonly narratingPage = computed(() => this.story()?.pages.find((page) => page.id === this.narrating()));
  readonly over = signal<number | null>(null);
  readonly canDraw = computed(() => this.session.canOpen('/fortcards/fabric'));
  readonly groups = computed(() => bySeason(this.story()?.pages ?? []));
  readonly narrated = computed(() => (this.story()?.pages ?? []).some((page) => page.narrationUrl));
  /** As que estão bloqueadas agora no site. */
  readonly club = computed(() => { const story = this.story(); return story ? clubPages(story.pages.filter((page) => !page.isHidden), story.club) : new Set<number>(); });
  readonly changed = computed(() => { const story = this.story(); return Boolean(story) && JSON.stringify(settingsOf(story!)) !== JSON.stringify(this.form()); });
  readonly switches = [
    { key: 'isPublished', label: 'No ar', hint: 'Aparece em fortcards.me/album' }, { key: 'effectsEnabled', label: 'Efeitos', hint: 'Neve, brasas e outros. Cada pessoa pode desligar' },
    { key: 'soundEnabled', label: 'Som', hint: 'Trilha do álbum, narração das páginas e virada. Cada pessoa pode desligar' },
    { key: 'copyGuardEnabled', label: 'Bloqueio de cópia', hint: 'Sem botão direito, cópia nem impressão, e o álbum some quando a janela perde o foco' }] as const;
  readonly number = pageNumber;
  dragged: number | null = null;
  readonly ArrowLeft = ArrowLeft;
  readonly ArrowRight = ArrowRight;
  readonly BookOpen = BookOpen;
  readonly Eye = Eye;
  readonly EyeOff = EyeOff;
  readonly Mic = Mic;
  readonly Palette = Palette;
  readonly Plus = Plus;
  readonly Trash2 = Trash2;

  constructor() {
    // Enquanto houver página sendo desenhada, a tela acompanha.
    const timer = setInterval(() => { if (this.story()?.pendingPages && !this.saving() && this.dragged === null) void this.load(); }, REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  ngOnInit() { void this.load(); }

  async load() { this.show(await request(this.api.getFortcardsStory(Number(this.storyId())))); }

  /** Os ajustes em edição ficam como estão quando só as páginas mudaram. */
  show(story: FortcardsStoryDetail | undefined, reset = false) {
    if (!story) return this.failed.set(!this.story());
    const keep = this.changed() && !reset;
    this.story.set(story);
    if (!keep) this.form.set(settingsOf(story));
  }

  patch(change: Partial<FortcardsStoryInput>) { this.form.update((form) => ({ ...form!, ...change })); }
  toggle(key: 'isPublished' | 'effectsEnabled' | 'soundEnabled' | 'copyGuardEnabled', value: boolean) { this.patch({ [key]: value }); }

  private async run<T>(work: () => Promise<T>): Promise<T> {
    this.saving.set(true);
    try { return await work(); } finally { this.saving.set(false); }
  }

  save() { return this.run(async () => this.show(await request(this.api.updateFortcardsStory(this.story()!.id, this.form()!), 'Ajustes salvos.'), true)); }

  numbersOf(ids: number[]) { return this.story()!.pages.filter((page) => ids.includes(page.id)).map(pageNumber).join(', '); }

  // A capa fica sempre na frente e não entra na ordem.
  private inside() { return this.story()!.pages.filter((page) => !page.isCover); }

  move(page: FortcardsStoryPage, step: number) {
    const index = this.inside().findIndex((item) => item.id === page.id);
    return this.reorder(index, index + step);
  }

  hover(event: DragEvent, page: FortcardsStoryPage) {
    if (this.dragged === null || page.isCover) return;
    event.preventDefault();
    this.over.set(page.id);
  }

  drop(event: DragEvent, page: FortcardsStoryPage) {
    event.preventDefault();
    const list = this.inside();
    void this.reorder(list.findIndex((item) => item.id === this.dragged), list.findIndex((item) => item.id === page.id));
    this.dragged = null;
    this.over.set(null);
  }

  private async reorder(from: number, to: number) {
    const list = this.inside();
    if (from === to || from < 0 || to < 0 || to >= list.length) return;
    await this.run(async () => this.show(await request(this.api.reorderFortcardsStoryPages(this.story()!.id, { pageIds: moved(list, from, to).map((page) => page.id) }))));
  }

  hide(page: FortcardsStoryPage) {
    return this.run(async () => { if (await request(this.api.updateFortcardsStoryPage(page.id, { isHidden: !page.isHidden }), page.isHidden ? 'Página de volta ao álbum.' : 'Página oculta.')) await this.load(); });
  }

  async removePage(page: FortcardsStoryPage) {
    if (!(await confirmAction(`Excluir "${page.title}"?`, 'O desenho e todas as versões desta página serão apagados.', 'Excluir'))) return;
    await this.run(async () => { if (await request(this.api.deleteFortcardsStoryPage(page.id), 'Página excluída.') !== undefined) await this.load(); });
  }

  async created(page: FortcardsStoryPageDetail) {
    this.adding.set(false);
    if (this.canDraw()) await this.router.navigate(['/fortcards/fabric'], { queryParams: { pagina: page.id } });
    else await this.load();
  }

  async remove() {
    const { id, title } = this.story()!;
    if (!(await confirmAction(`Excluir o álbum "${title}"?`, 'Todas as páginas e versões serão apagadas. Os cards de cada pessoa não mudam.', 'Excluir'))) return;
    if (await this.run(() => request(this.api.deleteFortcardsStory(id), 'Álbum excluído.')) !== undefined) await this.router.navigate(['/fortcards/albuns']);
  }
}
