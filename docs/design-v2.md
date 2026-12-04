# Wickword v2: design

v1 ranked 100th of 5,671. The judge works mostly from the screenshots. In v1 they show a working game, so criterion 1 is met, but the game looks like a losing fight played with letter soup. v2 keeps the rules, the 12 source files and the candle twist. It changes what each frame shows and adds two small mechanics that make every guess easier to read.

## Diagnosis (checked against screenshots/ and the code)

| Shot | What the judge sees | Cause in code |
|---|---|---|
| 1-start | Clear rules, legend and controls. Plain black, and it reads like a rules sheet. | `render.js` uses a flat `COLORS.bg` and has no flame art. |
| 2-play | 6 red tiles and 2 ash slots, a 3-letter prefix ("ANN"), "Passed · UY burned −20", and words like WEYARD, QUIPU and IWI. Lots of empty dark space. | `shots.js` passes until a red tile and an ash slot exist, then types only 3 letters. `autopilot.js` 'best' maximises points, which favours rare words. |
| 3-end | The modal hides the rack. The stats read "0 burned · 0 relit". The best word is QUOIFS and the list is NOOIT, ABOMA, KUTCHA… | `drawOver` puts the modal over the main area. 'best' play never lets anything burn. The dictionary has no frequency data. |

The core problem: none of the frames show the burn race being won. The twist is there, but only as punishment.

## v2 changes, and which criterion each one serves

1. **Familiar words (crit. 2, 4).** Add a vendored rank file, `game/src/commonWords.min.js`. It holds the dictionary's 3–8 letter words in frequency order, at most 8,000 of them (about 50 KB). The source is google-10000-english `20k.txt`, which v1 already cites for its 7–8 letter words. `dictionary.js` gains `familiarRank(word)` and `isFamiliar(word)`. The autopilot gets a new style, `'natural'`, that only plays familiar words. **Cost:** none in the dossier, because `*.min.js` is classed as vendored and only counted, not shown. It adds about 50 KB to game/, far under the 48 MiB cap. Play is unchanged: the full 46k list still accepts any valid word.
2. **Live verdict line (crit. 2: "readable feedback on every guess").** `round.preview()` checks the word being typed without changing anything. It returns whether the word is valid, its points, the rescues, the relight, and which unpicked tiles would burn out. The renderer prints it under the word, e.g. `✓ CANDLE +44 · saves K · relights 1` or `✗ not a word yet`. Each tile that would turn to ash shows a small "burns!" tag, and each red tile in the pick shows "SAVE". This is the "next tile burns" warning, and it costs no new state.
3. **Rescue chain (crit. 2).** Rescuing on consecutive words builds a chain. The rescue bonus becomes `RESCUE_BONUS × chain`, with chain capped at 3, so ×1, ×2, ×3. A word that rescues nothing, or a Pass, resets the chain. The top bar shows `🔥 CHAIN ×2`, and the feedback line says `rescued 1 ×2 +20`. Players get a reason to chase red tiles on purpose, so the burn becomes a race. The first rescue is still +10, so the existing scoring test keeps passing.
4. **Feel and polish (crit. 3, 4).** A new module, `candleTile.js`, takes over tile drawing from `render.js`. Each tile has a flame above it whose height and glow scale with the wick: tall and amber at 5, a small red flicker at 1. Ash slots get a smoke wisp. The background becomes a warm radial gradient (dark ember at the edges, a soft amber pool under the rack). The rack moves up to leave room for the flames. A permanent one-line rules strip at the foot of the play area fills the empty band and keeps the twist on every play frame: `Unused tiles burn · red = rescue +10 (chain ×3) · 5+ letters relight ash`. The feedback line puts gains first in green (`+44 CANDLE · rescued K ×2 +20 · relit!`) and burn-outs last as a small red tail. Unchanged: the top bar, the side list, the buttons, and the hit-test geometry for tiles and buttons (same sizes, only the y position changes).
5. **End frame (crit. 1, 3).** There is no modal over the rack any more. The round-over screen still draws the rack (top) and the word list (side). The results card replaces the word, verdict, feedback and buttons band under the rack. It shows the end reason, the score, the best word, and the line `N words · R rescued · B burned · L relit · best chain ×C`. The staging guarantees burned ≥ 1 and relit ≥ 1, and that every word played is familiar.
6. **Four screenshots (crit. 1, 2).** Order:
   1. `1-start`: the cover, which keeps its rules and legend and gains flames and the warm background.
   2. `2-play`: a healthy mid-game with a long word fully typed and the verdict showing a rescue and a relight to come.
   3. `3-rescue`: the frame straight after that word is submitted: SAVED and RELIT badges on the slots, a green feedback burst, and the chain chip.
   4. `4-end`: the round-over card with the rack still visible.

   Shots 2 and 3 are a before/after pair of the twist. That is the strongest evidence for "fresh twist, readable feedback". A 2×2 contact sheet shrinks each frame, but tile letters (56 px at 1280) and the verdict line (30 px) stay readable at about 1/3 scale. I recommend 4 shots.
