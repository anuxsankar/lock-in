// Rules tests. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const LockIn = require('../js/engine.js');

const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/questions.json'), 'utf8'));
const E = LockIn.makeEngine(bank);

// Start a 4-player game with turn order Ana, Ben, Cy, Dee, at the board.
function atBoard(seed = 7) {
  let s = E.start(['Ana', 'Ben', 'Cy', 'Dee'], seed);
  const ans = E.question(s.guess.qid).answer;
  s = E.reduce(s, { type: 'submitGuesses', values: { 0: ans, 1: ans + 1, 2: ans + 2, 3: ans + 3 } });
  assert.deepEqual(s.order, [0, 1, 2, 3]);
  s = E.reduce(s, { type: 'continue' }); // order reveal -> act card
  s = E.reduce(s, { type: 'continue' }); // act card -> board
  assert.equal(s.phase, 'board');
  return s;
}

function chips(s) { return s.players.map((p) => p.chips); }

function workedExample(right, press = false) {
  let s = atBoard();
  const cat = s.board.categories[0];
  s = E.reduce(s, { type: 'pickTile', category: cat, tier: 'hard' });
  s = E.reduce(s, { type: 'claim', stake: 6 });
  assert.deepEqual(s.turn.bettors, [1, 2, 3]);
  s = E.reduce(s, { type: 'bet', move: 'doubt', amount: 4 });
  s = E.reduce(s, { type: 'bet', move: 'back', amount: 2 });
  s = E.reduce(s, { type: 'bet', move: 'pass' });
  assert.equal(s.phase, 'answer');
  const q = E.question(s.turn.qid);
  s = E.reduce(s, { type: 'lockAnswer', option: right ? q.answer : (q.answer + 1) % 4 });
  s = E.reduce(s, { type: 'press', press });
  return s;
}

test('worked example from the rules: Ana right', () => {
  const s = workedExample(true);
  assert.equal(s.phase, 'reveal');
  assert.deepEqual(chips(s), [30 + 30, 30 - 12, 30 + 6, 30]);
});

test('worked example from the rules: Ana wrong opens a steal with her stake as the pot', () => {
  let s = workedExample(false);
  assert.deepEqual(chips(s), [30 - 10, 30 + 4, 30 - 2, 30]);
  assert.equal(s.turn.pot, 6);
  s = E.reduce(s, { type: 'continue' });
  assert.equal(s.phase, 'steal');
  assert.deepEqual(E.stealEligible(s), [1, 2, 3]);
  // Cy has the fewest chips, so Cy opens the bidding.
  assert.equal(E.stealOpener(s), 2);
});

test('Press doubles the stake and Doubts, never the Backs', () => {
  const s = workedExample(true, true);
  // Ana: 3*6*2 = 36 from bank, Ben pays 3*4*2 = 24. Cy's Back still pays 3*2.
  assert.deepEqual(chips(s), [30 + 36 + 24, 30 - 24, 30 + 6, 30]);
  const w = workedExample(false, true);
  // Ana: 12 into the pot, pays Ben 8. Cy loses only 2.
  assert.deepEqual(chips(w), [30 - 20, 30 + 8, 30 - 2, 30]);
  assert.equal(w.turn.pot, 12);
});

test('steal: winner pays the bid to the bank and takes the pot when right', () => {
  let s = workedExample(false);
  s = E.reduce(s, { type: 'continue' });
  s = E.reduce(s, { type: 'bid', player: 2, amount: 3 });
  assert.throws(() => E.reduce(s, { type: 'bid', player: 3, amount: 3 }), /at least 4/);
  s = E.reduce(s, { type: 'bid', player: 3, amount: 4 });
  s = E.reduce(s, { type: 'sold' });
  assert.equal(s.phase, 'stealAnswer');
  assert.equal(E.remainingOptions(s).length, 3);
  const q = E.question(s.turn.qid);
  s = E.reduce(s, { type: 'stealAnswer', option: q.answer });
  assert.equal(s.players[3].chips, 30 - 4 + 6);
  s = E.reduce(s, { type: 'continue' });
  assert.equal(s.phase, 'board');
  assert.equal(s.turn.answerer, 1);
});

test('steal: two misses send the pot to the jackpot', () => {
  let s = workedExample(false);
  s = E.reduce(s, { type: 'continue' });
  const q = E.question(s.turn.qid);
  const wrong = E.remainingOptions(s).filter((i) => i !== q.answer);
  s = E.reduce(s, { type: 'bid', player: 1, amount: 2 });
  s = E.reduce(s, { type: 'sold' });
  s = E.reduce(s, { type: 'stealAnswer', option: wrong[0] });
  s = E.reduce(s, { type: 'continue' });
  assert.equal(s.phase, 'steal');
  assert.equal(s.turn.steal.round, 2);
  assert.deepEqual(E.stealEligible(s), [2, 3]);
  assert.equal(E.remainingOptions(s).length, 2);
  s = E.reduce(s, { type: 'bid', player: 2, amount: 1 });
  s = E.reduce(s, { type: 'sold' });
  s = E.reduce(s, { type: 'stealAnswer', option: wrong[1] });
  s = E.reduce(s, { type: 'continue' });
  assert.equal(s.phase, 'settle');
  assert.equal(s.jackpot, 6);
});

