import { FcRarity, FortcardsDrawMode, FortcardsDrawPack } from '../../../core/api/generated';

export type Chances = Record<string, number>;
export const PACK_LABELS: Record<FortcardsDrawPack['source'], string> = { itemshop: 'Loja', battlepass: 'Passe' };

/** A chance real de uma raridade no pacotinho, com o que está na tela. `null` quando o pacotinho não tem cards dela. */
export function realChance(pack: FortcardsDrawPack, rarity: FcRarity, mode: FortcardsDrawMode, chances: Chances): number | null {
  const weight = (item: { rarity: FcRarity; cards: number }) => (mode === 'equal' ? item.cards : chances[item.rarity] || 0);
  const own = pack.rarities.find((item) => item.rarity === rarity);
  if (!own) return null;
  const total = pack.rarities.reduce((sum, item) => sum + weight(item), 0);
  return total ? (weight(own) / total) * 100 : 0;
}

/** Duas casas só quando fazem falta: `12`, `4,5`, `0,03`. */
export const percent = (value: number): string => `${value.toLocaleString('pt-BR', { maximumFractionDigits: value && value < 1 ? 2 : 1 })}%`;
export const isChance = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 100;
