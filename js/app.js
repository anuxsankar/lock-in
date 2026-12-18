/*
 * Lock-In v1 UI: one shared screen, one driver.
 *
 * The engine owns the rules; this file only draws the state and turns the
 * driver's keys and clicks into engine actions. Every phase declares its
 * controls once (`controls()`): the same list draws the buttons, binds the
 * keys and fills the key strip, so a key never does something the screen
 * doesn't show.
 */
(function () {
  'use strict';

  var L = window.LockIn, Art = window.Art;
  var E = L.makeEngine(window.LOCKIN_QUESTIONS);
  var C = L.CONFIG, SEATS = L.SEATS;
  var SAVE_KEY = 'lockin-v1';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var game = null;
  var past = [];
  var ui = { amt: 1, armed: null, error: '', splash: true };
  var shown = {}; // marble counts currently drawn on each seat, for count-up

  // ---------- small helpers ----------

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function P(id) { return game.players[id]; }
  function seatOf(id) { return SEATS[P(id).seat]; }
  function name(id) { return esc(P(id).name); }
  function signed(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n); }
  function shapeOf(id, size, ghost) { var s = seatOf(id); return Art.shape(s.shape, s.color, size, { ghost: ghost }); }
  function key(k) { return '<span class="k">' + esc(k) + '</span>'; }
  function tierName(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function letter(i) { return 'ABCD'.charAt(i); }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  // ---------- state, undo, save ----------

  function dispatch(action) {
    var prev = game;
    try {
      game = E.reduce(game, action);
    } catch (err) {
      if (err.rule) { toast(err.message); return; }
      throw err;
    }
    past.push(prev);
    if (past.length > 300) past.shift();
    ui.armed = null;
    if (prev.phase !== game.phase) ui.amt = 1;
    save();
    saveSeen();
    render();
    flows(prev, game, action);
  }

  function undo() {
    if (!past.length) { toast('Nothing to undo.'); return; }
    game = past.pop();
    ui.armed = null;
    save();
    render();
    toast('Undone.');
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ game: game, past: past.slice(-60) })); } catch (e) { /* private mode */ }
  }
  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
  }
  // Questions already played on this device, so a new game starts with fresh ones.
  var SEEN_KEY = 'lockin-seen';
  function loadSeen() {
    try { var v = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function saveSeen() {
    if (!game) return;
    var seen = loadSeen();
    game.usedQ.forEach(function (id) { if (seen.indexOf(id) === -1) seen.push(id); });
    // Keep the most recent 60 so old questions come back once the set runs low.
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-60))); } catch (e) { /* ignore */ }
  }

  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

  function startGame(names) {
    try {
      game = E.start(names, (Math.random() * 4294967296) >>> 0, loadSeen());
    } catch (err) {
      if (err.rule) { ui.error = err.message; render(); return; }
      throw err;
    }
    past = [];
    shown = {};
    ui.error = '';
    save();
    render();
  }

  function quitToSetup() {
    var names = game ? game.players.map(function (p) { return p.name; }) : [];
    game = null; past = []; shown = {};
    clearSave();
    ui.prefill = names;
    closeOverlay();
    render();
  }

  // ---------- controls: one list drives buttons, keys and the key strip ----------

  // Each control: { k: key, label, sub, run, cls, off }
  function controls() {
    if (!game) return [];
    var g = game, t = g.turn, out = [];
    var go = function () { dispatch({ type: 'continue' }); };
    switch (g.phase) {
      case 'title':
        out.push({ k: 'Enter', label: 'Start the show', run: go, cls: 'go' });
        out.push({ k: 'K', label: 'Skip the story', run: function () { dispatch({ type: 'skipStory' }); } });
        break;
      case 'host': case 'map':
        out.push({ k: 'Enter', label: 'Next', run: go, cls: 'go' });
        out.push({ k: 'K', label: 'Skip the story', run: function () { dispatch({ type: 'skipStory' }); } });
        break;
      case 'place':
        out.push({ k: 'Enter', label: g.set === 0 ? 'Open the board' : 'Back to the board', run: go, cls: 'go' });
        break;
      case 'board': {
        g.board.cats.forEach(function (c, i) {
          out.push({ k: String(i + 1), label: c, hidden: true, run: function () { ui.armed = c; render(); } });
        });
        C.tiers.forEach(function (tier) {
          out.push({ k: tier.charAt(0).toUpperCase(), label: tierName(tier), hidden: true, run: function () {
            if (!ui.armed) { toast('Pick a category first: 1 to ' + g.board.cats.length + '.'); return; }
            dispatch({ type: 'pickTile', category: ui.armed, tier: tier });
          } });
        });
        var hk = ['H', 'J', 'G'], hi = 0;
        if (t.haunt === null && E.openTiers(g, 'triple')) {
          E.ghosts(g).forEach(function (id) {
            if (P(id).hauntedSet === g.set || hi >= hk.length) return;
            out.push({ k: hk[hi++], label: P(id).name + ' haunts ' + P(t.answerer).name,
              sub: P(t.answerer).name + ' must take a Triple', run: function () { dispatch({ type: 'haunt', ghost: id }); } });
          });
        }
        break;
      }
      case 'claim': {
        var opts = E.claimOptions(g);
        var seen = {};
        opts.forEach(function (o, i) {
          var oc = E.outcome(g, 'claim', o.amount);
          var dupe = seen[o.amount]; seen[o.amount] = true;
          out.push({ k: String(i + 1), label: o.key === 'all' ? 'All in ' + o.amount : o.key === 'half' ? 'Half: ' + o.amount : 'Claim ' + o.amount,
            sub: 'win ' + oc.win + ', lose ' + oc.lose, off: dupe, cls: 'big',
            run: function () { dispatch({ type: 'claim', amount: o.amount }); } });
        });
        out.push({ k: 'F', label: 'Fold', sub: 'lose ' + Math.min(C.foldCost, P(t.answerer).marbles), cls: 'big',
          run: function () { dispatch({ type: 'fold' }); } });
        out.push({ k: 'R', label: '↻ New question', swap: true, cls: 'swap', run: function () { dispatch({ type: 'swapQuestion' }); } });
        break;
      }
      case 'bets': {
        var who = t.bettors[t.idx], ghost = P(who).ghost;
        if (ghost) {
          out.push({ k: 'B', label: 'Back ' + P(t.answerer).name, sub: 'free: right call takes 10 off the revive', cls: 'big wide', run: function () { dispatch({ type: 'bet', move: 'back' }); } });
          out.push({ k: 'D', label: 'Doubt ' + P(t.answerer).name, sub: 'free: right call takes 10 off the revive', cls: 'big wide', run: function () { dispatch({ type: 'bet', move: 'doubt' }); } });
          out.push({ k: 'P', label: 'Pass', sub: 'sit this one out', cls: 'big', run: function () { dispatch({ type: 'bet', move: 'pass' }); } });
          break;
        }
        var backs = E.betOptions(g, who, 'back');
        ['5', '10', 'Half', 'Max'].forEach(function (lbl, i) {
          var shownAmt = i >= 2 && backs[i] ? lbl + ': ' + backs[i].amount : lbl;
          out.push({ k: String(i + 1), label: shownAmt, amount: true, picked: ui.amt === i, run: function () { ui.amt = i; render(); } });
        });
        ['back', 'doubt'].forEach(function (mv) {
          var o = E.betOptions(g, who, mv)[ui.amt];
          if (!o) {
            out.push({ k: mv === 'back' ? 'B' : 'D', label: mv === 'back' ? 'Back' : 'Doubt', sub: 'not enough marbles', off: true, cls: 'big wide' });
            return;
          }
          var oc = E.outcome(g, mv, o.amount);
          out.push({ k: mv === 'back' ? 'B' : 'D', label: (mv === 'back' ? 'Back ' : 'Doubt ') + o.amount,
            sub: 'win ' + oc.win + ', lose ' + oc.lose, cls: 'big wide',
            run: function () { dispatch({ type: 'bet', move: mv, amount: o.amount }); } });
        });
        out.push({ k: 'P', label: 'Pass', sub: 'nothing changes', cls: 'big', run: function () { dispatch({ type: 'bet', move: 'pass' }); } });
        break;
      }
      case 'answer':
        [0, 1, 2, 3].forEach(function (i) {
          out.push({ k: letter(i), label: letter(i), hidden: true, run: function () { dispatch({ type: 'lockAnswer', option: i }); } });
        });
        break;
      case 'press': {
        var hold = E.outcome(g, 'claim', t.stake);
        var dt = E.doubtTotal(g);
        out.push({ k: 'D', label: 'Double down', sub: 'win ' + (hold.win * 2) + ', lose ' + (hold.lose * 2) + (dt ? '. Doubts double too' : ''), cls: 'big wide',
          run: function () { dispatch({ type: 'press', press: true }); } });
        out.push({ k: 'H', label: 'Hold', sub: 'win ' + hold.win + ', lose ' + hold.lose, cls: 'big wide',
          run: function () { dispatch({ type: 'press', press: false }); } });
        break;
      }
      case 'steal': {
        var n = Object.keys(t.steal.picks).length;
        out.push({ k: 'Enter', label: 'Reveal the answer', sub: n ? n + ' stealing' : 'nobody is stealing', cls: 'go big',
          run: function () { dispatch({ type: 'stealLock' }); } });
        break;
      }
      case 'reveal':
        out.push({ k: 'Enter', label: 'Next turn', run: go, cls: 'go' });
        break;
      case 'show':
        if (g.show.solved === null) {
          if (!g.show.revealed) out.push({ k: 'R', label: 'Show the answer', run: function () { dispatch({ type: 'showReveal' }); } });
          out.push({ k: 'Y', label: 'We got it', sub: 'everyone alive wins ' + C.showPrize + ', +' + C.stars.showSolved + ' Gold Stars', cls: 'big wide',
            run: function () { dispatch({ type: 'showResult', solved: true }); } });
          out.push({ k: 'N', label: 'Missed it', sub: 'no prize', cls: 'big', run: function () { dispatch({ type: 'showResult', solved: false }); } });
        } else {
          out.push({ k: 'Enter', label: 'Back to the board', run: go, cls: 'go' });
        }
        break;
      case 'checkpoint':
        out.push({ k: 'Enter', label: g.checkpoint.waiting.length ? 'Decide on revives' : 'On to the next stop', run: go, cls: 'go' });
        break;
      case 'revive': {
        var r = g.revive, gid = r.current, gn = P(gid).name;
        if (r.result !== null) {
          out.push({ k: 'Enter', label: 'Continue', run: go, cls: 'go' });
        } else if (r.mode === 'rebus') {
          if (!r.revealed) out.push({ k: 'R', label: 'Show the answer', run: function () { dispatch({ type: 'showReveal' }); } });
          out.push({ k: 'Y', label: 'We got it', sub: gn + ' comes back', cls: 'big wide', run: function () { dispatch({ type: 'reviveResult', solved: true }); } });
          out.push({ k: 'N', label: 'Missed it', sub: gn + ' stays a ghost', cls: 'big', run: function () { dispatch({ type: 'reviveResult', solved: false }); } });
        } else {
          var cost = E.reviveCost(g, gid), share = E.reviveShare(g, gid);
          var can = cost === 0 || E.canChipIn(g, gid);
          out.push({ k: 'C', label: cost === 0 ? 'Bring ' + gn + ' back free' : 'Everyone chips in ' + share,
            sub: can ? gn + ' comes back with at least ' + C.reviveFloor : 'not everyone has ' + share + ' to spare',
            off: !can, cls: 'big wide', run: function () { dispatch({ type: 'reviveChipIn' }); } });
          out.push({ k: 'R', label: 'Try the free rebus', sub: 'solve it and ' + gn + ' is back', cls: 'big wide',
            run: function () { dispatch({ type: 'reviveRebus' }); } });
          out.push({ k: 'L', label: 'Leave ' + gn + ' a ghost', sub: 'decide again next checkpoint', cls: 'big',
            run: function () { dispatch({ type: 'reviveSkip' }); } });
        }
        break;
      }
      case 'finale':
        out.push({ k: 'Enter', label: 'See who got home', run: go, cls: 'go' });
        break;
      case 'results':
        out.push({ k: 'N', label: 'Play again, same cast', cls: 'go', run: function () {
          startGame(game.players.map(function (p) { return p.name; }));
        } });
        out.push({ k: 'Q', label: 'New cast', run: quitToSetup });
        break;
    }
    return out;
  }

  function button(c, extra) {
    return '<button type="button" class="btn ' + (c.cls || '') + (c.picked ? ' picked' : '') + ' ' + (extra || '') + '" data-k="' + esc(c.k) + '"' +
      (c.off ? ' disabled' : '') + '>' +
      '<span class="main">' + esc(c.label) + '</span>' +
      (c.sub ? '<span class="sub">' + esc(c.sub) + '</span>' : '') +
      '<span class="k">' + esc(c.k) + '</span></button>';
  }
  function buttons(list) { return list.map(function (c) { return button(c); }).join(''); }

  // ---------- banner: who + what + the table rule ----------

  function bannerParts() {
    var g = game, t = g.turn;
    switch (g.phase) {
      case 'title': return { what: 'Lights, camera…', rule: 'Start the show when you’re ready. K skips the story.' };
      case 'host': return { what: 'Mr. Pickles has a word', rule: 'Short and skippable.' };
      case 'map': return { what: 'Captain Scroll has the route', rule: 'Three stops, then home.' };
      case 'place': return { what: 'Stop ' + (g.set + 1) + ': ' + g.places[g.set], rule: 'Fewest marbles at the end of a stop becomes a ghost.' };
      case 'board': return { who: t.answerer, what: 'Pick a tile',
        rule: t.haunt !== null ? P(t.haunt).name + ' is haunting you: Triple tiles only.' : 'Call it out, like “Gaming, Triple!”' };
      case 'claim': return { who: t.answerer, what: 'Claim it or fold', rule: 'Bet that you know it. Don’t say the answer yet.' };
      case 'bets': {
        var b = t.bettors[t.idx];
        return { who: b, ghost: P(b).ghost, what: P(b).ghost ? 'Back or Doubt ' + P(t.answerer).name + ', free' : 'Back, Doubt or Pass on ' + P(t.answerer).name,
          rule: 'Talk all you like. Nobody names an option.' };
      }
      case 'answer': return { who: t.answerer, what: 'Say your answer out loud', rule: 'Driver: lock it in with A, B, C or D.' };
      case 'press': return { who: t.answerer, what: 'Double down or hold?', rule: 'Doubling down doubles your bet and every Doubt. Backs stay the same.' };
      case 'steal': return { what: 'Steal! Who knows the real answer?', rule: 'Everyone else: tap one of the other answers, or pass. Joining costs ' + C.stealJoin + ', ghosts join free.' };
      case 'reveal':
        if (t.folded) return { what: P(t.answerer).name + ' folds', rule: 'Marbles are paid. Next turn when you’re ready.' };
        if (t.right) return { what: 'Right! ' + P(t.answerer).name + ' knew it', rule: 'Marbles are paid. Next turn when you’re ready.' };
        if (t.steal && (t.steal.winners.length || t.steal.revived.length)) return { what: 'Stolen!', rule: 'Marbles are paid. Next turn when you’re ready.' };
        return { what: 'Wrong! ' + P(t.answerer).name + ' missed', rule: 'Marbles are paid. Next turn when you’re ready.' };
      case 'show': return { what: 'Show round: everyone shout it out', rule: 'Spectators too. The first answer the group agrees on counts.' };
      case 'checkpoint': return { what: 'Checkpoint: ' + g.places[g.set] + ' done', rule: 'Fewest marbles turns into a ghost.' };
      case 'revive': {
        var r = g.revive;
        return { who: r.current, ghost: true, what: r.mode === 'rebus' ? 'Solve it to bring ' + P(r.current).name + ' back' : 'Bring ' + P(r.current).name + ' back?',
          rule: r.mode === 'rebus' ? 'Everyone can shout. Driver marks it.' : 'The living decide together.' };
      }
      case 'finale': return { what: 'The finale', rule: 'Ratings decide if it airs.' };
      case 'results': return { what: 'End of the episode', rule: 'N plays again with the same cast.' };
    }
    return { what: '' };
  }

  function renderBanner() {
    var b = $('banner');
    if (!game) { b.innerHTML = '<div class="call"><div class="call-text"><div class="call-what">Are We Home Yet?</div><div class="call-rule">Who’s on the show? Add 2 to 4 players.</div></div></div>'; return; }
    var parts = bannerParts();
    var who = '';
    if (parts.who !== undefined) {
      who = '<span class="who' + (parts.ghost ? ' ghost' : '') + '" style="--seat:' + seatOf(parts.who).color + '">' +
        shapeOf(parts.who, 32, parts.ghost) + name(parts.who) + '</span>';
    }
    var g = game;
    var pct = Math.min(100, (g.stars / g.starsTarget) * 100);
    var gain = '';
    var since = g.turn ? g.turn.logFrom : (g.lastTurn && g.phase === 'reveal' ? g.lastTurn.logFrom : null);
    if (g.phase === 'reveal' && g.turn) since = g.turn.logFrom;
    if (since !== null && since !== undefined) {
      var recent = g.starLog.slice(since);
      var sum = recent.reduce(function (a, x) { return a + x.n; }, 0);
      if (recent.length) gain = signed(sum) + ' this turn: ' + recent.map(function (x) { return x.why; }).join(', ');
    }
    b.innerHTML =
      '<div class="call">' + who + '<div class="call-text"><div class="call-what">' + esc(parts.what) + '</div>' +
      '<div class="call-rule">' + esc(parts.rule || '') + '</div></div></div>' +
      '<div class="meter">' +
      '<div class="stars">' + Art.star(28) + '<span><b>' + g.stars + '</b> ' + (g.stars >= g.starsTarget ? 'Gold Stars: enough to air the finale' : 'of ' + g.starsTarget + ' Gold Stars to air the finale') + '</span></div>' +
      '<div class="stars-bar" role="meter" aria-valuemin="0" aria-valuemax="' + g.starsTarget + '" aria-valuenow="' + g.stars + '" aria-label="Gold Stars"><i style="width:' + pct + '%"></i></div>' +
      '<div class="stars-gain">' + esc(gain) + '</div>' +
      Art.route(g.places, g.home, routeAt()) +
      '</div>';
  }

  function routeAt() {
    var g = game;
    if (g.phase === 'finale' || g.phase === 'results') return g.places.length;
    if (['title', 'host', 'map'].indexOf(g.phase) !== -1) return -1;
    return g.set;
  }

  // ---------- seats ----------

  function moveLine(id) {
    var g = game, t = g.turn, p = P(id);
    if (!t) return '';
    if (id === t.answerer) {
      if (g.phase === 'board') return 'picking a tile';
      if (t.folded) return 'folded';
      if (t.stake) return 'claims ' + t.stake + (t.pressed ? ', doubled down' : '');
      return 'deciding';
    }
    if (g.phase === 'steal' && t.steal && t.steal.picks[id] !== undefined) return 'steals with ' + letter(t.steal.picks[id]);
    var b = t.bets[id];
    if (b) {
      if (b.move === 'pass') return 'passes';
      var verb = b.move === 'back' ? 'backs' : 'doubts';
      return b.ghost ? verb + ' (free)' : verb + ' ' + (b.move === 'doubt' && t.pressed ? b.amount * 2 : b.amount);
    }
    if (g.phase === 'bets' && t.bettors[t.idx] === id) return 'deciding';
    if (g.phase === 'bets' && t.bettors.indexOf(id) > t.idx) return 'up soon';
    return p.ghost ? '' : '';
  }

  function actingId() {
    var g = game, t = g.turn;
    if (!t) return g.phase === 'revive' ? g.revive.current : null;
    if (g.phase === 'bets') return t.bettors[t.idx];
    if (['board', 'claim', 'answer', 'press'].indexOf(g.phase) !== -1) return t.answerer;
    return null;
  }

  // What a player has in hand right now: stakes already rolled into the jar leave the seat.
  function inHand(id) {
    var held = P(id).marbles;
    stakes().forEach(function (st) { if (st.id === id && !st.paid) held -= st.amount; });
    return Math.max(0, held);
  }

  // One marble icon per 10, up to 20; marbles on the table show as empty outlines.
  function bag(id) {
    var p = P(id), col = seatOf(id).color;
    var have = Math.ceil(inHand(id) / 10), out = Math.ceil((p.marbles - inHand(id)) / 10);
    var total = Math.min(20, have + out);
    have = Math.min(have, total);
    var html = '';
    for (var i = 0; i < total; i++) html += i < have ? Art.marble(col) : '<i class="mb out"></i>';
    return html;
  }

  function renderSeats() {
    var el = $('seats');
    if (!game) { el.innerHTML = ''; return; }
    var g = game, acting = actingId();
    el.style.setProperty('--n', g.order.length);
    el.innerHTML = g.order.map(function (id) {
      var p = P(id), s = seatOf(id), held = inHand(id);
      var gain = g.phase === 'reveal' && g.turn && g.turn.deltas[id] ? '<span class="gain">' + signed(g.turn.deltas[id]) + '</span>' : '';
      var tag = p.ghost ? '<div class="tagline">Ghost: revive costs ' + E.reviveCost(g, id) + '</div>' : '<div class="move">' + esc(moveLine(id)) + '</div>';
      return '<div class="seat' + (id === acting ? ' acting' : '') + (p.ghost ? ' ghost' : '') + '" data-seat="' + id + '" style="--seat:' + s.color + '">' +
        shapeOf(id, 40, p.ghost) +
        '<div><div class="nm">' + name(id) + '</div>' + tag + '</div>' +
        '<div class="count" data-count="' + id + '" aria-label="' + held + ' marbles">' + (shown[id] !== undefined ? shown[id] : held) + '</div>' +
        '<div class="bag" aria-hidden="true">' + bag(id) + '</div>' + gain +
        '</div>';
    }).join('');
    g.order.forEach(function (id) {
      var from = shown[id] !== undefined ? shown[id] : inHand(id);
      countTo(id, from, inHand(id));
    });
  }

  function countTo(id, from, to) {
    shown[id] = to;
    if (from === to) return;
    var el = document.querySelector('[data-count="' + id + '"]');
    if (!el) return;
    if (reduceMotion) { el.firstChild.nodeValue = to; return; }
    var t0 = null, delay = 350, dur = 650;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, Math.max(0, (ts - t0 - delay) / dur));
      if (el.firstChild) el.firstChild.nodeValue = Math.round(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
    }
    el.firstChild.nodeValue = from;
    requestAnimationFrame(step);
  }

  // ---------- the jar: stakes on the table, as marbles in each player's colour ----------

  function stakes() {
    var g = game, t = g.turn, out = [];
    if (t && g.phase === 'steal') {
      if (t.steal.pot) out.push({ id: t.answerer, amount: t.steal.pot, paid: true });
      Object.keys(t.steal.picks).forEach(function (k) { if (!P(+k).ghost) out.push({ id: +k, amount: C.stealJoin }); });
      return out;
    }
    if (!t || ['bets', 'answer', 'press'].indexOf(g.phase) === -1) return out;
    if (t.stake) out.push({ id: t.answerer, amount: t.stake * (t.pressed ? 2 : 1) });
    Object.keys(t.bets).forEach(function (k) {
      var b = t.bets[k];
      if (!b.ghost && b.amount) out.push({ id: +k, amount: b.amount });
    });
    return out;
  }

  function marbleCount(amount) { return Math.max(1, Math.min(14, Math.ceil(amount / 5))); }

  function renderJar() {
    var el = $('jar');
    if (!game) { el.innerHTML = ''; return; }
    var list = stakes(), total = 0, balls = [];
    list.forEach(function (s) {
      total += s.amount;
      for (var i = 0; i < marbleCount(s.amount); i++) balls.push(seatOf(s.id).color);
    });
    // Pack from the bottom: 6 a row, odd rows nudged half a ball.
    var pile = balls.map(function (c, i) {
      var row = Math.floor(i / 6), col = i % 6;
      var x = 0.35 + col * 1.6 + (row % 2 ? 0.8 : 0) + ((i * 37) % 7) / 20;
      var y = 0.2 + row * 1.32;
      return '<span class="m" style="--c:' + c + ';left:' + Math.min(x, 9.2) + 'rem;bottom:' + y + 'rem"></span>';
    }).join('');
    el.innerHTML =
      '<div class="jar-total">' + total + '</div>' +
      '<div class="jar-label">' + (game.phase === 'steal' ? 'steal pot' : total ? 'on the table' : 'bets roll in here') + '</div>' +
      '<div class="jar-lip"></div><div class="jar-glass" id="jar-glass"><div class="pile">' + pile + '</div></div>';
  }

  // ---------- marble flights ----------

  function center(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function seatEl(id) { return document.querySelector('.seat[data-seat="' + id + '"]'); }
  function jarEl() { return $('jar-glass') || $('banner'); }

  function fly(fromEl, toEl, amount, color, wait) {
    if (reduceMotion || !fromEl || !toEl || amount <= 0) return;
    var a = center(fromEl), b = center(toEl);
    var n = marbleCount(amount);
    var size = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5;
    for (var i = 0; i < n; i++) {
      (function (i) {
        var m = document.createElement('div');
        m.className = 'marble';
        m.style.setProperty('--c', color);
        $('fx').appendChild(m);
        var jx = (Math.random() - 0.5) * 60, jy = (Math.random() - 0.5) * 24;
        var lift = 140 + Math.random() * 90;
        var frames = [];
        for (var s = 0; s <= 12; s++) {
          var k = s / 12;
          var x = a.x + (b.x + jx - a.x) * k;
          var y = a.y + (b.y + jy - a.y) * k - lift * 4 * k * (1 - k);
          frames.push({ transform: 'translate(' + (x - size / 2) + 'px,' + (y - size / 2) + 'px)', offset: k * 0.82 });
        }
        var ex = b.x + jx - size / 2, ey = b.y + jy - size / 2;
        frames.push({ transform: 'translate(' + ex + 'px,' + (ey - 18) + 'px)', offset: 0.9 });
        frames.push({ transform: 'translate(' + ex + 'px,' + ey + 'px)', offset: 0.96, opacity: 1 });
        frames.push({ transform: 'translate(' + ex + 'px,' + ey + 'px)', offset: 1, opacity: 0 });
        var anim = m.animate(frames, { duration: 820, delay: (wait || 0) + i * 55, easing: 'linear', fill: 'both' });
        anim.onfinish = function () { m.remove(); };
      })(i);
    }
  }

  function winnersOf(t) {
    return Object.keys(t.deltas).filter(function (k) { return t.deltas[k] > 0; })
      .map(function (k) { return { id: +k, amount: t.deltas[k] }; });
  }

  // ---------- celebrations: big word, confetti, +N over each winner, sound ----------

  function celebrate(word, wins, quiet) {
    sfx(quiet ? 'coins' : 'win');
    wins.forEach(function (w, i) {
      var seat = seatEl(w.id);
      if (!seat) return;
      seat.classList.remove('win'); void seat.offsetWidth; seat.classList.add('win');
      setTimeout(function () { seat.classList.remove('win'); }, 1800);
      var r = seat.getBoundingClientRect();
      var plus = document.createElement('div');
      plus.className = 'plus';
      plus.style.left = (r.left + r.width / 2) + 'px';
      plus.style.top = r.top + 'px';
      plus.style.setProperty('--c', seatOf(w.id).color);
      plus.textContent = w.label || '+' + w.amount;
      plus.style.animationDelay = (200 + i * 120) + 'ms';
      $('fx').appendChild(plus);
      setTimeout(function () { plus.remove(); }, 2600);
    });
    if (quiet || reduceMotion) return;
    var big = document.createElement('div');
    big.className = 'burst';
    big.innerHTML = '<div class="rays"></div><div class="word">' + esc(word) + '</div>';
    $('fx').appendChild(big);
    setTimeout(function () { big.remove(); }, 1700);
    var cols = ['#FF5D73', '#FFD23F', '#58B6F0', '#2FA35B', '#9A55D6', '#fff'];
    var W = innerWidth, H = innerHeight;
    for (var i = 0; i < 70; i++) {
      var c = document.createElement('div');
      c.className = 'confetti';
      c.style.background = cols[i % cols.length];
      $('fx').appendChild(c);
      var x0 = W / 2 + (Math.random() - 0.5) * 120, y0 = H * 0.42;
      var ang = Math.random() * Math.PI * 2, sp = 200 + Math.random() * 420;
      var x1 = x0 + Math.cos(ang) * sp, y1 = y0 + Math.sin(ang) * sp * 0.6 - 120;
      var anim = c.animate([
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(' + (Math.random() * 540) + 'deg)', opacity: 1, offset: 0.45 },
        { transform: 'translate(' + (x1 + (Math.random() - 0.5) * 80) + 'px,' + (H + 40) + 'px) rotate(' + (Math.random() * 900) + 'deg)', opacity: 0.9 }
      ], { duration: 1600 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(c);
    }
  }

  // Tiny synth: no audio files. M mutes.
  var audio = null;
  var muted = false;
  try { muted = localStorage.getItem('lockin-muted') === '1'; } catch (e) { /* ignore */ }
  function tone(f, at, dur, type, vol) {
    var a = audio, o = a.createOscillator(), gn = a.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, a.currentTime + at);
    gn.gain.setValueAtTime(0.0001, a.currentTime + at);
    gn.gain.exponentialRampToValueAtTime(vol || 0.08, a.currentTime + at + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + dur);
    o.connect(gn); gn.connect(a.destination);
    o.start(a.currentTime + at); o.stop(a.currentTime + at + dur + 0.02);
  }
  function sfx(kind) {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { return; }
    if (kind === 'win') {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.22); });
      tone(1319, 0.38, 0.5, 'triangle', 0.1);
      for (var i = 0; i < 8; i++) tone(1800 + Math.random() * 1200, 0.5 + i * 0.06, 0.05, 'sine', 0.05);
    } else if (kind === 'coins') {
      for (var j = 0; j < 6; j++) tone(1600 + Math.random() * 1400, 0.15 + j * 0.06, 0.05, 'sine', 0.05);
    } else if (kind === 'steal') {
      tone(220, 0, 0.12, 'sawtooth', 0.06); tone(330, 0.1, 0.12, 'sawtooth', 0.06); tone(880, 0.2, 0.3, 'square', 0.07);
    } else if (kind === 'wrong') {
      tone(330, 0, 0.18, 'triangle', 0.09); tone(247, 0.18, 0.35, 'triangle', 0.09);
    } else if (kind === 'tick') {
      tone(1200, 0, 0.04, 'square', 0.04);
    }
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('lockin-muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    toast(muted ? 'Sound off. M turns it back on.' : 'Sound on.');
  }

  // Bets roll into the jar; payouts spill out to the winners; folds go to the host.
  function flows(prev, next, action) {
    var t = next.turn;
    function color(id) { return SEATS[next.players[id].seat].color; }
    switch (action.type) {
      case 'claim': fly(seatEl(t.answerer), jarEl(), t.stake, color(t.answerer)); break;
      case 'bet': {
        var who = prev.turn.bettors[prev.turn.idx];
        var b = t.bets[who];
        if (b && !b.ghost && b.amount) fly(seatEl(who), jarEl(), b.amount, color(who));
        break;
      }
      case 'fold': fly(seatEl(t.answerer), $('banner'), C.foldCost, color(t.answerer)); break;
      case 'lockAnswer': case 'press':
        if (next.phase === 'steal') { sfx('steal'); break; }
        if (next.phase !== 'reveal') break;
        Object.keys(t.deltas).forEach(function (k) {
          if (t.deltas[k] > 0) fly($('jar').querySelector('.jar-total') || $('jar'), seatEl(+k), t.deltas[k], color(+k), 150);
        });
        var wins = winnersOf(t);
        if (t.right) celebrate('Right!', wins);
        else if (wins.length) celebrate('Paid!', wins, true);
        else sfx('wrong');
        break;
      case 'stealPick': sfx('tick'); break;
      case 'stealLock': {
        var s = t.steal, payees = s.winners.map(function (id) { return { id: id, amount: s.share }; });
        payees.forEach(function (w) { fly($('jar').querySelector('.jar-total') || $('jar'), seatEl(w.id), w.amount, color(w.id), 150); });
        s.revived.forEach(function (id) { payees.push({ id: id, label: 'Back!' }); });
        if (payees.length) celebrate('Stolen!', payees);
        else sfx('wrong');
        break;
      }
      case 'showResult':
        if (action.solved) E.living(next).forEach(function (id) { fly($('banner'), seatEl(id), C.showPrize, color(id)); });
        break;
      case 'reviveChipIn': {
        var gid = prev.revive.current;
        E.living(prev).forEach(function (id) { fly(seatEl(id), seatEl(gid), next.revive.paid || 5, color(id)); });
        break;
      }
    }
  }

  // ---------- stage ----------

  function questionBlock(opts) {
    var t = game.turn, q = E.turnQuestion(game);
    var mult = C.payout[t.tier];
    var win = t.stake ? ': win ' + t.stake * mult * (t.pressed ? 2 : 1) : ', pays ×' + mult;
    var html = '<section class="card q' + (opts.small ? ' small' : '') + '">' +
      '<div class="q-head"><span class="q-tag t-' + t.tier + '">' + esc(tierName(t.tier)) + esc(win) + '</span><span class="quiet">' + esc(t.cat) + '</span>' + (opts.extra || '') + '</div>' +
      '<div class="q-text">' + esc(q.question) + '</div><div class="opts">';
    q.options.forEach(function (o, i) {
      var cls = 'opt';
      if (opts.reveal) {
        if (i === q.answer) cls += ' answer';
        else if (i === t.option) cls += ' miss';
      } else if (opts.steal && i === t.option) cls += ' miss';
      else if (t.option === i) cls += ' locked';
      var tag = opts.pick ? 'button type="button" data-k="' + letter(i) + '"' : 'div';
      html += '<' + tag + ' class="' + cls + '"><span class="letter"><span>' + letter(i) + '</span></span>' + esc(o) + '</' + tag.split(' ')[0] + '>';
    });
    return html + '</div></section>';
  }

  function decidePanel(title, list, note) {
    return '<section class="card decide"><div class="decide-head"><h2>' + title + '</h2>' + (note || '') + '</div>' +
      '<div class="row">' + buttons(list) + '</div></section>';
  }

  function stageBoard() {
    var g = game, t = g.turn;
    var unlocked = g.board.unlocked ? g.board.unlocked.to : null;
    var html = '<div class="board">';
    g.board.cats.forEach(function (c, i) {
      html += '<div class="cat' + (ui.armed === c ? ' armed' : '') + (c === unlocked ? ' new' : '') + '">' +
        '<div class="cat-name">' + key(String(i + 1)) + esc(c) + '</div>';
      C.tiers.forEach(function (tier) {
        var open = E.tileOpen(g, c, tier);
        var locked = open && t.haunt !== null && tier !== 'triple';
        html += '<button type="button" class="tile t-' + tier + (open ? '' : ' taken') + (locked ? ' locked' : '') + '"' +
          (open && !locked ? ' data-pick="' + i + '|' + tier + '"' : ' disabled') +
          ' aria-label="' + esc(c + ', ' + tierName(tier) + (open ? ', pays ' + C.payout[tier] + ' times your bet' : ', taken')) + '">' +
          '<span class="name">' + tierName(tier) + '</span>' +
          '<span class="pays">' + (open ? 'pays ×' + C.payout[tier] : 'taken') + '</span></button>';
      });
      html += '</div>';
    });
    html += '</div>';
    var haunts = controls().filter(function (c) { return !c.hidden; });
    if (haunts.length) html += '<div class="row">' + buttons(haunts) + '</div>';
    return html;
  }

  function stageClaim() {
    var t = game.turn;
    var list = controls();
    var swap = list.filter(function (c) { return c.swap; });
    return questionBlock({ extra: buttons(swap) }) + decidePanel(name(t.answerer) + ', how sure are you?', list.filter(function (c) { return !c.swap; }));
  }

  function stageBets() {
    var g = game, t = g.turn, who = t.bettors[t.idx];
    var list = controls();
    var amounts = list.filter(function (c) { return c.amount; });
    var moves = list.filter(function (c) { return !c.amount; });
    var note = '';
    if (P(who).ghost) {
      note = '<p class="ghost-note">' + name(who) + ' is a ghost: no marbles move. A right call takes ' + C.ghostCallCredit + ' off ' + name(who) + '’s revive cost.</p>';
    } else {
      note = '<div class="amounts">Amount ' + amounts.map(function (c) { return button(c); }).join('') + '</div>';
    }
    var title = name(who) + ', back ' + name(t.answerer) + ' or doubt them?';
    return questionBlock({ small: true }) + decidePanel(title, moves, note);
  }

  function stageAnswer() {
    var t = game.turn;
    return questionBlock({ pick: true }) +
      '<section class="card decide"><h2>' + name(t.answerer) + ' says it out loud. Driver, press the letter.</h2></section>';
  }

  function stagePress() {
    var t = game.turn;
    var dt = E.doubtTotal(game);
    var note = dt ? '<p class="ghost-note">Doubling down also doubles the ' + dt + ' doubted against ' + name(t.answerer) + '.</p>' : '';
    return questionBlock({ small: true }) + decidePanel(name(t.answerer) + ' locked ' + letter(t.option) + '. Double down?', controls(), note);
  }

  function stageSteal() {
    var g = game, t = g.turn, q = E.turnQuestion(g), s = t.steal;
    var pop = '';
    if (ui.stealPop !== t.qid) { ui.stealPop = t.qid; if (!reduceMotion) pop = '<div class="steal-pop" aria-hidden="true"><span>STEAL!</span></div>'; }
    var rows = g.order.filter(function (id) { return id !== t.answerer; }).map(function (id) {
      var p = P(id), can = E.canSteal(g, id), mine = s.picks[id];
      var note = p.ghost ? 'free. Right brings you back' : can ? 'costs ' + C.stealJoin : 'needs ' + C.stealJoin + ' marbles';
      var opts = [0, 1, 2, 3].filter(function (o) { return o !== t.option; }).map(function (o) {
        return '<button type="button" class="pickopt' + (mine === o ? ' picked' : '') + '" data-steal="' + id + '|' + o + '"' + (can ? '' : ' disabled') +
          ' aria-pressed="' + (mine === o) + '"><span class="letter"><span>' + letter(o) + '</span></span>' + esc(q.options[o]) + '</button>';
      }).join('');
      var pass = '<button type="button" class="pickopt pass' + (mine === undefined ? ' picked' : '') + '" data-steal="' + id + '|pass" aria-pressed="' + (mine === undefined) + '">Pass</button>';
      return '<div class="steal-row' + (p.ghost ? ' ghost' : '') + '" style="--seat:' + seatOf(id).color + '">' + shapeOf(id, 30, p.ghost) +
        '<div class="stealer"><b>' + name(id) + '</b><span class="quiet">' + note + '</span></div>' + opts + pass + '</div>';
    }).join('');
    var pot = s.pot + Object.keys(s.picks).filter(function (k) { return !P(+k).ghost; }).length * C.stealJoin;
    return pop + questionBlock({ small: true, steal: true }) +
      '<section class="card decide steal"><div class="decide-head"><h2>' + name(t.answerer) + ' said ' + letter(t.option) + ' and it’s wrong. Steal it!</h2>' +
      '<p class="ghost-note">Right pickers split the pot: <b>' + pot + ' marbles</b> so far. Wrong pickers lose their ' + C.stealJoin + '.</p></div>' +
      '<div class="steal-rows">' + rows + '</div><div class="row">' + buttons(controls()) + '</div></section>';
  }

  function ledger(t) {
    var g = game, rows = [];
    g.order.forEach(function (id) {
      var d = t.deltas[id] || 0, credit = t.ghostCredits[id];
      var why = id === t.answerer ? (t.folded ? 'fold' : 'claim') : (t.bets[id] ? (t.bets[id].move === 'back' ? 'Back' : t.bets[id].move === 'doubt' ? 'Doubt' : '') : '');
      if (t.steal && t.steal.picks[id] !== undefined) why = (why ? why + ' + ' : '') + 'steal';
      if (t.steal && t.steal.revived.indexOf(id) !== -1) { rows.push('<div class="entry pop">' + shapeOf(id, 28) + '<span>' + name(id) + ' <span class="quiet">stole it</span></span><span class="amt">back from the ghosts!</span></div>'); return; }
      if (d) rows.push('<div class="entry pop">' + shapeOf(id, 28) + '<span>' + name(id) + ' <span class="quiet">' + why + '</span></span><span class="amt">' + signed(d) + '</span></div>');
      else if (credit) rows.push('<div class="entry ghosty pop">' + shapeOf(id, 28, true) + '<span>' + name(id) + ' <span class="quiet">right call</span></span><span class="amt">−' + credit + ' revive</span></div>');
    });
    return rows.length ? '<div class="ledger">' + rows.join('') + '</div>' : '';
  }

  function stageReveal() {
    var g = game, t = g.turn, q = E.turnQuestion(g);
    var a = name(t.answerer);
    var head;
    if (t.folded) {
      head = '<div class="verdict wrong pop"><div class="mark">–</div><div><h1>' + a + ' folds.</h1><p>' + esc(q.question) + '</p><p><b>It was ' + letter(q.answer) + ': ' + esc(q.options[q.answer]) + '.</b></p></div></div>';
    } else if (t.right) {
      head = '<div class="verdict right pop"><div class="mark">✓</div><div><h1>Right!</h1><p>' + esc(q.question) + '</p><p><b>' + letter(q.answer) + ': ' + esc(q.options[q.answer]) + '.</b> ' + a + ' knew it.</p></div></div>';
    } else {
      var st = t.steal, stole = st && (st.winners.length || st.revived.length);
      var who = st ? st.winners.concat(st.revived).map(name) : [];
      var line = !st ? '' : stole ? '<p class="steal-line">' + who.join(' and ') + ' stole it' + (st.winners.length ? ': <b>+' + st.share + ' each</b>' : '') + '.</p>'
        : '<p class="steal-line">Nobody stole it. Mr. Pickles keeps the pot.</p>';
      head = '<div class="verdict ' + (stole ? 'right' : 'wrong') + ' pop"><div class="mark">' + (stole ? '✓' : '✗') + '</div><div><h1>' + (stole ? 'Stolen!' : 'Wrong!') + '</h1><p>' + esc(q.question) + '</p><p><b>It was ' + letter(q.answer) + ': ' + esc(q.options[q.answer]) + '.</b> ' + a + ' said ' + letter(t.option) + '.</p>' + line + '</div></div>';
    }
    var ghostsNow = (t.newGhosts || []).map(function (id) {
      return '<div class="speech pop"><span class="by">Mr. Pickles</span>' + name(id) + ' is out of marbles. ' + name(id) + ' stays with us… for now.</div>';
    }).join('');
    var fact = q.note ? '<p class="quiet">' + esc(q.note) + '</p>' : '';
    return '<section class="card decide">' + head + fact + ledger(t) + '</section>' + ghostsNow +
      '<div class="row">' + buttons(controls()) + '</div>';
  }

  function stagePuzzle(qid, revealed, result, prompt) {
    var q = E.question(qid);
    var res = '';
    if (result) res = '<p class="speech pop">' + result + '</p>';
    return '<section class="card beat"><div class="beat-inner">' +
      '<p class="quiet" style="font-size:var(--t-1);margin:0">' + prompt + '</p>' +
      '<div class="rebus" role="img" aria-label="Rebus puzzle">' + esc(q.puzzle) + '</div>' +
      (revealed ? '<div class="rebus-answer pop">' + esc(q.answer) + '</div>' : '') + res +
      '<div class="beat-actions">' + buttons(controls()) + '</div></div></section>';
  }

  function stageShow() {
    var s = game.show;
    var result = s.solved === true ? 'Solved! Everyone alive wins ' + C.showPrize + ' marbles, and the audience loves it.' :
      s.solved === false ? 'Missed. The audience groans.' : '';
    return stagePuzzle(s.qid, s.revealed, result, 'Emoji rebus. Say the word or phrase it spells.');
  }

  function beat(art, speaker, line, extra) {
    return '<section class="beat"><div class="beat-inner host">' + art +
      '<div class="speech pop"><span class="by">' + speaker + '</span>' + line + '</div>' + (extra || '') +
      '<div class="beat-actions">' + buttons(controls()) + '</div></div></section>';
  }

  function stageTitle() {
    var g = game;
    var cast = g.order.map(function (id) { return '<span>' + shapeOf(id, 36) + name(id) + '</span>'; }).join('');
    return '<section class="beat"><div class="beat-inner title-card">' +
      '<h1 class="show">Are We Home Yet?</h1><div class="ep">Episode 1: The Long Way Home</div>' +
      '<div class="starring">' + cast + '</div>' +
      '<div class="beat-actions">' + buttons(controls()) + '</div></div></section>';
  }

  function stagePlace() {
    var g = game, last = g.set === C.sets - 1;
    var line = last ? 'Last stop before ' + esc(g.home) + '. Get the ratings up to ' + g.starsTarget + ' Gold Stars or the finale won’t air.' :
      C.turnsPerSet + ' claims and one show round. Fewest marbles at the end becomes a ghost.';
    return '<section class="beat"><div class="beat-inner place-card">' +
      '<h1 class="pop">' + esc(g.places[g.set]) + '</h1><p class="note">Stop ' + (g.set + 1) + ' of ' + C.sets + '. ' + line + '</p>' +
      '<div class="map-wrap">' + Art.map(g.places, g.home, g.set) + '</div>' +
      '<div class="beat-actions">' + buttons(controls()) + '</div></div></section>';
  }

  function stageCheckpoint() {
    var g = game, cp = g.checkpoint, line, extra = '';
    if (cp.last !== null) {
      var low = P(cp.last).marbles;
      line = name(cp.last) + ' has the fewest marbles, ' + low + '. ' + name(cp.last) + ' stays with us… for now.';
      if (cp.tied) extra = '<p class="note">' + cp.tied.map(name).join(' and ') + ' tied, so a coin flip chose.</p>';
    } else {
      line = 'Only one of you is still alive, so nobody new turns into a ghost.';
    }
    if (cp.waiting.length) extra += '<p class="note">Next: the group decides whether to bring back ' + cp.waiting.map(name).join(' and ') + '.</p>';
    return beat(Art.pickles('sly'), 'Mr. Pickles', line, extra);
  }

  function stageRevive() {
    var g = game, r = g.revive, gid = r.current;
    if (r.mode === 'rebus') {
      var res = r.result === 'solved' ? name(gid) + ' is back with ' + P(gid).marbles + ' marbles!' :
        r.result === 'missed' ? name(gid) + ' stays a ghost ' + (g.set >= C.sets - 2 ? 'for the last stop.' : 'until the next checkpoint.') : '';
      return stagePuzzle(r.qid, r.revealed, res, 'Free rebus for ' + name(gid) + '. Everyone shouts; the driver marks it.');
    }
    var cost = E.reviveCost(g, gid), base = C.reviveCost;
    var off = base - cost;
    var line = 'Bringing ' + name(gid) + ' back costs ' + cost + ' marbles' + (off ? ' (' + name(gid) + '’s right calls took ' + off + ' off)' : '') + '.';
    if (r.result === 'paid') line = name(gid) + ' is back with ' + P(gid).marbles + ' marbles!';
    if (r.result === 'skipped') line = name(gid) + ' stays a ghost ' + (g.set >= C.sets - 2 ? 'for the last stop.' : 'until the next checkpoint.');
    return beat(Art.pickles(r.result === 'paid' ? 'grin' : 'sly'), 'Mr. Pickles', line);
  }

  function stageFinale() {
    var g = game, aired = g.stars >= g.starsTarget;
    var alive = E.living(g), gone = E.ghosts(g);
    var line = aired ?
      g.stars + ' Gold Stars! Roll the finale! ' + (alive.length ? alive.map(name).join(', ') + ' ride home to ' + esc(g.home) + '.' : '') :
      'Only ' + g.stars + ' of ' + g.starsTarget + ' Gold Stars. No finale today, kids. Same time tomorrow?';
    var extra = gone.length ? '<p class="note">' + gone.map(name).join(' and ') + (gone.length > 1 ? ' stay' : ' stays') + ' in the cartoon.</p>' : '';
    return beat(Art.pickles(aired ? 'grin' : 'sly'), 'Mr. Pickles', line, extra);
  }

  function stageResults() {
    var g = game, aired = g.stars >= g.starsTarget;
    var rows = E.standings(g).map(function (id, i) {
      var p = P(id);
      var note = p.ghost ? 'stays in the cartoon' : aired ? 'home' : 'still on the show';
      return '<div class="entry' + (p.ghost ? ' ghosty' : '') + ' pop" style="animation-delay:' + i * 120 + 'ms">' + shapeOf(id, 36, p.ghost) +
        '<span><b>' + name(id) + '</b> <span class="quiet">' + note + '</span></span><span class="amt">' + p.marbles + '</span></div>';
    }).join('');
    var top = E.standings(g)[0];
    var head = P(top).ghost ? 'Nobody made it out.' : name(top) + ' wins the episode';
    return '<section class="card decide"><div class="verdict right"><div class="mark">' + Art.star(64) + '</div><div><h1>' + head + '</h1>' +
      '<p>' + (aired ? 'The finale aired with ' + g.stars + ' Gold Stars.' : 'The ratings fell short: ' + g.stars + ' of ' + g.starsTarget + ' Gold Stars.') + '</p></div></div>' +
      '<div class="ledger" style="grid-template-columns:1fr">' + rows + '</div>' +
      '<div class="row">' + buttons(controls()) + '</div></section>';
  }

  function stageSetup() {
    var saved = loadSaved();
    var names = ui.prefill || ['', '', '', ''];
    var rows = SEATS.map(function (s, i) {
      return '<label class="name-row">' + Art.shape(s.shape, s.color, 40) +
        '<input name="p' + i + '" maxlength="14" autocomplete="off" placeholder="' + (i < 2 ? 'Player ' + (i + 1) : 'Player ' + (i + 1) + ' (optional)') + '" value="' + esc(names[i] || '') + '" aria-label="' + s.label + ' player name"></label>';
    }).join('');
    return '<section class="setup"><form id="setup" class="card" autocomplete="off">' +
      '<h1>Who’s on the show?</h1><p class="quiet">2 to 4 players. One person drives; everyone watches this screen.</p>' + rows +
      (ui.error ? '<div class="error" role="alert">' + esc(ui.error) + '</div>' : '') +
      '<div class="row"><button class="btn go wide big" type="submit"><span class="main">Start the episode</span><span class="sub">turn order is random</span></button>' +
      (saved && saved.game && saved.game.phase !== 'results' ? '<button class="btn big" type="button" id="resume"><span class="main">Resume</span><span class="sub">the unfinished episode</span></button>' : '') +
      '</div></form></section>';
  }

  var STAGES = {
    title: stageTitle,
    host: function () {
      return beat(Art.pickles('grin'), 'Mr. Pickles', 'Welcome back to Are We Home Yet? Our kids are heading home today. Bet big, keep the audience gasping, and maybe they’ll get there!');
    },
    map: function () {
      var g = game;
      return '<section class="beat"><div class="map-beat">' +
        '<div class="map-say">' + Art.scroll() + '<p class="speech pop"><span class="by">Captain Scroll</span>Three stops, then home! ' +
        g.places.map(esc).join(', ') + ', then ' + esc(g.home) + '!</p></div>' +
        '<div class="map-wrap">' + Art.map(g.places, g.home, -1) + '</div>' +
        '<div class="beat-actions">' + buttons(controls()) + '</div></div></section>';
    },
    place: stagePlace, board: stageBoard, claim: stageClaim, bets: stageBets, answer: stageAnswer,
    press: stagePress, steal: stageSteal, reveal: stageReveal, show: stageShow, checkpoint: stageCheckpoint, revive: stageRevive,
    finale: stageFinale, results: stageResults
  };

  var STORY = ['title', 'host', 'map', 'place', 'checkpoint', 'revive', 'finale', 'results', 'show'];
  // Story beats play over the pixel landscape; play happens on open sky.
  var SCENE = ['title', 'host', 'map', 'place', 'checkpoint', 'revive', 'finale', 'results'];

  var drawnScene = null;
  function backdrop(kind) {
    if (drawnScene === kind) return;
    drawnScene = kind;
    Art.scene($('bg'), { pickles: kind === 'splash', seed: 7 });
  }

  function renderSplash() {
    var el = $('splash');
    if (!ui.splash) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('button');
      el.id = 'splash';
      el.type = 'button';
      el.className = 'splash-screen';
      el.setAttribute('aria-label', 'Start: press any key');
      el.innerHTML = '<div class="logo"><h1>Are We<br>Home Yet?</h1><div class="tag">a game show you can’t leave</div></div>' +
        '<div class="press">Press any key</div>';
      document.body.appendChild(el);
      el.focus();
    }
  }

  function leaveSplash() {
    ui.splash = false;
    render();
  }

  function renderKeys() {
    var el = $('keys');
    if (!game) { el.innerHTML = ''; return; }
    var list = controls();
    var phase = game.phase, extra = [];
    if (phase === 'board') extra.push('<span>' + key('1') + '–' + key(String(game.board.cats.length)) + ' category, then ' + key('S') + key('D') + key('T') + '</span>');
    if (phase === 'answer') extra.push('<span>' + key('A') + '–' + key('D') + ' lock the answer</span>');
    el.innerHTML = extra.join('') + list.filter(function (c) { return !c.hidden && !c.amount; }).map(function (c) {
      return '<span>' + key(c.k) + ' ' + esc(c.label) + '</span>';
    }).join('') + '<span>' + key('Z') + ' undo</span><span>' + key('?') + ' rules and keys</span>';
  }

  function render() {
    document.body.dataset.phase = ui.splash ? 'splash' : game ? game.phase : 'setup';
    var sceneOn = ui.splash || !game || SCENE.indexOf(game.phase) !== -1;
    document.body.classList.toggle('scene', sceneOn);
    if (sceneOn) backdrop(ui.splash ? 'splash' : 'story');
    renderSplash();
    var app = $('app');
    app.hidden = ui.splash;
    if (ui.splash) return;
    app.classList.toggle('story', !game || STORY.indexOf(game.phase) !== -1);
    renderBanner();
    $('stage').innerHTML = game ? STAGES[game.phase]() : stageSetup();
    renderSeats();
    renderJar();
    renderKeys();
    if (!game) {
      var first = document.querySelector('#setup input');
      if (first && document.activeElement === document.body) first.focus();
    }
  }

  // ---------- help ----------

  function showHelp() {
    var o = $('overlay');
    o.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-labelledby="help-title">' +
      '<h2 id="help-title">How a turn works</h2><dl>' +
      '<dt>Pick</dt><dd>The player in the banner picks a tile. Single pays ×1, Double ×2, Triple ×3.</dd>' +
      '<dt>Claim</dt><dd>They bet that they know the answer, without saying it. Or fold for ' + C.foldCost + '.</dd>' +
      '<dt>Back or Doubt</dt><dd>Everyone else, in turn. A Back wins with the claimer; a Doubt wins if they’re wrong. Nobody names an option.</dd>' +
      '<dt>Answer</dt><dd>The claimer says it out loud. The driver locks it in.</dd>' +
      '<dt>Double down</dt><dd>The claimer can double their bet and every Doubt before the reveal.</dd>' +
      '<dt>Steal</dt><dd>If the claimer is wrong, everyone else can steal: tap one of the other answers or pass. Joining costs ' + C.stealJoin + '; ghosts join free. Right pickers split the claimer’s lost bet plus the joining fees, and a right ghost comes back to life.</dd>' +
      '<dt>Gold Stars</dt><dd>The ratings. Big claims, Triples, Doubts, double downs and caught bluffs push them up. ' + C.starsTarget + ' airs the finale and lets everyone still alive go home.</dd>' +
      '<dt>Ghosts</dt><dd>0 marbles, or fewest marbles at a checkpoint, makes you a ghost. Ghosts get no questions but Back or Doubt for free: each right call takes ' + C.ghostCallCredit + ' off their revive cost. Once per stop a ghost can haunt the player picking, who must take a Triple.</dd>' +
      '<dt>Revive</dt><dd>At a checkpoint the living chip in to bring a ghost back, or try a free rebus.</dd>' +
      '<dt>Keys</dt><dd>Enter continues. Z undoes. M mutes the sound. Letters on each button do the same as clicking.</dd>' +
      '</dl><div class="row" style="margin-top:var(--s4)">' +
      '<button type="button" class="btn go" data-close><span class="main">Back to the game</span><span class="k">Esc</span></button>' +
      (game ? '<button type="button" class="btn" id="quit"><span class="main">Quit to the cast screen</span><span class="sub">ends this episode</span></button>' : '') +
      '</div></div>';
    o.hidden = false;
    o.querySelector('[data-close]').focus();
  }
  function closeOverlay() { $('overlay').hidden = true; }

  // ---------- input ----------

  function runKey(k) {
    var list = controls();
    for (var i = 0; i < list.length; i++) {
      if (list[i].k.toUpperCase() === k.toUpperCase()) {
        if (list[i].off) { toast(list[i].sub || 'Not available.'); return true; }
        list[i].run();
        return true;
      }
    }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ui.splash) { e.preventDefault(); leaveSplash(); return; }
    var inInput = e.target && e.target.tagName === 'INPUT';
    if (!$('overlay').hidden) {
      if (e.key === 'Escape') { closeOverlay(); e.preventDefault(); }
      return;
    }
    if (inInput) return;
    if (e.key === '?' || e.key === 'Escape') { showHelp(); e.preventDefault(); return; }
    if (!game) return;
    if (e.key === 'z' || e.key === 'Z') { undo(); e.preventDefault(); return; }
    if ((e.key === 'm' || e.key === 'M') && game.phase !== 'board') { toggleMute(); e.preventDefault(); return; }
    var k = e.key === ' ' ? 'Enter' : e.key;
    if (k === 'Enter' && e.target && e.target.tagName === 'BUTTON' && e.target.dataset.k !== 'Enter') return; // let focused buttons click
    if (runKey(k)) e.preventDefault();
  });

  document.addEventListener('click', function (e) {
    if (ui.splash) { leaveSplash(); return; }
    var el = e.target.closest('button');
    if (!el || el.disabled) return;
    if (el.id === 'resume') {
      var saved = loadSaved();
      if (saved && saved.game) { game = saved.game; past = saved.past || []; shown = {}; render(); }
      return;
    }
    if (el.id === 'quit') { quitToSetup(); return; }
    if (el.hasAttribute('data-close')) { closeOverlay(); return; }
    if (el.dataset.steal) {
      var sp = el.dataset.steal.split('|');
      dispatch({ type: 'stealPick', player: +sp[0], option: sp[1] === 'pass' ? null : +sp[1] });
      return;
    }
    if (el.dataset.pick) {
      var parts = el.dataset.pick.split('|');
      dispatch({ type: 'pickTile', category: game.board.cats[+parts[0]], tier: parts[1] });
      return;
    }
    if (el.dataset.k) runKey(el.dataset.k);
  });

  $('overlay').addEventListener('click', function (e) { if (e.target.id === 'overlay') closeOverlay(); });

  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'setup') return;
    e.preventDefault();
    var names = [0, 1, 2, 3].map(function (i) { return e.target.elements['p' + i].value; });
    startGame(names);
  });

  // ---------- boot ----------
  var saved = loadSaved();
  if (saved && saved.game && saved.game.v === 1 && saved.game.phase !== 'results') ui.prefill = saved.game.players.map(function (p) { return p.name; });
  render();
})();
