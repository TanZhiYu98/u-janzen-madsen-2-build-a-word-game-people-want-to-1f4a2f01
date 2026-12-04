// Boot and the one loop: actions are handled as they arrive, the round
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and round over.
//
// ?seed=N fixes the deal. ?shot=start|play|rescue|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRound } from './round.js';
import { layoutFor } from './layout.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, seed);
  let painted = 0;
  function paint() {
    // A fixed clock, so the title's blinking prompt is always lit in shots.
    renderer.draw({ screen: scene.screen, round: scene.round, best: scene.best, now: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let round = createRound(createRandom(seed));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each word's feedback.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    round = createRound(createRandom(Math.floor(Math.random() * 4294967296)));
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Spell a word of 3 or more letters.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (round.state.score > best) {
      best = round.state.score;
      saveBest(best);
    }
    announce(`Round over. Score ${round.state.score}. Best ${best}.`);
  }

  function handleAction(action) {
    if (screen === SCREEN_TITLE) {
      if (action.type === 'confirm' || action.type === 'click') startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (action.type === 'confirm' || action.type === 'click') startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (action.type === 'pause' || action.type === 'confirm') {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY
    if (action.type === 'letter') round.typeLetter(action.ch);
    else if (action.type === 'tile') round.toggleTile(action.index);
    else if (action.type === 'back') round.backspace();
    else if (action.type === 'clear') round.clear();
    else if (action.type === 'confirm' || action.type === 'submit') round.submit();
    else if (action.type === 'pass') round.pass();
    else if (action.type === 'pause' || action.type === 'autopause') {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    const feedback = round.state.feedback;
    if (feedback) announce(feedback.text);
    if (round.state.over) endGame();
  }

  createInput(canvas, () => layoutFor(canvas.clientWidth, canvas.clientHeight), handleAction);

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        round.tick(STEP);
        accumulator -= STEP;
        if (round.state.over) {
          endGame();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw({ screen, round, best });
  }

  announce('Wickword. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
