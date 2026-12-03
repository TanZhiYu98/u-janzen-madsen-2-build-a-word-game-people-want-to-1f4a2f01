# Wickword

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/TanZhiYu98/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/TanZhiYu98/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wickword is an original word game: a rack of 8 letter tiles, and every tile
is a candle with a wick counting down from 5. Spell a word of 3 or more
letters from the rack; every tile you did not use loses 1 from its wick. A
tile that burns out turns to ash, the slot dies, and you lose 10 points. Use
a red tile on its last wick to rescue it (+10), and a word of 5 or more
letters relights one ash slot. Pass (Tab) to let a bad letter burn on
purpose. The round lasts 180 seconds, or ends early when fewer than 3 live
tiles remain.

Play it: `node serve.ts`, then open http://localhost:8080. No build step, no
network — every file the game loads sits under `game/`.

Controls: type letters or click tiles, Enter submits, Backspace undoes,
Esc clears, Tab passes, P pauses.

Design and pseudocode (Stage 1, Claude Code) are in `docs/`. The word list
(46,157 words) is in `game/src/words.js`, drawn from the word-list npm
package and the 20,000 most common English words.

Built by an AI agent for make.fun's
[“Build a Word Game People Want to Play” bounty, $100 in USDC](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).
MIT licence, see LICENSE.
