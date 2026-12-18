// Rules tests for the v1 episode. Run: npm test
//
// Plan: unit tests pin each money rule with a worked example (the numbers a
// playtester would check by hand); flow tests walk the episode's phases;
// a seeded fuzz plays hundreds of full episodes with random legal moves and
// checks the invariants that must never break (no negative marbles, the
// game always reaches the results, at least one player stays alive or the
// finale comes early).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const LockIn = require('../js/engine.js');

const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/questions.json'), 'utf8'));
const E = LockIn.makeEngine(bank);
const C = LockIn.CONFIG;

const R = (s, a) => E.reduce(s, a);

// A game at its first board, with the turn order forced to 0,1,2,... for readable tests.
function atBoard(n = 4, seed = 7) {
  const names = ['Ana', 'Ben', 'Cy', 'Dee'].slice(0, n);
  let s = E.start(names, seed);
  s.order = names.map((_, i) => i);
  s = R(s, { type: 'skipStory' });
  assert.equal(s.phase, 'board');
  assert.equal(s.turn.answerer, 0);
  return s;
}

const marbles = (s) => s.players.map((p) => p.marbles);
const q = (s) => E.turnQuestion(s);
const rightOpt = (s) => q(s).answer;
const wrongOpt = (s) => (q(s).answer + 1) % 4;

function pick(s, tier = 'triple', cat = s.board.cats[0]) {
  return R(s, { type: 'pickTile', category: cat, tier });
}

// Ana claims 10 on a Triple; Ben Doubts 10, Cy Backs 10, Dee passes.
function worked({ right, press = false, tier = 'triple' }) {
  let s = pick(atBoard(), tier);
  s = R(s, { type: 'claim', amount: 10 });
  assert.deepEqual(s.turn.bettors, [1, 2, 3]);
  s = R(s, { type: 'bet', move: 'doubt', amount: 10 });
  s = R(s, { type: 'bet', move: 'back', amount: 10 });
  s = R(s, { type: 'bet', move: 'pass' });
  assert.equal(s.phase, 'answer');
  s = R(s, { type: 'lockAnswer', option: right ? rightOpt(s) : wrongOpt(s) });
  assert.equal(s.phase, 'press');
  s = R(s, { type: 'press', press });
  assert.equal(s.phase, right ? 'reveal' : 'steal');
  if (!right) s = R(s, { type: 'stealLock' });
  assert.equal(s.phase, 'reveal');
  return s;
}

function toSteal() {
  let s = pick(atBoard(), 'single');
  s = R(s, { type: 'claim', amount: 10 });
  for (let i = 0; i < 3; i++) s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'lockAnswer', option: wrongOpt(s) });
  if (s.phase === 'press') s = R(s, { type: 'press', press: false });
  return s;
}

test('a wrong claim opens a steal; the pot is what the claimer lost', () => {
  const s = toSteal();
  assert.equal(s.phase, 'steal');
  assert.equal(s.turn.steal.pot, 10);
  assert.throws(() => R(s, { type: 'stealPick', player: 0, option: rightOpt(s) }), /claimer/);
  assert.throws(() => R(s, { type: 'stealPick', player: 1, option: s.turn.option }), /other answers/);
});

test('steal: joiners pay 5 into the pot, right pickers split it, wrong pickers lose 5', () => {
  let s = toSteal();
  const wrong2 = [0, 1, 2, 3].find((o) => o !== s.turn.option && o !== rightOpt(s));
  s = R(s, { type: 'stealPick', player: 1, option: rightOpt(s) });
  s = R(s, { type: 'stealPick', player: 2, option: rightOpt(s) });
  s = R(s, { type: 'stealPick', player: 3, option: wrong2 });
  s = R(s, { type: 'stealLock' });
  // pot 10 + 3 fees of 5 = 25, split 2 ways = 12 each
  assert.equal(s.phase, 'reveal');
  assert.equal(s.turn.steal.share, 12);
  assert.deepEqual(marbles(s), [90, 107, 107, 95]);
  assert.ok(s.starLog.some((x) => x.why === 'steal'));
});

