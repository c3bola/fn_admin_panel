import { amountText, chosenCards, infoOf, KINDS } from './issues';

describe('FortCards issues', () => {
  it('names what is counted in each kind', () => {
    expect(amountText({ kind: 'extra', coin: null, amount: 1 })).toBe('1 cópia');
    expect(amountText({ kind: 'overspent', coin: 'coupon', amount: 3 })).toBe('3 cupons');
    expect(amountText({ kind: 'trades', coin: null, amount: 4 })).toBe('4 trocas');
    expect(KINDS.filter((kind) => !kind.apply)).toEqual([infoOf('trades')]);
  });

  it('never sends more copies than the issue has', () => {
    const cards = [{ cardId: 1, name: 'A', imageUrl: null, amount: 3 }, { cardId: 2, name: 'B', imageUrl: null, amount: 1 }, { cardId: 3, name: 'C', imageUrl: null, amount: 2 }];
    expect(chosenCards(cards, new Map([[1, 9], [2, 0]]))).toEqual([{ cardId: 1, amount: 3 }, { cardId: 3, amount: 2 }]);
  });
});
