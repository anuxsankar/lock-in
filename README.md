# Lock-In

A betting trivia party game for 2 to 4 players around one laptop or big screen. On your turn you pick a tile, see a four-option question, and bet that you know the answer **before** you say it. Everyone else bets on whether you really do. Miss it, and the others bid for the chance to steal the pot.

One person drives the keyboard for the whole table. Everything is out in the open: the bluffing comes from what people say and stake.

## Play

- **Online:** https://anuxsankar.github.io/lock-in/ (GitHub Pages)
- **Offline:** download the repo and open `index.html` in any modern browser. There is no server, no build step and no network use; the font ships with the game.

A game is about 16 turns plus a final wager, around 20 to 25 minutes. It saves after every move, so a refresh or a closed tab can be resumed from the start screen.

## How a turn goes

1. **Pick a tile.** 5 categories by Easy (1 to 1), Medium (2 to 1) and Hard (3 to 1).
2. **Claim or fold.** The Answerer stakes 2 to 10 chips (4 to 10 in Act 2) without saying the answer, or folds for the minimum stake, which sends the question straight to a steal.
3. **Back, Doubt or Pass.** Everyone else bets in turn, up to the Answerer's stake.
4. **Answer.** The Answerer says it out loud; the driver locks it.
5. **Press or hold.** Press doubles the Answerer's stake and every Doubt. Backs never change.
6. **Reveal.** Right: chips move. Wrong: the stake becomes a pot and a **steal auction** opens. The highest bidder pays their bid and answers from the options left. A second miss opens one last steal; if nobody gets it, the pot goes to the **jackpot**, won by the next right answer on a Hard tile.

After two acts on the board, everyone makes a **final wager** (last place first) on one last question. Highest chips minus loans wins.

## Keys for the driver

| Phase | Keys |
| --- | --- |
| Anywhere | `Z` undo, `Esc` rules |
| Turn order | type each guess, `Enter` lock, `Ctrl R` roll dice instead |
| Board | `1`–`5` category, then `E` `M` `H` |
| Claim | `←` `→` or `1`–`9` (`0` = 10) stake, `Enter` claim, `F` fold |
| Betting | `B` Back, `D` Doubt, `P` Pass, digits for amount, `Enter` confirm |
| Answer | `A`–`D` lock the answer |
| Press | `X` Press, `Space` hold |
| Steal | `←` `→` set the next bid, then the bidder's seat number `1`–`4` (rail position) places it; `Enter` sells to the top bid; `N` no bids |
| Final wager | `←` `→` ±1, `↑` `↓` ±5, `Enter` lock |
| Continue screens | `Space` |

Everything also works with the mouse.

## Development

No dependencies. Tests use Node's built-in runner:

```sh
npm test
```

- `js/engine.js` holds all the rules as a pure `reduce(state, action)` function (no DOM), which is why undo and save/resume are simple.
- `js/app.js` renders the banner, stage, seat rail and key strip, and maps keys to actions.
- `data/questions.json` is the question set. After editing it, run `npm run build:questions` to regenerate `js/questions.js` (the game loads questions from a script, not `fetch`, so it works from `file://`).
- `NOTES.md` lists the calls made where the rules or design left something open.

The typeface is Geist, by Vercel with Basement Studio, under the SIL Open Font License (`fonts/OFL.txt`).