test('steal: picking the same answer again takes the pick back', () => {
  let s = toSteal();
  s = R(s, { type: 'stealPick', player: 1, option: rightOpt(s) });
  s = R(s, { type: 'stealPick', player: 1, option: rightOpt(s) });
  assert.deepEqual(s.turn.steal.picks, {});
});

test('steal: a ghost joins free and a right pick brings them back', () => {
  let s = withGhost(3);
  s = pick(s, 'single');
  s = R(s, { type: 'claim', amount: 10 });
  while (s.phase === 'bets') s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'lockAnswer', option: wrongOpt(s) });
  if (s.phase === 'press') s = R(s, { type: 'press', press: false });
  const before = s.players[3].marbles;
  s = R(s, { type: 'stealPick', player: 3, option: rightOpt(s) });
  s = R(s, { type: 'stealLock' });
  assert.equal(s.players[3].ghost, false);
  assert.ok(s.players[3].marbles >= Math.max(before, C.reviveFloor));
  assert.deepEqual(s.turn.steal.revived, [3]);
});

test('a new game: 100 marbles each, a shuffled order, opens on the title card', () => {
  const s = E.start(['Ana', 'Ben', 'Cy'], 3);
  assert.equal(s.phase, 'title');
  assert.deepEqual(marbles(s), [100, 100, 100]);
  assert.deepEqual(s.order.slice().sort(), [0, 1, 2]);
});

test('2 to 4 players only', () => {
  assert.throws(() => E.start(['Solo'], 1), /at least 2/);
  assert.throws(() => E.start(['a', 'b', 'c', 'd', 'e'], 1), /Up to 4/);
  assert.throws(() => E.start(['Ana', '  '], 1), /at least 2/);
});

test('story beats run title, host, map, place, then the board; or skip them all', () => {
  let s = E.start(['Ana', 'Ben'], 1);
  for (const ph of ['host', 'map', 'place', 'board']) { s = R(s, { type: 'continue' }); assert.equal(s.phase, ph); }
  assert.equal(s.board.cats.length, 4);
  const k = R(E.start(['Ana', 'Ben'], 1), { type: 'skipStory' });
  assert.equal(k.phase, 'board');
});

test('reduce never mutates its input', () => {
  const s = atBoard();
  const before = JSON.stringify(s);
  pick(s);
  assert.equal(JSON.stringify(s), before);
});

test('right on a Triple: claimer wins 30, Backer wins 30, Doubter pays 30', () => {
  const s = worked({ right: true });
  assert.deepEqual(marbles(s), [100 + 30 + 30, 100 - 30, 100 + 30, 100]);
});

test('wrong on a Triple: claimer loses 10 to the bank and 10 to the Doubter, Backer loses 10', () => {
  const s = worked({ right: false });
  assert.deepEqual(marbles(s), [100 - 10 - 10, 100 + 10, 100 - 10, 100]);
});

test('Press doubles the claim and every Doubt, never a Back', () => {
  const r = worked({ right: true, press: true });
  assert.deepEqual(marbles(r), [100 + 60 + 60, 100 - 60, 100 + 30, 100]);
  const w = worked({ right: false, press: true });
  assert.deepEqual(marbles(w), [100 - 20 - 20, 100 + 20, 100 - 10, 100]);
});

test('Single pays x1 and Double x2', () => {
  assert.deepEqual(marbles(worked({ right: true, tier: 'single' })), [120, 90, 110, 100]);
  assert.deepEqual(marbles(worked({ right: true, tier: 'double' })), [140, 80, 120, 100]);
});

test('outcome() speaks in what you win or lose', () => {
  let s = pick(atBoard(), 'triple');
  assert.deepEqual(E.outcome(s, 'claim', 10), { win: 30, lose: 10 });
  s = R(s, { type: 'claim', amount: 10 });
  assert.deepEqual(E.outcome(s, 'back', 10), { win: 30, lose: 10 });
  assert.deepEqual(E.outcome(s, 'doubt', 10), { win: 10, lose: 30 });
  assert.deepEqual(E.outcome(s, 'doubt', 10, true), { win: 20, lose: 60 });
});

