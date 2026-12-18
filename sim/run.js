#!/usr/bin/env node
'use strict';
// Run Lock In bot games and print a summary.
//   node sim/run.js                          1000 games, random 2-4 player tables
//   node sim/run.js --table bold,cautious,bluffer,analyst --games 500
//   node sim/run.js --log --table bold,helper,doubter,bluffer --seed 7   one game, play by play
//   node sim/run.js --set hintCost=4 --set ability.rent=8                change a rule
//   node sim/run.js --rules sim/out/best-config.json                     play with the hill-climb's rules

const { playGame, rngFrom } = require('./engine');
const bots = require('./bots');
const baseConfig = require('./config');

function parseArgs(argv) {
  const a = { games: 1000, seed: 1, table: null, log: false, set: [], json: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--games') a.games = +argv[++i];
    else if (k === '--seed') a.seed = +argv[++i];
    else if (k === '--table') a.table = argv[++i].split(',');
    else if (k === '--log') a.log = true;
    else if (k === '--set') a.set.push(argv[++i]);
    else if (k === '--json') a.json = true;
    else if (k === '--rules') { const f = JSON.parse(require('fs').readFileSync(argv[++i], 'utf8')); Object.entries(f.settings || f).forEach(([key, v]) => a.set.unshift(key + '=' + JSON.stringify(v))); }
    else throw new Error('Unknown option ' + k);
  }
  return a;
}

function withOverrides(cfg, sets) {
  const c = JSON.parse(JSON.stringify(cfg));
  for (const s of sets) {
    const [path, raw] = s.split('=');
    const keys = path.split('.');
    let o = c;
    keys.slice(0, -1).forEach((k) => { o = o[k]; });
    o[keys[keys.length - 1]] = JSON.parse(raw);
  }
  return c;
}

function runMany({ config, games, seed, table }) {
  const tableRng = rngFrom(seed * 7919 + 1);
  const results = [];
  for (let g = 0; g < games; g++) {
    let styles = table;
    if (!styles) {
      const n = 2 + Math.floor(tableRng() * 3);
      styles = Array.from({ length: n }, () => bots.STYLES[Math.floor(tableRng() * bots.STYLES.length)]);
    }
    const gseed = seed * 100003 + g;
    const br = rngFrom(gseed ^ 0x5bd1e995);
    const players = styles.map((s, i) => ({ style: s, name: s + (i + 1), bot: bots.make(s, br) }));
    results.push(playGame({ config, players, seed: gseed }));
  }
  return results;
}

