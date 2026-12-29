import { ALBUM_TEMPLATE, CardCanvas, compactPath, CUSTOM_PROPERTIES, imageFieldsFor, slotGrid, textFieldsFor, fitArt, fromTemplate, imageBox, imageFitOf, placeArt, visibleArea, raritiesFor, resizePlan, showsFor, toTemplate } from './card-canvas';

const ASSET = 'asset://0b6f1f0e-3c1c-4a57-9d0c-2f3f1f0a1b2c';
const sample = async () => 'data:image/png;base64,AA==';

describe('card canvas', () => {
  it('keeps the card of a slot and centers the new ones on the album page', () => {
    expect(CUSTOM_PROPERTIES).toEqual(expect.arrayContaining(['cardCode', 'maxLines']));
    expect(textFieldsFor(ALBUM_TEMPLATE).map((field) => field.value)).toContain('page.story');
    expect(imageFieldsFor(ALBUM_TEMPLATE)).toEqual([]);
    const size = { width: 1800, height: 1200 };
    expect(slotGrid(1, size, 220)).toEqual([{ left: 900, top: 600 }]);
    const grid = slotGrid(7, size, 220);
    expect(grid[0].left + grid[4].left).toBe(1800);
    expect(grid[0].top + grid[5].top).toBe(1200);
  });


  it('saves no sample art and no address the API would refuse', () => {
    const saved = toTemplate({ objects: [
      { type: 'Image', bindField: 'elemental.sprite', src: 'data:image/png;base64,AA==' },
      { type: 'Image', src: 'http://localhost/uploads/assets/x', assetReference: ASSET },
      { type: 'Image', src: 'blob:sem-arquivo' },
      { type: 'Group', objects: [{ type: 'Image', bindField: 'elemental.sprite', src: 'data:x' }] },
      { type: 'Textbox', text: 'Oi' },
    ] });
    expect(saved.objects).toEqual([
      { type: 'Image', bindField: 'elemental.sprite', src: '' },
      { type: 'Image', src: ASSET },
      { type: 'Group', objects: [{ type: 'Image', bindField: 'elemental.sprite', src: '' }] },
      { type: 'Textbox', text: 'Oi' },
    ]);
  });

  it('reopens a saved template and saves it again without changes', async () => {
    const template: CardCanvas = { objects: [
      { type: 'Image', customType: 'dynamic_image', bindField: 'elemental.sprite', src: '', left: 300, top: 400, width: 400, height: 300, scaleX: 1, scaleY: 1, cropX: 0, cropY: 0 },
      { type: 'Image', src: ASSET, left: 10, top: 20, scaleX: 0.5, scaleY: 0.5 },
    ] };
    const opened = await fromTemplate(template, sample);
    expect(opened.objects![0].src).toBe(await sample());
    expect(opened.objects![1].src).toMatch(/\/uploads\/assets\/0b6f1f0e-/);
    const saved = toTemplate(opened);
    expect(saved.objects![0]).toEqual(template.objects![0]);
    expect(saved.objects![1]).toMatchObject(template.objects![1]);
  });

  it('turns the scale of a bound image into box size and gives the background the whole card', async () => {
    const opened = await fromTemplate({ objects: [
      { type: 'Image', bindField: 'elemental.sprite', width: 200, height: 100, scaleX: 2, scaleY: 3 },
      { type: 'Image', bindField: 'elemental.background', customType: 'background_layer', width: 50, height: 50 },
    ] }, sample);
    expect(opened.objects![0]).toMatchObject({ width: 400, height: 300, scaleX: 1, scaleY: 1 });
    expect(opened.objects![1]).toMatchObject({ width: 600, height: 900, left: 300, top: 450 });
    expect(imageFitOf({ customType: 'background_layer' })).toBe('cover');
  });

  it('keeps the own box of a bound layer whatever the fit: only the background uses the card', () => {
    for (const imageFit of ['cover', 'contain', 'stretch', 'original'] as const) {
      expect(imageBox({ type: 'Image', bindField: 'combo.pickaxe', imageFit, width: 100, height: 80, scaleX: 2, scaleY: 1 }))
        .toMatchObject({ width: 200, height: 80, scaleX: 1, scaleY: 1 });
    }
    expect(imageBox({ type: 'Image', customType: 'background_layer', width: 10, height: 10 })).toMatchObject({ width: 600, height: 900 });
  });

  it('fits the visible part of the art inside the box, cropping what overflows', () => {
    const box = { width: 200, height: 200 };
    const art = { x: 450, y: 450, width: 100, height: 50 };
    expect(fitArt('livre', box, art)).toEqual({ source: art, target: { x: 0, y: 50, width: 200, height: 100 } });
    expect(fitArt('cover', box, art)).toEqual({ source: { x: 475, y: 450, width: 50, height: 50 }, target: { x: 0, y: 0, width: 200, height: 200 } });
    expect(fitArt('stretch', box, art).target).toEqual({ x: 0, y: 0, width: 200, height: 200 });
    expect(fitArt('original', box, art).target).toEqual({ x: 50, y: 75, width: 100, height: 50 });
    // Só o quadrado opaco conta; uma imagem toda transparente fica inteira.
    const pixels = new Uint8ClampedArray(10 * 10 * 4);
    for (const [x, y] of [[3, 4], [6, 7]]) pixels[(y * 10 + x) * 4 + 3] = 255;
    expect(visibleArea(pixels, 10, 10)).toEqual({ x: 3, y: 4, width: 4, height: 4, centerX: 5 });
    expect(visibleArea(new Uint8ClampedArray(400), 10, 10)).toEqual({ x: 0, y: 0, width: 10, height: 10, centerX: 5 });
    // A sombra à direita não tira o corpo do centro da caixa.
    const shadow = new Uint8ClampedArray(10 * 10 * 4);
    for (let y = 0; y < 10; y++) for (const x of [2, 3]) shadow[(y * 10 + x) * 4 + 3] = 255;
    for (const x of [4, 5, 6, 7]) shadow[(9 * 10 + x) * 4 + 3] = 60;
    const area = visibleArea(shadow, 10, 10);
    expect(area).toEqual({ x: 2, y: 0, width: 6, height: 10, centerX: 3 });
    // Escala 10: o corpo (20 px) fica de 40 a 60 numa caixa de 100.
    expect(fitArt('livre', { width: 100, height: 100 }, area).target).toEqual({ x: 40, y: 0, width: 60, height: 100 });
  });

  it('places the art like the worker does', () => {
    const [box, art] = [{ width: 600, height: 900 }, { width: 300, height: 300 }];
    expect(placeArt('cover', box, art)).toEqual({ x: -150, y: 0, width: 900, height: 900 });
    expect(placeArt('contain', box, art)).toEqual({ x: 0, y: 150, width: 600, height: 600 });
    expect(placeArt('livre', box, art)).toEqual(placeArt('contain', box, art));
    expect(placeArt('stretch', box, art)).toEqual({ x: 0, y: 0, width: 600, height: 900 });
    expect(placeArt('original', box, art)).toEqual({ x: 150, y: 300, width: 300, height: 300 });
  });
});

