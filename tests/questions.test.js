// Bank checks: no tell in the options themselves should point at the right answer.
// The game shuffles option order each time (see engine.test.js), so these look at
// content only: number rank, length, and basic shape. Run: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/questions.json'), 'utf8'));
const board = bank.board;

test('every board question has 4 different options and a valid answer', () => {
  board.forEach((q) => {
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options).size, 4, q.id);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.id);
  });
});

// Questions whose options are all plain numbers (years, counts, distances).
const numeric = board
  .map((q) => ({ q, v: q.options.map((o) => (/^[\d,.]+( [a-z]+)*$/i.test(o) ? parseFloat(o.replace(/,/g, '')) : NaN)) }))
  .filter(({ v }) => v.every((x) => !Number.isNaN(x)));

test('number answers are not always the same rank (e.g. "second lowest")', () => {
  const ranks = [0, 0, 0, 0];
  numeric.forEach(({ q, v }) => ranks[[...v].sort((a, b) => a - b).indexOf(v[q.answer])]++);
  const cap = Math.ceil(numeric.length * 0.4);
  ranks.forEach((n, r) => assert.ok(n <= cap, `rank ${r} holds ${n} of ${numeric.length} number answers (${ranks})`));
});

test('the right answer is not usually the longest or the shortest option', () => {
  let longest = 0, shortest = 0;
  board.forEach((q) => {
    const l = q.options.map((o) => o.length), a = l[q.answer];
    if (a === Math.max(...l) && l.filter((x) => x === a).length === 1) longest++;
    if (a === Math.min(...l) && l.filter((x) => x === a).length === 1) shortest++;
  });
  const cap = Math.ceil(board.length * 0.3);
  assert.ok(longest <= cap, `${longest} of ${board.length} answers are the longest option`);
  assert.ok(shortest <= cap, `${shortest} of ${board.length} answers are the shortest option`);
});
