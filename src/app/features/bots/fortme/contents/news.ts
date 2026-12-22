import { DatePipe } from '@angular/common';
import { Component, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { ContentsService, ElementalNews } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, request } from '../../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../../shared/utils/format';

const CATEGORIES: { id: ElementalNews.CategoryEnum; label: string }[] = [
  { id: 'fortnite', label: 'Fortnite' }, { id: 'elementario', label: 'Elementário' }, { id: 'temporada', label: 'Temporada' },
  { id: 'atualizacao', label: 'Atualizações' }, { id: 'evento', label: 'Eventos' }];

/** O campo `datetime-local` trabalha com a hora local, sem fuso. */
const toLocal = (value?: string | null) => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '';

/** Notícias exibidas no site do Elementário. */
@Component({
  selector: 'app-elemental-news',
  host: { class: 'block space-y-4' },
  imports: [DatePipe, FormsModule, LucideDynamicIcon, AssetUrlPipe, ImageInputComponent, ModalComponent, ToggleComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Aparecem no site do Elementário e nas notificações de quem tem conta nele.</p>
      <button type="button" class="btn-primary shrink-0" (click)="selected.set({ title: '', category: 'elementario', isPublished: true })"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova notícia</button></div>
    <ul class="panel divide-y divide-gray-800/40">
      @for (item of news(); track item.id) {
        <li><button type="button" class="w-full p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-colors" (click)="selected.set(item)">
          <span class="h-14 w-24 shrink-0 rounded-lg bg-[#06040e] overflow-hidden">@if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" loading="lazy" class="h-full w-full object-cover"> }</span>
          <span class="flex-1 min-w-0"><span class="block font-bold truncate">{{ item.title }}</span><span class="block text-xs text-gray-500">{{ categoryLabel(item) }} · {{ item.publishedAt ? (item.publishedAt | date: 'dd/MM/yyyy HH:mm') : 'sem data' }} · {{ item.views }} visualizações</span></span>
          @if (item.isFeatured) { <span class="badge bg-purple-600/20 text-purple-300">Destaque</span> }
          @switch (status(item)) {
            @case ('draft') { <span class="badge bg-gray-700/40 text-gray-400">Rascunho</span> }
            @case ('scheduled') { <span class="badge bg-amber-500/10 text-amber-400">Agendada</span> }
            @default { <span class="badge bg-green-500/10 text-green-400">Publicada</span> }
          }
        </button></li>
      } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ news() ? 'Nenhuma notícia cadastrada.' : 'Carregando...' }}</li> }
    </ul>

    @if (form(); as item) {
      <app-modal [heading]="item.id ? 'Editar notícia' : 'Nova notícia'" width="max-w-4xl" (closed)="selected.set(null)">
        <div class="grid md:grid-cols-[260px_1fr] gap-6">
          <div class="space-y-4">
            <div><span class="field-label">Imagem (16:9)</span><app-image-input height="h-40" [(url)]="item.imageUrl"></app-image-input></div>
            <div><label class="field-label" for="n-category">Categoria</label><select id="n-category" class="field" [(ngModel)]="item.category">@for (option of categories; track option.id) { <option [value]="option.id">{{ option.label }}</option> }</select></div>
            <div><label class="field-label" for="n-date">Data de publicação</label><input id="n-date" type="datetime-local" class="field" [(ngModel)]="item.date"><p class="mt-1 text-xs text-gray-500">Em branco, usa o momento da publicação. Uma data futura agenda a notícia.</p></div>
            <div class="flex items-center justify-between text-sm text-gray-300">Publicada <app-toggle label="Publicada" [checked]="item.isPublished ?? false" (checkedChange)="item.isPublished = $event"></app-toggle></div>
            <div class="flex items-center justify-between text-sm text-gray-300">Destaque na página <app-toggle label="Destaque na página" [checked]="item.isFeatured ?? false" (checkedChange)="item.isFeatured = $event"></app-toggle></div>
          </div>
          <div class="space-y-4">
            <div><label class="field-label" for="n-title">Título</label><input id="n-title" maxlength="150" class="field" [(ngModel)]="item.title"></div>
            <div><label class="field-label" for="n-summary">Resumo</label><textarea id="n-summary" rows="2" maxlength="300" class="field resize-none" [(ngModel)]="item.summary"></textarea></div>
            <div><label class="field-label" for="n-body">Texto</label><textarea id="n-body" rows="13" maxlength="20000" class="field" [(ngModel)]="item.body"></textarea><p class="mt-1 text-xs text-gray-500">Uma linha em branco separa os parágrafos. Comece a linha com "## " para um subtítulo e com "- " para um item de lista. Links completos viram clicáveis.</p></div>
          </div>
        </div>
        <div footer class="flex gap-2">@if (item.id) { <button type="button" class="btn-danger" (click)="remove(item.id)">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="selected.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.title.trim()" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class NewsComponent {
  private readonly api = inject(ContentsService);
  readonly news = signal<ElementalNews[] | null>(null);
  readonly selected = signal<ElementalNews | null>(null);
  readonly form = linkedSignal(() => { const item = this.selected(); return item && { ...item, date: toLocal(item.publishedAt) }; });
  readonly saving = signal(false);
  readonly categories = CATEGORIES;
  readonly Plus = Plus;

  constructor() { void this.load(); }
  private async load() { this.news.set(await request(this.api.listElementalNews()) ?? []); }

  categoryLabel(item: ElementalNews) { return CATEGORIES.find((category) => category.id === item.category)?.label; }
  status(item: ElementalNews) { return !item.isPublished ? 'draft' : new Date(item.publishedAt!) > new Date() ? 'scheduled' : 'published'; }

  async save() {
    const { id, title, summary, body, category, imageUrl, isFeatured, isPublished, date } = this.form()!;
    const input = { title, summary, body, category, imageUrl, isFeatured, isPublished, publishedAt: date ? new Date(date).toISOString() : null };
    this.saving.set(true);
    const result = await request(id ? this.api.updateElementalNews(id, input) : this.api.createElementalNews(input), 'Notícia salva.');
    this.saving.set(false);
    if (result) this.reload();
  }

  async remove(id: string) {
    if (!(await confirmAction('Excluir esta notícia?', 'Os links já compartilhados deixam de funcionar.', 'Excluir'))) return;
    if (await request(this.api.deleteElementalNews(id), 'Notícia excluída.') !== undefined) this.reload();
  }

  private reload() { this.selected.set(null); void this.load(); }
}
