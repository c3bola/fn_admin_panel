import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Trash2 } from 'lucide-angular';
import { ContentsService, Elemental, ElementalCategory, ElementalSeason } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';

@Component({
  selector: 'app-elemental-editor',
  imports: [FormsModule, LucideAngularModule, ImageInputComponent, ModalComponent, ToggleComponent],
  templateUrl: './elemental-editor.html',
})
export class ElementalEditorComponent {
  private readonly api = inject(ContentsService);
  readonly elemental = input.required<Elemental>();
  readonly categories = input.required<ElementalCategory[]>();
  readonly season = input.required<ElementalSeason | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  readonly form = linkedSignal(() => ({ ...structuredClone(this.elemental()), rarity: this.elemental().rarity ?? null }));
  readonly saving = signal(false);
  /** Cada categoria aparece uma vez por elemental: é ela que identifica a variação. */
  readonly available = computed(() => this.categories().filter((category) => category.isActive && !this.form().variants.some((variant) => variant.categoryId === category.id)));
  readonly rarities = [
    { id: 'comum', label: 'Comum' }, { id: 'incomum', label: 'Incomum' }, { id: 'raro', label: 'Raro' },
    { id: 'epico', label: 'Épico' }, { id: 'lendario', label: 'Lendário' }, { id: 'mitico', label: 'Mítico' }];
  readonly Trash2 = Trash2;

  categoryName(id: number) { return this.categories().find((category) => category.id === id)?.name ?? 'Categoria'; }

  addVariant(select: HTMLSelectElement) {
    const category = this.available().find((item) => item.id === Number(select.value));
    select.value = '';
    if (!category) return;
    const variant = { categoryId: category.id!, name: `${this.form().name} ${category.name}`.trim(), isActive: true, isAvailable: true };
    this.form.update((form) => ({ ...form, variants: [...form.variants, variant] }));
  }

  removeVariant(index: number) {
    this.form.update((form) => ({ ...form, variants: form.variants.filter((_, position) => position !== index) }));
  }

  get isValid() { return !!this.form().name.trim() && this.form().variants.every((variant) => variant.name.trim()); }

  async save() {
    const form = this.form();
    this.saving.set(true);
    const result = await request(form.id ? this.api.updateElemental(form.id, form) : this.api.createElemental(form), 'Elemental salvo.');
    this.saving.set(false);
    if (result) this.saved.emit();
  }

  async deactivate() {
    if (!(await confirmAction('Desativar este elemental?', 'Ele sai do bot, mas continua na coleção de quem já tem.', 'Desativar'))) return;
    if (await request(this.api.deleteElemental(this.form().id!), 'Elemental desativado.') !== undefined) this.saved.emit();
  }
}
