import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucideCalendar as Calendar, LucideCopy as Copy, LucideCrown as Crown, LucideGift as Gift, LucideDynamicIcon, LucidePencil as Pencil, LucidePlus as Plus, LucideScale as Scale, LucideSearch as Search, LucideSend as Send, LucideTrophy as Trophy, LucideUsers as Users } from '@lucide/angular';
import { Giveaway, GiveawayChancePreviewRequest, GiveawayChances, GiveawaysService, GroupsService, GroupSummary } from '../../../../core/api/generated';
import { ImageInputComponent } from '../../../../shared/ui/image-input';
import { ModalComponent } from '../../../../shared/ui/modal';
import { PageHeaderComponent } from '../../../../shared/ui/page-header';
import { ToggleComponent } from '../../../../shared/ui/toggle';
import { confirmAction, promptText, request, toast } from '../../../../shared/utils/feedback';
import { AssetUrlPipe, AvatarPipe, parseMoney } from '../../../../shared/utils/format';
import { ChanceEditorComponent } from './chance-editor';
import { ChanceTableComponent } from './chance-table';
import { modeLabel, toLocalInput } from './chances';
import { RulesEditorComponent } from './rules-editor';

type Status = Giveaway['status'];
type Tab = Status | 'chances' | 'regulamento';
const EXTRA_TABS: Tab[] = ['chances', 'regulamento'];

/** Um sorteio novo nasce só para assinantes e com as chances do padrão. */
const emptyForm = () => ({
  groupId: '', title: '', date: '', type: 'Mensal', value: '', cost: '', description: '', winnersCount: 1, requiresSubscription: true, countsInHistory: true, imageUrl: null as string | null | undefined,
});
type Form = ReturnType<typeof emptyForm>;

@Component({
  selector: 'app-giveaways-page',
  imports: [ChanceEditorComponent, ChanceTableComponent, DatePipe, DecimalPipe, FormsModule, LucideDynamicIcon, AssetUrlPipe, AvatarPipe, ImageInputComponent, ModalComponent, PageHeaderComponent, RulesEditorComponent, ToggleComponent],
  templateUrl: './giveaways-page.html',
})
export class GiveawaysPageComponent {
  private readonly api = inject(GiveawaysService);
  private readonly route = inject(ActivatedRoute);
  readonly giveaways = signal<Giveaway[] | null>(null);
  readonly groups = signal<GroupSummary[]>([]);
  readonly tab = signal<Tab>(EXTRA_TABS.find((tab) => tab === this.route.snapshot.queryParamMap.get('aba')) ?? 'Ativo');
  private readonly rules = viewChild(RulesEditorComponent);
  readonly tabs: { status: Tab; label: string }[] = [{ status: 'Ativo', label: 'Abertos' }, { status: 'Finalizado', label: 'Finalizados' }, { status: 'Cancelado', label: 'Cancelados' }, { status: 'chances', label: 'Chances' }, { status: 'regulamento', label: 'Regulamento' }];
  readonly visible = computed(() => (this.giveaways() ?? []).filter((giveaway) => giveaway.status === this.tab()));

  readonly selectedId = signal<string | null>(null);
  readonly selected = computed(() => this.giveaways()?.find((giveaway) => giveaway.id === this.selectedId()) ?? null);
  readonly search = signal('');
  readonly participants = computed(() => {
    const text = this.search().trim().toLowerCase();
    return (this.selected()?.participants ?? []).filter((person) => `${person.name} ${person.username ?? ''}`.toLowerCase().includes(text));
  });

  /** O editor do regulamento fica montado depois de aberto. */
  readonly hasOpenedRules = signal(this.tab() === 'regulamento');

  /** As chances padrão: as salvas e as que estão sendo editadas na aba. */
  readonly saved = signal<GiveawayChances | null>(null);
  readonly defaults = signal<GiveawayChances | null>(null);
  readonly isChanged = computed(() => JSON.stringify(this.saved()) !== JSON.stringify(this.defaults()));
  readonly defaultRules = computed<GiveawayChancePreviewRequest>(() => ({ chances: this.defaults()!, requiresSubscription: true }));
  readonly openRules = computed<GiveawayChancePreviewRequest>(() => ({ chances: this.selected()!.chances!, giveawayId: this.selected()!.id }));