function summarize(results, config) {
  const n = results.length;
  const avg = (f) => results.reduce((s, r) => s + f(r), 0) / n;
  const pct = (x) => Math.round(x * 100) + '%';
  const r1 = (x) => Math.round(x * 10) / 10;
  const S = (r) => r.stats;
  const players = (r) => r.players.length;

  // Jar timeline (average jar per kid at each checkpoint)
  const labels = results[0].stats.jarTimeline.map((t) => t.label);
  const timeline = labels.map((label, i) => {
    const pts = results.map((r) => r.stats.jarTimeline[i]);
    const mean = pts.reduce((s, t) => s + t.jars.reduce((a, b) => a + b, 0) / t.jars.length, 0) / n;
    const hi = pts.reduce((s, t) => s + Math.max(...t.jars), 0) / n;
    const lo = pts.reduce((s, t) => s + Math.min(...t.jars), 0) / n;
    const stash = pts.reduce((s, t) => s + t.stash, 0) / n;
    return { label, mean: Math.round(mean), richest: Math.round(hi), poorest: Math.round(lo), stash: Math.round(stash) };
  });

  // Win rate by style, against how often a style would win at random
  const wins = {}, seats = {}, fair = {};
  results.forEach((r) => {
    const counted = new Set();
    r.players.forEach((p) => { seats[p.style] = (seats[p.style] || 0) + 1; fair[p.style] = (fair[p.style] || 0) + 1 / r.players.length; counted.add(p.style); });
    wins[r.winner] = (wins[r.winner] || 0) + 1;
  });
  const styleRows = Object.keys(seats).sort().map((s) => ({
    style: s, seats: seats[s], wins: wins[s] || 0,
    winVsFair: r1(((wins[s] || 0) / fair[s]) * 100) / 100,
    endJar: Math.round(results.reduce((t, r) => t + r.players.filter((p) => p.style === s).reduce((a, p) => a + p.marbles, 0), 0) / seats[s]),
  }));

  const helpKeys = Object.keys(results[0].stats.helps);
  const helps = Object.fromEntries(helpKeys.map((k) => [k, r1(avg((r) => S(r).helps[k]))]));

  const longestQRun = (beats) => { let best = 0, cur = 0; beats.forEach((b) => { if (b === 'Q') { cur++; best = Math.max(best, cur); } else if (b !== 'dead' && b !== 'steal') cur = 0; }); return best; };
  const minutes = (r) => Object.values(S(r).seconds).reduce((a, b) => a + b, 0) / 60;
  const secBreak = {};
  results.forEach((r) => Object.entries(S(r).seconds).forEach(([k, v]) => { secBreak[k] = (secBreak[k] || 0) + v / 60 / n; }));

  const claims = avg((r) => S(r).claims);
  const tierRows = [1, 2, 3].map((t) => {
    const picks = avg((r) => S(r).byTier[t].picks), cl = avg((r) => S(r).byTier[t].claims), rt = avg((r) => S(r).byTier[t].right);
    return { tile: 'x' + t, picksPerGame: r1(picks), claimRate: cl ? pct(cl / picks) : '-', rightRate: cl ? pct(rt / cl) : '-' };
  });

  return {
    games: n,
    avgPlayers: r1(avg(players)),
    timeline,
    styles: styleRows,
    perGame: {
      minutes: Math.round(avg(minutes)),
      questions: r1(avg((r) => S(r).questions.stop + S(r).questions.camp + S(r).questions.finale)),
      stopQ: r1(avg((r) => S(r).questions.stop)), campQ: r1(avg((r) => S(r).questions.camp)), finaleQ: r1(avg((r) => S(r).questions.finale)),
      longestQuestionRun: r1(avg((r) => longestQRun(S(r).beats))),
      claims: r1(claims),
      claimRight: pct(avg((r) => S(r).claimsRight) / claims),
      folds: r1(avg((r) => S(r).folds)),
      questionsEveryoneFolded: r1(avg((r) => S(r).allFold)),
      claimsWithNoBackOrDoubt: pct(avg((r) => S(r).noSideBets) / claims),
      backs: r1(avg((r) => S(r).backs)), doubts: r1(avg((r) => S(r).doubts)), passes: r1(avg((r) => S(r).passes)),
      presses: r1(avg((r) => S(r).presses)),
      bluffs: r1(avg((r) => S(r).bluffs)),
      bluffsThatWereRight: pct(avg((r) => S(r).bluffsRight) / Math.max(1e-9, avg((r) => S(r).bluffs))),
      bluffsDoubted: pct(avg((r) => S(r).bluffsDoubted) / Math.max(1e-9, avg((r) => S(r).bluffs))),
      steals: r1(avg((r) => S(r).steals)), stealJoins: r1(avg((r) => S(r).stealJoins)), stealWins: r1(avg((r) => S(r).stealWins)), stealsNobodyRight: r1(avg((r) => S(r).stealEmpty)),
      safetySaves: r1(avg((r) => S(r).safetySaves)),
      campTorchHints: r1(avg((r) => S(r).campTorch)),
      upgrades: r1(avg((r) => S(r).upgrades)),
      rentPaid: Math.round(avg((r) => S(r).rentPaid)), abilitySelfSpend: Math.round(avg((r) => S(r).abilitySelfSpend)),
      hintSpend: Math.round(avg((r) => S(r).hintSpend)), upgradeSpend: Math.round(avg((r) => S(r).upgradeSpend)),
      draftSpend: Math.round(avg((r) => S(r).draftSpend)), roadEarn: Math.round(avg((r) => S(r).roadEarn)),
      bankPaidOut: Math.round(avg((r) => S(r).flows.bankPaid)), bankTookIn: Math.round(avg((r) => S(r).flows.bankTook)),
      campAvgWinningBid: r1(avg((r) => S(r).camp.priceSum / Math.max(1, S(r).camp.auctions))),
      campStashPaidOut: Math.round(avg((r) => S(r).camp.stashPaid)),
      campForcedOpenerAnswers: r1(avg((r) => S(r).camp.forcedOpener)),
      stashLeftAtEnd: Math.round(avg((r) => r.stashLeft)),
      localsEmptied: r1(avg((r) => S(r).localsEmptied)), localUnpaid: Math.round(avg((r) => S(r).localShort)),
      kidsGoingBroke: r1(avg((r) => S(r).broke)),
      gamesWithSomeoneBroke: pct(avg((r) => (S(r).broke > 0 ? 1 : 0))),
      finaleTurns: r1(avg((r) => S(r).finaleTurns)), finaleWon: pct(avg((r) => (S(r).finaleWon ? 1 : 0))),
      payoutAtClaim: Object.fromEntries(Object.keys(results[0].stats.multAtClaim).map((k) => ['x' + k, pct(avg((r) => S(r).multAtClaim[k] || 0) / claims)])),
    },
    helps,
    tiers: tierRows,
    minutesBySegment: Object.fromEntries(Object.entries(secBreak).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r1(v)])),
  };
}

function printSummary(s) {
  const line = (k, v) => console.log(`  ${k.padEnd(28)} ${v}`);
  console.log(`\n${s.games} games, ${s.avgPlayers} players on average\n`);
  console.log('Average jar per kid (richest / poorest), camp stash');
  s.timeline.forEach((t) => line(t.label, `${t.mean}  (${t.richest} / ${t.poorest})  stash ${t.stash}`));
  console.log('\nPer game');
  Object.entries(s.perGame).forEach(([k, v]) => line(k, typeof v === 'object' ? JSON.stringify(v) : v));
  console.log('\nHelps used per game');
  Object.entries(s.helps).forEach(([k, v]) => line(k, v));
  console.log('\nTiles');
  s.tiers.forEach((t) => line(t.tile, `picked ${t.picksPerGame}/game, claimed ${t.claimRate}, right ${t.rightRate}`));
  console.log('\nStyles (win rate vs fair share; 1.0 = fair)');
  s.styles.forEach((t) => line(t.style, `win x${t.winVsFair}  end jar ${t.endJar}  (${t.seats} seats)`));
  console.log('\nEstimated minutes by segment');
  Object.entries(s.minutesBySegment).forEach(([k, v]) => line(k, v));
}

if (require.main === module) {
  const a = parseArgs(process.argv.slice(2));
  const config = withOverrides(baseConfig, a.set);
  if (a.log) {
    const styles = a.table || ['bold', 'cautious', 'bluffer', 'analyst'];
    const br = rngFrom(a.seed ^ 0x5bd1e995);
    const r = playGame({ config, seed: a.seed, log: true, players: styles.map((s, i) => ({ style: s, name: s + (i + 1), bot: bots.make(s, br) })) });
    console.log(r.log.join('\n'));
  } else {
    const s = summarize(runMany({ config, games: a.games, seed: a.seed, table: a.table }), config);
    if (a.json) console.log(JSON.stringify(s, null, 2)); else printSummary(s);
  }
}

module.exports = { runMany, summarize, withOverrides };
