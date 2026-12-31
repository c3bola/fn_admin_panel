import { limitOf, shrunk } from './image-compress';

describe('compactar imagens do jogo', () => {
  it('reduz só o que passa da medida, na mesma proporção', () => {
    expect(shrunk({ width: 2400, height: 1500 }, limitOf('players/jonesy'))).toEqual({ width: 1200, height: 750 });
    expect(shrunk({ width: 1200, height: 750 }, limitOf('players/jonesy'))).toEqual({ width: 1200, height: 750 });
    expect(shrunk({ width: 300, height: 100 }, limitOf('elementals/seta'))).toEqual({ width: 300, height: 100 });
    expect(shrunk({ width: 6000, height: 3000 }, limitOf('scenes/gelo/layer-x-a'))).toEqual({ width: 2880, height: 1440 });
  });

  it('os quadros de uma tira continuam com a mesma largura', () => {
    const { width } = shrunk({ width: 5003, height: 900 }, limitOf('scenes/gelo/spring', 6, { width: 200, height: 160 }));
    expect(width % 6).toBe(0);
    expect(width).toBeLessThanOrEqual(1200);
  });

  it('botões e molduras não mudam de medida', () => {
    expect(limitOf('ui/button-green')).toBeNull();
    expect(shrunk({ width: 1024, height: 1024 }, limitOf('ui/coin', 1, null, true))).toEqual({ width: 256, height: 256 });
    expect(shrunk({ width: 3000, height: 900 }, null)).toEqual({ width: 3000, height: 900 });
  });
});
