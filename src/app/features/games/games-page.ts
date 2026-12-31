import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideCoins as Coins, LucideDynamicIcon, LucideExternalLink as ExternalLink, LucideGamepad2 as Gamepad2, LucideShieldAlert as ShieldAlert, LucideUsers as Users } from '@lucide/angular';
import { GameAssetSlot, GameConfig, GameDetails, GameInput, GameListItem, GameRulesSettings, GamesService, GameTextSlot } from '../../core/api/generated';
import { ImageInputComponent } from '../../shared/ui/image-input';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { ToggleComponent } from '../../shared/ui/toggle';
import { confirmAction, request, toast } from '../../shared/utils/feedback';
import { AssetUrlPipe } from '../../shared/utils/format';
import { AudioInputComponent } from '../fortcards/audio-input';
import { GamePreviewComponent } from './game-preview';
import { GameRunsComponent } from './game-runs';
import { chances, COINS, Control, CONTROLS, daysFor, draftOrder, gameProblem, groupsOf, inputOf, namedSlots, UNLOCKS, withAsset, withText } from './games';

type Tab = 'settings' | 'telegram' | 'elementals' | 'shop' | 'texts' | 'files' | 'runs';

/** Jogos do Elementário: ajustes, arquivos, loja de pontos e as partidas suspeitas. */
@Component({
  selector: 'app-games-page',
  imports: [AssetUrlPipe, AudioInputComponent, DecimalPipe, FormsModule, GamePreviewComponent, GameRunsComponent, ImageInputComponent, LucideDynamicIcon, PageHeaderComponent, StatCardComponent, ToggleComponent],
  host: { '(window:beforeunload)': 'warnUnsaved($event)' },
  template: `
    <div class="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <app-page-header section="Comunidade" page="Jogos">@if (saved(); as game) { <a class="btn-ghost" target="_blank" rel="noopener" [href]="game.playUrl"><svg [lucideIcon]="ExternalLink" class="h-4 w-4"></svg> Abrir no site</a> }</app-page-header>
      <p class="text-sm text-gray-400 max-w-3xl">Os jogos que o /games do FortMe abre dentro do Telegram, com um ranking em cada grupo, e que também estão no site do Elementário. Quem joga ganha pontos e troca por moedas do FortCards.</p>
      @if (games().length > 1) { <select class="field !w-72" aria-label="Jogo" [ngModel]="saved()?.code" (ngModelChange)="choose($event)">@for (game of games(); track game.code) { <option [value]="game.code">{{ game.title }}</option> }</select> }

      @if (form(); as item) {
        @let stats = saved()!.stats;
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <app-stat-card [icon]="Gamepad2" label="Partidas hoje" [value]="stats.runsToday" /><app-stat-card [icon]="Users" color="blue" label="Jogadores hoje" [value]="stats.playersToday" />
          <app-stat-card [icon]="Coins" color="yellow" label="Pontos pagos hoje" [value]="stats.pointsToday" /><app-stat-card [icon]="ShieldAlert" color="red" label="Esperando decisão" [value]="stats.inReview" [hint]="stats.rejectedWeek + ' recusadas em 7 dias'" />
        </div>
        <div class="flex flex-wrap items-center gap-2" role="tablist">
          @for (option of tabs; track option.value) { <button type="button" role="tab" class="px-3 py-1.5 rounded-lg text-xs font-semibold" [attr.aria-selected]="tab() === option.value" [class]="tab() === option.value ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-gray-200'" (click)="open(option.value)">{{ option.label }}@if (option.value === 'runs' && stats.inReview) { ({{ stats.inReview }}) }</button> }
        </div>

        @if (tab() === 'runs') { <app-game-runs [code]="saved()!.code" (decided)="refreshStats()" /> }
        @else {
          <form class="space-y-6" (ngSubmit)="save()">
            @switch (tab()) {
              @case ('settings') {
                <div class="grid xl:grid-cols-2 gap-6 items-start">
                  <div class="space-y-6">
                    <section class="panel p-5 space-y-4">
                      <div class="flex items-center justify-between gap-4 text-sm text-gray-200"><span>Jogo aberto para todos<small class="block text-xs text-gray-500">Vale para o Telegram e o site. Fechado, só os administradores jogam, para testar.</small></span><app-toggle label="Jogo aberto para todos" [checked]="item.isEnabled" (checkedChange)="change({ isEnabled: $event })" /></div>
                      <div><label class="field-label" for="gm-title">Título</label><input id="gm-title" name="title" class="field" maxlength="80" required [ngModel]="item.title" (ngModelChange)="change({ title: $event })"></div>
                      <div><label class="field-label" for="gm-text">Descrição (site e /games)</label><textarea id="gm-text" name="description" rows="3" class="field" maxlength="600" [ngModel]="item.description" (ngModelChange)="change({ description: $event })"></textarea></div>
                      <div><span class="field-label">Capa (site e /games)</span><app-image-input height="aspect-video max-h-56" [clearable]="item.imageUrl !== null" [url]="item.imageUrl ?? saved()!.defaults.imageUrl" (urlChange)="change({ imageUrl: $event ?? null })" /></div>
                    </section>
                    <section class="panel p-5 space-y-4"><div class="flex items-center justify-between gap-3"><h2 class="panel-title">Dificuldade e placar</h2><button type="button" class="btn-ghost" (click)="resetRules()">Voltar ao original</button></div>
                      <div class="grid sm:grid-cols-2 gap-x-6 gap-y-4">@for (control of controls; track control.key) {
                        <div><label class="field-label" [for]="'gm-' + control.key">{{ control.label }}: {{ item.config.rules[control.key] | number: '1.0-1' : 'pt-BR' }} {{ control.unit }}</label><input [id]="'gm-' + control.key" [name]="control.key" type="range" class="w-full accent-purple-500" [min]="control.min" [max]="control.max" [step]="control.step" [ngModel]="item.config.rules[control.key]" (ngModelChange)="setRule(control, +$event)">
                          @if (control.hint) { <p class="text-[11px] text-gray-500 mt-1">{{ control.hint }}</p> }</div> }</div></section>
                    <section class="panel p-5 space-y-3"><h2 class="panel-title">Personagens</h2><p class="text-xs text-gray-500">“Ao juntar pontos” libera sozinho e conta tudo que a pessoa já ganhou no jogo, mesmo o que gastou. “Comprado” desconta dos pontos dela, uma vez só. Quem já comprou fica com o personagem mesmo se você mudar o preço.</p>
                      @for (character of item.config.characters; track character.key; let index = $index) { <div class="flex flex-wrap sm:flex-nowrap items-center gap-3"><input class="field" maxlength="30" [name]="'char-' + character.key" [attr.aria-label]="'Nome de ' + character.name" [ngModel]="character.name" (ngModelChange)="setCharacter(index, { name: $event })">
                        <select class="field !w-auto" [name]="'char-u-' + character.key" [attr.aria-label]="'Como conseguir ' + character.name" [ngModel]="character.unlock" (ngModelChange)="setCharacter(index, { unlock: $event })">@for (option of unlocks; track option.value) { <option [value]="option.value">{{ option.label }}</option> }</select>
                        @if (character.unlock !== 'free') { <input type="number" min="1" class="field !w-28" [name]="'char-a-' + character.key" [attr.aria-label]="'Pontos para ' + character.name" [ngModel]="character.amount" (ngModelChange)="setCharacter(index, { amount: $event })"> }
                        <app-toggle [label]="character.name + ' disponível'" [checked]="character.isEnabled" (checkedChange)="setCharacter(index, { isEnabled: $event })" /></div> }</section>
                  </div>
                  @if (order(); as draft) { <div class="panel overflow-hidden xl:sticky xl:top-6"><div class="px-5 py-3"><h2 class="panel-title">Experimente</h2><p class="text-xs text-gray-500 mt-1">Já com as mudanças que você ainda não salvou. Não vale pontos.</p></div><app-game-preview [code]="saved()!.code" [order]="draft" /></div> }
                </div>
              }
              @case ('telegram') {
                <div class="grid xl:grid-cols-2 gap-6 items-start">
                  <section class="panel p-5 space-y-4"><h2 class="panel-title">Nome curto em cada bot</h2>
                    <p class="text-xs text-gray-400">O mesmo nome que você criou no BotFather. Sem ele, o /games daquele bot mostra só o link do site.</p>
                    @for (bot of saved()!.bots; track bot.id) { <div><label class="field-label" [for]="'tg-' + bot.id">{{ bot.name }} ({{ bot.username }})</label><input [id]="'tg-' + bot.id" [name]="'tg-' + bot.id" class="field" maxlength="30" autocomplete="off" placeholder="infinito" [ngModel]="item.telegram?.[bot.id] ?? ''" (ngModelChange)="setShortName(bot.id, $event)"></div> }
                    @empty { <p class="text-sm text-gray-500">Nenhum bot da família do FortMe está ativo.</p> }</section>
                  <section class="panel p-5 space-y-4"><h2 class="panel-title">Como criar o jogo no Telegram</h2>
                    <ol class="list-decimal pl-5 space-y-2 text-sm text-gray-300">
                      <li>Abra o <a class="text-purple-300 hover:underline" href="https://t.me/BotFather" target="_blank" rel="noopener">BotFather</a>, envie <b>/newgame</b>, aceite as regras e escolha o bot.</li>
                      <li>Mande o título e a descrição. São eles que aparecem na mensagem do jogo, e não os daqui.</li>
                      <li>Mande a capa de 640 × 360 abaixo. Quando ele pedir um GIF, envie <b>/empty</b>.</li>
                      <li>Escolha o nome curto, como <b>infinito</b>, e escreva o mesmo nome aqui ao lado.</li>
                      <li>Envie <b>/setinline</b>, escolha o bot e escreva um texto como “Escolha um jogo”. É o que faz funcionar o botão “Desafiar amigos”.</li>
                      <li>Salve e envie <b>/games</b> num grupo. O placar daquele grupo começa ali.</li></ol>
                    <a class="block" target="_blank" rel="noopener" [href]="saved()!.telegramCoverUrl | assetUrl"><img [src]="saved()!.telegramCoverUrl | assetUrl" alt="Capa do jogo para o BotFather" class="w-full max-w-sm rounded-xl border border-gray-800"><span class="text-xs text-purple-300">Abrir a capa para salvar</span></a></section>
                </div>
              }
              @case ('elementals') {
                <p class="text-sm text-gray-400 max-w-3xl">Do mais comum ao mais raro. O peso diz a chance em relação aos outros, e zero tira o elemental do jogo. Os últimos aparecem mais alto e pedem o segundo pulo.</p>
                <div class="grid md:grid-cols-2 gap-4">
                  @for (elemental of item.config.rules.elementals; track elemental.key; let index = $index) {
                    <section class="panel p-5 space-y-4"><p class="text-xs text-gray-400"><b class="block text-sm text-gray-100">{{ elemental.name }} · {{ odds()[index] | number: '1.0-1' : 'pt-BR' }}% das aparições</b></p>
                      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div class="col-span-2 sm:col-span-1"><label class="field-label" [for]="'el-n-' + index">Nome</label><input [id]="'el-n-' + index" [name]="'el-n-' + index" class="field" maxlength="30" [ngModel]="elemental.name" (ngModelChange)="setElemental(index, { name: $event })"></div>
                        <div><label class="field-label" [for]="'el-w-' + index">Peso</label><input [id]="'el-w-' + index" [name]="'el-w-' + index" type="number" min="0" max="1000" class="field" [ngModel]="elemental.weight" (ngModelChange)="setElemental(index, { weight: $event })"></div>
                        <div><label class="field-label" [for]="'el-p-' + index">Placar</label><input [id]="'el-p-' + index" [name]="'el-p-' + index" type="number" min="0" max="10000" class="field" [ngModel]="elemental.points" (ngModelChange)="setElemental(index, { points: $event })"></div>
                        @if (elemental.key !== 'doutor') { <div><label class="field-label" [for]="'el-s-' + index">Segundos</label><input [id]="'el-s-' + index" [name]="'el-s-' + index" type="number" min="0" max="60" step="0.5" class="field" [ngModel]="elemental.seconds" (ngModelChange)="setElemental(index, { seconds: $event })"></div> }
                      </div>
                      <div class="grid sm:grid-cols-[1fr_2fr] gap-3">@for (slot of elementalTexts(elemental.key); track slot.key; let isFirst = $first) {
                        <div><label class="field-label" [for]="'tx-' + slot.key">{{ isFirst ? 'Raridade' : 'O que o jogo diz do poder' }}</label><input [id]="'tx-' + slot.key" [name]="'tx-' + slot.key" class="field" [maxlength]="slot.maxLength" [placeholder]="slot.defaultText" [ngModel]="item.config.texts?.[slot.key] ?? ''" (ngModelChange)="setText(slot, $event)"></div> }</div></section>
                  }
                </div>
              }
              @case ('shop') {
                <section class="panel p-5 space-y-4 max-w-4xl"><h2 class="panel-title">Pontos</h2>
                  <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div><label class="field-label" for="rw-score">Placar por ponto</label><input id="rw-score" name="rw-score" type="number" min="1" class="field" [ngModel]="item.config.rewards.scorePerPoint" (ngModelChange)="setReward({ scorePerPoint: $event })"></div>
                    <div><label class="field-label" for="rw-run">Máximo por partida</label><input id="rw-run" name="rw-run" type="number" min="0" class="field" [ngModel]="item.config.rewards.maxPointsPerRun" (ngModelChange)="setReward({ maxPointsPerRun: $event })"></div>
                    <div><label class="field-label" for="rw-day">Máximo por dia</label><input id="rw-day" name="rw-day" type="number" min="0" class="field" [ngModel]="item.config.rewards.maxPointsPerDay" (ngModelChange)="setReward({ maxPointsPerDay: $event })"></div>
                    <div><label class="field-label" for="rw-review">Conferir placar acima de</label><input id="rw-review" name="rw-review" type="number" min="0" class="field" [ngModel]="item.config.rewards.reviewAbove" (ngModelChange)="setReward({ reviewAbove: $event })"></div>
                  </div><p class="text-xs text-gray-500">O máximo por dia é a melhor proteção da economia do FortCards: vale mesmo para quem engana a conferência. Zero em “Conferir placar acima de” desliga essa regra.</p></section>
                <section class="panel p-5 space-y-4 max-w-4xl"><div class="flex items-center justify-between gap-4"><h2 class="panel-title">Loja de moedas do FortCards</h2><app-toggle label="Loja ligada" [checked]="item.config.shop.isEnabled" (checkedChange)="setShop($event)" /></div>
                  @for (offer of item.config.shop.items; track offer.coin; let index = $index) {
                    <div class="rounded-xl border border-gray-800 p-4 grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3 items-end">
                      <b class="text-sm text-gray-200 self-center">{{ coins[offer.coin] }}<small class="block text-xs font-normal text-gray-500">{{ days(offer.price) }}</small></b>
                      <div><label class="field-label" [for]="'sh-a-' + index">Quantidade</label><input [id]="'sh-a-' + index" [name]="'sh-a-' + index" type="number" min="1" max="10000" class="field" [ngModel]="offer.amount" (ngModelChange)="setOffer(index, { amount: $event })"></div>
                      <div><label class="field-label" [for]="'sh-p-' + index">Preço (pontos)</label><input [id]="'sh-p-' + index" [name]="'sh-p-' + index" type="number" min="1" class="field" [ngModel]="offer.price" (ngModelChange)="setOffer(index, { price: $event })"></div>
                      <div><label class="field-label" [for]="'sh-d-' + index">Trocas por dia</label><input [id]="'sh-d-' + index" [name]="'sh-d-' + index" type="number" min="1" max="100" class="field" [ngModel]="offer.perDay" (ngModelChange)="setOffer(index, { perDay: $event })"></div>
                      <app-toggle [label]="coins[offer.coin] + ' à venda'" [checked]="offer.isEnabled" (checkedChange)="setOffer(index, { isEnabled: $event })" />
                    </div> }</section>
              }
              @case ('texts') {
                <p class="text-sm text-gray-400 max-w-3xl">Os nomes e as frases que aparecem no jogo. Em branco, vale o original, que aparece apagado no campo. Os nomes dos personagens ficam em Ajustes, e os dos elementais, em Elementais.</p>
                <div class="grid xl:grid-cols-2 gap-6 items-start">@for (group of textGroups(); track group.name) {
                  <section class="panel p-5 space-y-4"><h2 class="panel-title">{{ group.name }}</h2>
                    <div class="grid sm:grid-cols-2 gap-4">@for (slot of group.slots; track slot.key) {
                      <div [class.sm:col-span-2]="slot.maxLength > 60"><label class="field-label" [for]="'tx-' + slot.key">{{ slot.label }}</label><input [id]="'tx-' + slot.key" [name]="'tx-' + slot.key" class="field" [maxlength]="slot.maxLength" [placeholder]="slot.defaultText" [ngModel]="item.config.texts?.[slot.key] ?? ''" (ngModelChange)="setText(slot, $event)">
                        @if (slot.hint) { <p class="text-[11px] text-gray-500 mt-1">{{ slot.hint }}</p> }</div> }</div></section> }</div>
              }
              @case ('files') {
                <p class="text-sm text-gray-400 max-w-3xl">Troque qualquer imagem ou som do jogo. Remover volta ao original. Use as medidas de cada um, para o desenho não sair do lugar.</p>
                @for (group of groups(); track group.name) {
                  <details class="panel p-5" [open]="$first"><summary class="panel-title cursor-pointer">{{ group.name }}</summary>
                    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">@for (slot of group.slots; track slot.key) {
                      <div>@if (slot.kind === 'audio') { <app-audio-input [label]="slot.label" [send]="sendAudio" [url]="urlOf(slot)" (urlChange)="setAsset(slot, $event)" /> }
                        @else { <span class="field-label">{{ slot.label }}</span><app-image-input fit="object-contain p-2" [clearable]="!!item.config.assets[slot.key]" [url]="urlOf(slot)" (urlChange)="setAsset(slot, $event)" /> }
                        <p class="text-[11px] text-gray-500 mt-1">{{ item.config.assets[slot.key] ? 'Trocado. ' : slot.defaultUrl ? '' : 'Vazio. ' }}{{ slot.hint }}</p></div> }</div></details>
                }
              }
            }
            <div class="sticky bottom-4 flex flex-wrap items-center justify-end gap-3"><button type="submit" class="btn-primary shadow-xl" [disabled]="busy() || !hasUnsavedChanges()">{{ busy() ? 'Salvando...' : 'Salvar' }}</button></div>
          </form>
        }
      } @else { <p class="p-8 text-center text-sm text-gray-500">{{ loading() ? 'Carregando...' : 'Não foi possível carregar os jogos.' }}</p> }
    </div>`,
})
export class GamesPageComponent {
  private readonly api = inject(GamesService);
  private readonly router = inject(Router);
  readonly aba = input<string>();
  readonly tabs: { value: Tab; label: string }[] = [{ value: 'settings', label: 'Ajustes' }, { value: 'telegram', label: 'Telegram' }, { value: 'elementals', label: 'Elementais' }, { value: 'shop', label: 'Pontos e loja' }, { value: 'texts', label: 'Textos' }, { value: 'files', label: 'Imagens e sons' }, { value: 'runs', label: 'Partidas suspeitas' }];
  readonly tab = linkedSignal<Tab>(() => this.tabs.find(({ value }) => value === this.aba())?.value ?? 'settings');
  readonly games = signal<GameListItem[]>([]);
  readonly saved = signal<GameDetails | null>(null);
  readonly form = signal<GameInput | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly hasUnsavedChanges = computed(() => { const [form, saved] = [this.form(), this.saved()]; return Boolean(form && saved && JSON.stringify(form) !== JSON.stringify(inputOf(saved))); });
  /** Com os nomes de agora, também os que ainda não foram salvos. */
  readonly groups = computed(() => { const [saved, config] = [this.saved(), this.config()]; return saved && config ? groupsOf(namedSlots(saved.slots, config, saved.textSlots)) : []; });
  /** O poder e a raridade ficam junto de cada elemental. */
  readonly textGroups = computed(() => groupsOf((this.saved()?.textSlots ?? []).filter(({ key }) => !/^(power|rarity)\./.test(key))));
  readonly odds = computed(() => { const form = this.form(); return form ? chances(form.config) : []; });
  private readonly config = computed(() => this.form()?.config);
  /** Só muda com os ajustes do jogo: escrever o título não recomeça a prévia. Um ajuste que não dá para salvar também não a muda. */
  readonly order = computed(() => { const config = this.config(); return config && draftOrder(config, this.saved()!.slots, this.saved()!.textSlots); });
  readonly controls = CONTROLS;
  readonly coins = COINS;
  readonly unlocks = UNLOCKS;
  readonly Coins = Coins;
  readonly ExternalLink = ExternalLink;
  readonly Gamepad2 = Gamepad2;
  readonly ShieldAlert = ShieldAlert;
  readonly Users = Users;
  readonly sendAudio = (file: File) => this.api.uploadGameAudio(file);

