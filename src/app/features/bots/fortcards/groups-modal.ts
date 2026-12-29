import { DecimalPipe } from '@angular/common';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FortcardsGroup, FortcardsGroupKind, FortcardsService } from '../../../core/api/generated';
import { ModalComponent } from '../../../shared/ui/modal';
import { confirmAction, confirmTwice, request, toast } from '../../../shared/utils/feedback';
import { changedCards, PeriodOption, periodOptions } from './labels';

interface GroupForm { id: number | null; name: string; kind: FortcardsGroupKind }
const EMPTY: GroupForm = { id: null, name: '', kind: 'custom' };

/** Capítulos, temporadas, eventos e grupos de cards: criar, renomear, excluir e liberar ou recolher um grupo inteiro. */
@Component({
  selector: 'app-fortcards-groups',
  imports: [DecimalPipe, FormsModule, ModalComponent],
  template: `
    <app-modal heading="Eventos e grupos" subtitle="Capítulos, temporadas, eventos e grupos próprios, para filtrar e para liberar ou recolher de uma vez." width="max-w-3xl" (closed)="closed.emit()">
      @if (only(); as period) {
        <section class="panel p-5 mb-5 space-y-4" aria-label="Deixar só este">
          <h3 class="font-bold">Deixar só {{ name(period) }} disponível?</h3>
          <ul class="list-disc pl-5 space-y-1 text-sm text-gray-300">
            <li>Os cards de todos os outros capítulos e temporadas saem dos pacotinhos, da loja e do catálogo do site. Quem já tem continua com eles.</li>
            <li>Os que estavam fora dos pacotinhos e são daqui voltam a sair. Os pendentes continuam pendentes.</li>
            <li>As skins novas do jogo passam a chegar como pendentes. Isso muda em Ajustes.</li>
            <li>Os agendamentos já criados continuam valendo.</li>
          </ul>
          <label class="flex items-start gap-3 text-sm cursor-pointer"><input type="checkbox" class="accent-purple-500 mt-1" [checked]="keepCrew()" (change)="keepCrew.set(!keepCrew())">
            <span>Manter as skins do Clube do Fortnite<span class="block text-[11px] text-gray-500">O Clube começou no Capítulo 2. Sem elas, quem assina o Clubinho não recebe a skin mensal do /clube.</span></span></label>
          <div class="flex justify-end gap-2"><button type="button" class="btn-ghost" (click)="only.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="busy()" (click)="keepOnly(period)">{{ busy() ? 'Mudando...' : 'Deixar só este' }}</button></div>
        </section>
      }
      <h3 class="field-label">Capítulos e temporadas</h3>
      <p class="text-[11px] text-gray-500 mb-2">Vêm do catálogo do jogo e se completam sozinhos. Abra um capítulo para ver as temporadas.</p>
      <div class="panel divide-y divide-gray-800/60 mb-5">
        @for (chapter of periods(); track chapter.label) {
          <details>
            <summary class="p-3 cursor-pointer"><b class="text-sm">{{ chapter.label }}</b><span class="ml-2 text-[11px] text-gray-500">{{ chapter.options[0].available | number: '1.0-0' : 'pt-BR' }} de {{ chapter.options[0].cards | number: '1.0-0' : 'pt-BR' }} disponíveis</span></summary>
            <ul class="divide-y divide-gray-800/60 border-t border-gray-800/60">
              @for (period of chapter.options; track period.value) {
                <li class="p-3 pl-6 flex flex-wrap items-center gap-2">
                  <span class="flex-1 min-w-40"><span class="block font-bold text-sm">{{ period.label }}</span>
                    <span class="block text-[11px] text-gray-500">{{ period.available | number: '1.0-0' : 'pt-BR' }} de {{ period.cards | number: '1.0-0' : 'pt-BR' }} disponíveis{{ period.pending ? ' · ' + period.pending + (period.pending === 1 ? ' pendente' : ' pendentes') : '' }}</span></span>
                  <button type="button" class="btn-ghost" (click)="viewPeriod.emit(period.value)">Ver cards</button>
                  <button type="button" class="btn-ghost" [disabled]="busy() || period.available + period.pending >= period.cards" (click)="setPeriodStatus(period, true)">Liberar</button>
                  <button type="button" class="btn-ghost" [disabled]="busy() || !period.available" (click)="setPeriodStatus(period, false)">Recolher</button>
                  @if (period.chapter) { <button type="button" class="btn-ghost" [disabled]="busy()" (click)="ask(period)">Deixar só este</button> }
                </li>
              }
            </ul>
          </details>
        } @empty { <p class="p-4 text-center text-sm text-gray-500">Nenhum ainda.</p> }
      </div>
      <form class="flex flex-wrap items-end gap-3 mb-5" (submit)="$event.preventDefault(); save()">
        <div class="flex-1 min-w-48"><label class="field-label" for="fc-g-name">{{ form().id ? 'Editar grupo' : 'Novo grupo' }}</label><input id="fc-g-name" name="name" maxlength="60" class="field" placeholder="Ex.: Volta às aulas" [ngModel]="form().name" (ngModelChange)="patch({ name: $event })"></div>
        <div><label class="field-label" for="fc-g-kind">Tipo</label><select id="fc-g-kind" name="kind" class="field" [ngModel]="form().kind" (ngModelChange)="patch({ kind: $event })"><option value="custom">Grupo do painel</option><option value="event">Evento</option></select></div>
        @if (form().id) { <button type="button" class="btn-ghost" (click)="form.set(empty)">Cancelar</button> }
        <button type="submit" class="btn-primary" [disabled]="busy() || !form().name.trim()">{{ form().id ? 'Salvar' : 'Criar' }}</button>
      </form>
      <p class="text-[11px] text-gray-500 mb-4">Eventos aparecem também no filtro do site; grupos do painel, só aqui. Para pôr cards em um grupo, selecione os cards na lista e escolha “Pôr em um grupo”.</p>
      @for (section of sections(); track section.label) {
        <h4 class="field-label mt-4">{{ section.label }}</h4>
        <ul class="panel divide-y divide-gray-800/40">
          @for (group of section.groups; track group.id) {
            <li class="p-3 flex flex-wrap items-center gap-2">
              <span class="flex-1 min-w-40"><span class="block font-bold text-sm">{{ group.name }}</span>
                <span class="block text-[11px] text-gray-500">{{ group.availableCards | number: '1.0-0' : 'pt-BR' }} de {{ group.cards | number: '1.0-0' : 'pt-BR' }} disponíveis{{ group.isAutomatic ? ' · classificado sozinho' : '' }}</span></span>
              <button type="button" class="btn-ghost" (click)="view.emit(group.id)">Ver cards</button>
              <button type="button" class="btn-ghost" [disabled]="busy() || group.availableCards === group.cards" (click)="setStatus(group, true)">Liberar</button>
              <button type="button" class="btn-ghost" [disabled]="busy() || !group.availableCards" (click)="setStatus(group, false)">Recolher</button>
              <button type="button" class="btn-ghost" [attr.aria-label]="'Editar ' + group.name" (click)="form.set({ id: group.id, name: group.name, kind: group.kind })">Editar</button>
              <button type="button" class="btn-danger" [disabled]="busy()" [attr.aria-label]="'Excluir ' + group.name" (click)="remove(group)">Excluir</button>
            </li>
          } @empty { <li class="p-4 text-center text-sm text-gray-500">Nenhum ainda.</li> }
        </ul>
      }
    </app-modal>`,
})
export class FortcardsGroupsComponent {
  private readonly api = inject(FortcardsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  readonly groups = input.required<FortcardsGroup[]>();
  readonly periods = input.required<ReturnType<typeof periodOptions>>();
  readonly closed = output<void>();
  readonly changed = output<void>();
  readonly view = output<number>();
  readonly viewPeriod = output<string>();
  readonly empty = EMPTY;
  readonly form = signal<GroupForm>(EMPTY);
  readonly busy = signal(false);
  /** Capítulo ou temporada que vai ficar sozinho, à espera da confirmação. */
  readonly only = signal<PeriodOption | null>(null);
  readonly keepCrew = signal(false);
  readonly sections = computed(() => [
    { label: 'Eventos', groups: this.groups().filter((group) => group.kind === 'event') },
    { label: 'Grupos do painel', groups: this.groups().filter((group) => group.kind === 'custom') },
  ]);

  patch(change: Partial<GroupForm>) { this.form.update((form) => ({ ...form, ...change })); }

  async save() {
    const { id, name, kind } = this.form();
    if (!name.trim() || this.busy()) return;
    const input = { name: name.trim(), kind };
    if (await this.run(id ? this.api.updateFortcardsGroup(id, input) : this.api.createFortcardsGroup(input), 'Grupo salvo.')) this.form.set(EMPTY);
  }

  async setStatus(group: FortcardsGroup, isAvailable: boolean) {
    const text = isAvailable
      ? `Todos os cards do grupo passam a sair nos pacotinhos, inclusive os pendentes.`
      : `Nenhum card do grupo sai mais nos pacotinhos. Quem já tem continua com eles.`;
    const count = isAvailable ? group.cards - group.availableCards : group.availableCards;
    if (!(await confirmTwice(`${isAvailable ? 'Liberar' : 'Recolher'} os cards de ${group.name}?`, text, count, isAvailable ? 'Liberar' : 'Recolher'))) return;
    const result = await this.run(this.api.setFortcardsCardStatus({ filter: { groupId: group.id }, status: isAvailable ? 'available' : 'hidden' }));
    if (result) toast('success', changedCards(result.updated));
  }

  name(period: PeriodOption) { return period.chapter && !period.season ? `o Capítulo ${period.chapter}` : period.label; }

  /** Os pendentes ficam de fora: entre eles há personagens sem lançamento e nomes provisórios. */
  async setPeriodStatus(period: PeriodOption, isAvailable: boolean) {
    const text = isAvailable
      ? 'Os cards que estavam fora dos pacotinhos voltam a sair. Os pendentes continuam pendentes.'
      : 'Nenhum card daqui sai mais nos pacotinhos. Quem já tem continua com eles.';
    const count = isAvailable ? period.cards - period.available - period.pending : period.available;
    if (!(await confirmTwice(`${isAvailable ? 'Liberar' : 'Recolher'} ${period.label}?`, text, count, isAvailable ? 'Liberar' : 'Recolher'))) return;
    const filter = { chapter: period.chapter, ...(period.season ? { season: period.season } : {}), status: isAvailable ? 'hidden' as const : 'available' as const };
    const result = await this.run(this.api.setFortcardsCardStatus({ filter, status: isAvailable ? 'available' : 'hidden' }));
    if (result) toast('success', changedCards(result.updated));
  }

  ask(period: PeriodOption) {
    this.keepCrew.set(false);
    this.only.set(period);
    // A confirmação fica no alto da janela, longe de um capítulo do fim da lista.
    afterNextRender(() => this.host.nativeElement.querySelector('[aria-label="Deixar só este"]')?.scrollIntoView({ block: 'center' }), { injector: this.injector });
  }

  async keepOnly(period: PeriodOption) {
    const { chapter, season } = period;
    if (!(await confirmAction('Realmente tem certeza?', `Só os cards de ${period.label} ficam disponíveis. Todos os outros capítulos e temporadas saem dos pacotinhos.`, 'Deixar só este'))) return;
    const result = await this.run(this.api.setOnlyFortcardsCards({ chapter, ...(season ? { season } : {}), keepCrew: this.keepCrew() }));
    if (!result) return;
    this.only.set(null);
    toast('success', `Cards liberados: ${result.released.toLocaleString('pt-BR')}. Recolhidos: ${result.hidden.toLocaleString('pt-BR')}.`);
  }

  async remove(group: FortcardsGroup) {
    if (!(await confirmAction(`Excluir ${group.name}?`, 'Os cards continuam como estão; só deixam de estar reunidos.', 'Excluir'))) return;
    await this.run(this.api.deleteFortcardsGroup(group.id), 'Grupo excluído.');
    if (this.form().id === group.id) this.form.set(EMPTY);
  }

  private async run<T>(call: Parameters<typeof request<T>>[0], done?: string) {
    this.busy.set(true);
    const result = await request<T>(call, done);
    this.busy.set(false);
    if (result !== undefined) this.changed.emit();
    return result;
  }
}
