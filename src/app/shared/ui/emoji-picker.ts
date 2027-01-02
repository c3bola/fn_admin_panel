import { Component, computed, inject, output, signal } from '@angular/core';
import { CustomEmoji, CustomEmojisService } from '../../core/api/generated';
import { emojiPacks } from '../utils/custom-emojis';
import { request } from '../utils/feedback';
import { AssetUrlPipe } from '../utils/format';
import { ModalComponent } from './modal';

/** Escolha de um emoji premium registrado, para os textos enviados pelos bots. */
@Component({
  selector: 'app-emoji-picker',
  imports: [AssetUrlPipe, ModalComponent],
  template: `
    <app-modal heading="Emojis premium" subtitle="Aparecem no privado e em grupos. Em canais, o Telegram mostra o emoji comum." (closed)="closed.emit()">
      @if (emojis(); as list) {
        @if (list.length) {
          <input #box type="search" class="field mb-4" maxlength="100" aria-label="Buscar emoji" placeholder="Nome, pacote ou emoji" (input)="search.set(box.value)">
          @for (pack of packs(); track pack.name) {
            <section class="mb-5">
              <h4 class="field-label">{{ pack.title }}</h4>
              <ul class="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                @for (item of pack.emojis; track item.id) {
                  <li><button type="button" class="w-full aspect-square rounded-lg p-1.5 flex items-center justify-center text-2xl hover:bg-purple-600/30" [title]="item.title ?? item.emoji" [attr.aria-label]="'Inserir ' + (item.title ?? item.emoji)" (click)="picked.emit(item)">
                    @if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" loading="lazy" class="max-h-full max-w-full"> } @else { {{ item.emoji }} }
                  </button></li>
                }
              </ul>
            </section>
          } @empty { <p class="py-8 text-center text-sm text-gray-500">Nenhum emoji encontrado.</p> }
        } @else { <p class="py-8 text-center text-sm text-gray-400">Nenhum emoji registrado ainda. Quem tem Telegram Premium envia <code>/registraemoji</code> e o emoji ao GuardaOi.</p> }
      } @else { <p class="py-8 text-center text-sm text-gray-500">{{ failed() ? 'Não foi possível carregar os emojis.' : 'Carregando...' }}</p> }
    </app-modal>`,
})
export class EmojiPickerComponent {
  private readonly api = inject(CustomEmojisService);
  readonly picked = output<CustomEmoji>();
  readonly closed = output<void>();
  readonly emojis = signal<CustomEmoji[] | null>(null);
  readonly failed = signal(false);
  readonly search = signal('');
  readonly packs = computed(() => emojiPacks(this.emojis() ?? [], this.search()));

  constructor() { void this.load(); }

  private async load() {
    const emojis = await request(this.api.listCustomEmojis());
    this.failed.set(!emojis);
    if (emojis) this.emojis.set(emojis);
  }
}
