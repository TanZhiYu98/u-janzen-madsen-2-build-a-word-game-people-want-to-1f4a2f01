// The dictionary: the word list from words.js, held once as a Set for
// lookups and once as an array for the autopilot's scans. No DOM here, so
// the node tests can import this module directly.
import { FAMILIAR_RANK, MAX_LEN, MIN_LEN } from './config.js';
import { COMMON } from './commonWords.min.js';
import { WORDS } from './words.min.js';

export const WORD_ARRAY = WORDS.split(' ');
const WORD_SET = new Set(WORD_ARRAY);
const RANK = new Map(COMMON.split(' ').map((word, rank) => [word, rank]));

export function familiarRank(word) {
  return RANK.get(String(word).toLowerCase()) ?? Infinity;
}

export function isFamiliar(word) {
  return familiarRank(word) < FAMILIAR_RANK;
}

/** True when the word is in the list (case-insensitive). */
export function isWord(word) {
  return WORD_SET.has(String(word).toLowerCase());
}

/** Counts of each letter a-z in a string, as a 26-long array. */
export function letterCounts(text) {
  const counts = new Array(26).fill(0);
  for (const ch of String(text).toLowerCase()) {
    const code = ch.charCodeAt(0) - 97;
    if (code >= 0 && code < 26) counts[code] += 1;
  }
  return counts;
}

/** True when every letter of `word` can be taken from `letters`. */
export function spellable(word, letters) {
  const have = letterCounts(letters);
  const need = letterCounts(word);
  for (let i = 0; i < 26; i += 1) {
    if (need[i] > have[i]) return false;
  }
  return true;
}

/**
 * Every listed word that can be spelled from `letters`, between the minimum
 * length and the number of letters given. A straight scan: only the
 * autopilot calls it, a few times per screenshot, never per frame.
 */
export function candidates(letters) {
  const found = [];
  const top = Math.min(MAX_LEN, letters.length);
  for (const word of WORD_ARRAY) {
    if (word.length < MIN_LEN || word.length > top) continue;
    if (spellable(word, letters)) found.push(word);
  }
  return found;
}
