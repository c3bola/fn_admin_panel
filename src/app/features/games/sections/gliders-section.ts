import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ComboCatalogItem, ElementarioService, GameGliderSettings } from '../../../core/api/generated';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { GameDraft } from '../game-draft';
import { GameItemFieldsComponent } from '../game-item-fields';
import { GamePieceComponent } from '../piece-input';

const MAX = 100;

/** Os paraquedas e asas-deltas com que o personagem chega na corrida. */
@Component({
  selector: 'app-game-gliders',
  imports: [FormsModule, GameItemFieldsComponent, GamePieceComponent, ToggleComponent],
  host: { class: 'block space-y-5' },
  template: `
    @let list = draft.config()!.gliders ?? [];
    <section class="panel p-5 flex items-center justify-between gap-4 text-sm text-gray-200"><span>Chegada de paraquedas<small class="block text-xs text-gray-500">O personagem desce durante a contagem do começo. Cada pessoa escolhe o dela no jogo, e o original é sempre grátis. É só aparência.</small></span><app-toggle label="Chegada de paraquedas" [checked]="draft.config()!.effects.parachute !== false" (checkedChange)="draft.set('effects', { parachute: $event })" /></section>
    <section class="panel p-5 space-y-4"><div><h2 class="panel-title">Adicionar do Fortnite</h2><p class="text-xs text-gray-500 mt-1">Paraquedas, asas-deltas e guarda-chuvas do catálogo, já recortados e no lugar em que o personagem segura.</p></div>
      <div class="flex gap-2"><input class="field" maxlength="100" aria-label="Buscar no Fortnite" placeholder="Nome no jogo: guarda-chuva, asa-delta..." [ngModel]="search()" (ngModelChange)="search.set($event)" (keydown.enter)="$event.preventDefault(); find()"><button type="button" class="btn-primary" [disabled]="searching()" (click)="find()">{{ searching() ? 'Buscando...' : 'Buscar' }}</button></div>
      @if (found(); as items) { <ul class="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-3">@for (item of items; track item.id) {
        <li><button type="button" class="w-full rounded-xl border border-gray-800 hover:border-purple-500 p-2 text-center disabled:opacity-40" [disabled]="has(item) || !!draft.fitting() || list.length >= max" (click)="addFrom(item)"><img [src]="item.imageUrl" alt="" loading="lazy" class="w-full aspect-square object-contain"><span class="block text-[11px] text-gray-300 truncate">{{ item.name }}</span><small class="text-[10px] text-gray-500">{{ has(item) ? 'Já está na lista' : 'Adicionar' }}</small></button></li>
      } @empty { <li class="col-span-full text-sm text-gray-500">Nada com esse nome.</li> }</ul> }
    </section>
    <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <section class="panel p-5"><app-game-piece [slot]="original()" /></section>
      @for (glider of list; track glider.key; let index = $index) {
        <section class="panel p-5 space-y-4" [class.opacity-60]="!glider.isEnabled">
          <app-game-item-fields [item]="glider" [isFirst]="$first" [isLast]="$last" (changed)="draft.setItem('gliders', index, $event)" (moved)="draft.moveItem('gliders', index, $event)" (removed)="remove(glider)" />
          <app-game-piece [slot]="slot(glider)" /></section>
      }
      <section class="panel p-5 space-y-3 border-dashed"><h2 class="panel-title">Paraquedas próprio</h2><p class="text-xs text-gray-500">Dê o nome e envie a sua imagem, fixa ou animada.</p>
        <div class="flex gap-2"><input class="field" maxlength="30" aria-label="Nome do paraquedas novo" placeholder="Nome" [ngModel]="name()" (ngModelChange)="name.set($event)" (keydown.enter)="$event.preventDefault(); add()"><button type="button" class="btn-primary" [disabled]="!name().trim() || list.length >= max" (click)="add()">Adicionar</button></div></section>
    </div>`,
})
export class GameGlidersComponent {
  readonly draft = inject(GameDraft);
  private readonly catalogue = inject(ElementarioService);
  readonly name = signal('');
  readonly search = signal('');
  readonly searching = signal(false);
  readonly found = signal<ComboCatalogItem[] | null>(null);
  readonly max = MAX;
  readonly original = computed(() => this.draft.slots().find(({ key }) => key === 'ui/parachute')!);

  /** Um que ainda não foi salvo tem as medidas do original. */
  slot({ key, name }: GameGliderSettings) { return { ...this.original(), key: `gliders/${key}`, label: name, defaultUrl: null, sprite: { frames: 1, fps: 10, size: 100 }, hint: 'Transparente, com o ponto em que o personagem segura no meio da borda de baixo.' }; }
  /** A imagem é recortada ao adicionar, então quem diz se já está na lista é o nome. */
  has({ name }: ComboCatalogItem): boolean { return (this.draft.config()!.gliders ?? []).some((glider) => glider.name === name.slice(0, 30)); }
  async find() {
    this.searching.set(true);
    const items = await request(this.catalogue.siteComboItems('glider', this.search().trim() || undefined, 24));
    this.searching.set(false);
    if (items) this.found.set(items.filter(({ imageUrl }) => imageUrl));
  }
  addFrom({ name, imageUrl }: ComboCatalogItem) {
    const key = this.draft.add('gliders', name.slice(0, 30));
    const slot = this.slot({ key, name, isEnabled: true, unlock: 'free', amount: 1 });
    this.draft.setAsset(slot, imageUrl);
    void this.draft.fitPiece(slot);
  }
  add() { if (this.name().trim()) { this.draft.add('gliders', this.name()); this.name.set(''); } }
  async remove({ key, name }: GameGliderSettings) {
    if (this.draft.isSaved('gliders', key) && !(await confirmAction(`Excluir ${name}?`, 'Quem comprou perde o paraquedas, sem receber os pontos de volta. Para só tirar do jogo, desligue.', 'Excluir'))) return;
    this.draft.remove('gliders', key);
  }
}
