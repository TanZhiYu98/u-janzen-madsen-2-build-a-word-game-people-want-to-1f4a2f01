// Screenshot scenes play the real rules with a fixed seed and clock.
import { createRandom } from './random.js';
import { createRound } from './round.js';
import { chooseWord, rescuingLongWord, spell } from './autopilot.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PASS_EVERY = 5;

function playTurn(round, forcePass = false) {
  const word = forcePass ? null : chooseWord(round, 'natural');
  if (word) {
    spell(round, word);
    round.submit();
  } else {
    round.pass();
  }
  round.tick(7);
}

function stageMidGame(seed) {
  let round = createRound(createRandom(seed));
  let bestTurn = 0;
  let bestScore = -Infinity;
  for (let turn = 1; turn <= 14; turn += 1) {
    playTurn(round, turn === 2);
    const { tiles, words, over } = round.state;
    if (over) break;
    const ash = tiles.some((tile) => tile.ash);
    const red = round.liveTiles().some((tile) => tile.wick === 1);
    const healthy = round.liveTiles().filter((tile) => tile.wick >= 3).length;
    const rescue = red && rescuingLongWord(round) !== null;
    if (words.length >= 5 && ash && red && healthy >= 4 && rescue) return round;
    const score = 3 * Number(ash) + 3 * Number(red) + healthy + Math.min(words.length, 6) + 5 * Number(rescue);
    if (score > bestScore) {
      bestTurn = turn;
      bestScore = score;
    }
  }
  round = createRound(createRandom(seed));
  for (let turn = 1; turn <= bestTurn; turn += 1) playTurn(round, turn === 2);
  return round;
}

export function stageShot(name, seed) {
  if (name === 'play' || name === 'rescue') {
    const round = stageMidGame(seed);
    const word = rescuingLongWord(round) ?? chooseWord(round, 'natural');
    if (word) {
      spell(round, word);
      if (name === 'rescue') round.submit();
    }
    return { screen: SCREEN_PLAY, round, best: round.state.score };
  }

  const round = createRound(createRandom(seed));
  if (name === 'end') {
    for (let turn = 1; turn <= 60 && !round.state.over; turn += 1) {
      if (turn % PASS_EVERY === 0) round.pass();
      else playTurn(round);
      round.tick(8);
    }
    return { screen: SCREEN_OVER, round, best: round.state.score };
  }
  return { screen: SCREEN_TITLE, round, best: 0 };
}
