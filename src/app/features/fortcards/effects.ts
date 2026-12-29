import { FortcardsEffect, FortcardsEffectDesign, FortcardsEffectEntrance, FortcardsEffectInput, FortcardsEffectMoment } from '../../core/api/generated';

/** Os desenhos que o site sabe pintar. Um novo precisa existir no site, na API e no contrato. */
export const DESIGNS: { code: FortcardsEffectDesign; label: string }[] = [
  { code: 'sparks', label: 'Faíscas' }, { code: 'confetti', label: 'Confete' }, { code: 'starfall', label: 'Estrelas cadentes' }, { code: 'blizzard', label: 'Nevasca' },
  { code: 'inferno', label: 'Fogo' }, { code: 'storm', label: 'Raios' }, { code: 'portal', label: 'Portal' }, { code: 'shockwave', label: 'Ondas de choque' },
  { code: 'rays', label: 'Feixes de luz' }, { code: 'hologram', label: 'Holograma' }, { code: 'cubes', label: 'Cubos' }, { code: 'fireworks', label: 'Fogos de artifício' },
  { code: 'supernova', label: 'Supernova' }, { code: 'vortex', label: 'Vórtice' }, { code: 'goldrain', label: 'Chuva de ouro' },
];
export const ENTRANCES: { code: FortcardsEffectEntrance; label: string }[] = [
  { code: 'none', label: 'Parado' }, { code: 'flip', label: 'Vira' }, { code: 'zoom', label: 'Cresce' }, { code: 'drop', label: 'Cai do alto' },
  { code: 'spin', label: 'Gira rápido' }, { code: 'rise', label: 'Sobe de baixo' }, { code: 'glitch', label: 'Montado por linhas' }, { code: 'burst', label: 'Explode na tela' },
];
export const GROUPS: { code: FortcardsEffectMoment['group']; label: string }[] = [
  { code: 'receive', label: 'Ao receber um card' }, { code: 'rarity', label: 'Por raridade, num card novo' }, { code: 'evolution', label: 'Evolução' },
];
export const MAX_DESIGNS = 3;
export const MAX_COLORS = 5;

export const newEffect = (): FortcardsEffectInput => ({ name: '', description: '', designs: ['sparks'], colors: ['#00e1e6', '#00ffb4'], intensity: 60, durationMs: 3000, entrance: 'flip', hasShake: false, hasFlash: false, suspenseMs: 0, isActive: true });

/** Só o que se edita: a API recusa os campos de leitura em alguns casos e o formulário não os usa. */
export const editable = ({ name, description, designs, colors, intensity, durationMs, entrance, hasShake, hasFlash, suspenseMs = 0, isActive }: FortcardsEffect): FortcardsEffectInput =>
  ({ name, description, designs: [...designs], colors: [...colors], intensity, durationMs, entrance, hasShake, hasFlash, suspenseMs, isActive });

/** A ordem importa: o primeiro é pintado por baixo. O último marcado além do limite não entra. */
export const toggleDesign = (designs: FortcardsEffectDesign[], code: FortcardsEffectDesign): FortcardsEffectDesign[] =>
  designs.includes(code) ? designs.filter((item) => item !== code) : designs.length < MAX_DESIGNS ? [...designs, code] : designs;

/** `run` muda o endereço, então o mesmo efeito toca de novo. O trecho depois do `#` não recarrega a página do site. */
export const previewUrl = (site: string, { designs, colors, intensity, durationMs, entrance, hasShake, hasFlash, suspenseMs }: FortcardsEffectInput, run: number): string =>
  `${site}/previa/efeito#${encodeURIComponent(JSON.stringify({ designs, colors, intensity, durationMs, entrance, hasShake, hasFlash, suspenseMs, run }))}`;
