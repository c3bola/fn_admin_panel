import { Component, computed, inject } from '@angular/core';
import { SessionService } from '../../../core/auth/session.service';
import { appVersion, versionLabel } from '../../../shared/utils/version';

@Component({
  selector: 'app-global-footer',
  standalone: true,
  templateUrl: './global-footer.html'
})
export class GlobalFooterComponent {
  private sessionService = inject(SessionService);
  
  readonly panelVersion = appVersion;
  /** A versão que a API informa na sessão: é a que está rodando, e não a do contrato. */
  readonly apiVersion = computed(() => {
    const system = this.sessionService.system();
    return system?.version ? versionLabel(system.version, system.commit) : 'sem resposta';
  });
  
  readonly currentYear = new Date().getFullYear();
}