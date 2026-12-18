import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService, BotAccess, SessionContext } from '../api/generated';

const TOKEN_KEY = 'admin_token';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);
  private readonly context = signal<SessionContext | null>(null);
  private loading: Promise<void> | null = null;

  readonly currentUser = computed(() => this.context()?.user ?? null);
  readonly botsAccess = computed<BotAccess[]>(() => this.context()?.bots_access ?? []);
  readonly system = computed(() => this.context()?.system ?? null);
  /** Os bots têm seção própria no menu, então os itens que apontam para eles ficam de fora. */
  readonly navigation = computed(() => (this.context()?.navigation ?? [])
    .map((section) => ({ ...section, items: (section.items ?? []).filter((item) => item.route?.startsWith('/') && !item.route.includes('/bots/')) }))
    .filter((section) => section.items.length > 0));

  get token(): string | null { return localStorage.getItem(TOKEN_KEY); }

  start(token: string): void {
    this.clear();
    localStorage.setItem(TOKEN_KEY, token);
  }

  /** Carrega o contexto uma vez, mesmo que as duas cascas do painel peçam. */
  load(): Promise<void> {
    if (this.context()) return Promise.resolve();
    return this.refresh();
  }

  /** Recarrega o contexto da sessão (ex.: após alterar nome ou status de um bot). */
  refresh(): Promise<void> {
    this.loading ??= firstValueFrom(this.auth.authMeGet())
      .then((context) => this.context.set(context))
      .finally(() => { this.loading = null; });
    return this.loading;
  }

  clear(): void {
    this.context.set(null);
    localStorage.removeItem(TOKEN_KEY);
  }
}
