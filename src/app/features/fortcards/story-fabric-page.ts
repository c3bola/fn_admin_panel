import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft as ArrowLeft, LucideArrowRight as ArrowRight, LucideBookOpen as BookOpen, LucideCopy as Copy, LucideDynamicIcon, LucideImage as ImageIcon, LucideMic as Mic, LucidePlus as Plus, LucideRocket as Rocket, LucideRotateCcw as RotateCcw, LucideSave as Save, LucideType as Type } from '@lucide/angular';
import { FortcardsService, FortcardsStory, FortcardsStoryCard, FortcardsStoryContent, FortcardsStoryDetail, FortcardsStoryPageDetail, RenderPreview } from '../../core/api/generated';
import { ALBUM_TEMPLATE, CardCanvas } from '../../shared/components/fabric-editor/card-canvas';
import { FabricEditorComponent, SlotCard } from '../../shared/components/fabric-editor/fabric-editor';
import { ModalComponent } from '../../shared/ui/modal';
import { confirmAction, confirmTwice, request, toast } from '../../shared/utils/feedback';
import { assetUrl } from '../../shared/utils/format';
import { isReady, Watermark } from '../../shared/components/fabric-editor/watermark';
import { StoryCardPickerComponent } from './card-picker';
import { bySeason, EFFECTS, pageNumber, pageTexts } from './stories';
import { StoryAddPageComponent } from './story-add-page';
import { StoryNarrationComponent } from './story-narration';
import { StoryTextComponent } from './story-text';

