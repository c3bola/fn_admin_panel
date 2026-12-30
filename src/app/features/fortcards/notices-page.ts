import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucideTrash2 } from '@lucide/angular';
import { FortcardsNotice, FortcardsNoticeInput, FortcardsNoticeKind, FortcardsNoticePage, FortcardsNoticeRule, FortcardsNoticeSettings, FortcardsService } from '../../core/api/generated';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { PersonPickerComponent } from '../../shared/ui/person-picker';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request } from '../../shared/utils/feedback';
import { EMPTY_NOTICE, NOTICE_KINDS, NOTICE_RULES, NOTICE_STATUS, noticeProblem } from './notices';

const PAGE_SIZE = 20;
const REFRESH_MS = 5000;

/** Central de notificações do FortCards: escrever, ligar os avisos automáticos e acompanhar o que saiu, no site e no bot. */
@Component({
  selector: 'app-fortcards-notices-page',
  imports: [DatePipe, FormsModule, LucideDynamicIcon, PageHeaderComponent, PersonPickerComponent, ToggleComponent],
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="FortCards" page="Notificações"></app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">No site, o aviso aparece no sino e em Conta &gt; Notificações. No bot, chega no privado de quem já abriu o FortCards e não desligou os avisos.</p>

      <div class="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
        <form class="panel p-5 space-y-4" (ngSubmit)="send()">
          <h2 class="panel-title">Nova notificação</h2>
          <div><label class="field-label" for="no-title">Título</label><input id="no-title" name="title" class="field" maxlength="100" [ngModel]="form().title" (ngModelChange)="change({ title: $event })"></div>
          <div><label class="field-label" for="no-body">Mensagem</label><textarea id="no-body" name="body" rows="4" class="field" maxlength="1000" [ngModel]="form().body" (ngModelChange)="change({ body: $event })"></textarea>
            <p class="text-[11px] text-gray-500 mt-1">{{ form().body.length }}/1000. Só texto: formatação não é aplicada.</p></div>
          <div class="grid sm:grid-cols-2 gap-4">
            <div><label class="field-label" for="no-link">Link do botão (opcional)</label><input id="no-link" name="link" class="field" maxlength="300" placeholder="/loja ou https://..." [ngModel]="form().link" (ngModelChange)="change({ link: $event })"></div>
            <div><label class="field-label" for="no-date">Enviar em (vazio = agora)</label><input id="no-date" name="sendAt" type="datetime-local" class="field" [ngModel]="form().sendAt" (ngModelChange)="change({ sendAt: $event })"></div>
            <div><label class="field-label" for="no-audience">Para quem</label><select id="no-audience" name="audience" class="field" [ngModel]="form().audience" (ngModelChange)="change({ audience: $event, userId: null })">
              <option value="all">Todos os jogadores</option><option value="club">Assinantes do Clubinho</option><option value="user">Uma pessoa</option></select></div>
            @if (form().audience === 'user') { <div><label class="field-label" for="no-person">Pessoa</label><app-person-picker inputId="no-person"></app-person-picker></div> }
          </div>
          <fieldset class="flex flex-wrap gap-x-8 gap-y-3"><legend class="field-label">Onde avisar</legend>
            <label class="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" class="accent-purple-500" [checked]="form().toSite" (change)="change({ toSite: !form().toSite })"> No site</label>
            <label class="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" class="accent-purple-500" [checked]="form().toBot" (change)="change({ toBot: !form().toBot })"> No bot, no privado</label></fieldset>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs text-gray-500" role="status">{{ hint() }}</p>
            <button type="submit" class="btn-primary" [disabled]="saving() || !!problem()">{{ saving() ? 'Enviando...' : form().sendAt ? 'Agendar' : 'Enviar agora' }}</button></div>
        </form>

        <section class="panel p-5 space-y-4"><h2 class="panel-title">Avisos automáticos</h2>
          @if (settings(); as current) {
            <ul class="divide-y divide-gray-800/60">@for (rule of current.rules; track rule.kind) {
              <li class="py-3 space-y-2"><b class="block text-sm">{{ rules[rule.kind].label }}</b><p class="text-[11px] text-gray-500">{{ rules[rule.kind].hint }}</p>
                <div class="flex gap-6 text-xs text-gray-400">
                  <span class="flex items-center gap-2"><app-toggle [checked]="rule.toSite" [disabled]="savingRules()" [label]="rules[rule.kind].label + ' no site'" (checkedChange)="saveRule(rule, { toSite: $event })"></app-toggle> Site</span>
                  <span class="flex items-center gap-2"><app-toggle [checked]="rule.toBot" [disabled]="savingRules()" [label]="rules[rule.kind].label + ' no bot'" (checkedChange)="saveRule(rule, { toBot: $event })"></app-toggle> Bot</span></div></li>
            }</ul>
          } @else { <p class="text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os avisos automáticos.' }}</p> }
        </section>
      </div>

      <section class="panel overflow-hidden"><div class="p-5 flex flex-wrap items-center justify-between gap-3"><h2 class="panel-title">Histórico</h2>
          <select class="field !w-auto" aria-label="Tipo de notificação" [ngModel]="kind()" (ngModelChange)="kind.set($event); load(1)"><option value="">Todas</option>@for (item of kinds; track item[0]) { <option [value]="item[0]">{{ item[1] }}</option> }</select></div>
        @if (list(); as page) {
          <ul class="divide-y divide-gray-800/40">@for (item of page.items; track item.id) {
            <li class="px-5 py-4 flex flex-wrap items-start gap-4">
              <div class="flex-1 min-w-56"><p class="flex flex-wrap items-center gap-2"><b class="text-sm">{{ item.title }}</b><span class="badge" [class]="status[item.status].style">{{ status[item.status].label }}</span></p>
                <p class="text-xs text-gray-400 mt-1 whitespace-pre-line break-words line-clamp-3">{{ item.body }}</p>
                <p class="text-[11px] text-gray-500 mt-1">{{ labels[item.kind] }} · {{ audienceOf(item) }} · <time [attr.datetime]="item.sendAt">{{ item.sendAt | date: 'dd/MM/yyyy HH:mm' }}</time>{{ item.author ? ' · por ' + item.author : '' }}{{ item.link ? ' · ' + item.link : '' }}</p></div>
              @if (item.status !== 'scheduled') { <dl class="text-xs text-gray-400 space-y-1 min-w-44">
                @if (item.toSite) { <div><dt class="inline">Site: </dt><dd class="inline text-gray-200">{{ item.read }} de {{ item.people }} {{ item.read === 1 ? 'leu' : 'leram' }}</dd></div> }
                @if (item.toBot) { <div><dt class="inline">Bot: </dt><dd class="inline text-gray-200">{{ item.botSent }} {{ item.botSent === 1 ? 'recebeu' : 'receberam' }}{{ item.botPending ? ', faltam ' + item.botPending : '' }}{{ item.botFailed ? ', ' + item.botFailed + ' sem entrega' : '' }}</dd></div> }</dl> }
              <button type="button" class="btn-danger" [attr.aria-label]="'Excluir: ' + item.title" (click)="remove(item)"><svg [lucideIcon]="Trash" class="h-4 w-4"></svg></button></li>
          } @empty { <li class="p-8 text-center text-sm text-gray-500">Nenhuma notificação por aqui.</li> }</ul>
          @if (pages() > 1) { <nav class="flex items-center justify-center gap-3 p-4 text-xs text-gray-400" aria-label="Páginas">
            <button type="button" class="btn-ghost" [disabled]="page$() <= 1" (click)="load(page$() - 1)">Anterior</button><span>Página {{ page$() }} de {{ pages() }}</span>
            <button type="button" class="btn-ghost" [disabled]="page$() >= pages()" (click)="load(page$() + 1)">Próxima</button></nav> }
        } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar o histórico.' }}</p> }
      </section>
    </div>`,
})
export class NoticesPageComponent {
  private readonly api = inject(FortcardsService);
  private readonly picker = viewChild(PersonPickerComponent);
  readonly form = signal<FortcardsNoticeInput>({ ...EMPTY_NOTICE });
  readonly settings = signal<FortcardsNoticeSettings | null>(null);
  readonly list = signal<FortcardsNoticePage | null>(null);
  readonly kind = signal<FortcardsNoticeKind | ''>('');
  readonly page$ = signal(1);
  readonly pages = computed(() => Math.max(1, Math.ceil((this.list()?.total ?? 0) / PAGE_SIZE)));
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly savingRules = signal(false);
  readonly rules = NOTICE_RULES;
  readonly labels = NOTICE_KINDS;
  readonly kinds = Object.entries(NOTICE_KINDS);
  readonly status = NOTICE_STATUS;
  readonly Trash = LucideTrash2;
  private readonly complete = computed<FortcardsNoticeInput>(() => ({ ...this.form(), userId: this.form().audience === 'user' ? this.picker()?.chosen()?.id ?? null : null }));
  readonly problem = computed(() => noticeProblem(this.complete()));
  /** O que falta ou, com tudo certo, quantas pessoas vão receber. */
  readonly hint = computed(() => this.problem() ?? this.reach());

  constructor() {
    void request(this.api.getFortcardsNoticeSettings()).then((settings) => this.settings.set(settings ?? null));
    void this.load(1);
    // Acompanha os números enquanto alguma ainda está saindo.
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      clearTimeout(timer);
      if (this.list()?.items.some((item) => item.status === 'sending')) timer = setTimeout(() => void this.load(this.page$()), REFRESH_MS);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  /** Sem devolver `false`: o Angular entenderia como um pedido para segurar a página, mesmo sem mudanças. */
  warnUnsaved(event: Event): void { if (this.hasUnsavedChanges()) event.preventDefault(); }
  hasUnsavedChanges(): boolean { return Boolean(this.form().title.trim() || this.form().body.trim()); }

  change(changes: Partial<FortcardsNoticeInput>) { this.form.update((form) => ({ ...form, ...changes })); }

  audienceOf(item: FortcardsNotice): string { return item.audience === 'all' ? 'Todos' : item.audience === 'club' ? 'Clubinho' : item.personName ?? 'Uma pessoa'; }

  private reach(): string {
    const { audience, toSite, toBot } = this.form();
    const total = audience === 'user' ? null : this.settings()?.[audience];
    if (!total) return '';
    return [toSite && `${total.people} no site`, toBot && `${total.bot} no bot`].filter(Boolean).join(' e ');
  }

  async load(page: number) {
    const kind = this.kind();
    const result = await request(this.api.listFortcardsNotices(kind || undefined, page, PAGE_SIZE));
    this.loading.set(false);
    // O filtro pode ter mudado enquanto a resposta vinha.
    if (!result || kind !== this.kind()) return;
    this.page$.set(page);
    this.list.set(result);
  }

  async send() {
    if (this.problem() || this.saving()) return;
    const form = this.complete();
    const sendAt = form.sendAt ? new Date(form.sendAt) : null;
    const target = form.audience === 'user' ? this.picker()?.chosen()?.name : `${form.audience === 'all' ? 'todos os jogadores' : 'os assinantes do Clubinho'} (${this.reach()})`;
    if (!await confirmAction(sendAt ? 'Agendar a notificação?' : 'Enviar agora?', `“${form.title.trim()}” vai para ${target}.${form.toBot ? ' Uma mensagem já entregue no Telegram não pode ser apagada por aqui.' : ''}`, sendAt ? 'Agendar' : 'Enviar', false)) return;
    this.saving.set(true);
    const created = await request(this.api.createFortcardsNotice({ ...form, link: form.link?.trim() || null, sendAt: sendAt?.toISOString() ?? null }), sendAt ? 'Notificação agendada.' : 'Notificação a caminho.');
    this.saving.set(false);
    if (!created) return;
    this.form.set({ ...EMPTY_NOTICE });
    this.kind.set('');
    await this.load(1);
  }

  async saveRule(rule: FortcardsNoticeRule, changes: Partial<FortcardsNoticeRule>) {
    this.savingRules.set(true);
    const settings = await request(this.api.updateFortcardsNoticeSettings({ rules: [{ ...rule, ...changes }] }), 'Aviso automático salvo.');
    this.savingRules.set(false);
    if (settings) this.settings.set(settings);
  }

  async remove(item: FortcardsNotice) {
    const text = item.status === 'scheduled' ? 'Ela não será mais enviada.' : 'Ela some do site de todos e o que falta não é enviado. As mensagens já entregues no Telegram continuam lá.';
    if (!await confirmAction(`Excluir “${item.title}”?`, text, 'Excluir')) return;
    if (await request(this.api.deleteFortcardsNotice(item.id), 'Notificação excluída.') === undefined) return;
    await this.load(this.list()?.items.length === 1 ? Math.max(1, this.page$() - 1) : this.page$());
  }
}
