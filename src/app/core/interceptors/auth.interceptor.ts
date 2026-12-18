import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';

/** O token vai apenas para a API do painel. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);
  const token = localStorage.getItem('admin_token');
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
