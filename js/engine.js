/*
 * Lock-In game engine: pure rules, no DOM.
 *
 * The whole game is one plain JSON object (`state`). `reduce(state, action)`
 * returns a new state and never mutates its input, so undo is just "keep the
 * old states". Randomness comes from a seeded generator stored in the state,
 * so a game replays the same way from the same seed.
 *
 * Works in the browser (window.LockIn) and in Node (module.exports) for tests.
 */
(function (root) {
  'use strict';

  var CONFIG = {
    startChips: 30,
    maxStake: 10,
    minStake: [2, 4],          // per board act; act 2 doubles it
    lapsPerAct: 2,
    boardCategories: 5,
    loan: 5,
    tiers: ['easy', 'medium', 'hard'],
    odds: { easy: 1, medium: 2, hard: 3 },
    maxPlayers: 4,
    minPlayers: 2
  };

  var SEATS = [
    { key: 'sun', label: 'Sun', shape: 'circle', color: '#FFD23F' },
    { key: 'sky', label: 'Sky', shape: 'triangle', color: '#5AB8FF' },
    { key: 'rose', label: 'Rose', shape: 'square', color: '#FF6B9A' },
    { key: 'mint', label: 'Mint', shape: 'diamond', color: '#3FE0A5' }
  ];

  // ---------- helpers ----------

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // mulberry32: small seeded PRNG. Returns [value in 0..1, next seed].
  function rand(state) {
    var t = (state.seed = (state.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function shuffle(state, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand(state) * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function player(state, id) { return state.players[id]; }

  // Move up to `amount` chips from one party to another. 'bank' and 'pot' are
  // special parties. Players can't go below zero: they pay what they have.
  // Returns what was actually moved.
  function transfer(state, from, to, amount) {
    if (amount <= 0) return 0;
    var paid = amount;
    if (from === 'pot') { paid = Math.min(amount, state.turn.pot); state.turn.pot -= paid; }
    else if (from !== 'bank') {
      var p = player(state, from);
      paid = Math.min(amount, p.chips);
      p.chips -= paid;
      addDelta(state, from, -paid);
    }
    if (to === 'pot') state.turn.pot += paid;
    else if (to === 'jackpot') state.jackpot += paid;
    else if (to !== 'bank') {
      player(state, to).chips += paid;
      addDelta(state, to, paid);
    }
    return paid;
  }

  function addDelta(state, id, n) {
    if (!state.turn) return;
    state.turn.deltas[id] = (state.turn.deltas[id] || 0) + n;
  }

  function log(state, text) {
    if (state.turn) state.turn.log.push(text);
  }

  function minStake(state) { return CONFIG.minStake[state.act] || CONFIG.minStake[0]; }

  function n(state) { return state.players.length; }

  // ---------- questions ----------

  function categoriesOf(bank) {
    var seen = {};
    var out = [];
    bank.board.forEach(function (q) {
      if (!seen[q.category]) { seen[q.category] = true; out.push(q.category); }
    });
    return out;
  }

  function freshQuestion(state, bank, category, tier) {
    var pool = bank.board.filter(function (q) {
      return q.category === category && q.difficulty === tier && state.usedQ.indexOf(q.id) === -1;
    });
    if (!pool.length) {
      // Every question used: allow repeats rather than break the board.
      pool = bank.board.filter(function (q) { return q.category === category && q.difficulty === tier; });
    }
    return pool[Math.floor(rand(state) * pool.length)];
  }

  function findQuestion(bank, id) {
    var lists = [bank.board, bank.final_wager, bank.closest_guess];
    for (var i = 0; i < lists.length; i++) {
      for (var j = 0; j < lists[i].length; j++) if (lists[i][j].id === id) return lists[i][j];
    }
    return null;
  }

  // A new board prefers categories not seen yet this game.
  function makeBoard(state, bank) {
    var all = categoriesOf(bank);
    var unseen = shuffle(state, all.filter(function (c) { return state.usedCats.indexOf(c) === -1; }));
    var seen = shuffle(state, all.filter(function (c) { return state.usedCats.indexOf(c) !== -1; }));
    var cats = unseen.concat(seen).slice(0, CONFIG.boardCategories);
    cats.forEach(function (c) { if (state.usedCats.indexOf(c) === -1) state.usedCats.push(c); });
    var tiles = {};
    cats.forEach(function (c) { tiles[c] = { easy: false, medium: false, hard: false }; });
    return { categories: cats, used: tiles };
  }

  function hardLeft(state) {
    return state.board.categories.some(function (c) { return !state.board.used[c].hard; });
  }

  // ---------- turn order ----------

  // Act 2 reverses the turn order, so seat 1 doesn't get first pick twice.
  function actOrder(state) {
    return state.act === 1 ? state.order.slice().reverse() : state.order.slice();
  }

  function currentAnswerer(state) {
    var order = actOrder(state);
    return order[state.turnInAct % order.length];
  }

  // Others bet in turn order, starting with the player after the Answerer.
  // Because the Answerer changes every turn, the first bettor rotates too.
  function othersAfter(state, id) {
    var order = actOrder(state);
    var i = order.indexOf(id);
    var out = [];
    for (var k = 1; k < order.length; k++) out.push(order[(i + k) % order.length]);
    return out;
  }

  // A player owes a Hard tile on their last turn of the act if they haven't
  // taken one yet and one is still on the board.
  function mustTakeHard(state, id) {
    var p = player(state, id);
    if (p.hardTaken[state.act]) return false;
    var turnsLeftForPlayer = 0;
    var order = actOrder(state);
    for (var t = state.turnInAct; t < state.turnsPerAct; t++) {
      if (order[t % order.length] === id) turnsLeftForPlayer++;
    }
    return turnsLeftForPlayer <= 1 && hardLeft(state);
  }

  // ---------- limits shown by the UI ----------

  function stakeRange(state) {
    var p = player(state, state.turn.answerer);
    var lo = minStake(state);
    var hi = Math.min(CONFIG.maxStake, p.chips);
    return { min: Math.min(lo, hi), max: hi, canClaim: p.chips >= 1 };
  }

  // Back: up to the Answerer's stake and your chips.
  // Doubt: up to the Answerer's stake, and small enough that you can pay the
  // tier odds if the Answerer is right (so nobody bets chips they don't have).
  function betLimits(state, id) {
    var p = player(state, id);
    var t = state.turn;
    var odds = CONFIG.odds[t.tier];
    return {
      back: Math.min(t.stake, p.chips),
      doubt: Math.min(t.stake, Math.floor(p.chips / odds))
    };
  }

  function doubtTotal(state) {
    var t = state.turn, sum = 0;
    Object.keys(t.bets).forEach(function (id) { if (t.bets[id].move === 'doubt') sum += t.bets[id].amount; });
    return sum;
  }

  // Press doubles the stake and every Doubt. Only allowed when the Answerer
  // could cover the doubled loss.
  function canPress(state) {
    var t = state.turn;
    var p = player(state, t.answerer);
    return p.chips >= 2 * t.stake + 2 * doubtTotal(state);
  }

  // What each choice is worth right now, so the UI never asks anyone to do maths.
  function preview(state) {
    var t = state.turn;
    if (!t || !t.tier) return null;
    var odds = CONFIG.odds[t.tier];
    var m = t.pressed ? 2 : 1;
    return {
      odds: odds,
      answererWin: odds * t.stake * m + odds * doubtTotal(state) * m,
      answererLose: t.stake * m + doubtTotal(state) * m
    };
  }

  function stealEligible(state) {
    var t = state.turn;
    var s = t.steal;
    return state.order.filter(function (id) {
      if (s.stolen.indexOf(id) !== -1) return false;
      if (id === t.answerer) return s.round === 2 && t.folded;
      return true;
    });
  }

  function stealOpener(state) {
    var el = stealEligible(state);
    if (!el.length) return null;
    return el.slice().sort(function (a, b) { return player(state, a).chips - player(state, b).chips; })[0];
  }

  function remainingOptions(state) {
    var t = state.turn;
    return [0, 1, 2, 3].filter(function (i) { return t.removed.indexOf(i) === -1; });
  }

  function standings(state) {
    return state.players.map(function (p) { return p.id; }).sort(function (a, b) {
      return score(state, b) - score(state, a);
    });
  }

  function score(state, id) {
    var p = player(state, id);
    return p.chips - p.loans;
  }

  // ---------- game setup ----------

  function newGame(names, seed) {
    var clean = names.map(function (s) { return String(s || '').trim(); }).filter(Boolean).slice(0, CONFIG.maxPlayers);
    var state = {
      v: 1,
      seed: (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) | 0,
      phase: 'order',
      players: clean.map(function (name, i) {
        return {
          id: i, name: name, seat: i, chips: CONFIG.startChips, loans: 0,
          hardTaken: [false, false], streak: 0, bestTurn: 0, rights: 0, stealsWon: 0, doubtWins: 0
        };
      }),
      order: [],
      act: 0,
      turnInAct: 0,
      turnsPerAct: CONFIG.lapsPerAct * clean.length,
      turnNumber: 0,
      board: null,
      usedQ: [],
      usedCats: [],
      jackpot: 0,
      turn: null,
      guess: null,
      final: null,
      lastTurn: null
    };
    return state;
  }

  function startOrderPhase(state, bank) {
    var pool = bank.closest_guess.filter(function (q) { return state.usedQ.indexOf(q.id) === -1; });
    if (!pool.length) pool = bank.closest_guess;
    var q = pool[Math.floor(rand(state) * pool.length)];
    state.usedQ.push(q.id);
    state.guess = { qid: q.id, values: {}, ranked: null, rolled: false };
    state.phase = 'order';
  }

  function startAct(state, bank) {
    state.board = makeBoard(state, bank);
    state.turnInAct = 0;
    state.phase = 'act';
  }

  function startTurn(state) {
    var id = currentAnswerer(state);
    state.turn = {
      answerer: id,
      category: null, tier: null, qid: null,
      stake: 0, folded: false, pressed: false,
      bets: {}, bettors: [], betIdx: 0,
      locked: null, removed: [], correct: null,
      pot: 0, steal: null,
      deltas: {}, log: [], result: null
    };
    state.phase = 'board';
  }

  function endTurn(state, bank) {
    var t = state.turn;
    // Track a few stats for the results screen.
    Object.keys(t.deltas).forEach(function (id) {
      var p = player(state, Number(id));
      if (t.deltas[id] > p.bestTurn) p.bestTurn = t.deltas[id];
    });
    // Loans for anyone who hit zero.
    state.players.forEach(function (p) {
      if (p.chips <= 0) {
        p.chips += CONFIG.loan;
        p.loans += CONFIG.loan;
        t.log.push(p.name + ' is out of chips and takes a ' + CONFIG.loan + '-chip loan.');
      }
    });
    state.lastTurn = { deltas: t.deltas, log: t.log };
    state.turn = null;
    state.turnNumber++;
    state.turnInAct++;
    if (state.turnInAct >= state.turnsPerAct) {
      if (state.act === 0) {
        state.act = 1;
        startAct(state, bank);
      } else {
        startFinal(state, bank);
      }
    } else {
      startTurn(state);
    }
  }

  // ---------- payouts ----------

  function resolveAnswer(state, bank) {
    var t = state.turn;
    var q = findQuestion(bank, t.qid);
    var right = t.locked === q.answer;
    var odds = CONFIG.odds[t.tier];
    var m = t.pressed ? 2 : 1;
    var a = t.answerer;
    var aName = player(state, a).name;

    if (right) {
      transfer(state, 'bank', a, odds * t.stake * m);
      Object.keys(t.bets).forEach(function (k) {
        var id = Number(k), b = t.bets[k];
        if (b.move === 'back') transfer(state, 'bank', id, odds * b.amount);
        if (b.move === 'doubt') transfer(state, id, a, odds * b.amount * m);
      });
      var ap = player(state, a);
      ap.rights++; ap.streak++;
      if (t.tier === 'hard' && state.jackpot > 0) {
        log(state, aName + ' wins the jackpot of ' + state.jackpot + '!');
        player(state, a).chips += state.jackpot;
        addDelta(state, a, state.jackpot);
        state.jackpot = 0;
      }
      t.result = 'right';
      t.correct = q.answer;
      log(state, aName + (t.pressed ? ' Pressed and it paid.' : ' got it right.'));
    } else {
      transfer(state, a, 'pot', t.stake * m);
      Object.keys(t.bets).forEach(function (k) {
        var id = Number(k), b = t.bets[k];
        if (b.move === 'doubt') { transfer(state, a, id, b.amount * m); player(state, id).doubtWins++; }
        if (b.move === 'back') transfer(state, id, 'bank', b.amount);
      });
      player(state, a).streak = 0;
      t.removed.push(t.locked);
      t.result = 'wrong';
      log(state, aName + (t.pressed ? ' Pressed and missed.' : ' got it wrong.') + ' Steal is open.');
    }
    state.phase = 'reveal';
  }

  function openSteal(state, round) {
    var t = state.turn;
    if (!t.steal) t.steal = { round: round, stolen: [], top: null, bids: [], winner: null, pick: null, result: null };
    t.steal.round = round;
    t.steal.top = null;
    t.steal.bids = [];
    t.steal.winner = null;
    t.steal.pick = null;
    t.steal.result = null;
    if (!stealEligible(state).length || remainingOptions(state).length < 2) {
      settleUnclaimed(state);
      return;
    }
    state.phase = 'steal';
  }

  // Nobody got it: the answer is shown and the pot carries over as a jackpot.
  function settleUnclaimed(state) {
    var t = state.turn;
    if (t.pot > 0) {
      log(state, 'Nobody got it. ' + t.pot + ' chips go to the jackpot.');
      transfer(state, 'pot', 'jackpot', t.pot);
    } else {
      log(state, 'Nobody got it.');
    }
    t.result = t.result === 'right' ? 'right' : 'unclaimed';
    state.phase = 'settle';
  }

  // ---------- final wager ----------

  function startFinal(state, bank) {
    var pool = bank.final_wager.filter(function (q) { return state.usedQ.indexOf(q.id) === -1; });
    if (!pool.length) pool = bank.final_wager;
    var q = pool[Math.floor(rand(state) * pool.length)];
    state.usedQ.push(q.id);
    // Last place announces first, so the leader decides knowing everything.
    var order = standings(state).slice().reverse();
    state.final = { qid: q.id, order: order, idx: 0, wagers: {}, answers: {}, deltas: {} };
    state.board = null;
    state.phase = 'finalIntro';
  }

  function resolveFinal(state, bank) {
    var f = state.final;
    var q = findQuestion(bank, f.qid);
    f.order.forEach(function (id) {
      var p = player(state, id);
      var w = f.wagers[id] || 0;
      var d = f.answers[id] === q.answer ? w : -Math.min(w, p.chips);
      p.chips += d;
      f.deltas[id] = d;
    });
    state.phase = 'finalReveal';
  }

  // ---------- the reducer ----------

  function fail(msg) { var e = new Error(msg); e.rule = true; throw e; }

  function makeEngine(bank) {
    function reduce(prev, action) {
      var state = clone(prev);
      var t = state.turn;
      switch (action.type) {

        case 'beginOrder':
          startOrderPhase(state, bank);
          return state;

        case 'submitGuesses': {
          if (state.phase !== 'order') fail('Not choosing turn order.');
          var q = findQuestion(bank, state.guess.qid);
          var vals = action.values;
          var ids = state.players.map(function (p) { return p.id; });
          ids.forEach(function (id) {
            if (typeof vals[id] !== 'number' || isNaN(vals[id])) fail('Every player needs a guess.');
          });
          // Ties broken at random.
          var tiebreak = {};
          ids.forEach(function (id) { tiebreak[id] = rand(state); });
          state.guess.values = vals;
          state.guess.ranked = ids.slice().sort(function (a, b) {
            var d = Math.abs(vals[a] - q.answer) - Math.abs(vals[b] - q.answer);
            return d !== 0 ? d : tiebreak[a] - tiebreak[b];
          });
          state.order = state.guess.ranked.slice();
          state.phase = 'orderReveal';
          return state;
        }

        case 'rollOrder': {
          if (state.phase !== 'order') fail('Not choosing turn order.');
          state.guess.rolled = true;
          state.guess.rolls = {};
          state.players.forEach(function (p) { state.guess.rolls[p.id] = 1 + Math.floor(rand(state) * 6) + rand(state); });
          state.order = state.players.map(function (p) { return p.id; }).sort(function (a, b) {
            return state.guess.rolls[b] - state.guess.rolls[a];
          });
          state.players.forEach(function (p) { state.guess.rolls[p.id] = Math.floor(state.guess.rolls[p.id]); });
          state.guess.ranked = state.order.slice();
          state.phase = 'orderReveal';
          return state;
        }

        case 'continue':
          switch (state.phase) {
            case 'orderReveal': startAct(state, bank); return state;
            case 'act': startTurn(state); return state;
            case 'reveal':
              if (t.result === 'right') endTurn(state, bank);
              else openSteal(state, 1);
              return state;
            case 'stealReveal':
              if (t.steal.result === 'right') { endTurn(state, bank); return state; }
              if (t.steal.round === 1) openSteal(state, 2);
              else settleUnclaimed(state);
              return state;
            case 'settle': endTurn(state, bank); return state;
            case 'finalIntro': state.phase = 'finalWager'; return state;
            case 'finalReveal': state.phase = 'results'; return state;
            default: fail('Nothing to continue.');
          }
          return state;

        case 'pickTile': {
          if (state.phase !== 'board') fail('Not picking a tile.');
          var used = state.board.used[action.category];
          if (!used) fail('No such category.');
          if (used[action.tier] !== false) fail('That tile is gone.');
          if (action.tier !== 'hard' && mustTakeHard(state, t.answerer)) fail('You still owe a Hard tile this act.');
          used[action.tier] = true;
          var question = freshQuestion(state, bank, action.category, action.tier);
          state.usedQ.push(question.id);
          t.category = action.category;
          t.tier = action.tier;
          t.qid = question.id;
          if (action.tier === 'hard') player(state, t.answerer).hardTaken[state.act] = true;
          state.phase = 'claim';
          return state;
        }

        case 'claim': {
          if (state.phase !== 'claim') fail('Not claiming.');
          var r = stakeRange(state);
          var s = Math.round(action.stake);
          if (s < r.min || s > r.max) fail('Stake must be ' + r.min + ' to ' + r.max + '.');
          t.stake = s;
          t.bettors = othersAfter(state, t.answerer);
          t.betIdx = 0;
          state.phase = 'bet';
          return state;
        }

        case 'fold': {
          if (state.phase !== 'claim') fail('Not claiming.');
          var fee = minStake(state);
          t.folded = true;
          transfer(state, t.answerer, 'pot', fee);
          log(state, player(state, t.answerer).name + ' folds. ' + fee + ' chips into the pot.');
          t.result = 'folded';
          openSteal(state, 1);
          return state;
        }

        case 'bet': {
          if (state.phase !== 'bet') fail('Not betting.');
          var id = t.bettors[t.betIdx];
          var lim = betLimits(state, id);
          var move = action.move;
          var amt = move === 'pass' ? 0 : Math.round(action.amount);
          if (move === 'back' && (amt < 1 || amt > lim.back)) fail('Back must be 1 to ' + lim.back + '.');
          if (move === 'doubt' && (amt < 1 || amt > lim.doubt)) fail('Doubt must be 1 to ' + lim.doubt + '.');
          if (['back', 'doubt', 'pass'].indexOf(move) === -1) fail('Unknown move.');
          t.bets[id] = { move: move, amount: amt };
          t.betIdx++;
          if (t.betIdx >= t.bettors.length) state.phase = 'answer';
          return state;
        }

        case 'lockAnswer': {
          if (state.phase !== 'answer') fail('Not answering.');
          if (action.option < 0 || action.option > 3) fail('Pick A to D.');
          t.locked = action.option;
          state.phase = 'press';
          return state;
        }

        case 'press': {
          if (state.phase !== 'press') fail('Not pressing.');
          if (action.press) {
            if (!canPress(state)) fail('Not enough chips to cover a Press.');
            t.pressed = true;
          }
          resolveAnswer(state, bank);
          return state;
        }

        case 'bid': {
          if (state.phase !== 'steal') fail('No auction open.');
          var el = stealEligible(state);
          if (el.indexOf(action.player) === -1) fail('That player can\'t bid in this steal.');
          var amount = Math.round(action.amount);
          var floor = t.steal.top ? t.steal.top.amount + 1 : 1;
          if (amount < floor) fail('Bid at least ' + floor + '.');
          if (amount > player(state, action.player).chips) fail('Not enough chips.');
          t.steal.top = { player: action.player, amount: amount };
          t.steal.bids.push(t.steal.top);
          return state;
        }

        case 'sold': {
          if (state.phase !== 'steal') fail('No auction open.');
          if (!t.steal.top) fail('No bids yet.');
          var w = t.steal.top;
          transfer(state, w.player, 'bank', w.amount);
          t.steal.winner = w.player;
          t.steal.stolen.push(w.player);
          state.phase = 'stealAnswer';
          return state;
        }

        case 'noBids': {
          if (state.phase !== 'steal') fail('No auction open.');
          if (t.steal.top) fail('There is a bid up. Sell it.');
          settleUnclaimed(state);
          return state;
        }

        case 'stealAnswer': {
          if (state.phase !== 'stealAnswer') fail('Not stealing.');
          if (remainingOptions(state).indexOf(action.option) === -1) fail('That option is out.');
          var qq = findQuestion(bank, t.qid);
          var win = t.steal.winner;
          var wp = player(state, win);
          t.steal.pick = action.option;
          if (action.option === qq.answer) {
            var pot = t.pot;
            transfer(state, 'pot', win, pot);
            wp.stealsWon++; wp.rights++;
            t.steal.result = 'right';
            t.correct = qq.answer;
            var paid = t.steal.top ? t.steal.top.amount : 0;
            var net = pot - paid;
            log(state, wp.name + ' paid ' + paid + ' to steal and wins the pot of ' + pot + ': ' + (net >= 0 ? 'up ' + net : 'down ' + -net) + ' overall.');
            if (t.tier === 'hard' && state.jackpot > 0) {
              log(state, wp.name + ' wins the jackpot of ' + state.jackpot + '!');
              wp.chips += state.jackpot;
              addDelta(state, win, state.jackpot);
              state.jackpot = 0;
            }
          } else {
            t.removed.push(action.option);
            t.steal.result = 'wrong';
            log(state, wp.name + ' misses the steal.');
          }
          state.phase = 'stealReveal';
          return state;
        }

        case 'wager': {
          if (state.phase !== 'finalWager') fail('Not wagering.');
          var f = state.final;
          var who = f.order[f.idx];
          var wv = Math.round(action.amount);
          if (wv < 0 || wv > player(state, who).chips) fail('Wager 0 to ' + player(state, who).chips + '.');
          f.wagers[who] = wv;
          f.idx++;
          if (f.idx >= f.order.length) { f.idx = 0; state.phase = 'finalAnswer'; }
          return state;
        }

        case 'finalAnswer': {
          if (state.phase !== 'finalAnswer') fail('Not answering.');
          var fa = state.final;
          fa.answers[fa.order[fa.idx]] = action.option;
          fa.idx++;
          if (fa.idx >= fa.order.length) resolveFinal(state, bank);
          return state;
        }

        case 'playAgain': {
          var names = state.players.map(function (p) { return p.name; });
          var fresh = newGame(names, state.seed);
          fresh.usedQ = state.usedQ.slice();
          // Keep question history so a rematch doesn't repeat questions until the bank runs out.
          startOrderPhase(fresh, bank);
          return fresh;
        }

        default:
          fail('Unknown action ' + action.type);
      }
      return state;
    }

    function start(names, seed) {
      var s = newGame(names, seed);
      if (s.players.length < CONFIG.minPlayers) fail('Need at least ' + CONFIG.minPlayers + ' players.');
      startOrderPhase(s, bank);
      return s;
    }

    return {
      start: start,
      reduce: reduce,
      question: function (id) { return findQuestion(bank, id); },
      stakeRange: stakeRange,
      betLimits: betLimits,
      canPress: canPress,
      doubtTotal: doubtTotal,
      preview: preview,
      stealEligible: stealEligible,
      stealOpener: stealOpener,
      remainingOptions: remainingOptions,
      mustTakeHard: mustTakeHard,
      standings: standings,
      score: score,
      minStake: minStake,
      actOrder: actOrder
    };
  }

  var LockIn = { CONFIG: CONFIG, SEATS: SEATS, makeEngine: makeEngine };
  if (typeof module !== 'undefined' && module.exports) module.exports = LockIn;
  else root.LockIn = LockIn;
})(this);
