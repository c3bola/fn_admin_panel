import { Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { FortcardsCard, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { PersonPickerComponent } from '../../../shared/ui/person-picker';
import { confirmAction, request, toast } from '../../../shared/utils/feedback';
import { AssetUrlPipe } from '../../../shared/utils/format';
import { CARD_STATUS } from './labels';

type Person = { id: string; name: string };
const MAX = 100;

/** Entrega um card escolhido direto no álbum de uma pessoa. A pessoa ou o card podem já vir definidos por quem abre. */
@Component({
  selector: 'app-fortcards-deliver',
  imports: [AssetUrlPipe, FormsModule, ModalComponent, PersonPickerComponent],
  template: `
    <app-modal heading="Entregar card" subtitle="O card entra na hora no álbum da pessoa, sem gastar cupom, estrela ou V-Bucks." (closed)="closed.emit()">
      <div class="space-y-5">
        @if (to(); as person) { <p class="text-sm"><span class="field-label">Para</span><b>{{ person.name }}</b></p> }
        @else {
          <div><label class="field-label" for="fc-d-person">Para quem</label><app-person-picker inputId="fc-d-person"></app-person-picker>
            <p class="text-[11px] text-gray-500 mt-1">Digite o nome e escolha a pessoa na lista. Se ela ainda não joga, o álbum é criado agora.</p></div>
        }
        @if (chosen(); as item) {
          <div class="flex items-center gap-4 panel p-3">
            @if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" class="h-20 w-20 object-contain"> }
            <span class="flex-1 min-w-0"><b class="block truncate">{{ item.name }}</b><span class="block text-xs text-gray-500">#{{ item.id }} · {{ labels[item.status].label }}</span></span>
            @if (!card()) { <button type="button" class="btn-ghost" (click)="picked.set(null)">Trocar</button> }
          </div>
          @if (item.exclusiveTo || item.status !== 'available') { <p class="text-xs text-amber-400">{{ item.exclusiveTo ? 'Este card é exclusivo de um grupo.' : 'Este card está fora dos pacotinhos.' }} A entrega ignora essa regra e funciona mesmo assim.</p> }
        } @else {
          <div><label class="field-label" for="fc-d-card">Card</label><input id="fc-d-card" type="search" class="field" autocomplete="off" placeholder="Nome, número ou ID da skin" [ngModel]="search()" (ngModelChange)="search.set($event); typed.next($event)">
            <ul class="mt-2 max-h-64 overflow-y-auto custom-scrollbar space-y-1">
              @for (item of found(); track item.id) {
                <li><button type="button" class="w-full p-2 rounded-lg flex items-center gap-3 text-left text-sm hover:bg-white/5" (click)="picked.set(item)">
                  @if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" loading="lazy" class="h-10 w-10 object-contain"> }<span class="flex-1 truncate">{{ item.name }}</span><span class="text-xs text-gray-500">#{{ item.id }}</span></button></li>
              } @empty { @if (searched()) { <li class="text-sm text-gray-500">Nenhum card encontrado.</li> } }
            </ul></div>
        }
        <div class="grid sm:grid-cols-[120px_1fr] gap-3">
          <div><label class="field-label" for="fc-d-amount">Quantidade</label><input id="fc-d-amount" type="number" min="1" [max]="max" class="field" [ngModel]="amount()" (ngModelChange)="amount.set($event)"></div>
          <div><label class="field-label" for="fc-d-note">Mensagem ou motivo (opcional)</label><input id="fc-d-note" maxlength="200" class="field" placeholder="Ex.: Prêmio do campeonato" [ngModel]="note()" (ngModelChange)="note.set($event)"></div>
        </div>
        <label class="flex items-start gap-3 text-sm cursor-pointer"><input type="checkbox" class="accent-purple-500 mt-1" [checked]="notify()" (change)="notify.set(!notify())">
          <span>Avisar no site e no privado do Telegram<span class="block text-[11px] text-gray-500">A mensagem acima vai junto. No Telegram, só recebe quem já abriu o bot; o card chega de qualquer forma.</span></span></label>
      </div>
      <div footer class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="closed.emit()">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !person() || !chosen() || !valid()" (click)="deliver()">{{ saving() ? 'Entregando...' : 'Entregar' }}</button></div>
    </app-modal>`,
})
export class FortcardsDeliverComponent {
  private readonly api = inject(FortcardsService);
  private readonly picker = viewChild(PersonPickerComponent);
  readonly to = input<Person | null>(null);
  readonly card = input<FortcardsCard | null>(null);
  readonly closed = output<void>();
  readonly delivered = output<void>();
  readonly picked = signal<FortcardsCard | null>(null);
  readonly chosen = computed(() => this.picked() ?? this.card());
  readonly person = computed<Person | null>(() => this.to() ?? this.picker()?.chosen() ?? null);
  readonly search = signal('');
  readonly found = signal<FortcardsCard[]>([]);
  readonly searched = signal(false);
  readonly amount = signal<number | null>(1);
  readonly note = signal('');
  readonly notify = signal(true);
  readonly saving = signal(false);
  readonly valid = computed(() => { const amount = this.amount(); return Number.isInteger(amount) && amount! >= 1 && amount! <= MAX; });
  readonly typed = new Subject<string>();
  readonly labels = CARD_STATUS;
  readonly max = MAX;

  constructor() { this.typed.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((text) => void this.find(text)); }

  private async find(text: string) {
    if (!text.trim()) { this.searched.set(false); return this.found.set([]); }
    const result = await request(this.api.listFortcardsCards(text.trim(), undefined, undefined, undefined, undefined, undefined, undefined, undefined, 1, 12));
    if (text !== this.search()) return;
    this.found.set(result?.items ?? []);
    this.searched.set(Boolean(result));
  }

  async deliver() {
    const [person, card, amount] = [this.person(), this.chosen(), this.amount()];
    if (!person || !card || !amount || !this.valid() || this.saving()) return;
    if (!(await confirmAction(`Entregar ${card.name}${amount > 1 ? ` (x${amount})` : ''}?`, `O card entra agora no álbum de ${person.name}.`, 'Entregar', false))) return;
    this.saving.set(true);
    const result = await request(this.api.deliverFortcardsCard({ userId: person.id, cardId: card.id, amount, note: this.note().trim() || null, notify: this.notify() }));
    this.saving.set(false);
    if (!result) return;
    const total = `${person.name} agora tem ${result.total} ${result.total === 1 ? 'cópia' : 'cópias'}.`;
    toast('success', !this.notify() || result.notified ? `Card entregue. ${total}` : `Card entregue, mas o aviso não chegou ao Telegram. ${total}`);
    this.delivered.emit();
  }
}
