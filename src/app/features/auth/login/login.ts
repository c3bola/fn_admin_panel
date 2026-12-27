import { Component, inject, NgZone, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LucideLock as Lock, LucideDynamicIcon, LucideShieldCheck as ShieldCheck, LucideZap as Zap } from '@lucide/angular';
import { firstValueFrom, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { AppLogoService } from '../../../shared/services/app-logo';
import { errorMessage } from '../../../shared/utils/feedback';

interface TelegramLoginResult {
  id_token?: string;
  error?: string;
}

interface TelegramWindow extends Window {
  Telegram?: {
    Login?: {
      auth(
        options: { client_id: string; request_access?: string[]; lang?: string },
        callback: (result: TelegramLoginResult) => void,
      ): void;
    };
  };
}

const TELEGRAM_SCRIPT_SRC = 'https://oauth.telegram.org/js/telegram-login.js';
let telegramScriptPromise: Promise<void> | null = null;

function loadTelegramLoginScript(): Promise<void> {
  if ((window as TelegramWindow).Telegram?.Login) return Promise.resolve();
  if (!telegramScriptPromise) {
    telegramScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TELEGRAM_SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        telegramScriptPromise = null;
        script.remove();
        reject(new Error('Não foi possível carregar o login pelo Telegram. Confira sua conexão ou o bloqueador de anúncios.'));
      };
      document.head.appendChild(script);
    });
  }
  return telegramScriptPromise;
}

@Component({
  selector: 'app-login',
  imports: [LucideDynamicIcon],
  templateUrl: './login.html',
})
export class LoginComponent implements OnInit {
  readonly logo = inject(AppLogoService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly session = inject(SessionService);
  private readonly zone = inject(NgZone);

  readonly Zap = Zap;
  readonly Lock = Lock;
  readonly ShieldCheck = ShieldCheck;
  readonly isDevelopment = !environment.production;
  readonly error = signal('');
  readonly loading = signal(false);
  readonly telegramReady = signal(false);

  /** Carrega a Telegram Login Library (OIDC) antes do clique para o navegador não bloquear o popup. */
  ngOnInit() {
    loadTelegramLoginScript().then(
      () => this.telegramReady.set(true),
      (err: Error) => this.error.set(err.message),
    );
  }

  telegramLogin() {
    const login = (window as TelegramWindow).Telegram?.Login;
    if (!login) {
      this.error.set('O login pelo Telegram não carregou. Confira sua conexão ou o bloqueador de anúncios.');
      return;
    }
    this.error.set('');
    login.auth({ client_id: environment.telegramClientId, request_access: ['write'], lang: 'pt' }, (result) => {
      this.zone.run(() => {
        if (result?.id_token) {
          void this.enter(this.auth.authTelegramPost({ id_token: result.id_token }));
        } else if (result?.error === 'popup_closed') {
          this.error.set('O login pelo Telegram foi cancelado.');
        } else {
          this.error.set('Não foi possível entrar pelo Telegram. Confira se este endereço está liberado no BotFather.');
        }
      });
    });
  }

  developmentLogin() {
    return this.enter(this.auth.authMockPost());
  }

  private async enter(login: Observable<{ token?: string }>) {
    this.error.set('');
    this.loading.set(true);
    try {
      const { token } = await firstValueFrom(login);
      this.session.start(token!);
      await this.router.navigate(['/dashboard']);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
