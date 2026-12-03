# WICKWORD — pseudocode

Plain ES modules under `game/src/`, with no DOM in config/random/words/dictionary/letterBag/round/autopilot (so node:test can import them).
Delete the starter's `world.js`. Rewrite `index.html`, `config.js`, `input.js`, `render.js`, `shots.js` and `main.js`.

## config.js
```
RACK_SIZE = 8; WICK_START = 5; ROUND_SECONDS = 180; MIN_LEN = 3; MAX_LEN = 8
RELIGHT_LEN = 5; RESCUE_BONUS = 10; BURN_PENALTY = 10; MIN_LIVE = 3
STEP = 1/60; BEST_KEY = 'wickword.best'
VALUES  = {a..: 1 for AEIOULNRST, 2 for DGBCMP, 3 for FHKVWY, 4 for JX, 5 for QZ}
WEIGHTS = English-ish frequencies (e:12 a:9 i:9 o:8 n:6 r:6 t:6 l:4 s:4 u:4 d:4 g:3 b:2 c:2 m:2 p:2
          f:2 h:2 v:2 w:2 y:2 k:1 j:1 x:1 q:1 z:1)
VOWELS = 'aeiou'
COLORS: bg, panel, text, good, bad, info, wick[5..1], ash
```

## random.js
Keep the starter's `createRandom(seed)` unchanged.

## words.js
`export const WORDS = "able about above ..."`: one string, lowercase, space-separated, sorted, deduplicated, 3–8 letters,
/^[a-z]+$/, no proper nouns or abbreviations, ~20–40k words (a public-domain list such as ENABLE or 12dicts, filtered
for common words, offensive words removed). Note the source and licence in a top-of-file comment. Target ≤ 400 KB.

## dictionary.js
```
SET = new Set(WORDS.split(' '))                       // built once at import
isWord(w)        -> SET.has(w.toLowerCase())
letterCounts(s)  -> array[26] of counts
spellable(word, letters) -> every count in letterCounts(word) <= letterCounts(letters)
candidates(letters) -> all words w in SET with MIN_LEN<=len<=len(letters) and spellable(w, letters)
                       (linear scan; only autopilot calls it; cache the list as an array at import)
```

## letterBag.js
```
createBag(random):
  table = cumulative WEIGHTS
  drawLetter(): r = random()*total; return first letter whose cumulative > r
  drawFor(liveLetters):        // liveLetters = letters of the other live tiles
    v = vowels in liveLetters; c = consonants
    if v < 2: draw until vowel (max 20 tries)
    elif c < 2: draw until consonant
    else drawLetter()
```

## round.js
```
createRound(random):
  bag = createBag(random)
  state = { tiles: [8 x {id, letter, wick, ash:false}], picked: [] /*tile ids in order*/,
            score:0, timeLeft:ROUND_SECONDS, words: [] /*{word, points, rescued, relit}*/,
            played:Set, rescued:0, burned:0, relit:0, over:false, endReason:null,
            feedback:null /*{kind:'good'|'bad'|'info', text, age}*/, shake:0, nextId }
  fill each tile via newTile() with bag.drawFor(current live letters)

  newTile(): {id:nextId++, letter: bag.drawFor(liveLettersExcluding slot), wick: WICK_START, ash:false}
  live(): tiles that are not ash
  word(): picked ids -> letters joined

  typeLetter(ch):
    if over: return
    choices = live tiles with letter==ch and not picked
    if none or picked.length==MAX_LEN: shake=0.3; return
    pick the choice with the smallest wick (tie: leftmost); push its id

  toggleTile(index):           // mouse
    t = tiles[index]; if ash or over: return
    if t.id in picked: remove it from picked (keep order of the rest) else push if < MAX_LEN

  backspace(): picked.pop();   clear(): picked = []

  submit():
    w = word(); if w=='' : return
    if len<MIN_LEN -> fail("Too short")
    if !isWord(w)  -> fail(`${W} isn't a word`)
    if played has w -> fail(`${W} already played`)
    usedSet = picked ids
    points = sum(VALUES[l]) * (len-2)
    rescuedNow = count used tiles with wick==1; points += rescuedNow*RESCUE_BONUS
    burnedNow = ageUnused(usedSet)                     // age FIRST, so fresh tiles start at full wick
    replace every used tile with newTile()
    relitNow = false
    if len >= RELIGHT_LEN and some ash slot: leftmost ash slot = newTile(); relitNow = true; relit++
    score = max(0, score + points - burnedNow.length*BURN_PENALTY)
    log {word:w, points, rescued:rescuedNow, relit:relitNow}; played.add(w); rescued += rescuedNow
    picked = []
    feedback good: `+${points} ${W}` + (rescuedNow? ` · rescued ${n} +${n*10}`) + (relitNow? ' · relit!')
               + (burnedNow? ` · ${letters} burned −${10*n}`)
    checkSnuffed()

  pass():
    if over: return
    picked = []; burnedNow = ageUnused(empty set)
    score = max(0, score - burnedNow.length*BURN_PENALTY)
    feedback info: burnedNow? `Passed · ${letters} burned −${..}` : 'Passed · every wick −1'
    checkSnuffed()

  ageUnused(usedSet):
    burned = []
    for each live tile whose id is not in usedSet: wick -= 1; if wick == 0: ash=true; burned.push(letter)
    this.burned += burned.length; return burned

  fail(text): feedback bad text; shake = 0.3; picked unchanged (player edits it)

  checkSnuffed(): if live().length < MIN_LIVE: end('Snuffed out')
  tick(dt): if over return; timeLeft -= dt; feedback.age += dt; shake = max(0, shake-dt)
            if timeLeft <= 0: timeLeft = 0; picked = []; end("Time's up")
  end(reason): over = true; endReason = reason
  bestWord(): the log entry with the most points (tie: earliest)
  return { state, typeLetter, toggleTile, backspace, clear, submit, pass, tick, bestWord }
