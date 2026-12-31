import { LucideDices as Dices, LucideIconInput, LucideRefreshCw as RefreshCw, LucideScale as Scale } from '@lucide/angular';
import { GiveawayChancePerson, GiveawayChances } from '../../../../core/api/generated';

export type ChanceMode = GiveawayChances['mode'];

export const CHANCE_MODES: { mode: ChanceMode; label: string; icon: LucideIconInput; hint: string }[] = [
  { mode: 'balanced', label: 'Equilibrado', icon: Scale, hint: 'A chance cresce a cada participação sem ganhar, quem está chegando começa com um bônus e quem ganhou há pouco descansa. Ninguém tem vitória garantida, mas ninguém fica esquecido.' },
  { mode: 'rotation', label: 'Rodízio', icon: RefreshCw, hint: 'Ganha primeiro quem ganhou menos vezes no período. Todos ganham uma vez antes de alguém repetir.' },
  { mode: 'random', label: '100% aleatório', icon: Dices, hint: 'Todos têm exatamente a mesma chance, sem olhar o que aconteceu antes.' },
];
export const modeLabel = (chances?: GiveawayChances): string => CHANCE_MODES.find((item) => item.mode === chances?.mode)?.label ?? 'Regra anterior';

export type ChanceNumber = Exclude<keyof GiveawayChances, 'mode'>;
export interface ChanceField { key: ChanceNumber; label: string; hint: string; min: number; max: number; step: number }
/** Os números de cada modo. Os limites são os do contrato. */
export const CHANCE_FIELDS: Record<ChanceMode, ChanceField[]> = {
  random: [],
  balanced: [
    { key: 'growthPercent', label: 'Cresce a cada vez sem ganhar (%)', hint: 'Com 25, depois de 4 participações sem ganhar a chance vale 2×.', min: 0, max: 200, step: 5 },
    { key: 'maxWeight', label: 'Até no máximo (vezes)', hint: 'O teto evita que uma pessoa fique com quase toda a chance.', min: 1, max: 10, step: 0.5 },
    { key: 'newcomerWeight', label: 'Bônus de estreia (vezes)', hint: 'A chance de quem ainda não ganhou, nas primeiras participações.', min: 1, max: 10, step: 0.1 },
    { key: 'newcomerDraws', label: 'O bônus vale por (participações)', hint: 'Zero desliga o bônus.', min: 0, max: 24, step: 1 },
    { key: 'restDraws', label: 'Quem ganhou descansa por (sorteios)', hint: 'Zero desliga o descanso.', min: 0, max: 24, step: 1 },
    { key: 'restPercent', label: 'Chance durante o descanso (%)', hint: 'Zero deixa a pessoa de fora enquanto houver mais alguém para ganhar.', min: 0, max: 100, step: 5 },
  ],
  rotation: [{ key: 'rotationMonths', label: 'Contar as vitórias dos últimos (meses)', hint: 'Uma vitória mais antiga que isso deixa de contar.', min: 1, max: 60, step: 1 }],
};

/** Valor digitado dentro dos limites do campo. Nulo quando não é um número. */
export function chanceNumber({ min, max, step }: ChanceField, value: unknown): number | null {
  const number = value === '' || value === null || value === undefined ? NaN : Number(value);
  if (!Number.isFinite(number)) return null;
  const bounded = Math.max(min, Math.min(max, number));
  return step === 1 ? Math.round(bounded) : Math.round(bounded * 100) / 100;
}

export const REASONS: Record<GiveawayChancePerson['reason'], { label: string; color: string }> = {
  equal: { label: 'Mesma chance', color: 'bg-gray-500/10 text-gray-400' },
  base: { label: 'Chance normal', color: 'bg-gray-500/10 text-gray-400' },
  newcomer: { label: 'Bônus de estreia', color: 'bg-green-500/10 text-green-400' },
  waiting: { label: 'Esperando a vez', color: 'bg-purple-500/10 text-purple-400' },
  resting: { label: 'Ganhou há pouco', color: 'bg-yellow-500/10 text-yellow-500' },
  first: { label: 'Primeiro da vez', color: 'bg-green-500/10 text-green-400' },
  later: { label: 'Depois dos outros', color: 'bg-yellow-500/10 text-yellow-500' },
  not_subscriber: { label: 'Sem assinatura: não concorre', color: 'bg-red-500/10 text-red-400' },
};

/** `2026-12-31T23:00:00Z` no formato do campo de data e hora, no horário de quem está usando. */
export function toLocalInput(date: string | null): string {
  if (!date) return '';
  const value = new Date(date);
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
