import { Component, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Member, MembersService } from '../../core/api/generated';
import { request } from '../utils/feedback';
import { AvatarPipe } from '../utils/format';

/** Escolhe uma pessoa pelo nome, @usuário ou ID do Telegram. Um ID digitado vale mesmo que ela ainda não esteja no banco. */
@Component({
  selector: 'app-person-picker',
  imports: [FormsModule, AvatarPipe],
  template: `
    <div class="relative">
      <input [id]="inputId()" autocomplete="off" class="field" placeholder="Nome, @usuário ou ID do Telegram" [ngModel]="text()" [ngModelOptions]="{ standalone: true }" (ngModelChange)="type($event)">
      @if (people().length) {
        <ul class="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-gray-800 bg-[#130d24] shadow-xl custom-scrollbar">
          @for (person of people(); track person.id) {
            <li><button type="button" class="w-full px-3 py-2 flex items-center gap-3 text-left text-sm hover:bg-white/5" (click)="choose(person)">
              <img [src]="person | avatar" alt="" class="h-7 w-7 rounded-full">
              <span class="min-w-0"><span class="block font-bold text-gray-200 truncate">{{ person.name }}</span><span class="block text-[11px] text-gray-500 truncate">{{ person.username ?? '' }} ID {{ person.telegramId }}</span></span>
            </button></li>
          }
        </ul>
      }
    </div>
    @if (chosen(); as person) { <p class="text-[11px] text-gray-500 mt-1">ID {{ person.telegramId }}{{ person.username ? ' · ' + person.username : '' }}</p> }
  `,
  host: { class: 'block' },
})
export class PersonPickerComponent {
  private readonly members = inject(MembersService);
  readonly inputId = input.required<string>();
  readonly telegramId = model<number | null>(null);
  readonly typed = signal<string | null>(null);
  readonly people = signal<Member[]>([]);
  readonly chosen = signal<Member | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  text(): string {
    return this.typed() ?? String(this.telegramId() ?? '');
  }

  type(text: string) {
    this.typed.set(text);
    this.chosen.set(null);
    this.people.set([]);
    clearTimeout(this.timer);
    const search = text.trim().replace(/^@/, '');
    this.telegramId.set(/^\d{1,15}$/.test(search) && Number(search) > 0 ? Number(search) : null);
    if (search.length < 2 || this.telegramId()) return;
    this.timer = setTimeout(async () => {
      const result = await request(this.members.membersGet(search, undefined, undefined, undefined, 1, 6));
      if (this.typed() === text) this.people.set((result?.data ?? []).filter((person) => person.telegramId));
    }, 300);
  }

  choose(person: Member) {
    this.typed.set(person.name);
    this.chosen.set(person);
    this.people.set([]);
    this.telegramId.set(person.telegramId ?? null);
  }
}
