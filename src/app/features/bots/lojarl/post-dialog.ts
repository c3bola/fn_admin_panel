import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LojarlService, LojarlSummary } from '../../../core/api/generated';
import { MessageEditorComponent } from '../../../shared/ui/message-editor';
import { ModalComponent } from '../../../shared/ui/modal';
import { TelegramPreviewComponent } from '../../../shared/ui/telegram-preview';
import { request, toast } from '../../../shared/utils/feedback';
import { fullCaption } from './caption';
import { LojarlTargetPickerComponent } from './target-picker';

/** Publicação feita na hora. As escolhas valem só para ela e não mudam as configurações salvas. */
@Component({
  selector: 'app-lojarl-post-dialog',
  imports: [FormsModule, MessageEditorComponent, TelegramPreviewComponent, ModalComponent, LojarlTargetPickerComponent],
  template: `
    <app-modal heading="Postar loja agora" subtitle="Vale só para esta publicação: as configurações salvas não mudam." width="max-w-4xl" (closed)="close()">
      <div class="space-y-6">
        <section>
          <h4 class="field-label">Para onde enviar</h4>
          <app-lojarl-target-picker [targets]="summary().targets" [(chosen)]="chosen"></app-lojarl-target-picker>
        </section>
        <section>
          <h4 class="field-label">Imagens</h4>
          <div class="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-300">
            <label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="post-pages" class="accent-purple-500 h-4 w-4" [value]="false" [(ngModel)]="allPages"> Só a primeira página</label>
            <label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="post-pages" class="accent-purple-500 h-4 w-4" [value]="true" [(ngModel)]="allPages"> Todas as páginas ({{ summary().shop?.totalPages ?? 1 }})</label>
          </div>
        </section>
        <section>
          <h4 class="field-label">Mensagem</h4>
          <label class="flex items-center gap-2 text-xs text-gray-300 cursor-pointer mb-3">
            <input type="checkbox" class="accent-purple-500 h-4 w-4" [checked]="isCustom()" (change)="isCustom.set(!isCustom())"> Usar outra legenda só nesta postagem
          </label>
          <div class="grid gap-4" [class]="isCustom() ? 'md:grid-cols-2' : ''">
            @if (isCustom()) { <app-message-editor label="Legenda desta postagem" [rows]="12" [buttons]="false" [preview]="false" [variables]="summary().captionVariables" [(text)]="caption"></app-message-editor> }
            <app-telegram-preview class="block w-full max-w-md mx-auto" [text]="shown()" [variables]="summary().captionVariables" [image]="image()" [fullImage]="true"></app-telegram-preview>
          </div>
        </section>
      </div>
      <div footer class="flex justify-end gap-2">
        <button type="button" class="btn-ghost" [disabled]="posting()" (click)="close()">Cancelar</button>
        <button type="button" class="btn-primary" [disabled]="posting() || !chosen().length" (click)="post()">
          {{ posting() ? 'Desenhando e publicando...' : 'Publicar em ' + chosen().length + ' destino(s)' }}
        </button>
      </div>
    </app-modal>`,
})
export class LojarlPostDialogComponent {
  private readonly api = inject(LojarlService);
  readonly botId = input.required<string>();
  readonly summary = input.required<LojarlSummary>();
  /** Última prévia desenhada, para mostrar junto da legenda. */
  readonly image = input<string | null>(null);
  /** Legenda editada na página e ainda não salva. */
  readonly draft = input<string | null>(null);
  readonly closed = output<void>();
  readonly posted = output<void>();

  readonly chosen = linkedSignal(() => this.summary().targets.filter(({ enabled }) => enabled).map(({ key }) => key));
  private readonly saved = computed(() => this.summary().settings.caption ?? this.summary().defaultCaption);
  readonly caption = linkedSignal(() => this.draft() ?? this.saved());
  readonly isCustom = linkedSignal(() => this.draft() !== null);
  readonly shown = computed(() => fullCaption((this.isCustom() ? this.caption() : this.saved()).trim() || this.summary().defaultCaption));
  readonly allPages = linkedSignal(() => this.summary().settings.postAllPages);
  readonly posting = signal(false);

  close() { if (!this.posting()) this.closed.emit(); }

  async post(): Promise<void> {
    this.posting.set(true);
    const result = await request(this.api.postLojarlShopNow(this.botId(), { targets: this.chosen(), ...(this.isCustom() ? { caption: this.caption() } : {}), postAllPages: this.allPages() }));
    this.posting.set(false);
    if (!result) return;
    if (result.failed) toast('warning', `Loja publicada em ${result.delivered} destino(s). Falhou em ${result.failed}.`);
    else toast('success', `Loja publicada em ${result.delivered} destino(s).`);
    this.posted.emit();
  }
}
