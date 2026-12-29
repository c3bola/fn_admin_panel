import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsService, FortcardsStoryDetail, FortcardsStoryLayout, FortcardsStoryPageDetail } from '../../core/api/generated';
import { ModalComponent } from '../../shared/ui/modal';
import { request } from '../../shared/utils/feedback';
import { LAYOUTS, pageNumber } from './stories';

/** Cria uma página num álbum. Usado na página do álbum e no Fabric dele. */
@Component({
  selector: 'app-story-add-page',
  imports: [FormsModule, ModalComponent],
  template: `
    <app-modal heading="Nova página" [subtitle]="story().title" width="max-w-lg" (closed)="closed.emit()">
      <div class="space-y-4">
        <div><label class="field-label" for="np-layout">Desenho inicial</label><select id="np-layout" class="field" [(ngModel)]="layout">@for (option of layouts; track option.value) { <option [value]="option.value">{{ option.label }}: {{ option.hint }}</option> }</select></div>
        <div><label class="field-label" for="np-after">Lugar</label><select id="np-after" class="field" [(ngModel)]="place"><option [ngValue]="null">No fim do álbum</option>@for (page of story().pages; track page.id) { <option [ngValue]="page.id">Depois de {{ number(page) }} · {{ page.title }}</option> }</select></div>
        <p class="text-xs text-gray-500">A página nasce como rascunho e só aparece no site depois de publicada no Fabric.</p>
      </div>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving()" (click)="create()">{{ saving() ? 'Criando...' : 'Criar' }}</button></div>
    </app-modal>`,
})
export class StoryAddPageComponent implements OnInit {
  private readonly api = inject(FortcardsService);
  readonly story = input.required<FortcardsStoryDetail>();
  /** Página depois da qual a nova entra, já escolhida ao abrir. */
  readonly after = input<number | null>(null);
  readonly created = output<FortcardsStoryPageDetail>();
  readonly closed = output<void>();
  readonly saving = signal(false);
  readonly layouts = LAYOUTS;
  readonly number = pageNumber;
  layout: FortcardsStoryLayout = 'faixa';
  place: number | null = null;

  ngOnInit() { this.place = this.after(); }

  async create() {
    if (this.saving()) return;
    this.saving.set(true);
    const page = await request(this.api.createFortcardsStoryPage(this.story().id, { layout: this.layout, ...(this.place ? { afterPageId: this.place } : {}) }), 'Página criada como rascunho.');
    this.saving.set(false);
    if (page) this.created.emit(page);
  }
}
