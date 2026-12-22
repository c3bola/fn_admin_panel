import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus, LucideStar as Star, LucideTrash2 as Trash2 } from '@lucide/angular';
import { ContentsService, ElementalCover } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { confirmAction, request, toast } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';

@Component({
  selector: 'app-elemental-covers',
  host: { class: 'block' },
  imports: [DatePipe, FormsModule, LucideDynamicIcon, AssetUrlPipe, ImageInputComponent],
  template: `
    <div class="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
      <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        @for (cover of covers(); track cover.id) {
          <article class="panel overflow-hidden flex flex-col">
            <div class="aspect-[3/2] bg-[#06040e] flex items-center justify-center text-xs text-gray-600 relative">
              @if (cover.imageUrl) {
                <img [src]="cover.imageUrl | assetUrl" alt="" class="h-full w-full object-cover">
              } @else {
                <span>{{ cover.telegramFileId ? 'Só no Telegram' : 'Sem imagem' }}</span>
              }
              @if (cover.isDefault) {
                <span class="badge bg-purple-600 text-white absolute top-2 left-2">Padrão</span>
              }
            </div>
            <div class="p-4 flex-1 flex flex-col gap-3">
              <div>
                <h3 class="font-bold text-sm truncate">{{ cover.name }}</h3>
                <p class="text-[11px] text-gray-500">{{ cover.createdAt | date:'shortDate' }}</p>
              </div>
              <div class="mt-auto flex items-center justify-between gap-2">
                @if (!cover.isDefault) {
                  <button type="button" class="btn-ghost text-xs py-1.5" [disabled]="busy()" (click)="setDefault(cover)">
                    <svg [lucideIcon]="Star" class="h-3.5 w-3.5"></svg> Definir padrão
                  </button>
                } @else {
                  <span class="text-xs text-purple-400 font-semibold">Usada no /jardim</span>
                }
                <button type="button" class="btn-icon hover:!text-red-400" [disabled]="busy()" aria-label="Excluir capa" (click)="remove(cover)">
                  <svg [lucideIcon]="Trash2" class="h-4 w-4"></svg>
                </button>
              </div>
            </div>
          </article>
        } @empty {
          <p class="col-span-full panel p-8 text-center text-sm text-gray-500">{{ covers() ? 'Nenhuma capa cadastrada.' : 'Carregando...' }}</p>
        }
      </div>

      <form class="panel p-5 space-y-4" (ngSubmit)="create()">
        <h2 class="panel-title">Nova capa do jardim</h2>
        <p class="text-xs text-gray-500">Fundo usado no template <strong>Capa do Jardim (/jardim)</strong>. Quando o usuário não escolhe uma capa, a capa padrão é aplicada.</p>
        <div>
          <label class="field-label" for="cover-name">Nome</label>
          <input id="cover-name" name="name" maxlength="100" class="field" placeholder="Ex: Jardim Noturno" [(ngModel)]="form.name">
        </div>
        <div>
          <span class="field-label">Imagem</span>
          <app-image-input [(url)]="form.imageUrl"></app-image-input>
        </div>
        <label class="flex items-center gap-2 text-sm text-gray-300">
          <input type="checkbox" name="isDefault" class="accent-purple-600" [(ngModel)]="form.isDefault"> Definir como capa padrão
        </label>
        <button type="submit" class="btn-primary w-full" [disabled]="busy() || !form.name.trim() || !form.imageUrl">
          <svg [lucideIcon]="Plus" class="h-4 w-4"></svg> {{ busy() ? 'Salvando...' : 'Adicionar capa' }}
        </button>
      </form>
    </div>`,
})
export class CoversComponent {
  private readonly api = inject(ContentsService);
  readonly covers = signal<ElementalCover[] | null>(null);
  readonly busy = signal(false);

  form = { name: '', imageUrl: null as string | null | undefined, isDefault: false };

  readonly Plus = Plus;
  readonly Star = Star;
  readonly Trash2 = Trash2;

  constructor() {
    void this.load();
  }

  async load() {
    const covers = await request(this.api.listElementalCovers());
    if (covers) this.covers.set(covers);
  }

  async create() {
    if (this.busy()) return;
    if (!this.form.name.trim() || !this.form.imageUrl) return toast('warning', 'Informe o nome e a imagem da capa.');
    this.busy.set(true);
    const created = await request(this.api.createElementalCover({
      name: this.form.name.trim(),
      imageUrl: this.form.imageUrl,
      isDefault: this.form.isDefault,
    }), 'Capa adicionada.');
    this.busy.set(false);
    if (!created) return;
    this.form = { name: '', imageUrl: null, isDefault: false };
    await this.load();
  }

  async setDefault(cover: ElementalCover) {
    if (this.busy()) return;
    this.busy.set(true);
    const updated = await request(this.api.setDefaultElementalCover(cover.id), 'Capa padrão atualizada.');
    this.busy.set(false);
    if (updated) this.covers.set(updated);
  }

  async remove(cover: ElementalCover) {
    if (this.busy()) return;
    if (!(await confirmAction(`Excluir a capa "${cover.name}"?`, 'Quem usava esta capa volta para a capa padrão.', 'Excluir'))) return;
    this.busy.set(true);
    const removed = await request(this.api.deleteElementalCover(cover.id), 'Capa excluída.');
    this.busy.set(false);
    if (removed !== undefined) await this.load();
  }
}
