import { GameAssetSlot, GameCharacterUnlock, GameConfig, GameDetails, GameInput, GameReplay, GameReviewItem, GameRewardSettings, GameRules, GameRulesSettings, GameRunStatus, GameTextSlot } from '../../core/api/generated';

type NumberKey = Exclude<keyof GameRulesSettings, 'elementals'>;
export interface Control { key: NumberKey; label: string; hint: string; min: number; max: number; step: number; unit: string }
/** Os limites são os do contrato. */
export const CONTROLS: Control[] = [
  { key: 'startSpeed', label: 'Velocidade no começo', hint: 'A do original é 330.', min: 200, max: 700, step: 10, unit: 'px/s' },
  { key: 'maxSpeed', label: 'Velocidade máxima', hint: 'Acima de 750 fica difícil enxergar o próximo buraco no celular.', min: 200, max: 1000, step: 10, unit: 'px/s' },
  { key: 'secondsToMax', label: 'Tempo até a velocidade máxima', hint: 'Quanto menor, mais rápido o jogo aperta.', min: 10, max: 900, step: 10, unit: 's' },
  { key: 'jumpHeight', label: 'Altura do pulo', hint: 'O personagem tem 88 px.', min: 110, max: 220, step: 5, unit: 'px' },
  { key: 'gapSize', label: 'Tamanho dos buracos', hint: 'O espaço entre as plataformas. Nunca passa do que um pulo simples alcança.', min: 40, max: 160, step: 5, unit: '%' },
  { key: 'hazardRate', label: 'Obstáculos', hint: 'Chance de cada espaço livre receber um.', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'coinRate', label: 'Moedas', hint: 'Chance de cada plataforma receber moedas.', min: 0, max: 100, step: 5, unit: '%' },
  { key: 'coinPoints', label: 'Placar por moeda', hint: 'As moedas da corrida só contam no placar.', min: 0, max: 100, step: 1, unit: '' },
  { key: 'pointsPerMetre', label: 'Placar por metro', hint: '', min: 0, max: 20, step: 0.5, unit: '' },
  { key: 'elementalEvery', label: 'Tempo entre elementais', hint: 'Em média.', min: 2, max: 60, step: 1, unit: 's' },
];
/** Como a pessoa consegue um personagem. */
export const UNLOCKS: { value: GameCharacterUnlock; label: string }[] = [{ value: 'free', label: 'Grátis' }, { value: 'total', label: 'Ao juntar pontos' }, { value: 'price', label: 'Comprado com pontos' }];
/** O que o BotFather aceita como nome curto. */
const SHORT_NAME = /^[A-Za-z0-9_]{3,30}$/;
export const COINS: Record<string, string> = { coupon: 'Cupons', star: 'Estrelas', vbuck: 'V-Bucks' };
export const RUN_STATUS: Record<GameRunStatus, { label: string; badge: string }> = {
  review: { label: 'Esperando você', badge: 'bg-amber-500/10 text-amber-400' }, rejected: { label: 'Recusada', badge: 'bg-red-500/10 text-red-400' }, approved: { label: 'Aprovada', badge: 'bg-green-500/10 text-green-400' },
};
/** Prova é o que não pode ter acontecido; suspeita pode ter explicação. */
export const REASONS: Record<GameReviewItem['reason'], { label: string; isProof: boolean }> = {
  score: { label: 'Placar alterado', isProof: true }, desync: { label: 'Partida impossível', isProof: true }, speed: { label: 'Jogo acelerado', isProof: true }, history: { label: 'Voltou no tempo', isProof: true },
  robotic: { label: 'Parece um robô', isProof: false }, slow: { label: 'Câmera lenta', isProof: false }, pauses: { label: 'Pausas demais', isProof: false }, gaps: { label: 'Sem acompanhamento', isProof: false }, high: { label: 'Placar muito alto', isProof: false },
};

export const inputOf = ({ title, description, imageUrl, isEnabled, config, defaults, bots }: GameDetails): GameInput => ({ title, description, imageUrl: imageUrl === defaults.imageUrl ? null : imageUrl, isEnabled, config,
  telegram: Object.fromEntries(bots.flatMap(({ id, shortName }) => shortName ? [[id, shortName]] : [])) });

/** Chance de cada elemental, em %, na mesma ordem. */
export function chances(config: GameConfig): number[] {
  const total = config.rules.elementals.reduce((sum, { weight }) => sum + weight, 0);
  return config.rules.elementals.map(({ weight }) => total ? Math.round(weight / total * 1000) / 10 : 0);
}

