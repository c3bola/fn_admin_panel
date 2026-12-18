import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContentsService, ElementalSeason } from '../../../../core/api/generated';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { SeasonEditorComponent } from './season-editor';

@Component({
  selector: 'app-elemental-seasons',
  host: { class: 'block' },
  imports: [FormsModule, SeasonEditorComponent],
  template: `
    <div class="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
      <ul class="panel divide-y divide-gray-800/40">
        @for (season of seasons(); track season.id) {
          <li class="p-5 flex items-center gap-4">
            <div class="flex-1 min-w-0"><h2 class="font-bold">{{ season.name }} <span class="text-xs font-normal text-gray-500">{{ season.code }}</span></h2><p class="text-xs text-gray-500">{{ season.availableVariants }} variações disponíveis</p></div>
            <button type="button" class="btn-ghost" (click)="editing.set(season)">Editar</button>
            @if (season.isActive) { <span class="badge bg-green-500/10 text-green-400">Atual</span> } @else { <button type="button" class="btn-ghost" (click)="activate(season)">Tornar atual</button> }
          </li>
        } @empty { <li class="p-8 text-center text-sm text-gray-500">Nenhuma temporada cadastrada.</li> }
      </ul>
      <form class="panel p-5 space-y-4" (ngSubmit)="create()">
        <h2 class="panel-title">Nova temporada</h2>
        <p class="text-xs text-gray-500">Vira a temporada atual e começa com todos os elementais no cofre. Libere cada variação na aba Elementais.</p>
        <div><label class="field-label" for="season-code">Código</label><input id="season-code" name="code" maxlength="20" class="field" placeholder="C7S1" [(ngModel)]="form.code"></div>
        <div><label class="field-label" for="season-name">Nome</label><input id="season-name" name="name" maxlength="100" class="field" [(ngModel)]="form.name"></div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="field-label" for="season-chapter">Capítulo</label><input id="season-chapter" name="chapter" type="number" min="0" class="field" [(ngModel)]="form.chapter"></div>
          <div><label class="field-label" for="season-number">Temporada</label><input id="season-number" name="seasonNumber" type="number" min="0" class="field" [(ngModel)]="form.seasonNumber"></div>
        </div>
        <button type="submit" class="btn-primary w-full" [disabled]="saving() || !form.code.trim() || !form.name.trim()">Criar e tornar atual</button>
      </form>
    </div>
    @if (editing(); as season) { <app-season-editor [season]="season" (saved)="editing.set(null); changed.emit()" (closed)="editing.set(null)"></app-season-editor> }`,
})
export class SeasonsComponent {
  private readonly api = inject(ContentsService);
  readonly seasons = input.required<ElementalSeason[]>();
  readonly changed = output<void>();
  readonly saving = signal(false);
  readonly editing = signal<ElementalSeason | null>(null);
  form = this.emptyForm();

  private emptyForm() { return { code: '', name: '', chapter: null as number | null, seasonNumber: null as number | null }; }

  async activate(season: ElementalSeason) {
    if (!(await confirmAction(`Tornar ${season.name} a temporada atual?`, 'O bot passa a mostrar as variações disponíveis nela.', 'Confirmar', false))) return;
    if (await request(this.api.activateElementalSeason(season.id), 'Temporada alterada.')) this.changed.emit();
  }

  async create() {
    if (!(await confirmAction('Criar a temporada?', 'Todos os elementais vão para o cofre até serem liberados.', 'Criar', false))) return;
    this.saving.set(true);
    const season = await request(this.api.createElementalSeason(this.form), 'Temporada criada.');
    this.saving.set(false);
    if (!season) return;
    this.form = this.emptyForm();
    this.changed.emit();
  }
}