test('claim presets: 5, 10, Half and All in', () => {
  const s = pick(atBoard());
  assert.deepEqual(E.claimOptions(s).map((o) => o.amount), [5, 10, 50, 100]);
});

test('Back is capped at the claim; Doubt also at what you could pay on the multiplier', () => {
  let s = atBoard();
  s.players[1].marbles = 45;
  s = pick(s, 'triple');
  s = R(s, { type: 'claim', amount: 50 });
  assert.equal(E.betCap(s, 1, 'back'), 45);
  assert.equal(E.betCap(s, 1, 'doubt'), 15); // 45 / 3
  assert.throws(() => R(s, { type: 'bet', move: 'doubt', amount: 16 }), /Doubt 1 to 15/);
  assert.equal(E.betOptions(s, 1, 'doubt').at(-1).amount, 15);
});

test('Press is only offered when the claimer could cover the doubled loss', () => {
  let s = pick(atBoard(), 'single');
  s = R(s, { type: 'claim', amount: 50 });
  s = R(s, { type: 'bet', move: 'doubt', amount: 50 });
  s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'lockAnswer', option: rightOpt(s) });
  assert.equal(s.phase, 'reveal', 'skips Press: 100 marbles cannot cover 2x50 + 2x50');
});

test('fold costs 5, loses a Gold Star and goes straight to the reveal', () => {
  let s = pick(atBoard(), 'triple');
  const stars = s.stars;
  s = R(s, { type: 'fold' });
  assert.equal(s.phase, 'reveal');
  assert.equal(s.players[0].marbles, 95);
  assert.equal(s.stars, stars - 1);
});

test('Gold Stars come from drama: Triple, big claim, Doubts, Press, caught bluff', () => {
  const s = worked({ right: false, press: true });
  // triple 1 + claim 1 + doubt 1 + press 2 + caught bluff 2
  assert.equal(s.stars, 7);
  assert.deepEqual(s.starLog.map((x) => x.why), ['triple', 'claim', 'doubt', 'double down', 'caught bluff']);
});

test('Half with an odd stack still counts as a big claim; ghost Doubts earn no star', () => {
  let s = atBoard();
  s.players[0].marbles = 25;
  s = pick(s, 'single');
  s = R(s, { type: 'claim', amount: 12 });
  assert.deepEqual(s.starLog.map((x) => x.why), ['claim', 'big claim']);
  let g = pick(withGhost(3), 'single');
  g = R(g, { type: 'claim', amount: 5 });
  g = R(R(R(g, { type: 'bet', move: 'pass' }), { type: 'bet', move: 'pass' }), { type: 'bet', move: 'doubt' });
  assert.ok(!g.starLog.some((x) => x.why === 'doubt'));
});

test('hitting 0 marbles makes you a ghost at once, and ghosts are skipped as Answerer', () => {
  let s = pick(atBoard(), 'single');
  s = R(s, { type: 'claim', amount: 100 });
  for (let i = 0; i < 3; i++) s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'lockAnswer', option: wrongOpt(s) });
  assert.equal(s.phase, 'steal', 'All in can never be pressed');
  s = R(s, { type: 'stealLock' });
  assert.equal(s.players[0].ghost, true);
  assert.deepEqual(s.turn.newGhosts, [0]);
  s = R(s, { type: 'continue' });
  assert.equal(s.turn.answerer, 1);
  assert.equal(s.players[0].reviveCost, C.reviveCost);
});

function withGhost(id = 3) {
  const s = atBoard();
  s.players[id].ghost = true;
  s.players[id].reviveCost = 40;
  s.players[id].marbles = 0;
  return s;
}

test('ghosts Back or Doubt for free; each right call takes 10 off their revive cost', () => {
  let s = pick(withGhost(3), 'single');
  s = R(s, { type: 'claim', amount: 10 });
  s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'bet', move: 'pass' });
  s = R(s, { type: 'bet', move: 'doubt' }); // ghost, no amount
  assert.equal(s.turn.bets[3].ghost, true);
  s = R(s, { type: 'lockAnswer', option: wrongOpt(s) });
  s = R(s, { type: 'press', press: false });
  assert.equal(s.players[3].marbles, 0, 'ghosts win no marbles');
  assert.equal(s.players[3].reviveCost, 30);
});

