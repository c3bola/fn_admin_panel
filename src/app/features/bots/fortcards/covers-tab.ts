import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { FortcardsCover, FortcardsService } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ModalComponent } from '../../../shared/ui/modal';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';

type CoverForm = Omit<FortcardsCover, 'id' | 'imageUrl' | 'usedBy'> & { id: number | null; imageUrl: string | null };

@Component({
  selector: 'app-fortcards-covers',
  host: { class: 'block space-y-4' },
  imports: [AssetUrlPipe, FormsModule, ImageInputComponent, LucideDynamicIcon, ModalComponent, ToggleComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Capas que cada pessoa escolhe com /capa. É preciso ao menos uma ativa: o álbum é criado ao escolher a primeira.</p>
      <button type="button" class="btn-primary shrink-0" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova capa</button></div>
    <ul class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
      @for (cover of covers(); track cover.id) {
        <li class="panel overflow-hidden" [class.opacity-50]="!cover.isActive"><button type="button" class="w-full text-left hover:bg-white/5 transition-colors" (click)="form.set({ ...cover })">
          <img [src]="cover.imageUrl | assetUrl" alt="" loading="lazy" class="h-44 w-full object-cover">
          <span class="block p-3"><span class="block font-bold text-sm truncate">{{ cover.name }}</span><span class="text-[11px] text-gray-500">{{ cover.isActive ? '' : 'Desativada · ' }}{{ cover.usedBy === 1 ? '1 álbum' : cover.usedBy + ' álbuns' }}</span></span>
        </button></li>
      } @empty { <li class="col-span-full panel p-8 text-center text-sm text-gray-500">{{ covers() ? 'Nenhuma capa cadastrada.' : 'Carregando...' }}</li> }
    </ul>
    @if (form(); as item) {
      <app-modal [heading]="item.id ? 'Editar capa' : 'Nova capa'" width="max-w-lg" (closed)="form.set(null)">
        <div class="space-y-4">
          <div><span class="field-label">Imagem</span><app-image-input height="h-56" [(url)]="item.imageUrl"></app-image-input></div>
          <div><label class="field-label" for="fc-cover-name">Nome</label><input id="fc-cover-name" maxlength="80" class="field" [(ngModel)]="item.name"></div>
          <div class="grid grid-cols-2 gap-4 items-end">
            <div><label class="field-label" for="fc-cover-order">Ordem</label><input id="fc-cover-order" type="number" min="0" max="999" class="field" [(ngModel)]="item.displayOrder"></div>
            <div class="flex items-center justify-between text-sm text-gray-300 pb-2">Ativa <app-toggle label="Ativa" [checked]="item.isActive" (checkedChange)="item.isActive = $event"></app-toggle></div>
          </div>
        </div>
        <div footer class="flex gap-2">@if (item.id) { <button type="button" class="btn-danger" [disabled]="saving()" (click)="remove(item)">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="form.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.name.trim() || !item.imageUrl" (click)="save(item)">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class FortcardsCoversComponent {
  private readonly api = inject(FortcardsService);
  readonly covers = signal<FortcardsCover[] | null>(null);
  readonly form = signal<CoverForm | null>(null);
  readonly saving = signal(false);
  readonly Plus = Plus;

  constructor() { void this.load(); }

  private async load() { this.covers.set(await request(this.api.listFortcardsCovers()) ?? []); }

  create() { this.form.set({ id: null, name: '', imageUrl: null, isActive: true, displayOrder: this.covers()?.length ?? 0 }); }

  async save({ id, name, imageUrl, isActive, displayOrder }: CoverForm) {
    const input = { name: name.trim(), imageUrl: imageUrl!, isActive, displayOrder: displayOrder ?? 0 };
    this.saving.set(true);
    const saved = await request(id ? this.api.updateFortcardsCover(id, input) : this.api.createFortcardsCover(input), 'Capa salva.');
    this.saving.set(false);
    if (saved) this.close();
  }

  async remove(cover: CoverForm) {
    if (!(await confirmAction(`Excluir a capa ${cover.name}?`, 'Quem usa esta capa continua com o álbum, mas sem capa.', 'Excluir'))) return;
    if (await request(this.api.deleteFortcardsCover(cover.id!), 'Capa excluída.') !== undefined) this.close();
  }

  private close() { this.form.set(null); void this.load(); }
}
