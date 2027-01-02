import { describe, expect, it } from 'vitest';
import { GameConfig, GameInput, GameTextSlot } from '../../core/api/generated';
import { gamePage, gamePaths, gameRoute, pageOfTab } from './game-pages';
import { chances, CONTROLS, daysFor, draftOrder, duration, EASY_CONTROLS, gameProblem, groupKey, groupLabel, groupOfKey, groupsOf, hasDailyLimit, isOwnKey, mostOf, moved, namedSlots, newKey, peopleIn, orientationOf, platformOf, readingText, replayOrder, sceneSettings, scheduleDays, scheduleText, SCORE_KEYS, secretText, scoreNotes, spriteOf, supporterRows, withAsset, withLayout, withOffset, withSceneSettings, withSize, withText } from './games';

const config = {
  rules: { startSpeed: 330, maxSpeed: 660, secondsToMax: 180, jumpHeight: 150, gapSize: 100, hazardRate: 38, coinRate: 65, coinPoints: 5, pointsPerMetre: 1, elementalEvery: 7, stageMetres: 200, difficulty: 100, speedGrowth: 3, stageBonus: 50,
    elementals: [{ key: 'seta', name: 'Setinha', weight: 3, points: 20, seconds: 8 }, { key: 'rocha', name: 'Rocha', weight: 1, points: 400, seconds: 9 }] },
  characters: [{ key: 'jonesy', name: 'Jonesy', isEnabled: true, unlock: 'free', amount: 300, animation: 'run' }, { key: 'demi', name: 'Demi', isEnabled: false, unlock: 'price', amount: 300, animation: 'idle' }],
  tracks: [], supporters: { inFooter: true, hasScreen: true, items: [{ codeId: 7, isEnabled: true, character: 'demi', animation: 'spin', message: 'Oi' }] },
  prizes: { isEnabled: true, items: [{ key: 'coupon', isEnabled: true, chance: 10, amount: 1, perDay: 1 }, { key: 'star', isEnabled: false, chance: 4, amount: 1, perDay: 1 }] },
  effects: { particles: 100, shake: 0, flash: 100, bursts: true, trails: true, speedLines: true, confetti: true, vibration: true },
  rewards: { scorePerPoint: 50, maxPointsPerRun: 150, maxPointsPerDay: 300, reviewAbove: 0 },
  shop: { isEnabled: true, items: [{ coin: 'coupon', isEnabled: true, amount: 1, price: 150, perDay: 1 }] },
  assets: {},
} as GameConfig;
const input = (changes: Partial<GameConfig> = {}): GameInput => ({ title: 'Corrida', description: '', imageUrl: null, isEnabled: true, config: { ...config, ...changes } });
const slots = [
  { key: 'elementals/seta', group: 'Elementais', label: 'Setinha', kind: 'image', hint: '', defaultUrl: '/uploads/a.webp', sprite: null, frame: null, canResize: true },
  { key: 'audio/pulo', group: 'Sons', label: 'Pulo', kind: 'audio', hint: '', defaultUrl: null, sprite: null, frame: null, canResize: true },
] as const;

const texts: GameTextSlot[] = [
  { key: 'menu.play', group: 'Menu', label: 'Botão de jogar', hint: '', defaultText: 'Jogar', maxLength: 20, isOptional: false },
  { key: 'biome.gelo', group: 'Corrida', label: '3º cenário', hint: '', defaultText: 'Gelo', maxLength: 30, isOptional: false },
];

