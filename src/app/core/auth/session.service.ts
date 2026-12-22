import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../api/generated/api/auth.service';
import type { BotAccess, SessionContext } from '../api/generated';

const TOKEN_KEY = 'admin_token';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);
  private readonly context = signal<SessionContext | null>(null);
  private loading: Promise<void> | null = null;

  readonly currentUser = computed(() => this.context()?.user ?? null);
  readonly botsAccess = computed<BotAccess[]>(() => this.context()?.bots_access ?? []);
  readonly system = computed(() => this.context()?.system ?? null);
  /**
   * Os bots têm seção própria no menu, então os itens que apontam para eles ficam de fora.
   * Várias permissões podem abrir a mesma tela (as abas do Elementário): o menu mostra a tela uma vez, com o texto antes de " — ".
   */
  readonly navigation = computed(() => {
    const seen = new Set<string>();
    return (this.context()?.navigation ?? [])
      .map((section) => ({
        ...section,
        items: (section.items ?? [])
          .filter((item) => item.route?.startsWith('/') && !item.route.includes('/bots/') && !seen.has(item.route) && !!seen.add(item.route))
          .map((item) => ({ ...item, label: item.label?.split(' — ')[0] })),
      }))
      .filter((section) => section.items.length > 0);
  });

  /** Códigos das permissões desta pessoa (o SuperAdmin tem todas). */
  private readonly granted = computed(() => new Set((this.context()?.navigation ?? [])
    .flatMap((section) => (section.items ?? []).map((item) => item.permission)).filter((code): code is string => !!code)));

  /** Se a pessoa tem alguma destas permissões. */
  can(...codes: string[]): boolean {
    return !!this.currentUser()?.is_owner || codes.some((code) => this.granted().has(code));
  }

  /** Primeira tela liberada: é para onde vai quem abre um endereço que não é dele. */
  readonly home = computed(() => this.navigation()[0]?.items[0]?.route ?? this.botsAccess().map((bot) => `/bots/${bot.id}`)[0] ?? '/sem-acesso');

  /** SuperAdmin abre tudo; os demais, só as seções do próprio menu e os bots liberados. */
  canOpen(url: string): boolean {
    if (this.currentUser()?.is_owner) return true;
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '');
    const allowed = [...this.navigation().flatMap((section) => section.items.map((item) => item.route!)), ...this.botsAccess().map((bot) => `/bots/${bot.id}`)];
    return allowed.some((route) => path === route || path.startsWith(`${route}/`));
  }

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
