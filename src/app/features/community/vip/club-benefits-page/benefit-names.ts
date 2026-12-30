import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClubBenefitText, VIPsService } from '../../../../core/api/generated';
import { request, toast } from '../../../../shared/utils/feedback';
import { ClubBenefitNames } from '../club-benefits';

const AMOUNT = '{{quantidade}}';
type Row = Pick<ClubBenefitText, 'id' | 'name' | 'singular' | 'icon'>;

/** Como cada benefício se chama para as pessoas. Vale nos dois sites, no bot e no painel, sem criar versão dos planos. */
@Component({
  selector: 'app-benefit-names',
  host: { class: 'block' },
  imports: [FormsModule],
  template: `
    <section class="panel p-5 space-y-4" aria-labelledby="bn-title">
      <div><h2 id="bn-title" class="panel-title">Nomes dos benefícios</h2>
        <p class="text-xs text-gray-500 mt-1 max-w-3xl">É o que as pessoas leem na página do Clubinho dos sites, no /meuplano, no /pix e na confirmação da assinatura. Vale na hora para todos os planos. O emoji só aparece no Telegram. Em branco, volta ao original.</p></div>
      @if (rows(); as rows) {
        <form class="space-y-3" (ngSubmit)="save()">
          @for (row of rows; track row.id; let index = $index) {
            <div class="grid grid-cols-[4rem_1fr] gap-3 items-start" [class.lg:grid-cols-[4rem_1fr_1fr]]="row.singular !== null">
              <input class="field text-center" maxlength="16" [name]="'icon-' + row.id" [attr.aria-label]="'Emoji de ' + original(row.id).name" [placeholder]="original(row.id).icon" [ngModel]="row.icon" (ngModelChange)="edit(index, { icon: $event })">
              <div><input class="field" maxlength="80" [name]="'name-' + row.id" [attr.aria-label]="original(row.id).name" [placeholder]="original(row.id).name" [ngModel]="row.name" (ngModelChange)="edit(index, { name: $event })">
                @if (isPanelOnly(row.id)) { <p class="text-[11px] text-gray-500 mt-1">Este nome só aparece no painel: as pessoas leem a frase com a quantidade, logo abaixo.</p> }
                @else if (row.name !== original(row.id).name) { <p class="text-[11px] text-gray-500 mt-1">Original: {{ original(row.id).name }}</p> }</div>
              @if (row.singular !== null) {
                <div class="col-start-2 lg:col-start-3"><input class="field" maxlength="80" [name]="'one-' + row.id" [attr.aria-label]="'Quando a quantidade é 1: ' + original(row.id).singular" [placeholder]="original(row.id).singular ?? ''" [ngModel]="row.singular" (ngModelChange)="edit(index, { singular: $event })"><p class="text-[11px] text-gray-500 mt-1">Quando a quantidade é 1.</p></div>
              }
            </div>
          }
          <p class="text-xs text-gray-500">{{ note }}</p>
          <div class="flex justify-end gap-2"><button type="button" class="btn-ghost" [disabled]="saving() || !isChanged()" (click)="discard()">Descartar</button><button type="submit" class="btn-primary" [disabled]="saving() || !isChanged()">{{ saving() ? 'Salvando...' : 'Salvar nomes' }}</button></div>
        </form>
      } @else { <p class="py-6 text-center text-sm text-gray-500">Carregando...</p> }
    </section>`,
})
export class BenefitNamesComponent {
  private readonly api = inject(VIPsService);
  private readonly names = inject(ClubBenefitNames);
  private readonly saved = computed<Row[] | null>(() => this.names.texts()?.map(({ id, name, singular, icon }) => ({ id, name, singular, icon })) ?? null);
  readonly rows = linkedSignal(() => this.saved());
  readonly saving = signal(false);
  readonly isChanged = computed(() => JSON.stringify(this.rows()) !== JSON.stringify(this.saved()));
  readonly note = `Nas frases com número, mantenha ${AMOUNT}: é onde entra a quantidade do plano. O prazo das divulgações (“a cada 30 dias”) é escrito sozinho.`;

  original(id: string) { return this.names.texts()!.find((item) => item.id === id)!.original; }
  /** O nome geral de um benefício que tem frases com quantidade. */
  isPanelOnly(id: string) { return Boolean(this.rows()?.some((row) => row.id.startsWith(`${id}.`))); }
  edit(index: number, changes: Partial<Row>) { this.rows.update((rows) => rows && rows.map((row, at) => at === index ? { ...row, ...changes } : row)); }
  discard() { this.rows.set(this.saved()); }

  async save() {
    const rows = this.rows();
    if (!rows || this.saving()) return;
    const wrong = rows.find((row) => row.singular !== null && [row.name, row.singular].some((text) => text.trim() && !text.includes(AMOUNT)));
    if (wrong) return toast('warning', `Em “${wrong.name}”, mantenha ${AMOUNT}.`);
    this.saving.set(true);
    const texts = await request(this.api.updateClubBenefits(rows), 'Nomes salvos. Os sites e o bot já usam os novos.');
    this.saving.set(false);
    if (texts) this.names.texts.set(texts);
  }
}
