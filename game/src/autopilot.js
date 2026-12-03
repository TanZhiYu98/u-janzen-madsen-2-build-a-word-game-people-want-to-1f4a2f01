// The autopilot: picks a word for a rack, used only by the screenshot
// scenes, never during real play. Two styles: 'best' plays the strongest
// word it can find, 'hurried' grabs the first short word and lets tiles burn,
// so the play scene shows red and ash tiles like a real mid-round.
import { RELIGHT_LEN, RESCUE_BONUS, VALUES } from './config.js';
import { candidates } from './dictionary.js';

/** Points a word would score from this rack, counting rescues. */
function scoreWord(round, word) {
  const live = round.liveTiles();
  const used = new Set();
  let base = 0;
  let rescues = 0;
  for (const ch of word) {
    const tile = live.find((t) => t.letter === ch && !used.has(t.id));
    if (!tile) return -1;
    used.add(tile.id);
    base += VALUES[ch] ?? 1;
    if (tile.wick === 1) rescues += 1;
  }
  return base * (word.length - 2) + rescues * RESCUE_BONUS;
}

export function chooseWord(round, style) {
  const letters = round.liveTiles().map((tile) => tile.letter).join('');
  const played = round.state.played;
  const list = candidates(letters).filter((word) => !played.has(word));
  if (list.length === 0) return null;
  if (style === 'hurried') {
    // The shortest words first, alphabetical among them: quick, careless play.
    let shortest = list[0];
    for (const word of list) {
      if (word.length < shortest.length) shortest = word;
    }
    return shortest;
  }
  let bestWord = null;
  let bestScore = -1;
  const hasAsh = round.state.tiles.some((tile) => tile.ash);
  for (const word of list) {
    const points = scoreWord(round, word);
    if (points < 0) continue;
    let value = points;
    if (word.length >= RELIGHT_LEN && hasAsh) value += 15;
    if (value > bestScore) {
      bestScore = value;
      bestWord = word;
    }
  }
  return bestWord;
}

/** Type a word into the round, letter by letter, as a player would. */
export function spell(round, word) {
  round.clear();
  for (const ch of word) round.typeLetter(ch);
}
