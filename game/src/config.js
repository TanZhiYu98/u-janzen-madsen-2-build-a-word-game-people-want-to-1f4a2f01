// Wickword tuning: every number the rules use lives here, so the game can be
// rebalanced without touching the engine, the drawing or the input.
export const RACK_SIZE = 8;
export const WICK_START = 5;
export const ROUND_SECONDS = 180;
export const MIN_LEN = 3;
export const MAX_LEN = 8;
export const RELIGHT_LEN = 5;
export const RESCUE_BONUS = 10;
export const CHAIN_MAX = 3;
export const FAMILIAR_RANK = 6000;
export const BURN_PENALTY = 10;
export const MIN_LIVE = 3;
export const STEP = 1 / 60;
export const BEST_KEY = 'wickword.best';

// Letter values: the familiar Scrabble-style bands, 1 for the everyday
// letters up to 5 for Q and Z.
export const VALUES = {
  a: 1, b: 2, c: 2, d: 2, e: 1, f: 3, g: 2, h: 3, i: 1, j: 4, k: 3, l: 1,
  m: 2, n: 1, o: 1, p: 2, q: 5, r: 1, s: 1, t: 1, u: 1, v: 3, w: 3, x: 4,
  y: 3, z: 5,
};

// Draw weights, roughly English letter frequency, so the rack usually holds
// usable letters while the rare ones still show up often enough to matter.
export const WEIGHTS = {
  e: 12, a: 9, i: 9, o: 8, n: 6, r: 6, t: 6, l: 4, s: 4, u: 4, d: 4, g: 3,
  b: 2, c: 2, m: 2, p: 2, f: 2, h: 2, v: 2, w: 2, y: 2, k: 1, j: 1, x: 1,
  q: 1, z: 1,
};

export const VOWELS = 'aeiou';

// Candle palette: the wick colours run from calm amber at 5 down to urgent
// red at 1, so the danger of a tile reads at a glance.
export const COLORS = {
  bgGlow: '#3a2414',
  bgEdge: '#0f0a07',
  flame: { core: '#fff2c4', mid: '#ffb43c', edge: '#ff5a1f' },
  smoke: 'rgba(180,160,140,0.35)',
  panel: '#221b16',
  panelEdge: '#3a2f26',
  text: '#f5e9d3',
  dim: '#b8a88f',
  good: '#8fd07a',
  bad: '#ff7a6e',
  info: '#e8c268',
  wick: { 5: '#e8b34a', 4: '#e09a3e', 3: '#e07f2e', 2: '#dd5f24', 1: '#d93a2b' },
  ash: '#4a423b',
  ashText: '#8a7d6e',
  picked: '#fff3d6',
};
