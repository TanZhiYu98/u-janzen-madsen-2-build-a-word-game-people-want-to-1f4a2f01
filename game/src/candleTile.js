import { COLORS, VALUES } from './config.js';

function flame(ctx, x, y, h, flicker, s) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, h * 1.6);
  glow.addColorStop(0, COLORS.flame.mid + '55');
  glow.addColorStop(1, COLORS.flame.mid + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(x - h * 1.6, y - h * 1.6, h * 3.2, h * 3.2);
  for (const [scale, color] of [[1, COLORS.flame.edge], [0.7, COLORS.flame.mid], [0.4, COLORS.flame.core]]) {
    const height = h * scale;
    const width = height * 0.32;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - width * 2, y - height * 0.15, x - width, y - height * 0.55, x + flicker, y - height);
    ctx.bezierCurveTo(x + width * 0.35, y - height * 0.55, x + width * 2, y - height * 0.15, x, y);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.fillStyle = '#241a10';
  ctx.fillRect(x - 1.5 * s, y, 3 * s, 9 * s);
}

export function drawCandleTile(ctx, rect, tile, { picked = false, s, tag, badge, badgeAlpha = 1, now = 0 }) {
  const { x, w, h } = rect;
  const y = rect.y - (picked ? 14 * s : 0);
  const center = x + w / 2;
  ctx.save();

  function label(value, lx, ly, size, color, weight = 800) {
    ctx.font = `${weight} ${size * s}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, lx, ly);
  }

  function pill({ text, color }, top) {
    ctx.fillStyle = COLORS.bgEdge;
    ctx.beginPath();
    ctx.roundRect(x + 2 * s, top, w - 4 * s, 27 * s, 8 * s);
    ctx.fill();
    label(text, center, top + 21 * s, 22, color);
  }

  if (tile.ash) {
    ctx.strokeStyle = COLORS.smoke;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(center, y - 5 * s);
    ctx.bezierCurveTo(center - 23 * s, y - 24 * s, center + 24 * s, y - 27 * s, center + 5 * s, y - 45 * s);
    ctx.moveTo(center + 7 * s, y - 12 * s);
    ctx.bezierCurveTo(center - 6 * s, y - 27 * s, center + 29 * s, y - 33 * s, center + 18 * s, y - 53 * s);
    ctx.stroke();
  } else {
    const flicker = now ? Math.sin(now / 90 + tile.id) * 2 * s : 0;
    flame(ctx, center, y - 8 * s, (10 + tile.wick * 9) * s, flicker, s);
  }

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12 * s);
  ctx.fillStyle = tile.ash ? COLORS.ash : COLORS.wick[tile.wick];
  if (tile.wick === 1) {
    ctx.shadowColor = COLORS.flame.edge;
    ctx.shadowBlur = 22 * s;
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  if (picked) {
    ctx.strokeStyle = COLORS.picked;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
  }
  if (tile.ash) {
    label('✕', center, y + h / 2 + 22 * s, 56, COLORS.ashText, 700);
  } else {
    label(tile.letter.toUpperCase(), center, y + h / 2 + 20 * s, 56, '#241a10');
    label(VALUES[tile.letter] ?? 1, x + w - 17 * s, y + h - 10 * s, 22, '#241a10', 700);
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.arc(x + w - 18 * s, y + 20 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    label(tile.wick, x + w - 18 * s, y + 27 * s, 22, '#ffd9a0');
  }
  if (tag) pill(tag, rect.y + h + 5 * s);
  if (badge) {
    ctx.globalAlpha *= badgeAlpha;
    pill(badge, y - 23 * s);
  }
  ctx.restore();
}