/** O que impede de salvar, ou nulo. As regras finas são da API. */
export function gameProblem({ title, config, telegram }: GameInput): string | null {
  const { rules, characters, shop, rewards } = config;
  if (!title.trim()) return 'Dê um título ao jogo.';
  for (const { key, label, min } of CONTROLS) if (!(rules[key] >= min)) return `${label}: use um número a partir de ${min}.`;
  if (rules.maxSpeed < rules.startSpeed) return 'A velocidade máxima não pode ser menor que a do começo.';
  if (rules.elementals.some(({ name }) => !name.trim()) || characters.some(({ name }) => !name.trim())) return 'Todo elemental e personagem precisa de um nome.';
  if (!characters.some(({ isEnabled }) => isEnabled)) return 'Deixe pelo menos um personagem ligado.';
  if (!characters.some(({ isEnabled, unlock }) => isEnabled && unlock === 'free')) return 'Deixe pelo menos um personagem ligado e grátis: é com ele que todos começam.';
  if (characters.some(({ unlock, amount }) => unlock !== 'free' && !(amount >= 1))) return 'Diga quantos pontos cada personagem bloqueado pede.';
  if (Object.values(telegram ?? {}).some((name) => !SHORT_NAME.test(name))) return 'O nome curto do jogo tem de 3 a 30 letras, números ou _, igual ao do BotFather.';
  if (!(rewards.scorePerPoint >= 1)) return 'O placar por ponto precisa ser 1 ou mais.';
  if (shop.items.some(({ amount, price, perDay }) => !(amount >= 1 && price >= 1 && perDay >= 1))) return 'Na loja, quantidade, preço e trocas por dia começam em 1.';
  return null;
}

/** Dias de jogo no limite para pagar uma troca. */
export const daysFor = (price: number, { maxPointsPerDay }: GameRewardSettings): number => maxPointsPerDay ? Math.ceil(price / maxPointsPerDay * 10) / 10 : Infinity;

export interface SlotGroup<Slot> { name: string; slots: Slot[] }
export function groupsOf<Slot extends { group: string }>(slots: Slot[]): SlotGroup<Slot>[] {
  const names = [...new Set(slots.map(({ group }) => group))];
  return names.map((name) => ({ name, slots: slots.filter(({ group }) => group === name) }));
}
/** As vagas levam o nome que o elemental, o personagem ou o cenário tem hoje. */
export function namedSlots(slots: GameAssetSlot[], config: GameConfig, texts: GameTextSlot[]): GameAssetSlot[] {
  const names = new Map<string, string>([...config.rules.elementals.map(({ key, name }) => [`elementals/${key}`, name] as const), ...config.characters.map(({ key, name }) => [`players/${key}`, name] as const)]);
  return slots.map((slot) => {
    const biome = /^scenes\/(\w+)\//.exec(slot.key)?.[1];
    const text = biome && texts.find(({ key }) => key === `biome.${biome}`);
    return { ...slot, label: names.get(slot.key) ?? slot.label, group: text ? slot.group.replace(text.defaultText, textOf(config, text)) : slot.group };
  });
}

export const textOf = ({ texts }: GameConfig, { key, defaultText }: GameTextSlot): string => texts?.[key]?.trim() || defaultText;
/** Troca um texto. Em branco, ou igual ao original, volta ao original. */
export function withText(config: GameConfig, { key, defaultText }: GameTextSlot, text: string): GameConfig {
  const { [key]: _old, ...texts } = config.texts ?? {};
  return { ...config, texts: text.trim() && text !== defaultText ? { ...texts, [key]: text } : texts };
}

/** Troca um arquivo. Nulo volta ao original. */
export function withAsset(config: GameConfig, { key, defaultUrl }: GameAssetSlot, url: string | null | undefined): GameConfig {
  const { [key]: _old, ...assets } = config.assets;
  return { ...config, assets: url && url !== defaultUrl ? { ...assets, [key]: url } : assets };
}

/** O que a página de prévia do Elementário recebe por mensagem. */
export interface PreviewOrder { type: 'elementario:jogo'; rules: GameRules; elementals?: { key: string; name: string }[]; characters?: { key: string; name: string }[]; assets?: Record<string, string>; texts?: Record<string, string>; replay?: GameReplay }
export function draftOrder(config: GameConfig, slots: GameAssetSlot[], texts: GameTextSlot[]): PreviewOrder {
  const { elementals, ...numbers } = config.rules;
  return {
    type: 'elementario:jogo', rules: { ...numbers, elementals: elementals.map(({ key, weight, points, seconds }) => ({ key, weight, points, seconds })) },
    elementals: elementals.map(({ key, name }) => ({ key, name })), characters: config.characters.filter(({ isEnabled }) => isEnabled).map(({ key, name }) => ({ key, name })),
    assets: Object.fromEntries(slots.flatMap(({ key, defaultUrl }) => { const url = config.assets[key] ?? defaultUrl; return url ? [[key, url]] : []; })),
    texts: Object.fromEntries(texts.map((slot) => [slot.key, textOf(config, slot)])),
  };
}
export const replayOrder = (replay: GameReplay): PreviewOrder => ({ type: 'elementario:jogo', rules: replay.rules, replay });

/** `2 min 5 s` a partir de instantes de 1/60 s. */
export function duration(ticks: number): string {
  const seconds = Math.round(ticks / 60);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}
