import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, linkedSignal, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideCalendarClock as CalendarClock, LucideDynamicIcon, LucideFolders as Folders, LucideHistory as History, LucidePlus as Plus, LucideRefreshCw as RefreshCw, LucideUndo2 as Undo2, LucideUsers as Users } from '@lucide/angular';
import { RouterLink } from '@angular/router';
import { debounceTime, Observable, Subject } from 'rxjs';
import { Cosmetic, CosmeticsService, FcRarity, FortcardsAudience, FortcardsCard, FortcardsCardFilter, FortcardsCardPage, FortcardsCardStatus, FortcardsGroup, FortcardsSeason, FortcardsService, FortcardsSource, FortcardsStatusResult, RenderTemplate, RenderTemplatesService } from '../../../core/api/generated';
import { RARITIES } from '../../../shared/components/fabric-editor/card-canvas';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, confirmTwice, request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { FortcardsAudiencesComponent } from './audiences-modal';
import { FortcardsDeliverComponent } from './deliver-modal';
import { FortcardsGroupsComponent } from './groups-modal';
import { FortcardsHistoryComponent } from './history-modal';
import { CARD_STATUS, CARD_STATUS_OPTIONS, changedCards, periodOptions, SOURCE_OPTIONS, SOURCES, toggled, undoneCards } from './labels';
import { FortcardsPagerComponent } from './pager';
import { FortcardsSchedulesComponent, ScheduleScope } from './schedules-modal';

const PAGE_SIZE = 40;
/** O limite da API para cards escolhidos um a um. Um filtro inteiro não tem limite. */
const MAX_MARKED = 500;

const BATCH_ACTIONS = [
  { value: 'status', label: 'Mudar a situação' }, { value: 'source', label: 'Mudar a origem' }, { value: 'rarity', label: 'Mudar a raridade' },
  { value: 'join', label: 'Pôr em um grupo' }, { value: 'leave', label: 'Tirar de um grupo' }, { value: 'audience', label: 'Definir quem recebe' }, { value: 'schedule', label: 'Agendar' },
] as const;
type BatchAction = typeof BATCH_ACTIONS[number]['value'];

/** Card em edição. Sem `id`, é um card novo e a skin ainda precisa ser escolhida. */
interface CardForm {
  id: number | null; cosmeticId: number | null; name: string; art: string | null;
  /** Nula segue a do catálogo. */
  rarity: FcRarity | null; catalogRarity: FcRarity | null;
  source: FortcardsSource; status: FortcardsCardStatus; price: number | null; imageUrl: string | null; templateCode: string | null; groupIds: ReadonlySet<number>; audienceIds: ReadonlySet<number>;
}

