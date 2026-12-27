import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { AppLogosService } from '../../core/api/generated';
import { assetUrl } from '../utils/format';

export const COMMUNITY_LOGO = 'assets/image/brand/brand-fnbr.png';

/** Logo do painel: o da comunidade, ou o escolhido em Ferramentas > Sites. */
@Injectable({ providedIn: 'root' })
export class AppLogoService {
  private readonly api = inject(AppLogosService);
  private readonly document = inject(DOCUMENT);
  readonly url = signal(COMMUNITY_LOGO);

  /** Sem a API, o painel abre com o logo da comunidade. */
  load() { this.api.getAppLogos().subscribe({ next: ({ panel }) => this.show(panel), error: () => undefined }); }

  show(chosen: string | null | undefined) {
    const url = chosen ? assetUrl(chosen) : COMMUNITY_LOGO;
    this.url.set(url);
    this.document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', chosen ? url : 'favicon.ico');
  }
}
