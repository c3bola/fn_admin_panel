import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { errorInterceptor } from '../interceptors/error.interceptor';
import { authGuard } from './auth.guard';
import { SessionService } from './session.service';

describe('session', () => {
  let session: SessionService;
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])), provideHttpClientTesting()] });
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  const guard = () => TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

  it('sends visitors without a token to the login', () => {
    expect(String(guard() as UrlTree)).toBe('/login');
    session.start('token');
    expect(guard()).toBe(true);
  });

  it('sends the token only to the API', () => {
    session.start('token');
    http.get(`${environment.apiUrl}/groups`).subscribe();
    http.get('https://outro.site/dados').subscribe();
    expect(backend.expectOne(`${environment.apiUrl}/groups`).request.headers.get('Authorization')).toBe('Bearer token');
    expect(backend.expectOne('https://outro.site/dados').request.headers.has('Authorization')).toBe(false);
  });

  it('ends the session when the API refuses the token', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    session.start('vencido');
    http.get(`${environment.apiUrl}/groups`).subscribe({ error: () => undefined });
    backend.expectOne(`${environment.apiUrl}/groups`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(session.token).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('loads the context once for both shells', async () => {
    const loads = Promise.all([session.load(), session.load()]);
    backend.expectOne(`${environment.apiUrl}/auth/me`).flush({ user: { name: 'Ana' }, bots_access: [{ id: 'fortme', name: 'FortMe' }], navigation: [], system: null });
    await loads;
    expect(session.currentUser()?.name).toBe('Ana');
    expect(session.botsAccess().map((bot) => bot.id)).toEqual(['fortme']);
  });
});
