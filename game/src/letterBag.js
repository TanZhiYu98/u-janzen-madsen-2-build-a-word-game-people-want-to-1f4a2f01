// The letter bag: weighted draws, with a guard that keeps the live rack
// playable — at least two vowels and two consonants among the live tiles
// whenever the draw can manage it.
import { VOWELS, WEIGHTS } from './config.js';

const LETTERS = Object.keys(WEIGHTS);
const TOTAL = LETTERS.reduce((sum, letter) => sum + WEIGHTS[letter], 0);
// Cumulative weights, so one random roll picks a letter in a single pass.
const RUNNING = [];
{
  let acc = 0;
  for (const letter of LETTERS) {
    acc += WEIGHTS[letter];
    RUNNING.push(acc);
  }
}

export function createBag(random) {
  function drawLetter() {
    const roll = random() * TOTAL;
    for (let i = 0; i < LETTERS.length; i += 1) {
      if (roll < RUNNING[i]) return LETTERS[i];
    }
    return LETTERS[LETTERS.length - 1];
  }

  /**
   * Draw a letter for a new tile, given the letters of the other live tiles.
   * When the rack is short of vowels (or consonants), keep drawing until one
   * turns up, so the player is rarely stuck with an unusable rack.
   */
  function drawFor(liveLetters) {
    let vowels = 0;
    let consonants = 0;
    for (const ch of liveLetters) {
      if (VOWELS.includes(ch)) vowels += 1;
      else consonants += 1;
    }
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const letter = drawLetter();
      if (vowels < 2 && !VOWELS.includes(letter)) continue;
      if (consonants < 2 && VOWELS.includes(letter)) continue;
      return letter;
    }
    return drawLetter();
  }

  return { drawLetter, drawFor };
}
