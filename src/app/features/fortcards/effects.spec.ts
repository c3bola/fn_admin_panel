import { newEffect, previewUrl, toggleDesign } from './effects';

describe('FortCards effects', () => {
  it('adds at most three drawings, in the order chosen', () => {
    expect(toggleDesign(['rays'], 'storm')).toEqual(['rays', 'storm']);
    expect(toggleDesign(['rays', 'storm', 'cubes'], 'portal')).toEqual(['rays', 'storm', 'cubes']);
    expect(toggleDesign(['rays', 'storm'], 'rays')).toEqual(['storm']);
  });

  it('sends the draft after the hash, and a new run changes the address', () => {
    const first = previewUrl('https://site', newEffect(), 1);
    const [page, hash] = first.split('#');
    expect(page).toBe('https://site/previa/efeito');
    expect(JSON.parse(decodeURIComponent(hash))).toMatchObject({ designs: ['sparks'], entrance: 'flip', run: 1 });
    expect(previewUrl('https://site', newEffect(), 2)).not.toBe(first);
  });
});
