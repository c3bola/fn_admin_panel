import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsCardFilter, FortcardsSchedule, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, request } from '../../../shared/utils/feedback';
import { SCHEDULE_STATE, scheduleError } from './labels';

/** Os cards que serão agendados: os marcados na lista ou os do filtro. */
export interface ScheduleScope { cardIds?: number[]; filter?: FortcardsCardFilter }

/** Agendamentos de disponibilidade: datas para os cards entrarem nos pacotinhos e saírem deles. */
@Component({
  selector: 'app-fortcards-schedules',
  imports: [DatePipe, DecimalPipe, FormsModule, ModalComponent],
  template: `
    <app-modal heading="Agendamentos" subtitle="Datas para os cards entrarem nos pacotinhos ou saírem deles, no horário deste computador." width="max-w-3xl" (closed)="closed.emit()">
      @if (scope()) {
        <form class="panel p-4 mb-5 space-y-4" (submit)="$event.preventDefault(); save()">
          <p class="text-sm font-bold text-gray-200">{{ target() }}</p>
          <div><label class="field-label" for="fc-s-name">Nome do agendamento</label><input id="fc-s-name" name="name" maxlength="100" class="field" placeholder="Ex.: Natal de 2026" [ngModel]="name()" (ngModelChange)="name.set($event)"></div>
          <div class="grid sm:grid-cols-2 gap-4">
            <div><label class="field-label" for="fc-s-start">Ficam disponíveis em</label><input id="fc-s-start" name="start" type="datetime-local" class="field" [ngModel]="start()" (ngModelChange)="start.set($event)"></div>
            <div><label class="field-label" for="fc-s-end">Saem dos pacotinhos em</label><input id="fc-s-end" name="end" type="datetime-local" class="field" [ngModel]="end()" (ngModelChange)="end.set($event)"></div>
          </div>
          <p class="text-[11px] text-gray-500">Preencha uma das datas ou as duas. Sem a segunda, os cards ficam disponíveis até você mudar.</p>
          @if (start()) { <label class="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" name="hide" class="accent-purple-500" [ngModel]="hide()" (ngModelChange)="hide.set($event)"> Tirar dos pacotinhos agora, até a data</label> }
          <div class="flex flex-wrap items-center justify-end gap-3">
            @if ((start() || end()) && problem(); as text) { <p class="text-xs text-amber-400" role="status">{{ text }}</p> }
            <button type="submit" class="btn-primary" [disabled]="busy() || !name().trim() || !!problem()">{{ busy() ? 'Agendando...' : 'Agendar' }}</button>
          </div>
        </form>
      } @else { <p class="text-xs text-gray-500 mb-4">Para agendar, feche esta janela, filtre ou marque os cards na lista e use “Agendar”.</p> }
      <ul class="panel divide-y divide-gray-800/40">
        @for (item of schedules(); track item.id) {
          <li class="p-3 flex flex-wrap items-center gap-3">
            <span class="flex-1 min-w-52"><span class="flex flex-wrap items-center gap-2"><b class="text-sm">{{ item.name }}</b><span class="badge" [class]="states[item.state].badge">{{ states[item.state].label }}</span></span>
              <span class="block text-[11px] text-gray-500 mt-1">{{ item.cards | number: '1.0-0' : 'pt-BR' }} {{ item.cards === 1 ? 'card' : 'cards' }}@if (item.startsAt) { · disponíveis em {{ item.startsAt | date: 'dd/MM/yyyy HH:mm' }}}@if (item.endsAt) { · saem em {{ item.endsAt | date: 'dd/MM/yyyy HH:mm' }}}</span></span>
            <button type="button" class="btn-danger" [disabled]="busy()" [attr.aria-label]="(item.state === 'done' ? 'Remover ' : 'Cancelar ') + item.name" (click)="remove(item)">{{ item.state === 'done' ? 'Remover' : 'Cancelar' }}</button>
          </li>
        } @empty { <li class="p-4 text-center text-sm text-gray-500">{{ schedules() ? 'Nenhum agendamento.' : 'Carregando...' }}</li> }
      </ul>
    </app-modal>`,
})
export class FortcardsSchedulesComponent {
  private readonly api = inject(FortcardsService);
  /** Sem ele, a janela só mostra os agendamentos que existem. */
  readonly scope = input<ScheduleScope | null>(null);
  readonly target = input('');
  readonly closed = output<void>();
  readonly changed = output<void>();
  readonly schedules = signal<FortcardsSchedule[] | null>(null);
  readonly states = SCHEDULE_STATE;
  readonly name = signal('');
  readonly start = signal('');
  readonly end = signal('');
  readonly hide = signal(true);
  readonly busy = signal(false);
  readonly problem = computed(() => scheduleError(this.start(), this.end()));

  constructor() { void this.load(); }

  private async load() { this.schedules.set(await request(this.api.listFortcardsSchedules()) ?? []); }

  async save() {
    const [scope, name, start, end] = [this.scope(), this.name().trim(), this.start(), this.end()];
    const problem = scheduleError(start, end);
    if (!scope || !name || problem || this.busy()) return;
    const effect = start && this.hide() ? 'Todos saem dos pacotinhos agora e só voltam na data.' : 'Todos mudam de situação na data.';
    if (!scope.cardIds && !(await confirmAction('Agendar sem marcar cards?', `${this.target()}. ${effect}`, 'Agendar', false))) return;
    this.busy.set(true);
    const saved = await request(this.api.createFortcardsSchedule({
      ...scope, name, startsAt: start ? new Date(start).toISOString() : null, endsAt: end ? new Date(end).toISOString() : null, hideUntilStart: !!start && this.hide(),
    }), 'Agendamento salvo.');
    this.busy.set(false);
    if (!saved) return;
    this.changed.emit();
    this.closed.emit();
  }

  async remove(item: FortcardsSchedule) {
    if (item.state !== 'done' && !(await confirmAction(`Cancelar ${item.name}?`, 'Os cards ficam na situação em que estão agora. Se algum precisar mudar, faça isso na lista.', 'Cancelar agendamento'))) return;
    this.busy.set(true);
    await request(this.api.deleteFortcardsSchedule(item.id));
    this.busy.set(false);
    this.changed.emit();
    await this.load();
  }
}
