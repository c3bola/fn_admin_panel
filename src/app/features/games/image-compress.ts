import { canvas, loadImage } from './sprite-sheet';

interface Size { width: number; height: number }
export interface ImageLimit extends Size { /** Quadros lado a lado: todos continuam com a mesma largura. */ frames: number }

/**
 * O maior tamanho que ainda faz diferença num celular, por vaga: a medida pedida na tela, com folga nos desenhos pequenos.
 * Nulo não reduz: botões e molduras são cortados em pontos fixos, e outra medida os deformaria.
 */
export function limitOf(key: string, frames = 1, frame: Size | null = null, isIcon = false): ImageLimit | null {
  const [folder, name] = key.split('/');
  if (folder === 'players') return { width: 1200, height: 750, frames: 6 };
  if (folder === 'moves') return { width: 1200, height: 1250, frames: 6 };
  if (folder === 'elementals') return { width: 1344, height: 288, frames: 6 };
  if (folder === 'effects') return { width: 3072, height: 512, frames: 6 };
  if (key.includes('/layer-')) return { width: 4096, height: 1440, frames: 1 };
  if (frame) return { width: frame.width * frames, height: frame.height, frames };
  if (folder === 'ui' && /-background$/.test(name)) return { width: 1920, height: 1920, frames: 1 };
  if (key === 'ui/logo') return { width: 1080, height: 1080, frames: 1 };
  if (folder === 'ui' && (isIcon || name.startsWith('icon-'))) return { width: 256, height: 256, frames: 1 };
  return null;
}

/** A medida final, na mesma proporção. Nunca aumenta. */
export function shrunk({ width, height }: Size, limit: ImageLimit | null): Size {
  const scale = limit ? Math.min(1, limit.width / width, limit.height / height) : 1;
  if (scale === 1) return { width, height };
  const frames = limit!.frames;
  return { width: Math.max(1, Math.round(width * scale / frames)) * frames, height: Math.max(1, Math.round(height * scale)) };
}

export interface Compressed { before: number; /** Ausente quando a imagem já estava boa. */ file?: File; problem?: 'read' | 'browser' }

/** Converte para WebP, reduzindo o que passa do limite. Uma que já é WebP e cabe não é gravada de novo: cada gravação perde um pouco de qualidade. */
export async function compressImage(url: string, name: string, limit: ImageLimit | null): Promise<Compressed> {
  const source = await fetch(url).then((response) => response.ok ? response.blob() : null, () => null);
  if (!source) return { before: 0, problem: 'read' };
  const before = source.size;
  const address = URL.createObjectURL(source);
  const image = await loadImage(address);
  URL.revokeObjectURL(address);
  if (!image) return { before, problem: 'read' };
  const old = { width: image.naturalWidth, height: image.naturalHeight };
  const { width, height } = shrunk(old, limit);
  const isSame = width === old.width && height === old.height;
  if (isSame && source.type === 'image/webp') return { before };
  const context = canvas(width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => context.canvas.toBlob(resolve, 'image/webp', 0.86));
  // O Safari devolve PNG quando não sabe gravar WebP.
  if (blob?.type !== 'image/webp') return { before, problem: 'browser' };
  return blob.size < before ? { before, file: new File([blob], `${name}.webp`, { type: blob.type }) } : { before };
}
