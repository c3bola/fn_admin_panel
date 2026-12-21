import { Component, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Plus } from 'lucide-angular';
import { ContentsService, GroupsService, GroupSummary, SupporterCode, SupporterCodeInput } from '../../core/api/generated';
import { ImageInputComponent } from '../../shared/ui/image-input';
import { ModalComponent } from '../../shared/ui/modal';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';

const PLACEMENTS: { id: SupporterCode.PlacementsEnum; label: string; hint: string }[] = [
  { id: 'supporters', label: 'Página Apoiadores', hint: 'No agradecimento a quem usa os códigos.' },
  { id: 'footer', label: 'Rodapé do site', hint: 'Em todas as páginas do Elementário.' },
  { id: 'combos', label: 'Página Combos', hint: 'No topo da lista de combos.' },
  { id: 'card', label: 'Imagens dos bots', hint: 'Escrito nas artes do Fabric que têm a camada do código. Na camada, o Fabric escolhe: o primeiro da ordem, um fixo, um sorteado ou todos.' },
];
const SITE = PLACEMENTS.filter((item) => item.id !== 'card');
const CARD = PLACEMENTS.find((item) => item.id === 'card')!;

/** Códigos de apoiador da comunidade e onde cada um aparece. */
@Component({
  selector: 'app-supporter-codes',
  host: { class: 'block space-y-4' },
  imports: [FormsModule, LucideAngularModule, AssetUrlPipe, ImageInputComponent, ModalComponent, ToggleComponent],
  template: `
    <div class="flex items-center justify-between gap-4"><p class="text-sm text-gray-500">Códigos de apoiador da comunidade. A lista de membros do Clubinho na página Apoiadores é montada sozinha, pelas assinaturas ativas.</p>
      <button type="button" class="btn-primary shrink-0" (click)="create()"><lucide-icon [img]="Plus" class="h-4 w-4"></lucide-icon> Novo código</button></div>
    <ul class="panel divide-y divide-gray-800/40">
      @for (item of codes(); track item.id) {
        <li><button type="button" class="w-full p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-colors" [class.opacity-50]="!item.isActive" (click)="open(item)">
          <span class="h-12 w-12 shrink-0 rounded-full bg-[#06040e] overflow-hidden">@if (item.imageUrl) { <img [src]="item.imageUrl | assetUrl" alt="" loading="lazy" class="h-full w-full object-cover"> }</span>
          <span class="flex-1 min-w-0"><span class="block font-bold truncate">{{ item.code }}</span><span class="block text-xs text-gray-500 truncate">{{ item.ownerName }}</span></span>
          <span class="flex flex-wrap justify-end gap-1.5">
            @for (placement of item.placements; track placement) { <span class="badge bg-purple-600/20 text-purple-300">{{ placementLabel(placement) }}@if (placement === 'card') { · {{ item.communityIds.length ? item.communityIds.length + (item.communityIds.length === 1 ? ' grupo' : ' grupos') : 'todos os grupos' }} }</span> }
            @if (!item.placements.length) { <span class="badge bg-amber-500/10 text-amber-400">Não aparece em lugar nenhum</span> }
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
            <fieldset><legend class="field-label">No Elementário</legend>
              <div class="space-y-2">@for (option of site; track option.id) {
                <label class="flex items-start gap-3 rounded-xl border border-gray-800 p-3 text-sm text-gray-300"><input type="checkbox" class="mt-0.5 accent-purple-500" [checked]="item.placements.includes(option.id)" (change)="togglePlacement(option.id)"><span>{{ option.label }}<span class="block text-xs text-gray-500">{{ option.hint }}</span></span></label>
              }</div>
            </fieldset>
            <fieldset><legend class="field-label">Nos bots</legend>
              <label class="flex items-start gap-3 rounded-xl border border-gray-800 p-3 text-sm text-gray-300"><input type="checkbox" class="mt-0.5 accent-purple-500" [checked]="item.placements.includes(card.id)" (change)="togglePlacement(card.id)"><span>{{ card.label }}<span class="block text-xs text-gray-500">{{ card.hint }}</span></span></label>
              @if (item.placements.includes(card.id)) {
                <div class="mt-3 space-y-2 rounded-xl border border-gray-800 p-3">
                  <label class="flex items-center gap-2 text-sm text-gray-300"><input type="radio" name="sc-scope" class="accent-purple-500" [checked]="!item.communityIds.length" (change)="item.communityIds = []"> Em todos os grupos, no privado e no site</label>
                  <label class="flex items-center gap-2 text-sm text-gray-300"><input type="radio" name="sc-scope" class="accent-purple-500" [checked]="!!item.communityIds.length || choosing()" (change)="choosing.set(true)"> Só nos grupos escolhidos</label>
                  @if (item.communityIds.length || choosing()) {
                    <div class="max-h-48 overflow-y-auto custom-scrollbar space-y-1.5 pl-6">@for (group of groups(); track group.id) {
                      <label class="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" class="accent-purple-500" [checked]="item.communityIds.includes(group.id)" (change)="toggleGroup(group.id)"> {{ group.name }}</label>
                    } @empty { <p class="text-xs text-gray-500">Nenhum grupo cadastrado.</p> }</div>
                    <p class="text-[11px] text-gray-500">Restrito a grupos, o código não aparece no privado nem nas imagens do site.</p>
                  }
                </div>
              }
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
  readonly form = linkedSignal(() => { const item = this.selected(); return item && { ...item, placements: [...item.placements], communityIds: [...item.communityIds] }; });
  readonly saving = signal(false);
  readonly site = SITE;
  readonly card = CARD;
  readonly groups = signal<GroupSummary[]>([]);
  readonly choosing = signal(false);
  readonly Plus = Plus;

  constructor() {
    void this.load();
    void request(inject(GroupsService).groupsGet()).then((groups) => this.groups.set((groups ?? []).filter((group) => group.type !== 'channel')));
  }
  private async load() { this.codes.set(await request(this.api.listSupporterCodes()) ?? []); }

  placementLabel(id: SupporterCode.PlacementsEnum) { return PLACEMENTS.find((item) => item.id === id)?.label; }

  open(item: SupporterCode) {
    this.choosing.set(false);
    this.selected.set(item);
  }

  create() {
    this.choosing.set(false);
    this.selected.set({ id: 0, code: '', ownerName: '', description: '', imageUrl: null, linkUrl: null, placements: ['supporters', 'footer', 'combos'], sortOrder: this.codes()?.length ?? 0, isActive: true, communityIds: [] });
  }

  toggleGroup(id: string) {
    this.form.update((item) => item && { ...item, communityIds: item.communityIds.includes(id) ? item.communityIds.filter((value) => value !== id) : [...item.communityIds, id] });
  }

  togglePlacement(id: SupporterCode.PlacementsEnum) {
    this.form.update((item) => item && { ...item, placements: item.placements.includes(id) ? item.placements.filter((value) => value !== id) : [...item.placements, id] });
  }

  async save() {
    const { id, ...item } = this.form()!;
    const input: SupporterCodeInput = { ...item, linkUrl: item.linkUrl?.trim() || null, sortOrder: item.sortOrder ?? 0 };
    this.saving.set(true);
    const result = await request(id ? this.api.updateSupporterCode(id, input) : this.api.createSupporterCode(input), 'Código salvo.');
    this.saving.set(false);
    if (result) this.reload();
  }

  async remove(item: SupporterCode) {
    if (!(await confirmAction(`Excluir o código ${item.code}?`, 'Ele deixa de aparecer no site. Imagens de combo já geradas não mudam.', 'Excluir'))) return;
    if (await request(this.api.deleteSupporterCode(item.id), 'Código excluído.') !== undefined) this.reload();
  }

  private reload() { this.selected.set(null); void this.load(); }
}
