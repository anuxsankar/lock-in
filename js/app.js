/*
 * Lock-In UI: renders the engine state into four bands (banner, stage, rail,
 * key strip) and maps the driver's keys and clicks to engine actions.
 */
(function () {
  'use strict';

  var LockIn = window.LockIn;
  var SEATS = LockIn.SEATS;
  var CONFIG = LockIn.CONFIG;
  var bank = window.LOCKIN_QUESTIONS;
  var E = LockIn.makeEngine(bank);
  var LETTERS = ['A', 'B', 'C', 'D'];
  var TIER_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  var SAVE_KEY = 'lockin.save.v1';
  var NAMES_KEY = 'lockin.names.v1';

  // Seconds on the banner timer per phase. The timer is a guide, not a rule:
  // nothing happens automatically when it runs out.
  var TIMERS = { board: 10, claim: 10, bet: 10, press: 5, steal: 15, stealAnswer: 10, finalWager: 10, finalAnswer: 10, order: 30 };

  var game = null;       // engine state, or null on the setup screen
  var history = [];      // earlier engine states, for undo
  var ui = freshUi();    // input in progress (selection, typed digits)
  var timerKey = null;
  var lateTimeout = null;

  function freshUi() {
    return { col: null, stake: null, move: null, amount: null, bidder: null, buffer: '', guesses: {} };
  }

  // ---------- small helpers ----------

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function key(k) { return '<span class="k">' + esc(k) + '</span>'; }

  function shape(seat, size) {
    var s = SEATS[seat];
    var c = s.color;
    var inner = {
      circle: '<circle cx="12" cy="12" r="10" fill="' + c + '"/>',
      triangle: '<path d="M12 2 L22.5 21 H1.5 Z" fill="' + c + '"/>',
      square: '<rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="' + c + '"/>',
      diamond: '<path d="M12 1 L23 12 L12 23 L1 12 Z" fill="' + c + '"/>'
    }[s.shape];
    var st = size ? ' style="width:' + size + ';height:' + size + '"' : '';
    return '<svg class="shape" viewBox="0 0 24 24"' + st + ' role="img" aria-label="' + s.label + ' ' + s.shape + '">' + inner + '</svg>';
  }

  function P(id) { return game.players[id]; }
  function nameOf(id) { return esc(P(id).name); }
  function colorOf(id) { return SEATS[P(id).seat].color; }

  function signed(n) { return (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n); }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }

  // Seat order on the rail: turn order once it is set, else seat order.
  function railOrder() {
    if (!game) return [];
    if (game.order.length) return E.actOrder(game);
    return game.players.map(function (p) { return p.id; });
  }

  // ---------- state changes ----------

  function dispatch(action) {
    try {
      var next = E.reduce(game, action);
      history.push(game);
      if (history.length > 300) history.shift();
      var phaseChanged = next.phase !== game.phase || actorOf(next) !== actorOf(game);
      game = next;
      if (phaseChanged) ui = freshUi();
      save();
      render();
    } catch (e) {
      if (e.rule) toast(e.message); else { console.error(e); toast('Something went wrong: ' + e.message); }
    }
  }

  function undo() {
    if (!history.length) { toast('Nothing to undo.'); return; }
    game = history.pop();
    ui = freshUi();
    save();
    render();
    toast('Undone.');
  }

  function save() {
    try {
      if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
      else localStorage.removeItem(SAVE_KEY);
    } catch (e) { /* private mode: no saving */ }
  }

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
  }

  function savedNames() {
    try { return JSON.parse(localStorage.getItem(NAMES_KEY) || '[]'); } catch (e) { return []; }
  }

  function startGame(names) {
    try {
      game = E.start(names);
      localStorage.setItem(NAMES_KEY, JSON.stringify(names));
    } catch (e) { toast(e.message); return; }
    history = [];
    ui = freshUi();
    save();
    render();
  }

  function newPlayers() {
    game = null;
    history = [];
    ui = freshUi();
    save();
    render();
  }

  // ---------- who is acting ----------

  function actorOf(g) {
    if (!g) return null;
    var t = g.turn;
    switch (g.phase) {
      case 'board': case 'claim': case 'answer': case 'press': return t.answerer;
      case 'bet': return t.bettors[t.betIdx];
      case 'stealAnswer': return t.steal.winner;
      case 'finalWager': case 'finalAnswer': return g.final.order[g.final.idx];
      case 'reveal': return t.answerer;
      case 'stealReveal': return t.steal.winner;
      case 'results': return E.standings(g)[0];
      default: return null;
    }
  }

  // ---------- banner ----------

  function bannerFor() {
    if (!game) return { text: 'Who’s playing?', rule: 'Two to four players. One person drives the keyboard for everyone.' };
    var t = game.turn;
    var a = actorOf(game);
    var who = a !== null ? '<span class="who">' + nameOf(a) + '</span>: ' : '';
    switch (game.phase) {
      case 'order': return { text: 'CLOSEST GUESS: everyone guess the number', rule: 'Closest goes first, the others follow by how close they were.' };
      case 'orderReveal': return { text: 'Turn order is set', rule: 'Seats on the rail are now in turn order, left to right.' };
      case 'act': return game.act === 0
        ? { text: 'ACT 1: the category board', rule: 'Everyone starts with ' + CONFIG.startChips + ' chips. Two laps around the table.' }
        : { text: 'ACT 2: stakes double', rule: 'Fresh board, minimum stake ' + E.minStake(game) + ', and the turn order reverses.' };
      case 'board': return { text: who + 'pick a category and difficulty', rule: E.mustTakeHard(game, a) ? 'You still owe a Hard tile this act, so it has to be Hard.' : 'Harder tiles pay better odds.' };
      case 'claim': return { text: who + 'do you know it? Claim a stake or fold', rule: 'Don’t say the answer yet!' };
      case 'bet': return { text: who + 'Back, Doubt or Pass', rule: 'No naming answers! ' + nameOf(t.answerer) + ' staked ' + t.stake + '.' };
      case 'answer': return { text: '<span class="who">' + nameOf(t.answerer) + '</span>: say your answer out loud', rule: 'Bets are closed. The driver locks the answer.' };
      case 'press': return { text: who + 'Press or hold? Everyone else, react!', rule: 'Press doubles your stake and every Doubt. Backs stay the same.' };
      case 'reveal': return t.result === 'right'
        ? { text: who + 'Right!', rule: t.log.join(' ') }
        : { text: who + 'Wrong. Steal is open', rule: 'The correct answer stays hidden.' };
      case 'steal': return { text: (game.turn.steal.round === 2 ? 'LAST STEAL' : 'STEAL') + ': shout your bids!', rule: 'Highest bid answers. The winner pays their bid whatever happens.' + (E.remainingOptions(game).length === 2 ? ' Two options left: pure 50-50.' : '') };
      case 'stealAnswer': return { text: who + 'say your answer', rule: 'For a pot of ' + t.pot + '.' };
      case 'stealReveal': return t.steal.result === 'right'
        ? { text: who + 'steal is good!', rule: t.log[t.log.length - 1] }
        : { text: who + 'missed the steal', rule: t.steal.round === 1 ? 'One last steal for whoever hasn’t tried.' : 'That was the last steal.' };
      case 'settle': return { text: 'Nobody got it', rule: t.log[t.log.length - 1] };
      case 'finalIntro': return { text: 'FINAL WAGER', rule: 'One question for everyone. Wager first, from last place up.' };
      case 'finalWager': return { text: who + 'wager, from last place up', rule: 'Anything from 0 to all your chips.' };
      case 'finalAnswer': return { text: who + 'tell the driver your answer', rule: 'Quietly! The screen only shows a padlock.' };
      case 'finalReveal': return { text: 'The answer is ' + LETTERS[E.question(game.final.qid).answer], rule: 'Right answers win their wager, wrong ones lose it.' };
      case 'results': return { text: who + 'wins!', rule: 'Final score is chips minus any loans.' };
    }
    return { text: '', rule: '' };
  }

  function renderBanner() {
    var b = bannerFor();
    var banner = $('banner');
    var a = actorOf(game);
    banner.classList.toggle('neutral', a === null);
    banner.style.setProperty('--actor', a !== null ? colorOf(a) : '');
    $('banner-text').innerHTML = b.text;
    $('banner-rule').innerHTML = b.rule || '';

    var pills = [];
    if (game && game.phase !== 'order' && game.phase !== 'orderReveal') {
      if (game.board) {
        pills.push('<span class="pill">Act ' + (game.act + 1) + '</span>');
        pills.push('<span class="pill">Turn ' + Math.min(game.turnNumber + 1, game.turnsPerAct * 2) + ' of ' + game.turnsPerAct * 2 + '</span>');
        if (game.act === 1) pills.push('<span class="pill">Min stake ' + E.minStake(game) + '</span>');
      } else if (game.final) {
        pills.push('<span class="pill">Final</span>');
      }
      pills.push('<span class="pill jackpot' + (game.jackpot >= 10 ? ' hot' : '') + '">Jackpot ' + game.jackpot + '</span>');
    }
    $('banner-pills').innerHTML = pills.join('');

    // Timer: restart only when the phase or actor changes.
    var k = game ? game.phase + ':' + a + ':' + game.turnNumber : 'setup';
    var secs = game ? TIMERS[game.phase] : null;
    if (k !== timerKey) {
      timerKey = k;
      var bar = $('timer-bar');
      banner.classList.remove('late');
      clearTimeout(lateTimeout);
      bar.className = 'timer-bar';
      void bar.offsetWidth; // restart the animation
      if (secs) {
        bar.style.setProperty('--secs', secs + 's');
        bar.classList.add('run');
        lateTimeout = setTimeout(function () { banner.classList.add('late'); }, Math.max(0, secs - 3) * 1000);
      } else {
        bar.classList.add('off');
      }
    }
  }

  // ---------- rail ----------

  function renderRail() {
    var html = '';
    var order = railOrder();
    var a = actorOf(game);
    var leader = null;
    if (game && game.phase !== 'order') {
      var st = E.standings(game);
      if (st.length > 1 && E.score(game, st[0]) > E.score(game, st[1])) leader = st[0];
    }
    var showDeltas = game && ['reveal', 'stealReveal', 'settle'].indexOf(game.phase) !== -1;
    var stealing = game && game.phase === 'steal';
    var eligible = stealing ? E.stealEligible(game) : [];

    for (var pos = 0; pos < CONFIG.maxPlayers; pos++) {
      if (!game || pos >= order.length) {
        html += '<div class="seat empty" style="--c:' + SEATS[pos].color + '">' + shape(pos) + '<div class="nm">' + (game ? '' : 'Seat ' + (pos + 1)) + '</div></div>';
        continue;
      }
      var id = order[pos];
      var p = P(id);
      var cls = 'seat';
      if (a !== null) cls += (id === a ? ' acting' : ' dim');
      if (stealing && eligible.indexOf(id) === -1) cls += ' dim';
      var tags = [];
      if (id === leader && game.phase !== 'order' && game.phase !== 'orderReveal') tags.push('<span class="tag lead">1st</span>');
      if (game.board && !p.hardTaken[game.act] && game.phase !== 'act') tags.push('<span class="tag" title="Still owes a Hard tile this act">H owed</span>');
      if (p.loans) tags.push('<span class="tag" title="Loans come off the final score">IOU −' + p.loans + '</span>');
      if (stealing && eligible.indexOf(id) !== -1) tags.push('<span class="tag">can bid</span>');
      var delta = '';
      if (showDeltas && game.turn && game.turn.deltas[id]) {
        var d = game.turn.deltas[id];
        delta = '<div class="delta' + (d < 0 ? ' neg' : '') + '">' + signed(d) + '</div>';
      }
      if (game.phase === 'finalReveal' && game.final.deltas[id] !== undefined) {
        var fd = game.final.deltas[id];
        delta = '<div class="delta' + (fd < 0 ? ' neg' : '') + '">' + signed(fd) + '</div>';
      }
      html += '<div class="' + cls + '" style="--c:' + colorOf(id) + '">' + delta + shape(p.seat) +
        '<div class="nm">' + esc(p.name) + '</div>' +
        '<div class="ch">' + p.chips + ' <small>chips</small></div>' +
        '<div class="status">' + tags.join('') + '</div>' +
        '<div class="move">' + moveLine(id) + '</div>' +
        (stealing || game.phase === 'order' ? '<span class="k keynum">' + (pos + 1) + '</span>' : '') +
        '</div>';
    }
    $('rail').innerHTML = html;
  }

  function moveLine(id) {
    var t = game.turn;
    if (game.phase === 'finalWager' || game.phase === 'finalAnswer' || game.phase === 'finalReveal') {
      var f = game.final;
      var w = f.wagers[id];
      var s = w !== undefined ? 'Wager <b>' + w + '</b>' : 'Wagers ' + (f.order.indexOf(id) + 1) + nth(f.order.indexOf(id) + 1);
      if (f.answers[id] !== undefined) s += game.phase === 'finalReveal' ? ' · said <b>' + LETTERS[f.answers[id]] + '</b>' : ' · 🔒 locked';
      return s;
    }
    if (game.phase === 'orderReveal' || game.phase === 'order') {
      if (game.guess && game.guess.ranked) {
        var i = game.guess.ranked.indexOf(id);
        return 'Goes <b>' + (i + 1) + nth(i + 1) + '</b>';
      }
      return '';
    }
    if (!t) return '';
    if (id === t.answerer) {
      if (t.folded) return 'Folded';
      if (t.stake) return 'Stake <b>' + t.stake + (t.pressed ? ' ×2' : '') + '</b>';
      return 'Answering';
    }
    var b = t.bets[id];
    if (t.steal && t.steal.top && t.steal.top.player === id && game.phase === 'steal') return 'Top bid <b>' + t.steal.top.amount + '</b>';
    if (t.steal && t.steal.winner === id) return 'Stole for <b>' + t.steal.bids[t.steal.bids.length - 1].amount + '</b>';
    if (!b) return game.phase === 'bet' ? '…' : '';
    if (b.move === 'back') return '▲ Back <b>' + b.amount + '</b>';
    if (b.move === 'doubt') return '▼ Doubt <b>' + b.amount + (t.pressed ? ' ×2' : '') + '</b>';
    return '– Pass';
  }

  function nth(n) { return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'; }

  // ---------- key strip ----------

  var KEYS = {
    setup: [['Enter', 'Start'], ['Tab', 'Next seat']],
    order: [['Enter', 'Lock guesses'], ['Ctrl R', 'Roll dice instead']],
    orderReveal: [['Space', 'Continue']],
    act: [['Space', 'Continue']],
    board: [['1–5', 'Category'], ['E M H', 'Difficulty']],
    claim: [['← →', 'Stake'], ['1–9, 0=10', 'Stake'], ['Enter', 'Claim'], ['F', 'Fold']],
    bet: [['B', 'Back'], ['D', 'Doubt'], ['P', 'Pass'], ['1–9, 0=10', 'Amount'], ['Enter', 'Confirm']],
    answer: [['A–D', 'Lock answer']],
    press: [['X', 'Press'], ['Space', 'Hold']],
    reveal: [['Space', 'Continue']],
    steal: [['1–4', 'Bidder'], ['Digits', 'Amount'], ['Enter', 'Bid / Sold'], ['N', 'No bids']],
    stealAnswer: [['A–D', 'Lock answer']],
    stealReveal: [['Space', 'Continue']],
    settle: [['Space', 'Continue']],
    finalIntro: [['Space', 'Continue']],
    finalWager: [['Digits', 'Wager'], ['Enter', 'Confirm']],
    finalAnswer: [['A–D', 'Lock answer']],
    finalReveal: [['Space', 'Results']],
    results: [['Enter', 'Play again'], ['N', 'New players']]
  };

  function renderKeys() {
    var list = (KEYS[game ? game.phase : 'setup'] || []).slice();
    if (game) list.push(['Z', 'Undo']);
    list.push(['Esc', 'Rules']);
    $('keys').innerHTML = list.map(function (k) { return '<span>' + key(k[0]) + k[1] + '</span>'; }).join('');
  }

  // ---------- stage ----------

  function renderStage() {
    var s = $('stage');
    var fn = STAGES[game ? game.phase : 'setup'];
    s.innerHTML = fn ? fn() : '';
    var focus = s.querySelector('[data-autofocus]');
    if (focus && document.activeElement !== focus) focus.focus();
  }

  function questionCard(small) {
    var t = game.turn;
    var q = E.question(t.qid);
    return '<div class="chips-tag"><span class="chip-tag">' + esc(t.category) + '</span><span class="chip-tag">' + TIER_LABEL[t.tier] + ' pays ' + CONFIG.odds[t.tier] + ' to 1</span></div>' +
      '<div class="question' + (small ? ' small' : '') + '">' + esc(q.question) + '</div>';
  }

  // opts: { clickable: bool, locked: idx, reveal: bool }
  function optionsGrid(opts) {
    var t = game.turn;
    var q = E.question(t.qid);
    var remaining = E.remainingOptions(game);
    return '<div class="options' + (opts.big ? '' : ' compact') + '">' + q.options.map(function (text, i) {
      var cls = 'option';
      var badge = '';
      var out = remaining.indexOf(i) === -1;
      if (opts.reveal && i === opts.locked) {
        cls += i === q.answer ? ' right' : ' wrong';
        badge = i === q.answer ? '<span class="badge">✓ RIGHT</span>' : '<span class="badge">✗ WRONG</span>';
      } else if (opts.showAnswer && i === q.answer) {
        cls += ' right'; badge = '<span class="badge">✓ ANSWER</span>';
      } else if (out) {
        cls += ' out';
      } else if (i === opts.locked) {
        cls += ' locked'; badge = '<span class="badge">🔒 LOCKED</span>';
      }
      var tag = opts.clickable && !out ? 'button' : 'div';
      var attrs = opts.clickable && !out ? ' data-act="option" data-i="' + i + '"' : '';
      return '<' + tag + ' class="' + cls + '"' + attrs + '><span class="letter">' + LETTERS[i] + '</span><span>' + esc(text) + '</span>' + badge + '</' + tag + '>';
    }).join('') + '</div>';
  }

  var STAGES = {
    setup: function () {
      var names = savedNames();
      var saved = loadSaved();
      var resume = saved && saved.phase !== 'results'
        ? '<button class="btn" data-act="resume">Resume the saved game (' + saved.players.map(function (p) { return esc(p.name); }).join(', ') + ')</button>' : '';
      var fields = SEATS.map(function (s, i) {
        return '<div class="name-field">' + shape(i, '2.4rem') + '<label for="name' + i + '">' + s.label + '</label>' +
          '<input id="name' + i + '" maxlength="14" autocomplete="off" placeholder="Player ' + (i + 1) + (i >= 2 ? ' (optional)' : '') + '" value="' + esc(names[i] || '') + '"' + (i === 0 ? ' data-autofocus' : '') + '></div>';
      }).join('');
      return '<div class="title">LOCK-IN</div>' +
        '<div class="subtitle">Bet that you know it before you say it. Everyone else bets on whether you really do.</div>' +
        '<div class="setup-grid">' + fields + '</div>' +
        '<div class="row"><button class="btn primary big" data-act="start">' + key('Enter') + ' Start</button>' + resume + '</div>';
    },

    order: function () {
      var q = E.question(game.guess.qid);
      var rows = game.players.map(function (p, i) {
        return '<div class="rankrow">' + shape(p.seat, '2rem') + '<span class="nm">' + esc(p.name) + '</span>' +
          '<input class="guess-input" inputmode="decimal" data-guess="' + p.id + '" value="' + esc(ui.guesses[p.id] || '') + '"' + (i === 0 ? ' data-autofocus' : '') + ' aria-label="' + esc(p.name) + '’s guess"></div>';
      }).join('');
      return '<div class="label">Closest guess goes first</div>' +
        '<div class="question">' + esc(q.question) + '</div>' +
        '<div class="ranklist">' + rows + '</div>' +
        '<div class="row"><button class="btn primary" data-act="guesses">' + key('Enter') + ' Lock guesses</button>' +
        '<button class="btn" data-act="roll">' + key('Ctrl R') + ' Roll dice instead</button></div>';
    },

    orderReveal: function () {
      var g = game.guess;
      var head, rows;
      if (g.rolled) {
        head = '<div class="label">Dice roll</div>';
        rows = g.ranked.map(function (id, i) {
          return '<div class="rankrow"><span class="pos">' + (i + 1) + '</span>' + shape(P(id).seat, '2rem') + '<span class="nm">' + nameOf(id) + '</span><span class="big">⚀ ' + g.rolls[id] + '</span></div>';
        }).join('');
      } else {
        var q = E.question(g.qid);
        head = '<div class="question small">' + esc(q.question) + '</div><div class="label">The answer</div><div class="hero" style="font-size:3.5rem">' + q.answer + (q.unit ? ' ' + esc(q.unit) : '') + '</div>';
        rows = g.ranked.map(function (id, i) {
          var off = Math.abs(g.values[id] - q.answer);
          return '<div class="rankrow"><span class="pos">' + (i + 1) + '</span>' + shape(P(id).seat, '2rem') + '<span class="nm">' + nameOf(id) + '</span><span class="val">guessed ' + g.values[id] + ' · off by ' + +off.toFixed(2) + '</span></div>';
        }).join('');
      }
      return head + '<div class="ranklist">' + rows + '</div>' + continueBtn();
    },

    act: function () {
      var st = E.standings(game);
      var rows = game.act === 0 ? '' : '<div class="ranklist">' + st.map(function (id, i) {
        return '<div class="rankrow"><span class="pos">' + (i + 1) + '</span>' + shape(P(id).seat, '2rem') + '<span class="nm">' + nameOf(id) + '</span><span class="big">' + P(id).chips + '</span></div>';
      }).join('') + '</div>';
      return '<div class="label">Act ' + (game.act + 1) + ' of 2</div>' +
        '<div class="title">' + (game.act === 0 ? 'The board' : 'Stakes double') + '</div>' +
        '<div class="subtitle">' + (game.act === 0
          ? 'Pick a tile, claim you know it or fold, and let everyone else bet on you. Each player must take at least one Hard tile per act.'
          : 'A fresh board. The minimum stake is now ' + E.minStake(game) + ', and turn order runs the other way.') + '</div>' +
        rows + continueBtn();
    },

    board: function () {
      var t = game.turn;
      var mustHard = E.mustTakeHard(game, t.answerer);
      var cols = game.board.categories.map(function (c, ci) {
        var used = game.board.used[c];
        var tiles = CONFIG.tiers.map(function (tier) {
          var gone = used[tier];
          var blocked = !gone && mustHard && tier !== 'hard';
          return '<button class="tile ' + tier + (blocked ? ' blocked' : '') + '" data-act="tile" data-c="' + ci + '" data-t="' + tier + '"' + (gone ? ' disabled' : '') + '>' +
            '<span class="tier">' + (gone ? '—' : TIER_LABEL[tier]) + '</span><span class="odds">' + (gone ? 'used' : CONFIG.odds[tier] + ' to 1') + '</span></button>';
        }).join('');
        return '<div class="board-col' + (ui.col === ci ? ' sel' : '') + '"><div class="board-cat">' + key(ci + 1) + esc(c) + '</div>' + tiles + '</div>';
      }).join('');
      return '<div class="board">' + cols + '</div>' +
        (game.jackpot > 0 ? '<div class="label">A right answer on any Hard tile also wins the jackpot of ' + game.jackpot + '.</div>' : '');
    },

    claim: function () {
      var r = E.stakeRange(game);
      if (ui.stake === null) ui.stake = r.min;
      var odds = CONFIG.odds[game.turn.tier];
      return questionCard() + optionsGrid({}) +
        '<div class="row" style="gap:2.5rem">' +
        '<div class="col"><div class="label">Stake (' + r.min + ' to ' + r.max + ')</div>' +
        '<div class="dial"><button class="btn step" data-act="stake-" aria-label="Lower stake">−</button><div class="hero">' + ui.stake + '</div><button class="btn step" data-act="stake+" aria-label="Raise stake">+</button></div>' +
        '<div class="pays"><span>Right <b>+' + odds * ui.stake + '</b></span><span>Wrong <b>−' + ui.stake + '</b></span></div></div>' +
        '<button class="btn primary big" data-act="claim">' + key('Enter') + ' Claim it</button>' +
        '<button class="btn" data-act="fold">' + key('F') + ' Fold (costs ' + E.minStake(game) + ')</button>' +
        '</div>';
    },

    bet: function () {
      var t = game.turn;
      var id = t.bettors[t.betIdx];
      var lim = E.betLimits(game, id);
      var odds = CONFIG.odds[t.tier];
      var max = ui.move === 'doubt' ? lim.doubt : lim.back;
      var amt = ui.amount === null ? Math.min(1, max) : Math.min(ui.amount, max);
      var pays = '';
      if (ui.move === 'back') pays = '<span>If right <b>+' + odds * amt + '</b></span><span>If wrong <b>−' + amt + '</b></span>';
      if (ui.move === 'doubt') pays = '<span>If wrong <b>+' + amt + '</b></span><span>If right <b>−' + odds * amt + '</b></span>';
      return questionCard(true) + optionsGrid({}) +
        '<div class="panel wide">' +
        '<div class="label">' + nameOf(id) + ' bets on ' + nameOf(t.answerer) + ', who staked ' + t.stake + '</div>' +
        '<div class="bet-moves">' +
        '<button class="btn' + (ui.move === 'back' ? ' on' : '') + '" data-act="move" data-m="back"' + (lim.back < 1 ? ' disabled' : '') + '>' + key('B') + ' ▲ Back</button>' +
        '<button class="btn' + (ui.move === 'doubt' ? ' on' : '') + '" data-act="move" data-m="doubt"' + (lim.doubt < 1 ? ' disabled' : '') + '>' + key('D') + ' ▼ Doubt</button>' +
        '<button class="btn" data-act="move" data-m="pass">' + key('P') + ' – Pass</button></div>' +
        (ui.move ? '<div class="dial"><button class="btn step" data-act="amt-" aria-label="Lower">−</button><div class="hero">' + amt + '</div><button class="btn step" data-act="amt+" aria-label="Raise">+</button>' +
          '<button class="btn primary" data-act="bet">' + key('Enter') + ' Confirm</button></div><div class="pays" style="flex-basis:100%;justify-content:center">' + pays + '</div>'
          : '<div class="label">Back up to ' + lim.back + ', Doubt up to ' + lim.doubt + (lim.doubt < t.stake ? ' (Doubts are capped so you can always pay the odds)' : '') + '</div>') +
        '</div>';
    },

    answer: function () {
      return questionCard() + optionsGrid({ clickable: true, big: true }) +
        '<div class="label">Type the letter ' + nameOf(game.turn.answerer) + ' says. It locks without showing right or wrong.</div>';
    },

    press: function () {
      var t = game.turn;
      var can = E.canPress(game);
      var odds = CONFIG.odds[t.tier];
      var dt = E.doubtTotal(game);
      return questionCard(true) + optionsGrid({ locked: t.locked }) +
        '<div class="row" style="gap:2.5rem">' +
        '<div class="col"><div class="label">Doubts that would double</div><div class="hero">' + dt + '</div></div>' +
        '<div class="col"><button class="btn primary big" data-act="press"' + (can ? '' : ' disabled') + '>' + key('X') + ' Press</button>' +
        '<div class="pays"><span>Right <b>+' + odds * 2 * (t.stake + dt) + '</b></span><span>Wrong <b>−' + 2 * (t.stake + dt) + '</b></span></div>' +
        (can ? '' : '<div class="label">Not enough chips to cover a Press.</div>') + '</div>' +
        '<div class="col"><button class="btn big" data-act="hold">' + key('Space') + ' Hold</button>' +
        '<div class="pays"><span>Right <b>+' + odds * (t.stake + dt) + '</b></span><span>Wrong <b>−' + (t.stake + dt) + '</b></span></div></div>' +
        '</div>';
    },

    reveal: function () {
      var t = game.turn;
      return questionCard(true) + optionsGrid({ locked: t.locked, reveal: true }) +
        '<div class="log">' + t.log.map(esc).join('<br>') + '</div>' + continueBtn();
    },

    steal: function () {
      var t = game.turn;
      var el = E.stealEligible(game);
      var opener = E.stealOpener(game);
      var order = railOrder();
      var top = t.steal.top;
      var bidders = el.map(function (id) {
        return '<button class="bidder' + (ui.bidder === id ? ' sel' : '') + '" data-act="bidder" data-p="' + id + '">' + key(order.indexOf(id) + 1) + shape(P(id).seat, '1.6rem') + nameOf(id) + '</button>';
      }).join('');
      var floor = top ? top.amount + 1 : 1;
      return questionCard(true) + optionsGrid({}) +
        '<div class="auction">' +
        '<div class="bidcard"><div class="label">Pot</div><div class="hero">' + t.pot + '</div></div>' +
        '<div class="bidcard' + (top ? ' hot' : '') + '" style="' + (top ? 'border-color:' + colorOf(top.player) : '') + '"><div class="label">Top bid</div>' +
        (top ? '<div class="hero">' + top.amount + '</div><div class="row">' + shape(P(top.player).seat, '1.6rem') + '<b style="font-size:1.4rem">' + nameOf(top.player) + '</b></div>' : '<div class="hero" style="color:var(--spent)">—</div><div class="label">' + (opener !== null ? nameOf(opener) + ' (fewest chips) bids first' : '') + '</div>') +
        '</div>' +
        '<div class="panel"><div class="bidders">' + bidders + '</div>' +
        '<div class="row"><div class="buffer">' + (ui.buffer || '&nbsp;') + '</div>' +
        '<button class="btn primary" data-act="bid"' + (ui.bidder === null ? ' disabled' : '') + '>' + key('Enter') + ' Bid</button></div>' +
        '<div class="label">' + (ui.bidder === null ? 'Pick who is bidding' : nameOf(ui.bidder) + ' bids at least ' + floor) + '</div>' +
        '<div class="row">' + (top ? '<button class="btn" data-act="sold">' + key('Enter') + ' Sold to ' + nameOf(top.player) + '</button>' : '<button class="btn" data-act="nobids">' + key('N') + ' No bids</button>') + '</div>' +
        '</div></div>';
    },

    stealAnswer: function () {
      return questionCard(true) + optionsGrid({ clickable: true }) +
        '<div class="label">' + nameOf(game.turn.steal.winner) + ' paid ' + game.turn.steal.top.amount + ' for this. Type the letter they say.</div>';
    },

    stealReveal: function () {
      var t = game.turn;
      return questionCard(true) + optionsGrid({ locked: t.steal.pick, reveal: true }) +
        '<div class="log">' + esc(t.log[t.log.length - 1]) + '</div>' + continueBtn();
    },

    settle: function () {
      var t = game.turn;
      return questionCard(true) + optionsGrid({ showAnswer: true }) +
        '<div class="log">' + esc(t.log[t.log.length - 1]) + '</div>' + continueBtn();
    },

    finalIntro: function () {
      var q = E.question(game.final.qid);
      void q;
      return '<div class="title">Final wager</div>' +
        '<div class="subtitle">Everyone answers the same last question. First, each player wagers any amount up to all their chips, from last place to first, so the leader decides last. Then the question appears and each player quietly tells the driver their answer.</div>' +
        standingsList() + continueBtn();
    },

    finalWager: function () {
      var f = game.final;
      var id = f.order[f.idx];
      return '<div class="label">' + nameOf(id) + ' has ' + P(id).chips + (P(id).chips === 1 ? ' chip' : ' chips') + '</div>' +
        '<div class="row"><div class="buffer" style="font-size:6rem;min-width:12rem">' + (ui.buffer || '&nbsp;') + '</div></div>' +
        '<div class="row"><button class="btn primary big" data-act="wager">' + key('Enter') + ' Wager</button>' +
        '<button class="btn" data-act="wager-all">All in (' + P(id).chips + ')</button></div>' + standingsList();
    },

    finalAnswer: function () {
      var q = E.question(game.final.qid);
      return '<div class="question">' + esc(q.question) + '</div>' +
        '<div class="options">' + q.options.map(function (text, i) {
          return '<button class="option" data-act="option" data-i="' + i + '"><span class="letter">' + LETTERS[i] + '</span><span>' + esc(text) + '</span></button>';
        }).join('') + '</div>';
    },

    finalReveal: function () {
      var q = E.question(game.final.qid);
      return '<div class="question small">' + esc(q.question) + '</div>' +
        '<div class="options">' + q.options.map(function (text, i) {
          var who = game.final.order.filter(function (id) { return game.final.answers[id] === i; })
            .map(function (id) { return shape(P(id).seat, '1.4rem'); }).join('');
          return '<div class="option' + (i === q.answer ? ' right' : '') + '"><span class="letter">' + LETTERS[i] + '</span><span>' + esc(text) + '</span><span class="badge">' + who + '</span></div>';
        }).join('') + '</div>' + (q.note ? '<div class="label">' + esc(q.note) + '</div>' : '') + continueBtn();
    },

    results: function () {
      var st = E.standings(game);
      var heights = [7, 5.5, 4, 3];
      var podiumOrder = st.length >= 3 ? [st[1], st[0], st[2]].concat(st.slice(3)) : st;
      var podium = podiumOrder.map(function (id) {
        var place = st.indexOf(id);
        var p = P(id);
        return '<div class="place">' + shape(p.seat, '3rem') + '<b style="font-size:1.6rem">' + esc(p.name) + '</b>' +
          '<div class="label">' + E.score(game, id) + ' points' + (p.loans ? ' (' + p.chips + ' − ' + p.loans + ' loan)' : '') + '</div>' +
          '<div class="block" style="height:' + heights[place] + 'rem;background:' + colorOf(id) + '">' + (place + 1) + '</div></div>';
      }).join('');
      return '<div class="podium">' + podium + '</div><div class="awards">' + awards() + '</div>' +
        '<div class="row"><button class="btn primary big" data-act="again">' + key('Enter') + ' Play again</button><button class="btn" data-act="newplayers">' + key('N') + ' New players</button></div>';
    }
  };

  function awards() {
    var ps = game.players.slice();
    function best(field, label, fmt) {
      var top = ps.slice().sort(function (a, b) { return b[field] - a[field]; })[0];
      if (!top || top[field] <= 0) return '';
      return '<div class="award"><b>' + label + '</b>' + esc(top.name) + ' · ' + fmt(top[field]) + '</div>';
    }
    return best('bestTurn', 'Biggest turn', function (v) { return '+' + v; }) +
      best('stealsWon', 'Master thief', function (v) { return v + ' steal' + (v > 1 ? 's' : ''); }) +
      best('doubtWins', 'Sharpest doubter', function (v) { return v + ' right Doubt' + (v > 1 ? 's' : ''); });
  }

  function standingsList() {
    var f = game.final;
    return '<div class="ranklist">' + E.standings(game).map(function (id, i) {
      var w = f && f.wagers[id] !== undefined ? '<span class="val">wagers ' + f.wagers[id] + '</span>' : '';
      return '<div class="rankrow"><span class="pos">' + (i + 1) + '</span>' + shape(P(id).seat, '2rem') + '<span class="nm">' + nameOf(id) + '</span>' + w + '<span class="big">' + P(id).chips + '</span></div>';
    }).join('') + '</div>';
  }

  function continueBtn() {
    return '<button class="btn primary" data-act="continue">' + key('Space') + ' Continue</button>';
  }

  function render() {
    renderBanner();
    renderStage();
    renderRail();
    renderKeys();
  }

  // ---------- actions shared by keys and clicks ----------

  function readNames() {
    return SEATS.map(function (s, i) { var el = $('name' + i); return el ? el.value.trim() : ''; }).filter(Boolean);
  }

  function submitGuesses() {
    var vals = {};
    var missing = null;
    game.players.forEach(function (p) {
      var raw = (ui.guesses[p.id] || '').replace(/,/g, '');
      var v = parseFloat(raw);
      if (isNaN(v) && missing === null) missing = p.name;
      vals[p.id] = v;
    });
    if (missing !== null) { toast(missing + ' still needs a guess.'); return; }
    dispatch({ type: 'submitGuesses', values: vals });
  }

  function pickTier(tier) {
    if (ui.col === null) { toast('Pick a category first (1–5).'); return; }
    dispatch({ type: 'pickTile', category: game.board.categories[ui.col], tier: tier });
  }

  function setStake(v) {
    var r = E.stakeRange(game);
    ui.stake = Math.max(r.min, Math.min(r.max, v));
    render();
  }

  function setMove(m) {
    if (m === 'pass') { dispatch({ type: 'bet', move: 'pass' }); return; }
    var lim = E.betLimits(game, game.turn.bettors[game.turn.betIdx]);
    if (lim[m] < 1) { toast('Not enough chips to ' + (m === 'back' ? 'Back' : 'Doubt') + '.'); return; }
    ui.move = m;
    if (ui.amount === null) ui.amount = 1;
    ui.amount = Math.min(ui.amount, lim[m]);
    render();
  }

  function setAmount(v) {
    if (!ui.move) { toast('Choose Back or Doubt first.'); return; }
    var lim = E.betLimits(game, game.turn.bettors[game.turn.betIdx]);
    ui.amount = Math.max(1, Math.min(lim[ui.move], v));
    render();
  }

  function confirmBet() {
    if (!ui.move) { toast('Choose Back, Doubt or Pass.'); return; }
    dispatch({ type: 'bet', move: ui.move, amount: ui.amount });
  }

  function stealEnter() {
    if (ui.buffer && ui.bidder !== null) {
      var amt = parseInt(ui.buffer, 10);
      var who = ui.bidder;
      ui.buffer = '';
      ui.bidder = null;
      dispatch({ type: 'bid', player: who, amount: amt });
      return;
    }
    if (ui.buffer && ui.bidder === null) { toast('Pick who is bidding (1–4).'); return; }
    if (game.turn.steal.top) dispatch({ type: 'sold' });
    else toast('No bids yet. Type a bid, or N for no bids.');
  }

  function pickBidder(id) {
    if (E.stealEligible(game).indexOf(id) === -1) { toast(P(id).name + ' can’t bid in this steal.'); return; }
    ui.bidder = id;
    render();
  }

  function optionPicked(i) {
    var ph = game.phase;
    if (ph === 'answer') dispatch({ type: 'lockAnswer', option: i });
    else if (ph === 'stealAnswer') dispatch({ type: 'stealAnswer', option: i });
    else if (ph === 'finalAnswer') dispatch({ type: 'finalAnswer', option: i });
  }

  function wager(amount) {
    if (isNaN(amount)) { toast('Type a wager (0 is fine).'); return; }
    ui.buffer = '';
    dispatch({ type: 'wager', amount: amount });
  }

  // ---------- rules sheet ----------

  function showHelp() {
    var o = $('overlay');
    if (!o.hidden) { o.hidden = true; return; }
    o.innerHTML = '<div class="sheet" role="dialog" aria-label="Rules">' +
      '<h2>How Lock-In works</h2>' +
      '<p>On your turn you are the <b>Answerer</b>. Pick a tile, read the question, and decide whether you know it <b>before</b> you say anything. Claim it with a stake, or fold.</p>' +
      '<h3>A turn</h3><ol>' +
      '<li><b>Claim or fold.</b> Stake ' + CONFIG.minStake[0] + ' to ' + CONFIG.maxStake + ' chips (minimum ' + CONFIG.minStake[1] + ' in Act 2). Folding costs the minimum, which goes into the pot, and the question goes straight to a steal.</li>' +
      '<li><b>Everyone else bets</b> in turn: Back (you’re right), Doubt (you’re wrong) or Pass, each up to your stake. Nobody names an answer yet.</li>' +
      '<li><b>Say the answer.</b> The driver locks it.</li>' +
      '<li><b>Press or hold.</b> Press doubles your stake and every Doubt. Backs never change.</li>' +
      '<li><b>Reveal.</b> Right: chips move and the turn ends. Wrong: your stake becomes the pot and a steal opens.</li></ol>' +
      '<h3>Payouts</h3><table><tr><th>Tier</th><th>Answerer right</th><th>Back, if right</th><th>Doubt, if wrong</th><th>Doubt, if right</th></tr>' +
      '<tr><td>Easy</td><td>Bank pays 1× stake</td><td>Bank pays 1×</td><td>Answerer pays 1×</td><td>Doubter pays 1×</td></tr>' +
      '<tr><td>Medium</td><td>Bank pays 2× stake</td><td>Bank pays 2×</td><td>Answerer pays 1×</td><td>Doubter pays 2×</td></tr>' +
      '<tr><td>Hard</td><td>Bank pays 3× stake</td><td>Bank pays 3×</td><td>Answerer pays 1×</td><td>Doubter pays 3×</td></tr></table>' +
      '<p>When the Answerer is wrong, their stake goes into the steal pot and Backers lose their bets to the bank.</p>' +
      '<h3>Steal</h3><p>Everyone but the Answerer shouts bids, each higher than the last. The fewest-chips player bids first. The winner pays their bid to the bank whatever happens and answers from the options left. Right takes the pot. Wrong opens one last steal for players who haven’t tried (a folded Answerer can join). If nobody gets it, the pot goes to the <b>jackpot</b>, won by the next right answer on a Hard tile.</p>' +
      '<h3>Other rules</h3><ul><li>Each player must take at least one Hard tile per act.</li><li>At 0 chips you get a ' + CONFIG.loan + '-chip loan, taken off your final score.</li><li>Final wager: everyone wagers up to all their chips, last place first, then answers one question.</li></ul>' +
      '<p><b>Driver:</b> ' + key('Z') + ' undoes anything. ' + key('Esc') + ' or ' + key('?') + ' opens and closes this sheet.</p>' +
      '<p><button class="btn" data-act="newplayers-confirm">Quit to the start screen</button></p>' +
      '</div>';
    o.hidden = false;
  }

  // ---------- input ----------

  function digitOf(e) {
    if (/^Digit[0-9]$/.test(e.code)) return Number(e.code.slice(5));
    if (/^Numpad[0-9]$/.test(e.code)) return Number(e.code.slice(6));
    return null;
  }

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    var lower = k.length === 1 ? k.toLowerCase() : k;
    var inInput = e.target && e.target.tagName === 'INPUT';
    var overlay = !$('overlay').hidden;

    if (overlay) {
      if (k === 'Escape' || k === '?') { e.preventDefault(); $('overlay').hidden = true; }
      return;
    }
    if (e.metaKey || e.altKey) return;
    if (e.ctrlKey && !(game && game.phase === 'order' && lower === 'r')) return;

    if (!game) {
      if (k === 'Enter') { e.preventDefault(); startGame(readNames()); }
      else if (k === 'Escape' || (k === '?' && !inInput)) { e.preventDefault(); showHelp(); }
      return;
    }

    if (game.phase === 'order') {
      if (k === 'Enter') { e.preventDefault(); submitGuesses(); }
      else if (e.ctrlKey && lower === 'r') { e.preventDefault(); dispatch({ type: 'rollOrder' }); }
      else if (k === 'Escape') { e.preventDefault(); showHelp(); }
      return;
    }
    if (inInput) return;

    if (lower === 'z') { e.preventDefault(); undo(); return; }
    if (k === '?' || k === 'Escape') { e.preventDefault(); showHelp(); return; }

    var d = digitOf(e);
    var ph = game.phase;
    var handled = true;

    switch (ph) {
      case 'orderReveal': case 'act': case 'reveal': case 'stealReveal': case 'settle': case 'finalIntro': case 'finalReveal':
        if (k === ' ' || k === 'Enter') dispatch({ type: 'continue' }); else handled = false;
        break;
      case 'board':
        if (d !== null && d >= 1 && d <= game.board.categories.length) { ui.col = d - 1; render(); }
        else if (lower === 'e') pickTier('easy');
        else if (lower === 'm') pickTier('medium');
        else if (lower === 'h') pickTier('hard');
        else handled = false;
        break;
      case 'claim':
        if (k === 'ArrowRight' || k === 'ArrowUp') setStake(ui.stake + 1);
        else if (k === 'ArrowLeft' || k === 'ArrowDown') setStake(ui.stake - 1);
        else if (d !== null) setStake(d === 0 ? 10 : d);
        else if (k === 'Enter') dispatch({ type: 'claim', stake: ui.stake });
        else if (lower === 'f') dispatch({ type: 'fold' });
        else handled = false;
        break;
      case 'bet':
        if (lower === 'b') setMove('back');
        else if (lower === 'd') setMove('doubt');
        else if (lower === 'p') setMove('pass');
        else if (k === 'ArrowRight' || k === 'ArrowUp') setAmount((ui.amount || 0) + 1);
        else if (k === 'ArrowLeft' || k === 'ArrowDown') setAmount((ui.amount || 2) - 1);
        else if (d !== null) setAmount(d === 0 ? 10 : d);
        else if (k === 'Enter') confirmBet();
        else handled = false;
        break;
      case 'answer': case 'stealAnswer': case 'finalAnswer':
        var idx = 'abcd'.indexOf(lower);
        if (idx !== -1 && k.length === 1) optionPicked(idx); else handled = false;
        break;
      case 'press':
        if (lower === 'x') dispatch({ type: 'press', press: true });
        else if (k === ' ') dispatch({ type: 'press', press: false });
        else handled = false;
        break;
      case 'steal':
        if (d !== null && ui.bidder === null) {
          var order = railOrder();
          if (d >= 1 && d - 1 < order.length) pickBidder(order[d - 1]);
        } else if (d !== null && ui.bidder !== null) { ui.buffer = (ui.buffer + d).replace(/^0+/, '').slice(0, 3); render(); }
        else if (k === 'Backspace') { ui.buffer = ui.buffer.slice(0, -1); render(); }
        else if (k === 'Enter') stealEnter();
        else if (lower === 'n') { if (game.turn.steal.top) toast('There is a bid up. Enter sells it.'); else dispatch({ type: 'noBids' }); }
        else handled = false;
        break;
      case 'finalWager':
        if (d !== null) { ui.buffer = (ui.buffer + d).replace(/^0+(?=\d)/, '').slice(0, 4); render(); }
        else if (k === 'Backspace') { ui.buffer = ui.buffer.slice(0, -1); render(); }
        else if (k === 'Enter') wager(parseInt(ui.buffer, 10));
        else handled = false;
        break;
      case 'results':
        if (k === 'Enter') dispatch({ type: 'playAgain' });
        else if (lower === 'n') newPlayers();
        else handled = false;
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  });

  // Steal digits: with no bidder picked, a digit picks the bidder (rail
  // position); after that, digits type the amount. Backspace on an empty
  // amount clears the bidder so a different one can be picked.
  document.addEventListener('keydown', function (e) {
    if (!game || game.phase !== 'steal' || e.key !== 'Backspace' || ui.buffer !== '') return;
    ui.bidder = null;
    render();
  }, true);

  document.addEventListener('input', function (e) {
    var g = e.target.getAttribute && e.target.getAttribute('data-guess');
    if (g !== null && g !== undefined) ui.guesses[g] = e.target.value;
  });

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act');
    switch (act) {
      case 'start': startGame(readNames()); break;
      case 'resume': game = loadSaved(); history = []; ui = freshUi(); render(); break;
      case 'guesses': submitGuesses(); break;
      case 'roll': dispatch({ type: 'rollOrder' }); break;
      case 'continue': dispatch({ type: 'continue' }); break;
      case 'tile':
        ui.col = Number(el.getAttribute('data-c'));
        pickTier(el.getAttribute('data-t'));
        break;
      case 'stake-': setStake(ui.stake - 1); break;
      case 'stake+': setStake(ui.stake + 1); break;
      case 'claim': dispatch({ type: 'claim', stake: ui.stake }); break;
      case 'fold': dispatch({ type: 'fold' }); break;
      case 'move': setMove(el.getAttribute('data-m')); break;
      case 'amt-': setAmount((ui.amount || 2) - 1); break;
      case 'amt+': setAmount((ui.amount || 0) + 1); break;
      case 'bet': confirmBet(); break;
      case 'option': optionPicked(Number(el.getAttribute('data-i'))); break;
      case 'press': dispatch({ type: 'press', press: true }); break;
      case 'hold': dispatch({ type: 'press', press: false }); break;
      case 'bidder': pickBidder(Number(el.getAttribute('data-p'))); break;
      case 'bid': stealEnter(); break;
      case 'sold': dispatch({ type: 'sold' }); break;
      case 'nobids': dispatch({ type: 'noBids' }); break;
      case 'wager': wager(parseInt(ui.buffer, 10)); break;
      case 'wager-all': wager(P(game.final.order[game.final.idx]).chips); break;
      case 'again': dispatch({ type: 'playAgain' }); break;
      case 'newplayers': newPlayers(); break;
      case 'newplayers-confirm': $('overlay').hidden = true; newPlayers(); break;
    }
  });

  $('overlay').addEventListener('click', function (e) {
    if (e.target === $('overlay')) $('overlay').hidden = true;
  });

  // Testing hook: lets automated checks read and drive the game.
  window.LockInApp = {
    get state() { return game; },
    dispatch: dispatch,
    engine: E
  };

  render();
})();
