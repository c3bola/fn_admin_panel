import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsCardOriginIcon, FortcardsCardOriginKey, FortcardsCardOrigins, FortcardsService } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { request, toast } from '../../../shared/utils/feedback';

const WHEN: Record<FortcardsCardOriginKey, string> = {
  coupon: 'Saiu de um pacotinho do /card, no bot ou no site.', star: 'Saiu de um pacotinho do /estrela, no bot ou no site.', shop: 'Foi comprado na loja da coleção.', crew: 'Foi escolhido no /clube.',
  live: 'Saiu de um resgate de Pontos do Canal numa live.', trade: 'Veio de uma troca com outra pessoa.', delivery: 'Foi dado por alguém da equipe, pelo painel.', game: 'Foi achado na pista de um jogo.',
};

/** O ícone que diz como a pessoa conseguiu cada card do álbum dela, no site. */
@Component({
  selector: 'app-fortcards-card-origins',
  host: { class: 'block space-y-4' },
  imports: [FormsModule, ImageInputComponent, ToggleComponent],
  template: `
    <p class="text-sm text-gray-500 max-w-4xl">No site, cada card do álbum mostra um ícone de como a pessoa o conseguiu, e a página do card traz a lista com as cópias e as datas. Só o dono do álbum vê. Estas são todas as origens que existem hoje.</p>
    @if (form(); as config) {
      <form class="space-y-4" (ngSubmit)="save()">
        <div class="panel p-4 flex items-center justify-between gap-4 text-sm text-gray-200"><span>Mostrar os ícones no site<small class="block text-xs text-gray-500">Desligado, nenhum aparece, e o registro de cada card continua sendo guardado.</small></span>
          <app-toggle label="Mostrar os ícones no site" [checked]="config.isEnabled" (checkedChange)="form.set({ ...config, isEnabled: $event })"></app-toggle></div>
        <div class="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          @for (item of config.items; track item.key) {
            <fieldset class="panel p-4 space-y-3 transition-opacity" [class.opacity-60]="!config.isEnabled || !item.isVisible"><legend class="sr-only">{{ item.name }}</legend>
              <div class="flex items-start justify-between gap-3"><div><h2 class="panel-title">{{ item.icon }} {{ item.name }}</h2><p class="text-xs text-gray-500 mt-1">{{ when[item.key] }}</p></div>
                <app-toggle [label]="'Mostrar ' + item.name" [checked]="item.isVisible" (checkedChange)="change(item.key, { isVisible: $event })"></app-toggle></div>
              <div class="grid grid-cols-[minmax(0,1fr)_4.5rem] gap-3"><div><label class="field-label" [for]="'or-name-' + item.key">Nome</label><input [id]="'or-name-' + item.key" [name]="'name-' + item.key" class="field" maxlength="40" [ngModel]="item.name" (ngModelChange)="change(item.key, { name: $event })"></div>
                <div><label class="field-label" [for]="'or-icon-' + item.key">Emoji</label><input [id]="'or-icon-' + item.key" [name]="'icon-' + item.key" class="field text-lg" maxlength="8" [ngModel]="item.icon" (ngModelChange)="change(item.key, { icon: $event })"></div></div>
              <div><span class="field-label">Imagem (opcional)</span><app-image-input height="h-24" fit="object-contain p-2" label="Quadrada, com fundo transparente" [url]="item.imageUrl" (urlChange)="change(item.key, { imageUrl: $event ?? null })"></app-image-input></div></fieldset>
          }
        </div>
        <div class="flex flex-wrap items-start justify-between gap-4">
          <ul class="text-xs text-gray-400 space-y-1 max-w-3xl list-disc pl-4">
            <li>A imagem vale mais que o emoji. Sem mudar nenhum dos dois, o site usa o desenho dele.</li>
            <li>As missões não têm ícone porque pagam moedas, e não cards: o card aparece com o ícone do pacotinho ou da loja em que a moeda foi usada.</li>
            <li>Os dois pacotinhos seguem o nome e a figura da página Moedas enquanto você não mudar aqui.</li>
            <li>Quando a pessoa tem várias cópias e entrega uma, considera-se que saiu a mais antiga. Um card sem registro fica sem ícone.</li>
          </ul>
          <button type="submit" class="btn-primary" [disabled]="saving() || !isChanged()">{{ saving() ? 'Salvando...' : 'Salvar ícones' }}</button></div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }`,
})
export class FortcardsCardOriginsComponent {
  private readonly api = inject(FortcardsService);
  private readonly saved = signal<FortcardsCardOrigins | null>(null);
  readonly form = linkedSignal<FortcardsCardOrigins | null>(() => this.saved());
  readonly isChanged = computed(() => JSON.stringify(this.form()) !== JSON.stringify(this.saved()));
  readonly saving = signal(false);
  readonly when = WHEN;

  constructor() { void request(this.api.getFortcardsCardOrigins()).then((saved) => saved && this.saved.set(saved)); }

  change(key: FortcardsCardOriginKey, changes: Partial<FortcardsCardOriginIcon>) {
    this.form.update((config) => config && { ...config, items: config.items.map((item) => item.key === key ? { ...item, ...changes } : item) });
  }

  async save() {
    const config = this.form();
    if (!config || this.saving()) return;
    if (config.items.some(({ name, icon }) => !name.trim() || !icon.trim())) return toast('warning', 'Preencha o nome e o emoji de todas as origens.');
    this.saving.set(true);
    const items = config.items.map(({ key, name, icon, imageUrl, isVisible }) => ({ key, name: name.trim(), icon: icon.trim(), imageUrl, isVisible }));
    const saved = await request(this.api.updateFortcardsCardOrigins({ isEnabled: config.isEnabled, items }), 'Ícones salvos. O site já usa os novos.');
    this.saving.set(false);
    if (saved) this.saved.set(saved);
  }
}
