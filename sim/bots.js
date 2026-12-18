'use strict';
// Scripted bot players. Every bot runs the same simple maths; a style only changes its
// appetite for risk, bluffing, help and doubting. No learning, no LLM.

const STYLES = {
  // Goes big: Triple tiles, big bets, presses, backs freely, hates lowering the payout.
  bold:     { tier: 3, claimMin: 0.3, bluff: 0.2, betAgg: 0.8, helpBias: -0.6, backAgg: 0.8, doubtBias: 0, pressMin: 0.6, stealAgg: 1.2, campAgg: 1.4, upgradeAt: 60, safety: 0, read: 0.4 },
  // Only claims when sure, small bets, picks low tiles, happy to pay for help.
  cautious: { tier: 'safe', claimMin: 0.8, bluff: 0, betAgg: 0.2, helpBias: 0.3, backAgg: 0.3, doubtBias: -0.1, pressMin: 0.95, stealAgg: 0.6, campAgg: 0.6, upgradeAt: 140, safety: 0.6, read: 0.5 },
  // Claims Triples on nothing and bets like they know it, to scare off Doubts. Loves the safety net.
  bluffer:  { tier: 3, claimMin: 0.5, bluff: 0.65, betAgg: 0.6, bluffBig: true, helpBias: -0.3, backAgg: 0.5, doubtBias: 0, pressMin: 0.5, pressBluff: 0.25, stealAgg: 1, campAgg: 1.1, upgradeAt: 90, safety: 0.8, read: 0.5 },
  // Plays the expected value on every decision.
  analyst:  { tier: 'ev', claimMin: null, bluff: 0, betAgg: 0.5, helpBias: 0, backAgg: 0.6, doubtBias: 0, pressMin: 0.85, stealAgg: 1, campAgg: 1, upgradeAt: 80, safety: 0.3, read: 0.7 },
  // Buys hints and rents abilities whenever unsure; values the Torch.
  helper:   { tier: 2, claimMin: 0.6, bluff: 0, betAgg: 0.4, helpBias: 0.7, backAgg: 0.5, doubtBias: 0, pressMin: 0.9, stealAgg: 0.8, campAgg: 0.9, upgradeAt: 70, safety: 0.5, read: 0.5 },
  // Contrarian: doubts most claims, rarely backs.
  doubter:  { tier: 2, claimMin: 0.6, bluff: 0.05, betAgg: 0.4, helpBias: 0, backAgg: 0.2, doubtBias: 0.3, pressMin: 0.8, stealAgg: 1.2, campAgg: 1, upgradeAt: 90, safety: 0.2, read: 0.3 },
};

const ITEM_VALUE = {
  bold:     { torch: 15, notebook: 15, toolbox: 10, slingshot: 25 },
  cautious: { torch: 25, notebook: 30, toolbox: 30, slingshot: 10 },
  bluffer:  { torch: 10, notebook: 15, toolbox: 35, slingshot: 15 },
  analyst:  { torch: 30, notebook: 25, toolbox: 20, slingshot: 15 },
  helper:   { torch: 40, notebook: 30, toolbox: 15, slingshot: 15 },
  doubter:  { torch: 20, notebook: 25, toolbox: 15, slingshot: 15 },
};

