import { parseTimes, toggled } from './labels';

describe('FortCards', () => {
  it('lê os horários dos cupons e recusa o que não é horário', () => {
    expect(parseTimes('21:15, 9:15;03:15 09:15')).toEqual(['03:15', '09:15', '21:15']);
    expect(parseTimes('  ')).toEqual([]);
    expect(parseTimes('24:00')).toBeNull();
    expect(parseTimes('9h')).toBeNull();
  });

  it('marca e desmarca um card sem mudar a seleção anterior', () => {
    const before = new Set([1]);
    expect([...toggled(before, 2)]).toEqual([1, 2]);
    expect([...toggled(before, 1)]).toEqual([]);
    expect([...before]).toEqual([1]);
  });
});
