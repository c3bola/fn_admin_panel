import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideBell as Bell,
  LucideCheckCircle2 as CheckCircle2,
  LucideDynamicIcon,
  LucideExternalLink as ExternalLink,
  LucideImage as ImageIcon,
  LucideLayers as Layers,
  LucidePalette as Palette,
  LucideRefreshCw as RefreshCw,
  LucideSave as Save,
  LucideSearch as Search,
  LucideSend as Send,
  LucideShoppingCart as ShoppingCart,
  LucideUsers as Users,
} from '@lucide/angular';
import { LojarlPreview, LojarlService, LojarlSettings, LojarlSummary } from '../../../core/api/generated';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { StatCardComponent } from '../../../shared/ui/stat-card';
import { MessageEditorComponent } from '../../../shared/ui/message-editor';
import { request } from '../../../shared/utils/feedback';
import { LojarlPostDialogComponent } from './post-dialog';
import { LojarlTargetPickerComponent } from './target-picker';

@Component({
  selector: 'app-lojarl-page',
  imports: [DatePipe, FormsModule, RouterLink, LucideDynamicIcon, PageHeaderComponent, StatCardComponent, MessageEditorComponent, LojarlPostDialogComponent, LojarlTargetPickerComponent],
  template: `
    <div class="p-6 max-w-[1320px] mx-auto space-y-6">
      <app-page-header section="Bot" [parent]="{ label: 'Rocket League', link: '/bots/' + botId() }" page="Loja Rocket League">
        <a [routerLink]="['/ferramentas/fabric']" [queryParams]="{ bot: botId(), modelo: 'lojarl_shop' }" class="btn-ghost">
          <svg [lucideIcon]="Palette" class="h-4 w-4"></svg> Editar layout no Fabric
        </a>
        <button type="button" class="btn-ghost" [disabled]="loading()" (click)="load()">
          <svg [lucideIcon]="RefreshCw" class="h-4 w-4"></svg> Atualizar
        </button>
        <button type="button" class="btn-primary" [disabled]="!summary()?.targets?.length" (click)="posting.set(true)">
          <svg [lucideIcon]="Send" class="h-4 w-4"></svg> Postar loja agora
        </button>
      </app-page-header>

      @if (loading()) {
        <div class="panel p-12 text-center text-sm text-gray-500">Consultando loja atual do Rocket League...</div>
      } @else if (summary(); as data) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <app-stat-card [icon]="ShoppingCart" label="Itens na loja" [value]="data.shop?.itemCount ?? 0" color="blue"
            [hint]="data.shop?.shopDate ? 'Data: ' + data.shop?.shopDate : 'Sem dados'"></app-stat-card>
          <app-stat-card [icon]="Layers" label="Seções / Páginas Fabric" [value]="(data.shop?.sections?.length ?? 0) + ' / ' + (data.shop?.totalPages ?? 1)" color="purple"
            [hint]="data.shop?.expiresAt ? 'Expira ' + (data.shop?.expiresAt | date:'dd/MM HH:mm') : 'Sem expiração'"></app-stat-card>
          <app-stat-card [icon]="Users" label="Destinos ativos" [value]="data.targetsCount" color="green"
            [hint]="'De ' + data.targets.length + ' canal(is) e grupo(s)'"></app-stat-card>
          <app-stat-card [icon]="Bell" label="Alertas cadastrados" [value]="data.alertsCount" color="yellow"
            [hint]="data.alertUsersCount + ' membro(s) aguardando itens'"></app-stat-card>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <!-- Coluna Esquerda: Prévia do Fabric -->
          <section class="panel p-5 xl:col-span-7 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-sm font-bold text-white flex items-center gap-2">
                  <svg [lucideIcon]="ImageIcon" class="h-4 w-4 text-blue-400"></svg>
                  Prévia da loja desenhada no Fabric
                </h2>
                <p class="text-xs text-gray-400 mt-0.5">
                  Usa o modelo publicado <code>lojarl_shop</code> (editável em Ferramentas → Fabric).
                </p>
              </div>
              <div class="flex items-center gap-2">
                <a [routerLink]="['/ferramentas/fabric']" [queryParams]="{ bot: botId(), modelo: 'lojarl_item' }" class="btn-ghost !py-1.5 !px-3">
                  Card do item
                </a>
                <button type="button" class="btn-primary !py-1.5 !px-3" [disabled]="previewing()" (click)="loadPreview(previewPage())">
                  {{ previewing() ? 'Desenhando...' : 'Gerar prévia' }}
                </button>
              </div>
            </div>

            @if (preview(); as img) {
              <div class="rounded-xl border border-gray-800 bg-[#06040e] p-3 space-y-3">
                <img [src]="img.image" alt="Prévia Fabric da Loja Rocket League" class="w-full max-h-[640px] object-contain rounded-lg mx-auto">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
                  <span>Página {{ img.page }} de {{ img.totalPages }} · {{ img.width }} × {{ img.height }} px</span>
                  <div class="flex items-center gap-2">
                    <button type="button" class="btn-ghost !py-1 !px-2.5" [disabled]="previewing() || img.page <= 1" (click)="loadPreview(img.page - 1)">Anterior</button>
                    <button type="button" class="btn-ghost !py-1 !px-2.5" [disabled]="previewing() || img.page >= img.totalPages" (click)="loadPreview(img.page + 1)">Próxima</button>
                  </div>
                </div>
              </div>
            } @else {
              <div class="rounded-xl border border-dashed border-gray-800 bg-[#06040e] p-12 text-center space-y-3">
                <p class="text-sm text-gray-400">Clique em <strong>Gerar prévia</strong> para renderizar a loja atual com o template do Fabric via image-worker.</p>
                <button type="button" class="btn-primary" [disabled]="previewing()" (click)="loadPreview(1)">
                  {{ previewing() ? 'Desenhando no image-worker...' : 'Desenhar prévia agora' }}
                </button>
              </div>
            }
          </section>

          <!-- Coluna Direita: Configurações e Status da API -->
          <section class="xl:col-span-5 space-y-6">
            <div class="panel p-5 space-y-4">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-sm font-bold text-white">Postagem automática por rotação</h2>
                <span class="badge" [class]="data.apiStatus.keyConfigured ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'">
                  <svg [lucideIcon]="CheckCircle2" class="h-3 w-3"></svg>
                  {{ data.apiStatus.keyConfigured ? 'ITEMSHOP_API_KEY ativa' : 'Sem API Key' }}
                </span>
              </div>

              <div class="space-y-3">
                <div>
                  <h3 class="field-label">Para onde enviar</h3>
                  @if (data.targets.length) {
                    <app-lojarl-target-picker [targets]="data.targets" [(chosen)]="chosen"></app-lojarl-target-picker>
                  } @else {
                    <p class="text-xs text-gray-500">Nenhum destino ainda. Adicione o bot a um grupo ou escolha um canal.</p>
                  }
                  <p class="text-[11px] text-gray-500 mt-2">
                    Para publicar em um canal ou em um tópico, escolha-o em
                    <a [routerLink]="['/bots', botId(), 'configuracoes']" class="text-purple-400 hover:underline">Configurações → Canais</a>.
                  </p>
                </div>

                <label class="flex items-start gap-3 text-xs text-gray-300 cursor-pointer">
                  <input type="checkbox" class="accent-purple-500 h-4 w-4 mt-0.5" [(ngModel)]="settings.autoPostGroups">
                  <span>
                    <strong class="block text-white">Grupos novos entram sozinhos</strong>
                    Quando o bot chega a um grupo, ele já passa a receber a loja. Desmarcado, você marca o grupo aqui.
                  </span>
                </label>

                <label class="flex items-start gap-3 text-xs text-gray-300 cursor-pointer">
                  <input type="checkbox" class="accent-purple-500 h-4 w-4 mt-0.5" [(ngModel)]="settings.postAllPages">
                  <span>
                    <strong class="block text-white">Enviar todas as páginas do Fabric (até 10 imagens)</strong>
                    Desmarcado: envia a página principal com destaque + resumo e atalho para <code>/loja</code>.
                  </span>
                </label>
              </div>

              <div class="pt-2 flex justify-end">
                <button type="button" class="btn-primary" [disabled]="saving()" (click)="saveSettings()">
                  <svg [lucideIcon]="Save" class="h-4 w-4"></svg> {{ saving() ? 'Salvando...' : 'Salvar configurações' }}
                </button>
              </div>
            </div>

            <div class="panel p-5 text-xs">
              <div class="space-y-1.5 text-gray-400">
                <p>Última rotação detectada: <strong class="text-gray-200">{{ data.apiStatus.rotationChangedAt ? (data.apiStatus.rotationChangedAt | date:'dd/MM/yyyy HH:mm') : '—' }}</strong></p>
                <p>Última postagem enviada: <strong class="text-gray-200">{{ data.lastPost ? (data.lastPost.postedAt | date:'dd/MM/yyyy HH:mm') : 'Nenhuma ainda' }}</strong></p>
                <p class="pt-1">
                  <a [href]="data.apiStatus.attributionUrl" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-blue-400 hover:underline font-semibold">
                    Data from itemshop.gg <svg [lucideIcon]="ExternalLink" class="h-3.5 w-3.5"></svg>
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>

        <section class="panel p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="text-sm font-bold text-white">Legenda da postagem</h2>
              <p class="text-xs text-gray-400 mt-0.5">Usada na postagem automática e no comando /postarloja. A prévia mostra os dados da loja de agora.</p>
            </div>
            <button type="button" class="btn-ghost !py-1.5 !px-3" [disabled]="caption() === data.defaultCaption" (click)="caption.set(data.defaultCaption)">Voltar à padrão</button>
          </div>
          <app-message-editor label="Legenda da postagem" [buttons]="false" [variables]="data.captionVariables" [image]="preview()?.image" [(text)]="caption"></app-message-editor>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-[11px] text-gray-500">O link "Data from itemshop.gg" é obrigatório e entra sozinho no fim. O Telegram aceita até 1.024 caracteres.</p>
            <button type="button" class="btn-primary" [disabled]="saving()" (click)="saveSettings()">
              <svg [lucideIcon]="Save" class="h-4 w-4"></svg> {{ saving() ? 'Salvando...' : 'Salvar configurações' }}
            </button>
          </div>
        </section>

        <!-- Seções e itens atuais -->
        @if (data.shop; as shop) {
          <section class="panel p-5 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 class="text-sm font-bold text-white">Itens atualmente na loja ({{ shop.itemCount }})</h2>
                <p class="text-xs text-gray-400 mt-0.5">Sincronizados em tempo real com cache ETag da itemshop.gg.</p>
              </div>
              <div class="relative w-full sm:w-72">
                <svg [lucideIcon]="Search" class="h-4 w-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></svg>
                <input type="search" class="field !pl-9" placeholder="Filtrar item, pintura ou seção..."
                  [ngModel]="search()" (ngModelChange)="search.set($event)">
              </div>
            </div>

            <div class="space-y-4">
              @for (section of filteredSections(); track $index) {
                <div class="space-y-2.5">
                  <div class="flex items-center justify-between gap-2 border-b border-gray-800/70 pb-1.5">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-blue-300">
                      {{ section.title }}
                      @if (section.upcoming) { <span class="badge bg-amber-500/15 text-amber-300 ml-2">Em breve</span> }
                    </h3>
                    <span class="text-[11px] text-gray-500">{{ section.items.length }} item(ns)</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    @for (item of section.items; track $index) {
                      <div class="rounded-xl border border-gray-800/80 bg-[#06040e] p-3 flex items-center gap-3">
                        @if (item.imageUrl) {
                          <img [src]="item.imageUrl" [alt]="item.name" loading="lazy" referrerpolicy="no-referrer"
                            class="h-12 w-12 rounded-lg object-contain bg-black/50 shrink-0">
                        }
                        <div class="min-w-0 flex-1">
                          <p class="text-xs font-bold text-white truncate" [title]="item.name">{{ item.name }}</p>
                          <p class="text-[11px] text-gray-400 truncate">{{ item.type || 'Rocket League' }}</p>
                          <div class="flex flex-wrap items-center gap-1.5 mt-1">
                            <span class="text-[11px] font-bold text-yellow-300">{{ item.priceLabel }}</span>
                            @if (item.paintName) {
                              <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 text-[10px] text-gray-200">
                                <span class="h-2 w-2 rounded-full" [style.background-color]="item.paintColor || '#cbd5e1'"></span>
                                {{ item.paintName }}
                              </span>
                            }
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          </section>
        }
        @if (posting()) {
          <app-lojarl-post-dialog [botId]="botId()" [summary]="data" [image]="preview()?.image ?? null" (closed)="posting.set(false)" (posted)="onPosted()"></app-lojarl-post-dialog>
        }
      }
    </div>
  `,
})
export class LojarlPageComponent {
  private readonly api = inject(LojarlService);
  readonly botId = input.required<string>();