```
Feedback text uses UPPERCASE words. The message stays visible until it is replaced (render fades it after 4 s but not below 60% alpha).

## layout.js
```
layoutFor(w, h):            // CSS pixels; everything scales by s = min(w/1280, h/800)
  topBar   = {x:0, y:0, w, h:80s}
  side     = {x:w-340s, y:100s, w:320s, h:h-120s}           // word log
  main     = area left of side
  tiles[i] = 8 squares, size 104s, gap 14s, centred in main at y = 0.36h
  wordLine = centred under tiles, height 90s
  feedback = under wordLine, height 56s
  buttons  = Submit / Clear / Pass row under feedback, 170s x 60s each
  return {s, topBar, side, tiles, wordLine, feedback, buttons}
hit(layout, x, y) -> {kind:'tile', index} | {kind:'button', name} | null
```

## input.js
```
createInput(canvas, getLayout, onAction):
  keydown:
    a–z (no ctrl/meta/alt)  -> {type:'letter', ch}
    Backspace -> 'back'; Escape -> 'clear'; Enter -> 'confirm'; Tab -> 'pass' (preventDefault)
    p -> 'pause'
  pointerdown on canvas: h = hit(getLayout(), x, y)
    tile -> {type:'tile', index}; button -> {type:name}; else {type:'click'}
  blur / visibilitychange hidden -> {type:'autopause'}
```

## render.js
```
createRenderer(canvas): handles DPR resize each frame and returns draw(view)
view = {screen:'title'|'play'|'paused'|'over', round state, best, layout}
drawTile(rect, tile, picked): fill by wick colour (ash -> grey + ✕), letter 56s bold centred, letter value
  small bottom-right, wick number in a flame badge top-right, picked -> raised 14s + white outline, wick 1 -> red glow
title: "WICKWORD" 96s; subtitle "Every letter is a candle. Use it before it burns out."
  sample tiles wick 5,3,2,1 + one ash, labelled; 5 numbered rules (≥26s); controls line; blinking "Press Enter or click to start"
play: topBar: SCORE n | timer bar + m:ss (red under 20 s) | WORDS n
  tiles; wordLine (picked letters, 64s, with shake offset; placeholder "type a word" when empty)
  feedback banner coloured by kind; buttons; side: "YOUR WORDS", newest first, `WORD  +pts` with 🔥/↺ markers for rescue/relit
paused: play + dim overlay "Paused — P to resume"
over: dim the play view, centre card: endReason, "SCORE" 120s, "Best word: X +p", stats row
  (words · rescued · burned · relit), best score (+ "New best!"), "Enter or click to play again"
```

## autopilot.js
```
chooseWord(round, style):           // style 'best' | 'hurried'
  live = live tiles; list = candidates(live letters) minus already played
  if list empty: return null (caller passes)
  score each w: simulate points (base*mult + rescue for the lowest-wick matching tiles)
  'best': max of points + 6*rescues + (len>=5 && ash? 15 : 0)
  'hurried': shortest words only, pick list[0] by alphabetical order (lets tiles burn)
spell(round, w): round.clear(); for ch of w: round.typeLetter(ch)
```

## shots.js
```
stageShot(name, seed):
  round = createRound(createRandom(seed))
  if name not in {play, end}: return {screen:'title', round}
  if play:
    repeat 7 turns: w = chooseWord(round,'best'); every 3rd turn use 'hurried' so some tile goes red or ash
      (null -> pass); spell+submit; round.tick(9)
    ensure at least one wick-1 tile and one ash; if missing, pass until one exists (max 4)
    spell a partial next word (first 3 letters of the next chosen word), leave the feedback from the last submit
    return {screen:'play', round}
  if end:
    loop until round.state.over: w = chooseWord(round, turn%4==3 ? 'hurried':'best'); submit or pass; round.tick(8)
    return {screen:'over', round}
```
The same seed must always give the same scene (no Date or Math.random in this path).

## main.js
```
parse ?shot, ?seed (int or random)
if shot: scene = stageShot(shot, seed); draw twice via rAF; window.__shotReady = true; set #status; return
screen = 'title'; round = createRound(createRandom(seed)); best = readBest()
onAction(a):
  title: confirm/click -> screen='play'
  over:  confirm/click -> round = createRound(createRandom(newSeed)); screen='play'
  paused: pause -> 'play'
  play: letter->typeLetter; tile->toggleTile; back; clear; confirm|submit->submit; pass; pause|autopause->'paused'
  after a play action: status.textContent = feedback text; if round over -> screen='over'; save best
loop(t): dt = min(elapsed, 0.25); accumulate; while acc>=STEP: if screen=='play' round.tick(STEP);
         if round.state.over && screen=='play' -> screen='over', save best
         render.draw({screen, state, best, layout: layoutFor(w,h)})
```
