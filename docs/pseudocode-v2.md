# Wickword v2: pseudocode

This is pseudocode, not final code. Only what changes is listed. Every other line of v1 stays as it is.

## game/src/commonWords.min.js (new, vendored data)

```
// header comment: source (google-10000-english 20k.txt, the list v1 already cites),
// the filter rule, the word count, and why this is a .min.js data file (vendored).
export const COMMON = "the and for ... "     // one line, space separated, most frequent first
```

How to build it (one-off, offline, script not shipped):

```
for each word in 20k.txt, in order:
    keep it if it matches /^[a-z]{3,8}$/ and is in WORD_ARRAY
stop after 8,000 words
apply the v1 profanity blocklist
```

## config.js

```
+ FAMILIAR_RANK = 6000      // rank below this counts as a familiar word (tune it: the shots must read clean)
+ CHAIN_MAX = 3
+ COLORS additions:
    bgGlow  '#3a2414'
    bgEdge  '#0f0a07'
    flame   { core '#fff2c4', mid '#ffb43c', edge '#ff5a1f' }
    smoke   'rgba(180,160,140,0.35)'
```

## dictionary.js

```
import { COMMON } from './commonWords.min.js'
RANK = new Map(COMMON.split(' ').map((w, i) => [w, i]))

familiarRank(word) -> RANK.get(lower(word)) ?? Infinity
isFamiliar(word)   -> familiarRank(word) < FAMILIAR_RANK
```

`isWord` and `candidates` are unchanged.

## round.js

New state fields: `chain: 0`, `bestChain: 0`, `lastTurn: null`.

```
scoreTurn(usedIds):                      // shared by preview() and submit(); pure
    base = sum of VALUES over the used tiles
    rescues = count of used tiles with wick == 1
    chainNext = rescues > 0 ? min(chain + 1, CHAIN_MAX) : 0
    points = base * (len - 2) + rescues * RESCUE_BONUS * max(chainNext, 1)
    return { points, rescues, chainNext }

preview():                                // no state change
    text = word();  if text == '' return null
    if len < MIN_LEN        return { ok: false, reason: 'need 3+ letters' }
    if !isWord(text)        return { ok: false, reason: 'not a word yet' }
    if played.has(text)     return { ok: false, reason: 'already played' }
    used = Set(picked)
    { points, rescues, chainNext } = scoreTurn(used)
    burnsOut = ids of live tiles not in used with wick == 1
    relights = len >= RELIGHT_LEN and any tile is ash
    savedLetters = letters of the used tiles with wick == 1
    return { ok: true, word: text, points, rescues, chainNext, burnsOut, relights, savedLetters }

submit():   same order as v1, except:
    { points, rescues, chainNext } = scoreTurn(used)     // replaces the inline sum
    saved  = indices of the used slots whose tile had wick 1   (record before replacing)
    burned = indices of slots that turned to ash in ageUnused  (ageUnused also returns indices)
    relit  = the ash index that relit, or -1
    chain = chainNext;  bestChain = max(bestChain, chain)
    lastTurn = { saved, relit, burned }
    message, gains first:
        "+P WORD"
        + (rescues ? " · rescued R" + (chain > 1 ? " ×" + chain : "") + " +" + rescueBonus : "")
        + (relit ? " · relit!" : "")
        + (burned ? " · X burned −N" : "")
    say('good', message)

pass():   v1 behaviour, plus: chain = 0; lastTurn = { saved: [], relit: -1, burned: <indices> }
typeLetter / toggleTile / clear:   on any change to the pick, set lastTurn = null
```

**Check:** the v1 scoring test makes one rescue with chain 0 → chainNext 1 → bonus 10. The result is unchanged.

## autopilot.js

```
chooseWord(round, style):
    list = candidates(live letters) minus played
    if style == 'natural':
        list = list.filter(isFamiliar)
        if list empty: return null           // the caller passes
        value(w) = scoreWord(round, w)                       // includes the chain via round.scoreTurn if exposed
                 + (len >= RELIGHT_LEN and ash exists ? 15 : 0)
                 + (uses a red tile ? 8 : 0)                 // chases rescues, like a good player
                 - familiarRank(w) / 1000                    // breaks ties toward commoner words
        return the argmax of value (ties go to the earlier word in alphabetical order)
    'best' and 'hurried' stay as they are (the tests use them)

+ rescuingLongWord(round):   // used by the shot staging
    return the highest-scoring familiar, unplayed candidate of length >= RELIGHT_LEN
           that uses at least one live wick-1 tile, or null
```

`scoreWord` should call `round.scoreTurn` on the matching ids so that chain bonuses match exactly. Export `scoreTurn` from the round object for this.

## shots.js

