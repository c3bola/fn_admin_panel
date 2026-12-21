import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

/** Só evita abrir telas vazias: quem protege os dados é a API. */
export const authGuard: CanActivateFn = () => inject(SessionService).token ? true : inject(Router).createUrlTree(['/login']);

/** Leva para a primeira tela liberada quem tenta abrir uma que não é dele. */
export const accessGuard: CanActivateChildFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  if (!session.token) return router.createUrlTree(['/login']);
  try {
    await session.load();
  } catch {
    // Sem o contexto não dá para decidir: a tela abre e mostra a recusa ou a falha da API.
    return session.token ? true : router.createUrlTree(['/login']);
  }
  return session.canOpen(state.url) || router.parseUrl(session.home());
};