test('a haunt forces Triple tiles for that turn, once per place', () => {
  let s = withGhost(3);
  s = R(s, { type: 'haunt', ghost: 3 });
  assert.throws(() => pick(s, 'single'), /Triple tiles only/);
  s = pick(s, 'triple');
  assert.equal(s.phase, 'claim');
  // finish the turn, then try haunting again at the same place
  s = R(s, { type: 'fold' });
  s = R(s, { type: 'continue' });
  assert.throws(() => R(s, { type: 'haunt', ghost: 3 }), /already haunted/);
  assert.throws(() => R(atBoard(), { type: 'haunt', ghost: 1 }), /Only a ghost/);
});

// Play one quick turn: the Answerer folds.
const foldTurn = (s) => R(R(pickAny(s), { type: 'fold' }), { type: 'continue' });
function pickAny(s) {
  for (const c of s.board.cats) for (const t of C.tiers) if (E.tileOpen(s, c, t)) return R(s, { type: 'pickTile', category: c, tier: t });
}

test('a show round comes after 2 claim turns; solving it pays every living player 10', () => {
  let s = atBoard();
  s = foldTurn(s);
  s = foldTurn(s);
  assert.equal(s.phase, 'show');
  assert.ok(E.question(s.show.qid).puzzle);
  assert.throws(() => R(s, { type: 'continue' }), /Mark the show round/);
  const before = marbles(s);
  s = R(s, { type: 'showResult', solved: true });
  assert.deepEqual(marbles(s), before.map((m) => m + 10));
  s = R(s, { type: 'continue' });
  assert.equal(s.phase, 'board');
});

function toCheckpoint(s) {
  while (s.phase !== 'checkpoint') {
    if (s.phase === 'show') s = R(R(s, { type: 'showResult', solved: false }), { type: 'continue' });
    else s = foldTurn(s);
  }
  return s;
}

test('clearing a category unlocks a new one', () => {
  let s = atBoard();
  const cat = s.board.cats[0];
  for (const tier of C.tiers) {
    if (s.phase === 'show') s = R(R(s, { type: 'showResult', solved: false }), { type: 'continue' });
    s = R(R(R(s, { type: 'pickTile', category: cat, tier }), { type: 'fold' }), { type: 'continue' });
  }
  assert.ok(!s.board.cats.includes(cat));
  assert.equal(s.board.unlocked.from, cat);
  assert.equal(s.board.cats.length, 4);
});

test('checkpoint names last place among the living and makes them a ghost', () => {
  let s = atBoard();
  s.players[2].marbles = 70; // Cy will be lowest after the folds
  s = toCheckpoint(s);
  assert.equal(s.checkpoint.last, 2);
  s = R(s, { type: 'continue' });
  assert.equal(s.players[2].ghost, true);
  assert.equal(s.phase, 'place', 'no older ghosts, so no revive yet');
  assert.equal(s.set, 1);
});

test('a ghost from before the checkpoint can be revived: the living chip in', () => {
  let s = withGhost(3);
  s.players[3].reviveCost = 30;
  s = toCheckpoint(s);
  assert.deepEqual(s.checkpoint.waiting, [3]);
  s = R(s, { type: 'continue' });
  assert.equal(s.phase, 'revive');
  assert.equal(s.revive.mode, 'offer');
  const alive = E.living(s);
  assert.equal(alive.length, 2, 'last place just became a ghost too');
  assert.equal(E.reviveShare(s, 3), 15);
  const before = marbles(s);
  s = R(s, { type: 'reviveChipIn' });
  assert.equal(s.players[3].ghost, false);
  assert.equal(s.players[3].marbles, C.reviveFloor);
  for (const id of alive) assert.equal(s.players[id].marbles, before[id] - 15);
  s = R(s, { type: 'continue' });
  assert.equal(s.phase, 'place');
});

