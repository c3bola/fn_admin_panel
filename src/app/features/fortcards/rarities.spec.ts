import { FortcardsRarityStyle } from '../../core/api/generated';
import { sameStyle } from './rarities';

describe('FortCards rarities', () => {
  const style: FortcardsRarityStyle = { name: 'Raro', seal: 'RARO', icon: '🔵', glow: '#4fc0ff', base: '#1767b5', deep: '#0b2f5c', line: '#a8e2ff', backgroundUrl: '/a', frameUrl: '/b', gradientUrl: '/c' };

  it('only counts as changed when a value is different', () => {
    expect(sameStyle(Object.fromEntries(Object.entries(style).reverse()) as unknown as FortcardsRarityStyle, style)).toBe(true);
    expect(sameStyle({ ...style, glow: '#ffffff' }, style)).toBe(false);
  });
});