@Component({
  selector: 'app-fortcards-cards',
  host: { class: 'block space-y-4' },
  imports: [AssetUrlPipe, DatePipe, DecimalPipe, FormsModule, FortcardsAudiencesComponent, FortcardsDeliverComponent, FortcardsGroupsComponent, FortcardsHistoryComponent, FortcardsPagerComponent, FortcardsSchedulesComponent, ImageInputComponent, LucideDynamicIcon, ModalComponent, RouterLink],
  template: `
    <div class="flex flex-wrap items-center justify-end gap-3">
      <button type="button" class="btn-ghost" (click)="managing.set(true)"><svg [lucideIcon]="Folders" class="h-4 w-4"></svg> Eventos e grupos</button>
      <button type="button" class="btn-ghost" (click)="managingAudiences.set(true)"><svg [lucideIcon]="Users" class="h-4 w-4"></svg> Quem pode receber</button>
      <button type="button" class="btn-ghost" (click)="scheduling.set({ scope: null, target: '' })"><svg [lucideIcon]="CalendarClock" class="h-4 w-4"></svg> Agendamentos</button>
      <button type="button" class="btn-ghost" (click)="viewingHistory.set(true)"><svg [lucideIcon]="History" class="h-4 w-4"></svg> Histórico</button>
      <button type="button" class="btn-ghost" [disabled]="saving()" (click)="sync()"><svg [lucideIcon]="RefreshCw" class="h-4 w-4"></svg> Trazer skins novas</button>
      <button type="button" class="btn-primary" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo card</button>
    </div>
    <section class="panel p-5 space-y-4" aria-labelledby="fc-filters">
      <div class="flex flex-wrap items-center gap-3"><h2 id="fc-filters" class="panel-title flex-1">Filtrar a lista</h2>
        <p class="text-[11px] text-gray-500">Estes campos só escolhem o que aparece. Nada é alterado aqui.</p>
        <button type="button" class="btn-ghost" [disabled]="!isFiltered()" (click)="clearFilters()">Limpar filtros</button></div>
      <div><label class="field-label" for="fc-search">Buscar</label><input id="fc-search" type="search" class="field" placeholder="Nome, número ou ID da skin" [(ngModel)]="search" (ngModelChange)="typed.next()"></div>
    <div class="grid grid-cols-2 lg:grid-cols-6 gap-3">
      <div><label class="field-label" for="fc-group">Evento ou grupo</label><select id="fc-group" class="field" [(ngModel)]="groupId" (ngModelChange)="load(1)"><option [ngValue]="null">Todos</option>
        <optgroup label="Eventos">@for (item of events(); track item.id) { <option [ngValue]="item.id">{{ item.name }} ({{ item.cards }})</option> }</optgroup>
        @if (customGroups().length) { <optgroup label="Grupos do painel">@for (item of customGroups(); track item.id) { <option [ngValue]="item.id">{{ item.name }} ({{ item.cards }})</option> }</optgroup> }</select></div>
      <div><label class="field-label" for="fc-period">Capítulo e temporada</label><select id="fc-period" class="field" [(ngModel)]="period" (ngModelChange)="load(1)"><option value="">Todos</option>
        @for (chapter of periods(); track chapter.label) { <optgroup [label]="chapter.label">@for (item of chapter.options; track item.value) { <option [value]="item.value">{{ item.label }} ({{ item.cards }})</option> }</optgroup> }</select></div>
      <div><label class="field-label" for="fc-rarity">Raridade</label><select id="fc-rarity" class="field" [(ngModel)]="rarity" (ngModelChange)="load(1)"><option value="">Todas</option>@for (item of rarities(); track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
      <div><label class="field-label" for="fc-source">Origem</label><select id="fc-source" class="field" [(ngModel)]="source" (ngModelChange)="load(1)"><option value="">Todas</option>@for (item of sources; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
      <div><label class="field-label" for="fc-status">Situação</label><select id="fc-status" class="field" [(ngModel)]="status" (ngModelChange)="load(1)"><option value="">Todas</option>@for (item of statuses; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
      <div><label class="field-label" for="fc-audience">Quem recebe</label><select id="fc-audience" class="field" [(ngModel)]="audienceId" (ngModelChange)="load(1)"><option [ngValue]="null">Qualquer grupo</option>@for (item of audiences(); track item.id) { <option [ngValue]="item.id">{{ item.name }} ({{ item.cards }})</option> }</select></div>
    </div>
    </section>

    @if (review() || needsReview()) {
      <div class="panel p-3 flex flex-wrap items-center gap-3 text-sm border-amber-500/30">
        <p class="flex-1 min-w-60 text-gray-300">@if (review()) { <b class="text-amber-400">{{ review() | number: '1.0-0' : 'pt-BR' }} {{ review() === 1 ? 'card saiu' : 'cards saíram' }} no dia em que uma temporada começou</b> e podem ser do Passe de Batalha. Até você conferir, saem no /card como Loja de Itens. Selecione-os e escolha “Mudar a origem”. } @else { Todas as origens foram conferidas. }</p>
        <button type="button" class="btn-ghost" [attr.aria-pressed]="needsReview()" (click)="showReview(!needsReview())">{{ needsReview() ? 'Voltar à lista' : 'Conferir origem' }}</button>
      </div>
    }

    @if (lastChange(); as change) {
      <div class="panel p-3 flex flex-wrap items-center gap-3 text-sm border-green-500/30" role="status">
        <p class="flex-1 min-w-60 text-gray-300">{{ change.text }}</p>
        <button type="button" class="btn-ghost" [disabled]="saving()" (click)="undoLast(change.id)"><svg [lucideIcon]="Undo2" class="h-4 w-4"></svg> Desfazer</button>
        <button type="button" class="btn-ghost" (click)="lastChange.set(null)">Dispensar</button>
      </div>
    }

    @if (result(); as page) {
      <div class="flex flex-wrap items-center gap-2 pt-2">
        <p class="flex-1 min-w-40 text-sm font-bold text-gray-200">{{ page.total | number: '1.0-0' : 'pt-BR' }} {{ page.total === 1 ? 'card encontrado' : 'cards encontrados' }}</p>
        @if (page.total) {
          <button type="button" class="btn-ghost" [disabled]="loading() || allSelected()" (click)="selectPage()">Selecionar esta página ({{ page.items.length }})</button>
          @if (page.total > page.items.length) { <button type="button" class="btn-ghost" [disabled]="loading() || allSelected()" (click)="selectAll()">Selecionar todos os {{ page.total | number: '1.0-0' : 'pt-BR' }}</button> }
          @if (selectedCount()) { <button type="button" class="btn-ghost" (click)="clearSelection()">Limpar seleção</button> }
        }
      </div>
      <ul class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" [class.opacity-50]="loading()">
        @for (card of page.items; track card.id) {
          <li class="panel overflow-hidden relative" [class.!border-purple-500]="isSelected(card.id)">
            <label class="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-black/60 flex"><input type="checkbox" class="accent-purple-500" [checked]="isSelected(card.id)" [disabled]="allSelected()" (change)="toggle(card.id)" [attr.aria-label]="'Selecionar ' + card.name"></label>
            <button type="button" class="w-full text-left hover:bg-white/5 transition-colors" (click)="edit(card)">
              <span class="block h-40 bg-[#06040e]">@if (card.imageUrl) { <img [src]="card.imageUrl | assetUrl" alt="" loading="lazy" class="h-full w-full object-contain"> } @else { <span class="h-full flex items-center justify-center text-xs text-gray-600">Sem arte</span> }</span>
              <span class="block p-3 space-y-1.5"><span class="block font-bold text-sm truncate">{{ card.name }}</span>
                <span class="block text-[11px] text-gray-500 truncate">#{{ card.id }} · {{ rarityName(card.rarityKey) }}{{ card.hasCustomRarity ? '*' : '' }} · {{ sourceLabels[card.source] }}</span>
                @if (card.groupIds.length) { <span class="block text-[11px] text-purple-300 truncate">{{ groupNames(card.groupIds) }}</span> }
                <span class="flex flex-wrap items-center gap-1.5"><span class="badge" [class]="labels[card.status].badge">{{ labels[card.status].label }}</span>@if (card.templateCode) { <span class="badge bg-purple-600/20 text-purple-300">Especial</span> }@if (exclusive(card); as label) { <span class="badge bg-cyan-500/10 text-cyan-300">{{ label }}</span> }@if (card.needsReview) { <span class="badge bg-amber-500/10 text-amber-400">Conferir origem</span> }<span class="text-[11px] text-gray-500">{{ card.owned }} nos álbuns</span></span>
                @if (card.scheduledFor) { <span class="block text-[11px] text-purple-300">Disponível em {{ card.scheduledFor | date: 'dd/MM/yyyy HH:mm' }}</span> }</span>
            </button>
          </li>
        } @empty { <li class="col-span-full panel p-8 text-center text-sm text-gray-500">Nenhum card encontrado.</li> }
      </ul>
      <app-fortcards-pager [page]="page$()" [total]="page.total" [pageSize]="pageSize" (changed)="load($event)"></app-fortcards-pager>
      @if (selectedCount()) {
        <section class="sticky bottom-4 z-20 rounded-2xl border-2 border-purple-500 bg-[#1a1033] shadow-2xl p-4 flex flex-wrap items-end gap-3" aria-labelledby="fc-batch">
          <div class="flex-1 min-w-52"><h2 id="fc-batch" class="font-bold text-white">Alterar {{ target() }}</h2>
            <p class="text-[11px] text-purple-200">{{ tooMany() ? 'Dá para marcar até 500 cards um a um. Filtre e use “Selecionar todos”.' : allSelected() ? 'Todas as páginas do filtro, e não só esta.' : 'A seleção continua ao mudar de página.' }}</p></div>
          <div><label class="field-label" for="fc-batch-action">O que fazer</label>
            <select id="fc-batch-action" class="field !w-auto" [ngModel]="batchAction()" (ngModelChange)="batchAction.set($event)"><option value="">Escolha...</option>@for (item of batchActions; track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
          @if (batchAction() && batchAction() !== 'schedule') {
            <div><label class="field-label" for="fc-batch-value">Para</label>
              <select id="fc-batch-value" class="field !w-auto" [ngModel]="batchValue()" (ngModelChange)="batchValue.set($event)"><option value="">Escolha...</option>@for (item of batchValues(); track item.value) { <option [value]="item.value">{{ item.label }}</option> }</select></div>
          }
          <button type="button" class="btn-ghost" (click)="clearSelection()">Cancelar</button>
          <button type="button" class="btn-primary" [disabled]="saving() || loading() || tooMany() || !batchAction() || (batchAction() !== 'schedule' && !batchValue())" (click)="applyBatch()">{{ saving() ? 'Alterando...' : batchAction() === 'schedule' ? 'Escolher datas' : 'Revisar alteração' }}</button>
        </section>
      }
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os cards.' }}</p> }

    @if (form(); as item) {
      <app-modal [heading]="item.id ? '#' + item.id + ' ' + item.name : 'Novo card'" (closed)="form.set(null)">
        <div class="grid md:grid-cols-[220px_1fr] gap-6">
          <div class="space-y-2">
            <span class="field-label">Arte própria (opcional)</span>
            <app-image-input height="h-56" fit="object-contain" label="Usar outra arte" [url]="item.imageUrl" (urlChange)="patch({ imageUrl: $event ?? null })"></app-image-input>
            @if (!item.imageUrl && item.art) { <img [src]="item.art | assetUrl" alt="Arte do catálogo" class="h-32 w-full object-contain"><p class="text-[11px] text-gray-500 text-center">Arte do catálogo, usada agora.</p> }
          </div>
          <div class="space-y-4">
            @if (!item.id) {
              <div><label class="field-label" for="fc-skin">Skin do catálogo</label>
                <input id="fc-skin" type="search" class="field" autocomplete="off" placeholder="Digite o nome da skin" [(ngModel)]="skinSearch" (ngModelChange)="skinTyped.next($event)">
                <ul class="mt-2 max-h-56 overflow-y-auto custom-scrollbar space-y-1">@for (skin of skins(); track skin.id) {
                  <li><button type="button" class="w-full p-2 rounded-lg flex items-center gap-3 text-left text-sm hover:bg-white/5" [class.bg-white/10]="item.cosmeticId === skin.id" (click)="patch({ cosmeticId: skin.id, name: skin.name, art: skin.imageUrl ?? skin.thumbnailUrl })">
                    @if (skin.thumbnailUrl) { <img [src]="skin.thumbnailUrl | assetUrl" alt="" loading="lazy" class="h-9 w-9 object-contain"> } {{ skin.name }}</button></li>
                }</ul>
                @if (item.cosmeticId) { <p class="text-xs text-green-400 mt-1">Escolhida: {{ item.name }}</p> }</div>
            }
            <div><label class="field-label" for="fc-card-source">Origem</label><select id="fc-card-source" class="field" [ngModel]="item.source" (ngModelChange)="patch({ source: $event })">@for (option of sources; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select>
              <p class="text-[11px] text-gray-500 mt-1">O /card sorteia os da Loja de Itens e o /estrela, os do Passe de Batalha. As do Clube saem pelo /clube. Os das outras origens ficam no catálogo, mas nenhum comando os sorteia ainda.</p></div>
            <div class="grid sm:grid-cols-2 gap-4">
              <div><label class="field-label" for="fc-card-status">Situação</label><select id="fc-card-status" class="field" [ngModel]="item.status" (ngModelChange)="patch({ status: $event })">@for (option of statuses; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select></div>
              <div><label class="field-label" for="fc-card-price">Preço em V-Bucks</label><input id="fc-card-price" type="number" min="0" max="100000" class="field" [ngModel]="item.price" (ngModelChange)="patch({ price: $event })"></div>
            </div>
            <div><label class="field-label" for="fc-card-rarity">Raridade</label><select id="fc-card-rarity" class="field" [ngModel]="item.rarity" (ngModelChange)="patch({ rarity: $event })"><option [ngValue]="null">A do catálogo{{ item.catalogRarity ? ' (' + rarityName(item.catalogRarity) + ')' : '' }}</option>@for (option of rarities(); track option.value) { <option [ngValue]="option.value">{{ option.label }}</option> }</select>
              <p class="text-[11px] text-gray-500 mt-1">Muda o selo, as cores e as artes deste card no bot e no site. A atualização diária do catálogo não desfaz a escolha. O nome e as cores de cada raridade ficam em <a class="text-purple-400 underline" routerLink="/fortcards/raridades">FortCards &gt; Raridades</a>.</p></div>
            <div><label class="field-label" for="fc-card-template">Modelo do card</label><select id="fc-card-template" class="field" [ngModel]="item.templateCode" (ngModelChange)="patch({ templateCode: $event })"><option [ngValue]="null">O mesmo dos outros cards</option>@for (option of templates(); track option.id) { <option [ngValue]="option.code">{{ option.name }}</option> }</select>
              <p class="text-[11px] text-gray-500 mt-1">Com um modelo próprio, o card fica marcado como especial no bot e no site. Crie outros no <a class="text-purple-400 underline" routerLink="/ferramentas/fabric">Editor Fabric</a>, copiando um modelo de card e publicando.</p></div>
            @if (item.id && groups().length) {
              <fieldset><legend class="field-label">Eventos e grupos</legend>
                <div class="flex flex-wrap gap-2">@for (group of groups(); track group.id) {
                  <label class="px-2.5 py-1.5 rounded-lg border border-gray-800 text-xs flex items-center gap-2 cursor-pointer hover:bg-white/5"><input type="checkbox" class="accent-purple-500" [checked]="item.groupIds.has(group.id)" (change)="toggleGroup(group.id)"> {{ group.name }}</label>
                }</div></fieldset>
            }
            <fieldset><legend class="field-label">Quem pode receber</legend>
              <div class="flex flex-wrap gap-2">@for (audience of audiences(); track audience.id) {
                <label class="px-2.5 py-1.5 rounded-lg border border-gray-800 text-xs flex items-center gap-2 cursor-pointer hover:bg-white/5"><input type="checkbox" class="accent-purple-500" [checked]="item.audienceIds.has(audience.id)" (change)="toggleAudience(audience)"> {{ audience.name }}</label>
              }</div>
              <p class="text-[11px] text-gray-500 mt-1">{{ audienceHint(item) }}</p></fieldset>
            <p class="text-[11px] text-gray-500">Tirar um card dos pacotinhos não o remove de quem já tem. Nome, descrição e temporada vêm do catálogo de cosméticos.</p>
          </div>
        </div>
        <div footer class="flex justify-end gap-2">@if (item.id) { <button type="button" class="btn-ghost mr-auto" (click)="deliver(item.id)">Entregar a alguém</button> }<button type="button" class="btn-ghost" (click)="form.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.cosmeticId" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }

    @if (managing()) { <app-fortcards-groups [groups]="groups()" [periods]="periods()" (viewPeriod)="showPeriod($event)" (closed)="managing.set(false)" (changed)="refresh()" (view)="viewGroup($event)"></app-fortcards-groups> }
    @if (viewingHistory()) { <app-fortcards-history (closed)="viewingHistory.set(false)" (changed)="lastChange.set(null); refresh()"></app-fortcards-history> }
    @if (managingAudiences()) { <app-fortcards-audiences [audiences]="audiences()" (closed)="managingAudiences.set(false)" (changed)="loadAudiences()" (view)="viewAudience($event)"></app-fortcards-audiences> }
    @if (delivering(); as card) { <app-fortcards-deliver [card]="card" (closed)="delivering.set(null)" (delivered)="delivering.set(null); refresh()"></app-fortcards-deliver> }
    @if (scheduling(); as item) { <app-fortcards-schedules [scope]="item.scope" [target]="item.target" (closed)="scheduling.set(null)" (changed)="refresh()"></app-fortcards-schedules> }`,
})
export class FortcardsCardsComponent {
  private readonly api = inject(FortcardsService);
  private readonly cosmetics = inject(CosmeticsService);
  private readonly renderApi = inject(RenderTemplatesService);
  /** Só modelos publicados que recebem os dados de um card. */
  readonly templates = signal<RenderTemplate[]>([]);
  /** Quantos cards têm a origem a conferir. */
  readonly review = input(0);
  readonly changed = output<void>();
  readonly result = signal<FortcardsCardPage | null>(null);
  readonly page$ = signal(1);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly empty: ReadonlySet<number> = new Set();
  readonly selected = signal<ReadonlySet<number>>(this.empty);
  /** Todos os cards do filtro, em todas as páginas. */
  readonly allSelected = signal(false);
  readonly selectedCount = computed(() => this.allSelected() ? this.result()?.total ?? 0 : this.selected().size);
  readonly tooMany = computed(() => !this.allSelected() && this.selected().size > MAX_MARKED);
  readonly viewingHistory = signal(false);
  readonly lastChange = signal<{ id: number; text: string } | null>(null);
  readonly batchActions = BATCH_ACTIONS;
  readonly batchAction = signal<BatchAction | ''>('');
  /** O valor escolhido é da ação: trocar uma apaga o outro. */
  readonly batchValue = linkedSignal({ source: () => this.batchAction(), computation: () => '' });
  readonly batchValues = computed((): { value: string; label: string }[] => {
    const named = (items: { id: number; name: string }[]) => items.map(({ id, name }) => ({ value: String(id), label: name }));
    switch (this.batchAction()) {
      case 'status': return CARD_STATUS_OPTIONS;
      case 'source': return SOURCE_OPTIONS;
      case 'rarity': return [{ value: 'catalog', label: 'A do catálogo' }, ...this.rarities()];
      case 'join': case 'leave': return named(this.groups());
      case 'audience': return [{ value: '0', label: 'Regra automática' }, ...named(this.audiences())];
      default: return [];
    }
  });
  readonly form = signal<CardForm | null>(null);
  readonly skins = signal<Cosmetic[]>([]);
  readonly groups = signal<FortcardsGroup[]>([]);
  readonly events = computed(() => this.groups().filter((group) => group.kind === 'event'));
  readonly customGroups = computed(() => this.groups().filter((group) => group.kind === 'custom'));
  private readonly seasons = signal<FortcardsSeason[]>([]);
  readonly periods = computed(() => periodOptions(this.seasons()));
  /** Grupos de pessoas que podem receber cards. */
  readonly audiences = signal<FortcardsAudience[]>([]);
  readonly managingAudiences = signal(false);
  readonly delivering = signal<FortcardsCard | null>(null);
  readonly managing = signal(false);
  readonly scheduling = signal<{ scope: ScheduleScope | null; target: string } | null>(null);
  readonly needsReview = signal(false);
  /** O filtro da lista que está na tela. É ele que vale em uma ação em lote, e não o que ainda está sendo digitado. */
  private readonly applied = signal<FortcardsCardFilter>({});
  readonly target = computed(() => {
    const count = this.selectedCount();
    const cards = count === 1 ? '1 card' : `${count.toLocaleString('pt-BR')} cards`;
    return !this.allSelected() ? `${cards} ${count === 1 ? 'selecionado' : 'selecionados'}` : this.isFiltered() ? `${cards} do filtro` : `o catálogo inteiro (${cards})`;
  });
  readonly typed = new Subject<void>();
  readonly skinTyped = new Subject<string>();
  /** Com os nomes dados em FortCards > Raridades. */
  readonly rarities = signal(RARITIES as { value: FcRarity; label: string }[]);
  readonly sources = SOURCE_OPTIONS;
  readonly sourceLabels = SOURCES;
  readonly statuses = CARD_STATUS_OPTIONS;
  readonly labels = CARD_STATUS;
  readonly pageSize = PAGE_SIZE;
  readonly CalendarClock = CalendarClock;
  readonly Folders = Folders;
  readonly History = History;
  readonly Undo2 = Undo2;
  readonly Plus = Plus;
  readonly RefreshCw = RefreshCw;
  readonly Users = Users;
  search = '';
  source: FortcardsSource | '' = '';
  status: FortcardsCardStatus | '' = '';
  rarity: FcRarity | '' = '';
  period = '';
  groupId: number | null = null;
  audienceId: number | null = null;
  skinSearch = '';
  private lastLoad = 0;

