import { describe, expect, it } from 'vitest';
import { CHANCE_FIELDS, CHANCE_MODES, chanceNumber, modeLabel, toLocalInput } from './chances';

describe('chances dos sorteios', () => {
  it('todo modo tem nome e os seus campos', () => {
    expect(CHANCE_MODES.map(({ mode }) => mode).sort()).toEqual(Object.keys(CHANCE_FIELDS).sort());
    expect(modeLabel(undefined)).toBe('Regra anterior');
  });

  it('mantém o número digitado dentro dos limites', () => {
    const [growth, max] = CHANCE_FIELDS.balanced;
    expect([chanceNumber(growth, '300'), chanceNumber(growth, -1), chanceNumber(max, 2.555)]).toEqual([200, 0, 2.56]);
    expect(chanceNumber(CHANCE_FIELDS.rotation[0], 6.4)).toBe(6);
    expect([chanceNumber(growth, ''), chanceNumber(growth, null), chanceNumber(growth, 'abc')]).toEqual([null, null, null]);
  });

  it('a data volta ao campo sem mudar de hora', () => {
    expect(new Date(toLocalInput('2026-12-31T23:00:00.000Z')).toISOString()).toBe('2026-12-31T23:00:00.000Z');
    expect(toLocalInput(null)).toBe('');
  });
});
