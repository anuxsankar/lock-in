#!/usr/bin/env node
'use strict';
// Hill-climb the rule numbers. Each step nudges one setting, replays the same bot games
// (same seeds, so luck is held still), and keeps the change if the score improves.
//   node sim/hillclimb.js                    300 steps, 1500 games per try
//   node sim/hillclimb.js --steps 600 --games 2000 --seed 3
//   node sim/hillclimb.js --from sim/out/best-config.json --out best-config-2.json   continue from a run
// The best rules are written to sim/out/best-config.json with a before/after report.

const fs = require('fs');
const path = require('path');
const { runMany, summarize, withOverrides } = require('./run');
const { rngFrom } = require('./engine');
const base = require('./config');

// Settings the loop may change, and the values it may pick from.
const SPACE = {
  'tierPayout.1': [1, 1.5, 2],
  'tierPayout.2': [1.5, 2, 2.5, 3],
  'tierPayout.3': [2.5, 3, 3.5, 4, 5],
  helpDrop: [0, 0.5, 1],
  hintCost: [2, 4, 6, 8, 10, 12],
  'ability.selfCost': [0, 1, 2, 3, 4, 6],
  'ability.rent': [2, 3, 4, 5, 6, 8, 10],
  'drops.slingshot': [true, false],
  'drops.toolbox': [true, false],
  'drops.notebook': [true, false],
  'drops.torch': [true, false],
  stealJoin: [0, 2, 5, 8],
  campFindPerKid: [20, 30, 40, 50, 60],
  campQuestions: [0, 2, 3],
  campMinBid: [1, 3, 5, 8],
  loops: [2, 3],
  maxBet: [10, 15, 20, 30],
  'finale.healthPerPlayer': [3, 3.5, 4, 4.5, 5, 6],
  'finale.rounds': [2, 3, 4],
  startMarbles: [60, 80, 100],
  backWin: [1, 1.5, 2],
};

const TARGET = { minutes: 30, finaleWon: 0.65, abilityUses: 1.5, styleFloor: 0.75 };

const num = (s) => parseFloat(String(s).replace('%', '')) / (String(s).includes('%') ? 100 : 1);

// Lower is better. Every term is 0 when its goal is met.
function score(s) {
  const pg = s.perGame;
  const terms = {};
  // Fair styles: no style far from its fair share, and nobody below the floor.
  terms.balance = s.styles.reduce((t, r) => t + (r.winVsFair - 1) ** 2, 0) * 4
    + s.styles.reduce((t, r) => t + Math.max(0, TARGET.styleFloor - r.winVsFair) ** 2, 0) * 20;
  terms.length = ((pg.minutes - TARGET.minutes) / 4) ** 2;
  terms.finale = ((num(pg.finaleWon) - TARGET.finaleWon) / 0.05) ** 2;
  const uses = (k) => s.helps[k + 'Self'] + s.helps[k + 'Rent'];
  terms.abilities = ['torch', 'notebook', 'slingshot', 'toolbox'].reduce((t, k) => t + Math.max(0, TARGET.abilityUses - uses(k)) ** 2 * 2, 0);
  // Guard rails: jars should grow 2-5x, few kids go broke, and bluffs still get called.
  const growth = s.timeline[s.timeline.length - 1].mean / s.timeline[0].mean;
  terms.growth = (Math.max(0, 2 - growth) + Math.max(0, growth - 5)) ** 2 * 4;
  terms.broke = Math.max(0, num(pg.gamesWithSomeoneBroke) - 0.1) ** 2 * 100;
  terms.doubt = Math.max(0, 0.4 - num(pg.bluffsDoubted)) ** 2 * 50;
  terms.deadQuestions = Math.max(0, pg.questionsEveryoneFolded - 1) ** 2;
  // Limits added after the first run:
  // Backs should stay a real choice: at least a third of side bets.
  const backShare = pg.backs / Math.max(1, pg.backs + pg.doubts);
  terms.backs = Math.max(0, 0.35 - backShare) ** 2 * 100;
  // Stops should pay more than camp: camp at most 45% of the marbles kids gain on the trip.
  const g = gains(s);
  terms.campVsStops = Math.max(0, g.campShare - 0.45) ** 2 * 100;
  const total = Object.values(terms).reduce((a, b) => a + b, 0);
  return { total, terms };
}

// How much the average jar grows at stops versus at camps.
function gains(s) {
  let stop = 0, camp = 0, prev = null;
  s.timeline.forEach((t) => {
    if (prev != null && t.label.startsWith('stop')) stop += t.mean - prev;
    if (prev != null && t.label.startsWith('camp')) camp += t.mean - prev;
    prev = t.mean;
  });
  return { stop, camp, campShare: camp / Math.max(1, stop + camp) };
}

