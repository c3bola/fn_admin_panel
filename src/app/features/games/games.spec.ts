import { describe, expect, it } from 'vitest';
import { GameConfig, GameInput, GameTextSlot } from '../../core/api/generated';
import { chances, daysFor, draftOrder, duration, gameProblem, groupsOf, namedSlots, withAsset, withText } from './games';

const config = {
  rules: { startSpeed: 330, maxSpeed: 660, secondsToMax: 180, jumpHeight: 150, gapSize: 100, hazardRate: 38, coinRate: 65, coinPoints: 5, pointsPerMetre: 1, elementalEvery: 7,
    elementals: [{ key: 'seta', name: 'Setinha', weight: 3, points: 20, seconds: 8 }, { key: 'rocha', name: 'Rocha', weight: 1, points: 400, seconds: 9 }] },
  characters: [{ key: 'jonesy', name: 'Jonesy', isEnabled: true, unlock: 'free', amount: 300 }, { key: 'demi', name: 'Demi', isEnabled: false, unlock: 'price', amount: 300 }],
  rewards: { scorePerPoint: 50, maxPointsPerRun: 150, maxPointsPerDay: 300, reviewAbove: 0 },
  shop: { isEnabled: true, items: [{ coin: 'coupon', isEnabled: true, amount: 1, price: 150, perDay: 1 }] },
  assets: {},
} as GameConfig;
const input = (changes: Partial<GameConfig> = {}): GameInput => ({ title: 'Corrida', description: '', imageUrl: null, isEnabled: true, config: { ...config, ...changes } });
const slots = [
  { key: 'elementals/seta', group: 'Elementais', label: 'Setinha', kind: 'image', hint: '', defaultUrl: '/uploads/a.webp' },
  { key: 'audio/pulo', group: 'Sons', label: 'Pulo', kind: 'audio', hint: '', defaultUrl: null },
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

  it('mostra a chance de cada elemental pelo peso', () => {
    expect(chances(config)).toEqual([75, 25]);
    expect(chances({ ...config, rules: { ...config.rules, elementals: config.rules.elementals.map((item) => ({ ...item, weight: 0 })) } })).toEqual([0, 0]);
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
    expect(order.characters).toEqual([{ key: 'jonesy', name: 'Jonesy' }]);
    expect(order.rules.elementals[0]).toEqual({ key: 'seta', weight: 3, points: 20, seconds: 8 });
  });

  it('traduz tempo e preço', () => {
    expect([duration(600), duration(7500)]).toEqual(['10 s', '2 min 5 s']);
    expect([daysFor(150, config.rewards), daysFor(450, config.rewards), daysFor(1, { ...config.rewards, maxPointsPerDay: 0 })]).toEqual([0.5, 1.5, Infinity]);
  });
});
