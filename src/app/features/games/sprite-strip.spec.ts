import { describe, expect, it } from 'vitest';
import { isSeamless, planStrip } from './sprite-strip';

const blank = (width: number, height: number) => new Uint8ClampedArray(width * height * 4);
function fill(pixels: Uint8ClampedArray, width: number, [left, top, wide, tall]: number[], color = 255) {
  for (let y = top; y < top + tall; y += 1) for (let x = left; x < left + wide; x += 1) pixels.set([color, color, color, 255], (y * width + x) * 4);
}

describe('tira de uma peça', () => {
  it('acha os quadros de uma fila centralizada numa imagem larga, com os pés no meio', () => {
    const pixels = blank(600, 300);
    // Fora do centro da divisa, como a IA entrega, e com uma fumaça só de um lado do 3º quadro.
    [10, 108, 206, 304, 402, 500].forEach((left) => fill(pixels, 600, [left, 140, 60, 40]));
    fill(pixels, 600, [270, 130, 20, 20]);
    const plan = planStrip(pixels, 600, 300, 6);
    if (typeof plan === 'string') throw new Error(plan);
    expect([plan.top, plan.bottom]).toEqual([130, 180]);
    expect(plan.frames.map(({ middle }) => middle)).toEqual([40, 138, 236, 334, 432, 530]);
    expect(plan.half).toBe(54);
  });

  it('com um quadro, apara as sobras', () => {
    const pixels = blank(100, 100);
    fill(pixels, 100, [20, 30, 40, 50]);
    expect(planStrip(pixels, 100, 100, 1)).toEqual({ top: 30, bottom: 80, half: 20, frames: [{ left: 20, right: 60, middle: 40 }] });
  });

  it('no que fica pendurado, o meio é o do peso, e não o da ponta que desce', () => {
    const pixels = blank(100, 100);
    fill(pixels, 100, [20, 20, 60, 20]);
    fill(pixels, 100, [76, 40, 4, 10]);
    const middles = [false, true].map((isHung) => { const plan = planStrip(pixels, 100, 100, 1, isHung); return typeof plan === 'string' ? plan : plan.frames[0].middle; });
    expect(middles).toEqual([78, 50]);
  });

  it('diz o que falta', () => {
    const pixels = blank(100, 50);
    fill(pixels, 100, [5, 5, 30, 30]);
    expect(planStrip(pixels, 100, 50, 2)).toContain('2º quadro');
    expect(planStrip(blank(10, 10).fill(255), 10, 10, 1)).toContain('transparente');
    expect(planStrip(blank(10, 10), 10, 10, 1)).toContain('vazia');
  });
});

it('percebe quando as laterais de um fundo não se encaixam', () => {
  const ramp = blank(100, 10);
  for (let x = 0; x < 100; x += 1) fill(ramp, 100, [x, 0, 1, 10], x * 2);
  const wave = blank(100, 10);
  for (let x = 0; x < 100; x += 1) fill(wave, 100, [x, 0, 1, 10], 128 + Math.sin(x / 100 * Math.PI * 2) * 100);
  expect([isSeamless(ramp, 100, 10), isSeamless(wave, 100, 10)]).toEqual([false, true]);
});
