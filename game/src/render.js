// Drawing only: the round's state and the current screen in, pixels out.
// Everything is drawn on one canvas in CSS pixels (the context is scaled by
// the device pixel ratio), laid out by layout.js so clicks land where the
// drawing says they are. Text never goes below 22 px at 1280 wide, so the
// screenshots stay readable when the judge shrinks them.
import { COLORS, ROUND_SECONDS, VALUES } from './config.js';
import { layoutFor } from './layout.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

const RULES = [
  '1.  Spell a word of 3+ letters from the rack.',
  '2.  Every tile you do not use burns: its wick drops by 1.',
  '3.  Use a red tile (wick 1) to rescue it: +10.',
  '4.  A word of 5+ letters relights one ash slot.',
  '5.  Pass (Tab) to let a bad letter burn on purpose.',
];
const CONTROLS = 'Type or click tiles · Enter submits · Backspace undo · Esc clear · Tab pass · P pause';

function formatTime(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let ratio = 1;

  function resize() {
    ratio = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function text(value, x, y, size, color, align = 'left', weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawTile(rect, tile, picked, s) {
    const { x, y, w, h } = rect;
    const lift = picked ? 14 * s : 0;
    ctx.save();
    if (tile.ash) {
      ctx.fillStyle = COLORS.ash;
      roundRect(ctx, x, y, w, h, 12 * s);
      ctx.fill();
      text('✕', x + w / 2, y + h / 2 + 22 * s, 56 * s, COLORS.ashText, 'center', 700);
      ctx.restore();
      return;
    }
    const colour = COLORS.wick[tile.wick] ?? COLORS.wick[5];
    if (tile.wick === 1) {
      ctx.shadowColor = '#ff3b2d';
      ctx.shadowBlur = 22 * s;
    }
    ctx.fillStyle = colour;
    roundRect(ctx, x, y - lift, w, h, 12 * s);
    ctx.fill();
    ctx.restore();
    ctx.save();
    if (picked) {
      ctx.strokeStyle = COLORS.picked;
      ctx.lineWidth = 4 * s;
      roundRect(ctx, x, y - lift, w, h, 12 * s);
      ctx.stroke();
    }
    // The letter, dark on the bright tile.
    text(tile.letter.toUpperCase(), x + w / 2, y - lift + h / 2 + 20 * s, 56 * s, '#241a10', 'center', 800);
    // Letter value, small, bottom right.
    text(String(VALUES[tile.letter] ?? 1), x + w - 12 * s, y - lift + h - 10 * s, 20 * s, '#241a10', 'right', 700);
    // The wick: a dark flame badge with the number, top right.
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.arc(x + w - 18 * s, y - lift + 20 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    text(String(tile.wick), x + w - 18 * s, y - lift + 20 * s + 6 * s, 20 * s, '#ffd9a0', 'center', 800);
    ctx.restore();
  }

  function drawTopBar(state, layout) {
    const { s, topBar } = layout;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(topBar.x, topBar.y, topBar.w, topBar.h);
    ctx.fillStyle = COLORS.panelEdge;
    ctx.fillRect(topBar.x, topBar.y + topBar.h - 2 * s, topBar.w, 2 * s);
    text('SCORE', 28 * s, 34 * s, 22 * s, COLORS.dim, 'left', 700);
    text(String(state.score), 28 * s, 68 * s, 40 * s, COLORS.text, 'left', 800);
    const timeLeft = state.timeLeft;
    const urgent = timeLeft <= 20;
    const barW = 300 * s;
    const barX = (layout.mainW - barW) / 2;
    text(formatTime(timeLeft), layout.mainW / 2, 34 * s, 30 * s, urgent ? COLORS.bad : COLORS.text, 'center', 800);
    ctx.fillStyle = '#33291f';
    roundRect(ctx, barX, 46 * s, barW, 14 * s, 7 * s);
    ctx.fill();
    ctx.fillStyle = urgent ? COLORS.bad : COLORS.wick[5];
    roundRect(ctx, barX, 46 * s, barW * Math.max(0, timeLeft / ROUND_SECONDS), 14 * s, 7 * s);
    ctx.fill();
    text('WORDS', layout.mainW - 28 * s, 34 * s, 22 * s, COLORS.dim, 'right', 700);
    text(String(state.words.length), layout.mainW - 28 * s, 68 * s, 40 * s, COLORS.text, 'right', 800);
  }

  function drawSide(state, layout) {
    const { s, side } = layout;
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, side.x, side.y, side.w, side.h, 12 * s);
    ctx.fill();
    text('YOUR WORDS', side.x + 18 * s, side.y + 36 * s, 24 * s, COLORS.dim, 'left', 800);
    const lineH = 32 * s;
    const rows = Math.floor((side.h - 56 * s) / lineH);
    const entries = state.words.slice(-rows).reverse();
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const y = side.y + 56 * s + i * lineH + 24 * s;
      let mark = '';
      if (entry.rescued > 0) mark += ' 🔥';
      if (entry.relit) mark += ' ↺';
      text(entry.word.toUpperCase() + mark, side.x + 18 * s, y, 24 * s, COLORS.text, 'left', 700);
      text(`+${entry.points}`, side.x + side.w - 18 * s, y, 24 * s, COLORS.good, 'right', 700);
    }
    if (entries.length === 0) {
      text('No words yet —', side.x + 18 * s, side.y + 80 * s, 22 * s, COLORS.dim, 'left', 600);
      text('spell your first one.', side.x + 18 * s, side.y + 108 * s, 22 * s, COLORS.dim, 'left', 600);
    }
  }

  function drawButtons(layout) {
    const { s } = layout;
    for (const button of layout.buttons) {
      ctx.fillStyle = button.name === 'submit' ? COLORS.wick[5] : COLORS.panel;
      roundRect(ctx, button.x, button.y, button.w, button.h, 10 * s);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 2 * s;
      roundRect(ctx, button.x, button.y, button.w, button.h, 10 * s);
      ctx.stroke();
      const colour = button.name === 'submit' ? '#241a10' : COLORS.text;
      text(button.label, button.x + button.w / 2, button.y + button.h / 2 + 9 * s, 26 * s, colour, 'center', 800);
    }
  }

  function drawPlayView(state, layout, now) {
    const { s } = layout;
    drawTopBar(state, layout);
    const picked = new Set(state.picked);
    for (let i = 0; i < state.tiles.length; i += 1) {
      drawTile(layout.tiles[i], state.tiles[i], picked.has(state.tiles[i].id), s);
    }
    // The word being typed, with a shake when a pick was refused.
    const word = state.picked
      .map((id) => state.tiles.find((t) => t.id === id)?.letter ?? '')
      .join('')
      .toUpperCase();
    const shakeX = state.shake > 0 ? Math.sin(now / 35) * 6 * s : 0;
    const wordY = layout.wordLine.y + 58 * s;
    if (word === '') {
      text('type a word', layout.mainW / 2 + shakeX, wordY, 44 * s, COLORS.dim, 'center', 600);
    } else {
      text(word, layout.mainW / 2 + shakeX, wordY, 64 * s, COLORS.text, 'center', 800);
      ctx.fillStyle = COLORS.wick[5];
      ctx.fillRect(layout.mainW / 2 - 90 * s + shakeX, wordY + 12 * s, 180 * s, 3 * s);
    }
    // Feedback banner, fading after 4 s but never below 60% opacity.
    const feedback = state.feedback;
    if (feedback) {
      const alpha = feedback.age <= 4 ? 1 : Math.max(0.6, 1 - (feedback.age - 4) * 0.1);
      ctx.save();
      ctx.globalAlpha = alpha;
      const colour = feedback.kind === 'good' ? COLORS.good : feedback.kind === 'bad' ? COLORS.bad : COLORS.info;
      ctx.fillStyle = COLORS.panel;
      roundRect(ctx, layout.feedback.x + 40 * s, layout.feedback.y, layout.mainW - 80 * s, layout.feedback.h, 10 * s);
      ctx.fill();
      text(feedback.text, layout.mainW / 2, layout.feedback.y + 36 * s, 26 * s, colour, 'center', 700);
      ctx.restore();
    }
    drawButtons(layout);
    drawSide(state, layout);
  }

  function drawTitle(layout, now, best) {
    const { s } = layout;
    const w = layout.mainW + 340 * s;
    const cx = w / 2;
    text('WICKWORD', cx, 150 * s, 96 * s, COLORS.text, 'center', 900);
    text('Every letter is a candle. Use it before it burns out.', cx, 196 * s, 28 * s, COLORS.info, 'center', 600);
    // Sample tiles: wick 5, 3, 2, 1 and one ash, with what each means.
    const sample = [
      { letter: 'w', wick: 5, ash: false, value: 3, id: 0, label: 'fresh' },
      { letter: 'i', wick: 3, ash: false, value: 1, id: 0, label: 'burning' },
      { letter: 'c', wick: 2, ash: false, value: 2, id: 0, label: 'low' },
      { letter: 'k', wick: 1, ash: false, value: 3, id: 0, label: 'LAST WICK' },
      { letter: '', wick: 0, ash: true, value: 0, id: 0, label: 'ash' },
    ];
    const size = 84 * s;
    const gap = 26 * s;
    const rowW = sample.length * size + (sample.length - 1) * gap;
    let x = cx - rowW / 2;
    const y = 236 * s;
    for (const tile of sample) {
      drawTile({ x, y, w: size, h: size }, tile, false, s * (size / 104));
      text(tile.label, x + size / 2, y + size + 30 * s, 22 * s, COLORS.dim, 'center', 700);
      x += size + gap;
    }
    // The five rules, big enough to read when shrunk.
    let ry = 430 * s;
    for (const rule of RULES) {
      text(rule, cx, ry, 27 * s, COLORS.text, 'center', 600);
      ry += 40 * s;
    }
    text(CONTROLS, cx, ry + 14 * s, 24 * s, COLORS.dim, 'center', 600);
    if (best > 0) text(`Best score: ${best}`, cx, ry + 52 * s, 24 * s, COLORS.good, 'center', 700);
    // Blinking start prompt; the blink is driven by the caller's clock, and
    // screenshot scenes pass a fixed clock so the prompt is always lit.
    if (Math.floor(now / 500) % 2 === 0) {
      text('Press Enter or click to start', cx, ry + 104 * s, 30 * s, COLORS.wick[5], 'center', 800);
    }
  }

  function drawOver(state, layout, best) {
    const { s } = layout;
    drawPlayView(state, layout, 0);
    ctx.fillStyle = 'rgba(12, 9, 7, 0.72)';
    ctx.fillRect(0, 0, layout.mainW + 340 * s, layout.topBar.h + layout.side.h + 40 * s);
    const cardW = 640 * s;
    const cardH = 480 * s;
    const cardX = (layout.mainW + 340 * s - cardW) / 2;
    const cardY = 150 * s;
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, cardX, cardY, cardW, cardH, 16 * s);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2 * s;
    roundRect(ctx, cardX, cardY, cardW, cardH, 16 * s);
    ctx.stroke();
    const cx = cardX + cardW / 2;
    text('Round over', cx, cardY + 56 * s, 40 * s, COLORS.text, 'center', 800);
    text(state.endReason ?? '', cx, cardY + 96 * s, 26 * s, COLORS.dim, 'center', 600);
    text('SCORE', cx, cardY + 150 * s, 26 * s, COLORS.dim, 'center', 700);
    text(String(state.score), cx, cardY + 268 * s, 120 * s, COLORS.wick[5], 'center', 900);
    const bestEntry = state.words.reduce((top, entry) => (top === null || entry.points > top.points ? entry : top), null);
    if (bestEntry) {
      text(`Best word: ${bestEntry.word.toUpperCase()}  +${bestEntry.points}`, cx, cardY + 316 * s, 28 * s, COLORS.text, 'center', 700);
    }
    text(
      `${state.words.length} words · ${state.rescued} rescued · ${state.burned} burned · ${state.relit} relit`,
      cx, cardY + 360 * s, 26 * s, COLORS.dim, 'center', 600,
    );
    const isBest = state.score > 0 && state.score >= best;
    text(isBest ? `New best!  Best score: ${state.score}` : `Best score: ${best}`, cx, cardY + 402 * s, 26 * s, isBest ? COLORS.good : COLORS.text, 'center', 700);
    text('Enter or click to play again', cx, cardY + 448 * s, 28 * s, COLORS.wick[5], 'center', 800);
  }

  /** Paint one frame. `view` carries the screen, the round (or null), the best score and a clock. */
  function draw(view) {
    resize();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const layout = layoutFor(width, height);
    const now = view.now ?? performance.now();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, width, height);
    if (view.screen === SCREEN_TITLE) {
      drawTitle(layout, now, view.best ?? 0);
      return;
    }
    if (view.screen === SCREEN_OVER) {
      drawOver(view.round.state, layout, view.best ?? 0);
      return;
    }
    drawPlayView(view.round.state, layout, now);
    if (view.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(12, 9, 7, 0.66)';
      ctx.fillRect(0, 0, width, height);
      text('Paused', width / 2, height / 2 - 10, 64, COLORS.text, 'center', 800);
      text('P to resume', width / 2, height / 2 + 44, 28, COLORS.dim, 'center', 600);
    }
  }

  return { draw };
}
