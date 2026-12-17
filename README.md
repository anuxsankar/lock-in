# Lock-In: Are We Home Yet?

A betting trivia party game for 2 to 4 players around one laptop or big screen. You're trapped inside a forgotten cartoon, *Are We Home Yet?*, hosted by Mr. Pickles. The only way out is a show good enough for the finale to air, so you claim you know answers, bluff, and bet on each other.

One person drives the keyboard for the whole table. Everything is out in the open: nobody types in secret, and spectators shout along.

## Play

- **Online:** https://anuxsankar.github.io/lock-in/ (GitHub Pages)
- **Offline:** download the repo and open `index.html`. No server, no build step, no network; the fonts ship with the game.

One episode is about 15 minutes. It saves after every move, so a refresh can be resumed from the cast screen.

## An episode

Title card → Mr. Pickles → Captain Scroll shows the route → **3 stops** (Wobbly Woods, Puddlejump Pier, Grumble Bridge) → the finale → home to Sunnyside Hollow.

Each stop is 4 claim turns and one **show round** (a group emoji rebus). Between stops is a **checkpoint**.

### A claim turn

1. **Pick a tile.** 4 categories × Single, Double, Triple (pays ×1, ×2, ×3). Clear a category and a new one unlocks.
2. **Claim or fold.** Bet 5, 10, Half or All in that you know it, without saying it. Fold costs 5.
3. **Back, Doubt or Pass.** Everyone else, in turn. Back wins with the claimer at the tile's rate; Doubt wins your amount if they're wrong and pays the rate if they're right.
4. **Answer.** Said out loud; the driver locks A to D.
5. **Double down or hold.** Doubling down doubles the claim and every Doubt. Backs never change.
6. **Steal.** If the claimer is wrong, the answer stays hidden and everyone else can tap a different answer or pass. Right pickers split the pot; a right ghost comes back.
7. **Reveal.** Marbles roll out of the jar to the winners.

### Gold Stars and ghosts

- **Gold Stars** are the ratings. Triples, big claims, Doubts, Presses and caught bluffs push them up; folds pull them down. 30 airs the finale.
- **Ghosts.** Hit 0 marbles and you're a ghost at once. At each checkpoint, fewest marbles becomes a ghost too. Ghosts get no questions but Back or Doubt for free: each right call takes 10 off their revive cost (40 to start). Once per stop, a ghost can **haunt** the player picking, who must take a Triple.
- **Revive.** At the next checkpoint, the living chip in to bring a ghost back, or try a free group rebus. In a 2-player game the ghost goes straight to the rebus.
- Anyone still a ghost at the finale stays in the cartoon.

## Keys for the driver

Every button shows its key. `Enter` continues, `Z` undoes, `?` or `Esc` opens the rules. On the board, `1` to `4` picks a category and `S`, `D`, `T` the tile.

## Code

- `js/engine.js` pure rules: `reduce(state, action)`, seeded randomness, no DOM.
- `js/app.js` the UI: one `controls()` list per phase drives buttons, keys and the key strip.
- `js/art.js` hand-built SVG: player shapes, Mr. Pickles, Captain Scroll, the route.
- `data/questions.json` → `js/questions.js` with `npm run build:questions`.
- `npm test` runs the rules tests, including a fuzz of 400 random episodes.

See `NOTES.md` for the calls this build makes where the design was still open.
