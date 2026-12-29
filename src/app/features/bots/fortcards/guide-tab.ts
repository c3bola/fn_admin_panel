import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideArrowDown as Down, LucideArrowUp as Up, LucideDynamicIcon, LucideExternalLink as External, LucidePlus as Plus, LucideTrash2 as Trash } from '@lucide/angular';
import { environment } from '../../../../environments/environment';
import { FortcardsGuide, FortcardsGuideInput, FortcardsGuideItem, FortcardsGuideSection, FortcardsService } from '../../../core/api/generated';
import { ImageInputComponent } from '../../../shared/ui/image-input';
import { ToggleComponent } from '../../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { guideError, MAX_ITEMS, MAX_SECTIONS, newSection, PART_HINTS, withValues } from './guide';
import { moved } from './site-menu';

/** A página “Como jogar” do site. Os treinos, as moedas e as chances são desenhados pelo site; daqui saem os textos, a ordem e o que aparece. */
@Component({
  selector: 'app-fortcards-guide',
  host: { class: 'block' },
  imports: [FormsModule, ImageInputComponent, LucideDynamicIcon, ToggleComponent],
  template: `
    @if (form(); as page) {
      <form class="space-y-4" (ngSubmit)="save()">
        <div class="flex flex-wrap items-start justify-between gap-4"><p class="text-sm text-gray-500 max-w-3xl">Os textos, a ordem e o que aparece em fortcards.me/como-jogar. Os números vêm de variáveis: mudou um ajuste, a página muda junto. O tutorial do bot é editado em Comandos, no /ajuda.</p>
          <a class="btn-ghost" [href]="url" target="_blank" rel="noopener"><svg [lucideIcon]="External" class="h-4 w-4"></svg> Ver no site</a></div>
        <div class="grid xl:grid-cols-[1fr_20rem] gap-4 items-start">
          <div class="space-y-4 min-w-0">
            <section class="panel p-5 grid sm:grid-cols-2 gap-4" aria-label="Alto da página">
              <div><label class="field-label" for="gd-heading">Título da página</label><input id="gd-heading" name="heading" class="field" maxlength="100" [ngModel]="page.heading" (ngModelChange)="change({ heading: $event })"></div>
              <div><label class="field-label" for="gd-text">Frase de abertura</label><textarea id="gd-text" name="text" rows="2" maxlength="2000" class="field" [ngModel]="page.text" (ngModelChange)="change({ text: $event })"></textarea></div></section>
            @for (section of page.sections; track section.id; let index = $index) {
              <section class="panel p-5 space-y-4" [class.opacity-60]="!section.isVisible" [attr.aria-label]="section.heading">
                <div class="flex flex-wrap items-center gap-2">
                  <button type="button" class="flex-1 min-w-48 text-left" [attr.aria-expanded]="open() === section.id" (click)="open.set(open() === section.id ? null : section.id)"><b class="panel-title">{{ index + 1 }}. {{ preview(section.heading) || 'Sem título' }}</b><span class="block text-xs text-gray-500">{{ section.isVisible ? 'No site' : 'Escondida' }} · {{ open() === section.id ? 'fechar' : 'abrir para editar' }}</span></button>
                  <button type="button" class="p-1.5 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$first" [attr.aria-label]="'Subir ' + section.heading" (click)="move(index, -1)"><svg [lucideIcon]="Up" class="h-4 w-4"></svg></button>
                  <button type="button" class="p-1.5 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$last" [attr.aria-label]="'Descer ' + section.heading" (click)="move(index, 1)"><svg [lucideIcon]="Down" class="h-4 w-4"></svg></button>
                  @if (!isPart(section.id)) { <button type="button" class="p-1.5 text-gray-400 hover:text-red-400" [attr.aria-label]="'Excluir ' + section.heading" (click)="remove(section)"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg></button> }
                  <app-toggle [label]="'Mostrar ' + section.heading" [checked]="section.isVisible" (checkedChange)="edit(index, { isVisible: $event })" /></div>
                @if (open() === section.id) {
                  @if (hints[section.id]; as hint) { <p class="text-xs text-gray-500">{{ hint }}</p> }
                  <div><label class="field-label" [for]="'gd-h-' + section.id">Título</label><input [id]="'gd-h-' + section.id" [name]="'h-' + section.id" class="field" maxlength="100" [ngModel]="section.heading" (ngModelChange)="edit(index, { heading: $event })"></div>
                  <div><label class="field-label" [for]="'gd-t-' + section.id">Texto</label><textarea [id]="'gd-t-' + section.id" [name]="'t-' + section.id" rows="6" maxlength="2000" class="field" [ngModel]="section.text" (ngModelChange)="edit(index, { text: $event })"></textarea>
                    <p class="text-[11px] text-gray-500 mt-1">Cada linha é um parágrafo. Use **negrito** e \`/comando\` para destacar.</p></div>
                  @if (section.text) { <div class="rounded-xl bg-[#06040e] border border-gray-800 p-3 text-xs text-gray-300 whitespace-pre-line" aria-label="Como fica com os números de agora">{{ preview(section.text) }}</div> }
                  <ul class="space-y-3">
                    @for (item of section.items; track $index; let at = $index) {
                      <li class="rounded-xl border border-gray-800 p-3 space-y-3">
                        <div class="flex items-center gap-1"><b class="flex-1 text-xs text-gray-400">Item {{ at + 1 }}</b>
                          <button type="button" class="p-1.5 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$first" [attr.aria-label]="'Subir o item ' + (at + 1)" (click)="moveItem(index, at, -1)"><svg [lucideIcon]="Up" class="h-4 w-4"></svg></button>
                          <button type="button" class="p-1.5 text-gray-400 hover:text-white disabled:opacity-30" [disabled]="$last" [attr.aria-label]="'Descer o item ' + (at + 1)" (click)="moveItem(index, at, 1)"><svg [lucideIcon]="Down" class="h-4 w-4"></svg></button>
                          <button type="button" class="p-1.5 text-gray-400 hover:text-red-400" [attr.aria-label]="'Tirar o item ' + (at + 1)" (click)="removeItem(index, at)"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg></button></div>
                        <input class="field" maxlength="100" placeholder="Título" aria-label="Título do item" [name]="'it-' + section.id + at" [ngModel]="item.title" (ngModelChange)="editItem(index, at, { title: $event })">
                        <textarea class="field" rows="3" maxlength="2000" placeholder="Texto" aria-label="Texto do item" [name]="'ix-' + section.id + at" [ngModel]="item.text" (ngModelChange)="editItem(index, at, { text: $event })"></textarea>
                        @if (hasCards(section.id)) {
                          <div class="grid sm:grid-cols-3 gap-3 items-start">
                            <input class="field" maxlength="300" placeholder="Link: /loja" aria-label="Link do item" [name]="'il-' + section.id + at" [ngModel]="item.link" (ngModelChange)="editItem(index, at, { link: $event.trim() })">
                            <input class="field" maxlength="60" placeholder="Comando: /loja" aria-label="Comando do item" [name]="'ic-' + section.id + at" [ngModel]="item.command" (ngModelChange)="editItem(index, at, { command: $event })">
                            <app-image-input height="h-24" label="Imagem (opcional)" [url]="item.imageUrl" (urlChange)="editItem(index, at, { imageUrl: $event ?? null })" /></div>
                        }</li>
                    }
                  </ul>
                  <div class="flex flex-wrap gap-2">
                    @if (section.items.length < maxItems) { <button type="button" class="btn-ghost" (click)="addItem(index)"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Adicionar item</button> }
                    @if (canRestore(section)) { <button type="button" class="btn-ghost" (click)="restore(index)">Voltar ao texto original</button> }</div>
                }</section>
            }
            @if (page.sections.length < maxSections) { <button type="button" class="btn-ghost" (click)="add()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Nova parte</button> }
          </div>
          <aside class="panel p-5 space-y-3 xl:sticky xl:top-4" aria-labelledby="gd-vars"><div><h2 id="gd-vars" class="panel-title">Variáveis</h2><p class="text-xs text-gray-500 mt-1">Toque para copiar e cole no texto.</p></div>
            <ul class="space-y-2 max-h-[70vh] overflow-y-auto custom-scrollbar">@for (item of variables(); track item.tag) { <li><button type="button" class="w-full text-left rounded-lg p-2 hover:bg-white/5" (click)="copy(item.tag)"><code class="text-xs text-purple-300">{{ '{{' + item.tag + '}}' }}</code><span class="block text-[11px] text-gray-400">{{ item.name }}</span><span class="block text-[11px] text-gray-500 line-clamp-2">{{ item.value || 'vazio agora' }}</span></button></li> }</ul></aside>
        </div>
        <div class="flex justify-end gap-2"><button type="button" class="btn-ghost" [disabled]="saving() || !isChanged()" (click)="discard()">Desfazer mudanças</button><button type="submit" class="btn-primary" [disabled]="saving() || !isChanged()">{{ saving() ? 'Salvando...' : 'Salvar Como jogar' }}</button></div>
      </form>
    } @else { <p class="p-8 text-center text-sm text-gray-500">{{ failed() ? 'Não foi possível carregar a página.' : 'Carregando...' }}</p> }`,
})
export class FortcardsGuideComponent {
  private readonly api = inject(FortcardsService);
  private readonly saved = signal<FortcardsGuide | null>(null);
  readonly form = signal<FortcardsGuideInput | null>(null);
  readonly open = signal<string | null>(null);
  readonly saving = signal(false);
  readonly failed = signal(false);
  readonly variables = computed(() => this.saved()?.variables ?? []);
  readonly isChanged = computed(() => JSON.stringify(this.form()) !== JSON.stringify(inputOf(this.saved())));
  readonly url = `${environment.fortcardsUrl}/como-jogar`;
  readonly hints = PART_HINTS;
  readonly maxItems = MAX_ITEMS;
  readonly maxSections = MAX_SECTIONS;
  readonly Down = Down;
  readonly External = External;
  readonly Plus = Plus;
  readonly Trash = Trash;
  readonly Up = Up;

