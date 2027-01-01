/** Medida de um quadro das folhas de personagem, com os pés a `FOOT` px da borda de baixo. */
export const CELL = { width: 200, height: 250 };
const FOOT = 4;
const COLUMNS = 6;
/** Altura do corpo na primeira linha: correndo, na folha do personagem, e parado, na de movimentos extras. */
const BODY: Record<number, number> = { 3: 190, 5: 200, 6: 200 };
/** Deitado, o deslize é mais largo que o quadro: só ele encolhe para caber, e os outros ficam do tamanho certo. */
const SLIDE_ROW = 5;
/** Na linha do pulo é o jogo que sobe e desce o personagem: todo quadro pisa na linha. */
const JUMP_ROW = 1;

export const isSheet = (key: string): boolean => /^(players|moves)\//.test(key);
/** Quantas linhas a folha pode ter. A do deslize, a sexta, é opcional. */
export const rowsOf = (key: string): number[] => key.startsWith('moves/') ? [6, 5] : [3];
/** Uma folha maior, na mesma proporção, também serve. */
export const isFitted = (width: number, height: number, rows: number): boolean => Math.abs(width / COLUMNS / (height / rows) / (CELL.width / CELL.height) - 1) < 0.01;

/** Onde cada desenho está na folha recebida (`labels` guarda o número do quadro em cada pixel) e onde ele fica na nova. */
export interface SheetPlan { labels: Uint8Array; frames: { x: number; y: number; width: number; height: number; toX: number; toY: number; toWidth: number; toHeight: number }[] }

/**
 * Acha os desenhos pela transparência, sem depender de a grade estar certa: a IA costuma entregar a folha em 16:9, com os quadros largos.
 * Todos mudam de tamanho juntos, e cada um fica centralizado pelo corpo. Devolve o motivo quando não dá.
 */
export function planSheet(pixels: Uint8ClampedArray, width: number, height: number, rows: number): SheetPlan | string {
  const isSolid = (at: number) => pixels[at * 4 + 3] > 70;
  let solid = 0;
  for (let at = 0; at < width * height; at += 1) if (isSolid(at)) solid += 1;
  if (solid > width * height * 0.7) return 'O fundo da imagem não é transparente. Remova o fundo e envie de novo.';
  const [cellWidth, cellHeight] = [width / COLUMNS, height / rows];
  const count = COLUMNS * rows;
  const seen = new Uint8Array(width * height);
  const labels = new Uint8Array(width * height);
  const boxes = Array.from({ length: count }, () => ({ left: width, top: height, right: -1, bottom: -1, area: 0, sum: 0 }));
  const stack = new Int32Array(width * height);
  for (let start = 0; start < width * height; start += 1) {
    if (seen[start] || !isSolid(start)) continue;
    let [size, next, left, right, top, bottom, sum] = [1, 0, width, -1, height, -1, 0];
    stack[0] = start; seen[start] = 1;
    // A pilha não é apagada: no fim ela é a lista dos pixels do desenho.
    while (next < size) {
      const at = stack[next++];
      const [x, y] = [at % width, Math.floor(at / width)];
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); sum += x;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const [toX, toY] = [x + dx, y + dy];
        if (toX < 0 || toY < 0 || toX >= width || toY >= height) continue;
        const to = toY * width + toX;
        if (!seen[to] && isSolid(to)) { seen[to] = 1; stack[size++] = to; }
      }
    }
    // Ciscos ficam de fora.
    if (size < cellWidth * cellHeight * 0.002) continue;
    if (right - left > cellWidth * 1.6 || bottom - top > cellHeight * 1.5) return 'Os desenhos encostam uns nos outros. Peça a folha com mais espaço entre os quadros.';
    const cell = Math.min(rows - 1, Math.floor((top + bottom) / 2 / cellHeight)) * COLUMNS + Math.min(COLUMNS - 1, Math.floor((left + right) / 2 / cellWidth));
    for (let index = 0; index < size; index += 1) labels[stack[index]] = cell + 1;
    const box = boxes[cell];
    box.left = Math.min(box.left, left); box.right = Math.max(box.right, right); box.top = Math.min(box.top, top); box.bottom = Math.max(box.bottom, bottom); box.area += size; box.sum += sum;
  }
  const missing = boxes.filter(({ area }) => area < cellWidth * cellHeight * 0.02).length;
  if (missing) return `A folha precisa de ${COLUMNS} colunas por ${rows} linhas, e ${missing === 1 ? 'falta 1 quadro' : `faltam ${missing} quadros`}.`;
  const sizes = boxes.map(({ left, right, top, bottom }) => ({ width: right - left + 1, height: bottom - top + 1 }));
  const first = sizes.slice(0, COLUMNS).map((size) => size.height).sort((a, b) => a - b);
  const fit = (some: typeof sizes) => Math.min(...some.map((size) => (CELL.width - 4) / size.width), ...some.map((size) => (CELL.height - FOOT * 2) / size.height));
  const usual = Math.min(BODY[rows] / first[COLUMNS / 2], fit(sizes.slice(0, SLIDE_ROW * COLUMNS)));
  const slide = Math.min(usual, fit(sizes.slice(SLIDE_ROW * COLUMNS)));
  const frames = boxes.map(({ left, top, bottom, area, sum }, index) => {
    const row = Math.floor(index / COLUMNS);
    const scale = row === SLIDE_ROW ? slide : usual;
    const [toWidth, toHeight] = [sizes[index].width * scale, sizes[index].height * scale];
    const floor = Math.max(...boxes.slice(row * COLUMNS, (row + 1) * COLUMNS).map((box) => box.bottom));
    const lift = rows === 3 && row === JUMP_ROW ? 0 : Math.min((floor - bottom) * scale, CELL.height - FOOT - toHeight);
    const toX = Math.min(Math.max(0, CELL.width / 2 - (sum / area - left) * scale), CELL.width - toWidth);
    return { x: left, y: top, ...sizes[index], toX: index % COLUMNS * CELL.width + toX, toY: (row + 1) * CELL.height - FOOT - lift - toHeight, toWidth, toHeight };
  });
  return { labels, frames };
}

