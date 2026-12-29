import { CONTROLS, DEFAULT_PACK, newTier, PACKS, packPreviewUrl, tiersProblem, valueText } from './packs';

const read = (url: string) => JSON.parse(decodeURIComponent(url.split('#')[1]));

describe('FortCards packs', () => {
  it('previews the chosen pack, and the next one at each run when it is random', () => {
    expect(read(packPreviewUrl('https://site', DEFAULT_PACK, 'prism', undefined, 3))).toMatchObject({ design: 'prism', waitMs: 3000, run: 3 });
    expect(PACKS.map((_, run) => read(packPreviewUrl('https://site', DEFAULT_PACK, 'random', undefined, run)).design)).toEqual(PACKS.map(({ code }) => code));
  });

  it('shows the text of the amount drawn', () => {
    const text = (count: number) => { const { bonusText, isMax } = read(packPreviewUrl('https://site', DEFAULT_PACK, 'prism', undefined, 1, count)); return [bonusText, isMax]; };
    expect([text(3), text(6)]).toEqual([['Bônus de cards!', false], ['MÁXIMO bônus!', true]]);
  });

  it('has the default inside the limits and shows the units', () => {
    for (const { key, min, max, step } of CONTROLS) expect(DEFAULT_PACK[key] >= min && DEFAULT_PACK[key] <= max && (DEFAULT_PACK[key] - min) % step === 0).toBe(true);
    expect([valueText(1500, 'time'), valueText(60, 'percent'), valueText(-10, 'position'), valueText(-500, 'offset')]).toEqual(['1,5 s', '60%', '10% acima do centro', '0,5 s antes']);
  });

  it('previews the pack and the text of each amount', () => {
    const tiers = [{ from: 2, to: 3, isMax: false, design: 'orbit', text: 'Boa!' }, { from: 1, to: 1, isMax: true, design: 'waves', text: 'Tudo!' }] as const;
    const show = (count: number) => { const { design, bonusText, isMax } = read(packPreviewUrl('https://site', { ...DEFAULT_PACK, tiers: [...tiers] }, 'prism', undefined, 1, count)); return [design, bonusText, isMax]; };
    expect([show(1), show(3), show(4), show(6)]).toEqual([['prism', '', false], ['orbit', 'Boa!', false], ['prism', 'Bônus de cards!', false], ['waves', 'Tudo!', true]]);
  });

  it('refuses ranges the API would refuse', () => {
    const tier = newTier([]);
    expect([tier.from, newTier([{ ...tier, to: 3 }]).from]).toEqual([1, 4]);
    expect(tiersProblem([tier, { ...tier, from: 2, to: 5 }, { ...tier, isMax: true }])).toBeNull();
    for (const wrong of [[{ ...tier, from: 3, to: 2 }], [{ ...tier, to: 3 }, { ...tier, from: 3, to: 4 }], [{ ...tier, isMax: true }, { ...tier, isMax: true }], [{ ...tier, to: 11 }]]) expect(tiersProblem(wrong)).toBeTruthy();
  });
});
