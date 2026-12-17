# Build notes: v1 (one episode of Are We Home Yet?)

Every number below is in `CONFIG` at the top of `js/engine.js`, so a playtest can change it in one place.

## Defaults for points still open in the design

| Open point | v1 default |
| --- | --- |
| Episode length | 3 stops × 4 claim turns, shared by the living players, plus one show round per stop. |
| Claim presets | 5, 10, Half, All in. Back and Doubt use 5, 10, Half, Max. |
| Doubt cap | Up to the claim, and no more than you could pay at the tile's rate (your marbles ÷ 1, 2 or 3). |
| Steal | A wrong claim opens one steal round before the answer is shown. Everyone else, ghosts too, picks one of the other answers or passes; several can pick the same one. Living joiners pay 5 into the pot (the claimer's lost bet). Right pickers split it, rounded down; a right ghost comes back to life instead (at least 20 marbles). Wrong pickers lose their 5. Any right steal is +2 Gold Stars. |
| Double down | Only offered when the claimer could cover the doubled loss. All in can't double down. |
| Doubled Doubts | A Doubter who can't cover a doubled loss pays what they have, and goes to 0 (a ghost). The Double down button warns that Doubts double. |
| Who's paid first | When a claim is wrong, Doubters are paid before the stake goes to the bank. |
| Gold Stars | claim +1, big claim (half or more) +1, All in +2, Triple +1, each living player's Doubt +1 (free ghost Doubts don't count), Double down +2, caught bluff +2, right despite Doubts +1, haunt +1, show round solved +3, fold −1. |
| Ratings to air the finale | 30. |
| Revive cost | 40, minus 10 per right ghost call; split evenly among the living, rounded up. Everyone must have more than their share. A revived player comes back with at least 20. |
| Checkpoint order | Fewest marbles becomes a ghost first; then the group decides on ghosts from *before* this checkpoint (a new ghost sits out the next stop). Ties are a seeded coin flip, shown on screen. |
| Haunt | A ghost haunts the player about to pick, before they pick. Once per ghost per stop, only while a Triple tile is open. |
| Show round | A group emoji rebus. Solved: everyone alive wins 10 and +3 Gold Stars. |
| Show and revive puzzles | Rebus only. The driver reveals and marks; there's no typing. |
| Finale | Ratings check only: at 30+ the living go home; ghosts stay. Most marbles among the living wins. |

## Out of scope for v1

Artefacts and the escape lock, other show rounds (spot the difference, Coin Call, Higher or Lower, Eye Test), drop in and out mid-episode, timers, music, and a campaign across episodes.

## Interface

- **Banner** always says who acts, what to do, and the table rule, with the Gold Stars meter and the route on the right.
- **Speak in outcomes:** tiles say what they pay; once a bet is in, the question tag says "Triple: win 30"; every bet button says what it wins and loses.
- **Players** are colour plus shape (Tomato circle, Sky triangle, Pickle square, Plum diamond). Ghosts are the same shape, dashed and hollow. Right and wrong use ✓ and ✗ plus the word, never colour alone.
- **The jar** shows the marbles on the table in each player's colour. Bets roll in; payouts spill out to the winners. This is the one piece of motion that plays by itself; reduced motion turns it off.
- **Type:** Jersey 10 (pixel display) for calls and numbers, Nunito for reading (both open licence, shipped in `fonts/`).
- **Look (v1.1):** bright sky and meadow, inspired by the colour and charm of classic adventure cartoons but all original art. Pixel landscape on the title and story screens, an illustrated trail map, white cards with one navy outline. Opens on a press-any-key title screen.