test('the group can try a free rebus instead; a miss keeps the ghost', () => {
  let s = toCheckpoint(withGhost(3));
  s = R(s, { type: 'continue' });
  s = R(s, { type: 'reviveRebus' });
  assert.equal(s.revive.mode, 'rebus');
  assert.ok(E.question(s.revive.qid).puzzle);
  s = R(s, { type: 'reviveResult', solved: false });
  assert.equal(s.players[3].ghost, true);
  s = R(s, { type: 'continue' });
  assert.equal(s.phase, 'place');
});

test('2 players: the ghost goes straight to the rebus', () => {
  let s = atBoard(2);
  s.players[1].marbles = 50;
  s = toCheckpoint(s);
  s = R(s, { type: 'continue' }); // Ben becomes the ghost; only Ana alive
  assert.equal(s.players[1].ghost, true);
  // play set 2 with one living player
  s = R(s, { type: 'continue' });
  assert.equal(s.turn.answerer, 0);
  s = toCheckpoint(s);
  assert.equal(s.checkpoint.last, null, 'nobody else to make a ghost');
  s = R(s, { type: 'continue' });
  assert.equal(s.revive.mode, 'rebus');
  assert.equal(E.canChipIn(s, 1), false);
  s = R(s, { type: 'reviveResult', solved: true });
  assert.equal(s.players[1].ghost, false);
});

// ---------- fuzz: full episodes with random legal moves ----------

function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

function randomMove(s, r) {
  const t = s.turn;
  switch (s.phase) {
    case 'title': case 'host': case 'map': case 'place': case 'reveal': case 'checkpoint': case 'finale':
      return r() < 0.3 && ['title', 'host', 'map'].includes(s.phase) ? { type: 'skipStory' } : { type: 'continue' };
    case 'board': {
      const g = E.ghosts(s).find((id) => s.players[id].hauntedSet !== s.set);
      if (g !== undefined && t.haunt === null && E.openTiers(s, 'triple') && r() < 0.3) return { type: 'haunt', ghost: g };
      const open = [];
      for (const c of s.board.cats) for (const tier of C.tiers) if (E.tileOpen(s, c, tier) && (t.haunt === null || tier === 'triple')) open.push([c, tier]);
      const [category, tier] = open[Math.floor(r() * open.length)];
      return { type: 'pickTile', category, tier };
    }
    case 'claim': {
      if (r() < 0.1) return { type: 'fold' };
      const o = E.claimOptions(s);
      return { type: 'claim', amount: o[Math.floor(r() * o.length)].amount };
    }
    case 'bets': {
      const who = t.bettors[t.idx];
      const mv = ['back', 'doubt', 'pass'][Math.floor(r() * 3)];
      if (s.players[who].ghost || mv === 'pass') return { type: 'bet', move: mv };
      const o = E.betOptions(s, who, mv);
      if (!o.length) return { type: 'bet', move: 'pass' };
      return { type: 'bet', move: mv, amount: o[Math.floor(r() * o.length)].amount };
    }
    case 'answer': return { type: 'lockAnswer', option: Math.floor(r() * 4) };
    case 'press': return { type: 'press', press: r() < 0.5 };
    case 'steal': {
      if (r() < 0.4) return { type: 'stealLock' };
      const who = s.order.filter((id) => E.canSteal(s, id));
      if (!who.length) return { type: 'stealLock' };
      const opts = [0, 1, 2, 3].filter((o) => o !== t.option);
      return { type: 'stealPick', player: who[Math.floor(r() * who.length)], option: opts[Math.floor(r() * opts.length)] };
    }
    case 'show': return s.show.solved === null ? { type: 'showResult', solved: r() < 0.5 } : { type: 'continue' };
    case 'revive': {
      const v = s.revive;
      if (v.result !== null) return { type: 'continue' };
      if (v.mode === 'rebus') return { type: 'reviveResult', solved: r() < 0.5 };
      if (E.canChipIn(s, v.current) && r() < 0.5) return { type: 'reviveChipIn' };
      return r() < 0.8 ? { type: 'reviveRebus' } : { type: 'reviveSkip' };
    }
  }
  throw new Error('no move for ' + s.phase);
}