  constructor() {
    void request(this.api.getFortcardsGuide()).then((guide) => guide ? this.show(guide) : this.failed.set(true));
  }

  private show(guide: FortcardsGuide) {
    this.saved.set(guide);
    this.discard();
  }

  discard() { this.form.set(inputOf(this.saved())); }
  preview(text: string) { return withValues(text, this.variables()); }
  isPart(id: string) { return Boolean(this.saved()?.parts.includes(id)); }
  /** Só "Outras formas" e as partes criadas aqui têm cartões com link e imagem. */
  hasCards(id: string) { return id === 'mais' || !this.isPart(id); }

  change(changes: Partial<FortcardsGuideInput>) { this.form.update((page) => page && { ...page, ...changes }); }
  private setSections(update: (sections: FortcardsGuideSection[]) => FortcardsGuideSection[]) { this.form.update((page) => page && { ...page, sections: update(page.sections) }); }
  edit(index: number, changes: Partial<FortcardsGuideSection>) { this.setSections((sections) => sections.map((section, at) => at === index ? { ...section, ...changes } : section)); }
  move(index: number, step: -1 | 1) { this.setSections((sections) => moved(sections, index, step)); }
  add() {
    const section = newSection(this.form()!.sections);
    this.setSections((sections) => [...sections, section]);
    this.open.set(section.id);
  }
  async remove(section: FortcardsGuideSection) {
    if (await confirmAction(`Excluir “${section.heading}”?`, 'A parte sai da página quando você salvar.', 'Excluir')) this.setSections((sections) => sections.filter(({ id }) => id !== section.id));
  }

