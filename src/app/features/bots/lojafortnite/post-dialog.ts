import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LojafortniteService, LojafortniteSummary } from '../../../core/api/generated';
import { MessageEditorComponent } from '../../../shared/ui/message-editor';
import { ModalComponent } from '../../../shared/ui/modal';
import { TelegramPreviewComponent } from '../../../shared/ui/telegram-preview';
import { request, toast } from '../../../shared/utils/feedback';
import { TargetPickerComponent } from '../shared/target-picker';
import { FILE_MODES } from './options';

/** Publicação feita na hora. As escolhas valem só para ela e não mudam as configurações salvas. */
@Component({
  selector: 'app-lojafortnite-post-dialog',
  imports: [FormsModule, MessageEditorComponent, TelegramPreviewComponent, ModalComponent, TargetPickerComponent],
  template: `
    <app-modal heading="Postar loja agora" subtitle="Vale só para esta publicação: as configurações salvas não mudam." width="max-w-4xl" (closed)="close()">
      <div class="space-y-6">
        <section>
          <h4 class="field-label">Para onde enviar</h4>
          <app-target-picker [targets]="summary().targets" [(chosen)]="chosen"></app-target-picker>
        </section>
        <div class="grid sm:grid-cols-2 gap-6">
          <section>
            <h4 class="field-label">Imagens</h4>
            <div class="space-y-2 text-xs text-gray-300">
              <label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="post-pages" class="accent-purple-500 h-4 w-4" [value]="true" [(ngModel)]="allPages"> Todas as páginas ({{ summary().shop?.totalPages ?? 1 }})</label>
              <label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="post-pages" class="accent-purple-500 h-4 w-4" [value]="false" [(ngModel)]="allPages"> Só a primeira página</label>
            </div>
          </section>
          <section>
            <h4 class="field-label">Arquivo</h4>
            <div class="space-y-2 text-xs text-gray-300">
              @for (mode of fileModes; track mode.value) {
                <label class="flex items-center gap-2 cursor-pointer"><input type="radio" name="post-file" class="accent-purple-500 h-4 w-4" [value]="mode.value" [(ngModel)]="fileMode"> {{ mode.label }}</label>
              }
            </div>
          </section>
        </div>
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
export class LojafortnitePostDialogComponent {
  private readonly api = inject(LojafortniteService);
  readonly botId = input.required<string>();
  readonly summary = input.required<LojafortniteSummary>();
  /** Última prévia desenhada, para mostrar junto da legenda. */
  readonly image = input<string | null>(null);
  /** Legenda editada na página e ainda não salva. */
  readonly draft = input<string | null>(null);
  readonly closed = output<void>();
  readonly posted = output<void>();

  readonly fileModes = FILE_MODES;
  readonly chosen = linkedSignal(() => this.summary().targets.filter(({ enabled }) => enabled).map(({ key }) => key));
  private readonly saved = computed(() => this.summary().settings.caption ?? this.summary().defaultCaption);
  readonly caption = linkedSignal(() => this.draft() ?? this.saved());
  readonly isCustom = linkedSignal(() => this.draft() !== null);
  readonly shown = computed(() => (this.isCustom() ? this.caption() : this.saved()).trim() || this.summary().defaultCaption);
  readonly allPages = linkedSignal(() => this.summary().settings.postAllPages ?? true);
  readonly fileMode = linkedSignal(() => this.summary().settings.fileMode ?? 'off');
  readonly posting = signal(false);

  close() { if (!this.posting()) this.closed.emit(); }

  async post(): Promise<void> {
    this.posting.set(true);
    const result = await request(this.api.postLojafortniteShopNow(this.botId(), {
      targets: this.chosen(), ...(this.isCustom() ? { caption: this.caption() } : {}), postAllPages: this.allPages(), fileMode: this.fileMode() }));
    this.posting.set(false);
    if (!result) return;
    const problems = [
      result.failed ? `Falhou em ${result.failed}.` : '', result.failedFiles ? `O arquivo não saiu em ${result.failedFiles}.` : '',
      result.fallbackFiles ? `Em ${result.fallbackFiles} canal(is) não havia onde comentar, e o arquivo foi para o próprio canal.` : ''].filter(Boolean).join(' ');
    toast(problems ? 'warning' : 'success', `Loja publicada em ${result.delivered} destino(s). ${problems}`.trim());
    this.posted.emit();
  }
}
