import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContentsService, ElementalSeason } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { request } from '../../../../shared/utils/feedback';

@Component({
  selector: 'app-season-editor',
  imports: [FormsModule, ImageInputComponent, ModalComponent],
  template: `
    @let item = form();
    <app-modal [heading]="item.name + ' (' + item.code + ')'" (closed)="closed.emit()">
      <div class="grid md:grid-cols-[220px_1fr] gap-6">
        <div class="space-y-4">
          <div><span class="field-label">Imagem do cartão no site</span><app-image-input height="h-40" [(url)]="item.imageUrl"></app-image-input><p class="mt-1 text-xs text-gray-500">Sem imagem, o cartão mostra alguns elementais sobre a cor.</p></div>
          <label class="flex items-center gap-3 text-sm text-gray-300"><input type="color" class="h-8 w-10 bg-transparent cursor-pointer" [ngModel]="item.themeColor || '#7c3aed'" (ngModelChange)="item.themeColor = $event"> Cor da temporada</label>
        </div>
        <div class="space-y-4">
          <div><label class="field-label" for="se-name">Nome</label><input id="se-name" maxlength="100" class="field" [(ngModel)]="item.name"></div>
          <div class="grid grid-cols-2 gap-4">
            <div><label class="field-label" for="se-chapter">Capítulo</label><input id="se-chapter" type="number" min="0" class="field" [(ngModel)]="item.chapter"></div>
            <div><label class="field-label" for="se-number">Temporada</label><input id="se-number" type="number" min="0" class="field" [(ngModel)]="item.seasonNumber"></div>
          </div>
          <div><label class="field-label" for="se-description">Descrição no site</label><textarea id="se-description" rows="3" maxlength="500" class="field resize-none" [(ngModel)]="item.description"></textarea></div>
        </div>
      </div>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.name.trim()" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
    </app-modal>`,
})
export class SeasonEditorComponent {
  private readonly api = inject(ContentsService);
  readonly season = input.required<ElementalSeason>();
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly form = linkedSignal(() => ({ ...this.season() }));
  readonly saving = signal(false);

  async save() {
    const { id, name, chapter, seasonNumber, description, themeColor, imageUrl } = this.form();
    this.saving.set(true);
    const result = await request(this.api.updateElementalSeason(id, { name, chapter, seasonNumber, description, themeColor, imageUrl }), 'Temporada salva.');
    this.saving.set(false);
    if (result) this.saved.emit();
  }
}
