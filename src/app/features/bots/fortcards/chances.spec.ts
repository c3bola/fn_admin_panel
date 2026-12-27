import { FortcardsDrawPack } from '../../../core/api/generated';
import { isChance, percent, realChance } from './chances';

describe('FortCards chances', () => {
  const pack: FortcardsDrawPack = { source: 'itemshop', cards: 10, rarities: [{ rarity: 'Rare', cards: 8, chance: 0 }, { rarity: 'Legendary', cards: 2, chance: 0 }] };

  it('follows the number of cards while every card is equal', () => {
    expect(realChance(pack, 'Rare', 'equal', {})).toBe(80);
  });
  it('shares the part of a rarity that the pack does not have', () => {
    const chances = { Rare: 60, Legendary: 20, Epic: 20 };
    expect(realChance(pack, 'Rare', 'rarity', chances)).toBe(75);
    expect(realChance(pack, 'Epic', 'rarity', chances)).toBeNull();
    expect(realChance(pack, 'Rare', 'rarity', {})).toBe(0);
  });
  it('writes short percentages and refuses what is not a chance', () => {
    expect([percent(12), percent(4.55), percent(0.034)]).toEqual(['12%', '4,6%', '0,03%']);
    expect([isChance(0), isChance(100.1), isChance(null)]).toEqual([true, false, false]);
  });
});
