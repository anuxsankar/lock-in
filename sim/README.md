# Lock In bot simulation

A no-UI version of the proposal v2 rules (item draft, cart, Travel → Stop → Travel → Camp × 3, finale), played by scripted bots, so we can see how the economy and pacing behave before building any screens. It doesn't touch the live game.

```
node sim/run.js                                   # 1000 games, random 2-4 bot tables
node sim/run.js --table bold,cautious,bluffer,analyst --games 500
node sim/run.js --log --table bluffer,cautious,doubter --seed 11   # one game, play by play
node sim/run.js --set maxBet=20 --set localPoolPerKid=40           # try a rule change
node sim/hillclimb.js --steps 600 --games 1500     # tune the rules automatically (~1.5 min)
node --test tests/sim.test.js                     # marbles are conserved, games are repeatable
```

Every number is in `sim/config.js`; `--set key=value` (dotted keys work, e.g. `ability.rent=8`) overrides it for a run.

## Bots

All bots run the same expected-value maths; a style changes appetite only.

| Style | Plays like |
| --- | --- |
| bold | Triple tiles, big bets, presses, backs freely, dislikes lowering the payout |
| cautious | Claims only when sure, small bets, low tiles, pays for help |
| bluffer | Claims Triples on nothing with big bets, uses the safety net to bluff |
| analyst | Takes the best expected value every time |
| helper | Buys hints and rents abilities whenever unsure |
| doubter | Doubts most claims, rarely backs |

Knowledge is modelled per question: a kid knows it (right 92% of the time), can narrow it to 2, or is clueless. Odds depend on the tile, a per-kid skill, a per-theme strength and a shared question ease. Hints can make it click; the last hint narrows to 2.

Bots read others only from their bet size and their record of right claims. They don't model table talk, faces or banter, which is where real bluffing lives.

## Rules the spec leaves open (calls made here)

The numbers below are from before tuning; current numbers are in `sim/config.js`.

- Bets are capped at 20 (fix 1). Back and Doubt pay even money (fix 3); only the claimer gets the tile rate. Press doubles the claimer's bet and the Doubts. Steal joiners pay 5.
- Only the claimer can Press. (The spec says "anyone can Press", but it doesn't say what that means for others yet.)
- Every help (bought hint, Torch, Notebook, Slingshot, Toolbox safety net) drops the payout one step: x3 → x2 → x1 → x0.5.
- Bought hint costs 8. Using your own ability costs 3; renting someone else's costs 5, paid to the owner. Each upgrade (25) raises rent by 2 and cuts the owner's cost by 1.
- The Notebook can be used once per question (fix 4).
- Draft: one item per kid, the opener picks the item, highest bid wins, and bids go into the stash jar.
- Stops: one question per kid. A fold passes the question on, hints kept. Lost bets and empty steal pots go into the camp stash. Locals pay from an unlimited purse unless `localPoolPerKid` is set.
- Camp: each camp finds a hidden stash of 40 per kid (fix 2). One question per kid, auctioned (asker opens at 5). Winners share losers' bets. A right answer also takes an even share of the camp stash; if the answer is wrong, a right steal takes that share.
- Road event: a random cart part is used; its owner earns 3.
- Finale: the machine has 4 health per kid, and the kids get 3 turns each before he escapes (fix 5). A right claim does damage equal to its tile (1 to 3).
- Play time is a rough estimate from per-beat seconds in the config.

## Hill climb

`sim/hillclimb.js` nudges one setting at a time (payouts, help costs, which helps drop the payout, camp size, bet cap, finale, game length), replays the same seeded games, and keeps any change that lowers the score. The score is zero when:

- every style wins between 0.75x and about 1x its fair share,
- a game takes about 30 minutes,
- the finale is won 60 to 70% of the time,
- each ability is used at least 1.5 times a game,
- jars grow 2 to 5x, at most 10% of games see someone go broke, at least 40% of bluffs get doubted, and fewer than one question a game is folded by everyone.

The winner is then checked on 5,000 games with seeds it never saw.

- `sim/out/best-config.json`: first run. Superseded: renting cost less than using your own ability, Backs almost vanished, and camp paid more than stops.
- `sim/out/best-config-2.json`: second run, started from the first with three limits added: rent is at least the owner's cost, harder tiles pay more, Backs are at least a third of side bets, and camp is at most 45% of what kids gain. These are now the defaults in `sim/config.js` (Anu, 2026-12-18). The small misses (Slingshot ~1 use a game, someone broke in ~14% of games, bluffers ~1.3x) are left for later versions and playtests.
