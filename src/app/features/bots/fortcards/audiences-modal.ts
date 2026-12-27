import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsAudience, FortcardsPerson, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { PersonPickerComponent } from '../../../shared/ui/person-picker';
import { confirmAction, promptText, request } from '../../../shared/utils/feedback';
import { AvatarPipe } from '../../../shared/utils/format';

/** Grupos de pessoas que podem receber cards: os calculados pelo sistema (todos, Clubinho e cada plano dele) e os montados aqui, pessoa por pessoa. */
@Component({
  selector: 'app-fortcards-audiences',
  imports: [AvatarPipe, DecimalPipe, FormsModule, ModalComponent, PersonPickerComponent],
  template: `
    <app-modal heading="Quem pode receber cada skin" subtitle="Grupos de jogadores e as skins disponíveis para cada um." width="max-w-3xl" (closed)="closed.emit()">
      <ul class="list-disc pl-5 mb-5 space-y-1 text-sm text-gray-300">
        <li>Sem nenhuma escolha vale a <b>regra automática</b>: as skins do Clube do Fortnite são só dos membros do Clubinho, e as outras são de todos.</li>
        <li>Para mudar, feche esta janela, filtre ou marque os cards na lista e use “Definir quem recebe”. Dentro de um card, dá para escolher mais de um grupo.</li>
        <li>Para liberar skins diferentes em cada plano do Clubinho, defina quem recebe como “Clubinho: plano ...”. Quem assina esse plano recebe essas e as que valem para o Clubinho inteiro.</li>
        <li>A regra vale para os pacotinhos, a loja e as trocas. Quem já tem um card continua com ele.</li>
      </ul>
      <ul class="panel divide-y divide-gray-800/60 mb-5">
        @for (item of audiences(); track item.id) {
          <li class="p-3">
            <div class="flex flex-wrap items-center gap-2">
              <span class="flex-1 min-w-40"><span class="block font-bold text-sm">{{ item.name }}</span>
                <span class="block text-[11px] text-gray-500">{{ item.cards | number: '1.0-0' : 'pt-BR' }} {{ item.cards === 1 ? 'card' : 'cards' }} · {{ kind(item) }}</span></span>
              <button type="button" class="btn-ghost" (click)="view.emit(item.id)">Ver cards</button>
              @if (!item.code) {
                <button type="button" class="btn-ghost" [attr.aria-expanded]="opened() === item.id" (click)="open(item)">Pessoas</button>
                <button type="button" class="btn-ghost" [disabled]="busy()" [attr.aria-label]="'Renomear ' + item.name" (click)="rename(item)">Renomear</button>
                <button type="button" class="btn-danger" [disabled]="busy()" [attr.aria-label]="'Excluir ' + item.name" (click)="remove(item)">Excluir</button>
              }
            </div>
            @if (opened() === item.id) {
              <div class="mt-3 space-y-3 border-t border-gray-800/60 pt-3">
                <div class="flex flex-wrap items-end gap-3">
                  <div class="flex-1 min-w-56"><label class="field-label" for="fc-a-person">Adicionar pessoa</label><app-person-picker inputId="fc-a-person"></app-person-picker></div>
                  <button type="button" class="btn-primary" [disabled]="busy() || !person()?.chosen()" (click)="add(item)">Adicionar</button>
                </div>
                <p class="text-[11px] text-gray-500">Digite o nome e escolha a pessoa na lista. Só aparece quem já usou algum bot ou entrou no site com o Telegram.</p>
                @if (members(); as people) {
                  <ul class="max-h-64 overflow-y-auto custom-scrollbar space-y-1">
                    @for (member of people; track member.id) {
                      <li class="flex items-center gap-3 p-2 rounded-lg bg-white/5 text-sm"><img [src]="member | avatar" alt="" class="h-7 w-7 rounded-full"><span class="flex-1 min-w-0 truncate">{{ member.name }} <span class="text-[11px] text-gray-500">{{ member.username ?? '' }}</span></span>
                        <button type="button" class="btn-ghost" [disabled]="busy()" [attr.aria-label]="'Tirar ' + member.name" (click)="set(item, member.id, false)">Tirar</button></li>
                    } @empty { <li class="text-sm text-gray-500">Ninguém neste grupo ainda.</li> }
                  </ul>
                } @else { <p class="text-sm text-gray-500">Carregando...</p> }
              </div>
            }
          </li>
        }
      </ul>
      <form class="flex flex-wrap items-end gap-3" (submit)="$event.preventDefault(); create()">
        <div class="flex-1 min-w-48"><label class="field-label" for="fc-a-name">Novo grupo de jogadores</label><input id="fc-a-name" name="name" maxlength="60" class="field" placeholder="Ex.: Campeões de setembro" [ngModel]="name()" (ngModelChange)="name.set($event)"></div>
        <button type="submit" class="btn-primary" [disabled]="busy() || !name().trim()">Criar</button>
      </form>
    </app-modal>`,
})
export class FortcardsAudiencesComponent {
  private readonly api = inject(FortcardsService);
  readonly person = viewChild(PersonPickerComponent);
  readonly audiences = input.required<FortcardsAudience[]>();
  readonly closed = output<void>();
  readonly changed = output<void>();
  readonly view = output<number>();
  readonly name = signal('');
  readonly busy = signal(false);
  readonly opened = signal<number | null>(null);
  private readonly loaded = signal<{ id: number; people: FortcardsPerson[] } | null>(null);
  readonly members = computed(() => this.loaded()?.id === this.opened() ? this.loaded()!.people : null);

