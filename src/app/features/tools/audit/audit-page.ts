import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucideSend as Send } from '@lucide/angular';
import { AuditArea, AuditEvent, AuditOptions, AuditOrigin, AuditService } from '../../../core/api/generated';
import { SessionService } from '../../../core/auth/session.service';
import { ModalComponent } from '../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { request } from '../../../shared/utils/feedback';

/** O que cada pessoa mudou no painel e pelos comandos, com os valores de antes e de depois. */
@Component({
  selector: 'app-audit-page',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, ModalComponent, PageHeaderComponent],
  templateUrl: './audit-page.html',
})
export class AuditPageComponent {
  private readonly api = inject(AuditService);
  readonly session = inject(SessionService);
  readonly options = signal<AuditOptions | null>(null);
  readonly events = signal<AuditEvent[]>([]);
  readonly hasMore = signal(false);
  readonly loading = signal(false);
  /** Áreas marcadas na janela do Telegram, ou `null` com ela fechada. */
  readonly choosing = signal<AuditArea[] | null>(null);
  readonly saving = signal(false);
  readonly Send = Send;
  private latest = 0;

  area: AuditArea | '' = '';
  origin: AuditOrigin | '' = '';
  actorId = '';
  search = '';
  from = '';
  to = '';

  readonly originLabel: Record<AuditOrigin, string> = { panel: 'Painel', bot: 'Bot', system: 'Automático' };
  readonly areaLabel = (code: string) => this.options()?.areas.find((area) => area.code === code)?.label ?? code;

  constructor() {
    void request(this.api.getAuditOptions()).then((options) => options && this.options.set(options));
    void this.load();
  }

  async load(more = false) {
    const current = ++this.latest;
    const before = more ? this.events().at(-1)?.id : undefined;
    this.loading.set(true);
    const page = await request(this.api.listAuditEvents(
      this.area || undefined, this.origin || undefined, this.actorId || undefined, this.search.trim() || undefined, this.from || undefined, this.to || undefined, before));
    if (current !== this.latest) return;
    this.loading.set(false);
    if (!page) return;
    this.events.set(more ? [...this.events(), ...page.events] : page.events);
    this.hasMore.set(page.hasMore);
  }

  openTelegram() { this.choosing.set([...(this.options()?.telegramAreas ?? [])]); }

  toggle(area: AuditArea) {
    this.choosing.update((areas) => areas && (areas.includes(area) ? areas.filter((item) => item !== area) : [...areas, area]));
  }

  async saveTelegram() {
    const telegramAreas = this.choosing();
    if (!telegramAreas || this.saving()) return;
    this.saving.set(true);
    const options = await request(this.api.saveAuditSettings({ telegramAreas }), 'Envio ao Telegram atualizado.');
    this.saving.set(false);
    if (!options) return;
    this.options.set(options);
    this.choosing.set(null);
  }
}
