import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideChevronDown as Down, LucideChevronUp as Up, LucideClipboardPaste as Paste, LucideCopy as Copy, LucideDynamicIcon, LucideTrash2 as Trash2 } from '@lucide/angular';
import { GameLayer } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { assetUrl } from '../../../shared/utils/format';
import { GameSliderComponent } from '../game-controls';
import { GameDraft } from '../game-draft';
import { GamePreviewComponent } from '../game-preview';
import { groupsOf, LAYER_CONTROLS, MAX_LAYERS } from '../games';
import { GamePieceComponent } from '../piece-input';
import { hasSeam } from '../sprite-strip';

/** Cada cenário do jogo: as camadas do fundo, com o movimento de cada uma, e as peças da pista, fixas ou animadas. */
@Component({
  selector: 'app-game-scenes',
  imports: [FormsModule, GamePieceComponent, GamePreviewComponent, GameSliderComponent, ImageInputComponent, LucideDynamicIcon, ToggleComponent],
  host: { class: 'block space-y-6' },
  template: `
    <div class="flex flex-wrap gap-2" role="group" aria-label="Cenário">@for (item of scenes(); track item.key) { <button type="button" [class]="item.key === scene() ? 'btn-primary' : 'btn-ghost'" [attr.aria-pressed]="item.key === scene()" (click)="scene.set(item.key)">{{ item.name }}</button> }</div>
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="btn-ghost" (click)="draft.copyScene(scene(), sceneName())"><svg [lucideIcon]="Copy" class="h-4 w-4"></svg> Copiar parâmetros</button>
      @if (draft.copiedScene(); as copied) { @if (copied.biome !== scene()) { <button type="button" class="btn-ghost" (click)="draft.pasteScene(scene())"><svg [lucideIcon]="Paste" class="h-4 w-4"></svg> Colar os de {{ copied.name }}</button> } }
      <p class="text-xs text-gray-500">Leva os números das camadas, pela ordem, e o tamanho e a velocidade das peças. As imagens não mudam.</p></div>
    <div class="grid xl:grid-cols-2 gap-6 items-start">
      <section class="space-y-4">
        <div><h2 class="panel-title">Fundo em camadas</h2><p class="text-xs text-gray-500 mt-1">Da mais longe para a mais perto. Cada uma anda no próprio ritmo, e é isso que dá a profundidade (paralaxe). Use imagens contínuas: as laterais se encaixam, porque elas se repetem. Sem nenhuma, o jogo desenha o fundo dele.</p></div>
        @for (layer of layers(); track layer.key; let index = $index) {
          <details class="panel p-4" [class.opacity-60]="!layer.isEnabled" [open]="$last">
            <summary class="flex items-center gap-3 cursor-pointer"><img [src]="link(layer.imageUrl)" alt="" class="h-10 w-16 object-cover rounded bg-[#2a3350]"><span class="flex-1 min-w-0 truncate text-sm font-semibold text-gray-200">{{ layer.name || 'Sem nome' }}<small class="block text-xs font-normal text-gray-500">{{ index === 0 ? 'Mais longe' : $last ? 'Mais perto' : 'No meio' }} · {{ layer.speed }}% da pista</small></span>
              <span class="flex" (click)="$event.preventDefault()"><button type="button" class="btn-icon disabled:opacity-30" title="Para trás" [attr.aria-label]="'Mandar ' + layer.name + ' para trás'" [disabled]="$first" (click)="draft.moveLayer(scene(), index, -1)"><svg [lucideIcon]="Up" class="h-4 w-4"></svg></button><button type="button" class="btn-icon disabled:opacity-30" title="Para a frente" [attr.aria-label]="'Trazer ' + layer.name + ' para a frente'" [disabled]="$last" (click)="draft.moveLayer(scene(), index, 1)"><svg [lucideIcon]="Down" class="h-4 w-4"></svg></button><button type="button" class="btn-icon hover:!text-red-400" title="Excluir" [attr.aria-label]="'Excluir ' + layer.name" (click)="draft.removeLayer(scene(), layer.key)"><svg [lucideIcon]="Trash2" class="h-4 w-4"></svg></button></span></summary>
            <div class="mt-4 space-y-4">
              <div class="flex items-center gap-3"><input class="field" maxlength="40" aria-label="Nome da camada" [ngModel]="layer.name" (ngModelChange)="draft.setLayer(scene(), layer.key, { name: $event })"><app-toggle [label]="layer.name + ' no jogo'" [checked]="layer.isEnabled" (checkedChange)="draft.setLayer(scene(), layer.key, { isEnabled: $event })" /></div>
              <app-image-input fit="object-contain" [clearable]="false" [url]="layer.imageUrl" (urlChange)="$event && draft.setLayer(scene(), layer.key, { imageUrl: $event })" />
              @if (seams()[layer.imageUrl] && !layer.gap) { <p class="text-xs text-amber-300">As laterais desta imagem não se encaixam: vai aparecer uma linha a cada repetição. <button type="button" class="underline disabled:opacity-50" [disabled]="!!draft.fitting()" (click)="draft.mirrorLayer(scene(), layer)">{{ draft.fitting() === layer.key ? 'Espelhando...' : 'Encaixar com o espelho' }}</button></p> }
              <div class="flex flex-wrap gap-4 text-xs text-purple-300"><button type="button" class="hover:underline" (click)="draft.copyLayer(layer)">Copiar parâmetros</button>
                @if (draft.copiedLayer(); as copied) { @if (copied.key !== layer.key) { <button type="button" class="hover:underline" (click)="draft.pasteLayer(scene(), layer.key)">Colar os de “{{ copied.name || 'Sem nome' }}”</button> } }</div>
              @for (group of controls; track group.name) { <div><h3 class="text-xs font-bold text-gray-300 mb-2">{{ group.name }}</h3><div class="grid sm:grid-cols-2 gap-x-6 gap-y-3">@for (control of group.slots; track control.key) {
                <app-game-slider [label]="control.label" [hint]="control.hint" [unit]="control.unit" [min]="control.min" [max]="control.max" [step]="control.step" [value]="layer[control.key]" (valueChange)="setNumber(layer.key, control.key, $event)" /> }</div></div> }
            </div>
          </details>
        }
        @if (layers().length < max) { <div class="panel p-4 border-dashed"><span class="field-label">Camada nova</span>@for (empty of [scene() + layers().length]; track empty) { <app-image-input label="Clique para enviar a imagem da camada" height="h-20" [url]="null" (urlChange)="$event && draft.addLayer(scene(), $event)" /> }
          <p class="text-[11px] text-gray-500 mt-2">A de trás: 1920 × 1080 px, cheia. As da frente: 1920 × 540 px, com fundo transparente. Até {{ max }} por cenário; menos camadas deixam o jogo mais leve no celular.</p></div> }
      </section>
      @if (order(); as sent) { <div class="panel overflow-hidden xl:sticky xl:top-6"><div class="px-5 py-3 flex items-center justify-between gap-3"><div><h2 class="panel-title">Prévia</h2><p class="text-xs text-gray-500 mt-1">Passa uma peça de cada, já com o que você ainda não salvou. “Experimentar” joga neste cenário.</p></div>
        <button type="button" class="btn-ghost whitespace-nowrap" [attr.aria-pressed]="isTall()" (click)="isTall.set(!isTall())">{{ isTall() ? 'Ver no computador' : 'Ver no celular' }}</button></div><app-game-preview [code]="draft.saved()!.code" [order]="sent" [isTall]="isTall()" /></div> }
    </div>
    <section class="space-y-4"><div><h2 class="panel-title">Peças da pista</h2><p class="text-xs text-gray-500 mt-1">“Fixa” é uma imagem só. “Animada” é uma tira com os quadros lado a lado. Fora da medida, ela é ajustada ao enviar. O tamanho muda só o desenho, e não a área que machuca.</p></div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">@for (slot of pieces(); track slot.key) { <div class="panel p-4"><app-game-piece [slot]="slot" /></div> }</div></section>
    <section class="space-y-4"><div><h2 class="panel-title">Chão</h2><p class="text-xs text-gray-500 mt-1">O meio da ilha se repete até o comprimento dela, então estas imagens são sempre fixas.</p></div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">@for (slot of grounds(); track slot.key) { <div class="panel p-4"><span class="field-label">{{ slot.label }}</span><app-image-input fit="object-contain p-2" [clearable]="!!draft.config()!.assets[slot.key]" [url]="draft.url(slot.key)" (urlChange)="draft.setAsset(slot, $event)" /><p class="text-[11px] text-gray-500 mt-1">{{ slot.hint }}</p></div> }</div></section>`,
})
export class GameScenesComponent {
  readonly draft = inject(GameDraft);
  readonly scenes = computed(() => groupsOf(this.draft.slots().filter(({ key }) => key.startsWith('scenes/'))).map(({ name, slots }) => ({ key: slots[0].key.split('/')[1], name: name.replace('Cenário: ', '') })));
  readonly scene = signal('floresta');
  private readonly own = computed(() => this.draft.slots().filter(({ key }) => key.startsWith(`scenes/${this.scene()}/`)));
  readonly pieces = computed(() => this.own().filter(({ sprite }) => sprite));
  readonly grounds = computed(() => this.own().filter(({ sprite }) => !sprite));
  readonly layers = computed(() => { this.draft.config(); return this.draft.layers(this.scene()); });
  readonly order = computed(() => { const order = this.draft.order(); return order && { ...order, scene: this.scene() }; });
  readonly isTall = signal(false);
  readonly controls = groupsOf(LAYER_CONTROLS);
  readonly max = MAX_LAYERS;
  /** As imagens que deixariam uma linha na emenda, já conferidas. */
  readonly seams = signal<Record<string, boolean>>({});
  readonly link = assetUrl;
  readonly sceneName = computed(() => this.scenes().find(({ key }) => key === this.scene())?.name ?? '');
  readonly Copy = Copy;
  readonly Paste = Paste;
  readonly Up = Up;
  readonly Down = Down;
  readonly Trash2 = Trash2;

  constructor() {
    effect(() => {
      for (const { imageUrl } of this.layers()) {
        if (this.checked.has(imageUrl)) continue;
        this.checked.add(imageUrl);
        void hasSeam(assetUrl(imageUrl)!).then((isBroken) => this.seams.update((known) => ({ ...known, [imageUrl]: isBroken })));
      }
    });
  }
  setNumber(layer: string, key: keyof GameLayer, value: number) { this.draft.setLayer(this.scene(), layer, { [key]: value }); }
  private readonly checked = new Set<string>();
}
