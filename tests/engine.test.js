const test = require('node:test'), assert = require('node:assert');
const E = require('../js/engine.js'), C = E.C;
const go = (s, ...as) => as.reduce((s, a) => E.reduce(s, typeof a === 'string' ? { type: a } : a), s);
const lcg = n => () => (n = Math.imul(n, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff;

/* straight to the first question. Everyone gets an item for nothing unless bids are given */
function atStop(n = 4, jars, seed = 7) {
  let s = E.newGame({ names: ['Ann', 'Bo', 'Cy', 'Di'].slice(0, n), seed });
  s = go(s, 'next', 'next', 'next');
  for (let i = 0; i < 4; i++) s = go(s, 'sell', 'nextItem');
  for (let i = 0; i < n; i++) s = go(s, { type: 'decorate', d: E.DECOR[i] });
  s = go(s, 'drive', 'arrive', 'next');
  if (jars) s.players.forEach((p, i) => p.jar = jars[i]);
  return s;
}
const right = s => E.question(s).answer, wrong = s => [0, 1, 2, 3].find(i => i !== right(s) && !s.turn.out.includes(i));
const claimed = (s, n, sides = []) => go(s, 'claim', { type: 'bet', n }, ...sides, 'lockSides');

test('random games always finish, jars never go negative, and marbles only come from rolls', () => {
  for (let g = 0; g < 1500; g++) {
    const r = lcg(g + 1), n = 2 + g % 3; let s = E.newGame({ names: ['a', 'b', 'c', 'd'].slice(0, n), seed: g }), k = 0;
    while (s.phase !== 'final') {
      const L = E.legal(s); assert.ok(L.length, 'stuck at ' + s.phase + ' ' + s.turn?.step);
      const before = s.players.map(p => p.jar), a = L[Math.floor(r() * L.length)]; s = E.reduce(s, a);
      const rolled = before.slice(); for (const e of s.ev) if (e.type === 'roll') { if (typeof e.from === 'number') rolled[e.from] -= e.n; if (typeof e.to === 'number') rolled[e.to] += e.n; }
      assert.deepEqual(s.players.map(p => p.jar), rolled, a.type); assert.ok(s.players.every(p => p.jar >= 0 && p.tab >= 0));
      assert.ok(k++ < 5000, 'never ends');
    }
    assert.equal(Object.keys(s.owner).length, 4);
    if (n === 2) assert.deepEqual(s.players.map(p => p.kids.length), [2, 2]);
  }
});
test('with 3 players the extra item goes to whoever has the fewest marbles', () => {
  let s = go(E.newGame({ names: ['a', 'b', 'c'], seed: 3 }), 'next', 'next', 'next');
  s = go(s, { type: 'bid', p: 0, n: 3 }, { type: 'bid', p: 1, n: 9 }, 'sell', 'nextItem', 'sell', 'nextItem', 'sell', 'nextItem', 'sell');
  assert.equal(s.auction.to, 1); assert.equal(s.players[1].jar, C.startMarbles - 9); assert.equal(s.players[1].kids.length, 2);
});
test('a right claim wins what you bet, and Back and Doubt work the same way', () => {
  let s = atStop(4, [20, 20, 20, 20]); const p = s.turn.p, [a, b] = E.others(s);
  s = claimed(s, 10, [{ type: 'side', p: a, side: 'back', n: 5 }, { type: 'side', p: b, side: 'doubt', n: 10 }]);
  s = go(s, { type: 'answer', i: right(s) }, 'reveal');
  assert.equal(s.players[p].jar, 30); assert.equal(s.players[a].jar, 25); assert.equal(s.players[b].jar, 10); assert.equal(s.turn.step, 'done');
});
test('a wrong claim loses the bet, pays doubters and opens a steal for the lost marbles', () => {
  let s = atStop(4, [20, 20, 20, 20]); const p = s.turn.p, [a, b, c] = E.others(s);
  s = claimed(s, 20, [{ type: 'side', p: a, side: 'doubt', n: 5 }]);
  const w = wrong(s); s = go(s, { type: 'answer', i: w }, 'reveal');
  assert.equal(s.players[p].jar, 0); assert.equal(s.players[a].jar, 25); assert.equal(s.turn.step, 'steal');
  const other = [0, 1, 2, 3].find(i => i !== w && i !== right(s));
  s = go(s, { type: 'steal', p: b, i: right(s) }, { type: 'steal', p: c, i: other }, 'lockSteal');
  assert.equal(s.players[b].jar, 40); assert.equal(s.players[c].jar, 15);
});
test('betting more than you have brings Sonny: borrow 10, owe 12, and the whole bet is live', () => {
  let s = atStop(4, [8, 8, 8, 8]); const p = s.turn.p;
  s = go(s, 'claim', { type: 'bet', n: 18 }); assert.deepEqual([s.loan.get, s.loan.owe, s.loan.fee], [10, 12, 0]);
  assert.throws(() => go(s, 'lockSides')); assert.equal(go(s, 'decline').turn.step, 'bet');
  s = go(s, 'sign'); assert.equal(s.players[p].jar, 0); assert.equal(s.players[p].tab, 12); assert.equal(s.turn.bet, 18);
  s = go(s, 'lockSides', { type: 'answer', i: right(s) }, 'reveal'); assert.equal(s.players[p].jar, 36); assert.equal(s.players[p].tab, 12);
  assert.deepEqual([s.biggest.n, s.biggest.borrowed], [18, 10]);
});
test('a second loan has small print, and reading it out removes the fee', () => {
  let s = atStop(4, [8, 8, 8, 8]); s.players[s.turn.p].loans = 1; const p = s.turn.p;
  s = go(s, 'claim', { type: 'bet', n: 18 }); assert.equal(go(s, 'sign').players[p].tab, 15); assert.equal(go(s, 'readPrint', 'sign').players[p].tab, 12);
});
test('hints equal the number of players, use the strongest ones, and the Notebook never settles the last hint', () => {
  for (let seed = 1; seed < 40; seed++) {
    let s = atStop(2, [50, 50], seed); const Q = E.question(s);
    assert.deepEqual(E.hintsFor(s), Q.hints.slice(2));
    s = go(s, { type: 'help', id: 'notebook' }, { type: 'help', id: 'hint' }, { type: 'help', id: 'hint' });
    assert.ok(!s.turn.out.includes(Q.answer) && !s.turn.out.includes(Q.decoy)); assert.throws(() => go(s, { type: 'help', id: 'hint' }));
  }
});
test('renting pays the owner, and the Toolbox only covers part of a big bet', () => {
  let s = atStop(4, [40, 40, 40, 40]); const p = s.turn.p, o = s.owner.toolbox;
  s = go(s, { type: 'help', id: 'toolbox' }); if (o !== p) assert.equal(s.players[o].jar, 40 + C.rent);
  const j = s.players[p].jar; s = claimed(s, 20); s = go(s, { type: 'answer', i: wrong(s) }, 'reveal'); assert.equal(s.players[p].jar, j - 10);
});
test('passing moves the question on with its hints, and everybody passing ends it', () => {
  let s = atStop(3, [30, 30, 30]); const p = s.turn.p, q = s.turn.q; s = go(s, { type: 'help', id: 'hint' }, 'pass');
  assert.equal(s.turn.p, (p + 1) % 3); assert.equal(s.turn.q, q); assert.equal(s.turn.hints, 1);
  s = go(s, 'pass', 'pass'); assert.ok(s.turn.nobody); s = go(s, 'nextQuestion'); assert.equal(s.turn.p, (p + 1) % 3);
});
/* walk to camp with everyone passing */
function atCamp(n, fix) { let s = atStop(n); while (s.phase === 'quiz') s = go(s, s.turn.step === 'done' ? 'nextQuestion' : 'pass'); s = go(s, 'lockCount', 'next'); fix(s); return go(s, 'arrive', 'next'); }
test('at camp you can pay, pay 2 to wait, or work it off if you are short', () => {
  let s = atCamp(4, s => { s.players[0].tab = 12; s.players[0].jar = 30; s.players[1].tab = 12; s.players[1].jar = 5; s.players[2].tab = 12; s.players[2].jar = 0; });
  assert.throws(() => go(s, { type: 'settle', how: 'work' })); s = go(s, { type: 'settle', how: 'pay' }); assert.deepEqual([s.players[0].jar, s.players[0].tab], [18, 0]);
  s = go(s, { type: 'settle', how: 'wait' }); assert.deepEqual([s.players[1].jar, s.players[1].tab], [3, 12]);
  assert.throws(() => go(s, { type: 'settle', how: 'wait' })); s = go(s, { type: 'settle', how: 'work' }); assert.equal(s.phase, 'category');
  s = go(s, { type: 'category', g: s.menu[0] });
  while (s.turn.p !== 2) { if (s.turn.step === 'offer') s = go(s, 'refuseDeal'); s = go(s, 'claim', { type: 'bet', n: E.betOptions(s)[0].n }); if (s.loan) s = go(s, 'sign'); s = go(s, 'lockSides', { type: 'answer', i: right(s) }, 'reveal', 'nextQuestion'); }
  assert.equal(s.turn.step, 'work'); assert.throws(() => go(go(s, 'clockOn'), 'pass'));
  s = go(s, 'clockOn', 'claim', 'lockSides', { type: 'answer', i: right(s) }, 'reveal'); assert.deepEqual([s.players[2].jar, s.players[2].tab], [3, 0]);
});
test('Sonny plays for your debt or your item', () => {
  const start = (tab) => { let s = atCamp(4, s => s.players.forEach(p => { p.tab = tab; p.jar = 20; })); while (s.phase === 'settle') s = go(s, { type: 'settle', how: 'wait' }); return go(s, { type: 'category', g: s.menu[0] }, 'takeDeal', 'claim', 'lockSides'); };
  let s = start(12), p = s.turn.p; assert.equal(go(s, { type: 'answer', i: right(s) }, 'reveal').players[p].tab, 0); assert.equal(go(s, { type: 'answer', i: wrong(s) }, 'reveal').players[p].tab, 24);
  s = start(0); p = s.turn.p; const it = s.turn.deal.item; assert.equal(go(s, { type: 'answer', i: wrong(s) }, 'reveal').owner[it], 'sonny'); assert.equal(go(s, { type: 'answer', i: right(s) }, 'reveal').players[p].jar, 20 + C.deals.itemPrize);
});
test('the roadside question always has the true count among its answers', () => {
  for (let seed = 0; seed < 200; seed++) { let s = atStop(2, null, seed); while (s.phase === 'quiz') s = go(s, s.turn.step === 'done' ? 'nextQuestion' : 'pass'); assert.ok(s.count.options.includes(s.count.answer)); }
});