  private original(id: string) { return this.saved()?.defaults.sections.find((section) => section.id === id); }
  canRestore(section: FortcardsGuideSection) {
    const original = this.original(section.id);
    return Boolean(original) && JSON.stringify({ ...original, isVisible: section.isVisible }) !== JSON.stringify(section);
  }
  restore(index: number) {
    const original = this.original(this.form()!.sections[index].id);
    if (original) this.edit(index, { heading: original.heading, text: original.text, items: original.items });
  }

  private setItems(index: number, update: (items: FortcardsGuideItem[]) => FortcardsGuideItem[]) { this.edit(index, { items: update(this.form()!.sections[index].items) }); }
  addItem(index: number) { this.setItems(index, (items) => [...items, { title: '', text: '', command: '', link: '', imageUrl: null }]); }
  editItem(index: number, at: number, changes: Partial<FortcardsGuideItem>) { this.setItems(index, (items) => items.map((item, position) => position === at ? { ...item, ...changes } : item)); }
  moveItem(index: number, at: number, step: -1 | 1) { this.setItems(index, (items) => moved(items, at, step)); }
  removeItem(index: number, at: number) { this.setItems(index, (items) => items.filter((_, position) => position !== at)); }

  async copy(tag: string) {
    try {
      await navigator.clipboard.writeText(`{{${tag}}}`);
      toast('success', `{{${tag}}} copiada.`);
    } catch { toast('warning', `Não foi possível copiar. Digite {{${tag}}} no texto.`); }
  }

  async save() {
    const page = this.form();
    if (!page || this.saving()) return;
    const error = guideError(page, this.variables().map(({ tag }) => tag));
    if (error) return toast('warning', error);
    this.saving.set(true);
    const saved = await request(this.api.updateFortcardsGuide(page), 'Como jogar salvo. Quem já está com o site aberto vê ao recarregar.');
    this.saving.set(false);
    if (saved) this.show(saved);
  }
}

const inputOf = (guide: FortcardsGuide | null): FortcardsGuideInput | null => guide && { heading: guide.heading, text: guide.text, sections: guide.sections };
