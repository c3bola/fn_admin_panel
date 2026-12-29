import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../../environments/environment';
import { ClubSitePage, VIPsService } from '../../../../core/api/generated';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { request } from '../../../../shared/utils/feedback';

/** A página do Clubinho nos sites: a mesma para todos, com o visual de cada um. */
@Component({
  selector: 'app-club-site-page',
  imports: [FormsModule, PageHeaderComponent, ToggleComponent],
  template: `
    <div class="p-6 max-w-[1600px] mx-auto space-y-6">
      <app-page-header section="Clubinho" page="Página nos sites"></app-page-header>
      @if (form(); as page) {
        <form class="panel p-5 space-y-5 max-w-3xl" (ngSubmit)="save()">
          <div><h2 class="panel-title">Assinar pelos sites</h2>
            <p class="text-xs text-gray-500 mt-1">A página mostra os planos à venda, a chave PIX, o cadastro para liberação automática e o upgrade. O conteúdo é o mesmo nos dois sites; só o visual muda. Desligada, ela some do menu e o endereço não abre.</p></div>
          @for (site of sites; track site.key) {
            <div class="flex items-center justify-between gap-3 text-sm text-gray-200">
              <span>{{ site.label }}<a class="block text-xs text-purple-400 hover:underline" [href]="site.url" target="_blank" rel="noopener">{{ site.url }}</a></span>
              <app-toggle [label]="'Mostrar no ' + site.label" [checked]="page[site.key]" (checkedChange)="show(site.key, $event)"></app-toggle>
            </div>
          }
          <div><label class="field-label" for="club-intro">Texto de abertura</label>
            <textarea id="club-intro" name="intro" rows="4" maxlength="600" class="field" placeholder="Em branco, a página usa o texto padrão." [ngModel]="page.intro ?? ''" (ngModelChange)="change({ intro: $event || null })"></textarea></div>
          <p class="text-xs text-gray-500">Planos e preços vêm de Planos e benefícios; a chave PIX, de Caixa.</p>
          <div class="flex justify-end"><button type="submit" class="btn-primary" [disabled]="saving() || !hasUnsavedChanges()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
        </form>
      } @else { <p class="text-sm text-gray-500">Carregando...</p> }
    </div>`,
})
export class ClubSitePageComponent {
  private readonly api = inject(VIPsService);
  readonly form = signal<ClubSitePage | null>(null);
  private readonly saved = signal('');
  readonly saving = signal(false);
  readonly sites: { key: 'elementario' | 'fortcards'; label: string; url: string }[] = [
    { key: 'fortcards', label: 'FortCards', url: `${environment.fortcardsUrl}/clubinho` }, { key: 'elementario', label: 'Elementário', url: `${environment.siteUrl}/clubinho` },
  ];

  constructor() {
    void request(this.api.getClubSitePage()).then((page) => page && this.open(page));
  }

  private open(page: ClubSitePage) {
    this.form.set(page);
    this.saved.set(JSON.stringify(page));
  }

  hasUnsavedChanges(): boolean {
    return this.form() !== null && JSON.stringify(this.form()) !== this.saved();
  }

  change(changes: Partial<ClubSitePage>) {
    this.form.update((page) => page && { ...page, ...changes });
  }

  show(site: 'elementario' | 'fortcards', isShown: boolean) {
    this.change({ [site]: isShown });
  }

  async save() {
    const form = this.form();
    if (!form || this.saving() || !this.hasUnsavedChanges()) return;
    this.saving.set(true);
    const saved = await request(this.api.updateClubSitePage(form), 'Página salva.');
    this.saving.set(false);
    if (saved) this.open(saved);
  }
}