describe('jogos', () => {
  it('guarda só os textos trocados, e os arquivos levam os nomes de agora', () => {
    const changed = withText(config, texts[0], 'Correr');
    expect(changed.texts).toEqual({ 'menu.play': 'Correr' });
    expect([withText(changed, texts[0], ' ').texts, withText(changed, texts[0], 'Jogar').texts]).toEqual([{}, {}]);
    expect(draftOrder(changed, [], texts).texts).toEqual({ 'menu.play': 'Correr', 'biome.gelo': 'Gelo' });
    const renamed = withText({ ...config, rules: { ...config.rules, elementals: [{ ...config.rules.elementals[0], name: 'Flecha' }] } }, texts[1], 'Neve');
    const scene = { ...slots[0], key: 'scenes/gelo/background', group: 'Cenário: Gelo', label: 'Fundo' };
    expect(namedSlots([slots[0], scene], renamed, texts).map(({ group, label }) => [group, label])).toEqual([['Elementais', 'Flecha'], ['Cenário: Neve', 'Fundo']]);
  });

  it('manda para a prévia as camadas ligadas e como cada peça é desenhada', () => {
    const spring = { ...slots[0], key: 'scenes/gelo/spring', sprite: { frames: 6, fps: 12, size: 120 } };
    const layer = { key: 'x-a', name: 'Montanhas', imageUrl: '/uploads/m.webp', isEnabled: true, speed: 20, drift: 0, rise: 0, sway: 0, height: 100, bottom: 0, gap: 0, opacity: 100 };
    const order = draftOrder({ ...config, scenes: { gelo: [layer, { ...layer, key: 'x-b', isEnabled: false }] } }, [spring], []);
    expect([order.assets?.['scenes/gelo/layer-x-a'], order.assets?.['scenes/gelo/layer-x-b'], order.scenes?.['gelo'].length]).toEqual(['/uploads/m.webp', undefined, 1]);
    expect(order.scenes?.['gelo'][0]).toMatchObject({ asset: 'scenes/gelo/layer-x-a', speed: 20 });
    expect([order.sprites?.['scenes/gelo/spring'].frames, spriteOf({ assets: { 'scenes/gelo/spring': '/uploads/b.png' } }, spring).frames]).toEqual([6, 1]);
    expect(gameProblem(input({ gliders: [{ key: 'x-a', name: 'Asa', isEnabled: true, unlock: 'free', amount: 1 }] }))).toContain('Asa');
  });

  it('tem um personagem secreto só, sem preço, e a subida na ordem certa', () => {
    const secret = { ...config.characters[1], isEnabled: true, unlock: 'secret' as const, amount: 0, hint: 'Procure no alto.' };
    expect(gameProblem(input({ characters: [config.characters[0], secret] }))).toBeNull();
    expect(gameProblem(input({ characters: [config.characters[0], secret, { ...secret, key: 'x-b' }] }))).toContain('segredo');
    expect(gameProblem(input({ rules: { ...config.rules, climbLeave: 195 } }))).toContain('10 metros');
    expect(draftOrder({ ...config, characters: [secret] }, [], []).characters?.[0]).toMatchObject({ unlock: 'secret', hint: 'Procure no alto.' });
    // O segredo não fala de um código de apoiador: todo mundo o veria.
    expect(supporterRows([{ id: 9, code: 'X', ownerName: 'X' }], [], [secret, config.characters[0]])[0].character).toBe('jonesy');
    expect(CONTROLS.filter(({ group }) => group === 'Segredo').map(({ key }) => key)).toEqual(['climbGates', 'climbSpeed', 'climbRush', 'climbMeet', 'climbThrow', 'climbLeave', 'climbMetres', 'climbEvery', 'climbFall', 'climbSide']);
  });

  it('mostra a chance de cada elemental pelo peso', () => {
    expect(chances(config)).toEqual([75, 25]);
    expect(chances({ ...config, rules: { ...config.rules, elementals: config.rules.elementals.map((item) => ({ ...item, weight: 0 })) } })).toEqual([0, 0]);
  });

  it('oferece os ajustes da sequência, da palavra e da invasão, e aceita os jogos salvos antes deles', () => {
    expect(groupsOf(CONTROLS).map(({ name }) => name)).toEqual(expect.arrayContaining(['Sequência e estilo', 'Palavra FORTCARDS', 'Invasão', 'Itens de velocidade']));
    // Um número que a API aceita e o painel não mostra só mudaria pelo banco.
    expect(CONTROLS.map(({ key }) => key)).toEqual(expect.arrayContaining(['playerSize', 'multiplierMax', 'letterGrowth', 'rivalSeconds', 'trainingRivals', 'overtakeBonus', 'invasionBonus', 'entryReach', 'entryRate', 'entryMax', 'entryTotal', 'countSeconds', 'arenaSpeed', 'gearEvery', 'gearPower', 'gearSeconds']));
    expect([gameProblem(input()), gameProblem(input({ rules: { ...config.rules, letterEvery: 0, rivalSeconds: 0 } }))]).toEqual([null, null]);
    expect(gameProblem(input({ rules: { ...config.rules, comboMax: 0 } }))).toContain('Sequência máxima');
    const replay = { seed: 1, rules: draftOrder(config, [], []).rules, inputs: [], ticks: 9, engineRevision: 7, rivals: [{ seed: 2, path: [1, 2], isDead: true }] };
    expect(replayOrder(replay).replay?.rivals).toHaveLength(1);
  });

  it('a central de pontos reúne o que dá placar, com o máximo de cada coisa', () => {
    expect(SCORE_KEYS.every((key) => CONTROLS.some((control) => control.key === key))).toBe(true);
    const rules = { comboMax: 2, multiplierMax: 5 };
    expect([mostOf(2, 'all', rules), mostOf(1, 'power', rules), mostOf(2, 'combo', rules), mostOf(20, null, rules)]).toEqual([10, 6, 4, 20]);
    expect([mostOf(1, 'power', { ...rules, distanceMax: 2 }), mostOf(1, 'power', { ...rules, bananaPower: 1, rochaPower: 1.5 })]).toEqual([2, 1.5]);
    expect([hasDailyLimit({ maxPointsPerRun: 150, maxPointsPerDay: 100000 }), hasDailyLimit({ maxPointsPerRun: 150, maxPointsPerDay: 600 })]).toEqual([false, true]);
  });

  it('diz onde e em que aparelho a partida foi jogada', () => {
    expect(platformOf({ origin: 'telegram', device: 'desktop' }).label).toBe('No computador, no Telegram');
    expect(platformOf({ origin: 'site', device: 'mobile' }).label).toBe('No celular, no site');
    expect(platformOf({ origin: 'site', device: null }).label).toBe('Aparelho não registrado, no site');
  });

  it('mostra como a tela do celular estava, e destaca a deitada', () => {
    expect([orientationOf({ device: 'mobile', orientation: 'landscape' })?.isOdd, orientationOf({ device: 'mobile', orientation: 'mixed' })?.isOdd, orientationOf({ device: 'mobile', orientation: 'portrait' })?.isOdd]).toEqual([true, true, false]);
    expect(orientationOf({ device: null, orientation: null })?.label).toContain('não registrada');
    expect(orientationOf({ device: 'desktop', orientation: 'landscape' })).toBeNull();
  });

  it('explica o que impede de salvar', () => {
    expect(gameProblem(input())).toBeNull();
    expect(gameProblem({ ...input(), title: ' ' })).toContain('título');
    expect(gameProblem(input({ rules: { ...config.rules, maxSpeed: 300 } }))).toContain('velocidade máxima');
    expect(gameProblem(input({ characters: config.characters.map((item) => ({ ...item, isEnabled: false })) }))).toContain('personagem');
    const [jonesy, demi] = config.characters;
    expect(gameProblem(input({ characters: [{ ...jonesy, unlock: 'total' }, demi] }))).toContain('grátis');
    expect(gameProblem(input({ characters: [jonesy, { ...demi, amount: 0 }] }))).toContain('pontos');
    expect(gameProblem({ ...input(), telegram: { fortme: 'nome com espaço' } })).toContain('BotFather');
    expect(gameProblem({ ...input(), telegram: { fortme: 'infinito' } })).toBeNull();
    const footer = (rotateMinutes: number) => gameProblem(input({ supporters: { ...config.supporters, footerMode: 'rotate', rotateMinutes } }));
    expect([footer(5), footer(1.5), footer(0)]).toEqual([null, expect.stringContaining('minutos'), expect.stringContaining('minutos')]);
    expect(gameProblem(input({ shop: { isEnabled: true, items: [{ ...config.shop.items[0], price: 0 }] } }))).toContain('loja');
  });

  it('guarda só os arquivos trocados, e remover volta ao original', () => {
    const changed = withAsset(config, slots[0], '/uploads/b.webp');
    expect(changed.assets).toEqual({ 'elementals/seta': '/uploads/b.webp' });
    expect(withAsset(changed, slots[0], null).assets).toEqual({});
    expect(withAsset(changed, slots[0], '/uploads/a.webp').assets).toEqual({});
    expect(groupsOf([...slots]).map(({ name }) => name)).toEqual(['Elementais', 'Sons']);
  });

  it('manda à prévia o rascunho, só com os personagens ligados e as vagas preenchidas', () => {
    const order = draftOrder(withAsset(config, slots[0], '/uploads/b.webp'), [...slots], texts);
    expect(order.assets).toEqual({ 'elementals/seta': '/uploads/b.webp' });
    expect(order.characters).toEqual([{ key: 'jonesy', name: 'Jonesy', animation: 'run', unlock: 'free', amount: 300, hint: '' }]);
    expect([order.rules.prizes, order.effects?.shake]).toEqual([[10, 0], 0]);
    expect(order.rules.elementals[0]).toEqual({ key: 'seta', weight: 3, points: 20, seconds: 8 });
  });

  it('cria chaves aceitas pela API, sem repetir, e pede os arquivos do que é novo', () => {
    const key = newKey('Peixoto Çã!', []);
    expect([key, newKey('Peixoto ca', [key]), newKey('!!!', [])]).toEqual(['x-peixoto-ca', 'x-peixoto-ca-2', 'x-novo']);
    expect(newKey('a'.repeat(60), [newKey('a'.repeat(60), [])])).toMatch(/^[a-z0-9-]{1,30}$/);
    expect([isOwnKey(key), isOwnKey('jonesy')]).toEqual([true, false]);
    const added = { ...config.characters[0], key, name: 'Peixoto' };
    expect(gameProblem(input({ characters: [...config.characters, added] }))).toContain('Peixoto');
    expect(gameProblem(input({ characters: [...config.characters, added], assets: { [`players/${key}`]: '/uploads/p.webp' } }))).toBeNull();
    expect(gameProblem(input({ tracks: [{ key: 'x-rock', name: 'Rock', isEnabled: true, unlock: 'free', amount: 300 }] }))).toContain('Rock');
    expect(gameProblem(input({ prizes: { isEnabled: true, items: [{ ...config.prizes.items[0], chance: 120 }] } }))).toContain('prêmios');
  });

  it('reordena, e mostra todo código de apoiador ativo', () => {
    expect([moved([1, 2, 3], 2, -1), moved([1, 2, 3], 0, -1)]).toEqual([[1, 3, 2], [1, 2, 3]]);
    const rows = supporterRows([{ id: 3, code: 'NOVO', ownerName: 'Ana' }, { id: 7, code: 'FNBR', ownerName: 'Bia' }], config.supporters.items, config.characters);
    expect(rows.map(({ code, character, message }) => [code, character, message])).toEqual([['FNBR', 'demi', 'Oi'], ['NOVO', 'jonesy', '']]);
  });

  it('os endereços antigos abrem a página certa', () => {
    expect([gameRoute('corrida'), gameRoute('infinito'), gameRoute('outro')]).toEqual(['/jogos/infinito/corrida', '/jogos/infinito/visao-geral', '/jogos/outro/visao-geral']);
    expect([gamePaths('/jogos/:code/:page')[0], gamePaths('/vip')]).toEqual(['/jogos/infinito/visao-geral', ['/vip']]);
    expect([pageOfTab('files'), pageOfTab('runs'), pageOfTab(undefined), gamePage('nada').id]).toEqual(['arquivos', 'partidas', 'visao-geral', 'visao-geral']);
  });

  it('o grupo vai no endereço e volta dele, também com número negativo', () => {
    const place = { botId: 'fortme', chatInstance: '-4815162342' };
    expect([groupOfKey(groupKey(place)), groupOfKey(''), groupOfKey('123')]).toEqual([place, null, null]);
    expect([['none', 1], ['daily', 1], ['weekly', 1], ['weekly', 7], ['biweekly', 1], ['monthly', 5]].map(([frequency, day]) => scheduleText({ frequency, day, hour: 9 } as never))).toEqual([
      'nunca zera sozinho', 'todo dia, às 09:00', 'toda segunda-feira, às 09:00', 'todo domingo, às 09:00', 'nos dias 1 e 16 de cada mês, às 09:00', 'no dia 5 de cada mês, às 09:00']);
    const near = { gates: 2, neededGates: 3, height: null, neededHeight: 200 };
    expect([secretText({ ...near, outcome: 'gates' }), secretText({ ...near, gates: 3, height: 140, outcome: 'climbed' }), secretText({ ...near, outcome: 'found' })]).toEqual(['2 de 3 portais', 'Subiu 140 de 200 m', 'Achou o segredo']);
    expect([scheduleDays('biweekly').at(-1), scheduleDays('monthly').length]).toEqual([{ day: 13, label: '13 e 28' }, 28]);
    expect([groupLabel({ name: 'FNBR', chatId: '-100' }), groupLabel({ name: null, chatId: '-100' })]).toEqual(['FNBR', 'Grupo -100']);
  });

  it('o modo fácil tem os próprios números, e aceita vários IDs de uma vez', () => {
    expect(peopleIn(' 123, @ana;@ana\n456 ')).toEqual(['123', '@ana', '456']);
    expect(EASY_CONTROLS.every(({ label, max, min }) => label && max > min)).toBe(true);
    const rules = Object.fromEntries(EASY_CONTROLS.map(({ key, min }) => [key, min])) as unknown as NonNullable<GameConfig['easy']>['rules'];
    expect(gameProblem(input({ easy: { hasRewards: false, inRanking: false, rules: { ...rules, startSpeed: 400, maxSpeed: 300 } } }))).toContain('modo fácil');
  });

  it('só o que o navegador alterou é sinal de trapaça', () => {
    const run = { score: 6731, claimedScore: 12686, fullScore: null, originalScore: null };
    expect(scoreNotes(run)).toEqual([{ text: 'o navegador disse 12.686', isLie: true }]);
    expect(scoreNotes({ ...run, originalScore: 12686 })).toEqual([{ text: 'corrigido por nós, antes era 12.686', isLie: false }]);
    expect(scoreNotes({ ...run, score: 1268, fullScore: 12686 })).toEqual([{ text: 'pontos reduzidos, a pessoa fez 12.686', isLie: false }]);
    expect(scoreNotes({ ...run, score: 0, fullScore: 12686, isEasy: true })).toEqual([{ text: 'fora dos rankings, a pessoa fez 12.686', isLie: false }]);
    expect(scoreNotes({ ...run, claimedScore: 6731 })).toEqual([]);
    expect(readingText({ runs: 3, jumps: 48, sameLead: 52, touches: 90, sameHold: 8 })).toBe('52% dos 48 pulos à mesma distância do perigo e 8% dos 90 toques com a mesma duração, somando 3 partidas');
    expect(readingText({ runs: 1, jumps: 0, sameLead: null, touches: 0, sameHold: null })).toBe('sem pulos para medir');
  });

  it('traduz tempo e preço', () => {
    expect([duration(600), duration(7500)]).toEqual(['10 s', '2 min 5 s']);
    expect(gameProblem(input({ rewards: { ...config.rewards, reducedRate: 2 } }))).toContain('0 a 1');
    expect([daysFor(150, config.rewards), daysFor(450, config.rewards), daysFor(1, { ...config.rewards, maxPointsPerDay: 0 })]).toEqual([0.5, 1.5, Infinity]);
  });

  it('o tamanho só fica guardado quando difere, e vai na prévia', () => {
    const bigger = withSize(config, 'ui/coin', 150);
    expect(bigger.sizes).toEqual({ 'ui/coin': 150 });
    expect(draftOrder(bigger, [], []).sizes).toEqual({ 'ui/coin': 150 });
    expect(withSize(bigger, 'ui/coin', 100).sizes).toEqual({});
  });

  it('uma proporção só fica guardada quando difere do original, e a prévia recebe todas', () => {
    const slot = { key: 'foot-bottom', group: 'Rodapé do menu', label: 'Distância', hint: '', unit: 'px' as const, default: 0, min: 0, max: 80, step: 1 };
    const moved = withLayout(config, slot, 12);
    expect([moved.layout, withLayout(moved, slot, 0).layout]).toEqual([{ 'foot-bottom': 12 }, {}]);
    expect([draftOrder(moved, [], [], [slot]).layout, draftOrder(config, [], [], [slot]).layout]).toEqual([{ 'foot-bottom': 12 }, { 'foot-bottom': 0 }]);
  });

  it('os parâmetros de um cenário vão para outro, sem as imagens nem os quadros', () => {
    const layer = (key: string, speed: number) => ({ key, name: key, imageUrl: `/uploads/${key}.webp`, isEnabled: true, speed, drift: 0, rise: 0, sway: 0, height: 100, bottom: 0, gap: 0, opacity: 100 });
    const pieces = ['floresta', 'gelo'].map((biome) => ({ key: `scenes/${biome}/spring`, sprite: { frames: 6, fps: 12, size: 100 } }));
    const from = { ...config, scenes: { floresta: [layer('a', 40)], gelo: [layer('b', 5), layer('c', 7)] }, sprites: { 'scenes/floresta/spring': { frames: 6, fps: 20, size: 150 }, 'scenes/gelo/spring': { frames: 4, fps: 8, size: 90 } } };
    const pasted = withSceneSettings(from, 'gelo', pieces, sceneSettings(from, 'floresta', pieces));
    expect(pasted.scenes!['gelo']).toEqual([{ ...layer('b', 5), speed: 40 }, layer('c', 7)]);
    expect(pasted.sprites!['scenes/gelo/spring']).toEqual({ frames: 4, fps: 20, size: 150 });
    expect(pasted.scenes!['floresta']).toEqual(from.scenes.floresta);
    // Um cenário sem camadas continua com o fundo do jogo.
    expect(withSceneSettings(config, 'gelo', pieces, sceneSettings(from, 'floresta', pieces)).scenes).toEqual(config.scenes);
  });

  it('a posição do efeito só fica guardada fora do centro, e vai na prévia', () => {
    const moved = withOffset(config, 'effects/seta', { x: 10, y: -5 });
    expect(draftOrder(moved, [], []).offsets).toEqual({ 'effects/seta': { x: 10, y: -5 } });
    expect(withOffset(moved, 'effects/seta', { x: 0, y: 0 }).offsets).toEqual({});
  });
});
