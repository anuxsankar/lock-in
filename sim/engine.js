'use strict';
// Lock In, played start to finish by bots, with no UI. Follows proposal v2:
// item draft -> build cart -> (Travel -> Stop -> Travel -> Camp) x loops -> finale.
// Rules the spec leaves open use the defaults in config.js and are listed in README.md.

const ITEMS = ['torch', 'notebook', 'toolbox', 'slingshot'];
const THEMES = ['animals', 'sea-sky', 'food-maths', 'tech', 'movies', 'games'];
const LOCALS = ['goat farmer', 'lighthouse keeper', 'baker', 'radio repairman', 'cinema usher', 'arcade kid'];

function rngFrom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function newStats() {
  return {
    questions: { stop: 0, camp: 0, finale: 0 },
    claims: 0, claimsRight: 0, folds: 0, allFold: 0, extraFromFolds: 0,
    bluffs: 0, bluffsRight: 0, bluffsDoubted: 0, bluffsCaught: 0,
    byTier: { 1: { picks: 0, claims: 0, right: 0 }, 2: { picks: 0, claims: 0, right: 0 }, 3: { picks: 0, claims: 0, right: 0 } },
    backs: 0, doubts: 0, passes: 0, noSideBets: 0, presses: 0,
    steals: 0, stealJoins: 0, stealWins: 0, stealEmpty: 0,
    helps: { hint: 0, torchSelf: 0, torchRent: 0, notebookSelf: 0, notebookRent: 0, slingshotSelf: 0, slingshotRent: 0, toolboxSelf: 0, toolboxRent: 0 },
    safetySaves: 0, campTorch: 0,
    rentPaid: 0, abilitySelfSpend: 0, hintSpend: 0, upgradeSpend: 0, upgrades: 0, draftSpend: 0, roadEarn: 0,
    camp: { forcedOpener: 0, auctions: 0, avgPrice: 0, priceSum: 0, stashPaid: 0, stashLeft: 0 },
    flows: { bankPaid: 0, bankTook: 0 },
    jarTimeline: [], // [{label, jars:[...]}]
    broke: 0, minJar: Infinity,
    localShort: 0, localLeftover: 0, localsEmptied: 0,
    finaleTurns: 0, finaleWon: false,
    seconds: {}, beats: [],
    multAtClaim: { 3: 0, 2: 0, 1: 0, 0.5: 0 },
  };
}