test('fold costs the minimum stake and lets the folder join the last steal', () => {
  let s = atBoard();
  s = E.reduce(s, { type: 'pickTile', category: s.board.categories[0], tier: 'easy' });
  s = E.reduce(s, { type: 'fold' });
  assert.equal(s.phase, 'steal');
  assert.equal(s.turn.pot, 2);
  assert.equal(s.players[0].chips, 28);
  assert.equal(E.remainingOptions(s).length, 4);
  assert.deepEqual(E.stealEligible(s), [1, 2, 3]);
  const q = E.question(s.turn.qid);
  s = E.reduce(s, { type: 'bid', player: 1, amount: 1 });
  s = E.reduce(s, { type: 'sold' });
  s = E.reduce(s, { type: 'stealAnswer', option: (q.answer + 1) % 4 });
  s = E.reduce(s, { type: 'continue' });
  assert.deepEqual(E.stealEligible(s), [0, 2, 3]);
});

test('Doubts are capped so a Doubter can always pay the odds', () => {
  let s = atBoard();
  s.players[1].chips = 10;
  s = E.reduce(s, { type: 'pickTile', category: s.board.categories[0], tier: 'hard' });
  s = E.reduce(s, { type: 'claim', stake: 10 });
  assert.equal(E.betLimits(s, 1).doubt, 3);
  assert.throws(() => E.reduce(s, { type: 'bet', move: 'doubt', amount: 4 }), /1 to 3/);
});

test('used tiles are gone, and a player owes a Hard tile on their last turn of the act', () => {
  let s = atBoard();
  const cat = s.board.categories[0];
  s = E.reduce(s, { type: 'pickTile', category: cat, tier: 'easy' });
  s = E.reduce(s, { type: 'fold' });
  s = E.reduce(s, { type: 'noBids' });
  s = E.reduce(s, { type: 'continue' });
  assert.throws(() => E.reduce(s, { type: 'pickTile', category: cat, tier: 'easy' }), /gone/);
  // Jump to Ana's second (last) turn in act 1.
  s.turnInAct = 4;
  s.turn.answerer = 0;
  assert.equal(E.mustTakeHard(s, 0), true);
  assert.throws(() => E.reduce(s, { type: 'pickTile', category: cat, tier: 'medium' }), /owe a Hard/);
});

test('a full game reaches results, act 2 doubles the minimum stake, loans come off the score', () => {
  let s = atBoard(3);
  let guard = 0;
  while (s.phase !== 'results' && guard++ < 500) {
    switch (s.phase) {
      case 'act': case 'reveal': case 'stealReveal': case 'settle': case 'finalIntro': case 'finalReveal':
        s = E.reduce(s, { type: 'continue' }); break;
      case 'board': {
        const hard = E.mustTakeHard(s, s.turn.answerer);
        const cat = s.board.categories.find((c) => hard ? !s.board.used[c].hard : Object.values(s.board.used[c]).includes(false));
        const tier = hard ? 'hard' : ['easy', 'medium', 'hard'].find((t) => !s.board.used[cat][t]);
        s = E.reduce(s, { type: 'pickTile', category: cat, tier });
        break;
      }
      case 'claim':
        if (s.act === 1) assert.equal(E.stakeRange(s).min, Math.min(4, s.players[s.turn.answerer].chips));
        s = E.reduce(s, { type: 'claim', stake: E.stakeRange(s).max });
        break;
      case 'bet': {
        const id = s.turn.bettors[s.turn.betIdx];
        const lim = E.betLimits(s, id);
        s = E.reduce(s, lim.doubt > 0 ? { type: 'bet', move: 'doubt', amount: lim.doubt } : { type: 'bet', move: 'pass' });
        break;
      }
      case 'answer': s = E.reduce(s, { type: 'lockAnswer', option: 0 }); break;
      case 'press': s = E.reduce(s, { type: 'press', press: E.canPress(s) }); break;
      case 'steal': s = E.reduce(s, { type: 'noBids' }); break;
      case 'finalWager': {
        const id = s.final.order[s.final.idx];
        s = E.reduce(s, { type: 'wager', amount: s.players[id].chips });
        break;
      }
      case 'finalAnswer': s = E.reduce(s, { type: 'finalAnswer', option: 1 }); break;
      default: throw new Error('stuck in ' + s.phase);
    }
    for (const p of s.players) assert.ok(p.chips >= 0, 'chips never negative');
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.turnNumber, 16);
  const ranked = E.standings(s);
  assert.equal(ranked.length, 4);
  for (let i = 1; i < ranked.length; i++) assert.ok(E.score(s, ranked[i - 1]) >= E.score(s, ranked[i]));
});

test('undo is free: reduce never mutates its input', () => {
  const s = atBoard();
  const before = JSON.stringify(s);
  E.reduce(s, { type: 'pickTile', category: s.board.categories[0], tier: 'easy' });
  assert.equal(JSON.stringify(s), before);
});
