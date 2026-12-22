import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideCalendar as Calendar, LucideCrown as Crown, LucideGift as Gift, LucideDynamicIcon, LucidePlus as Plus, LucideSearch as Search, LucideSend as Send, LucideTrophy as Trophy, LucideUsers as Users } from '@lucide/angular';
import { Giveaway, GiveawaysService, GroupsService, GroupSummary } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, promptText, request, toast } from '../../../../shared/utils/feedback';
import { AssetUrlPipe, AvatarPipe, parseMoney } from '../../../../shared/utils/format';

type Status = Giveaway['status'];

const emptyForm = () => ({
  groupId: '', title: '', date: '', type: 'Mensal', value: '', cost: '', description: '', winnersCount: 1, requiresSubscription: false, imageUrl: null as string | null | undefined,
});

@Component({
  selector: 'app-giveaways-list',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, AssetUrlPipe, AvatarPipe, ImageInputComponent, ModalComponent, PageHeaderComponent, ToggleComponent],
  templateUrl: './giveaways-list.html',
})
export class GiveawaysListComponent {
  private readonly api = inject(GiveawaysService);
  readonly giveaways = signal<Giveaway[] | null>(null);
  readonly groups = signal<GroupSummary[]>([]);
  readonly tab = signal<Status>('Ativo');
  readonly tabs: { status: Status; label: string }[] = [{ status: 'Ativo', label: 'Abertos' }, { status: 'Finalizado', label: 'Finalizados' }, { status: 'Cancelado', label: 'Cancelados' }];
  readonly visible = computed(() => (this.giveaways() ?? []).filter((giveaway) => giveaway.status === this.tab()));

  readonly selectedId = signal<string | null>(null);
  readonly selected = computed(() => this.giveaways()?.find((giveaway) => giveaway.id === this.selectedId()) ?? null);
  readonly search = signal('');
  readonly participants = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.selected()?.participants ?? []).filter((person) => `${person.name} ${person.username ?? ''}`.toLowerCase().includes(text));
  });

  readonly creating = signal(false);
  readonly saving = signal(false);
  form = emptyForm();

  readonly Plus = Plus;
  readonly Gift = Gift;
  readonly Calendar = Calendar;
  readonly Trophy = Trophy;
  readonly Users = Users;
  readonly Crown = Crown;
  readonly Search = Search;
  readonly Send = Send;

  constructor() {
    void this.load();
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
  }

  async load() {
    const giveaways = await request(this.api.giveawaysGet());
    if (giveaways) this.giveaways.set(giveaways);
  }

  openForm() {
    this.form = emptyForm();
    this.creating.set(true);
  }

  open(giveaway: Giveaway) {
    this.search.set('');
    this.selectedId.set(giveaway.id);
  }

  async create() {
    const cost = this.form.cost.trim() ? parseMoney(this.form.cost) : 0;
    if (cost === null) return toast('warning', 'O custo informado não é um valor válido.');
    this.saving.set(true);
    const created = await request(this.api.giveawaysPost({
      groupId: this.form.groupId, title: this.form.title.trim(), type: this.form.type, value: this.form.value.trim() || null, description: this.form.description.trim() || null,
      date: this.form.date ? new Date(this.form.date).toISOString() : null, winnersCount: this.form.winnersCount, cost,
      requiresSubscription: this.form.requiresSubscription, imageUrl: this.form.imageUrl ?? null,
    }), 'Sorteio publicado no grupo.');
    this.saving.set(false);
    if (!created) return;
    this.creating.set(false);
    this.tab.set('Ativo');
    await this.load();
  }

  async draw(giveaway: Giveaway) {
    if (this.saving()) return;
    const people = giveaway.winnersCount === 1 ? '1 ganhador' : `${giveaway.winnersCount} ganhadores`;
    if (!(await confirmAction('Sortear agora?', `O bot anuncia ${people} no grupo ${giveaway.groupName}. Não dá para desfazer.`, 'Sortear'))) return;
    this.saving.set(true);
    if (await request(this.api.giveawaysIdDrawPost(giveaway.id, {}), 'Sorteio realizado.')) this.tab.set('Finalizado');
    await this.load(); // Mesmo com erro: o sorteio pode ter sido apurado sem que o anúncio saísse.
    this.saving.set(false);
  }

  async cancel(giveaway: Giveaway) {
    if (this.saving()) return;
    if (!(await confirmAction('Cancelar sorteio?', `"${giveaway.title}" deixa de aceitar participantes.`, 'Cancelar sorteio'))) return;
    this.saving.set(true);
    const result = await request(this.api.giveawaysIdDelete(giveaway.id), 'Sorteio cancelado.');
    if (result !== undefined) {
      this.selectedId.set(null);
      await this.load();
    }
    this.saving.set(false);
  }

  async editCost(giveaway: Giveaway) {
    if (this.saving()) return;
    const text = await promptText('Custo do prêmio', { label: 'Valor pago pela comunidade, descontado da caixinha', value: giveaway.cost.toFixed(2).replace('.', ',') });
    if (text === null) return;
    const cost = parseMoney(text);
    if (cost === null) return toast('warning', 'Informe um valor válido.');
    this.saving.set(true);
    if (await request(this.api.giveawaysIdPatch(giveaway.id, { cost }), 'Custo salvo.')) await this.load();
    this.saving.set(false);
  }
}