7. **Structure (crit. 5).** Still 12 source files plus one: `candleTile.js` (draws one candle tile). The data file `commonWords.min.js` is vendored, not source. Each file keeps a single job.

## Play-shot staging (exact)

- **Seed:** 1 (`shots.json`). Clock: `round.tick(7)` after each turn, so 180 s minus about 6×7 s leaves around 2:18 on the timer, which looks like early mid-game.
- **Script:** each turn uses `'natural'` play, except turn 2, which is a Pass. Dumping a bad letter is rule 5 and seeds a future ash slot.
- **Search:** play turns one at a time, up to 14 in total. After each turn, test the target predicate:
  - `words ≥ 5`
  - at least 1 ash slot
  - at least 1 live red tile (wick 1)
  - at least 4 live tiles with wick ≥ 3
  - a familiar, unplayed word of 5 or more letters exists that uses a red tile (it rescues and relights)

  Stop at the first turn that passes. If none passes, keep the turn whose frame scores highest on `frameScore` (see the pseudocode).
- **Frame:** type that rescuing 5+ letter word in full, without submitting. The word line shows it, the verdict reads `✓ … · saves X · relights 1`, the burn-out tags mark any doomed tiles, and the side list shows 5–6 familiar words. The last real feedback (from the previous word) stays visible. Typing the whole word, not half of it, lets the verdict show a valid result. The coordinator suggested a half-typed word, but a valid verdict reads better.
- **Rescue shot:** the same staging, then `round.submit()` and nothing else. Feedback is at age 0, `state.lastTurn` holds the saved, relit and burned slot indices, and the renderer badges those slots.

## End-shot staging

`'natural'` every turn, with a Pass every 5th turn, so tiles really burn. Then `tick(8)` until the timer runs out. Natural play skips words it doesn't know (it passes when no familiar candidate exists), so burns happen honestly. Target: over, burned ≥ 1, relit ≥ 1, score > 0, every played word familiar. If seed 1 misses, the implementer may change the pass period (5 → 4 or 6) and record the change. Never edit pixels.

## Data flow

`commonWords.min.js` → `dictionary.js` (`familiarRank`) → `autopilot.js` (`'natural'`) → `shots.js` (scripts and predicates) → `main.js` → `render.js` + `candleTile.js`.
`round.js` adds `chain`, `bestChain`, `lastTurn` and `preview()`. `render.js` calls `round.preview()` once per frame. That is one dictionary lookup and an O(8) pass. `layout.js` adds the `verdict`, `rulesStrip` and `overCard` rects and moves `tileY`.

## Edge cases

- An empty pick gives `preview()` → `null` and no verdict line. A 1–2 letter pick gives "need 3+ letters".
- Played before → `✗ already played`.
- A preview with an ash slot present but a word under 5 letters → no relight note.
- The chain caps at 3. Pass resets it. Submitting an invalid word doesn't change it (state is untouched).
- `lastTurn` is cleared on the next pick or pass. The renderer fades badges with `feedback.age`, which is 0 in shots.
- No familiar candidate for natural play → Pass (in shots only).
- Familiarity never affects whether a word is valid in play.
- Titles and labels stay at 22 px or more at 1280×800.

## Test plan (node --test tests/wickword.test.js)

**Existing 11 tests stay green.** The play-shot test's assertions (red tile, ash, ≥5 words, feedback, a pick) hold by design.

**New tests:**
1. `commonWords` loads: rank-ordered, at least 1,500 words for the hand-picked fallback (3,000 for the frequency source), all inside the dictionary. `isFamiliar('candle')` is true and `isFamiliar('quipu')` is false.
2. `'natural'` only returns familiar words and plays them across 10 seeded turns.
3. `preview()` doesn't mutate state (deepEqual before and after). It reports valid/points/rescues/relight/burnsOut, and its points equal the points `submit()` then scores.
4. Chain: two consecutive rescuing words give +10 and then +20. A Pass resets the chain to 0.
5. Play shot is healthy: at least 4 live tiles have wick ≥ 3, the typed word is ≥ 5 letters and valid, `preview().rescues ≥ 1`, `preview().relights` is true, and every played word is familiar.
6. Rescue shot: `lastTurn.saved` and `lastTurn.relit` are non-empty, and the feedback is 'good'.
7. End shot: burned ≥ 1, relit ≥ 1, the best word is familiar, and all words are familiar.
8. All shots are deterministic (deepEqual of two stagings for play, rescue and end).

Screenshots are rendered after implementation from `shots.json` (4 entries). Each must be ≤ 256 KiB JPEG, 1280×800.
