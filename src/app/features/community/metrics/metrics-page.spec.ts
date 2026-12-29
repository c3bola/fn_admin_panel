import { comparison, hourGrid } from './metrics-page';

describe('métricas dos grupos', () => {
  it('monta a semana inteira e mede cada hora contra a mais movimentada', () => {
    const grid = hourGrid([{ weekday: 1, hour: 21, messages: 10 }, { weekday: 7, hour: 0, messages: 5 }]);
    expect(grid.length).toBe(7);
    expect(grid.every((line) => line.cells.length === 24)).toBe(true);
    expect(grid[0].cells[21]).toEqual({ hour: 21, messages: 10, level: 1 });
    expect(grid[6]).toMatchObject({ weekday: 'Domingo' });
    expect(grid[6].cells[0].level).toBe(0.5);
    expect(hourGrid([])[0].cells[0].level).toBe(0);
  });

  it('só compara com um período anterior que foi contado', () => {
    expect(comparison(150, 100)).toBe('+50% contra o período anterior');
    expect(comparison(50, 100)).toBe('-50% contra o período anterior');
    expect(comparison(100, 100)).toBe('igual ao período anterior');
    expect(comparison(10, null)).toBe('');
    expect(comparison(10, 0)).toBe('nenhuma no período anterior');
  });
});
