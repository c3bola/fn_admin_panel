import { describe, expect, it } from 'vitest';
import { CELL, isFitted, isSheet, planSheet, rowsOf } from './sprite-sheet';

/** Uma folha larga, como a que a IA entrega: um retângulo de pé em cada quadro. `skip` deixa um quadro vazio. */
function wideSheet(rows: number, skip = -1, body = 40) {
  const [width, height] = [600, rows * 60];
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < 6 * rows; index += 1) {
    if (index === skip) continue;
    const [left, top] = [index % 6 * 100 + 30 + index % 3, Math.floor(index / 6) * 60 + 10];
    for (let y = top; y < top + body; y += 1) for (let x = left; x < left + 20; x += 1) pixels[(y * width + x) * 4 + 3] = 255;
  }
  return { pixels, width, height };
}

describe('folha do personagem', () => {
  it('reconhece a medida certa, também no dobro', () => {
    expect([isFitted(1200, 750, 3), isFitted(2400, 1500, 3), isFitted(1200, 1250, 5), isFitted(1344, 756, 5), isFitted(1152, 864, 3)]).toEqual([true, true, true, false, false]);
    expect([rowsOf('moves/jonesy'), rowsOf('players/jonesy'), isSheet('elementals/seta')]).toEqual([[6, 5], [3], false]);
  });

  it('remonta uma folha larga sem amassar, com os pés na linha e o corpo no meio', () => {
    const { pixels, width, height } = wideSheet(5);
    const plan = planSheet(pixels, width, height, 5);
    if (typeof plan === 'string') throw new Error(plan);
    expect(plan.frames).toHaveLength(30);
    plan.frames.forEach(({ width: wide, height: tall, toX, toY, toWidth, toHeight }, index) => {
      expect(toWidth / toHeight).toBeCloseTo(wide / tall);
      expect(toHeight).toBeCloseTo(200);
      expect(toY + toHeight).toBeCloseTo((Math.floor(index / 6) + 1) * CELL.height - 4);
      expect(Math.abs(toX + toWidth / 2 - (index % 6 * CELL.width + CELL.width / 2))).toBeLessThan(4);
    });
  });

  it('explica quando não dá para ajustar', () => {
    const lacking = wideSheet(3, 7);
    expect(planSheet(lacking.pixels, lacking.width, lacking.height, 3)).toContain('falta 1 quadro');
    expect(planSheet(new Uint8ClampedArray(600 * 180 * 4).fill(255), 600, 180, 3)).toContain('transparente');
    const joined = wideSheet(3, -1, 60);
    expect(planSheet(joined.pixels, joined.width, joined.height, 3)).toContain('encostam');
  });
});
