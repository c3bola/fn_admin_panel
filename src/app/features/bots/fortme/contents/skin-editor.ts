import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContentsService, Skin } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';

@Component({
  selector: 'app-skin-editor',
  imports: [FormsModule, ImageInputComponent, ModalComponent, ToggleComponent],
  template: `
    @let item = form();
    <app-modal [heading]="item.id ? item.name : 'Nova skin'" subtitle="Sorteada pelos comandos de skin do FortMe" (closed)="closed.emit()">
      <div class="grid md:grid-cols-[200px_1fr] gap-6">
        <div>
          <span class="field-label">Imagem</span><app-image-input height="h-56" fit="object-contain" [(url)]="item.imageUrl"></app-image-input>
          @if (!item.imageUrl && item.telegramFileId) { <p class="text-[11px] text-gray-500 mt-2">A mídia atual foi enviada pelo Telegram ({{ mediaLabel[item.mediaType ?? 'photo'] }}) e continua valendo até você enviar outra.</p> }
        </div>
        <div class="space-y-4">
          <div><label class="field-label" for="s-feature">Comando</label><select id="s-feature" class="field" [(ngModel)]="item.feature">@for (feature of features; track feature.id) { <option [value]="feature.id">{{ feature.label }}</option> }</select></div>
          @if (item.feature === 'tryhardme') {
            <div><label class="field-label" for="s-tag">Resultado</label><select id="s-tag" class="field" [(ngModel)]="item.tag"><option [ngValue]="null" disabled>Escolha</option>@for (tag of tags; track tag.id) { <option [ngValue]="tag.id">{{ tag.label }}</option> }</select></div>
          }
          <div><label class="field-label" for="s-name">Nome</label><input id="s-name" maxlength="150" class="field" [(ngModel)]="item.name"></div>
          <div><label class="field-label" for="s-text">Texto</label><textarea id="s-text" rows="3" maxlength="1000" class="field resize-none" [(ngModel)]="item.text"></textarea></div>
          <div class="flex items-center justify-between text-sm text-gray-300">Aparece no bot <app-toggle label="Aparece no bot" [checked]="item.isActive ?? true" (checkedChange)="item.isActive = $event"></app-toggle></div>
        </div>
      </div>
      <div footer class="flex gap-2">@if (item.id) { <button type="button" class="btn-danger" (click)="remove()">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !isValid" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
    </app-modal>`,
})
export class SkinEditorComponent {
  private readonly api = inject(ContentsService);
  readonly skin = input.required<Skin>();
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly form = linkedSignal(() => ({ ...this.skin() }));
  readonly saving = signal(false);

  readonly features = [
    { id: 'fortme', label: '/fortme' }, { id: 'fortgirl', label: '/fortgirl' }, { id: 'jonesyme', label: '/jonesyme' }, { id: 'tryhardme', label: '/tryhardme' }];
  readonly tags = [
    { id: 'tryhard', label: 'Tryhard' }, { id: 'tryhard_100', label: 'Tryhard 100%' }, { id: 'banana', label: 'Banana' }, { id: 'banana_100', label: 'Banana 100%' }];
  readonly mediaLabel = { photo: 'foto', video: 'vídeo', animation: 'GIF' };

  get isValid() {
    const form = this.form();
    return !!form.name.trim() && !!(form.imageUrl || form.telegramFileId) && (form.feature !== 'tryhardme' || !!form.tag);
  }

  async save() {
    // O painel só envia imagens: uma arte nova substitui o vídeo ou GIF anterior.
    const changed = this.form().imageUrl && this.form().imageUrl !== this.skin().imageUrl;
    const form = changed ? { ...this.form(), mediaType: 'photo' as const } : this.form();
    this.saving.set(true);
    const result = await request(form.id ? this.api.updateSkin(form.id, form) : this.api.createSkin(form), 'Skin salva.');
    this.saving.set(false);
    if (result) this.saved.emit();
  }

  async remove() {
    if (!(await confirmAction('Excluir esta skin?', 'Ela deixa de ser sorteada pelo bot.', 'Excluir'))) return;
    if (await request(this.api.deleteSkin(this.form().id!), 'Skin excluída.') !== undefined) this.saved.emit();
  }
}
