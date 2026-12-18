import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

/** Só evita abrir telas vazias: quem protege os dados é a API. */
export const authGuard: CanActivateFn = () => inject(SessionService).token ? true : inject(Router).createUrlTree(['/login']);
