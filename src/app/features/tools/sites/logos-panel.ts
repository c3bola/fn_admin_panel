import { Component, inject, signal } from '@angular/core';
import { AppLogos, AppLogosService } from '../../../core/api/generated';
import { AppLogoService, COMMUNITY_LOGO } from '../../../shared/services/app-logo';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { request } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';

type App = keyof AppLogos;
const FORTCARDS_LOGO = '/uploads/fortcards/fc-logo.webp';

/** Logo de cada aplicação. `null` é o da comunidade. */
@Component({
  selector: 'app-logos-panel',
  host: { class: 'block' },
  imports: [AssetUrlPipe, ImageInputComponent],
  template: `
    @if (logos(); as current) {
      <p class="text-sm text-gray-400 mb-4">O logo aparece no menu, no rodapé, no login e no ícone da aba. A mudança vale na próxima vez que a página for aberta. O site do FNBR Awards tem o próprio logo e não muda aqui.</p>
      <ul class="grid gap-4 lg:grid-cols-3">
        @for (app of apps; track app.id) {
          <li class="panel p-5 space-y-4">
            <div class="flex items-center gap-4">
              <img [src]="current[app.id] ? (current[app.id] | assetUrl) : community" alt="" class="h-16 w-16 object-contain">
              <div class="min-w-0"><h2 class="font-bold">{{ app.name }}</h2><p class="text-xs text-gray-500">{{ label(current[app.id]) }}</p></div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn-ghost" [attr.aria-pressed]="!current[app.id]" [disabled]="saving() || !current[app.id]" (click)="save(app.id, null)">Comunidade</button>
              <button type="button" class="btn-ghost" [attr.aria-pressed]="current[app.id] === fortcards" [disabled]="saving() || current[app.id] === fortcards" (click)="save(app.id, fortcards)">FortCards</button>
            </div>
            <app-image-input class="block" height="h-28" fit="object-contain" label="Enviar outro logo" [clearable]="false" [url]="own(current[app.id])" (urlChange)="$event && save(app.id, $event)"></app-image-input>
          </li>
        }
      </ul>
      <p class="text-xs text-gray-500 mt-4">Prefira uma imagem quadrada com fundo transparente, em PNG ou WebP, de pelo menos 256 px.</p>
    } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }`,
})
export class LogosPanelComponent {
  private readonly api = inject(AppLogosService);
  private readonly panelLogo = inject(AppLogoService);
  readonly logos = signal<AppLogos | null>(null);
  readonly saving = signal(false);
  readonly apps: { id: App; name: string }[] = [{ id: 'panel', name: 'Painel' }, { id: 'elementario', name: 'Elementário' }, { id: 'fortcards', name: 'FortCards' }];
  readonly community = COMMUNITY_LOGO;
  readonly fortcards = FORTCARDS_LOGO;

  constructor() { void request(this.api.getAppLogos()).then((logos) => this.logos.set(logos ?? null)); }

  own(url: string | null) { return url === FORTCARDS_LOGO ? null : url; }
  label(url: string | null) { return !url ? 'Logo da comunidade (padrão)' : url === FORTCARDS_LOGO ? 'Logo do FortCards' : 'Logo enviado'; }

  async save(app: App, imageUrl: string | null) {
    this.saving.set(true);
    const saved = await request(this.api.setAppLogo(app, { imageUrl }), 'Logo trocado.');
    this.saving.set(false);
    if (!saved) return;
    this.logos.set(saved);
    this.panelLogo.show(saved.panel);
  }
}
