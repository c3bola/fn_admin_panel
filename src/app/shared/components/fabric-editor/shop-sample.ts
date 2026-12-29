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

const FORTNITE: [name: string, price: string, top: string, bottom: string][] = [
  ['Sauron', '1.500', '#7a4a1c', '#2b1a0c'], ['Ryu', '1.600', '#a9d3e8', '#2f5f86'], ['Uzi', '1.500', '#8a1fb0', '#3a0b52'], ['Allan', '1.500', '#b5dc7a', '#5b8a2a'], ['Chani', '1.500', '#3b3a26', '#6b4a26'], ['Rubi', '1.200', '#e04848', '#6a1414'],
];

/** Exemplo dos cards da Loja Fortnite, sem as artes. O desenho de verdade é do image-worker (`fortnite-cards.ts`). */
export function drawFortniteShopSample(context: CanvasRenderingContext2D, width: number, height: number, isPrediction: boolean): void {
  const unit = width / 1360;
  const [columns, lines, gap, header] = isPrediction ? [5, 2, 16, 0] : [6, 6, 12, 56];
  const [cardWidth, cardHeight] = [(1360 - gap * (columns - 1)) / columns, (height / unit - header - gap * (lines - 1)) / lines];
  context.save();
  context.scale(unit, unit);
  if (header) {
    context.fillStyle = '#FFE84A';
    quad(context, 0, 7, 10, 34, 8);
    context.fillStyle = '#ffffff';
    context.font = '40px "Lilita One"';
    context.fillText('DESTAQUES', 28, 38);
  }
  for (let index = 0; index < columns * lines; index++) {
    const [name, price, top, bottom] = FORTNITE[index % FORTNITE.length];
    const [x, y] = [(index % columns) * (cardWidth + gap), header + Math.floor(index / columns) * (cardHeight + gap)];
    const fill = context.createLinearGradient(0, y, 0, y + cardHeight);
    fill.addColorStop(0, isPrediction ? '#2f6bff' : top);
    fill.addColorStop(1, isPrediction ? '#1b2f9e' : bottom);
    context.beginPath();
    context.roundRect(x + 1, y + 1, cardWidth - 2, cardHeight - 2, 16);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = '#ffffff';
    context.font = '27px "Lilita One"';
    context.fillText(name, x + 14, y + cardHeight - 46);
    context.fillStyle = '#FFE84A';
    context.font = '23px "Lilita One"';
    context.fillText(isPrediction ? 'Fora há 36 dias' : price, x + 14, y + cardHeight - 16);
  }
  context.restore();
}