```
playTurn(round, style):  w = chooseWord(round, style);  w ? (spell; submit) : pass;  round.tick(7)

healthy(round) =
    words >= 5 and any ash and any live wick 1
    and count(live tiles with wick >= 3) >= 4
    and rescuingLongWord(round) != null

frameScore(round) = 3*[any ash] + 3*[any red] + count(wick >= 3) + min(words, 6)
                  + 5*[rescuingLongWord != null]

stageMidGame(seed):                            // shared by play and rescue
    round = createRound(createRandom(seed))
    bestSnapshot = null
    for turn in 1..14:
        playTurn(round, turn == 2 ? PASS : 'natural')
        if over: break
        if healthy(round): return round
        remember the turn with the highest frameScore (replay to it afterwards,
        so the result stays deterministic)
    rebuild the round and replay to the remembered turn; return it

stageShot(name, seed):
    'start'  -> title (unchanged)
    'play'   -> r = stageMidGame(seed); w = rescuingLongWord(r) ?? chooseWord(r,'natural')
                spell(r, w)            // the full word, NOT submitted
                return { screen: PLAY, round: r }
    'rescue' -> the same as play, then r.submit(); return { screen: PLAY, round: r }
    'end'    -> r = new round; turn = 0
                while not over and turn < 60:
                    if turn % PASS_EVERY == PASS_EVERY - 1: r.pass() else playTurn(r,'natural')
                    r.tick(8); turn++
                return { screen: OVER, round: r }      // PASS_EVERY = 5
    anything else -> title
```

## layout.js

```
tileY      = 0.30 * height          (was 0.36; makes room for flames, 70*s above the tiles)
wordLine   = below the tiles as before
verdict    = { y: wordLine.bottom + 2*s, h: 40*s }
feedback   = below verdict   (each later rect shifts down by the verdict height)
buttons    = below feedback
rulesStrip = { x: 40*s, y: height - 64*s, w: mainW - 80*s, h: 44*s }
overCard   = { x: 40*s, y: wordLine.y, w: mainW - 80*s, h: rulesStrip.bottom - wordLine.y }
```

`hit()` is unchanged. Tile and button rects keep their sizes.

## candleTile.js (new: draws one candle tile)

```
export drawCandleTile(ctx, rect, tile, opts{ picked, s, tag, badge, now })
    if tile.ash: grey slab, ✕, a smoke wisp (2 bezier curves, smoke colour); badge if given; return
    lift = picked ? 14s : 0
    flameH = (10 + tile.wick * 9) * s                 // wick 5 -> 55s, wick 1 -> 19s
    flicker = now ? sin(now/90 + tile.id) * 2s : 0     // shots pass now = 0 -> static
    glow: radial gradient centred on the flame base, radius flameH*1.6, flame.mid -> transparent
    flame: teardrop path (quadratic curves), fill edge -> mid -> core (3 nested, scaled 1, .7, .4)
    wick stub: a 3s dark line between the flame and the tile
    body: the v1 tile (wick colour, red shadow at wick 1, picked outline, letter, value, wick badge)
    tag (from preview):  'SAVE' green pill under the tile | 'burns!' red pill under the tile
    badge (lastTurn):    'SAVED +R' green | 'RELIT' amber | 'ASH' red, over the top of the tile
```

## render.js

```
background(): fill bgEdge, then a radial gradient centred under the rack (bgGlow -> bgEdge)
drawTile -> drawCandleTile (the title legend uses it too, so the cover gains flames)

drawPlayView:
    pv = round.preview()                        // render now receives the round object, not only state
    tags: picked wick-1 ids -> 'SAVE'; pv.ok and pv.burnsOut ids -> 'burns!'
    badges, while lastTurn and feedback.age < 1.5: saved -> SAVED, relit -> RELIT, burned -> ASH
    word line as v1 (the underline width follows the word width)
    verdict line, 30*s:
        ok  -> green "✓ WORD +P" + (rescues ? " · saves K" + (chainNext>1 ? " ×c" : "") : "")
                                 + (relights ? " · relights 1" : "")
                                 + (burnsOut ? " · " + n + " burn out" in red : "")
        !ok -> dim "✗ " + reason
    feedback: v1 banner; good text in green; the " · X burned" tail drawn in red (split at " · " + burned)
    rules strip: panel pill, 22*s dim text:
        "Unused tiles burn · red = rescue +10, chain ×3 · 5+ letters relight ash"
    top bar: if chain >= 1, a chip "🔥 CHAIN ×c" between the timer and WORDS
    side list unchanged

drawOver (replaces the modal):
    drawPlayView pieces: background, top bar, rack (no tags), side list   // rack stays visible
    in overCard: panel, "Round over · <reason>", score 96*s, "Best word: WORD +P",
        stats chips: "N words", "R rescued" (green), "B burned" (red), "L relit" (amber), "best chain ×C"
        best-score line and "Enter or click to play again"
    no full-screen dim

RULES[2] = '3.  Use a red tile (wick 1) to rescue it: +10, chains to ×3.'
```

## main.js

`renderer.draw` receives `round` (it already does). `runShot` accepts `'rescue'`. Nothing else changes.

## shots.json

```
1-start.jpg  ?shot=start&seed=1
2-play.jpg   ?shot=play&seed=1
3-rescue.jpg ?shot=rescue&seed=1
4-end.jpg    ?shot=end&seed=1
```

Delete the old `3-end.jpg` when re-rendering.

## tests/wickword.test.js (additions)

These are the new tests 1–8 listed in design-v2.md. Assert the exact behaviour, and check determinism with `deepEqual` on two stagings for each shot name.
