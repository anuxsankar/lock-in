'use strict';
// Every tunable number for the Lock In simulation. The spec (proposal v2) leaves many of
// these open. Defaults are the hill-climb's second tuned set (sim/out/best-config-2.json),
// adopted by Anu on 2026-12-18; try other values with --set key=value.

module.exports = {
  startMarbles: 60,           // treehouse stash split equally (tuned; was 100)
  loops: 2,                   // tuned (was 3) for ~30 min. Travel -> Stop -> Travel -> Camp, repeated, then the finale

  // Questions are all hard. Chance an average player simply knows the answer, by tile.
  knowBase: { 1: 0.45, 2: 0.33, 3: 0.22 },
  leanChance: 0.35,           // if they don't know, chance they can narrow it to 2 options
  knowAccuracy: 0.92,         // "I know it" is right this often
  hintClick: [0.15, 0.25, 0.35], // chance a vague / medium / strong hint makes it click
                              // the last hint always narrows the options to 2

  tierPayout: { 1: 2, 2: 2.5, 3: 3 }, // Single / Double / Triple (tuned; was x1/x2/x3)
  // Each help (hint, ability, swap, safety net) drops the payout by helpDrop, not below minPayout.
  helpDropsPayout: true,      // false: helps only cost marbles
  helpDrop: 1,
  minPayout: 0.5,
  drops: { hint: true, torch: true, notebook: false, slingshot: false, toolbox: false }, // per help (tuned; all were true)

  presets: [5, 10],           // plus Half and All in
  maxBet: 10,                 // cap on any single bet (fix 1 set 20, tuned to 10; without a cap jars grow exponentially)
  hintCost: 4,                // tuned (was 8). The turn player buys a hint without the Torch (paid to the local)
  ability: {
    selfCost: 4,              // tuned (was 3). Owner uses their own ability (paid to the local)
    rent: 4,                  // tuned (was 5); never below selfCost. Another kid pays the owner to use it for them
    upgradeCost: 25,          // at camp, per level
    maxLevel: 3,
    rentPerLevel: 2,          // each upgrade raises rent ...
    selfDiscountPerLevel: 1,  // ... and lowers the owner's own cost
  },
  notebookMaxPerQuestion: 1,  // fix 4: once per question (was 2, which made it the go-to help)
  stealJoin: 8,               // tuned (was 5)
  backWin: 1.5,               // tuned (was 1). With even odds, a right Back wins this many times its bet (from the local)
  sideBetOdds: 'even',        // 'tile': Backs win and Doubts lose at the tile rate (v1); 'even' (fix 3): both even money

  // Stops: the local asks each kid one question. Lost bets at stops feed the camp stash.
  stopLossesToCampStash: true,
  localSeed: 0,               // marbles a local adds to the camp stash just for showing up
  localLeftoverToStash: false, // what a local still holds when you leave goes to the camp stash
  campFindPerKid: 30,         // fix 2: a hidden stash of Mr. Pickles' found at each camp (tuned; was 40)
  localPoolPerKid: null,      // marbles each local holds per kid; null = unlimited (spec doesn't say)

  // Camp: one campfire question per kid, auctioned. Winners share losers' bets.
  campMinBid: 5,
  campQuestions: 2,           // campfire questions per camp (tuned; was one per kid); 0 = one per kid
  campStashShare: 1.0,        // fraction of the camp stash handed out over this camp's questions

  road: { ownerEarns: 3 },    // a road event uses a cart part; the owner earns a few marbles

  finale: { healthPerPlayer: 4, maxTurns: 40, rounds: 3, healOnMiss: 0 }, // fix 5 (was 3 health, no turn limit: won 99%)
                               // rounds: turns each before he escapes (0 = up to maxTurns)

  // Rough seconds per beat, to estimate play time.
  seconds: {
    story: 10, travel: 15, road: 20, auctionItem: 45, build: 20,
    question: 20, claim: 10, sideBet: 6, answer: 8, press: 6, reveal: 8,
    steal: 20, help: 12, fold: 5, campBid: 30, upgrade: 15,
  },
};