  kind({ code, members }: FortcardsAudience): string {
    if (!code) return `${members} ${members === 1 ? 'pessoa' : 'pessoas'}`;
    return code === 'all' ? 'qualquer pessoa' : code === 'club' ? 'quem tem assinatura ativa' : 'quem assina este plano agora';
  }

  async create() {
    if (!this.name().trim() || this.busy()) return;
    const created = await this.run(this.api.createFortcardsAudience({ name: this.name().trim() }), 'Grupo criado. Adicione as pessoas.');
    if (!created) return;
    this.name.set('');
    this.loaded.set({ id: created.id, people: [] });
    this.opened.set(created.id);
  }

  async rename(item: FortcardsAudience) {
    const name = await promptText('Renomear grupo', { label: 'Nome', value: item.name, maxLength: 60, confirm: 'Salvar' });
    if (name) await this.run(this.api.updateFortcardsAudience(item.id, { name }), 'Grupo salvo.');
  }

  async remove(item: FortcardsAudience) {
    if (!(await confirmAction(`Excluir ${item.name}?`, 'Um grupo que ainda tem cards não pode ser excluído: escolha antes quem passa a recebê-los.', 'Excluir'))) return;
    await this.run(this.api.deleteFortcardsAudience(item.id), 'Grupo excluído.');
  }

  async open(item: FortcardsAudience) {
    if (this.opened() === item.id) return this.opened.set(null);
    this.opened.set(item.id);
    const people = await request(this.api.listFortcardsAudienceMembers(item.id));
    if (people && this.opened() === item.id) this.loaded.set({ id: item.id, people });
  }

  async add(item: FortcardsAudience) {
    const picker = this.person();
    const chosen = picker?.chosen();
    if (chosen && await this.set(item, chosen.id, true)) picker!.type('');
  }

  async set(item: FortcardsAudience, userId: string, isMember: boolean) {
    const people = await this.run(this.api.setFortcardsAudienceMember(item.id, { userId, isMember }));
    if (people && this.opened() === item.id) this.loaded.set({ id: item.id, people });
    return Boolean(people);
  }

  private async run<T>(call: Parameters<typeof request<T>>[0], done?: string) {
    this.busy.set(true);
    const result = await request<T>(call, done);
    this.busy.set(false);
    if (result !== undefined) this.changed.emit();
    return result;
  }
}
