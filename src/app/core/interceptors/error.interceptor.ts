import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SessionService } from '../auth/session.service';

/** Sessão recusada volta para o login. A mensagem dos outros erros é mostrada pela tela que fez a chamada. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  return next(req).pipe(catchError((error: HttpErrorResponse) => {
    if (error.status === 401 && !/\/auth\/(telegram|mock)$/.test(req.url)) {
      injector.get(SessionService).clear();
      void injector.get(Router).navigate(['/login']);
    }
    return throwError(() => error);
  }));
};
