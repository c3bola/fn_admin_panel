import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RenderTemplate, RenderTemplatesService } from '../../../../core/api/generated';
import { Watermark } from '../../../../shared/components/fabric-editor/watermark';
import { ModalComponent } from '../../../../shared/ui/modal';
import { confirmTwice, request, toast } from '../../../../shared/utils/feedback';
import { TemplateGroup } from './copy-modal';

/** Leva a marca d'água aberta no editor para os modelos escolhidos, cada um numa versão nova. */
@Component({
  selector: 'app-watermark-spread',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal heading="Aplicar a marca d'água" subtitle="Cada modelo escolhido ganha uma versão nova com esta marca" width="max-w-2xl" (closed)="busy() || closed.emit()">
      <div class="space-y-5">
        @for (group of groups(); track group.id) {
          <fieldset [disabled]="busy()">
            <legend class="field-label flex items-center gap-3">{{ group.name }} <button type="button" class="text-purple-400 underline normal-case" (click)="toggleGroup(group)">{{ isWhole(group) ? 'Desmarcar todos' : 'Marcar todos' }}</button></legend>
            <div class="grid sm:grid-cols-2 gap-2">@for (item of group.items; track item.id) { @if (item.id !== currentId()) { <label class="flex items-center gap-2 text-sm text-gray-300"><input type="checkbox" class="accent-purple-500" [ngModel]="chosen().has(item.id)" (ngModelChange)="toggle(item, $event)"> {{ item.name }}</label> } }</div>
          </fieldset>
        }
        <p class="text-xs text-gray-500">O modelo cuja última versão está no ar é publicado já com a marca. O que tem um rascunho mais novo só recebe a marca no rascunho.</p>
      </div>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" [disabled]="busy()" (click)="closed.emit()">Cancelar</button><button type="button" class="btn-primary" [disabled]="busy() || !chosen().size" (click)="apply()">{{ busy() ? done() + ' de ' + chosen().size : 'Aplicar em ' + chosen().size }}</button></div>
    </app-modal>`,
})
export class WatermarkSpreadComponent {
  private readonly api = inject(RenderTemplatesService);
  readonly mark = input.required<Watermark>();
  readonly groups = input.required<TemplateGroup[]>();
  readonly currentId = input.required<string>();
  readonly applied = output<void>();
  readonly closed = output<void>();
  readonly chosen = signal<ReadonlySet<string>>(new Set());
  readonly busy = signal(false);
  readonly done = signal(0);

  private others(group: TemplateGroup) { return group.items.filter((item) => item.id !== this.currentId()); }
  isWhole(group: TemplateGroup) { return this.others(group).every((item) => this.chosen().has(item.id)); }
  toggle(item: Pick<RenderTemplate, 'id'>, checked: boolean) {
    const next = new Set(this.chosen());
    if (checked) next.add(item.id); else next.delete(item.id);
    this.chosen.set(next);
  }
  toggleGroup(group: TemplateGroup) {
    const checked = !this.isWhole(group);
    this.others(group).forEach((item) => this.toggle(item, checked));
  }

  async apply() {
    const ids = [...this.chosen()];
    if (!(await confirmTwice('Aplicar a marca d’água?', 'Os modelos no ar passam a sair com ela nas próximas imagens.', ids.length, 'Aplicar em'))) return;
    this.busy.set(true);
    let failed = 0;
    for (const id of ids) {
      if (!(await this.applyTo(id))) failed += 1;
      this.done.update((total) => total + 1);
    }
    this.busy.set(false);
    if (failed) toast('warning', `${failed} modelo(s) não puderam ser alterados. Os outros já têm a marca.`);
    else toast('success', 'Marca d’água aplicada.');
    this.applied.emit();
  }

  private async applyTo(id: string): Promise<boolean> {
    const detail = await request(this.api.getRenderTemplate(id));
    const latest = detail?.latest;
    if (!latest) return false;
    const { width, height, fabricVersion } = latest;
    const saved = await request(this.api.createRenderTemplateVersion(id, { width, height, fabricVersion, canvas: { ...latest.canvas, watermark: this.mark() } }));
    if (!saved) return false;
    return detail.publishedVersion !== latest.version || Boolean(await request(this.api.publishRenderTemplate(id, { version: saved.version })));
  }
}
