import { computed, inject, Injectable, signal } from '@angular/core';
import { GameAssetSlot, GameConfig, GameDetails, GameInput, GameListItem, GameRulesSettings, GamesService, GameSupporterSettings, GameTextSlot } from '../../core/api/generated';
import { confirmAction, request, toast } from '../../shared/utils/feedback';
import { Control, draftOrder, gameProblem, inputOf, moved, namedSlots, newKey, supporterRows, withAsset, withText } from './games';

type SlotKey = Pick<GameAssetSlot, 'key' | 'defaultUrl'>;
type List = 'characters' | 'tracks';
type Listed<Key extends List> = GameConfig[Key][number];

/** O jogo que está sendo editado. Uma cópia por visita: as páginas da seção mexem no mesmo rascunho, e um só Salvar grava tudo. */
@Injectable()
export class GameDraft {
  private readonly api = inject(GamesService);
  readonly games = signal<GameListItem[]>([]);
  readonly saved = signal<GameDetails | null>(null);
  readonly form = signal<GameInput | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly config = computed(() => this.form()?.config);
  readonly hasChanges = computed(() => { const [form, saved] = [this.form(), this.saved()]; return Boolean(form && saved && JSON.stringify(form) !== JSON.stringify(inputOf(saved))); });
  /** As vagas de arquivo com os nomes de agora, também os que ainda não foram salvos. */
  readonly slots = computed(() => { const [saved, config] = [this.saved(), this.config()]; return saved && config ? namedSlots(saved.slots, config, saved.textSlots) : []; });
  /** Só muda com os ajustes do jogo: escrever o título não recomeça a prévia. */
  readonly order = computed(() => { const config = this.config(); return config && draftOrder(config, this.saved()!.slots, this.saved()!.textSlots); });
  readonly supporters = computed(() => { const [saved, config] = [this.saved(), this.config()]; return saved && config ? supporterRows(saved.supporterCodes, config.supporters.items, config.characters) : []; });

  async start() {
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
    if (this.hasChanges() && !(await confirmAction('Trocar de jogo?', 'As mudanças que você não salvou se perdem.', 'Trocar'))) return;
    await this.fetch(code);
  }
  /** Depois de uma decisão, só os números: o que está sendo editado fica como está. */
  async refreshStats() {
    const game = await request(this.api.getGame(this.saved()!.code));
    if (game) this.saved.update((saved) => saved && { ...saved, stats: game.stats });
  }

  change(changes: Partial<GameInput>) { this.form.update((form) => form && { ...form, ...changes }); }
  configure(edit: (config: GameConfig) => GameConfig) { this.form.update((form) => form && { ...form, config: edit(form.config) }); }
  set<Key extends 'rules' | 'prizes' | 'effects' | 'supporters' | 'rewards' | 'shop'>(part: Key, changes: Partial<GameConfig[Key]>) { this.configure((config) => ({ ...config, [part]: { ...config[part], ...changes } })); }

  setRule({ key }: Control, value: number) { this.set('rules', { [key]: value }); }
  resetRules() { const { elementals: _kept, ...rules } = this.saved()!.defaults.rules; this.set('rules', rules); }
  setElemental(index: number, changes: Partial<GameRulesSettings['elementals'][number]>) { this.set('rules', { elementals: this.config()!.rules.elementals.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setPrize(index: number, changes: Partial<GameConfig['prizes']['items'][number]>) { this.set('prizes', { items: this.config()!.prizes.items.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setOffer(index: number, changes: Partial<GameConfig['shop']['items'][number]>) { this.set('shop', { items: this.config()!.shop.items.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setShortName(bot: string, name: string) { const { [bot]: _old, ...others } = this.form()!.telegram ?? {}; this.change({ telegram: name.trim() ? { ...others, [bot]: name.trim() } : others }); }

  private setList<Key extends List>(list: Key, edit: (items: Listed<Key>[]) => Listed<Key>[]) { this.configure((config) => ({ ...config, [list]: edit(config[list] as Listed<Key>[]) })); }
  setItem<Key extends List>(list: Key, index: number, changes: Partial<Listed<Key>>) { this.setList(list, (items) => items.map((item, at) => at === index ? { ...item, ...changes } : item)); }
  moveItem(list: List, index: number, step: number) { this.setList(list, (items) => moved(items, index, step)); }
  add(list: List, name: string) {
    const key = newKey(name, this.config()![list].map((item) => item.key));
    const item = { key, name: name.trim(), isEnabled: true, unlock: 'free' as const, amount: 300 };
    if (list === 'characters') this.setList(list, (items) => [...items, { ...item, animation: 'run' }]);
    else this.setList(list, (items) => [...items, item]);
  }
  /** Leva junto os arquivos: uma vaga sem dono não é aceita ao salvar. */
  remove(list: List, key: string) {
    this.setList(list, (items) => items.filter((item) => item.key !== key));
    this.configure((config) => ({ ...config, assets: Object.fromEntries(Object.entries(config.assets).filter(([slot]) => !(list === 'tracks' ? [`music/${key}`] : [`players/${key}`, `moves/${key}`]).includes(slot))) }));
  }
  isSaved(list: List, key: string): boolean { return this.saved()!.config[list].some((item) => item.key === key); }

  /** Grava a lista inteira, na ordem da tela. Um código desativado guarda o que tinha, para quando voltar. */
  setSupporters(items: GameSupporterSettings[]) {
    const shown = new Set(items.map(({ codeId }) => codeId));
    this.set('supporters', { items: [...items.map(({ codeId, isEnabled, character, animation, message }) => ({ codeId, isEnabled, character, animation, message })), ...this.config()!.supporters.items.filter(({ codeId }) => !shown.has(codeId))] });
  }

  setText(slot: GameTextSlot, text: string) { this.configure((config) => withText(config, slot, text)); }
  setAsset(slot: SlotKey, url: string | null | undefined) { this.configure((config) => withAsset(config, slot, url)); }
  /** A vaga de um personagem ou de uma música que ainda não foi salva só existe aqui. */
  slot(key: string): SlotKey { return this.saved()!.slots.find((slot) => slot.key === key) ?? { key, defaultUrl: null }; }
  url(key: string): string | null { return this.config()?.assets[key] ?? this.slot(key).defaultUrl; }
  readonly sendAudio = (file: File) => this.api.uploadGameAudio(file);

  async save() {
    const [form, saved] = [this.form(), this.saved()];
    if (!form || !saved || this.busy()) return;
    const problem = gameProblem(form);
    if (problem) return toast('warning', problem);
    if (form.isEnabled && !saved.isEnabled && !(await confirmAction('Abrir o jogo para todos?', 'Qualquer pessoa passa a ganhar pontos e a trocar por moedas do FortCards.', 'Abrir', false))) return;
    this.busy.set(true);
    const result = await request(this.api.updateGame(saved.code, form), 'Jogo salvo. Vale nas próximas partidas.');
    this.busy.set(false);
    if (result) this.show(result);
  }
}
