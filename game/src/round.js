// The rules engine: the rack, the words, the burning wicks, the score and
// the timer. No DOM in this file — the node tests import it directly, and
// the renderer only reads `state` and calls the methods below.
import {
  BURN_PENALTY, MAX_LEN, MIN_LEN, MIN_LIVE, RACK_SIZE, RELIGHT_LEN,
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
   * tile at zero turns to ash. Returns the letters that burned out.
   */
  function ageUnused(used) {
    const burned = [];
    for (const tile of state.tiles) {
      if (tile.ash || used.has(tile.id)) continue;
      tile.wick -= 1;
      if (tile.wick <= 0) {
        tile.ash = true;
        burned.push(tile.letter);
      }
    }
    state.burned += burned.length;
    return burned;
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
  }

  function toggleTile(index) {
    if (state.over) return;
    const tile = state.tiles[index];
    if (!tile || tile.ash) return;
    const at = state.picked.indexOf(tile.id);
    if (at !== -1) state.picked.splice(at, 1);
    else if (state.picked.length < MAX_LEN) state.picked.push(tile.id);
    else state.shake = 0.3;
  }

  function backspace() {
    state.picked.pop();
  }

  function clear() {
    state.picked = [];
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
    let base = 0;
    let rescuedNow = 0;
    for (const id of used) {
      const tile = state.tiles.find((t) => t.id === id);
      base += VALUES[tile.letter] ?? 1;
      if (tile.wick === 1) rescuedNow += 1;
    }
    // Age first, so the fresh tiles that replace the used ones start at a
    // full wick instead of burning on the turn they arrive.
    const burnedNow = ageUnused(used);
    let points = base * (text.length - 2) + rescuedNow * RESCUE_BONUS;
    for (const id of used) {
      const at = state.tiles.findIndex((t) => t.id === id);
      state.tiles[at] = newTile(id);
    }
    let relitNow = false;
    if (text.length >= RELIGHT_LEN) {
      const ashAt = state.tiles.findIndex((t) => t.ash);
      if (ashAt !== -1) {
        state.tiles[ashAt] = newTile(state.tiles[ashAt].id);
        state.relit += 1;
        relitNow = true;
      }
    }
    state.score = Math.max(0, state.score + points - burnedNow.length * BURN_PENALTY);
    state.words.push({ word: text, points, rescued: rescuedNow, relit: relitNow });
    state.played.add(text);
    state.rescued += rescuedNow;
    state.picked = [];
    let message = `+${points} ${text.toUpperCase()}`;
    if (rescuedNow > 0) message += ` · rescued ${rescuedNow} +${rescuedNow * RESCUE_BONUS}`;
    if (relitNow) message += ' · relit!';
    if (burnedNow.length > 0) message += ` · ${burnedNow.join('').toUpperCase()} burned −${burnedNow.length * BURN_PENALTY}`;
    say('good', message);
    checkSnuffed();
  }

  function pass() {
    if (state.over) return;
    state.picked = [];
    const burnedNow = ageUnused(new Set());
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
    submit, pass, tick, bestWord,
  };
}