  constructor() { void this.start(); }

  private async start() {
    const games = await request(this.api.listGames());
    if (games) this.games.set(games);
    if (games?.length) await this.fetch(games[0].code);
    this.loading.set(false);
  }

  private async fetch(code: string) {
    const game = await request(this.api.getGame(code));
    if (game) this.show(game);
  }
  private show(game: GameDetails) { this.saved.set(game); this.form.set(inputOf(game)); }

  async choose(code: string) {
    if (this.hasUnsavedChanges() && !(await confirmAction('Trocar de jogo?', 'As mudanças que você não salvou se perdem.', 'Trocar'))) return;
    await this.fetch(code);
  }

  /** Depois de uma decisão, só os números: o que está sendo editado fica como está. */
  async refreshStats() {
    const game = await request(this.api.getGame(this.saved()!.code));
    if (game) this.saved.update((saved) => saved && { ...saved, stats: game.stats });
  }

  open(tab: Tab) {
    this.tab.set(tab);
    void this.router.navigate([], { queryParams: { aba: tab === 'settings' ? null : tab }, replaceUrl: true });
  }

  /** Sem devolver `false`: o Angular entenderia como um pedido para segurar a página, mesmo sem mudanças. */
  warnUnsaved(event: Event): void { if (this.hasUnsavedChanges()) event.preventDefault(); }

