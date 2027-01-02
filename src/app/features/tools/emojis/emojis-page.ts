import { Component, computed, inject, signal } from '@angular/core';
import { LucideDynamicIcon, LucidePencil as Pencil, LucideTrash2 as Trash2 } from '@lucide/angular';
import { CustomEmoji, CustomEmojisService } from '../../../core/api/generated';
import { PageHeaderComponent } from '../../../shared/ui/page-header';
import { EmojiPack, emojiPacks } from '../../../shared/utils/custom-emojis';
import { confirmAction, promptText, request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';

/** Ferramentas → Emojis premium: o que o /registraemoji do GuardaOi guardou, com o código para colar nos textos. */
@Component({
  selector: 'app-emojis-page',
  imports: [AssetUrlPipe, LucideDynamicIcon, PageHeaderComponent],
  template: `
    <div class="p-6 max-w-[1400px] mx-auto space-y-6">
      <app-page-header section="Ferramentas" page="Emojis premium"></app-page-header>
      <section class="panel p-5 space-y-2 text-sm text-gray-400">
        <p>Para registrar, quem tem Telegram Premium envia ao GuardaOi <code class="text-purple-300">/registraemoji</code> e um emoji do pacote. O pacote inteiro aparece aqui.</p>
        <p>Clique em um emoji para copiar o código e cole no texto de qualquer bot. Nos editores de mensagem, o botão <strong class="text-gray-200">Emoji</strong> já insere o código.</p>
        <p class="text-xs text-gray-500">Só funciona nos bots cujo dono tem Telegram Premium, no privado e em grupos. Em canais e nos outros bots aparece o emoji comum.</p>
      </section>
      @if (emojis(); as list) {
        @if (list.length) {
          <input #box type="search" class="field max-w-md" maxlength="100" aria-label="Buscar emoji" placeholder="Nome, pacote ou emoji" (input)="search.set(box.value)">
          @for (pack of packs(); track pack.name) {
            <section class="panel p-5 space-y-4">
              <div class="flex items-center justify-between gap-3">
                <h2 class="font-bold min-w-0 truncate">{{ pack.title }} <span class="text-xs font-normal text-gray-500">{{ pack.emojis.length }}</span></h2>
                @if (pack.name && !search().trim()) { <button type="button" class="btn-ghost text-xs" [disabled]="busy()" (click)="removePack(pack)"><svg [lucideIcon]="Trash2" class="h-4 w-4"></svg> Excluir pacote</button> }
              </div>
              <ul class="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 xl:grid-cols-10 gap-2">
                @for (item of pack.emojis; track item.id) {
                  <li class="rounded-xl border border-gray-800 bg-[#06040e] overflow-hidden">
                    <button type="button" class="w-full h-20 flex items-center justify-center text-4xl hover:bg-purple-600/20" title="Copiar código" [attr.aria-label]="'Copiar o código de ' + (item.title ?? item.emoji)" (click)="copy(item)">
                      @if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" loading="lazy" class="h-12 w-12 object-contain"> } @else { {{ item.emoji }} }
                    </button>
                    <div class="flex items-center gap-0.5 px-1.5 py-1 border-t border-gray-800">
                      <span class="flex-1 min-w-0 truncate text-[11px] text-gray-400" [title]="item.title ?? ''">{{ item.title ?? item.emoji }}</span>
                      <button type="button" class="btn-icon !p-1" title="Dar nome" aria-label="Dar nome" [disabled]="busy()" (click)="rename(item)"><svg [lucideIcon]="Pencil" class="h-3 w-3"></svg></button>
                      <button type="button" class="btn-icon !p-1" title="Excluir" aria-label="Excluir" [disabled]="busy()" (click)="remove(item)"><svg [lucideIcon]="Trash2" class="h-3 w-3"></svg></button>
                    </div>
                  </li>
                }
              </ul>
            </section>
          } @empty { <p class="p-8 text-center text-sm text-gray-500">Nenhum emoji encontrado.</p> }
        } @else { <p class="p-8 text-center text-sm text-gray-500">Nenhum emoji registrado ainda.</p> }
      } @else { <p class="p-8 text-center text-sm text-gray-500">{{ failed() ? 'Não foi possível carregar os emojis.' : 'Carregando...' }}</p> }
    </div>`,
})
export class EmojisPageComponent {
  private readonly api = inject(CustomEmojisService);
  readonly emojis = signal<CustomEmoji[] | null>(null);
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly search = signal('');
  readonly packs = computed(() => emojiPacks(this.emojis() ?? [], this.search()));
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;

  constructor() { void this.load(); }

  private async load() {
    const emojis = await request(this.api.listCustomEmojis());
    this.failed.set(!emojis);
    if (emojis) this.emojis.set(emojis);
  }

  async copy({ code }: CustomEmoji) {
    try {
      await navigator.clipboard.writeText(code);
      toast('success', 'Código copiado.');
    } catch { toast('error', 'O navegador não deixou copiar.'); }
  }

  async rename(item: CustomEmoji) {
    const title = await promptText('Nome do emoji', { value: item.title ?? '', maxLength: 100, required: false });
    if (title === null) return;
    this.busy.set(true);
    const saved = await request(this.api.renameCustomEmoji(item.id, { title: title || null }), 'Nome salvo.');
    this.busy.set(false);
    if (saved) this.emojis.update((list) => list!.map((other) => other.id === saved.id ? saved : other));
  }

  async remove(item: CustomEmoji) {
    if (!(await confirmAction('Excluir este emoji?', 'Ele sai desta lista. Os textos que já o usam não mudam.', 'Excluir'))) return;
    this.busy.set(true);
    const done = await request(this.api.deleteCustomEmoji(item.id), 'Emoji excluído.');
    this.busy.set(false);
    if (done !== undefined) this.emojis.update((list) => list!.filter((other) => other.id !== item.id));
  }

  async removePack(pack: EmojiPack) {
    if (!(await confirmAction(`Excluir “${pack.title}”?`, `Os ${pack.emojis.length} emojis saem desta lista, com os nomes. Os textos que já os usam não mudam.`, 'Excluir pacote'))) return;
    this.busy.set(true);
    const done = await request(this.api.deleteCustomEmojiPack(pack.name!), 'Pacote excluído.');
    this.busy.set(false);
    if (done !== undefined) this.emojis.update((list) => list!.filter((other) => other.setName !== pack.name));
  }
}
