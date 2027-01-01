import { computed, inject, Injectable, signal } from '@angular/core';
import { GameAssetSlot, GameConfig, GameDetails, GameInput, GameLayer, GameLayoutSlot, GameOffset, GameRulesSettings, GameSprite, GamesService, GameSupporterSettings, GameTextSlot, RenderTemplatesService } from '../../core/api/generated';
import { confirmAction, request, toast } from '../../shared/utils/feedback';
import { assetUrl } from '../../shared/utils/format';
import { GamesMenu } from './games-menu';
import { Control, CONTROLS, draftOrder, gameProblem, inputOf, LayerMotion, motionOf, moved, namedSlots, newKey, newLayer, SCORE_KEYS, SceneSettings, sceneSettings, spriteOf, supporterRows, withAsset, withLayout, withOffset, withSceneSettings, withSize, withText } from './games';
import { Compressed, compressImage, limitOf } from './image-compress';
import { fitSheet, rowsOf } from './sprite-sheet';
import { fitStrip, mirrored } from './sprite-strip';

type SlotKey = Pick<GameAssetSlot, 'key' | 'defaultUrl'> & Partial<Pick<GameAssetSlot, 'sprite' | 'frame'>>;
type List = 'characters' | 'tracks' | 'gliders';
type Listed<Key extends List> = NonNullable<GameConfig[Key]>[number];
const FILES: Record<List, string[]> = { characters: ['players', 'moves'], tracks: ['music'], gliders: ['gliders'] };

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;

/** O jogo que está sendo editado. Uma cópia por visita: as páginas da seção mexem no mesmo rascunho, e um só Salvar grava tudo. */
@Injectable()
export class GameDraft {
  private readonly api = inject(GamesService);
  private readonly media = inject(RenderTemplatesService);
  private readonly menu = inject(GamesMenu);
  readonly saved = signal<GameDetails | null>(null);
  readonly form = signal<GameInput | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  /** A vaga da folha que está sendo ajustada. */
  readonly fitting = signal<string | null>(null);
  readonly config = computed(() => this.form()?.config);
  readonly hasChanges = computed(() => { const [form, saved] = [this.form(), this.saved()]; return Boolean(form && saved && JSON.stringify(form) !== JSON.stringify(inputOf(saved))); });
  /** As vagas de arquivo com os nomes de agora, também os que ainda não foram salvos. */
  readonly slots = computed(() => { const [saved, config] = [this.saved(), this.config()]; return saved && config ? namedSlots(saved.slots, config, saved.textSlots) : []; });
  /** Só muda com os ajustes do jogo: escrever o título não recomeça a prévia. */
  readonly order = computed(() => { const config = this.config(); return config && draftOrder(config, this.saved()!.slots, this.saved()!.textSlots, this.saved()!.layoutSlots); });
  readonly supporters = computed(() => { const [saved, config] = [this.saved(), this.config()]; return saved && config ? supporterRows(saved.supporterCodes, config.supporters.items, config.characters) : []; });

  private code = '';
  async open(code: string) {
    this.code = code;
    this.saved.set(null);
    this.form.set(null);
    this.copiedScene.set(null);
    this.copiedLayer.set(null);
    this.loading.set(true);
    const game = await request(this.api.getGame(code));
    // Quem trocou de jogo enquanto este carregava já espera outro.
    if (this.code !== code) return;
    if (game) this.show(game);
    this.loading.set(false);
  }
  private show(game: GameDetails) { this.saved.set(game); this.form.set(inputOf(game)); }

  /** Depois de uma decisão, só os números: o que está sendo editado fica como está. */
  async refreshStats() {
    const game = await request(this.api.getGame(this.saved()!.code));
    if (game) this.saved.update((saved) => saved && { ...saved, stats: game.stats });
  }

  change(changes: Partial<GameInput>) { this.form.update((form) => form && { ...form, ...changes }); }
  configure(edit: (config: GameConfig) => GameConfig) { this.form.update((form) => form && { ...form, config: edit(form.config) }); }
  set<Key extends 'rules' | 'prizes' | 'effects' | 'supporters' | 'rewards' | 'shop' | 'easy' | 'ranking'>(part: Key, changes: Partial<GameConfig[Key]>) { this.configure((config) => ({ ...config, [part]: { ...config[part], ...changes } })); }

