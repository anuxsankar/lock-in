/*
 * Lock-In v1 rules engine: "Are We Home Yet?", one episode.
 *
 * Pure rules, no DOM. The whole game is one plain JSON object (`state`).
 * `reduce(state, action)` returns a new state and never mutates its input,
 * so undo is "keep the old states". Randomness comes from a seeded generator
 * kept in the state, so a game replays the same way from the same seed.
 *
 * Works in the browser (window.LockIn) and in Node (module.exports) for tests.
 *
 * Episode shape:
 *   title -> host -> map -> place(0) -> [board -> claim -> bets -> answer
 *   -> press -> reveal] x turnsPerSet, with one show round mid-set
 *   -> checkpoint -> revive* -> place(1) ... -> place(2) ... -> finale -> results
 */
(function (root) {
  'use strict';

  var CONFIG = {
    startMarbles: 100,
    minPlayers: 2,
    maxPlayers: 4,
    sets: 3,
    turnsPerSet: 4,          // claim turns per place, shared by the living players
    showRoundAfter: 2,       // the show round comes after this many claim turns in a set
    boardSize: 4,            // categories on the board at once
    tiers: ['single', 'double', 'triple'],
    payout: { single: 1, double: 2, triple: 3 },
    presets: [5, 10],        // plus Half and All in (claim) or Half and Max (Back/Doubt)
    foldCost: 5,
    reviveCost: 40,
    ghostCallCredit: 10,     // each right ghost call takes this off the revive cost
    reviveFloor: 20,         // a revived player comes back with at least this many
    showPrize: 10,           // each living player wins this when a show round is solved
    stealJoin: 5,            // living players pay this to join a steal; ghosts join free
    starsTarget: 30,         // Gold Stars needed for the finale to air
    stars: {
      claim: 1, bigClaim: 1, allIn: 2, triple: 1, doubt: 1, press: 2,
      caughtBluff: 2, provedRight: 1, fold: -1, haunt: 1, showSolved: 3, steal: 2
    }
  };

  // Players are told apart by colour AND shape, never colour alone.
  var SEATS = [
    { key: 'tomato', label: 'Tomato', shape: 'circle', color: '#F0533F' },
    { key: 'blueberry', label: 'Blueberry', shape: 'triangle', color: '#3E63DD' },
    { key: 'pickle', label: 'Pickle', shape: 'square', color: '#2FA35B' },
    { key: 'grape', label: 'Grape', shape: 'diamond', color: '#9A55D6' }
  ];

  var PLACES = ['Wobbly Woods', 'Puddlejump Pier', 'Grumble Bridge'];
  var HOME = 'Sunnyside Hollow';

  // ---------- helpers ----------

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function fail(msg) { var e = new Error(msg); e.rule = true; throw e; }

  // mulberry32: small seeded PRNG kept in state.seed.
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

  function P(state, id) { return state.players[id]; }
  function living(state) { return state.order.filter(function (id) { return !P(state, id).ghost; }); }
  function ghosts(state) { return state.order.filter(function (id) { return P(state, id).ghost; }); }

  // Move up to `amount` marbles. 'bank' is the host's bottomless purse.
  // Players never go below 0: they pay what they have. Returns what moved.
  function transfer(state, from, to, amount) {
    if (amount <= 0) return 0;
    var paid = amount;
    if (from !== 'bank') {
      paid = Math.min(amount, P(state, from).marbles);
      P(state, from).marbles -= paid;
      delta(state, from, -paid);
    }
    if (to !== 'bank') {
      P(state, to).marbles += paid;
      delta(state, to, paid);
    }
    return paid;
  }

  function delta(state, id, n) {
    if (!state.turn) return;
    state.turn.deltas[id] = (state.turn.deltas[id] || 0) + n;
  }

  // Gold Stars: the shared ratings meter. Every change carries a reason the UI shows.
  function star(state, n, why) {
    if (!n) return;
    state.stars = Math.max(0, state.stars + n);
    state.starLog.push({ n: n, why: why });
  }

  // ---------- questions and board ----------

  function categoriesOf(bank) {
    var seen = {}, out = [];
    bank.board.forEach(function (q) { if (!seen[q.category]) { seen[q.category] = true; out.push(q.category); } });
    return out;
  }

  function findQuestion(bank, id) {
    var lists = [bank.board, bank.rebus];
    for (var i = 0; i < lists.length; i++) {
      for (var j = 0; j < lists[i].length; j++) if (lists[i][j].id === id) return lists[i][j];
    }
    return null;
  }

  // Options are shown in a fresh random order every time a question comes up,
  // so the authored position of the right answer can't be learned or guessed.
  // turn.order[i] is the authored index of the option shown in slot i.
  function dealOrder(state) {
    return shuffle(state, [0, 1, 2, 3]);
  }

  // The turn's question as the table sees it: options in dealt order, answer remapped.
  // Saves from before the shuffle have no order and show the authored order.
  function shownQuestion(bank, t) {
    var q = findQuestion(bank, t.qid);
    if (!q || !q.options) return q;
    var order = t.order || [0, 1, 2, 3];
    var shown = {}, k;
    for (k in q) shown[k] = q[k];
    shown.options = order.map(function (i) { return q.options[i]; });
    shown.answer = order.indexOf(q.answer);
    return shown;
  }

  function freshQuestion(state, bank, category, tier) {
    var all = bank.board.filter(function (q) { return q.category === category && q.tier === tier; });
    return pickFresh(state, all);
  }

  // Prefer questions never seen on this device, then ones not used this game, then anything.
  function pickFresh(state, all, skip) {
    var hist = state.history || [];
    var notNow = all.filter(function (q) { return state.usedQ.indexOf(q.id) === -1 && q.id !== skip; });
    var pool = notNow.filter(function (q) { return hist.indexOf(q.id) === -1; });
    if (!pool.length) pool = notNow;
    if (!pool.length) return null;
    return pool[Math.floor(rand(state) * pool.length)];
  }

  function freshRebus(state, bank) {
    var q = pickFresh(state, bank.rebus);
    if (!q) { state.usedQ = state.usedQ.filter(function (id) { return !bank.rebus.some(function (r) { return r.id === id; }); }); q = pickFresh(state, bank.rebus); }
    state.usedQ.push(q.id);
    return q.id;
  }

  // Unseen categories first, so a cleared category unlocks a new one.
  function nextCategory(state) {
    var c = state.board.queue.shift();
    if (c === undefined) return null;
    state.board.tiles[c] = { single: false, double: false, triple: false };
    return c;
  }

  function makeBoard(state, bank) {
    state.board = { cats: [], tiles: {}, queue: shuffle(state, categoriesOf(bank)), unlocked: null };
    for (var i = 0; i < CONFIG.boardSize; i++) {
      var c = nextCategory(state);
      if (c !== null) state.board.cats.push(c);
    }
  }

  function tileOpen(state, cat, tier) {
    return state.board.cats.indexOf(cat) !== -1 && state.board.tiles[cat] && state.board.tiles[cat][tier] === false;
  }

  function openTiers(state, tier) {
    return state.board.cats.some(function (c) { return tileOpen(state, c, tier); });
  }

  // ---------- turn helpers ----------

  function nextAnswerer(state) {
    var n = state.order.length;
    for (var k = 0; k < n; k++) {
      var id = state.order[(state.ptr + k) % n];
      if (!P(state, id).ghost) { state.ptr = (state.ptr + k + 1) % n; return id; }
    }
    return null;
  }

  // Everyone else bets, in turn order after the Answerer. Ghosts call for free.
  function bettorsFor(state, answerer) {
    var n = state.order.length, start = state.order.indexOf(answerer), out = [];
    for (var k = 1; k < n; k++) out.push(state.order[(start + k) % n]);
    return out;
  }

  function claimOptions(state) {
    var m = P(state, state.turn.answerer).marbles;
    function c(v) { return Math.max(1, Math.min(m, v)); }
    return [
      { key: '5', label: '5', amount: c(5) },
      { key: '10', label: '10', amount: c(10) },
      { key: 'half', label: 'Half', amount: c(Math.floor(m / 2)) },
      { key: 'all', label: 'All in', amount: m }
    ];
  }

  // Back: up to the Answerer's bet and your marbles.
  // Doubt: up to the Answerer's bet, and no more than you could pay at the tile's multiplier.
  function betCap(state, id, move) {
    var t = state.turn, p = P(state, id);
    if (p.ghost) return 0;
    if (move === 'back') return Math.min(t.stake, p.marbles);
    return Math.min(t.stake, Math.floor(p.marbles / CONFIG.payout[t.tier]));
  }

  function betOptions(state, id, move) {
    var cap = betCap(state, id, move), m = P(state, id).marbles;
    if (cap < 1) return [];
    function c(v) { return Math.max(1, Math.min(cap, v)); }
    return [
      { key: '5', label: '5', amount: c(5) },
      { key: '10', label: '10', amount: c(10) },
      { key: 'half', label: 'Half', amount: c(Math.floor(m / 2)) },
      { key: 'max', label: 'Max', amount: cap }
    ];
  }

  function doubtTotal(state) {
    var t = state.turn, sum = 0;
    Object.keys(t.bets).forEach(function (id) {
      var b = t.bets[id];
      if (b.move === 'doubt' && !b.ghost) sum += b.amount;
    });
    return sum;
  }

  // Press doubles the Answerer's bet and every Doubt; only if they could cover the doubled loss.
  function canPress(state) {
    var t = state.turn;
    if (!t || t.folded) return false;
    return P(state, t.answerer).marbles >= 2 * t.stake + 2 * doubtTotal(state);
  }

  // What each choice wins or loses, so the UI can speak in outcomes.
  function outcome(state, move, amount, pressed) {
    var mult = CONFIG.payout[state.turn.tier], k = pressed ? 2 : 1;
    if (move === 'claim') return { win: amount * mult, lose: amount };
    if (move === 'back') return { win: amount * mult, lose: amount };
    if (move === 'doubt') return { win: amount * k, lose: amount * k * mult };
    return { win: 0, lose: 0 };
  }

  // Lowest marbles among the living; ties broken by a seeded coin flip.
  function lastPlace(state) {
    var alive = living(state);
    if (alive.length < 2) return null;
    var low = Math.min.apply(null, alive.map(function (id) { return P(state, id).marbles; }));
    var tied = alive.filter(function (id) { return P(state, id).marbles === low; });
    var pick = tied.length > 1 ? tied[Math.floor(rand(state) * tied.length)] : tied[0];
    return { id: pick, tied: tied.length > 1 ? tied : null };
  }

  function makeGhost(state, id, why) {
    var p = P(state, id);
    p.ghost = true;
    p.ghostAt = state.set;
    p.ghostWhy = why;
    p.reviveCost = CONFIG.reviveCost;
    p.calls = 0;
  }

  function revive(state, id) {
    var p = P(state, id);
    p.ghost = false;
    p.ghostWhy = null;
    if (p.marbles < CONFIG.reviveFloor) p.marbles = CONFIG.reviveFloor;
    p.revived = (p.revived || 0) + 1;
  }

  // Ranking: the living by marbles, then ghosts by marbles.
  function standings(state) {
    return state.order.slice().sort(function (a, b) {
      var pa = P(state, a), pb = P(state, b);
      if (pa.ghost !== pb.ghost) return pa.ghost ? 1 : -1;
      return pb.marbles - pa.marbles;
    });
  }

  // ---------- phase transitions ----------

  function newGame(names, seed) {
    var clean = names.map(function (s) { return String(s || '').trim().slice(0, 14); }).filter(Boolean);
    if (clean.length < CONFIG.minPlayers) fail('Add at least ' + CONFIG.minPlayers + ' players.');
    if (clean.length > CONFIG.maxPlayers) fail('Up to ' + CONFIG.maxPlayers + ' players.');
    var state = {
      v: 1,
      seed: (seed >>> 0) || 1,
      phase: 'title',
      players: clean.map(function (name, i) {
        return { id: i, name: name, seat: i, marbles: CONFIG.startMarbles, ghost: false, ghostAt: null,
                 ghostWhy: null, reviveCost: 0, calls: 0, hauntedSet: -1, revived: 0 };
      }),
      order: [],
      ptr: 0,
      set: 0,
      turnInSet: 0,
      showDone: false,
      places: PLACES.slice(),
      home: HOME,
      stars: 0,
      starsTarget: CONFIG.starsTarget,
      starLog: [],
      usedQ: [],
      board: null,
      turn: null,
      show: null,
      checkpoint: null,
      revive: null,
      lastTurn: null
    };
    state.order = shuffle(state, state.players.map(function (p) { return p.id; }));
    return state;
  }

  function startTurn(state) {
    var who = nextAnswerer(state);
    state.turn = {
      answerer: who, cat: null, tier: null, qid: null, order: null, stake: 0, folded: false,
      haunt: null, bets: {}, bettors: [], idx: 0, option: null, pressed: false,
      right: null, steal: null, deltas: {}, ghostCredits: {}, starsFrom: state.stars, logFrom: state.starLog.length, newGhosts: []
    };
    state.phase = 'board';
  }

  function startSet(state) {
    state.turnInSet = 0;
    state.showDone = false;
    state.phase = 'place';
  }

  // A category with all 3 tiles taken is swapped for a new one.
  function unlockCleared(state) {
    state.board.unlocked = null;
    state.board.cats = state.board.cats.map(function (c) {
      var tl = state.board.tiles[c];
      if (!(tl.single && tl.double && tl.triple)) return c;
      var fresh = nextCategory(state);
      if (fresh === null) return c;
      state.board.unlocked = { from: c, to: fresh };
      return fresh;
    });
  }

  function afterTurn(state, bank) {
    state.lastTurn = state.turn;
    unlockCleared(state);
    state.turnInSet++;
    if (!living(state).length) { state.phase = 'finale'; state.turn = null; return; }
    if (!state.showDone && state.turnInSet >= CONFIG.showRoundAfter) {
      state.showDone = true;
      state.turn = null;
      state.show = { qid: freshRebus(state, bank), revealed: false, solved: null };
      state.phase = 'show';
      return;
    }
    continueSet(state);
  }

  function continueSet(state) {
    if (state.turnInSet < CONFIG.turnsPerSet) { startTurn(state); return; }
    state.turn = null;
    if (state.set >= CONFIG.sets - 1) { state.phase = 'finale'; return; }
    openCheckpoint(state);
  }

  // Checkpoint: last place among the living becomes a ghost; then the group
  // decides on reviving ghosts who have already sat out (not the brand-new one).
  function openCheckpoint(state) {
    var waiting = ghosts(state);
    var last = lastPlace(state);
    state.checkpoint = { last: last ? last.id : null, tied: last ? last.tied : null, waiting: waiting };
    state.phase = 'checkpoint';
  }

  function reviveCostOf(state, id) { return Math.max(0, P(state, id).reviveCost); }

  // Even split among the living, rounded up so the host is always paid in full.
  function reviveShare(state, id) {
    var alive = living(state);
    if (!alive.length) return 0;
    return Math.ceil(reviveCostOf(state, id) / alive.length);
  }

  function canChipIn(state, id) {
    var alive = living(state);
    if (state.players.length === 2 || alive.length < 1) return false;
    var share = reviveShare(state, id);
    return alive.every(function (a) { return P(state, a).marbles > share; });
  }

  function nextRevive(state, bank) {
    var r = state.revive;
    if (r && r.idx < r.queue.length) {
      var id = r.queue[r.idx];
      // 2-player games: the ghost goes straight to the rebus.
      r.mode = state.players.length === 2 ? 'rebus' : 'offer';
      r.qid = r.mode === 'rebus' ? freshRebus(state, bank) : null;
      r.revealed = false;
      r.result = null;
      r.current = id;
      state.phase = 'revive';
      return;
    }
    state.revive = null;
    state.checkpoint = null;
    state.set++;
    startSet(state);
  }

  // ---------- reducer ----------

  function makeEngine(bank) {
    function reduce(prev, action) {
      var state = clone(prev);
      var t = state.turn;
      switch (action.type) {

        case 'continue': {
          switch (state.phase) {
            case 'title': state.phase = 'host'; return state;
            case 'host': state.phase = 'map'; return state;
            case 'map': startSet(state); return state;
            case 'place':
              if (!state.board) makeBoard(state, bank);
              startTurn(state);
              return state;
            case 'reveal': afterTurn(state, bank); return state;
            case 'checkpoint': {
              var cp = state.checkpoint;
              if (cp.last !== null) makeGhost(state, cp.last, 'last');
              state.revive = { queue: cp.waiting.slice(), idx: 0 };
              nextRevive(state, bank);
              return state;
            }
            case 'revive': {
              var rv = state.revive;
              if (rv.result === null) fail('Decide on ' + P(state, rv.current).name + ' first.');
              rv.idx++;
              nextRevive(state, bank);
              return state;
            }
            case 'show': {
              if (state.show.solved === null) fail('Mark the show round first.');
              state.show = null;
              continueSet(state);
              return state;
            }
            case 'finale': state.phase = 'results'; return state;
            default: fail('Nothing to continue.');
          }
          return state;
        }

        // Story beats are short and skippable: jump straight to the first board.
        case 'skipStory': {
          if (['title', 'host', 'map'].indexOf(state.phase) === -1) fail('No story to skip.');
          makeBoard(state, bank);
          state.turnInSet = 0;
          state.showDone = false;
          startTurn(state);
          return state;
        }

        case 'haunt': {
          if (state.phase !== 'board') fail('Haunt before the tile is picked.');
          var g = P(state, action.ghost);
          if (!g || !g.ghost) fail('Only a ghost can haunt.');
          if (g.hauntedSet === state.set) fail(g.name + ' already haunted at this place.');
          if (t.haunt !== null) fail('Already haunted this turn.');
          if (!openTiers(state, 'triple')) fail('No Triple tiles left to force.');
          g.hauntedSet = state.set;
          t.haunt = g.id;
          star(state, CONFIG.stars.haunt, 'haunt');
          return state;
        }

        case 'pickTile': {
          if (state.phase !== 'board') fail('Not picking a tile.');
          if (!tileOpen(state, action.category, action.tier)) fail('That tile is taken.');
          if (t.haunt !== null && action.tier !== 'triple') fail('Haunted: Triple tiles only.');
          var q = freshQuestion(state, bank, action.category, action.tier);
          if (!q) {
            // every question for this tile was used this game: allow repeats
            var ids = bank.board.filter(function (x) { return x.category === action.category && x.tier === action.tier; }).map(function (x) { return x.id; });
            state.usedQ = state.usedQ.filter(function (id) { return ids.indexOf(id) === -1; });
            q = freshQuestion(state, bank, action.category, action.tier);
          }
          state.usedQ.push(q.id);
          state.board.tiles[action.category][action.tier] = true;
          t.cat = action.category; t.tier = action.tier; t.qid = q.id; t.order = dealOrder(state);
          if (action.tier === 'triple') star(state, CONFIG.stars.triple, 'triple');
          state.phase = 'claim';
          return state;
        }

        // Seen this one before? Swap it for another from the same tile, before any bet.
        case 'swapQuestion': {
          if (state.phase !== 'claim') fail('Only before the claim.');
          var all = bank.board.filter(function (x) { return x.category === t.cat && x.tier === t.tier; });
          var nq = pickFresh(state, all, t.qid);
          if (!nq) fail('No other question left for this tile.');
          state.usedQ.push(nq.id);
          t.qid = nq.id;
          t.order = dealOrder(state);
          t.swaps = (t.swaps || 0) + 1;
          return state;
        }

        case 'claim': {
          if (state.phase !== 'claim') fail('Not claiming.');
          var mm = P(state, t.answerer).marbles;
          var stake = Math.round(action.amount);
          if (!(stake >= 1 && stake <= mm)) fail('Bet 1 to ' + mm + '.');
          t.stake = stake;
          star(state, CONFIG.stars.claim, 'claim');
          if (stake === mm) star(state, CONFIG.stars.allIn, 'all in');
          else if (stake >= Math.max(1, Math.floor(mm / 2))) star(state, CONFIG.stars.bigClaim, 'big claim');
          t.bettors = bettorsFor(state, t.answerer);
          t.idx = 0;
          state.phase = 'bets';
          return state;
        }

        case 'fold': {
          if (state.phase !== 'claim') fail('Not claiming.');
          t.folded = true;
          transfer(state, t.answerer, 'bank', CONFIG.foldCost);
          star(state, CONFIG.stars.fold, 'fold');
          state.phase = 'reveal';
          t.right = null;
          settleGhosts(state);
          return state;
        }

        case 'bet': {
          if (state.phase !== 'bets') fail('Not betting.');
          var who = t.bettors[t.idx];
          var p = P(state, who);
          var mv = action.move;
          if (['back', 'doubt', 'pass'].indexOf(mv) === -1) fail('Back, Doubt or Pass.');
          if (p.ghost) {
            t.bets[who] = { move: mv, amount: 0, ghost: true };
          } else if (mv === 'pass') {
            t.bets[who] = { move: 'pass', amount: 0, ghost: false };
          } else {
            var cap = betCap(state, who, mv);
            var amt = Math.round(action.amount);
            if (cap < 1) fail(p.name + " can't cover a " + (mv === 'back' ? 'Back' : 'Doubt') + '.');
            if (!(amt >= 1 && amt <= cap)) fail((mv === 'back' ? 'Back' : 'Doubt') + ' 1 to ' + cap + '.');
            t.bets[who] = { move: mv, amount: amt, ghost: false };
          }
          // Free ghost Doubts don't lift the ratings, or ghosts could farm Gold Stars.
          if (mv === 'doubt' && !p.ghost) star(state, CONFIG.stars.doubt, 'doubt');
          t.idx++;
          if (t.idx >= t.bettors.length) state.phase = 'answer';
          return state;
        }

        case 'lockAnswer': {
          if (state.phase !== 'answer') fail('Not answering.');
          if (!(action.option >= 0 && action.option <= 3)) fail('Pick A to D.');
          t.option = action.option;
          if (canPress(state)) state.phase = 'press';
          else resolve(state);
          return state;
        }

        case 'press': {
          if (state.phase !== 'press') fail('Not pressing.');
          if (action.press) {
            if (!canPress(state)) fail("Can't cover a Press.");
            t.pressed = true;
            star(state, CONFIG.stars.press, 'double down');
          }
          resolve(state);
          return state;
        }

        // Steal round: everyone but the claimer picks one of the other answers, or passes.
        case 'stealPick': {
          if (state.phase !== 'steal') fail('No steal round.');
          var who = action.player, opt = action.option;
          if (!(who in state.players) || who === t.answerer) fail('The claimer can’t steal.');
          if (opt === null || opt === undefined || t.steal.picks[who] === opt) { delete t.steal.picks[who]; return state; }
          if (!(opt >= 0 && opt <= 3) || opt === t.option) fail('Pick one of the other answers.');
          if (!P(state, who).ghost && P(state, who).marbles < CONFIG.stealJoin) fail('Joining costs ' + CONFIG.stealJoin + ' marbles.');
          t.steal.picks[who] = opt;
          return state;
        }

        case 'stealLock': {
          if (state.phase !== 'steal') fail('No steal round.');
          settleSteal(state);
          return state;
        }

        case 'showReveal': {
          if (state.phase === 'show') state.show.revealed = true;
          else if (state.phase === 'revive' && state.revive.mode === 'rebus') state.revive.revealed = true;
          else fail('No puzzle to reveal.');
          return state;
        }

        case 'showResult': {
          if (state.phase !== 'show') fail('No show round.');
          if (state.show.solved !== null) fail('Already marked.');
          state.show.revealed = true;
          state.show.solved = !!action.solved;
          if (action.solved) {
            star(state, CONFIG.stars.showSolved, 'show round');
            living(state).forEach(function (id) { P(state, id).marbles += CONFIG.showPrize; });
          }
          return state;
        }

        case 'reviveChipIn': {
          if (state.phase !== 'revive') fail('No revive.');
          var r = state.revive;
          if (r.result !== null) fail('Already decided.');
          var share = reviveShare(state, r.current);
          if (reviveCostOf(state, r.current) > 0 && !canChipIn(state, r.current)) fail('Not everyone can chip in ' + share + '.');
          living(state).forEach(function (id) { P(state, id).marbles -= share; });
          r.paid = share;
          r.result = 'paid';
          revive(state, r.current);
          return state;
        }

        case 'reviveRebus': {
          if (state.phase !== 'revive') fail('No revive.');
          if (state.revive.result !== null) fail('Already decided.');
          state.revive.mode = 'rebus';
          state.revive.qid = freshRebus(state, bank);
          state.revive.revealed = false;
          return state;
        }

        case 'reviveResult': {
          if (state.phase !== 'revive' || state.revive.mode !== 'rebus') fail('No revive rebus.');
          if (state.revive.result !== null) fail('Already decided.');
          state.revive.revealed = true;
          state.revive.result = action.solved ? 'solved' : 'missed';
          if (action.solved) revive(state, state.revive.current);
          return state;
        }

        case 'reviveSkip': {
          if (state.phase !== 'revive') fail('No revive.');
          if (state.revive.result !== null) fail('Already decided.');
          state.revive.result = 'skipped';
          return state;
        }

        default:
          fail('Unknown action ' + action.type);
      }
      return state;
    }

    // Settle the claim. Doubters are paid before the bank so players come first.
    function resolve(state) {
      var t = state.turn;
      var q = shownQuestion(bank, t);
      var mult = CONFIG.payout[t.tier], k = t.pressed ? 2 : 1;
      t.right = t.option === q.answer;
      var doubts = 0;
      Object.keys(t.bets).forEach(function (key) {
        var id = +key, b = t.bets[key];
        if (b.ghost || b.move === 'pass') return;
        if (b.move === 'back') {
          if (t.right) transfer(state, 'bank', id, b.amount * mult);
          else transfer(state, id, 'bank', b.amount);
        } else {
          doubts++;
          if (t.right) transfer(state, id, t.answerer, b.amount * k * mult);
          else transfer(state, t.answerer, id, b.amount * k);
        }
      });
      var lost = 0;
      if (t.right) transfer(state, 'bank', t.answerer, t.stake * k * mult);
      else lost = transfer(state, t.answerer, 'bank', t.stake * k);
      if (doubts && !t.right) star(state, CONFIG.stars.caughtBluff, 'caught bluff');
      if (doubts && t.right) star(state, CONFIG.stars.provedRight, 'proved them wrong');
      settleGhosts(state);
      if (t.right) { state.phase = 'reveal'; return; }
      // A wrong claim opens a steal round. The answer stays hidden until it's settled.
      t.steal = { pot: lost, picks: {}, done: false, winners: [], revived: [], share: 0, fees: 0 };
      state.phase = 'steal';
    }

    // Living joiners pay into the pot. Right pickers split it; a right ghost comes back instead.
    function settleSteal(state) {
      var t = state.turn, s = t.steal;
      var q = shownQuestion(bank, t);
      var pickers = state.order.filter(function (id) { return id in s.picks || String(id) in s.picks; });
      pickers.forEach(function (id) {
        if (!P(state, id).ghost) { var fee = transfer(state, id, 'bank', CONFIG.stealJoin); s.pot += fee; s.fees += fee; }
      });
      var right = pickers.filter(function (id) { return s.picks[id] === q.answer; });
      var payees = right.filter(function (id) { return !P(state, id).ghost; });
      s.revived = right.filter(function (id) { return P(state, id).ghost; });
      s.winners = payees;
      s.share = payees.length ? Math.floor(s.pot / payees.length) : 0;
      payees.forEach(function (id) { transfer(state, 'bank', id, s.share); });
      s.revived.forEach(function (id) { revive(state, id); delta(state, id, 0); });
      if (right.length) star(state, CONFIG.stars.steal, 'steal');
      s.done = true;
      state.order.forEach(function (id) {
        var p = P(state, id);
        if (!p.ghost && p.marbles <= 0) { makeGhost(state, id, 'broke'); t.newGhosts.push(id); }
      });
      t.newGhosts = t.newGhosts.filter(function (id) { return P(state, id).ghost; });
      state.phase = 'reveal';
    }

    // Ghost calls cost nothing; each right call takes 10 off the revive cost.
    // Then anyone living on 0 marbles becomes a ghost right away.
    function settleGhosts(state) {
      var t = state.turn;
      if (!t.folded) {
        Object.keys(t.bets).forEach(function (key) {
          var b = t.bets[key];
          if (!b.ghost || b.move === 'pass') return;
          var good = (b.move === 'back') === t.right;
          if (good) {
            var g = P(state, +key);
            g.reviveCost = Math.max(0, g.reviveCost - CONFIG.ghostCallCredit);
            g.calls++;
            t.ghostCredits[key] = CONFIG.ghostCallCredit;
          }
        });
      }
      t.newGhosts = [];
      state.order.forEach(function (id) {
        var p = P(state, id);
        if (!p.ghost && p.marbles <= 0) { makeGhost(state, id, 'broke'); t.newGhosts.push(id); }
      });
    }

    // seen: question ids already played on this device, most recent last.
    function start(names, seed, seen) {
      var s = newGame(names, seed);
      s.history = Array.isArray(seen) ? seen.slice(-200) : [];
      return s;
    }

    return {
      start: start,
      reduce: reduce,
      question: function (id) { return findQuestion(bank, id); },
      // The current claim's question with options in the order shown on screen.
      turnQuestion: function (state) { return shownQuestion(bank, state.turn); },
      claimOptions: claimOptions,
      betOptions: betOptions,
      betCap: betCap,
      canPress: canPress,
      canSteal: function (state, id) { return id !== state.turn.answerer && (P(state, id).ghost || P(state, id).marbles >= CONFIG.stealJoin); },
      doubtTotal: doubtTotal,
      outcome: outcome,
      tileOpen: tileOpen,
      openTiers: openTiers,
      living: living,
      ghosts: ghosts,
      standings: standings,
      reviveShare: reviveShare,
      reviveCost: reviveCostOf,
      canChipIn: canChipIn,
      categories: function () { return categoriesOf(bank); }
    };
  }

  var LockIn = { CONFIG: CONFIG, SEATS: SEATS, PLACES: PLACES, HOME: HOME, makeEngine: makeEngine };
  if (typeof module !== 'undefined' && module.exports) module.exports = LockIn;
  else root.LockIn = LockIn;
})(this);