test('fuzz: 400 random episodes always reach the results with no negative marbles', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const r = rng(seed * 7919);
    const n = 2 + (seed % 3);
    let s = E.start(['A', 'B', 'C', 'D'].slice(0, n), seed);
    let steps = 0;
    while (s.phase !== 'results') {
      s = R(s, randomMove(s, r));
      for (const p of s.players) assert.ok(p.marbles >= 0, `seed ${seed}: negative marbles`);
      if (s.turn && ['board', 'claim', 'bets', 'answer', 'press'].includes(s.phase)) assert.ok(!s.players[s.turn.answerer].ghost, `seed ${seed}: a ghost is answering`);
      assert.ok(++steps < 2000, `seed ${seed}: stuck in ${s.phase}`);
    }
    assert.ok(s.set <= C.sets - 1);
  }
});

test('swap: a new question from the same tile, only before the claim', () => {
  let s = pick(atBoard(), 'single');
  const first = s.turn.qid, cat = s.turn.cat;
  s = R(s, { type: 'swapQuestion' });
  assert.notEqual(s.turn.qid, first);
  assert.equal(q(s).category, cat);
  assert.equal(q(s).tier, 'single');
  s = R(s, { type: 'swapQuestion' });
  assert.throws(() => R(s, { type: 'swapQuestion' }), /No other question/);
  s = R(s, { type: 'claim', amount: 10 });
  assert.throws(() => R(s, { type: 'swapQuestion' }), /before the claim/);
});

test('questions seen in earlier games on this device are skipped first', () => {
  const B = bank.board;
  const s0 = pick(atBoard(), 'single');
  const cat = s0.turn.cat;
  const ids = B.filter((x) => x.category === cat && x.tier === 'single').map((x) => x.id);
  for (let seed = 1; seed <= 20; seed++) {
    let s = E.start(['A', 'B'], seed, ids.slice(0, 2));
    s = R(R(R(s, { type: 'continue' }), { type: 'continue' }), { type: 'continue' });
    s = R(s, { type: 'continue' });
    if (s.phase !== 'board') continue;
    if (!s.board.cats.includes(cat)) continue;
    s = R(s, { type: 'pickTile', category: cat, tier: 'single' });
    assert.equal(s.turn.qid, ids[2]);
  }
});

test('options are dealt in a fresh random order; the right answer follows its text', () => {
  const slots = [0, 0, 0, 0];
  for (let seed = 1; seed <= 400; seed++) {
    const s = pick(atBoard(4, seed), 'single');
    const raw = E.question(s.turn.qid), shown = q(s);
    assert.deepEqual([...shown.options].sort(), [...raw.options].sort());
    assert.equal(shown.options[shown.answer], raw.options[raw.answer]);
    slots[shown.answer]++;
  }
  // Each slot should hold the answer about a quarter of the time (100 of 400).
  slots.forEach((n) => assert.ok(n > 60 && n < 140, `slot counts ${slots}`));
});

test('settling uses the shown order: the shown right slot wins, the authored one does not', () => {
  for (let seed = 1; seed <= 30; seed++) {
    let s = pick(atBoard(4, seed), 'single');
    const authored = E.question(s.turn.qid).answer;
    if (rightOpt(s) === authored) continue;
    s = R(s, { type: 'claim', amount: 10 });
    while (s.phase === 'bets') s = R(s, { type: 'bet', move: 'pass' });
    s = R(s, { type: 'lockAnswer', option: authored });
    if (s.phase === 'press') s = R(s, { type: 'press', press: false });
    assert.equal(s.turn.right, false);
    return;
  }
  assert.fail('no seed dealt a moved answer');
});

test('a swapped question is dealt a new order too', () => {
  const s = R(pick(atBoard(), 'single'), { type: 'swapQuestion' });
  assert.equal(s.turn.order.length, 4);
  assert.deepEqual([...s.turn.order].sort(), [0, 1, 2, 3]);
});