  readonly creating = signal(false);
  /** O sorteio que está sendo editado. Nulo ao criar ou duplicar. */
  readonly editing = signal<Giveaway | null>(null);
  readonly saving = signal(false);
  readonly form = signal<Form>(emptyForm());
  readonly formChances = signal<GiveawayChances | null>(null);
  readonly showChances = signal(false);
  readonly formRules = computed<GiveawayChancePreviewRequest>(() => {
    const { groupId, winnersCount, requiresSubscription } = this.form();
    return {
      chances: this.formChances()!, winnersCount: this.winners(winnersCount),
      requiresSubscription, ...(this.editing() ? { giveawayId: this.editing()!.id } : groupId ? { groupId } : {}),
    };
  });
  readonly modeLabel = modeLabel;

  readonly Plus = Plus;
  readonly Gift = Gift;
  readonly Calendar = Calendar;
  readonly Trophy = Trophy;
  readonly Users = Users;
  readonly Crown = Crown;
  readonly Search = Search;
  readonly Send = Send;
  readonly Copy = Copy;
  readonly Pencil = Pencil;
  readonly Scale = Scale;

  constructor() {
    void this.load();
    void request(this.api.giveawaysChancesGet()).then((chances) => chances && this.openDefaults(chances));
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
  }

  async load() {
    const giveaways = await request(this.api.giveawaysGet());
    if (giveaways) this.giveaways.set(giveaways);
  }

  private openDefaults(chances: GiveawayChances) {
    this.saved.set(chances);
    this.defaults.set(chances);
  }

  hasUnsavedChanges(): boolean {
    return this.isChanged() || Boolean(this.rules()?.hasUnsavedChanges());
  }

  async saveDefaults() {
    if (this.saving() || !this.isChanged()) return;
    this.saving.set(true);
    const chances = await request(this.api.giveawaysChancesPut(this.defaults()!), 'Chances padrão salvas.');
    this.saving.set(false);
    if (!chances) return;
    this.openDefaults(chances);
    await this.load();
  }

  openTab(tab: Tab) {
    this.tab.set(tab);
    if (tab === 'regulamento') this.hasOpenedRules.set(true);
  }

  patch(changes: Partial<Form>) {
    this.form.update((form) => ({ ...form, ...changes }));
  }

  private winners(value: unknown): number {
    return Math.max(1, Math.min(50, Math.round(Number(value) || 1)));
  }

  openForm() {
    this.show(emptyForm(), null, this.saved());
  }

  edit(giveaway: Giveaway) {
    this.show(this.formOf(giveaway), giveaway, giveaway.chances ?? this.saved());
  }

  /** Copia tudo menos a data, que é sempre outra. */
  duplicate(giveaway: Giveaway) {
    this.show({ ...this.formOf(giveaway), date: '' }, null, giveaway.chances ?? this.saved());
  }

  private formOf({ groupId, title, date, type, value, cost, description, winnersCount, requiresSubscription, countsInHistory, imageUrl }: Giveaway): Form {
    return {
      groupId, title, type, winnersCount, requiresSubscription, countsInHistory, imageUrl, date: toLocalInput(date), value: value ?? '', description: description ?? '', cost: cost ? cost.toFixed(2).replace('.', ',') : '',
    };
  }

  private show(form: Form, editing: Giveaway | null, chances: GiveawayChances | null) {
    this.selectedId.set(null);
    this.form.set(form);
    this.editing.set(editing);
    this.formChances.set(chances);
    this.showChances.set(false);
    this.creating.set(true);
  }

  open(giveaway: Giveaway) {
    this.search.set('');
    this.selectedId.set(giveaway.id);
  }

  async save() {
    const form = this.form();
    const editing = this.editing();
    const cost = form.cost.trim() ? parseMoney(form.cost) : 0;
    if (cost === null) return toast('warning', 'O custo informado não é um valor válido.');
    if (this.saving()) return;
    const common = {
      title: form.title.trim(), type: form.type, value: form.value.trim() || null, description: form.description.trim() || null, date: form.date ? new Date(form.date).toISOString() : null,
      winnersCount: this.winners(form.winnersCount), cost, countsInHistory: form.countsInHistory, requiresSubscription: form.requiresSubscription, ...(this.formChances() ? { chances: this.formChances()! } : {}),
    };
    this.saving.set(true);
    const saved = editing ? await request(this.api.giveawaysIdPatch(editing.id, common), 'Sorteio atualizado, também no grupo.')
      : await request(this.api.giveawaysPost({ ...common, groupId: form.groupId, imageUrl: form.imageUrl ?? null }), 'Sorteio publicado no grupo.');
    this.saving.set(false);
    if (!saved) return;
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
