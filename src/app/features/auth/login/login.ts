import { AfterViewInit, Component, ElementRef, inject, NgZone, OnDestroy, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Lock, LucideAngularModule, ShieldCheck, Zap } from 'lucide-angular';
import { firstValueFrom, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService, TelegramAuthPayload } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { errorMessage } from '../../../shared/utils/feedback';

type TelegramWindow = Window & { onTelegramAuth?: (user: TelegramAuthPayload) => void };

@Component({
  selector: 'app-login',
  imports: [LucideAngularModule],
  templateUrl: './login.html',
})
export class LoginComponent implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly session = inject(SessionService);
  private readonly zone = inject(NgZone);
  private readonly widget = viewChild.required<ElementRef<HTMLElement>>('telegramWidget');

  readonly Zap = Zap;
  readonly Lock = Lock;
  readonly ShieldCheck = ShieldCheck;
  readonly isDevelopment = !environment.production;
  readonly error = signal('');
  readonly loading = signal(false);

  /** O botão é do Telegram: só aparece quando o domínio do painel está liberado no BotFather (/setdomain). */
  ngAfterViewInit() {
    (window as TelegramWindow).onTelegramAuth = (user) => this.zone.run(() => this.enter(this.auth.authTelegramPost(user)));
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', environment.telegramLoginBot);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-onauth', 'onTelegramAuth(user)');
    this.widget().nativeElement.appendChild(script);
  }

  ngOnDestroy() {
    delete (window as TelegramWindow).onTelegramAuth;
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
