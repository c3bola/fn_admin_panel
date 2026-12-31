import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucideHistory as History, LucideSend as Send, LucideUndo2 as Undo2 } from '@lucide/angular';
import { GiveawayRules, GiveawayRulesVersion, GiveawaysService } from '../../../../core/api/generated';
import { MessageEditorComponent } from '../../../../shared/ui/message-editor';
import { ModalComponent } from '../../../../shared/ui/modal';
import { TelegramPreviewComponent } from '../../../../shared/ui/telegram-preview';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { escapeHtml } from '../../../../shared/utils/telegram';

/** O texto do /regulamento. Publicar cria uma versão nova; voltar a uma antiga é publicar o texto dela outra vez. */
@Component({
  selector: 'app-rules-editor',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, MessageEditorComponent, ModalComponent, TelegramPreviewComponent],
  template: `
    @if (rules(); as data) {
      <div class="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6 items-start">
        <section class="panel p-6 space-y-4 min-w-0">
          <div><h2 class="panel-title">Regulamento</h2><p class="text-xs text-gray-400 mt-1">É o que o bot responde em /regulamento. Preços, chave Pix e porcentagens entram sozinhos pelas variáveis e acompanham o painel.</p></div>
          <app-message-editor class="block" label="Texto do regulamento" [rows]="24" [maxLength]="8000" [variables]="variables()" [(text)]="text"></app-message-editor>
          <div><label class="field-label" for="rules-note">O que mudou (só a equipe vê)</label><input id="rules-note" class="field" maxlength="200" placeholder="Ex: preço do plano novo" [ngModel]="note()" (ngModelChange)="note.set($event)"></div>
          <div class="flex justify-end gap-2">
            @if (hasUnsavedChanges()) { <button type="button" class="btn-ghost" (click)="discard()">Descartar</button> }
            <button type="button" class="btn-primary" [disabled]="saving() || !hasUnsavedChanges() || !text().trim()" (click)="publish()"><svg [lucideIcon]="Send" class="h-4 w-4"></svg> {{ saving() ? 'Publicando...' : 'Publicar' }}</button>
          </div>
        </section>
        <section class="panel p-5">
          <h2 class="panel-title flex items-center gap-2 mb-4"><svg [lucideIcon]="History" class="h-4 w-4"></svg> Histórico</h2>
          <ul class="space-y-2 max-h-[640px] overflow-y-auto custom-scrollbar">
            @for (version of data.versions; track version.version; let isFirst = $first) {
              <li><button type="button" class="w-full text-left p-3 bg-[#06040e] border rounded-xl hover:border-pink-500/40" [class]="isFirst ? 'border-pink-500/40' : 'border-gray-800'" (click)="viewing.set(version)">
                <span class="flex items-center justify-between gap-2 text-sm font-bold text-gray-200">Versão {{ version.version }} @if (isFirst) { <span class="badge bg-green-500/10 text-green-400">No bot agora</span> }</span>
                <span class="block text-[11px] text-gray-500 mt-0.5">{{ version.createdAt | date:'short' }}{{ version.author ? ' · ' + version.author : '' }}</span>
                @if (version.note) { <span class="block text-xs text-gray-400 mt-1 break-words">{{ version.note }}</span> }
              </button></li>
            } @empty { <li class="text-sm text-gray-500">Nenhuma versão publicada.</li> }
          </ul>
        </section>
      </div>
    } @else { <p class="text-sm text-gray-500 py-12 text-center">Carregando...</p> }

    @if (viewing(); as version) {
      <app-modal [heading]="'Versão ' + version.version" [subtitle]="(version.createdAt | date:'short') + (version.author ? ' · ' + version.author : '')" width="max-w-xl" (closed)="viewing.set(null)">
        <app-telegram-preview [text]="version.text" [variables]="variables()"></app-telegram-preview>
        <div footer class="flex justify-end gap-2">
          <button type="button" class="btn-ghost" (click)="viewing.set(null)">Fechar</button>
          @if (version.version !== rules()?.versions?.[0]?.version) { <button type="button" class="btn-primary" (click)="restore(version)"><svg [lucideIcon]="Undo2" class="h-4 w-4"></svg> Usar este texto</button> }
        </div>
      </app-modal>
    }`,
})
export class RulesEditorComponent {
  private readonly api = inject(GiveawaysService);
  readonly rules = signal<GiveawayRules | null>(null);
  readonly text = signal('');
  readonly note = signal('');
  readonly saving = signal(false);
  readonly viewing = signal<GiveawayRulesVersion | null>(null);
  readonly variables = computed(() => (this.rules()?.variables ?? []).map(({ name, description, example }) => ({
    // Os planos já vêm com formatação; o resto é texto simples.
    name, description, sample: name === 'plans' ? example : escapeHtml(example),
  })));
  private readonly live = computed(() => this.rules()?.versions[0]?.text ?? '');

  readonly History = History;
  readonly Send = Send;
  readonly Undo2 = Undo2;

  constructor() {
    void request(this.api.giveawaysRulesGet()).then((rules) => rules && this.open(rules));
  }

  private open(rules: GiveawayRules) {
    this.rules.set(rules);
    this.discard();
  }

  discard() {
    this.text.set(this.live());
    this.note.set('');
  }

  hasUnsavedChanges(): boolean {
    return this.rules() !== null && this.text().trim() !== this.live();
  }

  /** Só leva o texto para o editor: quem publica é a pessoa, depois de conferir. */
  async restore(version: GiveawayRulesVersion) {
    if (this.hasUnsavedChanges() && !(await confirmAction('Trocar o texto do editor?', 'O que você escreveu e não publicou se perde.', 'Trocar'))) return;
    this.text.set(version.text);
    this.note.set(`Volta ao texto da versão ${version.version}`);
    this.viewing.set(null);
  }

  async publish() {
    if (this.saving() || !this.hasUnsavedChanges()) return;
    this.saving.set(true);
    const saved = await request(this.api.giveawaysRulesPost({ text: this.text().trim(), note: this.note().trim() || null }), 'Regulamento publicado. O bot já responde com ele.');
    this.saving.set(false);
    if (saved) this.open(saved);
  }
}
