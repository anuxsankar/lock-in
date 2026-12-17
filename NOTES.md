# Build notes: calls made for v0

The rules draft and the screens canvas left some things open. These are the calls this build makes. Each is easy to change; most are a constant in `js/engine.js` (`CONFIG`) or one function.

## Scope

- **No wildcard act yet.** The game runs Act 1 (board) then Act 2 (board, stakes double), then the final wager. Coin Call, Higher or Lower and Eye Test are left for a later version. That makes a 4-player game 16 turns instead of 20.
- **No sound yet**, and no chip-flying animations. Right and wrong use a flash or a shake, the word, and a tick or cross, never red and green.
- The **banner timer** is a visual guide only. Nothing happens when it runs out.

## Rules calls

| Open point | v0 call |
| --- | --- |
| Minimum stake | 2 in Act 1, 4 in Act 2. Maximum 10, or your chips if fewer. |
| Act 2 changes | Fresh board (categories not used in Act 1 come first), minimum stake doubles, and turn order reverses. |
| Who bets first | Bettors go in turn order starting with the player after the Answerer, so the first bettor rotates every turn rather than every lap. |
| Doubt cap | Up to the Answerer's stake, and no more than you could pay at the tile's odds (your chips divided by 1, 2 or 3). This replaces "a third of your chips", which would block most Easy Doubts. |
| Back cap | Up to the Answerer's stake and your chips. |
| Press | Only allowed when the Answerer could cover the doubled loss (twice the stake plus twice every Doubt). |
| Short on chips | Nobody goes below 0; a player who can't cover a payment pays what they have. At the end of any turn, a player on 0 gets a 5-chip loan, taken off the final score. |
| Hard tile rule | On a player's last turn of an act, if they haven't taken a Hard tile and one is left, only Hard tiles can be picked. Seats show "H owed" until they do. |
| Fold | Costs the act's minimum stake, which starts the pot. The steal opens with all four options. The folder can't bid in the first steal but can in the last one. |
| Steal bids | Minimum bid 1, each bid at least 1 more than the top bid, and no more than your chips. "Fewest chips bids first" is shown as guidance; the driver enters bids in whatever order they're shouted. |
| Steal on a Hard tile | A successful steal on a Hard tile also wins the jackpot, same as the Answerer getting it right. |
| Nobody bids, or both steals miss | The correct answer is shown and the pot goes to the jackpot. |
| Final wager | Players wager 0 to all their chips, from last place to first (ranked by chips minus loans). Then each player tells the driver their answer quietly; the screen shows only a padlock until everyone has answered. |
| Turn order | Closest Guess by default; ties are broken at random. Dice roll is the quick option. |
| Awards | Biggest turn, Master thief (most steals), Sharpest doubter (most Doubts that paid). |

## Interface calls

- **Help is `Esc` (or `?`), not `H`**, because `H` picks a Hard tile on the board.
- **Dice roll is `Ctrl R`**, because a bare `R` would type into the guess boxes.
- **Steal input is steppers, not typing:** the next bid starts at one more than the top bid; `←` `→` (or the − + buttons) change it, and a bidder's seat number (or their button) places it.
- **Final wager is a stepper too**, with None, Half and All in shortcuts.
- **Undo (`Z`)** steps back through up to 300 moves, including across turns.
- **Saving:** every move is saved in the browser (`localStorage`). The start screen offers to resume an unfinished game.
- **Look (v0.1, after Anu's feedback):** plain and flat. Geist typeface (Vercel with Basement Studio, open licence, shipped with the game). The banner is the action line with the acting player's name in their colour, not a full colour bar.
- **Scaling:** the page scales with the window up to a 24 px base size and a 90rem-wide layout, so very large screens show the same page centred instead of stretched.
- **Mode tint:** the room colour shifts subtly for Act 2 (bluer), the steal (wine) and the final wager and results (warmer).
- **Grouping:** players' own info (chips, this turn's move, tags) stays on their seat; table info (jackpot, live pot, act, turn, minimum stake) sits in one Table panel at the end of the rail. Each decision's number, stepper, payouts and buttons sit together in one panel.
- **Coins:** when any chip count, the pot or the jackpot changes, coins rain into the number (gain) or fly out of it (loss) and the number counts over.