  readonly summary = signal<LojarlSummary | null>(null);
  readonly preview = signal<LojarlPreview | null>(null);
  readonly previewPage = signal(1);
  readonly loading = signal(true);
  readonly previewing = signal(false);
  readonly saving = signal(false);
  /** Janela da publicação feita na hora. */
  readonly posting = signal(false);
  readonly chosen = signal<string[]>([]);
  readonly caption = signal('');
  readonly search = signal('');

  settings: LojarlSettings = { autoPostChannel: true, autoPostGroups: true, postAllPages: false };

  readonly filteredSections = computed(() => {
    const sections = this.summary()?.shop?.sections ?? [];
    const term = this.search().trim().toLowerCase();
    if (!term) return sections;
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) =>
          section.title.toLowerCase().includes(term)
          || item.name.toLowerCase().includes(term)
          || (item.paintName ?? '').toLowerCase().includes(term)
          || (item.rarityName ?? '').toLowerCase().includes(term),
        ),
      }))
      .filter((section) => section.items.length > 0);
  });

  readonly ShoppingCart = ShoppingCart;
  readonly Layers = Layers;
  readonly Users = Users;
  readonly Bell = Bell;
  readonly Palette = Palette;
  readonly RefreshCw = RefreshCw;
  readonly Send = Send;
  readonly ImageIcon = ImageIcon;
  readonly CheckCircle2 = CheckCircle2;
  readonly Save = Save;
  readonly ExternalLink = ExternalLink;
  readonly Search = Search;

  constructor() {
    effect(() => {
      if (this.botId()) void this.load();
    });
  }

  async load(): Promise<void> {
    this.loading.set(true);
    const data = await request(this.api.getLojarlSummary(this.botId()));
    if (data) {
      this.summary.set(data);
      this.settings = { ...data.settings };
      this.chosen.set(data.targets.filter(({ enabled }) => enabled).map(({ key }) => key));
      this.caption.set(data.settings.caption ?? data.defaultCaption);
    }
    this.loading.set(false);
  }

  async loadPreview(page: number): Promise<void> {
    this.previewing.set(true);
    this.previewPage.set(page);
    const result = await request(this.api.previewLojarlShop(this.botId(), page));
    if (result) this.preview.set(result);
    this.previewing.set(false);
  }

  async saveSettings(): Promise<void> {
    this.saving.set(true);
    const targets = Object.fromEntries((this.summary()?.targets ?? []).map(({ key }) => [key, this.chosen().includes(key)]));
    const saved = await request(this.api.updateLojarlSettings({ ...this.settings, targets, caption: this.caption() }, this.botId()), 'Configurações da loja salvas.');
    this.saving.set(false);
    if (saved) await this.load();
  }

  async onPosted(): Promise<void> {
    this.posting.set(false);
    await this.load();
  }
}