  setRule({ key }: Control, value: number) { this.set('rules', { [key]: value }); }
  resetRules() { const { defaults } = this.saved()!; this.set('rules', Object.fromEntries(CONTROLS.filter(({ key }) => !SCORE_KEYS.includes(key)).map(({ key }) => [key, defaults.rules[key]]))); }
  setElemental(index: number, changes: Partial<GameRulesSettings['elementals'][number]>) { this.set('rules', { elementals: this.config()!.rules.elementals.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setPrize(index: number, changes: Partial<GameConfig['prizes']['items'][number]>) { this.set('prizes', { items: this.config()!.prizes.items.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setOffer(index: number, changes: Partial<GameConfig['shop']['items'][number]>) { this.set('shop', { items: this.config()!.shop.items.map((item, at) => at === index ? { ...item, ...changes } : item) }); }
  setShortName(bot: string, name: string) { const { [bot]: _old, ...others } = this.form()!.telegram ?? {}; this.change({ telegram: name.trim() ? { ...others, [bot]: name.trim() } : others }); }

  private setList<Key extends List>(list: Key, edit: (items: Listed<Key>[]) => Listed<Key>[]) { this.configure((config) => ({ ...config, [list]: edit((config[list] ?? []) as Listed<Key>[]) })); }
  setItem<Key extends List>(list: Key, index: number, changes: Partial<Listed<Key>>) { this.setList(list, (items) => items.map((item, at) => at === index ? { ...item, ...changes } : item)); }
  moveItem(list: List, index: number, step: number) { this.setList(list, (items) => moved(items, index, step)); }
  add(list: List, name: string) {
    const key = newKey(name, (this.config()![list] ?? []).map((item) => item.key));
    const item = { key, name: name.trim(), isEnabled: true, unlock: 'free' as const, amount: 300 };
    if (list === 'characters') this.setList(list, (items) => [...items, { ...item, animation: 'run' }]);
    else this.setList(list, (items) => [...items, item]);
    return key;
  }
  /** Leva junto os arquivos: uma vaga sem dono não é aceita ao salvar. */
  remove(list: List, key: string) {
    this.setList(list, (items) => items.filter((item) => item.key !== key));
    const isGone = ([slot]: [string, unknown]) => FILES[list].some((folder) => slot === `${folder}/${key}`);
    const without = <Value>(from: Record<string, Value> = {}) => Object.fromEntries(Object.entries(from).filter((entry) => !isGone(entry)));
    this.configure((config) => ({ ...config, assets: without(config.assets), sprites: without(config.sprites), sizes: without(config.sizes) }));
  }
  isSaved(list: List, key: string): boolean { return (this.saved()!.config[list] ?? []).some((item) => item.key === key); }

  /** Grava a lista inteira, na ordem da tela. Um código desativado guarda o que tinha, para quando voltar. */
  setSupporters(items: GameSupporterSettings[]) {
    const shown = new Set(items.map(({ codeId }) => codeId));
    this.set('supporters', { items: [...items.map(({ codeId, isEnabled, character, animation, message }) => ({ codeId, isEnabled, character, animation, message })), ...this.config()!.supporters.items.filter(({ codeId }) => !shown.has(codeId))] });
  }

  /** A folha de um personagem. A que chega fora da medida é remontada aqui e enviada de novo: sem isso, ele sairia amassado. */
  async setSheet(slot: SlotKey, url: string | null | undefined) {
    this.setAsset(slot, url);
    if (url) await this.fitSheet(slot, false);
  }
  async fitSheet(slot: SlotKey, isAsked = true) {
    const url = this.url(slot.key);
    if (!url || this.fitting()) return;
    this.fitting.set(slot.key);
    const fitted = await fitSheet(assetUrl(url)!, rowsOf(slot.key));
    if (fitted.file) {
      const asset = await request(this.media.uploadRenderAsset(fitted.file));
      // Trocada de novo durante o ajuste, vale a última.
      if (asset && this.url(slot.key) === url) { this.setAsset(slot, asset.url); toast('success', 'Folha ajustada à medida do jogo. Confira o personagem se mexendo e salve.'); }
    } else if (fitted.problem) toast('warning', fitted.problem);
    else if (isAsked) toast('success', 'Esta folha já está na medida.');
    this.fitting.set(null);
  }

  // Peças fixas ou animadas ---------------------------------------------------------------------------------------

  sprite(slot: SlotKey): GameSprite { return spriteOf(this.config()!, slot); }
  /** O arquivo como foi enviado, para ajustar de novo quando a quantidade de quadros muda. */
  private readonly sources = new Map<string, string>();
  setSprite(slot: SlotKey, changes: Partial<GameSprite>) { this.configure((config) => ({ ...config, sprites: { ...config.sprites, [slot.key]: { ...spriteOf(config, slot), ...changes } } })); }
  /** Outra quantidade de quadros corta a mesma imagem de outro jeito. A que veio com o jogo já está pronta e não muda. */
  async setFrames(slot: SlotKey, frames: number) {
    this.setSprite(slot, { frames });
    if (this.config()!.assets[slot.key]) await this.fitPiece(slot, false);
  }
  async setPiece(slot: SlotKey, url: string | null | undefined) {
    const { frames, fps, size } = this.sprite(slot);
    this.sources.delete(slot.key);
    this.setAsset(slot, url);
    // Sem arquivo próprio, volta também o jeito original de desenhar.
    if (!url) return this.configure((config) => { const { [slot.key]: _old, ...sprites } = config.sprites ?? {}; return { ...config, sprites }; });
    this.setSprite(slot, { frames, fps, size });
    if (url.startsWith('/uploads/')) await this.fitPiece(slot, false);
  }
  async fitPiece(slot: SlotKey, isAsked = true) {
    const url = this.url(slot.key);
    if (!url || this.fitting()) return;
    this.fitting.set(slot.key);
    const source = this.sources.get(slot.key) ?? url;
    const { frames } = this.sprite(slot);
    const fitted = await fitStrip(assetUrl(source)!, frames, isAsked ? null : slot.frame ?? null, /^(gliders\/|ui\/parachute)/.test(slot.key));
    if (fitted.file) {
      const asset = await request(this.media.uploadRenderAsset(fitted.file));
      if (asset && this.url(slot.key) === url) { this.sources.set(slot.key, source); this.setAsset(slot, asset.url); toast('success', frames > 1 ? `Tira ajustada, com ${frames} quadros. Confira na prévia e salve.` : 'Sobras em volta aparadas. Confira e salve.'); }
    } else if (fitted.problem) toast('warning', fitted.problem);
    // De volta ao arquivo enviado, que já serve como está.
    else if (source !== url) this.setAsset(slot, source);
    this.fitting.set(null);
    // Mudou de novo enquanto ajustava: vale a última escolha.
    if (this.url(slot.key) && this.sprite(slot).frames !== frames) await this.fitPiece(slot, false);
  }

  // Camadas do fundo ---------------------------------------------------------------------------------------------

  layers(biome: string): GameLayer[] { return this.config()!.scenes?.[biome] ?? []; }
  private setLayers(biome: string, edit: (layers: GameLayer[]) => GameLayer[]) { this.configure((config) => ({ ...config, scenes: { ...config.scenes, [biome]: edit(config.scenes?.[biome] ?? []) } })); }
  addLayer(biome: string, imageUrl: string) { this.setLayers(biome, (layers) => [...layers, newLayer(`Camada ${layers.length + 1}`, imageUrl, layers.map(({ key }) => key))]); }
  setLayer(biome: string, key: string, changes: Partial<GameLayer>) { this.setLayers(biome, (layers) => layers.map((layer) => layer.key === key ? { ...layer, ...changes } : layer)); }
  moveLayer(biome: string, index: number, step: number) { this.setLayers(biome, (layers) => moved(layers, index, step)); }
  removeLayer(biome: string, key: string) { this.setLayers(biome, (layers) => layers.filter((layer) => layer.key !== key)); }
  /** O que foi copiado, de um cenário inteiro ou de uma camada. Fica enquanto o jogo está aberto. */
  readonly copiedScene = signal<{ biome: string; name: string; settings: SceneSettings } | null>(null);
  readonly copiedLayer = signal<{ key: string; name: string; motion: LayerMotion } | null>(null);
  copyScene(biome: string, name: string) { this.copiedScene.set({ biome, name, settings: sceneSettings(this.config()!, biome, this.slots()) }); toast('success', `Parâmetros de ${name} copiados. Abra outro cenário e cole.`); }
  pasteScene(biome: string) {
    const copied = this.copiedScene();
    if (!copied) return;
    const [from, to] = [copied.settings.layers.length, this.layers(biome).length];
    this.configure((config) => withSceneSettings(config, biome, this.slots(), copied.settings));
    toast('success', from === to ? 'Parâmetros colados. Confira na prévia e salve.' : `Parâmetros colados. Este cenário tem ${to} camadas e o copiado, ${from}: só mudaram as que têm par.`);
  }
  copyLayer(layer: GameLayer) { this.copiedLayer.set({ key: layer.key, name: layer.name, motion: motionOf(layer) }); toast('success', 'Parâmetros da camada copiados. Cole em outra, deste ou de outro cenário.'); }
  pasteLayer(biome: string, key: string) { const copied = this.copiedLayer(); if (copied) { this.setLayer(biome, key, copied.motion); toast('success', 'Parâmetros colados. Confira na prévia e salve.'); } }
  /** Junta a imagem com o espelho dela: as laterais passam a se encaixar, seja qual for o desenho. */
  async mirrorLayer(biome: string, { key, imageUrl }: GameLayer) {
    if (this.fitting()) return;
    this.fitting.set(key);
    const result = await mirrored(assetUrl(imageUrl)!);
    const asset = result.file && await request(this.media.uploadRenderAsset(result.file));
    if (asset) { this.setLayer(biome, key, { imageUrl: asset.url }); toast('success', 'Agora as laterais se encaixam. Confira na prévia e salve.'); } else if (result.problem) toast('warning', result.problem);
    this.fitting.set(null);
  }

  // Peso das imagens ---------------------------------------------------------------------------------------------

  /** Quantas já foram conferidas, enquanto a compactação anda. */
  readonly compressing = signal<{ done: number; total: number } | null>(null);
  /** Todas as imagens enviadas para este jogo, em qualquer página dele. As originais já são leves. */
  private sentImages() {
    const { assets, scenes } = this.config()!;
    const isOwn = (url: string | undefined) => !!url?.startsWith('/uploads/assets/');
    return [
      ...this.slots().filter(({ key, kind }) => kind === 'image' && isOwn(assets[key])).map((slot) => ({
        key: slot.key, url: assets[slot.key], limit: limitOf(slot.key, this.sprite(slot).frames, slot.frame, slot.canResize),
        current: () => this.config()?.assets[slot.key], put: (url: string) => this.setAsset(slot, url) })),
      ...Object.entries(scenes ?? {}).flatMap(([biome, layers]) => layers.filter(({ imageUrl }) => isOwn(imageUrl)).map(({ key, imageUrl }) => ({
        key: `scenes/${biome}/layer-${key}`, url: imageUrl, limit: limitOf(`scenes/${biome}/layer-${key}`),
        current: () => this.layers(biome).find((layer) => layer.key === key)?.imageUrl, put: (url: string) => this.setLayer(biome, key, { imageUrl: url }) }))),
    ];
  }
  /** Converte tudo para WebP. Só muda o rascunho: vale depois de salvar, e os arquivos enviados continuam na biblioteca. */
  async compressImages() {
    if (this.compressing() || this.fitting()) return;
    const images = this.sentImages();
    if (!images.length) return toast('success', 'Este jogo só usa as imagens originais, que já são leves.');
    const code = this.code;
    this.compressing.set({ done: 0, total: images.length });
    let [count, before, after, failed] = [0, 0, 0, 0];
    for (const { key, url, limit, current, put } of images) {
      const result: Compressed = await compressImage(assetUrl(url)!, key.replaceAll('/', '-'), limit).catch(() => ({ before: 0, problem: 'read' as const }));
      if (result.problem === 'browser') { this.compressing.set(null); return toast('warning', 'Este navegador não converte para WebP. Use o Chrome, o Edge ou o Firefox.'); }
      const asset = result.file && await request(this.media.uploadRenderAsset(result.file));
      // Quem abriu outro jogo não espera este.
      if (this.code !== code) return this.compressing.set(null);
      if (result.problem || (result.file && !asset)) failed += 1;
      // Trocada durante a conversão, vale a escolha da pessoa.
      else if (asset && current() === url) { put(asset.url); count += 1; before += result.before; after += asset.sizeBytes; }
      this.compressing.update((state) => state && { ...state, done: state.done + 1 });
    }
    this.compressing.set(null);
    const problem = failed ? ` ${failed} não ${failed === 1 ? 'pôde ser convertida' : 'puderam ser convertidas'}.` : '';
    if (count) toast(failed ? 'warning' : 'success', `${count} ${count === 1 ? 'imagem compactada' : 'imagens compactadas'}: de ${megabytes(before)} para ${megabytes(after)}. Confira e salve.${problem}`);
    else toast(failed ? 'warning' : 'success', failed ? problem.trim() : 'As imagens deste jogo já estão compactadas.');
  }

  size(key: string): number { return this.config()?.sizes?.[key] ?? 100; }
  setSize(key: string, size: number) { this.configure((config) => withSize(config, key, size)); }
  layout({ key, default: usual }: GameLayoutSlot): number { return this.config()?.layout?.[key] ?? usual; }
  setLayout(slot: GameLayoutSlot, value: number) { this.configure((config) => withLayout(config, slot, value)); }
  offset(key: string): GameOffset { return this.config()?.offsets?.[key] ?? { x: 0, y: 0 }; }
  setOffset(key: string, changes: Partial<GameOffset>) { this.configure((config) => withOffset(config, key, { ...this.offset(key), ...changes })); }
  setText(slot: GameTextSlot, text: string) { this.configure((config) => withText(config, slot, text)); }
  setAsset(slot: SlotKey, url: string | null | undefined) { this.configure((config) => withAsset(config, slot, url)); }
  /** A vaga de um personagem ou de uma música que ainda não foi salva só existe aqui. */
  slot(key: string): SlotKey { return this.saved()!.slots.find((slot) => slot.key === key) ?? { key, defaultUrl: null }; }
  url(key: string): string | null { return this.config()?.assets[key] ?? this.slot(key).defaultUrl; }
  readonly sendAudio = (file: File) => this.api.uploadGameAudio(file);

  /** Faz os jogos abertos recarregarem. O que está sendo editado aqui fica como está. */
  async release() {
    const saved = this.saved();
    if (!saved || this.busy()) return;
    const unsaved = this.hasChanges() ? ' As mudanças que você ainda não salvou não vão junto.' : '';
    if (!(await confirmAction('Forçar a atualização?', `Quem está com o jogo aberto recarrega ao terminar a corrida, ou logo, se estiver no menu.${unsaved}`, 'Forçar atualização', false))) return;
    this.busy.set(true);
    const result = await request(this.api.releaseGame(saved.code), 'Pronto. Os jogos abertos atualizam em até um minuto, ou no fim da corrida.');
    this.busy.set(false);
    if (result) this.saved.update((now) => now && { ...now, release: result.release, releasedAt: result.releasedAt });
  }

  async save() {
    const [form, saved] = [this.form(), this.saved()];
    if (!form || !saved || this.busy()) return;
    const problem = gameProblem(form);
    if (problem) return toast('warning', problem);
    if (form.isEnabled && !saved.isEnabled && !(await confirmAction('Abrir o jogo para todos?', 'Qualquer pessoa passa a ganhar pontos e a trocar por moedas do FortCards.', 'Abrir', false))) return;
    this.busy.set(true);
    const result = await request(this.api.updateGame(saved.code, form), 'Jogo salvo. Vale nas próximas partidas.');
    this.busy.set(false);
    if (!result) return;
    this.show(result);
    this.menu.update(result.code, { title: result.title, imageUrl: result.imageUrl, isEnabled: result.isEnabled });
  }
}
