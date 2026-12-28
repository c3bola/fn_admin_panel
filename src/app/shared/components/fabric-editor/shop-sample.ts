type Item = [name: string, type: string, price: string, color: string];
const LINES: Item[][] = [
  [['Kilowut', 'Adesivo animado', '2.200', '#ff4b9f'], ['YaddaYadda', 'Adesivo animado', '1.000', '#e7e7e7'], ['Cosmic Overdrive', 'Explosão de gol', '1.100', '#8900bc']],
  [['Satiness', 'Adesivo animado', '500', '#ff8a00'], ['Cold Front', 'Explosão de gol', '800', '#27bce7'], ['Veski: Inverted', 'Rodas', '400', '#e7e7e7'], ['Manta Ray', 'Topo', '200', '#3f51b5']],
  [['Firewall', 'Rastro', '300', '#cb0000'], ['Glitch: Glitched', 'Rodas', '600', '#4caf50'], ['Show-Cal', 'Adesivo animado', '2.200', '#4caf50'], ['HNY: Inverted', 'Rodas', '900', '#27bce7']],
];
const [CYAN, GAP, HEADER] = ['#00E1F5', 16, 72];

/** Exemplo da área dos itens da loja do Rocket League, sem as artes. O desenho de verdade é do image-worker (`shop-grid.ts`). */
export function drawShopSample(context: CanvasRenderingContext2D, width: number, height: number): void {
  const unit = width / 1360;
  const [fullWidth, fullHeight] = [1360, height / unit];
  context.save();
  context.scale(unit, unit);
  context.fillStyle = CYAN;
  for (let index = 0; index < 3; index++) quad(context, 2 + index * 22, 12, 14, 34, 22);
  context.fillStyle = '#ffffff';
  context.font = 'italic bold 46px "Kanit"';
  context.fillText('DESTAQUES', 100, 44);
  context.fillStyle = CYAN;
  context.fillRect(374, 43, 650, 4);
  context.fillStyle = '#ffffff';
  context.font = 'italic 29px "Fira Sans Condensed"';
  context.textAlign = 'right';
  context.fillText('Até 29/12/2026 às 17h', fullWidth, 39);
  context.textAlign = 'left';

  const rowHeight = (fullHeight - HEADER - 48) / LINES.length;
  LINES.forEach((items, line) => {
    const cardWidth = (fullWidth - GAP * (items.length - 1)) / items.length;
    items.forEach(([name, type, price, color], index) => {
      const [x, y] = [index * (cardWidth + GAP), HEADER + line * (rowHeight + 24)];
      context.save();
      context.beginPath();
      context.roundRect(x + 1, y + 1, cardWidth - 2, rowHeight - 2, 18);
      context.fillStyle = '#0A1326';
      context.fill();
      context.clip();
      const glow = context.createRadialGradient(x + cardWidth, y + rowHeight, 0, x + cardWidth, y + rowHeight, rowHeight);
      glow.addColorStop(0, `${color}80`);
      glow.addColorStop(1, `${color}00`);
      context.fillStyle = glow;
      context.fillRect(x, y, cardWidth, rowHeight);
      context.restore();
      context.strokeStyle = 'rgba(120, 160, 220, 0.42)';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = '#ffffff';
      context.font = 'italic bold 34px "Kanit"';
      context.fillText(name, x + 26, y + rowHeight - 108, cardWidth - 44);
      context.fillText(price, x + 66, y + rowHeight - 28);
      context.fillStyle = '#A9B4C8';
      context.font = 'italic 25px "Fira Sans Condensed"';
      context.fillText(type, x + 26, y + rowHeight - 72);
      context.strokeStyle = CYAN;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x + 42, y + rowHeight - 40, 13, 0.6, Math.PI * 2 - 0.6);
      context.stroke();
    });
  });
  context.restore();
}

function quad(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, lean: number): void {
  context.beginPath();
  context.moveTo(x + lean, y);
  context.lineTo(x + lean + width, y);
  context.lineTo(x + width, y + height);
  context.lineTo(x, y + height);
  context.fill();
}