/** Uma tela de desenho solta. */
export const canvas = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true })!;
export const loadImage = (url: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const loaded = Object.assign(new Image(), { crossOrigin: 'anonymous', onload: () => resolve(loaded), onerror: () => resolve(null) });
  loaded.src = url;
});
/** A borda firme: a IA deixa um halo quase transparente em volta de cada desenho. */
export const firm = (alpha: number): number => Math.min(255, Math.max(0, (alpha - 60) * 255 / 160));
export async function toFile(context: CanvasRenderingContext2D, name: string): Promise<File | null> {
  const blob = await new Promise<Blob | null>((resolve) => context.canvas.toBlob(resolve, 'image/webp', 0.92));
  return blob && new File([blob], `${name}.${blob.type === 'image/webp' ? 'webp' : 'png'}`, { type: blob.type });
}

/** Remonta a folha na medida do jogo. Sem `file` nem `problem`, ela já estava certa. */
export async function fitSheet(url: string, choices: number[]): Promise<{ file?: File; problem?: string }> {
  const image = await loadImage(url);
  if (!image) return { problem: 'Não foi possível ler a folha para ajustar.' };
  const { naturalWidth: width, naturalHeight: height } = image;
  if (choices.some((rows) => isFitted(width, height, rows))) return {};
  const source = canvas(width, height);
  source.drawImage(image, 0, 0);
  const pixels = source.getImageData(0, 0, width, height);
  let rows = choices[0];
  let plan = planSheet(pixels.data, width, height, rows);
  for (const other of choices.slice(1)) if (typeof plan === 'string') { rows = other; plan = planSheet(pixels.data, width, height, rows); }
  if (typeof plan === 'string') return { problem: `A folha está fora da medida e não deu para ajustar. ${plan}` };
  const sheet = canvas(CELL.width * COLUMNS, CELL.height * rows);
  sheet.imageSmoothingQuality = 'high';
  plan.frames.forEach((frame, index) => {
    // Só os pixels deste quadro, e com a borda firme: a IA deixa um halo em volta.
    const piece = new ImageData(frame.width, frame.height);
    for (let y = 0; y < frame.height; y += 1) for (let x = 0; x < frame.width; x += 1) {
      const from = (frame.y + y) * width + frame.x + x;
      if (plan.labels[from] !== index + 1) continue;
      const to = (y * frame.width + x) * 4;
      piece.data.set(pixels.data.subarray(from * 4, from * 4 + 3), to);
      piece.data[to + 3] = firm(pixels.data[from * 4 + 3]);
    }
    const single = canvas(frame.width, frame.height);
    single.putImageData(piece, 0, 0);
    sheet.drawImage(single.canvas, frame.toX, frame.toY, frame.toWidth, frame.toHeight);
  });
  const file = await toFile(sheet, 'folha');
  return file ? { file } : { problem: 'Não foi possível montar a folha ajustada.' };
}
