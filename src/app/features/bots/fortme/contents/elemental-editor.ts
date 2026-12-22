import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideImageOff as ImageOff, LucideDynamicIcon, LucideTrash2 as Trash2 } from '@lucide/angular';
import { ContentsService, Elemental, ElementalCategory, ElementalSeason } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';

@Component({
  selector: 'app-elemental-editor',
  imports: [FormsModule, LucideDynamicIcon, ImageInputComponent, ModalComponent, ToggleComponent],
  templateUrl: './elemental-editor.html',
})
export class ElementalEditorComponent {
  private readonly api = inject(ContentsService);
  readonly elemental = input.required<Elemental>();
  readonly categories = input.required<ElementalCategory[]>();
  readonly season = input.required<ElementalSeason | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  readonly form = linkedSignal(() => ({
    ...structuredClone(this.elemental()), variants: this.elemental().variants.map((variant) => ({ ...variant, rarity: variant.rarity ?? null })),
  }));
  readonly saving = signal(false);
  /** Cada categoria aparece uma vez por elemental: é ela que identifica a variação. */
  readonly available = computed(() => this.categories().filter((category) => category.isActive && !this.form().variants.some((variant) => variant.categoryId === category.id)));
  readonly rarities = [
    { id: 'comum', label: 'Comum' }, { id: 'incomum', label: 'Incomum' }, { id: 'raro', label: 'Raro' },
    { id: 'epico', label: 'Épico' }, { id: 'lendario', label: 'Lendário' }, { id: 'mitico', label: 'Mítico' }];
  readonly Trash2 = Trash2;
  readonly ImageOff = ImageOff;
  /** Uma imagem já foi excluída na API: ao fechar, a lista precisa ser relida. */
  private changed = false;

  categoryName(id: number) { return this.categories().find((category) => category.id === id)?.name ?? 'Categoria'; }

  addVariant(select: HTMLSelectElement) {
    const category = this.available().find((item) => item.id === Number(select.value));
    select.value = '';
    if (!category) return;
    const variant = { categoryId: category.id!, name: `${this.form().name} ${category.name}`.trim(), rarity: null, isActive: true, isAvailable: true };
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

  close() { (this.changed ? this.saved : this.closed).emit(); }

  /** Só a imagem que está gravada pode ser excluída na API; uma recém-escolhida sai pela lixeira do campo. */
  hasAsset(variantId?: number) {
    const imageOf = (item: Elemental) => variantId === undefined ? item.imageUrl : item.variants.find((variant) => variant.id === variantId)?.imageUrl;
    return Boolean(imageOf(this.elemental())) && imageOf(this.elemental()) === imageOf(this.form());
  }

  /** Vale na hora, sem perder o que ainda não foi salvo no formulário. */
  async deleteAsset(variantId?: number) {
    const form = this.form();
    const target = variantId === undefined ? form.name : form.variants.find((variant) => variant.id === variantId)!.name;
    if (!(await confirmAction('Excluir asset?', `A imagem de ${target} sai do site, do bot e dos mosaicos. O arquivo continua na biblioteca de mídias.`, 'Excluir asset'))) return;
    if (!(await request(this.api.deleteElementalImage(form.id!, variantId), 'Asset excluído.'))) return;
    this.changed = true;
    this.form.update((current) => variantId === undefined ? { ...current, imageUrl: null }
      : { ...current, variants: current.variants.map((variant) => variant.id === variantId ? { ...variant, imageUrl: null } : variant) });
  }

  async reactivate() {
    if (await request(this.api.activateElemental(this.form().id!), 'Elemental reativado.')) this.saved.emit();
  }

  async deactivate() {
    if (!(await confirmAction('Desativar este elemental?', 'Ele sai do bot, mas continua na coleção de quem já tem. Você pode reativá-lo quando quiser.', 'Desativar'))) return;
    if (await request(this.api.deleteElemental(this.form().id!), 'Elemental desativado.') !== undefined) this.saved.emit();
  }
}
