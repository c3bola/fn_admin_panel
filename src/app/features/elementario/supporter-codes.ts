import { Component, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucidePlus as Plus } from '@lucide/angular';
import { ContentsService, GroupsService, GroupSummary, SupporterCode, SupporterCodeInput, SupporterPlacement, SupporterPlacementKey } from '../../core/api/generated';
import { ImageInputComponent } from '../../shared/ui/image-input';
import { ModalComponent } from '../../shared/ui/modal';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';
import { SupporterBotsComponent } from './supporter-bots';
import { codesOf, isRuleComplete, SupporterRuleComponent } from './supporter-rule';

const PLACEMENTS: { id: SupporterPlacementKey; label: string; hint: string }[] = [
  { id: 'supporters', label: 'Página Apoiadores', hint: 'No Elementário e no FortCards, no agradecimento a quem usa os códigos.' },
  { id: 'footer', label: 'Rodapé dos sites', hint: 'Em todas as páginas do Elementário e do FortCards.' },
  { id: 'combos', label: 'Página Combos', hint: 'No topo da lista de combos.' },
  { id: 'card', label: 'Imagens dos bots', hint: 'Nas artes do Fabric com a camada do código, quando a camada segue esta regra. Códigos restritos a grupos só aparecem neles.' },
  { id: 'games', label: 'Jogos', hint: 'No rodapé dos menus e na tela Apoiar de cada jogo. O personagem, a fala e a troca de cada código ficam em Jogos > Apoiadores.' },
];
/** Códigos de apoiador da comunidade e onde cada um aparece. */
@Component({
  selector: 'app-supporter-codes',
  host: { class: 'block space-y-4' },
  imports: [FormsModule, LucideDynamicIcon, AssetUrlPipe, ImageInputComponent, ModalComponent, ToggleComponent, SupporterBotsComponent, SupporterRuleComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Códigos de apoiador da comunidade. A lista de membros do Clubinho na página Apoiadores é montada sozinha, pelas assinaturas ativas.</p>
      <button type="button" class="btn-primary shrink-0" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo código</button></div>
    <section class="space-y-3" aria-labelledby="sc-where">
      <div><h2 id="sc-where" class="text-sm font-bold text-gray-200">Onde aparecem</h2>
        <p class="text-xs text-gray-500">Cada lugar escolhe quais códigos mostrar. Desativar um código o tira de todos os lugares e bots.</p></div>
      <div class="grid md:grid-cols-2 gap-4">
        @for (rule of rules(); track rule.placement) {
          <div class="panel p-4 space-y-3">
            <div><p class="font-bold text-sm">{{ placementLabel(rule.placement) }}</p><p class="text-xs text-gray-500">{{ placementHint(rule.placement) }}</p></div>
            <app-supporter-rule [label]="placementLabel(rule.placement) ?? ''" [codes]="codes() ?? []" [rule]="rule" [only]="rule.placement === 'games' ? gameModes : null" (changed)="patch(rule, $event)"></app-supporter-rule>
            <div class="flex items-center gap-3">
              <p class="flex-1 text-xs text-gray-400 truncate">{{ preview(rule) }}</p>
              <button type="button" class="btn-primary !py-1.5 text-xs" [disabled]="!dirty(rule) || !valid(rule) || savingRule() === rule.placement" (click)="saveRule(rule)">{{ savingRule() === rule.placement ? 'Salvando...' : 'Salvar' }}</button>
            </div>
          </div>
        } @empty { <p class="text-sm text-gray-500">Carregando...</p> }
      </div>
    </section>

    <app-supporter-bots class="pt-2" [codes]="codes() ?? []"></app-supporter-bots>

    <h2 class="text-sm font-bold text-gray-200 pt-2">Códigos</h2>
    <ul class="panel divide-y divide-gray-800/40">
      @for (item of codes(); track item.id) {
        <li><button type="button" class="w-full p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-colors" [class.opacity-50]="!item.isActive" (click)="open(item)">
          <span class="h-12 w-12 shrink-0 rounded-full bg-[#06040e] overflow-hidden">@if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" loading="lazy" class="h-full w-full object-cover"> }</span>
          <span class="flex-1 min-w-0"><span class="block font-bold truncate">{{ item.code }}</span><span class="block text-xs text-gray-500 truncate">{{ item.ownerName }}</span></span>
          <span class="flex flex-wrap justify-end gap-1.5">
            @for (placement of shownIn(item); track placement) { <span class="badge bg-purple-600/20 text-purple-300">{{ placementLabel(placement) }}@if (placement === 'card' && item.communityIds.length) { · {{ item.communityIds.length + (item.communityIds.length === 1 ? ' grupo' : ' grupos') }} }</span> }
            @if (item.isActive && !shownIn(item).length) { <span class="badge bg-amber-500/10 text-amber-400">Não aparece em lugar nenhum</span> }
            @if (!item.isActive) { <span class="badge bg-gray-700/40 text-gray-400">Desativado</span> }
          </span>
        </button></li>
      } @empty { <li class="p-8 text-center text-sm text-gray-500">{{ codes() ? 'Nenhum código cadastrado.' : 'Carregando...' }}</li> }
    </ul>

    @if (form(); as item) {
      <app-modal [heading]="item.id ? 'Editar código' : 'Novo código'" width="max-w-3xl" (closed)="selected.set(null)">
        <div class="grid md:grid-cols-[220px_1fr] gap-6">
          <div class="space-y-4">
            <div><span class="field-label">Foto</span><app-image-input height="h-40" [(url)]="item.imageUrl"></app-image-input></div>
            <div><label class="field-label" for="sc-order">Ordem</label><input id="sc-order" type="number" min="0" max="999" class="field" [(ngModel)]="item.sortOrder"><p class="mt-1 text-xs text-gray-500">Os menores aparecem primeiro.</p></div>
            <div class="flex items-center justify-between text-sm text-gray-300">Ativo <app-toggle label="Ativo" [checked]="item.isActive" (checkedChange)="item.isActive = $event"></app-toggle></div>
          </div>
          <div class="space-y-4">
            <div class="grid sm:grid-cols-2 gap-4">
              <div><label class="field-label" for="sc-code">Código</label><input id="sc-code" maxlength="40" class="field" [(ngModel)]="item.code"></div>
              <div><label class="field-label" for="sc-owner">De quem é</label><input id="sc-owner" maxlength="80" class="field" [(ngModel)]="item.ownerName"></div>
            </div>
            <div><label class="field-label" for="sc-text">Descrição</label><textarea id="sc-text" rows="2" maxlength="300" class="field resize-none" [(ngModel)]="item.description"></textarea></div>
            <div><label class="field-label" for="sc-link">Link (opcional)</label><input id="sc-link" type="url" maxlength="300" placeholder="https://" class="field" [(ngModel)]="item.linkUrl"></div>
            <fieldset><legend class="field-label">Nas imagens e mensagens dos bots</legend>
              <div class="space-y-2 rounded-xl border border-gray-800 p-3">
                <label class="flex items-center gap-2 text-sm text-gray-300"><input type="radio" name="sc-scope" class="accent-purple-500" [checked]="!item.communityIds.length && !choosing()" (change)="item.communityIds = []; choosing.set(false)"> Em todos os grupos, no privado e no site</label>
                <label class="flex items-center gap-2 text-sm text-gray-300"><input type="radio" name="sc-scope" class="accent-purple-500" [checked]="!!item.communityIds.length || choosing()" (change)="choosing.set(true)"> Só nos grupos escolhidos</label>
                @if (item.communityIds.length || choosing()) {
                  <div class="max-h-48 overflow-y-auto custom-scrollbar space-y-1.5 pl-6">@for (group of groups(); track group.id) {
                    <label class="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" class="accent-purple-500" [checked]="item.communityIds.includes(group.id)" (change)="toggleGroup(group.id)"> {{ group.name }}</label>
                  } @empty { <p class="text-xs text-gray-500">Nenhum grupo cadastrado.</p> }</div>
                  <p class="text-[11px] text-gray-500">Restrito a grupos, o código não aparece no privado nem nas imagens do site.</p>
                }
                <p class="text-[11px] text-gray-500">Onde o código aparece é escolhido em "Onde aparecem" e em "Mensagens dos bots".</p>
              </div>
            </fieldset>
          </div>
        </div>
        <div footer class="flex gap-2">@if (item.id) { <button type="button" class="btn-danger" (click)="remove(item)">Excluir</button> }<span class="flex-1"></span><button type="button" class="btn-ghost" (click)="selected.set(null)">Cancelar</button><button type="button" class="btn-primary" [disabled]="saving() || !item.code.trim() || !item.ownerName.trim()" (click)="save()">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
      </app-modal>
    }`,
})
export class SupporterCodesComponent {
  private readonly api = inject(ContentsService);
  readonly codes = signal<SupporterCode[] | null>(null);
  readonly selected = signal<SupporterCode | null>(null);
  readonly form = linkedSignal(() => { const item = this.selected(); return item && { ...item, communityIds: [...item.communityIds] }; });
  /** Regras como estão salvas e a cópia que está sendo editada em cada lugar. */
  private readonly savedRules = signal<SupporterPlacement[]>([]);
  readonly rules = linkedSignal(() => this.savedRules().map((rule) => ({ ...rule, codeIds: [...rule.codeIds] })));
  readonly savingRule = signal<SupporterPlacementKey | null>(null);
  readonly saving = signal(false);
  readonly groups = signal<GroupSummary[]>([]);
  readonly choosing = signal(false);
  readonly Plus = Plus;
  /** O fixo e a troca são escolhidos em cada jogo. */
  readonly gameModes: SupporterPlacement.ModeEnum[] = ['all', 'group'];

  constructor() {
    void this.load();
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
  }
  private async load() {
    const [codes, rules] = await Promise.all([request(this.api.listSupporterCodes()), request(this.api.listSupporterPlacements())]);
    this.codes.set(codes ?? []);
    this.savedRules.set(rules ?? []);
  }

  placementLabel(id: SupporterPlacementKey) { return PLACEMENTS.find((item) => item.id === id)?.label; }
  placementHint(id: SupporterPlacementKey) { return PLACEMENTS.find((item) => item.id === id)?.hint; }


  /** Lugares onde o código pode aparecer pelas regras salvas (num sorteio, é um dos candidatos). */
  shownIn(code: SupporterCode): SupporterPlacementKey[] {
    if (!code.isActive) return [];
    return this.savedRules().filter((rule) => codesOf(rule, [code]).length).map((rule) => rule.placement);
  }

  /** Resumo do que o lugar vai mostrar com a regra editada. */
  preview(rule: SupporterPlacement): string {
    const chosen = codesOf(rule, this.codes() ?? []).map(({ code }) => code);
    if (rule.mode === 'random') return `Sorteia um entre: ${chosen.join(', ') || 'nenhum ativo'}`;
    if (rule.mode === 'all') return chosen.length ? `Mostra: ${chosen.join(', ')}` : 'Nenhum código ativo.';
    if (!rule.codeIds.length) return rule.mode === 'fixed' ? 'Escolha o código.' : 'Marque os códigos do grupo.';
    return chosen.length ? `Mostra: ${chosen.join(', ')}` : 'Os códigos escolhidos estão desativados: nada aparece.';
  }

  patch(rule: SupporterPlacement, change: Partial<SupporterPlacement>) {
    this.rules.update((rules) => rules.map((item) => item.placement === rule.placement ? { ...item, ...change } : item));
  }

  dirty(rule: SupporterPlacement): boolean {
    const saved = this.savedRules().find((item) => item.placement === rule.placement);
    return !saved || saved.mode !== rule.mode || [...saved.codeIds].sort().join() !== [...rule.codeIds].sort().join();
  }

  readonly valid = isRuleComplete;

  async saveRule(rule: SupporterPlacement) {
    this.savingRule.set(rule.placement);
    const saved = await request(this.api.updateSupporterPlacement(rule.placement, { mode: rule.mode, codeIds: rule.codeIds }), `${this.placementLabel(rule.placement)}: regra salva.`);
    this.savingRule.set(null);
    if (saved) this.savedRules.update((rules) => rules.map((item) => item.placement === saved.placement ? saved : item));
  }

  open(item: SupporterCode) {
    this.choosing.set(false);
    this.selected.set(item);
  }

  create() {
    this.choosing.set(false);
    this.selected.set({ id: 0, code: '', ownerName: '', description: '', imageUrl: null, linkUrl: null, placements: [], sortOrder: this.codes()?.length ?? 0, isActive: true, communityIds: [] });
  }

  toggleGroup(id: string) {
    this.form.update((item) => item && { ...item, communityIds: item.communityIds.includes(id) ? item.communityIds.filter((value) => value !== id) : [...item.communityIds, id] });
  }

  async save() {
    // `placements` é a marcação antiga, que a API não usa mais: onde o código aparece vem das regras dos lugares.
    const { id, placements: _placements, ...item } = this.form()!;
    const input: SupporterCodeInput = { ...item, linkUrl: item.linkUrl?.trim() || null, sortOrder: item.sortOrder ?? 0 };
    this.saving.set(true);
    const result = await request(id ? this.api.updateSupporterCode(id, input) : this.api.createSupporterCode(input), 'Código salvo.');
    this.saving.set(false);
    if (result) this.reload();
  }

  async remove(item: SupporterCode) {
    if (!(await confirmAction(`Excluir o código ${item.code}?`, 'Ele sai de todos os lugares onde aparece. Imagens de combo já geradas não mudam.', 'Excluir'))) return;
    if (await request(this.api.deleteSupporterCode(item.id), 'Código excluído.') !== undefined) this.reload();
  }

  private reload() { this.selected.set(null); void this.load(); }
}