describe('tamanho da tela', () => {
  it('redimensiona o conteúdo inteiro sem cortar e centraliza a sobra', () => {
    expect(resizePlan({ width: 600, height: 900 }, { width: 1200, height: 900 }, 'scale')).toEqual({ factor: 1, x: 300, y: 0 });
    expect(resizePlan({ width: 600, height: 900 }, { width: 1200, height: 1800 }, 'scale')).toEqual({ factor: 2, x: 0, y: 0 });
  });
  it('mantém o tamanho do conteúdo ao mudar só a área', () => {
    expect(resizePlan({ width: 600, height: 900 }, { width: 1200, height: 1000 }, 'area')).toEqual({ factor: 1, x: 300, y: 50 });
  });
});

describe('camadas por raridade', () => {
  it('sem lista a camada aparece em todas, e a lista vai junto ao salvar', () => {
    expect(showsFor({}, 'Epic')).toBe(true);
    expect(showsFor({ showFor: ['Rare'] }, 'Epic')).toBe(false);
    expect(showsFor({ showFor: ['Rare'] }, 'Rare')).toBe(true);
    expect(toTemplate({ objects: [{ type: 'Path', showFor: ['Rare'] }] }).objects).toEqual([{ type: 'Path', showFor: ['Rare'] }]);
  });

  it('guarda os traçados compactos, para o modelo caber no limite da API', () => {
    expect(compactPath([['M', 1.23456, 2], ['Q', 3, 4.005, -5.6789, 6], ['Z']])).toBe('M 1.23 2 Q 3 4.01 -5.68 6 Z');
    expect(compactPath('M 0 0 Z')).toBe('M 0 0 Z');
    expect(toTemplate({ objects: [{ type: 'Path', path: [['M', 0.12345, 1]] } as never] }).objects![0]).toMatchObject({ path: 'M 0.12 1' });
  });
  it('só os modelos de skin mudam com a raridade', () => {
    expect(raritiesFor('skin_combo').length).toBe(15);
    expect(raritiesFor('fortcards_card').length).toBe(15);
    expect(raritiesFor('fortcards_trade')).toEqual([]);
    expect(raritiesFor('elemental_card')).toEqual([]);
  });
});
