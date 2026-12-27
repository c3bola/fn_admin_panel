import { FortcardsRarityStyle } from '../../core/api/generated';

export const RARITY_COLORS: { field: 'glow' | 'base' | 'deep' | 'line'; label: string }[] = [
  { field: 'glow', label: 'Luz' }, { field: 'base', label: 'Principal' }, { field: 'deep', label: 'Painel' }, { field: 'line', label: 'Traços' },
];
export const RARITY_ARTS: { field: 'backgroundUrl' | 'gradientUrl' | 'frameUrl'; label: string }[] = [
  { field: 'backgroundUrl', label: 'Fundo' }, { field: 'gradientUrl', label: 'Degradê' }, { field: 'frameUrl', label: 'Moldura' },
];

/** A ordem dos campos não importa: a resposta da API e o formulário podem trazer uma diferente. */
export const sameStyle = (a: FortcardsRarityStyle, b: FortcardsRarityStyle): boolean =>
  (Object.keys(b) as (keyof FortcardsRarityStyle)[]).every((field) => a[field] === b[field]);
