'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { playGame } = require('../sim/engine');
const bots = require('../sim/bots');
const config = require('../sim/config');
const { rngFrom } = require('../sim/engine');

function game(seed, styles, cfg = config) {
  const br = rngFrom(seed ^ 0x5bd1e995);
  return playGame({ config: cfg, seed, players: styles.map((s, i) => ({ style: s, name: s + i, bot: bots.make(s, br) })) });
}

test('marbles are conserved: jars + stash = start + bank paid - bank took', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const styles = bots.STYLES.slice(seed % 3, (seed % 3) + 2 + (seed % 3));
    for (const cfg of [config, { ...config, localPoolPerKid: 30 }]) {
      const r = game(seed, styles, cfg);
      const total = r.players.reduce((s, p) => s + p.marbles, 0) + r.stashLeft;
      const expected = styles.length * cfg.startMarbles + r.stats.flows.bankPaid - r.stats.flows.bankTook;
      assert.strictEqual(total, expected, 'seed ' + seed);
      r.players.forEach((p) => assert.ok(p.marbles >= 0));
    }
  }
});

test('same seed, same game', () => {
  const a = game(42, ['bold', 'bluffer', 'analyst']);
  const b = game(42, ['bold', 'bluffer', 'analyst']);
  assert.deepStrictEqual(a.players, b.players);
});
