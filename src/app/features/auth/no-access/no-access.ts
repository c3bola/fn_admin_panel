import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SessionService } from '../../../core/auth/session.service';

/** Administrador que ainda não recebeu nenhuma liberação. */
@Component({
  selector: 'app-no-access',
  template: `
    <main class="min-h-screen flex items-center justify-center p-6">
      <section class="panel p-8 max-w-md text-center space-y-4">
        <h1 class="text-lg font-bold text-white">Nada foi liberado para você ainda</h1>
        <p class="text-sm text-gray-400">Peça a um SuperAdmin para escolher, na sua ficha em Membros, quais partes do painel você pode usar.</p>
        <div class="flex justify-center gap-2">
          <button type="button" class="btn-primary" (click)="retry()">Verificar de novo</button>
          <button type="button" class="btn-ghost" (click)="leave()">Sair</button>
        </div>
      </section>
    </main>`,
})
export class NoAccessComponent {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  async retry() {
    await this.session.refresh().catch(() => undefined);
    void this.router.navigateByUrl(this.session.home());
  }

  leave() {
    this.session.clear();
    void this.router.navigate(['/login']);
  }
}
