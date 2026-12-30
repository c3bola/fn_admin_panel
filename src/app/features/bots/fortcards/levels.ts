import { FortcardsAlbumLevelsInput } from '../../../core/api/generated';
import { seasonLabel } from './labels';

/** Um nível como o editor mostra: `value` é em cards no álbum e em porcentagem nas temporadas. */
export interface Step { name: string; value: number }

export const fromAt = (steps: { name: string; at: number }[]): Step[] => steps.map(({ name, at }) => ({ name, value: at }));
export const toAt = (steps: Step[]) => steps.map(({ name, value }) => ({ name, at: value }));
export const fromPercent = (steps: { name: string; percent: number }[]): Step[] => steps.map(({ name, percent }) => ({ name, value: percent }));
export const toPercent = (steps: Step[]) => steps.map(({ name, value }) => ({ name, percent: value }));

/** Tira um nível. O que passa a ser o primeiro começa em zero, para ninguém ficar sem nível. */
export const removeStep = (steps: Step[], index: number): Step[] => steps.filter((_, i) => i !== index).map((step, i) => i ? step : { ...step, value: 0 });

/** Um nível novo no fim, pedindo o mesmo tanto a mais que o último pediu. */
export function addStep(steps: Step[], max: number): Step[] {
  const last = steps.at(-1)?.value ?? 0;
  const gap = last - (steps.at(-2)?.value ?? 0) || 10;
  return [...steps, { name: '', value: Math.min(max, last + gap) }];
}

/** O que impede de salvar uma lista, ou `null`. A API confere de novo. */
export function stepsError(steps: Step[], max: number): string | null {
  if (!steps.length) return 'crie pelo menos um nível.';
  if (steps.some(({ name }) => !name.trim())) return 'dê um nome a cada nível.';
  if (steps.some(({ value }) => !Number.isInteger(value) || value < 0 || value > max)) return `use números inteiros de 0 a ${max.toLocaleString('pt-BR')}.`;
  if (steps[0].value !== 0) return 'o primeiro nível precisa começar em zero.';
  return steps.some(({ value }, index) => index > 0 && value <= steps[index - 1].value) ? 'cada nível precisa pedir mais que o anterior.' : null;
}

export const MAX_CARDS = 100_000;
export const seasonTitle = ({ chapter, season }: { chapter: number; season: string }) => `Capítulo ${chapter} · ${seasonLabel(season)}`;

export function levelsError({ levels, seasons }: FortcardsAlbumLevelsInput): string | null {
  const lists: [string, string | null][] = [
    ['Níveis do álbum', stepsError(fromAt(levels), MAX_CARDS)], ['Níveis por temporada', stepsError(fromPercent(seasons.levels), 100)],
    ...seasons.exceptions.filter((item) => !item.isHidden).map((item): [string, string | null] => [seasonTitle(item), stepsError(fromPercent(item.levels), 100)])];
  const wrong = lists.find(([, error]) => error);
  return wrong ? `${wrong[0]}: ${wrong[1]}` : null;
}
