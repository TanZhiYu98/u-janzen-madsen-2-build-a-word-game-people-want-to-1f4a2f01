// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh round for a fixed number of turns, steered by the
// autopilot, so the frame is what a short game really looks like and the same
// seed always gives the same frame. No clock and no Math.random in this path.
import { createRandom } from './random.js';
import { createRound } from './round.js';
import { chooseWord, spell } from './autopilot.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Stage the named scene from a seed and return the screen to draw over it
 * plus the round that plays it. Any unknown name stages the title scene.
 */
export function stageShot(name, seed) {
  const round = createRound(createRandom(seed));
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, round, best: 0 };
  }
  if (name === 'play') {
    for (let turn = 0; turn < 7; turn += 1) {
      const word = chooseWord(round, turn % 3 === 2 ? 'hurried' : 'best');
      if (word === null) round.pass();
      else {
        spell(round, word);
        round.submit();
      }
      round.tick(9);
      if (round.state.over) break;
    }
    // Make sure the frame shows the burn: at least one tile on its last wick
    // and one ash slot, as a real mid-round would.
    for (let extra = 0; extra < 4; extra += 1) {
      const hasRed = round.state.tiles.some((tile) => !tile.ash && tile.wick === 1);
      const hasAsh = round.state.tiles.some((tile) => tile.ash);
      if ((hasRed && hasAsh) || round.state.over) break;
      round.pass();
      round.tick(9);
    }
    // Leave a word half typed, so the word line shows play in progress.
    const next = chooseWord(round, 'best');
    if (next !== null) {
      round.clear();
      for (const ch of next.slice(0, 3)) round.typeLetter(ch);
    }
    return { screen: SCREEN_PLAY, round, best: round.state.score };
  }
  // End: play until the round ends, hurried every fourth turn so it ends by
  // snuffing out rather than only by the clock.
  let turn = 0;
  while (!round.state.over && turn < 60) {
    const word = chooseWord(round, turn % 4 === 3 ? 'hurried' : 'best');
    if (word === null) round.pass();
    else {
      spell(round, word);
      round.submit();
    }
    round.tick(8);
    turn += 1;
  }
  return { screen: SCREEN_OVER, round, best: round.state.score };
}
