import { FortcardsEffect, FortcardsPackAnimation, FortcardsPackChoice, FortcardsPackDesign, FortcardsPackLayout, FortcardsPackTier } from '../../core/api/generated';

/** Os pacotinhos que o site sabe desenhar. Um novo precisa existir no site, na API e no contrato. */
export const PACKS: { code: FortcardsPackDesign; label: string }[] = [
  { code: 'classic', label: 'Clássico' }, { code: 'waves', label: 'Ondas' }, { code: 'diagonal', label: 'Diagonal' }, { code: 'prism', label: 'Prisma' }, { code: 'orbit', label: 'Órbita' },
];

/** Como os cards aparecem quando o pacotinho traz mais de um. */
export const LAYOUTS: { code: FortcardsPackLayout; label: string }[] = [
  { code: 'side', label: 'Todos juntos, lado a lado' }, { code: 'fan', label: 'Todos juntos, em leque' }, { code: 'single', label: 'Um de cada vez' },
];

export type Timing = 'enterMs' | 'riseMs' | 'waitMs' | 'shake' | 'sparks' | 'fallMs' | 'packSize' | 'packY' | 'sinkY' | 'cardRise' | 'cardSpread' | 'leaveMs';
/** `position` conta a partir do centro da tela; `offset`, a partir do momento em que os cards terminam de sair. */
type Unit = 'time' | 'percent' | 'position' | 'offset';
/** Os limites são os do contrato. */
export const CONTROLS: { group: 'motion' | 'place'; key: Timing; label: string; min: number; max: number; step: number; unit: Unit; hint?: string }[] = [
  { group: 'motion', key: 'enterMs', label: 'Subida até o centro', min: 300, max: 3000, step: 100, unit: 'time' },
  { group: 'motion', key: 'waitMs', label: 'Espera até rasgar sozinho', min: 500, max: 10000, step: 500, unit: 'time' },
  { group: 'motion', key: 'riseMs', label: 'Cards saindo do pacotinho', min: 0, max: 3000, step: 100, unit: 'time' },
  { group: 'motion', key: 'fallMs', label: 'Queda do pacotinho', min: 300, max: 3000, step: 100, unit: 'time' },
  { group: 'motion', key: 'shake', label: 'Força da sacudida', min: 0, max: 100, step: 5, unit: 'percent' },
  { group: 'motion', key: 'sparks', label: 'Pedaços ao rasgar', min: 0, max: 100, step: 5, unit: 'percent' },
  { group: 'place', key: 'packSize', label: 'Tamanho do pacotinho', min: 40, max: 150, step: 5, unit: 'percent' },
  { group: 'place', key: 'packY', label: 'Altura em que ele para', min: -40, max: 40, step: 1, unit: 'position' },
  { group: 'place', key: 'sinkY', label: 'Quanto ele desce ao rasgar', min: 0, max: 60, step: 1, unit: 'percent', hint: 'Abre espaço para os cards em cima dele.' },
  { group: 'place', key: 'leaveMs', label: 'Quando ele sai da tela', min: -3000, max: 5000, step: 100, unit: 'offset', hint: 'Antes do fim, ele sai enquanto os cards ainda aparecem.' },
  { group: 'place', key: 'cardRise', label: 'Altura a que os cards sobem', min: 30, max: 100, step: 5, unit: 'percent', hint: 'Diminua para os cards ficarem mais perto do pacotinho.' },
  { group: 'place', key: 'cardSpread', label: 'Abertura dos cards', min: 0, max: 200, step: 5, unit: 'percent' },
];
/** A animação padrão, a mesma que a API usa enquanto nada foi salvo. */
export const DEFAULT_PACK: Required<FortcardsPackAnimation> = { isEnabled: true, couponDesign: 'random', starDesign: 'random', enterMs: 900, waitMs: 3000, shake: 60, sparks: 60, fallMs: 900, riseMs: 1200, layout: 'side', bonusText: 'Bônus de cards!', maxBonusText: 'MÁXIMO bônus!',
  packSize: 100, packY: 0, sinkY: 18, cardRise: 100, cardSpread: 100, leaveMs: 0, tiers: [] };

