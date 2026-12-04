// The autopilot: picks a word for a rack, used only by the screenshot
// scenes, never during real play. Natural play favors familiar words and rescues.
import { RELIGHT_LEN } from './config.js';
import { candidates, familiarRank, isFamiliar } from './dictionary.js';

/** Points a word would score from this rack, counting rescues. */
function scoreWord(round, word) {
  const live = round.liveTiles().sort((a, b) => a.wick - b.wick);
  const used = new Set();
  for (const ch of word) {
    const tile = live.find((t) => t.letter === ch && !used.has(t.id));
    used.add(tile.id);
  }
  return round.scoreTurn(used);
}

function unplayedWords(round) {
  const letters = round.liveTiles().map((tile) => tile.letter).join('');
  return candidates(letters).filter((word) => !round.state.played.has(word));
}

export function chooseWord(round, style) {
  const words = unplayedWords(round);
  const list = style === 'natural' ? words.filter(isFamiliar) : words;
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
  let bestScore = -Infinity;
  const hasAsh = round.state.tiles.some((tile) => tile.ash);
  for (const word of list) {
    const { points, rescues } = scoreWord(round, word);
    let value = points;
    if (word.length >= RELIGHT_LEN && hasAsh) value += 15;
    if (style === 'natural') value += (rescues ? 8 : 0) - familiarRank(word) / 1000;
    if (value > bestScore || (style === 'natural' && value === bestScore && word < bestWord)) {
      bestScore = value;
      bestWord = word;
    }
  }
  return bestWord;
}

export function rescuingLongWord(round) {
  let best = null;
  let bestPoints = -Infinity;
  for (const word of unplayedWords(round)) {
    if (word.length < RELIGHT_LEN || !isFamiliar(word)) continue;
    const { points, rescues } = scoreWord(round, word);
    if (rescues && (points > bestPoints || (points === bestPoints && word < best))) {
      best = word;
      bestPoints = points;
    }
  }
  return best;
}

/** Type a word into the round, letter by letter, as a player would. */
export function spell(round, word) {
  round.clear();
  for (const ch of word) round.typeLetter(ch);
}
