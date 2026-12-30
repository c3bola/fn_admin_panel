import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Streamer, StreamerPage, StreamerSettings, StreamerSettingsView, StreamersService, StreamRedemptionPage, StreamRedemptionStatus } from '../../core/api/generated';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../shared/utils/feedback';
import { FortcardsPagerComponent } from '../bots/fortcards/pager';
import { channelText, COIN_NAMES, limitsText, redemptionText, rewardText, settingsProblem } from './streamers';

type Tab = 'settings' | 'channels' | 'redemptions';
const PAGE_SIZE = 20;

/** Pacotinhos dados nas lives por Pontos do Canal: regras gerais, canais conectados e histórico. */
@Component({
  selector: 'app-twitch-page',
  imports: [DatePipe, DecimalPipe, FormsModule, FortcardsPagerComponent, PageHeaderComponent, RouterLink, ToggleComponent],
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <div class="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <app-page-header section="Streamers" page="Twitch"></app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">Quem assina o Clubinho com o benefício “Pacotinhos para dar na live” conecta o próprio canal no site do FortCards e cria até dois resgates por Pontos do Canal. Cada resgate gasta um pacotinho da cota do streamer, e os cards que saem seguem o plano de quem resgata. A cota de cada plano fica em <a class="text-purple-400 underline" routerLink="/vip/planos">Clubinho &gt; Planos</a>.</p>
      <div class="flex flex-wrap gap-2" role="tablist">
        @for (item of tabs; track item.value) { <button type="button" role="tab" class="px-3 py-1.5 rounded-lg text-xs font-semibold" [attr.aria-selected]="tab() === item.value" [class]="tab() === item.value ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-gray-200'" (click)="open(item.value)">{{ item.label }}</button> }
      </div>

      @switch (tab()) {
        @case ('settings') {
          @if (form(); as item) {
            <form class="panel p-5 space-y-6 max-w-3xl" (ngSubmit)="save()">
              @if (!saved()!.isConfigured) { <p class="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3 text-xs text-orange-300">Faltam as credenciais da Twitch no servidor. Sem elas, a integração não pode ser ligada.</p> }
              <div class="flex items-center justify-between gap-4 text-sm text-gray-200"><span>Pacotinhos por Pontos do Canal<small class="block text-xs text-gray-500">Desligado, os resgates somem de todos os canais. O login pela Twitch continua.</small></span>
                <app-toggle label="Pacotinhos por Pontos do Canal" [checked]="item.isEnabled" [disabled]="!saved()!.isConfigured && !item.isEnabled" (checkedChange)="change({ isEnabled: $event })"></app-toggle></div>
              <div class="grid sm:grid-cols-2 gap-4">
                <div><label class="field-label" for="tw-coupon">Mínimo do cupom (pontos)</label><input id="tw-coupon" name="coupon" type="number" min="1" max="10000000" class="field" [ngModel]="item.coupon.minCost" (ngModelChange)="change({ coupon: { minCost: $event } })"></div>
                <div><label class="field-label" for="tw-star">Mínimo da estrela (pontos)</label><input id="tw-star" name="star" type="number" min="1" max="10000000" class="field" [ngModel]="item.star.minCost" (ngModelChange)="change({ star: { minCost: $event } })"></div>
              </div>
              <p class="text-xs text-gray-500">O streamer escolhe o preço, mas nunca abaixo do mínimo: ao subir um mínimo, os preços menores sobem junto nos canais. Quantos resgates cada live e cada pessoa têm, e se eles só valem com a live no ar, também é escolha de cada streamer, na página dele. As chances dos cards são as mesmas dos pacotinhos.</p>
              <div><span class="field-label">Endereço que recebe os avisos da Twitch</span><code class="block break-all rounded-lg bg-[#06040e] border border-gray-800 p-3 text-xs text-gray-300">{{ saved()!.callbackUrl }}</code></div>
              <div class="flex justify-end"><button type="submit" class="btn-primary" [disabled]="busy() || !hasUnsavedChanges()">{{ busy() ? 'Salvando...' : 'Salvar' }}</button></div>
            </form>
          } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar as configurações.' }}</p> }
        }
        @case ('channels') {
          <form class="flex gap-2 max-w-md" (ngSubmit)="loadChannels(1)"><input name="search" class="field" type="search" aria-label="Buscar canal" placeholder="Canal ou nome da pessoa" [(ngModel)]="channelSearch"><button type="submit" class="btn-ghost">Buscar</button></form>
          <ul class="space-y-3">
            @for (channel of channels()?.items ?? []; track channel.id) {
              <li class="panel p-4 flex flex-wrap items-start gap-4">
                <div class="flex-1 min-w-60 space-y-1">
                  <p class="font-bold text-gray-100">{{ channel.channelName }} <span class="badge ml-1" [class]="stateOf(channel).tone">{{ stateOf(channel).label }}</span></p>
                  <p class="text-xs text-gray-400"><a class="hover:text-purple-300" [routerLink]="['/members', channel.id]">{{ channel.name }}</a> · {{ channel.planName ?? 'sem o benefício agora' }}@if (channel.renewsAt) { · renova em {{ channel.renewsAt | date: 'dd/MM' }} }</p>
                  <p class="text-xs text-gray-500">{{ channel.delivered | number: '1.0-0' : 'pt-BR' }} {{ channel.delivered === 1 ? 'pacotinho entregue' : 'pacotinhos entregues' }} · conectado em {{ channel.connectedAt | date: 'dd/MM/yy' }} · {{ channel.overlaySeenAt ? 'overlay aberto em ' + (channel.overlaySeenAt | date: "dd/MM 'às' HH:mm") : 'overlay nunca aberto' }}</p>
                </div>
                <dl class="text-xs text-gray-400 space-y-1 min-w-56">@for (reward of channel.rewards; track reward.coin) {
                  <div><dt class="inline font-semibold text-gray-300">{{ coins[reward.coin] }}:</dt><dd class="inline ml-1">{{ usedText(channel, reward.coin) }} · {{ reward.cost | number: '1.0-0' : 'pt-BR' }} pontos · {{ rewardState(reward, hasQuota(channel, reward.coin)) }}<small class="block text-gray-500">{{ limitsOf(reward) }}</small></dd></div> } @empty { <div><dt class="sr-only">Uso</dt><dd>Só permite conferir quem segue o canal, para as missões.</dd></div> }</dl>
                <a class="btn-ghost" target="_blank" rel="noopener" [href]="'https://www.twitch.tv/' + channel.login">Abrir canal</a>
                <button type="button" [class]="channel.isBlocked ? 'btn-ghost' : 'btn-danger'" [disabled]="busy()" (click)="block(channel)">{{ channel.isBlocked ? 'Desbloquear' : 'Bloquear' }}</button>
              </li>
            } @empty { <li class="panel p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Nenhum canal conectado.' }}</li> }
          </ul>
          <app-fortcards-pager [page]="page()" [total]="channels()?.total ?? 0" [pageSize]="pageSize" (changed)="loadChannels($event)"></app-fortcards-pager>
        }
        @case ('redemptions') {
          <form class="flex flex-wrap gap-2 max-w-2xl" (ngSubmit)="loadRedemptions(1)"><input name="search" class="field !w-auto flex-1 min-w-48" type="search" aria-label="Buscar resgate" placeholder="Canal ou espectador" [(ngModel)]="redemptionSearch">
            <select name="status" class="field !w-44" aria-label="Situação" [(ngModel)]="status" (ngModelChange)="loadRedemptions(1)"><option value="">Todos</option><option value="delivered">Entregues</option><option value="refused">Recusados</option><option value="received">Na fila</option></select><button type="submit" class="btn-ghost">Buscar</button></form>
          <ul class="panel divide-y divide-gray-800/60">
            @for (item of redemptions()?.items ?? []; track item.id) {
              @let state = textOf(item);
              <li class="px-5 py-3 flex flex-wrap items-center gap-3 text-sm"><div class="flex-1 min-w-56"><p class="text-gray-200"><b>{{ item.viewerName }}</b><span class="text-gray-500 ml-1">no canal {{ item.streamerName }}</span></p>
                <p class="text-xs text-gray-500">{{ coins[item.coin] }} · {{ item.cost | number: '1.0-0' : 'pt-BR' }} pontos · {{ item.createdAt | date: "dd/MM/yy 'às' HH:mm" }}@if (state.detail) { · {{ state.detail }} }</p></div><span class="badge" [class]="state.tone">{{ state.label }}</span></li>
            } @empty { <li class="p-10 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Nenhum resgate aqui.' }}</li> }
          </ul>
          <app-fortcards-pager [page]="page()" [total]="redemptions()?.total ?? 0" [pageSize]="pageSize" (changed)="loadRedemptions($event)"></app-fortcards-pager>
        }
      }
    </div>`,
})
export class TwitchPageComponent {
  private readonly api = inject(StreamersService);
  private readonly router = inject(Router);
  readonly aba = input<string>();
  readonly tabs: { value: Tab; label: string }[] = [{ value: 'settings', label: 'Configurações' }, { value: 'channels', label: 'Canais' }, { value: 'redemptions', label: 'Resgates' }];
  readonly tab = linkedSignal<Tab>(() => this.tabs.find(({ value }) => value === this.aba())?.value ?? 'settings');
  readonly saved = signal<StreamerSettingsView | null>(null);
  readonly form = signal<StreamerSettings | null>(null);
  readonly channels = signal<StreamerPage | null>(null);
  readonly redemptions = signal<StreamRedemptionPage | null>(null);
  readonly page = signal(1);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly hasUnsavedChanges = computed(() => {
    const [form, saved] = [this.form(), this.saved()];
    return Boolean(form && saved && (form.isEnabled !== saved.isEnabled || form.coupon.minCost !== saved.coupon.minCost || form.star.minCost !== saved.star.minCost));
  });
  channelSearch = '';
  redemptionSearch = '';
  status: StreamRedemptionStatus | '' = '';
  readonly pageSize = PAGE_SIZE;
  readonly coins = COIN_NAMES;
  readonly stateOf = channelText;
  readonly rewardState = rewardText;
  readonly limitsOf = limitsText;
  readonly textOf = redemptionText;

  constructor() { void this.loadSettings(); }
  ngOnInit() { this.loadTab(); }

  open(tab: Tab) {
    this.tab.set(tab);
    void this.router.navigate([], { queryParams: { aba: tab === 'settings' ? null : tab }, replaceUrl: true });
    this.loadTab();
  }

  private loadTab() {
    if (this.tab() === 'channels') void this.loadChannels(1);
    if (this.tab() === 'redemptions') void this.loadRedemptions(1);
  }

  private async load<T>(source: Promise<T | undefined>): Promise<T | undefined> {
    this.loading.set(true);
    const result = await source;
    this.loading.set(false);
    return result;
  }

  private show(settings: StreamerSettingsView) {
    this.saved.set(settings);
    const { isEnabled, coupon, star } = settings;
    this.form.set({ isEnabled, coupon, star });
  }

  private async loadSettings() {
    const settings = await this.load(request(this.api.getStreamerSettings()));
    if (settings) this.show(settings);
  }

  async loadChannels(page: number) {
    const result = await this.load(request(this.api.listStreamers(this.channelSearch.trim() || undefined, page, PAGE_SIZE)));
    if (result) { this.channels.set(result); this.page.set(page); }
  }

  async loadRedemptions(page: number) {
    const result = await this.load(request(this.api.listStreamRedemptions(this.status || undefined, this.redemptionSearch.trim() || undefined, page, PAGE_SIZE)));
    if (result) { this.redemptions.set(result); this.page.set(page); }
  }

  /** Sem devolver `false`: o Angular entenderia como um pedido para segurar a página, mesmo sem mudanças. */
  warnUnsaved(event: Event): void { if (this.hasUnsavedChanges()) event.preventDefault(); }

  change(changes: Partial<StreamerSettings>) { this.form.update((form) => form && { ...form, ...changes }); }

  hasQuota(channel: Streamer, coin: string): boolean { return Boolean(channel.quotas.find((item) => item.coin === coin)?.available); }

  usedText(channel: Streamer, coin: string): string {
    const quota = channel.quotas.find((item) => item.coin === coin);
    return quota?.limit ? `${quota.used} de ${quota.limit}` : 'sem cota';
  }

  async save() {
    const form = this.form();
    if (!form || this.busy()) return;
    const problem = settingsProblem(form);
    if (problem) return toast('warning', problem);
    if (this.saved()!.isEnabled && !form.isEnabled && !(await confirmAction('Desligar os pacotinhos por Pontos do Canal?', 'Os resgates somem de todos os canais, e os que chegarem devolvem os pontos.', 'Desligar'))) return;
    this.busy.set(true);
    const saved = await request(this.api.updateStreamerSettings(form), 'Configurações salvas. Os canais mudam em instantes.');
    this.busy.set(false);
    if (saved) this.show(saved);
  }

  async block(channel: Streamer) {
    const isBlocked = !channel.isBlocked;
    if (isBlocked && !(await confirmAction(`Bloquear o canal ${channel.channelName}?`, 'Os resgates somem do canal e a pessoa não consegue conectar de novo. Os cards já entregues continuam nos álbuns.', 'Bloquear'))) return;
    this.busy.set(true);
    const saved = await request(this.api.updateStreamer(channel.id, { isBlocked }), isBlocked ? 'Canal bloqueado.' : 'Canal desbloqueado.');
    this.busy.set(false);
    if (saved) this.channels.update((page) => page && { ...page, items: page.items.map((item) => item.id === saved.id ? saved : item) });
  }
}
