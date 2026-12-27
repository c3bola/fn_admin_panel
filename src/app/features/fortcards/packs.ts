import { FortcardsEffect, FortcardsPackAnimation, FortcardsPackChoice, FortcardsPackDesign } from '../../core/api/generated';

/** Os pacotinhos que o site sabe desenhar. Um novo precisa existir no site, na API e no contrato. */
export const PACKS: { code: FortcardsPackDesign; label: string }[] = [
  { code: 'classic', label: 'Clássico' }, { code: 'waves', label: 'Ondas' }, { code: 'diagonal', label: 'Diagonal' }, { code: 'prism', label: 'Prisma' }, { code: 'orbit', label: 'Órbita' },
];

export type Timing = 'enterMs' | 'waitMs' | 'shake' | 'sparks' | 'fallMs';
/** Os limites são os do contrato. */
export const CONTROLS: { key: Timing; label: string; min: number; max: number; step: number; isTime: boolean }[] = [
  { key: 'enterMs', label: 'Subida até o centro', min: 300, max: 3000, step: 100, isTime: true },
  { key: 'waitMs', label: 'Espera até rasgar sozinho', min: 500, max: 10000, step: 500, isTime: true },
  { key: 'fallMs', label: 'Queda do pacotinho', min: 300, max: 3000, step: 100, isTime: true },
  { key: 'shake', label: 'Força da sacudida', min: 0, max: 100, step: 5, isTime: false },
  { key: 'sparks', label: 'Pedaços ao rasgar', min: 0, max: 100, step: 5, isTime: false },
];
/** A animação padrão, a mesma que a API usa enquanto nada foi salvo. */
export const DEFAULT_PACK: FortcardsPackAnimation = { isEnabled: true, couponDesign: 'random', starDesign: 'random', enterMs: 900, waitMs: 3000, shake: 60, sparks: 60, fallMs: 900 };

export const valueText = (value: number, isTime: boolean): string => isTime ? `${(value / 1000).toLocaleString('pt-BR')} s` : `${value}%`;

/** No “Sorteado”, cada prévia mostra o pacotinho seguinte. `run` muda o endereço, então a mesma animação toca de novo. */
export function packPreviewUrl(site: string, { enterMs, waitMs, shake, sparks, fallMs }: FortcardsPackAnimation, choice: FortcardsPackChoice, effect: FortcardsEffect | undefined, run: number): string {
  const design = choice === 'random' ? PACKS[run % PACKS.length].code : choice;
  return `${site}/previa/pacote#${encodeURIComponent(JSON.stringify({ design, enterMs, waitMs, shake, sparks, fallMs, effect, run }))}`;
}
