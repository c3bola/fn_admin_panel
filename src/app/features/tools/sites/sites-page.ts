import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucidePalette as Palette } from '@lucide/angular';
import { RenderTemplatesService, SiteTemplatePlace } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { request } from '../../../shared/utils/feedback';
import { LogosPanelComponent } from './logos-panel';

const POLL_MS = 10_000;
const PLACES: Record<SiteTemplatePlace.PlaceEnum, { where: string; note: string; fallback: string }> = {
  fortcards_card: {
    where: 'Os cards do álbum, dos pacotinhos, da loja e das trocas em fortcards.me.', fallback: 'Desenho do próprio site',
    note: 'Um card com modelo próprio (especial) continua com o modelo dele. As imagens são desenhadas aos poucos; até a de um card ficar pronta, ele aparece como antes.',
  },
  elementario_combo: {
    where: 'Os combos publicados, a prévia do montador e a imagem para baixar no Elementário.', fallback: 'Modelo padrão',
    note: 'Os combos já publicados são desenhados de novo aos poucos, e a imagem atual fica no ar até lá. O comando /combo do bot tem escolha própria, na resposta do comando.',
  },
  elementario_collection: {
    where: 'A imagem que cada pessoa baixa da própria coleção, em elementario.fortcards.me.', fallback: 'Modelo padrão',
    note: 'O fundo e as artes seguem o tema publicado na temporada. A imagem é desenhada na hora em que a pessoa pede.',
  },
};

/** Ferramentas → Sites: o logo de cada site e o modelo do Fabric que cada um mostra. */
@Component({
  selector: 'app-sites-page',
  imports: [FormsModule, LogosPanelComponent, LucideDynamicIcon, PageHeaderComponent, RouterLink],
  template: `
    <div class="p-6 max-w-[1400px] mx-auto space-y-8">
      <app-page-header section="Ferramentas" page="Sites"></app-page-header>
      <section class="space-y-4" aria-labelledby="site-models">
        <div><h2 id="site-models" class="text-lg font-bold">Modelo do Fabric exibido no site</h2>
          <p class="text-sm text-gray-400">Escolha qual modelo publicado cada site usa. Para ter outro na lista, copie um modelo no Editor Fabric, ajuste e publique.</p></div>
        @if (places(); as list) {
          <ul class="grid gap-4 lg:grid-cols-2">
            @for (item of list; track item.place) {
              <li class="panel p-5 space-y-4">
                <div><h3 class="font-bold">{{ item.name }}</h3><p class="text-xs text-gray-500">{{ texts[item.place].where }}</p></div>
                <div class="flex flex-wrap items-end gap-3">
                  <div class="flex-1 min-w-56"><label class="field-label" [attr.for]="'site-' + item.place">Modelo no site</label>
                    <select #choice [id]="'site-' + item.place" class="field" [disabled]="saving()" (change)="choose(item, choice)">
                      <option value="" [selected]="!item.templateCode">{{ item.defaultName ? item.defaultName + ' (padrão)' : texts[item.place].fallback + ' (padrão)' }}</option>
                      @for (option of others(item); track option.id) { <option [value]="option.code" [selected]="option.code === item.templateCode">{{ option.name }}</option> }
                    </select></div>
                  @if (canDraw) { <a class="btn-ghost" routerLink="/ferramentas/fabric" [queryParams]="{ bot: item.botId, modelo: item.templateCode ?? item.baseCode }"><svg [lucideIcon]="Palette" class="h-4 w-4"></svg> Abrir no Fabric</a> }
                </div>
                @if (item.pending) { <p class="text-xs text-amber-400" role="status">{{ item.pending === 1 ? 'Falta 1 imagem' : 'Faltam ' + item.pending + ' imagens' }} para desenhar com o modelo atual.</p> }
                <p class="text-[11px] text-gray-500">{{ texts[item.place].note }}</p>
              </li>
            }
          </ul>
        } @else { <p class="p-8 text-center text-sm text-gray-500">{{ failed() ? 'Não foi possível carregar os modelos.' : 'Carregando...' }}</p> }
      </section>
      @if (isOwner) {
        <section class="space-y-4" aria-labelledby="site-logos">
          <h2 id="site-logos" class="text-lg font-bold">Logos</h2>
          <app-logos-panel></app-logos-panel>
        </section>
      }
    </div>`,
})
export class SitesPageComponent {
  private readonly api = inject(RenderTemplatesService);
  private readonly session = inject(SessionService);
  /** Os logos são das aplicações inteiras: só os SuperAdmins os trocam. */
  readonly isOwner = this.session.currentUser()?.is_owner ?? false;
  readonly canDraw = this.session.canOpen('/ferramentas/fabric');
  readonly places = signal<SiteTemplatePlace[] | null>(null);
  readonly failed = signal(false);
  readonly saving = signal(false);
  readonly texts = PLACES;
  readonly Palette = Palette;
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.destroyed = true; clearTimeout(this.timer); });
    void this.load();
  }

  /** O modelo padrão já é a primeira opção. */
  others(item: SiteTemplatePlace) { return item.defaultName ? item.options.filter((option) => option.code !== item.baseCode) : item.options; }

  private async load() {
    const places = await request(this.api.listSiteTemplates());
    this.failed.set(!places);
    if (places && !this.saving()) this.show(places);
  }

  /** Enquanto há imagens por desenhar, a contagem se atualiza sozinha. */
  private show(places: SiteTemplatePlace[]) {
    this.places.set(places);
    clearTimeout(this.timer);
    if (!this.destroyed && places.some((item) => item.pending)) this.timer = setTimeout(() => void this.load(), POLL_MS);
  }

  async choose(item: SiteTemplatePlace, choice: HTMLSelectElement) {
    this.saving.set(true);
    const places = await request(this.api.setSiteTemplate(item.place, { templateCode: choice.value || null }), 'O site passa a usar este modelo.');
    this.saving.set(false);
    if (places) this.show(places);
    else choice.value = item.templateCode ?? '';
  }
}
