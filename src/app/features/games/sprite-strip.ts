import { canvas, firm, loadImage, toFile } from './sprite-sheet';

const isSolid = (pixels: Uint8ClampedArray, at: number) => pixels[at * 4 + 3] > 70;
/** Um quadro na imagem recebida, e o ponto dele que fica no meio do quadro novo. */
export interface StripPlan { top: number; bottom: number; half: number; frames: { left: number; right: number; middle: number }[] }

/**
 * Acha os quadros de uma tira, lado a lado, em qualquer proporção: a IA costuma centralizar a fila numa imagem 16:9, com sobras em cima e embaixo.
 * O corte entre dois quadros é a coluna mais vazia perto da divisa, e cada quadro é centralizado pelo que apoia no chão: fumaça e faíscas não o empurram.
 * Com `isHung`, o meio é o do peso do desenho: a ponta de uma asa-delta inclinada não é o lugar em que alguém segura.
 * Com um quadro só, apara as sobras em volta. Devolve o motivo quando não dá.
 */
export function planStrip(pixels: Uint8ClampedArray, width: number, height: number, frames: number, isHung = false): StripPlan | string {
  const columns = new Uint32Array(width);
  const rows = new Uint32Array(height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (isSolid(pixels, y * width + x)) { columns[x] += 1; rows[y] += 1; }
  const total = rows.reduce((sum, count) => sum + count, 0);
  if (total > width * height * 0.97) return 'O fundo da imagem não é transparente. Remova o fundo e envie de novo.';
  // Um cisco sozinho numa linha não conta.
  const top = rows.findIndex((count) => count > 2);
  if (top < 0) return 'A imagem está vazia.';
  let bottom = height;
  while (rows[bottom - 1] <= 2) bottom -= 1;
  const cell = width / frames;
  const cuts = Array.from({ length: frames + 1 }, (_, index) => {
    const ideal = Math.round(index * cell);
    if (!index || index === frames) return ideal;
    let best = ideal;
    for (let step = 1; step < cell * 0.25; step += 1) for (const x of [ideal - step, ideal + step]) if (columns[x] < columns[best]) best = x;
    return best;
  });
  const floor = bottom - Math.max(1, Math.round((bottom - top) * 0.1));
  const found: StripPlan['frames'] = [];
  for (let index = 0; index < frames; index += 1) {
    let [left, right] = [cuts[index], cuts[index + 1]];
    while (left < right && !columns[left]) left += 1;
    while (right > left && !columns[right - 1]) right -= 1;
    if (right - left < 3) return `Faltou desenho no ${index + 1}º quadro. Confira se a imagem tem mesmo ${frames} quadros lado a lado.`;
    if (isHung) {
      let [weight, sum] = [0, 0];
      for (let x = left; x < right; x += 1) { weight += columns[x]; sum += columns[x] * x; }
      found.push({ left, right, middle: Math.round(sum / weight) });
      continue;
    }
    let [first, last] = [-1, -1];
    for (let x = left; x < right; x += 1) for (let y = floor; y < bottom; y += 1) if (isSolid(pixels, y * width + x)) { if (first < 0) first = x; last = x; break; }
    found.push({ left, right, middle: first < 0 ? (left + right) / 2 : (first + last + 1) / 2 });
  }
  return { top, bottom, half: Math.ceil(Math.max(...found.map(({ left, right, middle }) => Math.max(middle - left, right - middle)))), frames: found };
}

/** Nenhum quadro precisa ser maior que isto no jogo. */
const MAX_SIDE = 512;
type Fitted = { file?: File; problem?: string };

/** Remonta uma peça com os quadros iguais. Com `frame`, uma imagem que já está nessa proporção fica como veio. Sem `file` nem `problem`, não havia o que mudar. */
export async function fitStrip(url: string, frames: number, frame: { width: number; height: number } | null, isHung = false): Promise<Fitted> {
  const image = await loadImage(url);
  if (!image) return { problem: 'Não foi possível ler a imagem para ajustar.' };
  const { naturalWidth: width, naturalHeight: height } = image;
  if (frame && Math.abs(width / frames / height / (frame.width / frame.height) - 1) < 0.01) return {};
  const source = canvas(width, height);
  source.drawImage(image, 0, 0);
  const pixels = source.getImageData(0, 0, width, height);
  const plan = planStrip(pixels.data, width, height, frames, isHung);
  if (typeof plan === 'string') return { problem: plan };
  for (let at = 3; at < pixels.data.length; at += 4) pixels.data[at] = firm(pixels.data[at]);
  source.putImageData(pixels, 0, 0);
  const tall = plan.bottom - plan.top;
  const scale = Math.min(1, MAX_SIDE / Math.max(tall, plan.half * 2));
  const [wide, high] = [Math.max(1, Math.round(plan.half * 2 * scale)), Math.max(1, Math.round(tall * scale))];
  const strip = canvas(wide * frames, high);
  strip.imageSmoothingQuality = 'high';
  plan.frames.forEach(({ left, right, middle }, index) => strip.drawImage(source.canvas, left, plan.top, right - left, tall, index * wide + wide / 2 - (middle - left) * scale, 0, (right - left) * scale, high));
  const file = await toFile(strip, 'peca');
  return file ? { file } : { problem: 'Não foi possível montar a imagem ajustada.' };
}

/** As laterais de uma imagem de fundo se encaixam? Compara a emenda com a diferença comum entre duas colunas vizinhas. */
export function isSeamless(pixels: Uint8ClampedArray, width: number, height: number): boolean {
  const gap = (a: number, b: number) => {
    let sum = 0;
    for (let y = 0; y < height; y += 1) {
      const [from, to] = [(y * width + a) * 4, (y * width + b) * 4];
      for (let part = 0; part < 3; part += 1) sum += Math.abs(pixels[from + part] * pixels[from + 3] - pixels[to + part] * pixels[to + 3]) / 255;
      sum += Math.abs(pixels[from + 3] - pixels[to + 3]);
    }
    return sum / height / 4;
  };
  const usual = [0.2, 0.4, 0.6, 0.8].reduce((sum, part) => sum + gap(Math.floor(width * part), Math.floor(width * part) + 1), 0) / 4;
  return gap(width - 1, 0) < Math.max(8, usual * 3);
}
export async function hasSeam(url: string): Promise<boolean> {
  const image = await loadImage(url);
  if (!image) return false;
  const [width, height] = [image.naturalWidth, image.naturalHeight];
  const context = canvas(width, height);
  context.drawImage(image, 0, 0);
  return !isSeamless(context.getImageData(0, 0, width, height).data, width, height);
}
/** A largura que qualquer celular ainda desenha bem. */
const MAX_WIDTH = 4096;
/** A imagem seguida do espelho dela. */
export async function mirrored(url: string): Promise<Fitted> {
  const image = await loadImage(url);
  if (!image) return { problem: 'Não foi possível ler a imagem.' };
  const scale = Math.min(1, MAX_WIDTH / 2 / image.naturalWidth);
  const [width, height] = [Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale)];
  const context = canvas(width * 2, height);
  context.drawImage(image, 0, 0, width, height);
  context.translate(width * 2, 0);
  context.scale(-1, 1);
  context.drawImage(image, 0, 0, width, height);
  const file = await toFile(context, 'fundo');
  return file ? { file } : { problem: 'Não foi possível montar a imagem.' };
}
