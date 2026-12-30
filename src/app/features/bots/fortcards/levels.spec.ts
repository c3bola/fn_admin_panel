import { addStep, levelsError, removeStep, stepsError } from './levels';

const steps = [{ name: 'A', value: 0 }, { name: 'B', value: 10 }, { name: 'C', value: 25 }];

describe('níveis do álbum', () => {
  it('aceita uma lista crescente que começa em zero', () => expect(stepsError(steps, 100)).toBeNull());
  it('recusa lista vazia, sem nome, fora do limite, sem o zero ou que não cresce', () => {
    for (const wrong of [[], [{ name: ' ', value: 0 }], [{ name: 'A', value: 0 }, { name: 'B', value: 101 }], [{ name: 'A', value: 5 }], [{ name: 'A', value: 0 }, { name: 'B', value: 0 }], [{ name: 'A', value: 0 }, { name: 'B', value: NaN }]])
      expect(stepsError(wrong, 100)).not.toBeNull();
  });
  it('ao tirar o primeiro, o seguinte passa a começar em zero', () => expect(removeStep(steps, 0)).toEqual([{ name: 'B', value: 0 }, { name: 'C', value: 25 }]));
  it('o nível novo segue o passo do último, sem passar do limite', () => {
    expect(addStep(steps, 100).at(-1)!.value).toBe(40);
    expect(addStep(steps, 30).at(-1)!.value).toBe(30);
  });
  it('diz qual temporada está errada e ignora as que não têm nível', () => {
    const season = (isHidden: boolean) => ({ isEnabled: true, showCollection: true, levels: [{ name: 'A', at: 0 }],
      seasons: { isEnabled: true, levels: [{ name: 'A', percent: 0 }], exceptions: [{ chapter: 2, season: '3', isHidden, levels: [] }] } });
    expect(levelsError(season(true))).toBeNull();
    expect(levelsError(season(false))).toContain('Capítulo 2 · Temporada 3');
  });
});
