// Pixel rectangles for everything on screen, from the canvas size alone.
// The renderer and the input hit tests share this, so a click always lands
// where the drawing says the tile is. Everything scales by s, so the layout
// is the same at any window size.
import { RACK_SIZE } from './config.js';

export function layoutFor(width, height) {
  const s = Math.min(width / 1280, height / 800);
  const topBar = { x: 0, y: 0, w: width, h: 80 * s };
  const side = { x: width - 340 * s, y: 100 * s, w: 320 * s, h: height - 120 * s };
  const mainW = width - 340 * s;
  const tileSize = 104 * s;
  const tileGap = 14 * s;
  const rowW = RACK_SIZE * tileSize + (RACK_SIZE - 1) * tileGap;
  const tiles = [];
  const firstX = (mainW - rowW) / 2;
  const tileY = 0.30 * height;
  for (let i = 0; i < RACK_SIZE; i += 1) {
    tiles.push({
      x: firstX + i * (tileSize + tileGap),
      y: tileY,
      w: tileSize,
      h: tileSize,
    });
  }
  const wordLine = { x: 0, y: tileY + tileSize + 18 * s, w: mainW, h: 90 * s };
  const verdict = { x: 0, y: wordLine.y + wordLine.h + 2 * s, w: mainW, h: 40 * s };
  const feedback = { x: 0, y: verdict.y + verdict.h + 6 * s, w: mainW, h: 56 * s };
  const rulesStrip = { x: 40 * s, y: height - 64 * s, w: mainW - 80 * s, h: 44 * s };
  const overCard = { x: rulesStrip.x, y: wordLine.y, w: rulesStrip.w, h: rulesStrip.y + rulesStrip.h - wordLine.y };
  const buttonW = 170 * s;
  const buttonH = 60 * s;
  const buttonsY = feedback.y + feedback.h + 18 * s;
  const buttonsW = 3 * buttonW + 2 * 16 * s;
  const buttonsX = (mainW - buttonsW) / 2;
  const buttons = [
    { name: 'submit', label: 'Submit ⏎', x: buttonsX, y: buttonsY, w: buttonW, h: buttonH },
    { name: 'clear', label: 'Clear', x: buttonsX + buttonW + 16 * s, y: buttonsY, w: buttonW, h: buttonH },
    { name: 'pass', label: 'Pass (Tab)', x: buttonsX + 2 * (buttonW + 16 * s), y: buttonsY, w: buttonW, h: buttonH },
  ];
  return { s, topBar, side, mainW, tiles, wordLine, verdict, feedback, buttons, rulesStrip, overCard };
}

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/** What a pointer at (x, y) hit: a tile, a button, or nothing. */
export function hit(layout, x, y) {
  for (let i = 0; i < layout.tiles.length; i += 1) {
    if (inside(layout.tiles[i], x, y)) return { kind: 'tile', index: i };
  }
  for (const button of layout.buttons) {
    if (inside(button, x, y)) return { kind: 'button', name: button.name };
  }
  return null;
}
