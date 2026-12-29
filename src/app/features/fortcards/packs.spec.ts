import { CONTROLS, DEFAULT_PACK, PACKS, packPreviewUrl, valueText } from './packs';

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
    expect([valueText(1500, true), valueText(60, false)]).toEqual(['1,5 s', '60%']);
  });
});
