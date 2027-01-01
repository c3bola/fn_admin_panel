import { DatePipe } from '@angular/common';
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { GameGroupSchedule } from '../../core/api/generated';
import { FREQUENCIES, scheduleDays, scheduleText, WEEKDAYS } from './games';

type Choice = GameGroupSchedule['frequency'] | 'default';

/** De quanto em quanto tempo o placar recomeça sozinho: o padrão do jogo ou a escolha de um grupo. */
@Component({
  selector: 'app-game-group-schedule',
  host: { class: 'block' },
  imports: [DatePipe],
  template: `
    <div class="flex flex-wrap items-end gap-3">
      <label class="block"><span class="field-label">Zerar sozinho</span>
        <select class="field" [value]="choice()" (change)="choose($any($event.target).value)">
          @if (isGroup()) { <option value="default" [selected]="choice() === 'default'">Seguir o padrão do jogo</option> }
          @for (item of frequencies; track item.id) { <option [value]="item.id" [selected]="choice() === item.id">{{ item.label }}</option> }
        </select></label>
      @if (choice() !== 'default' && choice() !== 'none') {
        @if (choice() === 'weekly') {
          <label class="block"><span class="field-label">Dia da semana</span>
            <select class="field" (change)="day.set(+$any($event.target).value)">@for (name of weekdays; track name; let index = $index) { <option [value]="index + 1" [selected]="day() === index + 1">{{ name }}</option> }</select></label>
        } @else if (choice() !== 'daily') {
          <label class="block"><span class="field-label">{{ choice() === 'biweekly' ? 'Dias do mês' : 'Dia do mês' }}</span>
            <select class="field" (change)="day.set(+$any($event.target).value)">@for (option of days(); track option.day) { <option [value]="option.day" [selected]="day() === option.day">{{ option.label }}</option> }</select></label>
        }
        <label class="block"><span class="field-label">Horário de Brasília</span>
          <select class="field" (change)="hour.set(+$any($event.target).value)">@for (value of hours; track value) { <option [value]="value" [selected]="hour() === value">{{ value.toString().padStart(2, '0') }}:00</option> }</select></label>
      }
      <button type="button" class="btn-primary" [disabled]="busy() || !hasChanges()" (click)="save()">{{ busy() ? 'Salvando...' : 'Salvar' }}</button>
    </div>
    <p class="text-xs text-gray-400 mt-3">@if (hasChanges()) { Ao salvar: {{ chosenText() }}. Vale a partir do próximo horário. }
      @else { Agora: {{ text(schedule()) }}{{ isGroup() && !hasOwn() ? ' (padrão do jogo)' : '' }}.@if (next()) { Próximo: {{ next() | date: "dd/MM/yy 'às' HH:mm" }}. } }</p>`,
})
export class GameGroupScheduleComponent {
  readonly schedule = input.required<GameGroupSchedule>();
  /** Falso na edição do padrão, que não tem a quem seguir. */
  readonly isGroup = input(false);
  readonly hasOwn = input(true);
  readonly next = input<string | null>(null);
  readonly busy = input(false);
  /** Nulo: o grupo volta a seguir o padrão. */
  readonly saved = output<GameGroupSchedule | null>();
  readonly choice = signal<Choice>('none');
  readonly hour = signal(0);
  readonly day = signal(1);
  readonly days = computed(() => scheduleDays(this.choice()));
  readonly hasChanges = computed(() => JSON.stringify(this.value()) !== JSON.stringify(this.isGroup() && !this.hasOwn() ? null : clean(this.schedule())));
  readonly chosenText = computed(() => { const value = this.value(); return value ? scheduleText(value) : 'o grupo segue o padrão do jogo'; });
  readonly frequencies = FREQUENCIES;
  readonly weekdays = WEEKDAYS;
  readonly hours = Array.from({ length: 24 }, (_, hour) => hour);
  readonly text = scheduleText;

  constructor() {
    effect(() => { const { frequency, hour, day } = this.schedule(); this.choice.set(this.isGroup() && !this.hasOwn() ? 'default' : frequency); this.hour.set(hour); this.day.set(day); });
  }

  choose(choice: Choice) { this.choice.set(choice); this.day.set(1); }
  private value(): GameGroupSchedule | null { const choice = this.choice(); return choice === 'default' ? null : clean({ frequency: choice, hour: this.hour(), day: this.day() }); }
  save() { this.saved.emit(this.value()); }
}

/** O dia e a hora só existem para quem os usa. */
const clean = ({ frequency, hour, day }: GameGroupSchedule): GameGroupSchedule => ({ frequency, hour: frequency === 'none' ? 0 : hour, day: frequency === 'none' || frequency === 'daily' ? 1 : day });
