// Wickword unit tests (node:test). The game modules are DOM-free, so the
// tests import them straight from game/src and drive the rules engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRandom } from '../game/src/random.js';
import { WORD_ARRAY, candidates, isWord } from '../game/src/dictionary.js';
import { createRound } from '../game/src/round.js';
import { chooseWord, spell } from '../game/src/autopilot.js';
import { stageShot } from '../game/src/shots.js';
import { VALUES } from '../game/src/config.js';

test('dictionary loads: more than 15k words, all a-z, 3-8 letters', () => {
  assert.ok(WORD_ARRAY.length > 15000, `only ${WORD_ARRAY.length} words`);
  for (const word of WORD_ARRAY) {
    assert.match(word, /^[a-z]{3,8}$/, word);
  }
  assert.equal(isWord('apple'), true);
  assert.equal(isWord('APPLE'), true);
  assert.equal(isWord('zzq'), false);
  assert.equal(isWord(''), false);
});

test('same seed deals the same rack', () => {
  const a = createRound(createRandom(42));
  const b = createRound(createRandom(42));
  assert.deepEqual(
    a.state.tiles.map((t) => t.letter),
    b.state.tiles.map((t) => t.letter),
  );
  const c = createRound(createRandom(43));
  assert.notDeepEqual(
    a.state.tiles.map((t) => t.letter),
    c.state.tiles.map((t) => t.letter),
  );
});

test('scoring formula: base x (length - 2), plus rescue, minus burnouts', () => {
  const round = createRound(createRandom(7));
  // Four passes leave every tile on its last wick, none ash yet.
  for (let i = 0; i < 4; i += 1) round.pass();
  assert.equal(round.state.tiles.filter((t) => !t.ash && t.wick === 1).length, 8);
  const letters = round.liveTiles().map((t) => t.letter).join('');
  const word = candidates(letters).find((w) => w.length >= 5);
  assert.ok(word, 'no 5+ letter word on this rack');
  const base = [...word].reduce((sum, ch) => sum + (VALUES[ch] ?? 1), 0);
  const expected = Math.max(0, base * (word.length - 2) + word.length * 10 - (8 - word.length) * 10);
  spell(round, word);
  round.submit();
  assert.equal(round.state.score, expected);
  assert.equal(round.state.rescued, word.length);
  assert.equal(round.state.relit, 1);
});

test('wick tick, burnout and pass', () => {
  const round = createRound(createRandom(11));
  round.pass();
  assert.ok(round.state.tiles.every((t) => t.wick === 4));
  for (let i = 0; i < 4; i += 1) round.pass();
  assert.equal(round.state.burned, 8);
  assert.equal(round.state.over, true);
  assert.equal(round.state.endReason, 'Snuffed out');
});

test('invalid words leave the state unchanged', () => {
  const round = createRound(createRandom(3));
  const letters = round.liveTiles().map((t) => t.letter);
  let bad = null;
  outer: for (const a of letters) {
    for (const b of letters) {
      for (const c of letters) {
        const word = a + b + c;
        if (!isWord(word)) {
          bad = word;
          break outer;
        }
      }
    }
  }
  assert.ok(bad, 'every 3-letter combination is a word?');
  const before = JSON.stringify(round.state.tiles);
  for (const ch of bad) round.typeLetter(ch);
  round.submit();
  assert.equal(round.state.feedback.kind, 'bad');
  assert.equal(round.state.words.length, 0);
  assert.equal(round.state.score, 0);
  assert.equal(JSON.stringify(round.state.tiles), before);
});

test('typing a letter picks the lowest-wick tile holding it', () => {
  let picked = null;
  for (let seed = 1; seed <= 30; seed += 1) {
    const round = createRound(createRandom(seed));
    const word = chooseWord(round, 'best');
    if (word === null) continue;
    spell(round, word);
    round.submit();
    if (round.state.over) continue;
    // After one word, the fresh replacements sit at wick 5 and the rest at 4.
    const byLetter = new Map();
    for (const tile of round.liveTiles()) {
      if (!byLetter.has(tile.letter)) byLetter.set(tile.letter, []);
      byLetter.get(tile.letter).push(tile);
    }
    for (const [letter, tiles] of byLetter) {
      if (tiles.length < 2) continue;
      const wicks = tiles.map((t) => t.wick);
      if (Math.min(...wicks) === Math.max(...wicks)) continue;
      round.typeLetter(letter);
      const chosen = round.state.tiles.find((t) => t.id === round.state.picked[0]);
      assert.equal(chosen.wick, Math.min(...wicks));
      picked = true;
      break;
    }
    if (picked) break;
  }
  assert.ok(picked, 'no seed gave a letter on tiles of different wicks');
});

test('round ends when the timer runs out', () => {
  const round = createRound(createRandom(5));
  round.tick(179);
  assert.equal(round.state.over, false);
  round.tick(1);
  assert.equal(round.state.over, true);
  assert.equal(round.state.endReason, "Time's up");
});

test('a played word cannot be played twice', () => {
  const round = createRound(createRandom(9));
  const word = chooseWord(round, 'best');
  assert.ok(word, 'no word on this rack');
  spell(round, word);
  round.submit();
  assert.equal(round.state.words.length, 1);
  // The same letters may still be on the rack: retype and resubmit.
  spell(round, word);
  if (round.word() === word) {
    round.submit();
    assert.equal(round.state.feedback.kind, 'bad');
    assert.match(round.state.feedback.text, /already played/);
    assert.equal(round.state.words.length, 1);
  }
});

test('shot play is deterministic and shows a real mid-round', () => {
  const first = stageShot('play', 1);
  const second = stageShot('play', 1);
  assert.deepEqual(first.round.state, second.round.state);
  assert.equal(first.screen, 'play');
  assert.ok(first.round.state.tiles.some((t) => !t.ash && t.wick === 1), 'no red tile');
  assert.ok(first.round.state.tiles.some((t) => t.ash), 'no ash tile');
  assert.ok(first.round.state.words.length >= 5, `only ${first.round.state.words.length} words`);
  assert.ok(first.round.state.feedback, 'no feedback message');
  assert.ok(first.round.state.picked.length > 0, 'no partial word typed');
});

test('shot end is over with a nonzero score', () => {
  const scene = stageShot('end', 1);
  assert.equal(scene.screen, 'over');
  assert.equal(scene.round.state.over, true);
  assert.ok(scene.round.state.score > 0, `score is ${scene.round.state.score}`);
  assert.ok(scene.round.state.words.length > 0);
});

test('shot start stages the title', () => {
  const scene = stageShot('start', 1);
  assert.equal(scene.screen, 'title');
  assert.equal(stageShot('bogus', 1).screen, 'title');
});
