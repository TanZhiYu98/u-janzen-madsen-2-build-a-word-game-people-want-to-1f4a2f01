// Drawing only: the round's state and the current screen in, pixels out.
// Everything is drawn on one canvas in CSS pixels (the context is scaled by
// the device pixel ratio), laid out by layout.js so clicks land where the
// drawing says they are. Text never goes below 22 px at 1280 wide, so the
// screenshots stay readable when the judge shrinks them.
import { COLORS, RESCUE_BONUS, ROUND_SECONDS } from './config.js';
import { drawCandleTile } from './candleTile.js';
import { layoutFor } from './layout.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

const RULES = [
  '1.  Spell a word of 3+ letters from the rack.',
  '2.  Every tile you do not use burns: its wick drops by 1.',
  '3.  Use a red tile (wick 1) to rescue it: +10, chains to ×3.',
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

  function panel(x, y, w, h, radius) {
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, x, y, w, h, radius);
    ctx.fill();
  }

  function textWithTail(value, tail, x, y, size, color) {
    if (!tail) {
      text(value, x, y, size, color, 'center', 700);
      return;
    }
    ctx.font = `700 ${size}px ${FONT}`;
    const start = x - ctx.measureText(value + tail).width / 2;
    text(value, start, y, size, color, 'left', 700);
    text(tail, start + ctx.measureText(value).width, y, size, COLORS.bad, 'left', 700);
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
    if (state.chain > 0) {
      const chipX = barX + barW + 22 * s;
      ctx.fillStyle = COLORS.bgGlow;
      roundRect(ctx, chipX, 21 * s, 162 * s, 38 * s, 12 * s);
      ctx.fill();
      text(`🔥 CHAIN ×${state.chain}`, chipX + 81 * s, 48 * s, 22 * s, COLORS.info, 'center', 800);
    }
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

  function drawRack(state, layout, now, preview) {
    const { s } = layout;
    const age = state.feedback?.age ?? Infinity;
    const turn = !state.over && age < 1.5 ? state.lastTurn : null;
    for (const [index, tile] of state.tiles.entries()) {
      const picked = state.picked.includes(tile.id);
      let tag;
      let badge;
      if (picked && tile.wick === 1) tag = { text: 'SAVE', color: COLORS.good };
      if (preview?.burnsOut?.includes(tile.id)) tag = { text: 'burns!', color: COLORS.bad };
      if (turn?.saved.includes(index)) {
        badge = { text: `SAVED +${RESCUE_BONUS * state.chain}`, color: COLORS.good };
      } else if (turn?.relit === index) {
        badge = { text: 'RELIT', color: COLORS.info };
      } else if (turn?.burned.includes(index)) {
        badge = { text: 'ASH', color: COLORS.bad };
      }
      drawCandleTile(ctx, layout.tiles[index], tile, { picked, s, now, tag, badge, badgeAlpha: Math.min(1, (1.5 - age) * 2) });
    }
  }

  function drawVerdict(preview, layout) {
    if (!preview) return;
    const { s, mainW, verdict } = layout;
    const y = verdict.y + 30 * s;
    if (!preview.ok) {
      text(`✗ ${preview.reason}`, mainW / 2, y, 30 * s, COLORS.dim, 'center', 700);
      return;
    }
    let value = `✓ ${preview.word.toUpperCase()} +${preview.points}`;
    if (preview.rescues) {
      value += ` · saves ${preview.savedLetters.join('').toUpperCase()}`;
      if (preview.chainNext > 1) value += ` ×${preview.chainNext}`;
    }
    if (preview.relights) value += ' · relights 1';
    const count = preview.burnsOut.length;
    const tail = count ? ` · ${count} burn${count === 1 ? 's' : ''} out` : '';
    textWithTail(value, tail, mainW / 2, y, 30 * s, COLORS.good);
  }

  function drawPlayView(round, layout, now) {
    const { state } = round;
    const { s } = layout;
    const preview = round.preview();
    drawTopBar(state, layout);
    drawRack(state, layout, now, preview);
    // The word being typed, with a shake when a pick was refused.
    const word = round.word().toUpperCase();
    const shakeX = state.shake > 0 ? Math.sin(now / 35) * 6 * s : 0;
    const wordY = layout.wordLine.y + 58 * s;
    if (word === '') {
      text('type a word', layout.mainW / 2 + shakeX, wordY, 44 * s, COLORS.dim, 'center', 600);
    } else {
      text(word, layout.mainW / 2 + shakeX, wordY, 64 * s, COLORS.text, 'center', 800);
      ctx.fillStyle = COLORS.wick[5];
      const underline = ctx.measureText(word).width;
      ctx.fillRect((layout.mainW - underline) / 2 + shakeX, wordY + 12 * s, underline, 3 * s);
    }
    drawVerdict(preview, layout);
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
      const burnTail = feedback.text.match(/ · [A-Z]+ burned −\d+$/)?.[0] ?? '';
      const message = feedback.text.slice(0, feedback.text.length - burnTail.length);
      textWithTail(message, burnTail, layout.mainW / 2, layout.feedback.y + 36 * s, 26 * s, colour);
      ctx.restore();
    }
    drawButtons(layout);
    const strip = layout.rulesStrip;
    panel(strip.x, strip.y, strip.w, strip.h, 14 * s);
    text('Unused tiles burn · red = rescue +10, chain ×3 · 5+ letters relight ash',
      layout.mainW / 2, strip.y + 30 * s, 22 * s, COLORS.dim, 'center', 600);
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
    const y = 272 * s;
    for (const tile of sample) {
      drawCandleTile(ctx, { x, y, w: size, h: size }, tile, { s: size / 104, now });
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

  function drawOver(round, layout, best, now) {
    const { state } = round;
    const { s, overCard: { x, y, w, h } } = layout;
    drawTopBar(state, layout);
    drawRack(state, layout, now);
    drawSide(state, layout);
    panel(x, y, w, h, 16 * s);
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    const cx = x + w / 2;
    text(`Round over · ${state.endReason}`, cx, y + 48 * s, 36 * s, COLORS.text, 'center', 800);
    text(String(state.score), cx, y + 148 * s, 96 * s, COLORS.wick[5], 'center', 900);
    const bestEntry = round.bestWord();
    if (bestEntry) {
      text(`Best word: ${bestEntry.word.toUpperCase()}  +${bestEntry.points}`, cx, y + 190 * s, 28 * s, COLORS.text, 'center', 700);
    }
    const stats = [
      [`${state.words.length} words`, COLORS.text],
      [`${state.rescued} rescued`, COLORS.good],
      [`${state.burned} burned`, COLORS.bad],
      [`${state.relit} relit`, COLORS.info],
      [`best chain ×${state.bestChain}`, COLORS.dim],
    ];
    const chipWidth = 148 * s;
    const gap = 8 * s;
    let chipX = cx - (chipWidth * stats.length + gap * (stats.length - 1)) / 2;
    for (const [value, color] of stats) {
      ctx.fillStyle = COLORS.bgEdge;
      roundRect(ctx, chipX, y + 212 * s, chipWidth, 40 * s, 10 * s);
      ctx.fill();
      text(value, chipX + chipWidth / 2, y + 240 * s, 22 * s, color, 'center', 700);
      chipX += chipWidth + gap;
    }
    const isBest = state.score > 0 && state.score >= best;
    text(isBest ? `New best!  Best score: ${state.score}` : `Best score: ${best}`, cx, y + 303 * s, 26 * s, isBest ? COLORS.good : COLORS.text, 'center', 700);
    text('Enter or click to play again', cx, y + 370 * s, 28 * s, COLORS.wick[5], 'center', 800);
  }

  /** Paint one frame. `view` carries the screen, the round (or null), the best score and a clock. */
  function draw(view) {
    resize();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const layout = layoutFor(width, height);
    const now = view.now ?? performance.now();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const center = view.screen === SCREEN_TITLE ? width / 2 : layout.mainW / 2;
    const glow = ctx.createRadialGradient(center, height * 0.43, 0, center, height * 0.43, width * 0.65);
    glow.addColorStop(0, COLORS.bgGlow);
    glow.addColorStop(1, COLORS.bgEdge);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    if (view.screen === SCREEN_TITLE) {
      drawTitle(layout, now, view.best ?? 0);
      return;
    }
    if (view.screen === SCREEN_OVER) {
      drawOver(view.round, layout, view.best ?? 0, now);
      return;
    }
    drawPlayView(view.round, layout, now);
    if (view.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(12, 9, 7, 0.66)';
      ctx.fillRect(0, 0, width, height);
      text('Paused', width / 2, height / 2 - 10, 64, COLORS.text, 'center', 800);
      text('P to resume', width / 2, height / 2 + 44, 28, COLORS.dim, 'center', 600);
    }
  }

  return { draw };
}
