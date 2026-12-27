import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsService, FortcardsStoryClub, FortcardsStoryDetail } from '../../core/api/generated';
import { request } from '../../shared/utils/feedback';
import { clubPages, pageNumber } from './stories';

const OPTIONS: { value: FortcardsStoryClub.AccessEnum; label: string; hint: string }[] = [
  { value: 'none', label: 'Liberado para todos', hint: 'Qualquer pessoa vê o álbum inteiro' },
  { value: 'percent', label: 'Uma parte do álbum', hint: 'As últimas páginas ficam só para o Clubinho' },
  { value: 'pages', label: 'Páginas escolhidas', hint: 'Você marca uma a uma' },
];

/** Quais páginas de um álbum só o Clubinho vê. O bloqueio é feito na API; aqui só se escolhe. */
@Component({
  selector: 'app-story-club',
  host: { class: 'block' },
  imports: [FormsModule],
  template: `
    <form class="panel p-5 space-y-4" (ngSubmit)="save()">
      <div><h2 class="panel-title">Acesso do Clubinho</h2>
        <p class="text-xs text-gray-500 mt-1">Quem não é assinante ativo vê estas páginas borradas, com o aviso abaixo. A capa é sempre de todos.</p></div>
      <div class="grid sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Quem vê as páginas">
        @for (option of options; track option.value) {
          <label class="rounded-xl border p-3 flex items-start gap-3 cursor-pointer" [class]="access() === option.value ? 'border-purple-500 bg-purple-600/10' : 'border-gray-800'">
            <input type="radio" name="access" class="mt-1 accent-purple-500" [value]="option.value" [ngModel]="access()" (ngModelChange)="access.set($event)">
            <span><b class="block text-sm text-gray-200">{{ option.label }}</b><span class="block text-[11px] text-gray-500">{{ option.hint }}</span></span></label>
        }
      </div>
      @if (access() === 'percent') {
        <div><label class="field-label" for="sc-percent">Quanto do álbum é só do Clubinho: {{ percent() }}%</label>
          <input id="sc-percent" name="percent" type="range" min="1" max="100" class="w-full accent-purple-500" [ngModel]="percent()" (ngModelChange)="percent.set(+$event)"></div>
      }
      @if (access() === 'pages') {
        <div class="space-y-2">
          <div class="flex items-center gap-2"><span class="field-label !mb-0 flex-1">Páginas</span>
            <button type="button" class="btn-ghost !py-1 text-xs" (click)="mark(true)">Marcar todas</button><button type="button" class="btn-ghost !py-1 text-xs" (click)="mark(false)">Desmarcar todas</button></div>
          <ul class="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 max-h-72 overflow-y-auto custom-scrollbar">
            @for (page of inside(); track page.id) {
              <li><label class="flex items-center gap-2 py-1 text-sm text-gray-300 cursor-pointer"><input type="checkbox" class="accent-purple-500" [name]="'page-' + page.id" [ngModel]="marked().has(page.id)" (ngModelChange)="toggle(page.id, $event)">
                <span class="text-[11px] text-gray-500 w-14 shrink-0">{{ number(page) }}</span><span class="truncate">{{ page.title }}</span></label></li>
            }
          </ul>
        </div>
      }
      @if (access() !== 'none') {
        <div><label class="field-label" for="sc-text">Aviso nas páginas bloqueadas</label><textarea id="sc-text" name="text" rows="2" maxlength="300" class="field resize-none" [ngModel]="text()" (ngModelChange)="text.set($event)"></textarea></div>
      }
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-gray-400" role="status">{{ summary() }}</p>
        <button type="submit" class="btn-primary" [disabled]="saving() || !changed() || !text().trim()">Salvar acesso</button>
      </div>
    </form>`,
})
export class StoryClubComponent {
  readonly story = input.required<FortcardsStoryDetail>();
  readonly saved = output<FortcardsStoryDetail>();
  private readonly api = inject(FortcardsService);
  readonly options = OPTIONS;
  readonly number = pageNumber;
  readonly access = signal<FortcardsStoryClub.AccessEnum>('none');
  readonly percent = signal(50);
  readonly text = signal('');
  readonly marked = signal<ReadonlySet<number>>(new Set());
  readonly saving = signal(false);
  readonly inside = computed(() => this.story().pages.filter((page) => !page.isCover));
  private readonly current = computed(() => ({ access: this.access(), percent: this.percent(), text: this.text().trim(), pageIds: this.inside().filter((page) => this.marked().has(page.id)).map((page) => page.id) }));
  /** O que está gravado, como texto: a tela se atualiza sozinha enquanto há páginas sendo desenhadas, e isso não pode desfazer uma edição. */
  private readonly stored = computed(() => JSON.stringify({ access: this.story().club.access, percent: this.story().club.percent, text: this.story().club.text, pageIds: this.inside().filter((page) => page.isClub).map((page) => page.id).sort((a, b) => a - b) }));
  readonly changed = computed(() => { const now = this.current(); return JSON.stringify({ ...now, pageIds: [...now.pageIds].sort((a, b) => a - b) }) !== this.stored(); });
  readonly summary = computed(() => {
    const shown = this.story().pages.filter((page) => !page.isHidden).map((page) => ({ ...page, isClub: this.marked().has(page.id) }));
    const locked = clubPages(shown, this.current());
    const total = shown.filter((page) => !page.isCover).length;
    return locked.size ? `${locked.size} de ${total} páginas duplas só para o Clubinho, a partir da ${pageNumber(shown.find((page) => locked.has(page.id))!)}.` : 'O álbum inteiro está liberado para todos.';
  });

  constructor() {
    effect(() => {
      const { access, percent, text, pageIds } = JSON.parse(this.stored()) as { access: FortcardsStoryClub.AccessEnum; percent: number; text: string; pageIds: number[] };
      untracked(() => { this.access.set(access); this.percent.set(percent); this.text.set(text); this.marked.set(new Set(pageIds)); });
    });
  }

  toggle(id: number, isMarked: boolean) { this.marked.update((ids) => { const next = new Set(ids); if (isMarked) next.add(id); else next.delete(id); return next; }); }
  mark(all: boolean) { this.marked.set(new Set(all ? this.inside().map((page) => page.id) : [])); }

  async save() {
    this.saving.set(true);
    const story = await request(this.api.setFortcardsStoryClub(this.story().id, this.current()), 'Acesso salvo. Já vale no site.');
    this.saving.set(false);
    if (story) this.saved.emit(story);
  }
}