const seconds = (value: number) => `${(value / 1000).toLocaleString('pt-BR')} s`;
export function valueText(value: number, unit: Unit): string {
  if (unit === 'time') return seconds(value);
  if (unit === 'position') return value === 0 ? 'no centro' : `${Math.abs(value)}% ${value < 0 ? 'acima' : 'abaixo'} do centro`;
  if (unit === 'offset') return value === 0 ? 'assim que os cards saem' : `${seconds(Math.abs(value))} ${value < 0 ? 'antes' : 'depois'}`;
  return `${value}%`;
}

/** O que a prévia mostra: um card, alguns ou o máximo do intervalo. */
const MAX_PREVIEW = 6;
export const DELIVERIES = Array.from({ length: MAX_PREVIEW }, (_, index) => index + 1).map((count) => ({ count, label: count === 1 ? '1 card' : count === MAX_PREVIEW ? `${count} cards (máximo)` : `${count} cards` }));

export const MAX_CARDS = 10;
export const MAX_TIERS = 11;
export const newTier = (tiers: readonly FortcardsPackTier[]): FortcardsPackTier => {
  const from = Math.min(MAX_CARDS, Math.max(0, ...tiers.filter((tier) => !tier.isMax).map((tier) => tier.to)) + 1);
  return { from, to: from, isMax: false, design: 'coin', text: '' };
};
/** O que impede de salvar, como a API confere. */
export function tiersProblem(tiers: readonly FortcardsPackTier[]): string | null {
  const ranges = tiers.filter((tier) => !tier.isMax).sort((a, b) => a.from - b.from);
  if (ranges.some(({ from, to }) => ![from, to].every((value) => Number.isInteger(value) && value >= 1 && value <= MAX_CARDS))) return `Use de 1 a ${MAX_CARDS} cards em cada faixa.`;
  if (ranges.some(({ from, to }) => from > to)) return 'Numa das faixas, o mínimo de cards passa do máximo.';
  if (tiers.length - ranges.length > 1) return 'Só uma faixa pode ser a do máximo.';
  return ranges.some((tier, index) => index > 0 && tier.from <= ranges[index - 1].to) ? 'Duas faixas valem para a mesma quantidade de cards.' : null;
}
/** A faixa desta quantidade, na mesma ordem da API (`packTier`): primeiro a do máximo, depois a primeira em que ela cabe. */
export const tierOf = (tiers: readonly FortcardsPackTier[], count: number, isMax: boolean): FortcardsPackTier | undefined =>
  (isMax ? tiers.find((tier) => tier.isMax) : undefined) ?? tiers.find((tier) => !tier.isMax && count >= tier.from && count <= tier.to);

/** No “Sorteado”, cada prévia mostra o pacotinho seguinte. `run` muda o endereço, então a mesma animação toca de novo. */
export function packPreviewUrl(site: string, animation: FortcardsPackAnimation, choice: FortcardsPackChoice, effect: FortcardsEffect | undefined, run: number, count = 1): string {
  const { layout, bonusText, maxBonusText, tiers } = animation;
  const isTop = count >= MAX_PREVIEW;
  const tier = tierOf(tiers ?? [], count, isTop);
  const wanted = tier && tier.design !== 'coin' ? tier.design : choice;
  const design = wanted === 'random' ? PACKS[run % PACKS.length].code : wanted;
  const isMax = tier ? tier.isMax : isTop;
  const text = tier ? tier.text : count < 2 ? '' : isMax ? maxBonusText : bonusText;
  const timing = Object.fromEntries(CONTROLS.map(({ key }) => [key, animation[key]]));
  return `${site}/previa/pacote#${encodeURIComponent(JSON.stringify({ design, ...timing, layout, count, isMax, bonusText: text, effect, run }))}`;
}
