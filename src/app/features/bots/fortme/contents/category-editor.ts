import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContentsService, ElementalCategory } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { request } from '../../../../shared/utils/feedback';

@Component({
  selector: 'app-category-editor',
  imports: [FormsModule, ImageInputComponent, ModalComponent, ToggleComponent],
  template: `
    @let item = form();
    <app-modal [heading]="item.id ? item.name : 'Nova categoria'" (closed)="closed.emit()">
      <div class="grid md:grid-cols-[200px_1fr] gap-6">
        <div><span class="field-label">Fundo do card (600 × 900)</span><app-image-input height="h-72" [(url)]="item.backgroundUrl"></app-image-input></div>
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div><label class="field-label" for="c-name">Nome</label><input id="c-name" maxlength="100" class="field" [(ngModel)]="item.name"></div>
            <div><label class="field-label" for="c-code">Código</label><input id="c-code" maxlength="50" class="field" placeholder="dourado" [disabled]="!!item.id" [(ngModel)]="item.code"></div>
          </div>
          <div><label class="field-label" for="c-description">Descrição</label><input id="c-description" maxlength="255" class="field" [(ngModel)]="item.description"></div>
          <div><span class="field-label">Cores na imagem da coleção</span>
            <div class="grid grid-cols-2 gap-3">@for (color of colors; track color.key) { <label class="flex items-center gap-3 text-sm text-gray-300"><input type="color" class="h-8 w-10 bg-transparent cursor-pointer" [ngModel]="item[color.key] || '#1e1b4b'" (ngModelChange)="item[color.key] = $event"> {{ color.label }}</label> }</div></div>
          <div class="flex items-end gap-6"><div><label class="field-label" for="c-order">Ordem</label><input id="c-order" type="number" min="0" class="field !w-24" [(ngModel)]="item.displayOrder"></div>
            <span class="flex items-center gap-3 pb-2 text-sm text-gray-300"><app-toggle label="Categoria ativa" [checked]="item.isActive ?? true" (checkedChange)="item.isActive = $event"></app-toggle> Ativa</span></div>
        </div>
      </div>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.name.trim() || !item.code.trim()" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
    </app-modal>`,
})
export class CategoryEditorComponent {
  private readonly api = inject(ContentsService);
  readonly category = input.required<ElementalCategory>();
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly form = linkedSignal(() => ({ ...this.category() }));
  readonly saving = signal(false);
  readonly colors = [
    { key: 'cardColor', label: 'Fundo' }, { key: 'panelColor', label: 'Painel' }, { key: 'borderColor', label: 'Borda' }, { key: 'progressColor', label: 'Progresso' }] as const;

  async save() {
    const form = { ...this.form(), displayOrder: this.form().displayOrder ?? 0 };
    this.saving.set(true);
    const result = await request(form.id ? this.api.updateElementalCategory(form.id, form) : this.api.createElementalCategory(form), 'Categoria salva.');
    this.saving.set(false);
    if (result) this.saved.emit();
  }
}