function playGame(opts) {
  const cfg = opts.config;
  const rng = rngFrom(opts.seed);
  const logLines = opts.log ? [] : null;
  const G = {
    cfg, rng, campStash: 0, distance: 0, stats: newStats(),
    log: (s) => { if (logLines) logLines.push(s); },
  };
  const rand = () => rng();
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const S = G.stats;
  const time = (k, n = 1) => { S.seconds[k] = (S.seconds[k] || 0) + cfg.seconds[k] * n; };
  const beat = (k) => S.beats.push(k);

  const players = opts.players.map((spec, i) => {
    const cats = {};
    THEMES.forEach((t) => { cats[t] = 0.6 + rand() * 0.8; });
    return {
      id: i, name: spec.name || spec.style + (i + 1), style: spec.style, bot: spec.bot,
      marbles: cfg.startMarbles, item: null, level: 1,
      skill: 0.8 + rand() * 0.4, cats,
      claims: 0, rights: 0, // what the table has seen of this kid
    };
  });
  const N = players.length;
  const fmt = (p) => `${p.name}(${p.marbles})`;

  // Money. 'bank' is the locals / Mr. Pickles (unlimited); 'stash' is the camp stash.
  function move(from, to, amt) {
    amt = Math.max(0, Math.floor(amt));
    if (from !== 'bank' && from !== 'stash') amt = Math.min(amt, from.marbles);
    if (from === 'stash') amt = Math.min(amt, G.campStash);
    if (from === 'bank' && G.localLeft != null) { const want = amt; amt = Math.min(amt, G.localLeft); G.localLeft -= amt; if (amt < want) S.localShort += want - amt; }
    if (!amt) return 0;
    if (from === 'bank') S.flows.bankPaid += amt; else if (from === 'stash') G.campStash -= amt; else from.marbles -= amt;
    if (to === 'bank') S.flows.bankTook += amt; else if (to === 'stash') G.campStash += amt; else to.marbles += amt;
    return amt;
  }
  const lossSink = () => (cfg.stopLossesToCampStash ? 'stash' : 'bank');
  function snapshot(label) {
    S.jarTimeline.push({ label, jars: players.map((p) => p.marbles), stash: G.campStash });
    players.forEach((p) => { S.minJar = Math.min(S.minJar, p.marbles); });
  }
  function checkBroke() {
    players.forEach((p) => { if (p.marbles <= 0 && !p.wasBroke) { p.wasBroke = true; S.broke++; G.log(`  !! ${p.name} is broke`); } if (p.marbles > 0) p.wasBroke = false; });
  }

  // ---- Questions and what each kid knows ----
  function newQuestion(tier, theme) {
    const ease = Math.exp((rand() - 0.5) * 0.9); // shared: some questions are easier for everyone
    return { tier, theme, correct: 0, live: [0, 1, 2, 3], ease, beliefs: new Map(), hintsOpen: 0, notebookUsed: 0 };
  }
  function randomWrong(q) { return pick(q.live.filter((o) => o !== q.correct)); }
  function belief(q, p) {
    if (!q.beliefs.has(p.id)) {
      const pk = Math.min(0.95, cfg.knowBase[q.tier] * p.skill * p.cats[q.theme] * q.ease);
      const r = rand();
      let b;
      if (r < pk) b = { kind: 'know', x: rand() < cfg.knowAccuracy ? q.correct : randomWrong(q) };
      else if (rand() < cfg.leanChance) b = { kind: 'lean', cands: [q.correct, randomWrong(q)] };
      else b = { kind: 'clueless' };
      q.beliefs.set(p.id, b);
    }
    const b = q.beliefs.get(p.id);
    if (b.kind === 'know' && q.live.indexOf(b.x) < 0) { b.kind = 'clueless'; delete b.x; }
    return b;
  }
  function cands(q, p) {
    const b = belief(q, p);
    if (b.kind === 'know') return [b.x];
    if (b.kind === 'lean') { const c = b.cands.filter((o) => q.live.indexOf(o) >= 0); if (c.length) return c; }
    return q.live.slice();
  }
  function felt(q, p) { const b = belief(q, p); return b.kind === 'know' ? cfg.knowAccuracy : 1 / cands(q, p).length; }

  function openHint(q) {
    const total = N, k = q.hintsOpen;
    q.hintsOpen++;
    if (k === total - 1) { // last hint: narrow to 2, never the answer
      if (q.live.length > 2) q.live = [q.correct, randomWrong(q)];
      return;
    }
    const idx = Math.min(2, Math.max(0, 3 - (total - 1) + k));
    players.forEach((p) => {
      const b = belief(q, p);
      if (b.kind !== 'know' && rand() < cfg.hintClick[idx]) { b.kind = 'know'; b.x = rand() < 0.97 ? q.correct : randomWrong(q); }
    });
  }
  function knockOut(q) {
    if (q.live.length <= 2) return;
    const w = randomWrong(q);
    q.live = q.live.filter((o) => o !== w);
    q.notebookUsed++;
  }

  // ---- Abilities (Monopoly-rent style) ----
  const owner = (item) => players.find((p) => p.item === item) || null;
  function abilityCost(user, item) {
    const o = owner(item);
    if (!o) return null;
    const A = cfg.ability;
    if (o === user) return { cost: Math.max(0, A.selfCost - A.selfDiscountPerLevel * (o.level - 1)), to: 'bank', self: true, owner: o };
    return { cost: A.rent + A.rentPerLevel * (o.level - 1), to: o, self: false, owner: o };
  }
  function payAbility(user, item) {
    const c = abilityCost(user, item);
    const paid = move(user, c.to, c.cost);
    if (c.self) { S.helps[item + 'Self']++; S.abilitySelfSpend += paid; } else { S.helps[item + 'Rent']++; S.rentPaid += paid; }
    return c;
  }
  // Payout after a help: drops by helpDrop (if that item drops it), never below minPayout.
  const dropsFor = (kind) => cfg.helpDropsPayout && (cfg.drops[kind] !== false);
  const after = (mult, kind) => (dropsFor(kind) ? Math.max(cfg.minPayout, mult - cfg.helpDrop) : mult);
  // What a kid would expect to feel on a fresh question of this tile (for the Slingshot).
  function freshFelt(p, tier, theme) {
    const pk = Math.min(0.95, cfg.knowBase[tier] * p.skill * p.cats[theme]);
    return pk * cfg.knowAccuracy + (1 - pk) * (cfg.leanChance * 0.5 + (1 - cfg.leanChance) * 0.25);
  }
  function helpOptions(q, p, mult) {
    const out = [];
    const afford = (c) => c != null && p.marbles - c >= 1;
    const add = (o) => { o.nextMult = after(mult, o.kind); if (!(dropsFor(o.kind) && mult <= cfg.minPayout)) out.push(o); };
    if (q.hintsOpen < N) {
      const t = abilityCost(p, 'torch');
      if (t && afford(t.cost)) add({ kind: 'torch', cost: t.cost, self: t.self });
      if (afford(cfg.hintCost)) add({ kind: 'hint', cost: cfg.hintCost });
    }
    if (q.notebookUsed < cfg.notebookMaxPerQuestion && q.live.length > 2) {
      const t = abilityCost(p, 'notebook');
      if (t && afford(t.cost)) add({ kind: 'notebook', cost: t.cost, self: t.self });
    }
    const s = abilityCost(p, 'slingshot');
    if (s && afford(s.cost) && !q.swapped) add({ kind: 'slingshot', cost: s.cost, self: s.self, fresh: freshFelt(p, q.tier, q.theme) });
    return out;
  }

  function sideCap(p, move_, stake, mult) {
    if (move_ === 'back') return Math.min(stake, p.marbles);
    return Math.min(stake, Math.floor(p.marbles / Math.max(1, mult)));
  }

  // ---- A claim turn (stops and finale) ----
  // Returns { right, claimer } or null if everyone folded.
  function playQuestion(active, tier, theme, mode) {
    let q = newQuestion(tier, theme);
    let mult = cfg.tierPayout[tier];
    S.byTier[tier].picks++;
    S.questions[mode]++;
    time('question'); beat('Q');
    const order = [];
    for (let i = 0; i < N; i++) order.push(players[(active.id + i) % N]);
    for (const c of order) {
      if (c !== active) S.extraFromFolds++;
      // Help loop
      for (let h = 0; h < 4; h++) {
        const opts = helpOptions(q, c, mult);
        if (!opts.length) break;
        const choice = c.bot.chooseHelp({ G, q, me: c, felt: felt(q, c), cands: cands(q, c), mult, options: opts, tier, players });
        if (!choice) break;
        time('help');
        if (choice.kind === 'hint') { S.helps.hint++; S.hintSpend += move(c, 'bank', cfg.hintCost); openHint(q); }
        else {
          payAbility(c, choice.kind);
          if (choice.kind === 'torch') openHint(q);
          else if (choice.kind === 'notebook') knockOut(q);
          else if (choice.kind === 'slingshot') { q = newQuestion(tier, theme); q.swapped = true; }
        }
        mult = after(mult, choice.kind);
        G.log(`  ${c.name} uses ${choice.kind}${choice.self ? '' : ' (' + choice.cost + ')'}; payout now x${mult}`);
      }
      const t = abilityCost(c, 'toolbox');
      const safetyOffer = t && c.marbles - t.cost >= 1 && !(dropsFor('toolbox') && mult <= cfg.minPayout)
        ? { cost: t.cost, mult: after(mult, 'toolbox') } : null;
      const d = c.bot.claim({ G, q, me: c, felt: felt(q, c), cands: cands(q, c), mult, tier, players, mode, safetyOffer, maxBet: cfg.maxBet });
      if (!d || d.act === 'fold' || c.marbles < 1) {
        S.folds++; time('fold'); G.log(`  ${c.name} folds (felt ${felt(q, c).toFixed(2)})`);
        continue;
      }
      // Safety net (Toolbox): refunds the bet if wrong.
      let safety = false;
      if (d.safety && safetyOffer) { payAbility(c, 'toolbox'); safety = true; mult = safetyOffer.mult; time('help'); }
      const stake = Math.max(1, Math.min(c.marbles, cfg.maxBet || Infinity, Math.floor(d.stake)));
      return resolveClaim(q, c, stake, mult, safety, tier, mode);
    }
    S.allFold++; beat('dead');
    G.log('  everyone folds');
    return null;
  }

  function resolveClaim(q, c, stake, mult, safety, tier, mode) {
    const p0 = felt(q, c);
    const bluff = p0 <= 0.34;
    S.claims++; S.byTier[tier].claims++; S.multAtClaim[mult] = (S.multAtClaim[mult] || 0) + 1;
    if (bluff) S.bluffs++;
    time('claim');
    const betFrac = stake / Math.max(1, c.marbles);
    const bets = [];
    let doubtTotal = 0;
    for (const o of players) {
      if (o === c) continue;
      const d = o.bot.backDoubt({ G, me: o, claimer: c, stake, mult: cfg.sideBetOdds === 'even' ? 1 : mult, backWin: cfg.sideBetOdds === 'even' ? cfg.backWin : null, betFrac, safety, players, camp: false });
      time('sideBet');
      if (!d || d.move === 'pass') { S.passes++; continue; }
      const amt = Math.min(sideCap(o, d.move, stake, cfg.sideBetOdds === 'even' ? 1 : mult), Math.floor(d.amount));
      if (amt < 1) { S.passes++; continue; }
      bets.push({ p: o, move: d.move, amount: amt });
      if (d.move === 'back') S.backs++; else { S.doubts++; doubtTotal += amt; }
    }
    if (!bets.length) S.noSideBets++;
    const myCands = cands(q, c);
    const said = myCands[Math.floor(rand() * myCands.length)];
    time('answer');
    let k = 1;
    const canPress = c.marbles >= 2 * stake + 2 * doubtTotal;
    if (canPress && c.bot.press({ G, me: c, felt: p0, doubtTotal, stake, bluff })) { k = 2; S.presses++; time('press'); }
    const right = said === q.correct;
    c.claims++; if (right) c.rights++;
    if (right) { S.claimsRight++; S.byTier[tier].right++; }
    if (bluff && right) S.bluffsRight++;
    if (bluff && doubtTotal > 0) { S.bluffsDoubted++; if (!right) S.bluffsCaught++; }
    time('reveal');
    // settle, doubters before the bank
    for (const b of bets) {
      const sm = cfg.sideBetOdds === 'even' ? 1 : mult; // Back/Doubt pay the tile rate, or even money
      if (b.move === 'back') {
        if (right) move('bank', b.p, b.amount * sm * (cfg.sideBetOdds === 'even' ? cfg.backWin : 1)); else move(b.p, lossSink(), b.amount);
      } else if (right) move(b.p, c, b.amount * k * sm); else move(c, b.p, b.amount * k);
    }
    let lost = 0;
    if (right) move('bank', c, stake * k * mult);
    else if (safety) { S.safetySaves++; }
    else lost = move(c, 'bank', stake * k), S.flows.bankTook -= lost; // lost stake becomes the steal pot
    G.log(`  ${c.name} claims ${stake}${k > 1 ? ' PRESSED' : ''} at x${mult}${safety ? ' +net' : ''} felt ${p0.toFixed(2)} | ` +
      bets.map((b) => `${b.p.name} ${b.move} ${b.amount}`).join(', ') + ` -> ${right ? 'RIGHT' : 'WRONG'}`);
    if (!right) steal(q, c, said, lost);
    checkBroke();
    return { right, claimer: c };
  }

  function steal(q, c, said, pot, stashBonus = 0) {
    S.steals++; time('steal'); beat('steal');
    const joiners = [];
    for (const o of players) {
      if (o === c || o.marbles < cfg.stealJoin + 1) continue;
      let cs = cands(q, o).filter((x) => x !== said);
      if (!cs.length) cs = q.live.filter((x) => x !== said);
      const p = belief(q, o).kind === 'know' && cs.length === 1 ? cfg.knowAccuracy : 1 / cs.length;
      if (o.bot.steal({ G, me: o, p, pot: pot + stashBonus, players })) joiners.push({ o, pickd: cs[Math.floor(rand() * cs.length)] });
    }
    joiners.forEach((j) => { pot += move(j.o, 'bank', cfg.stealJoin); S.flows.bankTook -= cfg.stealJoin; S.stealJoins++; });
    const winners = joiners.filter((j) => j.pickd === q.correct);
    pot += stashBonus;
    if (winners.length) {
      const share = Math.floor(pot / winners.length);
      winners.forEach((w) => { w.o.marbles += share; S.stealWins++; });
      const rem = pot - share * winners.length;
      if (rem) G.campStash += rem;
      G.log(`  STEAL: ${joiners.length} join, ${winners.map((w) => w.o.name).join(', ')} split ${pot}`);
      return winners.length;
    }
    S.stealEmpty++;
    G.campStash += pot; // nobody right: the pot rolls into the camp stash
    G.log(`  STEAL: ${joiners.length} join, nobody right; ${pot} to camp stash`);
    return 0;
  }

  // ---- Phases ----
  function draft() {
    const left = ITEMS.slice();
    const without = () => players.filter((p) => !p.item);
    let opener = Math.floor(rand() * N);
    while (without().length && left.length) {
      const bidders = without();
      while (players[opener % N].item) opener++;
      const op = players[opener % N]; opener++;
      const vals = (who) => Object.fromEntries(left.map((it) => [it, who.bot.itemValue({ G, me: who, item: it })]));
      const opVals = vals(op);
      const item = left.slice().sort((a, b) => opVals[b] - opVals[a])[0];
      time('auctionItem'); beat('draft');
      let maxes = bidders.map((b) => ({ b, v: Math.min(b.marbles - 1, Math.floor(b === op ? opVals[item] : b.bot.itemValue({ G, me: b, item }))) }));
      maxes.sort((x, y) => y.v - x.v || (x.b === op ? -1 : 1));
      const win = maxes[0];
      const price = Math.max(1, Math.min(win.v, (maxes[1] ? maxes[1].v : 0) + 1));
      S.draftSpend += move(win.b, 'stash', price); // draft bids go into the main stash jar
      win.b.item = item;
      left.splice(left.indexOf(item), 1);
      G.log(`Draft: ${op.name} opens ${item}; ${win.b.name} wins for ${price}`);
    }
    time('build'); beat('build');
  }

  function travel() {
    time('travel'); time('road'); beat('road');
    const owned = players.filter((p) => p.item);
    if (owned.length) { const o = pick(owned); S.roadEarn += move('bank', o, cfg.road.ownerEarns); }
    G.distance++;
  }

  function stop(n) {
    const theme = THEMES[n % THEMES.length];
    G.log(`-- Stop ${n + 1}: ${LOCALS[n % LOCALS.length]} (${theme}) --`);
    time('story'); beat('story');
    if (cfg.localSeed) G.campStash += cfg.localSeed * N, S.flows.bankPaid += cfg.localSeed * N;
    G.localLeft = cfg.localPoolPerKid == null ? null : cfg.localPoolPerKid * N;
    for (const p of players) {
      if (p.marbles < 1) { G.log(`  ${p.name} has no marbles to play`); continue; }
      const tier = p.bot.pickTier({ G, me: p, theme, knowBase: cfg.knowBase, cfg });
      G.log(` ${fmt(p)} picks x${tier}`);
      playQuestion(p, tier, theme, 'stop');
    }
    if (G.localLeft != null) {
      S.localLeftover += G.localLeft; if (G.localLeft === 0) S.localsEmptied++;
      // What the kids didn't win from the local is "collected" into the camp stash.
      if (cfg.localLeftoverToStash) { G.campStash += G.localLeft; S.flows.bankPaid += G.localLeft; }
    }
    G.localLeft = null;
    G.distance += 2;
  }

  function camp(n) {
    if (cfg.campFindPerKid) { G.campStash += cfg.campFindPerKid * N; S.flows.bankPaid += cfg.campFindPerKid * N; }
    G.log(`-- Camp ${n + 1} (stash ${G.campStash}) --`);
    time('story'); beat('story');
    const qs = cfg.campQuestions || N;
    const theme = pick(THEMES);
    for (let i = 0; i < qs; i++) {
      const asker = players[(n + i) % N];
      const q = newQuestion(2, theme);
      S.questions.camp++; time('question'); beat('Q');
      const share = Math.floor((G.campStash * cfg.campStashShare) / (qs - i));
      // Torch owner may open a hint for everyone before the bidding.
      const to = owner('torch');
      if (to && q.hintsOpen < N) {
        const c = abilityCost(to, 'torch');
        if (to.marbles - c.cost >= 1 && to.bot.campTorch({ G, me: to, felt: felt(q, to), share })) {
          S.campTorch++; S.abilitySelfSpend += move(to, 'bank', c.cost); openHint(q); time('help');
        }
      }
      // English auction for the right to answer. The asker opens at the minimum.
      const maxes = players.map((p) => {
        let v = Math.floor(p.bot.campBid({ G, me: p, felt: felt(q, p), share, minBid: cfg.campMinBid }));
        if (cfg.maxBet) v = Math.min(v, cfg.maxBet);
        v = Math.min(v, p.marbles);
        if (p === asker && p.marbles >= cfg.campMinBid) v = Math.max(v, cfg.campMinBid);
        return { p, v };
      }).filter((x) => x.v >= cfg.campMinBid);
      time('campBid');
      if (!maxes.length) { G.log('  nobody can bid'); S.allFold++; continue; }
      maxes.sort((a, b) => b.v - a.v || (a.p === asker ? -1 : b.p === asker ? 1 : 0));
      const w = maxes[0];
      const price = Math.max(cfg.campMinBid, Math.min(w.v, (maxes[1] ? maxes[1].v : 0) + 1));
      if (w.p === asker && maxes.length === 1 && w.v === cfg.campMinBid && felt(q, w.p) < 0.5) S.camp.forcedOpener++;
      S.camp.auctions++; S.camp.priceSum += price;
      const c = w.p;
      move(c, 'bank', price); S.flows.bankTook -= price; // held in the pot
      // Back / Doubt, winners share losers' bets (pari-mutuel)
      const bets = [];
      const betFrac = price / Math.max(1, c.marbles + price);
      for (const o of players) {
        if (o === c) continue;
        const d = o.bot.backDoubt({ G, me: o, claimer: c, stake: price, mult: 1, betFrac, players, camp: true });
        time('sideBet');
        if (!d || d.move === 'pass') { S.passes++; continue; }
        const amt = Math.min(price, o.marbles, Math.floor(d.amount));
        if (amt < 1) { S.passes++; continue; }
        o.marbles -= amt; // into the pot
        bets.push({ p: o, move: d.move, amount: amt });
        if (d.move === 'back') S.backs++; else S.doubts++;
      }
      if (!bets.length) S.noSideBets++;
      const my = cands(q, c);
      const said = my[Math.floor(rand() * my.length)];
      const p0 = felt(q, c);
      S.claims++; if (p0 <= 0.34) S.bluffs++;
      const right = said === q.correct;
      c.claims++; if (right) { c.rights++; S.claimsRight++; }
      time('answer'); time('reveal');
      const backers = bets.filter((b) => b.move === 'back'), doubters = bets.filter((b) => b.move === 'doubt');
      const sum = (arr) => arr.reduce((s, b) => s + b.amount, 0);
      if (right) {
        const losers = sum(doubters);
        const winStake = price + sum(backers);
        c.marbles += price + Math.floor(losers * price / winStake);
        backers.forEach((b) => { b.p.marbles += b.amount + Math.floor(losers * b.amount / winStake); });
        const paidOut = price + sum(backers) + backers.reduce((s, b) => s + Math.floor(losers * b.amount / winStake), 0) + Math.floor(losers * price / winStake);
        G.campStash += price + sum(backers) + losers - paidOut; // rounding dust
        const got = move('stash', c, share); S.camp.stashPaid += got;
        G.log(`  camp: ${c.name} wins bid ${price} (felt ${p0.toFixed(2)}) | ${bets.map((b) => b.p.name + ' ' + b.move + ' ' + b.amount).join(', ')} -> RIGHT +${got} stash`);
      } else {
        const losers = price + sum(backers);
        if (doubters.length) {
          const winStake = sum(doubters);
          let paid = 0;
          doubters.forEach((b) => { const g = b.amount + Math.floor(losers * b.amount / winStake); b.p.marbles += g; paid += g; });
          G.campStash += losers + winStake - paid;
          G.log(`  camp: ${c.name} wins bid ${price} (felt ${p0.toFixed(2)}) -> WRONG, doubters take ${losers}`);
          // The stash share goes to whoever steals the right answer (or back to the stash).
          const taken = Math.min(share, G.campStash); G.campStash -= taken;
          if (steal(q, c, said, 0, taken)) S.camp.stashPaid += taken;
        } else {
          G.log(`  camp: ${c.name} wins bid ${price} (felt ${p0.toFixed(2)}) -> WRONG, steal for ${losers}+${share}`);
          const taken = Math.min(share, G.campStash); G.campStash -= taken;
          const won = steal(q, c, said, losers, taken);
          if (won) S.camp.stashPaid += taken;
        }
      }
      checkBroke();
    }
    S.camp.stashLeft += G.campStash;
    // Upgrades
    for (const p of players) {
      if (!p.item || p.level >= cfg.ability.maxLevel) continue;
      if (p.marbles > cfg.ability.upgradeCost && p.bot.upgrade({ G, me: p, cost: cfg.ability.upgradeCost })) {
        S.upgradeSpend += move(p, 'bank', cfg.ability.upgradeCost); p.level++; S.upgrades++; time('upgrade'); beat('upgrade');
        G.log(`  ${p.name} upgrades ${p.item} to L${p.level}`);
      }
    }
  }

  function finale() {
    G.log('-- Finale: the grand contraption --');
    time('story'); beat('story');
    let health = cfg.finale.healthPerPlayer * N;
    let t = 0;
    const maxTurns = cfg.finale.rounds ? cfg.finale.rounds * N : cfg.finale.maxTurns;
    while (health > 0 && t < maxTurns) {
      const p = players[t % N]; t++;
      if (p.marbles < 1) continue;
      const tier = p.bot.pickTier({ G, me: p, theme: pick(THEMES), knowBase: cfg.knowBase, cfg, finale: true });
      const r = playQuestion(p, tier, pick(THEMES), 'finale');
      if (r && r.right) health -= tier;
      else if (cfg.finale.healOnMiss) health += cfg.finale.healOnMiss; // he patches it up when you miss or fold
      if (players.every((x) => x.marbles < 1)) break;
    }
    S.finaleTurns = t; S.finaleWon = health <= 0;
    G.log(`  machine ${health <= 0 ? 'BROKEN' : 'still standing'} after ${t} turns`);
  }

  // ---- The game ----
  G.log(`Players: ${players.map((p) => p.name).join(', ')}`);
  time('story', 3); beat('story');
  snapshot('start');
  draft();
  snapshot('after draft');
  for (let n = 0; n < cfg.loops; n++) {
    travel();
    stop(n);
    snapshot(`stop ${n + 1}`);
    travel();
    camp(n);
    snapshot(`camp ${n + 1}`);
  }
  finale();
  snapshot('end');
  const ranked = players.slice().sort((a, b) => b.marbles - a.marbles);
  G.log(`Final: ${ranked.map(fmt).join(', ')} | stash left ${G.campStash}`);
  return {
    stats: S, log: logLines,
    players: players.map((p) => ({ name: p.name, style: p.style, item: p.item, level: p.level, marbles: p.marbles })),
    winner: ranked[0].style, winnerName: ranked[0].name, stashLeft: G.campStash,
  };
}

module.exports = { playGame, ITEMS, THEMES, rngFrom };
