# WICKWORD — design

## Problem
Replace the starter (Block Dodger) with one small, complete, original word game for desktop Chrome:
keyboard + mouse, static files under `game/`, no network, no build step, word list embedded under `game/`.
One round takes about 3 minutes. A judge mostly sees three screenshots (`?shot=start|play|end&seed=1`), shrunk
to a 768x480 contact sheet, so each one has to explain itself: the rules and the twist, words and feedback
mid-round, and the end of a round.

## The twist: letters burn down
You have a rack of **8 letter tiles**, and each one is a candle with a **wick**: a number from 5 down to 1.
- Spell a word (3+ letters) from rack tiles. The tiles you use are replaced with fresh ones (wick 5).
- **Every tile you did not use loses 1 from its wick.** When a wick goes past 1, the tile **burns out**: it turns to
  ash, the slot is dead, and you lose 10 points.
- If you use a tile on its **last wick (1, red)** you **rescue** it for +10.
- A word of **5+ letters relights** one ash slot (the leftmost) with a fresh tile.
- **Pass** (Tab or the button) plays no word, but every wick still drops by 1. Use it to let a bad letter (Q, J) burn on purpose.

So it isn't a "find the longest word" game: you have to spend your awkward letters before they burn, and choose
between a safe short word that rescues a red Z or a long word that relights a slot. The clock runs down, the
candles burn down, and every word is a triage call. Turns are counted per word, not per second, so the wicks
punish neglect, not slow typing.

## Scoring (and how to maximise it)
- Word points = (sum of letter values) × (length − 2). Values: common letters 1 (AEIOULNRST), 2 (DGBCMP),
  3 (FHKVWY), 4 (JX), 5 (QZ).
- +10 per rescued tile (used while its wick is 1). −10 per burnout. The score never goes below 0.
- The round ends when the 180 s timer runs out, or earlier if fewer than 3 live tiles remain.
- To maximise: play long words (the length multiplier grows fast), and work red tiles into them. Count the
  red and orange tiles before every word. Spend high-value letters early rather than passing them to ash. Use 5+
  letter words to win back ash slots. Pass only to get rid of a letter you can't use.

## Controls
Type letters (each picks the matching live, unpicked tile, preferring the **lowest wick**). Click a tile to
add or remove it. Backspace removes the last letter, Esc clears, Enter submits, Tab passes. Enter or click starts and
restarts the game. P pauses.

## Modules (game/src/, one job each)
| file | job |
|---|---|
| `config.js` | constants: rack size 8, wick 5, round 180 s, min word 3, relight length 5, bonuses, letter values and weights, colours, font sizes |
| `random.js` | seeded mulberry32 RNG (kept from the starter) |
| `words.js` | data only: `WORDS`, one space-separated string of lowercase words, 3–8 letters, a–z only |
| `dictionary.js` | builds the lookup Set once; `isWord`, `spellableFrom(rack)` for the autopilot |
| `letterBag.js` | weighted letter draws with a vowel balance guard |
| `round.js` | the rules engine (no DOM): rack, selection, submit, pass, wick ticks, score, timer, log, events |
| `layout.js` | pixel rects for tiles, buttons, panels from canvas size (shared by render + input hit tests) |
| `input.js` | keyboard + mouse → action objects |
| `render.js` | draws the title/how-to, play, paused and end screens on canvas |
| `autopilot.js` | picks a word for a rack (best or hurried), used only by shots |
| `shots.js` | stages deterministic start/play/end scenes from a seed |
| `main.js` | boot, URL params, screen state machine, loop, a11y status line, best score in localStorage |

`index.html` holds the canvas and a visually hidden `role=status` line, with the title changed to Wickword.

## Data flow
`input` → actions → `main` (screen state) → `round` methods → state + events → `render` paints state;
`main` writes the latest event's message to `#status`. `round` uses `letterBag` (with the seeded `random`) and
`dictionary` (from `words.js`). `shots` drives a `round` with `autopilot` and fixed time steps, then `render` paints it once.

## Screens (built for 1280x800, readable at 768x480)
- **Start / how to play**: big title, a sample row of 4 tiles showing wick 5/3/2/1 (cool to red), 5 short numbered
  rules (spell / unused tiles burn / red rescue +10 / 5+ relights ash / pass), one controls line, "Press Enter or click to start".
- **Play**: top bar with score, timer bar and words count. The rack sits in the centre: big tiles, the wick number on each, and
  the tile colour set by its wick (5–4 calm amber, 3 orange, 2 deep orange, 1 red with a glow, ash grey with a ✕). Picked tiles
  lift up. Below that is the current word in large letters and a feedback banner (green "+42 FROZE · rescued Z +10",
  red "ZORQ isn't a word", grey "Q burned −10"). The right panel lists played words with points, newest first.
  Buttons: Submit, Clear, Pass.
- **End**: "Round over" with the final score huge, the best word with its points, stats (words, rescued, burned, relit),
  the last ~10 words, best score, and "Enter to play again". The final rack is shown dimmed under it so the burn theme stays visible.

Minimum on-canvas text size is 22 px at 1280 wide (about 13 px on the contact sheet), and key numbers are 40 px or more.

## Edge cases
- A letter not in the rack, or already picked → ignore and shake the word line briefly. A duplicate letter picks the next matching tile.
- Too short, not a word, or already played → red feedback. No wick change and no penalty (only lost time).
- Enter on an empty word → no-op. Pass when the round is over → no-op.
- The timer reaches 0 while a word is half typed → the word is dropped and the end screen shows.
- Fewer than 3 live tiles → the round ends early ("Snuffed out").
- Deadlock (no word possible) → Pass is always available. Draws keep ≥2 vowels and ≥2 consonants among live tiles where possible.
- Hidden tab or blur → auto-pause (the timer stops). A frame stall over 0.25 s is dropped.
- Window resize → layout is recomputed every frame from the canvas size (with devicePixelRatio).
- localStorage unavailable → best score lasts only for this visit.
- Unknown or invalid `?shot` → start scene. A missing seed → random seed.

## Test plan
- **Unit (node:test, in `tests/` at the repo root, not under game/)**: the dictionary loads and has more than 15k words with
  none outside a–z or 3–8 letters; scoring formula examples; wick tick, burnout, rescue, relight, pass; selection prefers lowest wick;
  invalid words leave state unchanged; the round ends on time and on <3 live tiles; same seed → identical rack sequence.
- **Shots**: `stageShot('play', seed 1)` twice → deep-equal state. The play scene must contain at least one red tile, at least one ash
  tile, at least 5 logged words and a visible feedback message. The end scene must be over with a nonzero score.
- **Browser**: headless Chrome renders the 3 shot URLs at 1280x800 → JPEG ≤256 KiB each. Check by eye at 768x480 that the
  rules, words and feedback, and final score are readable. There must be no console errors and no network requests beyond game/ files.
- **Playthrough**: one manual 3-minute round with keyboard only and one with mouse only.
- **Packaging (later stage)**: `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, and the dossier is ≤160 KiB.
