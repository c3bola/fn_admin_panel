import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { LucideCopy as Copy, LucideDynamicIcon, LucidePlay as Play, LucidePlus as Plus, LucideTrash2 as Trash, LucideX as X } from '@lucide/angular';
import { environment } from '../../../environments/environment';
import { FortcardsEffect, FortcardsEffectDesign, FortcardsEffectInput, FortcardsEffects, FortcardsService } from '../../core/api/generated';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../shared/utils/feedback';
import { PackAnimationComponent } from './pack-animation';
import { DESIGNS, editable, ENTRANCES, GROUPS, MAX_COLORS, MAX_DESIGNS, newEffect, previewUrl, toggleDesign } from './effects';

/** Efeitos que o site do FortCards toca quando a pessoa recebe ou evolui um card. */
@Component({
  selector: 'app-fortcards-effects-page',
  imports: [FormsModule, LucideDynamicIcon, PackAnimationComponent, PageHeaderComponent, ToggleComponent],
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="FortCards" page="Efeitos"><button type="button" class="btn-primary" (click)="create()"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Novo efeito</button></app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">O que o site mostra quando alguém recebe um card ou evolui uma skin. Escolha um efeito para ver e editar e, mais abaixo, em que momento cada um toca. Quem prefere menos animações no site vê só o card.</p>

      @if (data(); as all) {
        <app-fortcards-pack-animation [effect]="newCardEffect()" />

        <div class="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
          <ul class="panel divide-y divide-gray-800/60 max-h-[760px] overflow-y-auto custom-scrollbar" aria-label="Efeitos">
            @for (effect of all.effects; track effect.id) {
              <li><button type="button" class="w-full text-left px-4 py-3 space-y-1.5 hover:bg-white/5 transition-colors" [class.bg-white/10]="effect.id === selectedId()" [attr.aria-pressed]="effect.id === selectedId()" (click)="select(effect)">
                <span class="flex items-center justify-between gap-2"><b class="text-sm text-gray-100 truncate">{{ effect.name }}</b>@if (!effect.isActive) { <span class="badge bg-gray-700/40 text-gray-400">Desligado</span> }</span>
                <span class="flex items-center gap-2 text-[11px] text-gray-500"><span class="flex">@for (color of effect.colors; track $index) { <i class="h-3 w-3 rounded-full -mr-1 border border-black/40" [style.background]="color"></i> }</span><span class="ml-1">{{ usesOf(effect.id) }}</span></span>
              </button></li>
            }
          </ul>

          @if (form(); as item) {
            <div class="grid xl:grid-cols-2 gap-6 items-start">
              <form class="panel p-5 space-y-5" (ngSubmit)="save()">
                <div class="flex items-center justify-between gap-3"><h2 class="panel-title">{{ selectedId() ? 'Editar efeito' : 'Novo efeito' }}</h2>
                  <span class="flex items-center gap-2 text-xs text-gray-400">{{ item.isActive ? 'Ligado' : 'Desligado' }} <app-toggle label="Efeito ligado" [checked]="item.isActive" (checkedChange)="change({ isActive: $event })" /></span></div>
                <div><label class="field-label" for="ef-name">Nome</label><input id="ef-name" name="name" class="field" maxlength="60" required [ngModel]="item.name" (ngModelChange)="change({ name: $event })"></div>
                <div><label class="field-label" for="ef-text">Descrição</label><input id="ef-text" name="description" class="field" maxlength="200" [ngModel]="item.description" (ngModelChange)="change({ description: $event })"></div>
                <fieldset><legend class="field-label">Desenhos (até {{ maxDesigns }}, somados)</legend>
                  <div class="flex flex-wrap gap-2">@for (design of designs; track design.code) {
                    <button type="button" class="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-40" [class]="item.designs.includes(design.code) ? 'border-purple-500 bg-purple-500/20 text-white' : 'border-gray-700 text-gray-400 hover:text-white'"
                      [attr.aria-pressed]="item.designs.includes(design.code)" [disabled]="!item.designs.includes(design.code) && item.designs.length >= maxDesigns" (click)="toggle(design.code)">{{ design.label }}</button> }</div></fieldset>
                <fieldset><legend class="field-label">Cores</legend>
                  <div class="flex flex-wrap items-center gap-2">@for (color of item.colors; track $index) {
                    <span class="flex items-center rounded-lg border border-gray-700 overflow-hidden"><input type="color" class="h-9 w-11 bg-transparent cursor-pointer" [attr.aria-label]="'Cor ' + ($index + 1)" [value]="color" (change)="setColor($index, $any($event.target).value)">
                      @if (item.colors.length > 1) { <button type="button" class="px-1.5 text-gray-500 hover:text-white" [attr.aria-label]="'Tirar a cor ' + ($index + 1)" (click)="removeColor($index)"><svg [lucideIcon]="X" class="h-3.5 w-3.5"></svg></button> }</span> }
                    @if (item.colors.length < maxColors) { <button type="button" class="btn-ghost" (click)="change({ colors: [...item.colors, '#ffffff'] })"><svg [lucideIcon]="Plus" class="h-4 w-4"></svg> Cor</button> }</div></fieldset>
                <div class="grid sm:grid-cols-2 gap-4">
                  <div><label class="field-label" for="ef-power">Intensidade: {{ item.intensity }}%</label><input id="ef-power" name="intensity" type="range" min="10" max="100" step="5" class="w-full accent-purple-500" [ngModel]="item.intensity" (ngModelChange)="change({ intensity: +$event })"></div>
                  <div><label class="field-label" for="ef-time">Duração: {{ seconds(item.durationMs) }} s</label><input id="ef-time" name="duration" type="range" min="1000" max="10000" step="200" class="w-full accent-purple-500" [ngModel]="item.durationMs" (ngModelChange)="change({ durationMs: +$event })"></div>
                  <div class="sm:col-span-2"><label class="field-label" for="ef-suspense">Suspense: {{ item.suspenseMs ? seconds(item.suspenseMs) + ' s' : 'sem' }}</label><input id="ef-suspense" name="suspense" type="range" min="0" max="6000" step="200" class="w-full accent-purple-500" [ngModel]="item.suspenseMs ?? 0" (ngModelChange)="change({ suspenseMs: +$event })">
                    <p class="text-[11px] text-gray-500 mt-1">O card chega virado, treme e junta energia nas cores do efeito, e só então se mostra. Um toque o vira antes.</p></div>
                  <div><label class="field-label" for="ef-entrance">Como o card aparece</label><select id="ef-entrance" name="entrance" class="field" [ngModel]="item.entrance" (ngModelChange)="change({ entrance: $event })">@for (entrance of entrances; track entrance.code) { <option [value]="entrance.code">{{ entrance.label }}</option> }</select></div>
                  <div class="flex flex-col justify-center gap-2 text-sm text-gray-300">
                    <label class="flex items-center gap-2"><input type="checkbox" name="shake" class="accent-purple-500" [ngModel]="item.hasShake" (ngModelChange)="change({ hasShake: $event })"> Tremer</label>
                    <label class="flex items-center gap-2"><input type="checkbox" name="flash" class="accent-purple-500" [ngModel]="item.hasFlash" (ngModelChange)="change({ hasFlash: $event })"> Clarão</label></div>
                </div>
                <div class="flex flex-wrap justify-end gap-2">
                  @if (selected(); as effect) {
                    @if (!effect.isBuiltin) { <button type="button" class="btn-ghost mr-auto" (click)="remove(effect)"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg> Excluir</button> }
                    <button type="button" class="btn-ghost" (click)="copy()"><svg [lucideIcon]="Copy" class="h-4 w-4"></svg> Copiar</button> }
                  <button type="submit" class="btn-primary" [disabled]="saving() || !isEffectChanged() || !item.name.trim() || !item.designs.length">{{ saving() ? 'Salvando...' : 'Salvar' }}</button></div>
              </form>
              <div class="panel overflow-hidden">
                <div class="flex items-center justify-between px-5 py-3"><h2 class="panel-title">Prévia no site</h2><button type="button" class="btn-ghost" (click)="play()"><svg [lucideIcon]="Play" class="h-4 w-4"></svg> Tocar de novo</button></div>
                <iframe [src]="frame()" title="Prévia do efeito no site" class="block w-full h-[560px] border-0 bg-[#0f1313]"></iframe>
              </div>
            </div>
          }
        </div>

        <section class="panel p-5 space-y-5"><div><h2 class="panel-title">Quando cada efeito toca</h2><p class="text-xs text-gray-500 mt-1">A mudança vale na hora. Um efeito desligado é ignorado, e o momento usa a regra mais geral.</p></div>
          @for (group of groups(); track group.code) {
            <div><h3 class="text-xs font-bold text-gray-300 mb-3">{{ group.label }}</h3>
              <div class="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">@for (moment of group.moments; track moment.code) {
                <div><label class="field-label" [for]="'mo-' + moment.code">{{ moment.label }}</label>
                  <select [id]="'mo-' + moment.code" class="field" [ngModel]="moment.effectId" (ngModelChange)="setRule(moment.code, $event)"><option [ngValue]="null">Sem efeito próprio</option>@for (effect of all.effects; track effect.id) { <option [ngValue]="effect.id">{{ effect.name }}{{ effect.isActive ? '' : ' (desligado)' }}</option> }</select>
                  <p class="text-[11px] text-gray-500 mt-1">{{ moment.hint }}</p></div> }</div></div>
          }
        </section>
      } @else { <p class="p-8 text-center text-sm text-gray-500">Carregando...</p> }
    </div>`,
})
export class EffectsPageComponent {
  private readonly api = inject(FortcardsService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly data = signal<FortcardsEffects | null>(null);
  readonly selectedId = signal<number | null>(null);
  readonly form = signal<FortcardsEffectInput | null>(null);
  /** Como o formulário estava ao abrir ou salvar. */
  private readonly saved = signal('');
  readonly saving = signal(false);
  private readonly run = signal(0);
  readonly selected = computed(() => this.data()?.effects.find((effect) => effect.id === this.selectedId()));
  private readonly packs = viewChild(PackAnimationComponent);
  /** O efeito que toca num card novo. */
  readonly newCardEffect = computed(() => { const all = this.data(); const rule = all?.moments.find((moment) => moment.code === 'new'); return all?.effects.find((effect) => effect.id === rule?.effectId && effect.isActive); });
  readonly groups = computed(() => GROUPS.map((group) => ({ ...group, moments: (this.data()?.moments ?? []).filter((moment) => moment.group === group.code) })));
  /** O que a prévia toca: só o desenho, para o nome não a reiniciar a cada letra. */
  private readonly preview = computed(() => previewUrl(environment.fortcardsUrl, this.form() ?? newEffect(), this.run()));
  readonly frame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(this.preview()));

  readonly designs = DESIGNS;
  readonly entrances = ENTRANCES;
  readonly maxDesigns = MAX_DESIGNS;
  readonly maxColors = MAX_COLORS;
  readonly Copy = Copy;
  readonly Play = Play;
  readonly Plus = Plus;
  readonly Trash = Trash;
  readonly X = X;

  constructor() {
    void request(this.api.listFortcardsEffects()).then((data) => {
      if (!data) return;
      this.data.set(data);
      if (data.effects[0]) this.open(data.effects[0]);
    });
  }

  /** Sem devolver `false`: o Angular entenderia como um pedido para segurar a página, mesmo sem mudanças. */
  warnUnsaved(event: Event): void { if (this.hasUnsavedChanges()) event.preventDefault(); }
  /** Para sair da página, contam o efeito e o pacotinho; para trocar de efeito, só o efeito. */
  hasUnsavedChanges(): boolean { return this.isEffectChanged() || Boolean(this.packs()?.hasUnsavedChanges()); }
  isEffectChanged(): boolean { return this.form() !== null && JSON.stringify(this.form()) !== this.saved(); }
  seconds(ms: number): string { return (ms / 1000).toLocaleString('pt-BR'); }

  usesOf(id: number): string {
    const uses = (this.data()?.moments ?? []).filter((moment) => moment.effectId === id).map((moment) => moment.label);
    return uses.length > 2 ? `${uses[0]} e mais ${uses.length - 1}` : uses.join(', ') || 'Sem uso';
  }

  change(changes: Partial<FortcardsEffectInput>) { this.form.update((form) => form && { ...form, ...changes }); }
  toggle(code: FortcardsEffectDesign) { this.change({ designs: toggleDesign(this.form()!.designs, code) }); }
  setColor(index: number, color: string) { this.change({ colors: this.form()!.colors.map((item, at) => at === index ? color : item) }); }
  removeColor(index: number) { this.change({ colors: this.form()!.colors.filter((_, at) => at !== index) }); }
  play() { this.run.update((run) => run + 1); }

  private open(effect: FortcardsEffect) {
    this.selectedId.set(effect.id);
    this.form.set(editable(effect));
    this.saved.set(JSON.stringify(this.form()));
    this.play();
  }

  private async leave(): Promise<boolean> {
    return !this.isEffectChanged() || confirmAction('Descartar as mudanças?', 'O que você mudou neste efeito ainda não foi salvo.', 'Descartar');
  }

  async select(effect: FortcardsEffect) {
    if (effect.id === this.selectedId()) return this.play();
    if (await this.leave()) this.open(effect);
  }

  async create() {
    if (!await this.leave()) return;
    this.selectedId.set(null);
    this.form.set(newEffect());
    this.saved.set('');
    this.play();
  }

  async copy() {
    const form = this.form()!;
    if (!await this.leave()) return;
    this.selectedId.set(null);
    this.form.set({ ...form, name: `${form.name} (cópia)`.slice(0, 60) });
    this.saved.set('');
  }

  async save() {
    const form = this.form();
    if (!form || this.saving()) return;
    const id = this.selectedId();
    this.saving.set(true);
    const effect = await request(id === null ? this.api.createFortcardsEffect(form) : this.api.updateFortcardsEffect(id, form), 'Efeito salvo.');
    this.saving.set(false);
    if (!effect) return;
    this.data.update((data) => data && { ...data, effects: id === null ? [...data.effects, effect] : data.effects.map((item) => item.id === id ? effect : item) });
    this.open(effect);
  }

  async remove(effect: FortcardsEffect) {
    const used = (this.data()?.moments ?? []).some((moment) => moment.effectId === effect.id);
    if (used) return toast('warning', 'Escolha antes outro efeito para os momentos em que este toca.');
    if (!await confirmAction('Excluir o efeito?', `“${effect.name}” sai da lista e não pode ser recuperado.`, 'Excluir')) return;
    if (await request(this.api.deleteFortcardsEffect(effect.id), 'Efeito excluído.') === undefined) return;
    this.data.update((data) => data && { ...data, effects: data.effects.filter((item) => item.id !== effect.id) });
    const [first] = this.data()!.effects;
    if (first) this.open(first);
  }

  async setRule(moment: string, effectId: number | null) {
    const data = await request(this.api.setFortcardsEffectRules({ rules: [{ moment, effectId }] }), 'Efeito do momento trocado.');
    // Recusado, a lista volta ao que está gravado.
    this.data.update((current) => data ?? (current && { ...current, moments: current.moments.map((item) => ({ ...item })) }));
  }
}