function make(style, rng) {
  const P = STYLES[style];
  if (!P) throw new Error('Unknown style ' + style);
  const rand = rng;

  function wantsClaim(p, mult) {
    const ev = p * mult - (1 - p);
    if (P.claimMin == null) return ev > 0.05;
    return p >= P.claimMin || (style === 'bold' && ev > 0.2);
  }
  function snap(amount, jar) {
    // Presets: 5, 10, Half, All in.
    const opts = [5, 10, Math.floor(jar / 2), jar].filter((x) => x >= 1 && x <= jar);
    if (!opts.length) return jar;
    return opts.reduce((best, o) => (Math.abs(o - amount) < Math.abs(best - amount) ? o : best), opts[0]);
  }
  function stakeFor(p, jar, bluffing) {
    const conf = bluffing && P.bluffBig ? 1 : p >= 0.9 ? 1 : p >= 0.5 ? 0.45 : 0.2;
    return snap(jar * P.betAgg * conf, jar);
  }
  function claimValue(p, mult, jar) {
    if (!wantsClaim(p, mult)) return 0;
    return stakeFor(p, jar, false) * (p * mult - (1 - p));
  }
  function estimate(ctx) {
    const c = ctx.claimer;
    const hist = (c.rights + 1) / (c.claims + 2);
    const sig = Math.min(0.95, 0.25 + 0.7 * ctx.betFrac);
    let q = (1 - P.read) * hist + P.read * sig;
    if (ctx.safety) q -= 0.15; // a safety net reads like a hedge
    return Math.max(0.05, Math.min(0.95, q));
  }

  return {
    style,
    itemValue(ctx) { return ITEM_VALUE[style][ctx.item] * (0.7 + rand() * 0.6); },

    pickTier(ctx) {
      const me = ctx.me, kb = ctx.knowBase;
      const ep = (t) => {
        const pk = Math.min(0.95, kb[t] * me.skill * me.cats[ctx.theme]);
        return pk * 0.92 + (1 - pk) * (0.35 * 0.5 + 0.65 * 0.25);
      };
      const pay = ctx.cfg.tierPayout;
      if (P.tier === 'ev') return [1, 2, 3].sort((a, b) => (ep(b) * pay[b] - (1 - ep(b))) - (ep(a) * pay[a] - (1 - ep(a))))[0];
      if (P.tier === 'safe') return ep(2) >= 0.6 ? 2 : 1;
      if (ctx.finale && style === 'cautious') return 2;
      return P.tier;
    },

    chooseHelp(ctx) {
      const { felt: p, mult, options, me } = ctx;
      if (p >= 0.9) return null;
      const jar = me.marbles;
      const cur = claimValue(p, mult, jar);
      let best = null, bestGain = -Infinity;
      for (const o of options) {
        let p2 = p;
        const n = ctx.cands.length;
        if (o.kind === 'hint' || o.kind === 'torch') p2 = ctx.q.hintsOpen === ctx.players.length - 1 ? Math.max(p, 0.5) : p + 0.25 * (0.95 - p);
        else if (o.kind === 'notebook') p2 = n > 1 ? 1 / (n - 1) : p;
        else if (o.kind === 'slingshot') { if (p >= o.fresh) continue; p2 = o.fresh; }
        const v = claimValue(p2, o.nextMult, jar - o.cost) - o.cost;
        const gain = v - cur + P.helpBias * 10;
        if (gain > bestGain) { bestGain = gain; best = o; }
      }
      return bestGain > 2 ? best : null;
    },

    claim(ctx) {
      const { felt: p, mult, me, safetyOffer } = ctx;
      const cap = (x) => Math.min(x, ctx.maxBet || Infinity);
      let bluffing = false;
      // Safety net: refunds the bet if wrong, so the claim's worth is p * payout * stake - cost.
      if (safetyOffer && P.safety > 0) {
        const stake = cap(stakeFor(Math.max(p, 0.5), me.marbles - safetyOffer.cost, P.bluffBig));
        const withNet = stake * p * safetyOffer.mult - safetyOffer.cost;
        const without = wantsClaim(p, mult) ? cap(stakeFor(p, me.marbles, false)) * (p * mult - (1 - p)) : 0;
        if (withNet - without > 3 - P.safety * 4 && withNet > 0) return { act: 'claim', stake, safety: true };
      }
      if (!wantsClaim(p, mult)) {
        if (P.bluff && p < 0.5 && mult >= 2 && rand() < P.bluff) bluffing = true;
        else return { act: 'fold' };
      }
      return { act: 'claim', stake: stakeFor(p, me.marbles, bluffing), safety: false };
    },

    backDoubt(ctx) {
      const q = estimate(ctx);
      const m = ctx.mult;
      const evBack = q * m * (ctx.backWin || 1) - (1 - q);
      const evDoubt = (1 - q) - q * m + P.doubtBias;
      const jar = ctx.me.marbles;
      if (jar < 1) return { move: 'pass' };
      const pickAmt = (cap, agg) => snap(Math.max(1, cap * agg), cap);
      if (evBack > 0.05 && evBack >= evDoubt) {
        const cap = Math.min(ctx.stake, jar);
        return { move: 'back', amount: pickAmt(cap, P.backAgg * Math.min(1, evBack)) };
      }
      if (evDoubt > 0.05) {
        const cap = Math.min(ctx.stake, Math.floor(jar / Math.max(1, m)));
        if (cap < 1) return { move: 'pass' };
        return { move: 'doubt', amount: pickAmt(cap, 0.5 * Math.min(1, evDoubt + 0.3)) };
      }
      return { move: 'pass' };
    },

    press(ctx) {
      if (ctx.felt >= P.pressMin) return true;
      return !!(ctx.bluff && P.pressBluff && rand() < P.pressBluff);
    },

    steal(ctx) {
      const expectWinners = 1 + 0.3 * (ctx.players.length - 2);
      return ctx.p * (ctx.pot / expectWinners) * P.stealAgg > 5;
    },

    campBid(ctx) {
      const p = Math.min(0.95, ctx.felt);
      const raw = (p * ctx.share) / (1 - p) * P.campAgg;
      return Math.min(raw, ctx.me.marbles * (style === 'bold' ? 0.7 : 0.4));
    },

    campTorch(ctx) { return style === 'helper' || (ctx.felt < 0.5 && ctx.share > 30); },

    upgrade(ctx) { return ctx.me.marbles - ctx.cost >= P.upgradeAt; },
  };
}

module.exports = { make, STYLES: Object.keys(STYLES) };
