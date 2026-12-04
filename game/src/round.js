// The rules engine: the rack, the words, the burning wicks, the score and
// the timer. No DOM in this file — the node tests import it directly, and
// the renderer only reads `state` and calls the methods below.
import {
  BURN_PENALTY, CHAIN_MAX, MAX_LEN, MIN_LEN, MIN_LIVE, RACK_SIZE, RELIGHT_LEN,
  RESCUE_BONUS, ROUND_SECONDS, VALUES, WICK_START,
} from './config.js';
import { isWord } from './dictionary.js';
import { createBag } from './letterBag.js';

export function createRound(random) {
  const bag = createBag(random);
  let nextId = 1;

  const state = {
    tiles: [],
    picked: [],
    score: 0,
    timeLeft: ROUND_SECONDS,
    words: [],
    played: new Set(),
    rescued: 0,
    burned: 0,
    relit: 0,
    chain: 0,
    bestChain: 0,
    lastTurn: null,
    over: false,
    endReason: null,
    feedback: null,
    shake: 0,
  };

  /** Letters of the live tiles other than the ids given (for the draw guard). */
  function liveLetters(skipId, skipId2) {
    const letters = [];
    for (const tile of state.tiles) {
      if (!tile.ash && tile.id !== skipId && tile.id !== skipId2) letters.push(tile.letter);
    }
    return letters;
  }

  function newTile(replaceId = -1) {
    const tile = { id: nextId, letter: '', wick: WICK_START, ash: false };
    nextId += 1;
    tile.letter = bag.drawFor(liveLetters(tile.id, replaceId));
    return tile;
  }

  function liveTiles() {
    return state.tiles.filter((tile) => !tile.ash);
  }

  /** The word the player has picked, in pick order. */
  function word() {
    let text = '';
    for (const id of state.picked) {
      const tile = state.tiles.find((t) => t.id === id);
      if (tile) text += tile.letter;
    }
    return text;
  }

  /**
   * Age every live tile the player did not use: its wick drops by one, and a
   * tile at zero turns to ash. Returns the slots and letters that burned out.
   */
  function ageUnused(used) {
    const slots = [];
    const letters = [];
    for (const [index, tile] of state.tiles.entries()) {
      if (tile.ash || used.has(tile.id)) continue;
      tile.wick -= 1;
      if (tile.wick <= 0) {
        tile.ash = true;
        slots.push(index);
        letters.push(tile.letter);
      }
    }
    state.burned += slots.length;
    return { slots, letters };
  }

  function say(kind, text) {
    state.feedback = { kind, text, age: 0 };
  }

  function fail(text) {
    say('bad', text);
    state.shake = 0.3;
  }

  function checkSnuffed() {
    if (!state.over && liveTiles().length < MIN_LIVE) end('Snuffed out');
  }

  function end(reason) {
    state.over = true;
    state.endReason = reason;
    state.picked = [];
  }

  function typeLetter(ch) {
    if (state.over) return;
    const letter = String(ch).toLowerCase();
    if (state.picked.length >= MAX_LEN) {
      state.shake = 0.3;
      return;
    }
    let best = null;
    for (const tile of state.tiles) {
      if (tile.ash || tile.letter !== letter || state.picked.includes(tile.id)) continue;
      if (best === null || tile.wick < best.wick) best = tile;
    }
    if (best === null) {
      state.shake = 0.3;
      return;
    }
    state.picked.push(best.id);
    state.lastTurn = null;
  }

  function toggleTile(index) {
    if (state.over) return;
    const tile = state.tiles[index];
    if (!tile || tile.ash) return;
    const at = state.picked.indexOf(tile.id);
    if (at !== -1) state.picked.splice(at, 1);
    else if (state.picked.length < MAX_LEN) state.picked.push(tile.id);
    else {
      state.shake = 0.3;
      return;
    }
    state.lastTurn = null;
  }

  function backspace() {
    if (state.picked.pop() !== undefined) state.lastTurn = null;
  }

  function clear() {
    if (state.picked.length) state.lastTurn = null;
    state.picked = [];
  }

  function scoreTurn(used) {
    let base = 0;
    let rescues = 0;
    for (const tile of state.tiles) {
      if (!used.has(tile.id)) continue;
      base += VALUES[tile.letter] ?? 1;
      if (tile.wick === 1) rescues += 1;
    }
    const chainNext = rescues ? Math.min(state.chain + 1, CHAIN_MAX) : 0;
    return { points: base * (used.size - 2) + rescues * RESCUE_BONUS * chainNext, rescues, chainNext };
  }

  function preview() {
    const text = word();
    if (!text) return null;
    if (text.length < MIN_LEN) return { ok: false, reason: 'need 3+ letters' };
    if (!isWord(text)) return { ok: false, reason: 'not a word yet' };
    if (state.played.has(text)) return { ok: false, reason: 'already played' };

    const used = new Set(state.picked);
    const red = liveTiles().filter((tile) => tile.wick === 1);
    const burnsOut = red.filter((tile) => !used.has(tile.id)).map((tile) => tile.id);
    const savedLetters = red.filter((tile) => used.has(tile.id)).map((tile) => tile.letter);
    // Submit ages tiles first, so a long word can relight a slot it just burned.
    const relights = text.length >= RELIGHT_LEN && (burnsOut.length > 0 || state.tiles.some((tile) => tile.ash));
    return { ok: true, word: text, ...scoreTurn(used), burnsOut, relights, savedLetters };
  }

  function submit() {
    if (state.over) return;
    const text = word();
    if (text === '') return;
    if (text.length < MIN_LEN) {
      fail('Too short — words need 3 letters');
      return;
    }
    if (!isWord(text)) {
      fail(`${text.toUpperCase()} isn't a word`);
      return;
    }
    if (state.played.has(text)) {
      fail(`${text.toUpperCase()} already played`);
      return;
    }
    const used = new Set(state.picked);
    const { points, rescues: rescuedNow, chainNext } = scoreTurn(used);
    const saved = [];
    for (const [index, tile] of state.tiles.entries()) {
      if (used.has(tile.id) && tile.wick === 1) saved.push(index);
    }
    // Age first, so the fresh tiles that replace the used ones start at a
    // full wick instead of burning on the turn they arrive.
    const { slots: burned, letters: burnedNow } = ageUnused(used);
    for (const id of used) {
      const at = state.tiles.findIndex((t) => t.id === id);
      state.tiles[at] = newTile(id);
    }
    let relit = -1;
    if (text.length >= RELIGHT_LEN) {
      const ashAt = state.tiles.findIndex((t) => t.ash);
      if (ashAt !== -1) {
        state.tiles[ashAt] = newTile(state.tiles[ashAt].id);
        state.relit += 1;
        relit = ashAt;
      }
    }
    state.score = Math.max(0, state.score + points - burnedNow.length * BURN_PENALTY);
    state.words.push({ word: text, points, rescued: rescuedNow, relit: relit >= 0 });
    state.played.add(text);
    state.rescued += rescuedNow;
    state.chain = chainNext;
    state.bestChain = Math.max(state.bestChain, chainNext);
    // At most one slot relights per turn. Index zero is a valid relight.
    state.lastTurn = { saved, relit, burned };
    state.picked = [];
    let message = `+${points} ${text.toUpperCase()}`;
    if (rescuedNow > 0) {
      const multiplier = chainNext > 1 ? ` ×${chainNext}` : '';
      message += ` · rescued ${rescuedNow}${multiplier} +${rescuedNow * RESCUE_BONUS * chainNext}`;
    }
    if (relit >= 0) message += ' · relit!';
    if (burnedNow.length > 0) message += ` · ${burnedNow.join('').toUpperCase()} burned −${burnedNow.length * BURN_PENALTY}`;
    say('good', message);
    checkSnuffed();
  }

  function pass() {
    if (state.over) return;
    state.picked = [];
    const { slots: burned, letters: burnedNow } = ageUnused(new Set());
    state.chain = 0;
    state.lastTurn = { saved: [], relit: -1, burned };
    state.score = Math.max(0, state.score - burnedNow.length * BURN_PENALTY);
    if (burnedNow.length > 0) say('info', `Passed · ${burnedNow.join('').toUpperCase()} burned −${burnedNow.length * BURN_PENALTY}`);
    else say('info', 'Passed · every wick −1');
    checkSnuffed();
  }

  function tick(dt) {
    if (state.over) return;
    state.timeLeft -= dt;
    if (state.feedback) state.feedback.age += dt;
    state.shake = Math.max(0, state.shake - dt);
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      end("Time's up");
    }
  }

  /** The highest-scoring word so far (earliest wins a tie), or null. */
  function bestWord() {
    let best = null;
    for (const entry of state.words) {
      if (best === null || entry.points > best.points) best = entry;
    }
    return best;
  }

  for (let i = 0; i < RACK_SIZE; i += 1) state.tiles.push(newTile());

  return {
    state, word, liveTiles, typeLetter, toggleTile, backspace, clear,
    submit, pass, tick, bestWord, preview, scoreTurn,
  };
}
