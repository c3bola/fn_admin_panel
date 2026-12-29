/**
 * Marca d’água do modelo, por cima de tudo. O desenho repete `watermark.ts` do image-worker
 * (API-FNBR/image-worker/src): uma mudança num precisa ser feita no outro.
 */
export type WatermarkPosition = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br' | 'tile';
export interface Watermark {
  isEnabled: boolean; kind: 'text' | 'image'; text: string; /** `asset://<id>`, na marca de imagem. */ src: string;
  position: WatermarkPosition;
  /** Largura da marca, em % da largura da imagem. */
  size: number; opacity: number; angle: number; color: string; hasShadow: boolean;
}
/** O que os canvas do navegador e do Node têm em comum. */
interface Brush {
  globalAlpha: number; fillStyle: unknown; font: string; textAlign: string; textBaseline: string;
  shadowColor: string; shadowBlur: number; shadowOffsetX: number; shadowOffsetY: number;
  save(): void; restore(): void; translate(x: number, y: number): void; rotate(angle: number): void;
  fillText(text: string, x: number, y: number): void; measureText(text: string): { width: number };
  drawImage(picture: never, x: number, y: number, width: number, height: number): void;
}
interface Picture { width: number; height: number }

const FONT_BASE = 100;
const FONT = '"Lilita One", sans-serif';

export function drawWatermark(brush: Brush, width: number, height: number, mark: Watermark, picture: Picture | null): void {
  const text = mark.text.trim();
  if (!mark.isEnabled || (mark.kind === 'image' ? !picture : !text)) return;
  const markWidth = (width * mark.size) / 100;
  brush.save();
  brush.globalAlpha = mark.opacity;
  let markHeight: number;
  if (mark.kind === 'image') markHeight = (picture!.height / picture!.width) * markWidth;
  else {
    brush.font = `${FONT_BASE}px ${FONT}`;
    markHeight = (markWidth / Math.max(1, brush.measureText(text).width)) * FONT_BASE;
    brush.font = `${markHeight}px ${FONT}`;
    brush.fillStyle = mark.color;
    brush.textAlign = 'center';
    brush.textBaseline = 'middle';
  }
  if (mark.hasShadow) {
    brush.shadowColor = 'rgba(0,0,0,0.65)';
    brush.shadowBlur = Math.max(2, width * 0.006);
    brush.shadowOffsetX = 0;
    brush.shadowOffsetY = Math.max(1, width * 0.002);
  }
  const angle = (mark.angle * Math.PI) / 180;
  const stamp = (x: number, y: number) => {
    brush.save();
    brush.translate(x, y);
    brush.rotate(angle);
    if (mark.kind === 'image') brush.drawImage(picture as never, -markWidth / 2, -markHeight / 2, markWidth, markHeight);
    else brush.fillText(text, 0, 0);
    brush.restore();
  };
  // A caixa que a marca girada ocupa: é ela que fica dentro da margem.
  const boxWidth = Math.abs(Math.cos(angle)) * markWidth + Math.abs(Math.sin(angle)) * markHeight;
  const boxHeight = Math.abs(Math.sin(angle)) * markWidth + Math.abs(Math.cos(angle)) * markHeight;
  if (mark.position === 'tile') {
    const [stepX, stepY] = [boxWidth + width * 0.12, boxHeight + width * 0.12];
    for (let row = 0, y = stepY / 2; y < height + stepY / 2; row += 1, y += stepY) {
      for (let x = row % 2 ? 0 : stepX / 2; x < width + stepX / 2; x += stepX) stamp(x, y);
    }
  } else {
    const margin = Math.min(width, height) * 0.03;
    const [vertical, horizontal] = mark.position;
    stamp(
      horizontal === 'l' ? margin + boxWidth / 2 : horizontal === 'r' ? width - margin - boxWidth / 2 : width / 2,
      vertical === 't' ? margin + boxHeight / 2 : vertical === 'b' ? height - margin - boxHeight / 2 : height / 2);
  }
  brush.restore();
}

export const NEW_WATERMARK: Watermark = { isEnabled: true, kind: 'text', text: '@fnbr', src: '', position: 'br', size: 20, opacity: 0.5, angle: 0, color: '#ffffff', hasShadow: true };
export const WATERMARK_POSITIONS: { value: WatermarkPosition; label: string }[] = [
  { value: 'br', label: 'Base, à direita' }, { value: 'bc', label: 'Base, no centro' }, { value: 'bl', label: 'Base, à esquerda' }, { value: 'mr', label: 'Meio, à direita' },
  { value: 'mc', label: 'Centro' }, { value: 'ml', label: 'Meio, à esquerda' }, { value: 'tr', label: 'Alto, à direita' }, { value: 'tc', label: 'Alto, no centro' },
  { value: 'tl', label: 'Alto, à esquerda' }, { value: 'tile', label: 'Repetida na imagem toda' },
];

/** Uma marca ligada sem texto ou sem imagem não desenha nada, e a API a recusa. */
export const isReady = (mark: Watermark) => mark.kind === 'image' ? Boolean(mark.src) : Boolean(mark.text.trim());