  constructor() {
    this.typed.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => void this.load(1));
    this.skinTyped.pipe(debounceTime(350), takeUntilDestroyed(inject(DestroyRef))).subscribe((text) => void this.findSkins(text));
    void this.load(1);
    void this.loadGroups();
    void this.loadAudiences();
    void request(this.renderApi.listRenderTemplates('fortcards')).then((list) =>
      this.templates.set((list ?? []).filter((item) => (item.baseCode ?? item.code) === 'fortcards_card' && item.publishedVersion)));
    void this.loadSeasons();
    void request(this.api.listFortcardsRarities()).then((list) => { if (list) this.rarities.set(list.map(({ key, style }) => ({ value: key, label: style.name }))); });
  }

  rarityName(key: FcRarity) { return this.rarities().find((item) => item.value === key)?.label ?? key; }

  private async loadSeasons() {
    const seasons = await request(this.api.listFortcardsSeasons());
    if (seasons) this.seasons.set(seasons);
  }

  async loadAudiences() {
    const audiences = await request(this.api.listFortcardsAudiences());
    if (!audiences) return;
    this.audiences.set(audiences);
    const exists = (id: number | null) => audiences.some((audience) => audience.id === id);
    if (this.audienceId !== null && !exists(this.audienceId)) { this.audienceId = null; await this.load(1); }
  }

  private async loadGroups() {
    const groups = await request(this.api.listFortcardsGroups());
    if (!groups) return;
    this.groups.set(groups);
    const exists = (id: number | null) => groups.some((group) => group.id === id);
    if (this.groupId !== null && !exists(this.groupId)) { this.groupId = null; await this.load(1); }
  }

  private filter(): FortcardsCardFilter {
    const period = this.periods().flatMap((chapter) => chapter.options).find((option) => option.value === this.period);
    const filter = {
      search: this.search.trim() || undefined, source: this.source || undefined, status: this.status || undefined, rarity: this.rarity || undefined,
      chapter: period?.chapter, season: period?.season, groupId: this.groupId ?? undefined, needsReview: this.needsReview() || undefined, audienceId: this.audienceId ?? undefined,
    };
    return Object.fromEntries(Object.entries(filter).filter(([, value]) => value !== undefined));
  }

  async load(page = this.page$()) {
    const current = ++this.lastLoad;
    this.loading.set(true);
    const filter = this.filter();
    const result = await request(this.api.listFortcardsCards(filter.search, filter.source, filter.status, filter.rarity, filter.chapter, filter.season, filter.groupId, filter.needsReview, page, PAGE_SIZE, filter.audienceId));
    if (current !== this.lastLoad) return; // Uma busca mais nova já saiu.
    this.loading.set(false);
    if (!result) return;
    this.page$.set(page);
    // Outro filtro, outra seleção: um card marcado antes sairia da vista e seria alterado sem ninguém ver.
    if (JSON.stringify(filter) !== JSON.stringify(this.applied())) this.clearSelection();
    this.applied.set(filter);
    this.result.set(result);
  }

  toggle(id: number) { this.selected.update((ids) => toggled(ids, id)); }
  isSelected(id: number) { return this.allSelected() || this.selected().has(id); }
  selectPage() { this.selected.update((ids) => new Set([...ids, ...this.result()?.items.map((card) => card.id) ?? []])); }
  selectAll() { this.selected.set(this.empty); this.allSelected.set(true); }
  clearSelection() { this.selected.set(this.empty); this.allSelected.set(false); this.batchAction.set(''); }
  readonly isFiltered = computed(() => Object.keys(this.applied()).length > 0);
  clearFilters() { this.audienceId = null; this.needsReview.set(false); this.resetFilters(); void this.load(1); }
  toggleGroup(id: number) { this.patch({ groupIds: toggled(this.form()!.groupIds, id) }); }
  groupNames(ids: number[]) { return this.groups().filter((group) => ids.includes(group.id)).map((group) => group.name).join(', '); }
  viewGroup(id: number) { this.managing.set(false); this.groupId = id; void this.load(1); }
  private resetFilters() { [this.search, this.source, this.status, this.rarity, this.period, this.groupId] = ['', '', '', '', '', null]; }
  viewAudience(id: number) {
    this.managingAudiences.set(false);
    this.audienceId = id;
    this.resetFilters();
    void this.load(1);
  }
  showPeriod(value: string) { this.managing.set(false); this.groupId = null; this.period = value; void this.load(1); }
  /** A conferência olha o catálogo inteiro: os outros filtros sairiam da vista e esconderiam cards. */
  showReview(on: boolean) {
    this.needsReview.set(on);
    this.audienceId = null;
    this.resetFilters();
    void this.load(1);
  }
  exclusive(card: FortcardsCard) {
    const chosen = this.audiences().filter((audience) => card.audienceIds.includes(audience.id));
    return !card.exclusiveTo ? null : chosen.length ? `Só ${chosen.map((audience) => audience.name).join(', ')}` : 'Só Clubinho';
  }
  /** "Todos" já inclui os outros grupos, e escolher outro o desmarca. */
  toggleAudience(audience: FortcardsAudience) {
    const everyone = this.audiences().find((item) => item.code === 'all')?.id;
    const ids = this.form()!.audienceIds;
    if (audience.code === 'all') return this.patch({ audienceIds: ids.has(audience.id) ? this.empty : new Set([audience.id]) });
    this.patch({ audienceIds: new Set([...toggled(ids, audience.id)].filter((id) => id !== everyone)) });
  }
  audienceHint(item: CardForm) {
    if (!item.audienceIds.size) return `Sem escolha, vale a regra automática: ${item.source === 'crew' ? 'só os membros do Clubinho recebem as skins do Clube' : 'todos podem receber'}.`;
    return 'Só quem está em um dos grupos marcados recebe este card nos pacotinhos, na loja e nas trocas.';
  }
  deliver(id: number) {
    const card = this.result()?.items.find((item) => item.id === id);
    this.form.set(null);
    if (card) this.delivering.set(card);
  }
  schedule() { this.scheduling.set({ scope: this.scope(), target: this.target() }); }
  patch(change: Partial<CardForm>) { this.form.update((item) => item && { ...item, ...change }); }

  create() {
    this.skinSearch = '';
    this.skins.set([]);
    this.form.set({ id: null, cosmeticId: null, name: '', art: null, rarity: null, catalogRarity: null, source: 'itemshop', status: 'available', price: null, imageUrl: null, templateCode: null, groupIds: this.empty, audienceIds: this.empty });
  }

  edit(card: FortcardsCard) {
    this.form.set({
      id: card.id, cosmeticId: card.cosmeticId, name: card.name, art: card.customImageUrl ? null : card.imageUrl ?? null,
      rarity: card.hasCustomRarity ? card.rarityKey : null, catalogRarity: card.catalogRarity,
      source: card.source, status: card.status, price: card.price ?? null, imageUrl: card.customImageUrl ?? null, templateCode: card.templateCode ?? null, groupIds: new Set(card.groupIds), audienceIds: new Set(card.audienceIds),
    });
  }

  private async findSkins(text: string) {
    if (text.trim().length < 2) return this.skins.set([]);
    const found = await request(this.cosmetics.searchCosmetics(text.trim(), 'br', 'outfit', undefined, undefined, 1, 12));
    if (text === this.skinSearch) this.skins.set(found?.data ?? []);
  }

  async save() {
    const { id, cosmeticId, rarity, source, status, price, imageUrl, templateCode, groupIds, audienceIds } = this.form()!;
    const input = { source, status, price, imageUrl, templateCode, rarity };
    this.saving.set(true);
    const saved = await request(id ? this.api.updateFortcardsCard(id, input) : this.api.createFortcardsCard({ ...input, cosmeticId: cosmeticId! }), 'Card salvo.');
    const current = this.result()?.items.find((card) => card.id === id);
    const before = current?.groupIds ?? [];
    const changes = !saved || !id ? [] : this.groups().filter((group) => groupIds.has(group.id) !== before.includes(group.id));
    for (const group of changes) await request(this.api.setFortcardsGroupCards(group.id, { cardIds: [id!], isMember: groupIds.has(group.id) }));
    const audiencesBefore = current?.audienceIds ?? [];
    if (saved && (audiencesBefore.length !== audienceIds.size || audiencesBefore.some((audience) => !audienceIds.has(audience)))) {
      await request(this.api.setFortcardsCardsAudience({ cardIds: [saved.id], audienceIds: [...audienceIds] }));
    }
    this.saving.set(false);
    if (!saved) return;
    this.form.set(null);
    await this.refresh();
  }

  private scope(): ScheduleScope {
    return this.allSelected() ? { filter: this.applied() } : { cardIds: [...this.selected()] };
  }

  private async batch(heading: string, text: string, button: string, call: (scope: ScheduleScope) => Observable<FortcardsStatusResult>) {
    // O que foi confirmado é o que vai: a seleção não muda enquanto a pergunta está aberta.
    const [scope, target] = [this.scope(), this.target()];
    if (!(await confirmTwice(heading, `Vale para ${target}. ${text}`, this.selectedCount(), button))) return;
    this.saving.set(true);
    const result = await request(call(scope));
    this.saving.set(false);
    if (!result) return;
    toast('success', changedCards(result.updated));
    this.lastChange.set(result.changeId ? { id: result.changeId, text: `${heading.replace(/\?$/, '')}: ${changedCards(result.updated)}` } : null);
    this.clearSelection();
    await this.refresh();
  }

  applyBatch() {
    const value = this.batchValue();
    const label = this.batchValues().find((item) => item.value === value)?.label ?? '';
    switch (this.batchAction()) {
      case 'schedule': return this.schedule();
      case 'status': return this.batch(`Mudar a situação para “${label}”?`, value === 'available'
        ? 'Eles passam a sair nos pacotinhos conforme a origem de cada um. Entre os pendentes há personagens sem lançamento e nomes provisórios.'
        : 'Eles deixam de sair nos pacotinhos. Quem já tem continua com eles.', 'Alterar', (scope) => this.api.setFortcardsCardStatus({ ...scope, status: value as FortcardsCardStatus }));
      case 'source': return this.batch(`Mudar a origem para “${label}”?`, 'A situação dos cards não muda, e eles contam como conferidos. O /card sorteia só os da Loja de Itens e o /estrela, os do Passe de Batalha.', 'Alterar',
        (scope) => this.api.setFortcardsCardStatus({ ...scope, source: value as FortcardsSource }));
      case 'rarity': return value === 'catalog'
        ? this.batch('Voltar à raridade do catálogo?', 'Cada card volta à raridade que tem no jogo.', 'Alterar', (scope) => this.api.setFortcardsCardsRarity({ ...scope, rarity: null }))
        : this.batch(`Mudar a raridade para “${label}”?`, 'O selo, as cores e as artes mudam no bot e no site. A situação e a origem ficam como estão.', 'Alterar', (scope) => this.api.setFortcardsCardsRarity({ ...scope, rarity: value as FcRarity }));
      case 'join': case 'leave': {
        const isMember = this.batchAction() === 'join';
        return this.batch(`${isMember ? 'Pôr em' : 'Tirar de'} “${label}”?`, 'A situação dos cards não muda.', 'Alterar', (scope) => this.api.setFortcardsGroupCards(Number(value), { ...scope, isMember }));
      }
      case 'audience': return this.batch(`Quem recebe: “${label}”?`, value === '0'
        ? 'As skins do Clube voltam a ser só do Clubinho, e as outras, de todos.' : 'A escolha substitui a anterior. Quem já tem continua com os cards.', 'Alterar',
        (scope) => this.api.setFortcardsCardsAudience({ ...scope, audienceIds: value === '0' ? [] : [Number(value)] }));
      default: return;
    }
  }

  async undoLast(changeId: number) {
    this.saving.set(true);
    const result = await request(this.api.undoFortcardsChange(changeId));
    this.saving.set(false);
    if (!result) return;
    this.lastChange.set(null);
    toast('success', undoneCards(result));
    await this.refresh();
  }

  async sync() {
    if (!(await confirmAction('Trazer skins novas?', 'Cria um card para cada skin do catálogo que ainda não tem um e libera as que já foram lançadas. Isso também acontece sozinho todo dia. Nada do que você mudou é alterado.', 'Trazer', false))) return;
    this.saving.set(true);
    const result = await request(this.api.syncFortcardsCards());
    this.saving.set(false);
    if (!result) return;
    toast('success', result.created || result.released ? `${result.created.toLocaleString('pt-BR')} cards criados e ${result.released.toLocaleString('pt-BR')} liberados.` : 'Nenhuma skin nova.');
    await this.refresh();
  }

  async refresh() {
    this.changed.emit();
    // Tirar cards do filtro pode esvaziar a página em que se estava.
    await Promise.all([this.load(), this.loadGroups(), this.loadAudiences(), this.loadSeasons()]);
    if (!this.result()?.items.length && this.page$() > 1) await this.load(1);
  }
}
