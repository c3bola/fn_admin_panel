import { CardCanvas, fromTemplate, imageFitOf, placeArt, raritiesFor, resizePlan, showsFor, toTemplate } from './card-canvas';

const ASSET = 'asset://0b6f1f0e-3c1c-4a57-9d0c-2f3f1f0a1b2c';
const sample = async () => 'data:image/png;base64,AA==';

describe('card canvas', () => {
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

  it('turns the scale of a bound image into box size and fills the card when it has a fit', async () => {
    const opened = await fromTemplate({ objects: [
      { type: 'Image', bindField: 'elemental.sprite', width: 200, height: 100, scaleX: 2, scaleY: 3 },
      { type: 'Image', bindField: 'elemental.background', customType: 'background_layer', width: 50, height: 50 },
    ] }, sample);
    expect(opened.objects![0]).toMatchObject({ width: 400, height: 300, scaleX: 1, scaleY: 1 });
    expect(opened.objects![1]).toMatchObject({ width: 600, height: 900, left: 300, top: 450 });
    expect(imageFitOf({ customType: 'background_layer' })).toBe('cover');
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

  it('só os modelos de skin mudam com a raridade', () => {
    expect(raritiesFor('skin_combo').length).toBe(15);
    expect(raritiesFor('elemental_card')).toEqual([]);
  });
});