  change(changes: Partial<GameInput>) { this.form.update((form) => form && { ...form, ...changes }); }
  private configure(edit: (config: GameConfig) => GameConfig) { this.form.update((form) => form && { ...form, config: edit(form.config) }); }
  private setRules(rules: Partial<GameRulesSettings>) { this.configure((config) => ({ ...config, rules: { ...config.rules, ...rules } })); }
  setRule({ key }: Control, value: number) { this.setRules({ [key]: value }); }
  resetRules() { const { elementals: _kept, ...rules } = this.saved()!.defaults.rules; this.setRules(rules); }
  setElemental(index: number, changes: Partial<GameRulesSettings['elementals'][number]>) { this.setRules({ elementals: this.form()!.config.rules.elementals.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setCharacter(index: number, changes: Partial<GameConfig['characters'][number]>) { this.configure((config) => ({ ...config, characters: config.characters.map((item, at) => at === index ? { ...item, ...changes } : item) })); }
  setShortName(bot: string, name: string) { this.form.update((form) => { if (!form) return form; const { [bot]: _old, ...others } = form.telegram ?? {}; return { ...form, telegram: name.trim() ? { ...form.telegram, [bot]: name.trim() } : others }; }); }
  setReward(changes: Partial<GameConfig['rewards']>) { this.configure((config) => ({ ...config, rewards: { ...config.rewards, ...changes } })); }
  setShop(isEnabled: boolean) { this.configure((config) => ({ ...config, shop: { ...config.shop, isEnabled } })); }
  setOffer(index: number, changes: Partial<GameConfig['shop']['items'][number]>) { this.configure((config) => ({ ...config, shop: { ...config.shop, items: config.shop.items.map((item, at) => at === index ? { ...item, ...changes } : item) } })); }
  elementalTexts(key: string): GameTextSlot[] { return this.saved()!.textSlots.filter((slot) => slot.key === `rarity.${key}` || slot.key === `power.${key}`); }
  setText(slot: GameTextSlot, text: string) { this.configure((config) => withText(config, slot, text)); }
  setAsset(slot: GameAssetSlot, url: string | null | undefined) { this.configure((config) => withAsset(config, slot, url)); }
  urlOf({ key, defaultUrl }: GameAssetSlot): string | null { return this.form()?.config.assets[key] ?? defaultUrl; }
  days(price: number): string {
    const days = daysFor(price, this.form()!.config.rewards);
    return days === Infinity ? 'ninguém ganha pontos' : days <= 1 ? 'dá para trocar no mesmo dia' : `${days.toLocaleString('pt-BR')} dias jogando no máximo`;
  }

  async save() {
    const [form, saved] = [this.form(), this.saved()];
    if (!form || !saved || this.busy()) return;
    const problem = gameProblem(form);
    if (problem) return toast('warning', problem);
    if (form.isEnabled && !saved.isEnabled && !(await confirmAction('Abrir o jogo para todos?', 'Qualquer conta do site passa a ganhar pontos e a trocar por moedas do FortCards.', 'Abrir', false))) return;
    this.busy.set(true);
    const result = await request(this.api.updateGame(saved.code, form), 'Jogo salvo. Vale nas próximas partidas.');
    this.busy.set(false);
    if (result) this.show(result);
  }
}