// Hard limit: renting someone's ability must cost at least what the owner pays to use it.
// Hard limit: harder tiles must pay more (Single < Double < Triple).
function allowed(vals) {
  return vals['ability.rent'] >= vals['ability.selfCost']
    && vals['tierPayout.1'] < vals['tierPayout.2'] && vals['tierPayout.2'] < vals['tierPayout.3'];
}

function getAt(o, key) { return key.split('.').reduce((x, k) => x[k], o); }
function evaluate(sets, games, seed) {
  const cfg = withOverrides(base, sets);
  const s = summarize(runMany({ config: cfg, games, seed }), cfg);
  return { s, ...score(s) };
}
const toSets = (vals) => Object.entries(vals).map(([k, v]) => `${k}=${JSON.stringify(v)}`);

function brief(r) {
  const s = r.s, pg = s.perGame;
  const uses = (k) => Math.round((s.helps[k + 'Self'] + s.helps[k + 'Rent']) * 10) / 10;
  return {
    score: Math.round(r.total * 100) / 100,
    minutes: pg.minutes, finaleWon: pg.finaleWon,
    styles: Object.fromEntries(s.styles.map((x) => [x.style, x.winVsFair])),
    abilityUses: { torch: uses('torch'), notebook: uses('notebook'), slingshot: uses('slingshot'), toolbox: uses('toolbox'), hint: s.helps.hint },
    stopVsCampGain: (() => { const g = gains(s); return `stops +${Math.round(g.stop)}, camps +${Math.round(g.camp)}`; })(),
    backsVsDoubts: `${pg.backs} / ${pg.doubts}`,
    jarStartToEnd: `${s.timeline[0].mean} -> ${s.timeline[s.timeline.length - 1].mean}`,
    gamesWithSomeoneBroke: pg.gamesWithSomeoneBroke, bluffsDoubted: pg.bluffsDoubted, doubts: pg.doubts, backs: pg.backs,
    terms: Object.fromEntries(Object.entries(r.terms).map(([k, v]) => [k, Math.round(v * 100) / 100])),
  };
}

if (require.main === module) {
  const a = { steps: 300, games: 1500, seed: 1, from: null, out: 'best-config.json' };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) { const k = argv[i].replace(/^--/, ''); const v = argv[++i]; a[k] = k === 'from' || k === 'out' ? v : +v; }
  const rng = rngFrom(a.seed * 31337);

  const cur = Object.fromEntries(Object.keys(SPACE).map((k) => [k, getAt(base, k)]));
  // --from: start from an earlier run's rules (to keep its gains) instead of the defaults.
  let startVals = { ...cur };
  if (a.from) Object.assign(startVals, JSON.parse(fs.readFileSync(a.from, 'utf8')).settings);
  if (!allowed(startVals)) startVals['ability.rent'] = startVals['ability.selfCost'];
  const start = evaluate(toSets(startVals), a.games, a.seed);
  let best = { vals: { ...startVals }, r: start };
  console.log('start score', brief(start).score);
  for (let step = 1; step <= a.steps; step++) {
    const key = Object.keys(SPACE)[Math.floor(rng() * Object.keys(SPACE).length)];
    const opts = SPACE[key];
    let i = opts.indexOf(best.vals[key]);
    if (i < 0) i = 0;
    // Mostly a neighbouring value; sometimes a jump, to get out of local dips.
    const j = rng() < 0.8 ? Math.max(0, Math.min(opts.length - 1, i + (rng() < 0.5 ? -1 : 1))) : Math.floor(rng() * opts.length);
    if (j === i) continue;
    const vals = { ...best.vals, [key]: opts[j] };
    if (!allowed(vals)) continue;
    const r = evaluate(toSets(vals), a.games, a.seed);
    if (r.total < best.r.total) {
      best = { vals, r };
      console.log(`step ${step}: ${key} = ${JSON.stringify(opts[j])}  score ${brief(r).score}`);
    }
  }

  // Check the winner on games it never saw, so we aren't fooled by tuning to one set of seeds.
  const fresh = evaluate(toSets(best.vals), 5000, a.seed + 1000);
  const freshStart = evaluate([], 5000, a.seed + 1000);
  const changed = Object.fromEntries(Object.entries(best.vals).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(cur[k])));
  const out = { changed, before: brief(freshStart), after: brief(fresh), settings: best.vals };
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'out', a.out), JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify(out, null, 2));
}

module.exports = { SPACE, score, evaluate };