/** Fabric dos álbuns: cada página tem o próprio modelo. É separado do editor dos bots, que cuida das imagens enviadas no Telegram. */
@Component({
  selector: 'app-story-fabric-page',
  imports: [DatePipe, DecimalPipe, FabricEditorComponent, FormsModule, LucideDynamicIcon, ModalComponent, RouterLink, StoryAddPageComponent, StoryCardPickerComponent, StoryNarrationComponent, StoryTextComponent],
  host: { class: 'h-full flex flex-col', '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <header class="shrink-0 min-h-16 py-2 px-5 border-b border-gray-800/60 bg-[#0c0817] flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <select #storySelect aria-label="Álbum" class="field !w-48" (change)="openStory(storySelect)">@for (item of stories(); track item.id) { <option [value]="item.id" [selected]="item.id === story()?.id">{{ item.title }}</option> }</select>
        <button type="button" class="btn-icon" title="Página anterior" aria-label="Página anterior" [disabled]="index() <= 0" (click)="step(-1)"><svg [lucideIcon]="ArrowLeft" class="h-4 w-4"></svg></button>
        <select #pageSelect aria-label="Página" class="field !w-72" (change)="openPage(pageSelect)">
          @for (group of groups(); track $index) { <optgroup [label]="group.label">@for (item of group.pages; track item.id) { <option [value]="item.id" [selected]="item.id === page()?.id">{{ number(item) }} · {{ item.title }}{{ item.publishedVersion === null ? ' (rascunho)' : '' }}</option> }</optgroup> }
        </select>
        <button type="button" class="btn-icon" title="Próxima página" aria-label="Próxima página" [disabled]="index() < 0 || index() >= (story()?.pages?.length ?? 0) - 1" (click)="step(1)"><svg [lucideIcon]="ArrowRight" class="h-4 w-4"></svg></button>
        @if (page() && !page()!.isCover) { <button type="button" class="btn-icon" title="Duplicar esta página, sem os cards" aria-label="Duplicar página" [disabled]="busy()" (click)="copy()"><svg [lucideIcon]="Copy" class="h-4 w-4"></svg></button> }
        @if (story()) {
          <button type="button" class="btn-ghost" [disabled]="busy()" (click)="add()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova página</button>
          <button type="button" class="btn-ghost" (click)="reading.set(true)"><svg [lucideIcon]="BookOpen" class="h-4 w-4"></svg> Ver a história</button>
        }
        @if (story(); as item) { <a class="text-xs text-purple-400 underline" [routerLink]="['/fortcards/albuns', item.id]">Ver o álbum</a> }
      </div>
      @if (page(); as current) {
        <div class="flex flex-wrap items-center gap-2">
          <select #versions aria-label="Versão" class="field !w-48" (change)="openVersion(versions)">@for (item of current.versions; track item.version) { <option [value]="item.version" [selected]="item.version === version()">Versão {{ item.version }}{{ item.version === current.publishedVersion ? ' (no ar)' : '' }} · {{ item.createdAt | date: 'dd/MM HH:mm' }}</option> }</select>
          <button type="button" class="btn-ghost" [attr.aria-expanded]="writing()" (click)="writing.set(!writing())"><svg [lucideIcon]="Type" class="h-4 w-4"></svg> Textos da página</button>
          @if (listed(); as item) { <button type="button" class="btn-ghost" [class.!text-green-400]="item.narrationUrl" [title]="item.narrationUrl ? 'Esta página tem narração' : 'Enviar o áudio que narra esta página'" (click)="narrating.set(true)"><svg [lucideIcon]="Mic" class="h-4 w-4"></svg> Narração</button> }
          @if (current.isBuiltin) { <button type="button" class="btn-ghost" title="Traz de volta a página que veio com o sistema" [disabled]="busy()" (click)="restore()"><svg [lucideIcon]="RotateCcw" class="h-4 w-4"></svg> Original</button> }
          <button type="button" class="btn-ghost" [disabled]="drawing()" (click)="openPreview()"><svg [lucideIcon]="ImageIcon" class="h-4 w-4"></svg> Ver imagem final</button>
          <button type="button" class="btn-ghost" [disabled]="busy() || !dirty()" (click)="save(false)"><svg [lucideIcon]="Save" class="h-4 w-4"></svg> Salvar</button>
          <button type="button" class="btn-primary" [disabled]="busy() || (!dirty() && version() === current.publishedVersion)" (click)="publish()"><svg [lucideIcon]="Rocket" class="h-4 w-4"></svg> Publicar</button>
        </div>
      }
    </header>
    @if (page(); as current) {
      @if (current.renderError) { <p class="shrink-0 px-5 py-2 text-xs text-red-400 bg-red-500/10">A última imagem não pôde ser desenhada: {{ current.renderError }}</p> }
      @if (writing() && content(); as text) {
        <form class="shrink-0 px-5 py-4 border-b border-gray-800/60 bg-[#0c0817] grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div><label class="field-label" for="pt-season">Temporada</label><input id="pt-season" name="season" class="field" maxlength="20" placeholder="1" [ngModel]="text.season" (ngModelChange)="write({ season: $event })"></div>
          <div><label class="field-label" for="pt-section">Seção</label><input id="pt-section" name="section" class="field" maxlength="60" [ngModel]="text.section" (ngModelChange)="write({ section: $event })"></div>
          <div class="lg:col-span-2"><label class="field-label" for="pt-title">Título</label><input id="pt-title" name="title" class="field" maxlength="80" [ngModel]="text.title" (ngModelChange)="write({ title: $event })">@if (current.isCover) { <p class="text-[11px] text-gray-500 mt-1">Na capa, o título grande é editado direto no desenho.</p> }</div>
          <div><label class="field-label" for="pt-scene">Cenário</label><input id="pt-scene" name="scene" class="field" maxlength="60" [ngModel]="text.scene" (ngModelChange)="write({ scene: $event })"></div>
          <div><label class="field-label" for="pt-effect">Efeito no site</label><select id="pt-effect" name="effect" class="field" [ngModel]="text.effect" (ngModelChange)="write({ effect: $event })">@for (item of effects; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
          <div class="col-span-2 lg:col-span-6"><label class="field-label" for="pt-story">História ({{ text.story.length }}/600)</label><textarea id="pt-story" name="story" rows="2" maxlength="600" class="field resize-y" [ngModel]="text.story" (ngModelChange)="write({ story: $event })"></textarea></div>
        </form>
      }
      <app-fabric-editor [template]="canvas()" [dimensions]="size" [templateCode]="template" [texts]="texts()" [slotCards]="cards()" (slotsWanted)="picking.set($event)" [canSpread]="true" (watermarkSpread)="spread($event)"></app-fabric-editor>
    } @else { <p class="m-auto text-sm text-gray-500">{{ ready() ? 'Nenhuma página para editar.' : 'Carregando...' }}</p> }

    @if (adding() && story(); as item) { <app-story-add-page [story]="item" [after]="page()?.id ?? null" (created)="created($event)" (closed)="adding.set(false)"></app-story-add-page> }
    @if (narrating() && listed(); as item) { <app-story-narration [story]="story()!" [page]="item" (changed)="loadStory(story()!.id)" (closed)="narrating.set(false)"></app-story-narration> }
    @if (reading() && story(); as item) { <app-story-text [story]="item" (changed)="loadStory(item.id)" (closed)="reading.set(false)"></app-story-text> }
    @if (picking(); as mode) { <app-story-card-picker [single]="mode === 'swap'" [used]="used()" (picked)="place($event, mode)" (closed)="picking.set(null)"></app-story-card-picker> }
    @if (previewing()) {
      <app-modal heading="Imagem final" subtitle="Como o site recebe. Os cards entram por cima, conforme a coleção de cada pessoa" width="max-w-6xl" (closed)="previewing.set(false)">
        @if (preview(); as result) { <img [src]="result.image" alt="Prévia da página" class="w-full rounded-lg"><p class="text-xs text-gray-500 text-center mt-3">{{ result.width }} × {{ result.height }} px · {{ result.sizeBytes / 1024 | number: '1.0-0' }} KB</p> }
        @else { <p class="py-16 text-center text-sm text-gray-500">{{ drawing() ? 'Desenhando...' : 'A imagem não foi gerada.' }}</p> }
      </app-modal>
    }`,
})
export class StoryFabricPageComponent implements OnInit {
  private readonly api = inject(FortcardsService);
  private readonly router = inject(Router);
  /** Vem do endereço: `?pagina=12`. */
  readonly pagina = input<string>();
  readonly editor = viewChild(FabricEditorComponent);
  readonly stories = signal<FortcardsStory[]>([]);
  readonly story = signal<FortcardsStoryDetail | null>(null);
  readonly page = signal<FortcardsStoryPageDetail | null>(null);
  readonly version = signal<number | null>(null);
  readonly canvas = signal<CardCanvas | null>(null);
  readonly content = signal<FortcardsStoryContent | null>(null);
  readonly cards = signal<Record<string, SlotCard>>({});
  readonly wrote = signal(false);
  readonly ready = signal(false);
  readonly busy = signal(false);
  readonly writing = signal(false);
  readonly adding = signal(false);
  readonly reading = signal(false);
  readonly narrating = signal(false);
  readonly drawing = signal(false);
  readonly previewing = signal(false);
  readonly preview = signal<RenderPreview | null>(null);
  readonly picking = signal<'new' | 'swap' | null>(null);
  readonly dirty = computed(() => this.wrote() || Boolean(this.editor()?.dirty()));
  readonly groups = computed(() => bySeason(this.story()?.pages ?? []));
  readonly index = computed(() => this.story()?.pages.findIndex((page) => page.id === this.page()?.id) ?? -1);
  /** A página aberta como está na lista do álbum, que é onde fica a narração. */
  readonly listed = computed(() => this.story()?.pages[this.index()]);
  readonly texts = computed(() => { const [page, content] = [this.page(), this.content()]; return page && content ? pageTexts(content, page.chapterLabel, page.order) : {}; });
  /** Cards das outras páginas, para avisar antes de repetir um. */
  readonly used = computed(() => new Set((this.story()?.pages ?? []).flatMap((page) => page.cardCodes.map((code) => code.toLowerCase()))));
  readonly size = { width: 1800, height: 1200 };
  readonly template = ALBUM_TEMPLATE;
  readonly effects = EFFECTS;
  readonly number = pageNumber;
  readonly ArrowLeft = ArrowLeft;
  readonly ArrowRight = ArrowRight;
  readonly BookOpen = BookOpen;
  readonly Copy = Copy;
  readonly ImageIcon = ImageIcon;
  readonly Mic = Mic;
  readonly Plus = Plus;
  readonly Rocket = Rocket;
  readonly RotateCcw = RotateCcw;
  readonly Save = Save;
  readonly Type = Type;

  async ngOnInit() {
    const [stories, page] = await Promise.all([request(this.api.listFortcardsStories()), this.pagina() ? request(this.api.getFortcardsStoryPage(Number(this.pagina()))) : undefined]);
    this.stories.set(stories ?? []);
    const storyId = page?.storyId ?? stories?.[0]?.id;
    if (storyId) await this.loadStory(storyId);
    const first = page ?? (this.story()?.pages[0] ? await request(this.api.getFortcardsStoryPage(this.story()!.pages[0].id)) : undefined);
    if (first) this.show(first);
    this.ready.set(true);
  }

  async loadStory(id: number) {
    const story = await request(this.api.getFortcardsStory(id));
    if (story) this.story.set(story);
    return story;
  }

  private show(page: FortcardsStoryPageDetail) {
    this.page.set(page);
    this.showVersion(page.latestVersion, page.content, page.canvas, page.cards);
    void this.router.navigate([], { queryParams: { pagina: page.id }, replaceUrl: true });
  }

  private showVersion(version: number, content: FortcardsStoryContent, canvas: object, cards: FortcardsStoryCard[]) {
    this.know(cards.map(({ code, name, imageUrl }) => ({ code, name, imageUrl: assetUrl(imageUrl) || null })));
    this.version.set(version);
    this.content.set(content);
    this.wrote.set(false);
    // Os textos precisam chegar ao editor antes do desenho; os dois sinais mudam no mesmo ciclo.
    this.canvas.set(canvas as CardCanvas);
  }

  private know(cards: SlotCard[]) { this.cards.update((known) => ({ ...known, ...Object.fromEntries(cards.map((card) => [card.code.toLowerCase(), card])) })); }

  write(change: Partial<FortcardsStoryContent>) {
    this.content.update((content) => ({ ...content!, ...change }));
    this.wrote.set(true);
  }

  place(cards: SlotCard[], mode: 'new' | 'swap') {
    this.know(cards);
    this.picking.set(null);
    if (mode === 'swap') this.editor()!.setSlotCard(cards[0]);
    else this.editor()!.addSlots(cards);
  }

  private async canLeave() { return !this.dirty() || confirmAction('Descartar as alterações?', 'O que não foi salvo nesta página será perdido.', 'Descartar'); }

  async openStory(select: HTMLSelectElement) {
    if (!(await this.canLeave())) { select.value = String(this.story()?.id); return; }
    const story = await this.loadStory(Number(select.value));
    if (story) await this.go(story.pages[0].id);
  }

  async openPage(select: HTMLSelectElement) {
    if (!(await this.canLeave())) { select.value = String(this.page()?.id); return; }
    await this.go(Number(select.value));
  }

  async step(offset: number) { if (await this.canLeave()) await this.go(this.story()!.pages[this.index() + offset].id); }

  private async go(pageId: number) {
    const page = await request(this.api.getFortcardsStoryPage(pageId));
    if (page) this.show(page);
  }

  async openVersion(select: HTMLSelectElement) {
    const reset = () => { select.value = String(this.version()); };
    if (!(await this.canLeave())) return reset();
    const version = await request(this.api.getFortcardsStoryVersion(this.page()!.id, Number(select.value)));
    if (!version) return reset();
    this.showVersion(version.version, version.content, version.canvas, version.cards);
  }

  private async run<T>(work: () => Promise<T>): Promise<T> {
    this.busy.set(true);
    try { return await work(); } finally { this.busy.set(false); }
  }

  /** Guarda o que está na tela como versão nova. O desenho não é recarregado, para não perder o lugar de quem está editando. */
  async save(publish: boolean): Promise<void> {
    const canvas = this.editor()!.exportCanvas();
    const saved = await this.run(() => request(this.api.createFortcardsStoryVersion(this.page()!.id, { content: this.content()!, canvas, publish }), publish ? 'Página publicada. O site a mostra quando o desenho terminar.' : 'Versão salva.'));
    if (!saved) return;
    this.editor()!.dirty.set(false);
    this.wrote.set(false);
    this.page.set(saved);
    this.version.set(saved.latestVersion);
    await this.loadStory(saved.storyId);
  }

  async publish() {
    if (!(await confirmAction('Publicar esta página?', 'A imagem é desenhada de novo e entra no site em seguida.', 'Publicar', false))) return;
    if (this.dirty()) return this.save(true);
    const page = await this.run(() => request(this.api.publishFortcardsStoryVersion(this.page()!.id, { version: this.version()! }), `Versão ${this.version()} publicada.`));
    if (!page) return;
    this.page.set(page);
    await this.loadStory(page.storyId);
  }

  async restore() {
    if (!(await confirmAction('Voltar à página original?', 'Cria uma versão nova com o desenho, os textos e os cards que vieram com o sistema. O site só muda quando você publicar.', 'Restaurar', false))) return;
    const page = await this.run(() => request(this.api.restoreFortcardsStoryPage(this.page()!.id), 'Página original carregada como rascunho.'));
    if (page) this.show(page);
  }

  async copy() {
    if (!(await this.canLeave())) return;
    const { id, storyId } = this.page()!;
    const page = await this.run(() => request(this.api.createFortcardsStoryPage(storyId, { copyFrom: id, afterPageId: id }), 'Cópia criada como rascunho, sem os cards.'));
    if (!page) return;
    await this.loadStory(storyId);
    this.show(page);
  }

  async add() { if (await this.canLeave()) this.adding.set(true); }

  async created(page: FortcardsStoryPageDetail) {
    this.adding.set(false);
    await this.loadStory(page.storyId);
    this.show(page);
  }

  /** Leva a marca d'água às outras páginas do álbum. Só as que não têm rascunho mais novo são publicadas. */
  async spread(mark: Watermark) {
    if (!isReady(mark)) return toast('warning', 'Escreva o texto ou escolha a imagem da marca d’água antes.');
    const others = this.story()!.pages.filter((page) => page.id !== this.page()!.id);
    if (!others.length || !(await confirmTwice('Aplicar em todas as outras páginas?', 'As páginas no ar são desenhadas de novo com a marca. Nas que têm um rascunho mais novo, só ele recebe a marca.', others.length, 'Aplicar em'))) return;
    await this.run(async () => {
      let failed = 0;
      for (const { id } of others) {
        const page = await request(this.api.getFortcardsStoryPage(id));
        const saved = page && await request(this.api.createFortcardsStoryVersion(id, { content: page.content, canvas: { ...page.canvas, watermark: mark }, publish: page.latestVersion === page.publishedVersion }));
        if (!saved) failed += 1;
      }
      if (failed) toast('warning', `${failed} página(s) não puderam ser alteradas. As outras já têm a marca.`);
      else toast('success', 'Marca d’água aplicada nas outras páginas. Salve ou publique também esta.');
    });
    await this.loadStory(this.story()!.id);
  }

  async openPreview() {
    this.preview.set(null);
    this.previewing.set(true);
    this.drawing.set(true);
    const preview = await request(this.api.previewFortcardsStoryPage(this.page()!.id, { content: this.content()!, canvas: this.editor()!.exportCanvas() }));
    this.drawing.set(false);
    if (preview) this.preview.set(preview);
  }

  hasUnsavedChanges(): boolean { return this.dirty(); }
  warnUnsaved(event: BeforeUnloadEvent) { if (this.dirty()) event.preventDefault(); }
}
