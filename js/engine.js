/* The rules of Lock In. No screen, no clock, no Math.random: reduce(state, action) returns the next state.
   Marbles only ever move through move(), so a jar can never go below zero. */
(function (root) {
  const node = typeof module !== 'undefined';
  const C = node ? require('./config.js') : root.CONFIG;
  const BANK = node ? require('./questions.js') : root.QUESTIONS;

  const ITEMS = {
    torch: { kid: 'avi', name: 'Torch', does: 'opens a hint' },
    toolbox: { kid: 'meera', name: 'Toolbox', does: 'saves some of a wrong bet' },
    notebook: { kid: 'ash', name: 'Notebook', does: 'knocks out a wrong answer' },
    slingshot: { kid: 'kabir', name: 'Slingshot', does: 'swaps the question' },
  };
  const KID = { avi: 'Avi', meera: 'Meera', ash: 'Ash', kabir: 'Kabir' };
  const ITEM_OF = Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [v.kid, k]));
  const PAINTS = ['red', 'blue', 'green', 'purple', 'orange'];
  const DECOR = ['flag', 'horn', 'eyes', 'duck', 'bunting', 'flames', 'antlers', 'pinwheel'];
  const SIGHTS = ['windmill', 'scarecrow', 'kite', 'haybale'];
  const byId = Object.fromEntries(BANK.questions.map(q => [q.id, q]));
  const groups = Object.fromEntries(BANK.groups.map(g => [g.id, g]));

  /* ---- small helpers ---- */
  const rnd = s => { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
  const shuffle = (s, a) => { a = a.slice(); for (let i = a.length; i-- > 1;) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const range = n => Array.from({ length: n }, (_, i) => i);
  const must = (ok, why) => { if (!ok) throw new Error(why); };
  /* from and to are player numbers, or a name like 'farmer', 'sonny', 'pot' or 'bank' for everyone else */
  const move = (s, from, to, n) => {
    if (!n) return;
    must(Number.isInteger(n) && n > 0, 'bad amount ' + n);
    if (typeof from === 'number') { must(s.players[from].jar >= n, 'not enough marbles'); s.players[from].jar -= n; }
    if (typeof to === 'number') s.players[to].jar += n;
    s.ev.push({ type: 'roll', from, to, n });
  };
  const say = (s, type, o) => s.ev.push({ type, ...o });

  /* ---- a new game ---- */
  function newGame({ names, seed = 1, seen = {}, played = {} }) {
    must(names.length >= 2 && names.length <= 4, '2 to 4 players');
    const s = {
      v: 3, rng: seed | 0, ev: [], phase: 'story', beat: 0,
      players: names.map(name => ({ name, jar: 0, kids: [], tab: 0, loans: 0, borrowed: 0, work: false, right: 0, claims: 0, paid: 0 })),
      owner: {}, seen, played, used: [],
      cart: { paint: 'red', decor: [], name: '', by: [] },
      gap: C.chase.start, fuel: C.chase.tank, rightAnswers: 0,
      biggest: null, receipts: [], loan: null,
    };
    s.auction = { order: shuffle(s, Object.keys(ITEMS)), i: 0, bid: 0, by: null, sold: false };
    s.first = Math.floor(rnd(s) * names.length);
    /* what the cart will roll past. One kind gets asked about later */
    const kinds = shuffle(s, SIGHTS).slice(0, 3), counts = shuffle(s, [2, 3, 4]);
    s.road = { sights: shuffle(s, kinds.flatMap((k, i) => Array(counts[i]).fill(k))), ask: kinds[Math.floor(rnd(s) * 3)] };
    return s;
  }

  /* ---- who can do what ---- */
  const per = s => C.questionsEach[s.players.length];
  const quota = (s, p) => { const n = s.players.length, k = s.players[p].kids.length; return n === 2 ? k < 2 : k < 1; };
  const bidders = s => range(s.players.length).filter(p => quota(s, p));
  const poorest = (s, from) => from.slice().sort((a, b) => s.players[a].jar - s.players[b].jar || s.players[a].kids.length - s.players[b].kids.length || a - b)[0];
  const item = s => s.auction.order[s.auction.i];
  /* the player on this question's hot seat, and the question as shown (answers shuffled) */
  const turnPlayer = s => s.turn.p;
  const question = s => { const q = byId[s.turn.q]; return { ...q, options: s.turn.order.map(i => q.options[i]), answer: s.turn.order.indexOf(q.answer), decoy: s.turn.order.indexOf(q.decoy) }; };
  const hintsFor = s => question(s).hints.slice(-s.players.length);
  const narrowed = s => s.turn.hints >= s.players.length;
  const others = s => range(s.players.length).filter(p => p !== s.turn.p);
  /* the kid a player is showing: with two kids they take turns */
  const face = (s, p) => { const k = s.players[p].kids; return k[(s.quiz ? s.quiz.n : 0) % Math.max(1, k.length)] || null; };

  const poolFor = (s, group) => BANK.questions.filter(q => (group === 'mix' ? groups[q.group].where === 'camp' : q.group === group) && !s.used.includes(q.id));
  /* least seen on this computer first, then random */
  const draw = (s, group) => { const pool = shuffle(s, poolFor(s, group)); must(pool.length, 'no questions left in ' + group); pool.sort((a, b) => (s.seen[a.id] || 0) - (s.seen[b.id] || 0)); s.used.push(pool[0].id); return pool[0].id; };
  const setQuestion = (s, id) => Object.assign(s.turn, { q: id, order: shuffle(s, [0, 1, 2, 3]), out: [], hints: 0 });

  /* ---- the quiz, at a stop or at camp ---- */
  function startQuiz(s, where, group) {
    s.phase = 'quiz';
    s.quiz = { where, group, n: 0, total: per(s) * s.players.length };
    nextTurn(s);
  }
  function nextTurn(s) {
    const z = s.quiz, p = (s.first + z.n) % s.players.length, P = s.players[p];
    s.turn = { p, asked: p, passes: 0, step: 'ask', bet: 0, deal: null, used: [], safe: false, sides: {}, said: null, right: null, steal: {}, won: {}, work: false };
    let group = z.group;
    if (z.where === 'camp') {
      if (P.work && P.tab > 0) {
        /* Sonny picks, and never what the table picked */
        const alt = campGroups(s).filter(g => g !== z.group && poolFor(s, g).length);
        group = alt.length ? pick(s, alt) : z.group;
        s.turn.work = true;
        s.turn.step = 'work';
      } else {
        s.turn.offer = offerFor(s, p);
        if (s.turn.offer) s.turn.step = 'offer';
      }
    }
    s.turn.group = group;
    setQuestion(s, draw(s, group));
  }
  function offerFor(s, p) {
    if (!C.deals.on) return null;
    const P = s.players[p];
    if (P.tab > 0) return { kind: 'tab', tab: P.tab };
    const mine = P.kids.map(k => ITEM_OF[k]).filter(i => s.owner[i] === p);
    return mine.length ? { kind: 'item', item: mine[s.quiz.n % mine.length], prize: C.deals.itemPrize } : null;
  }
  const campGroups = s => { const need = per(s) * s.players.length + 1; return BANK.groups.filter(g => g.where === 'camp' && BANK.questions.filter(q => q.group === g.id).length >= need).map(g => g.id); };

  /* ---- help ---- */
  const helpCost = (s, id) => s.owner[id] === s.turn.p ? C.ownUse : C.rent;
  function helpBlocked(s, id) {
    const t = s.turn, jar = s.players[t.p].jar;
    if (id === 'hint') return t.hints >= s.players.length ? 'No hints left' : jar < C.hintCost ? 'Costs ' + C.hintCost : '';
    if (t.used.includes(id)) return 'Already used';
    if (id === 'torch' && t.hints >= s.players.length) return 'No hints left';
    if (id === 'toolbox' && (t.deal || t.work)) return 'No bet to save';
    if (id === 'notebook' && !knockable(s).length) return 'Only two left';
    if (id === 'slingshot' && !poolFor(s, t.group).length) return 'No spare question';
    return jar < helpCost(s, id) ? 'Costs ' + helpCost(s, id) : '';
  }
  /* the Notebook never crosses out the other half of the last hint, so together they can't give the answer away */
  const knockable = s => { const q = question(s); return narrowed(s) ? [] : [0, 1, 2, 3].filter(i => i !== q.answer && i !== q.decoy && !s.turn.out.includes(i)); };

  /* ---- bets ---- */
  const owe = (loans, fee) => loans * C.loan.owe + fee;
  const loansFor = (s, p, n) => Math.max(0, Math.ceil((n - s.players[p].jar) / C.loan.get));
  /* what the driver can tap: sensible sizes, everything, then everything plus Sonny */
  function betOptions(s) {
    const jar = s.players[s.turn.p].jar, set = new Set(C.bets.filter(b => b < jar));
    if (jar > 0) set.add(jar);
    for (let l = 1; l <= C.loan.maxAtOnce; l++) set.add(jar + l * C.loan.get);
    return [...set].sort((a, b) => a - b).map(n => { const loans = loansFor(s, s.turn.p, n); return { n, loans, all: n >= jar && !loans, owe: loans * C.loan.owe }; });
  }
  function askSonny(s, p, need, resume) {
    const loans = loansFor(s, p, need);
    must(loans > 0 && loans <= C.loan.maxAtOnce, 'Sonny won’t lend that much');
    const print = C.finePrint.on && s.players[p].loans + 1 >= C.finePrint.fromLoan;
    s.loan = { p, need, loans, get: loans * C.loan.get, owe: loans * C.loan.owe, fee: print ? C.finePrint.fee : 0, print, read: false, resume };
    say(s, 'sonny', { p });
  }
  function placeBet(s, n) {
    const t = s.turn;
    move(s, t.p, 'pot', n);
    t.bet = n; t.step = 'sides';
    if (!s.biggest || n > s.biggest.n) s.biggest = { p: t.p, n, borrowed: t.betLoan || 0 };
  }
  function placeSide(s, p, side, n) { s.turn.sides[p] = { side, n }; }

  /* ---- the reveal ---- */
  const earn = (s, p, n) => { s.turn.won[p] = (s.turn.won[p] || 0) + n; };
  function reveal(s) {
    const t = s.turn, q = question(s), right = t.said === q.answer, P = s.players[t.p];
    const from = s.quiz.where === 'camp' ? 'sonny' : 'farmer';
    t.right = right; P.claims++;
    if (right) { P.right++; s.fuel++; s.rightAnswers++; }
    if (t.deal) {
      if (t.deal.kind === 'tab') {
        if (right) { say(s, 'tab', { p: t.p, wiped: P.tab }); P.tab = 0; } else { P.tab *= 2; s.receipts.push({ p: t.p, what: 'Double or nothing', owe: P.tab / 2 }); }
      } else if (right) { move(s, from, t.p, t.deal.prize); earn(s, t.p, t.deal.prize); }
      else { s.owner[t.deal.item] = 'sonny'; s.receipts.push({ p: t.p, what: ITEMS[t.deal.item].name, owe: 0 }); }
    } else if (t.work) {
      if (right) {
        const keep = Math.min(C.work.keeps, P.tab), rest = C.work.bet - keep;
        P.tab -= keep; t.kept = keep;
        move(s, 'sonny', t.p, rest); earn(s, t.p, rest);
        if (!P.tab) P.work = false;
      }
    } else if (right) { move(s, 'pot', t.p, t.bet); move(s, from, t.p, t.bet); earn(s, t.p, t.bet); }
    else {
      const back = t.safe ? Math.min(t.bet, C.toolboxCovers) : 0;
      move(s, 'pot', t.p, back); t.saved = back; earn(s, t.p, back - t.bet);
    }
    for (const [k, v] of Object.entries(t.sides)) {
      const p = +k, won = (v.side === 'back') === right;
      if (won) { move(s, 'pot', p, v.n); move(s, from, p, v.n); }
      earn(s, p, won ? v.n : -v.n);
    }
    say(s, right ? 'right' : 'wrong', { p: t.p });
    /* a wrong claim opens a steal, unless the last hint already gave it down to two */
    t.step = !right && !narrowed(s) ? 'steal' : 'done';
  }
  function settleSteal(s) {
    const t = s.turn, q = question(s), joined = Object.keys(t.steal).map(Number);
    const winners = joined.filter(p => t.steal[p] === q.answer), from = s.quiz.where === 'camp' ? 'sonny' : 'farmer';
    const lost = Math.max(0, t.bet - (t.saved || 0));
    const share = winners.length ? Math.max(C.stealFloor, Math.floor(lost / winners.length)) : 0;
    for (const p of joined) move(s, p, 'pot', C.stealFee);
    for (const p of joined) {
      if (winners.includes(p)) { move(s, 'pot', p, C.stealFee); move(s, lost ? 'pot' : from, p, share); s.players[p].right++; }
      earn(s, p, winners.includes(p) ? share : -C.stealFee);
    }
    if (winners.length) { s.fuel++; s.rightAnswers++; say(s, 'steal', { p: winners[0] }); }
    t.stolen = winners; t.step = 'done';
  }

  /* ---- after the quiz ---- */
  function countQuestion(s) {
    const n = s.road.sights.filter(x => x === s.road.ask).length, low = Math.max(1, n - Math.floor(rnd(s) * 4));
    s.phase = 'count';
    s.count = { sight: s.road.ask, answer: n, options: range(4).map(i => low + i), picks: {}, done: false };
  }
  function arrive(s) {
    if (s.leg === 1) { s.phase = 'meet'; return; }
    const went = s.fuel; s.gap = Math.max(1, s.gap + C.chase.picklesPerLeg - went); s.went = went; s.fuel = C.chase.tank;
    s.phase = 'sonnyHello';
  }
  const debtors = s => range(s.players.length).filter(p => s.players[p].tab > 0);
  function nextDebtor(s) {
    if (s.settle.i < s.settle.who.length) return;
    s.phase = 'category';
    const all = campGroups(s), rest = all.slice();
    const mixed = shuffle(s, rest).sort((a, b) => (s.played[a] || 0) - (s.played[b] || 0));
    s.menu = mixed.slice(0, C.categoriesOffered);
    if (s.menu.length < 2) s.menu.push('mix');
  }
  const standings = s => range(s.players.length).map(p => ({ p, jar: s.players[p].jar, tab: s.players[p].tab, net: s.players[p].jar - s.players[p].tab })).sort((a, b) => b.net - a.net || b.jar - a.jar);

  /* ---- every move in the game ---- */
  const DO = {
    next(s) {
      const f = {
        story() { if (s.beat < 1) s.beat++; else { s.phase = 'split'; s.players.forEach((_, p) => move(s, 'stash', p, C.startMarbles)); } },
        split() { s.phase = 'auction'; },
        meet() { startQuiz(s, 'stop', 'goat-farmer'); },
        sonnyHello() { s.settle = { who: debtors(s), i: 0, did: {} }; s.phase = 'settle'; nextDebtor(s); },
        gift() { s.phase = 'final'; },
        count() { must(s.count.done, 'Lock the guesses first'); s.phase = 'road'; s.leg = 2; },
      }[s.phase];
      must(f, 'nothing to continue');
      f();
    },
    /* the treehouse: an open shout, no clock. The driver taps whoever bid last */
    bid(s, { p, n }) { const a = s.auction; must(s.phase === 'auction' && !a.sold, 'not bidding'); must(quota(s, p), 'has an item already'); must(p !== a.by, 'already the top bid'); must(n > a.bid, 'too low'); must(n <= s.players[p].jar, 'too much'); a.bid = n; a.by = p; },
    sell(s) {
      const a = s.auction; must(s.phase === 'auction' && !a.sold, 'not bidding');
      const can = bidders(s);
      const p = a.by ?? poorest(s, can.length ? can : range(s.players.length));
      if (a.by != null) move(s, p, 'cart', a.bid);
      const id = item(s), kid = ITEMS[id].kid;
      s.owner[id] = p; s.players[p].kids.push(kid);
      a.sold = true; a.to = p; say(s, 'claim', { kid });
    },
    nextItem(s) {
      const a = s.auction; must(s.phase === 'auction' && a.sold, 'sell it first');
      Object.assign(a, { i: a.i + 1, bid: 0, by: null, sold: false, to: null });
      if (a.i < 4) return;
      s.phase = 'cart'; s.cart.turn = 0;
    },
    paint(s, { paint }) { must(s.phase === 'cart' && PAINTS.includes(paint), 'no such paint'); s.cart.paint = paint; },
    decorate(s, { d }) { must(s.phase === 'cart' && DECOR.includes(d) && !s.cart.decor.includes(d), 'not that one'); must(s.cart.turn < s.players.length, 'everyone has added one'); s.cart.decor.push(d); s.cart.by.push(s.cart.turn); s.cart.turn++; },
    nameCart(s, { name }) { must(s.phase === 'cart', 'no cart here'); s.cart.name = String(name).slice(0, 24); },
    drive(s) { must(s.phase === 'cart' && s.cart.turn >= s.players.length, 'finish the cart'); if (!s.cart.name.trim()) s.cart.name = 'The Wobbler'; s.phase = 'road'; s.leg = 1; },
    arrive(s) { must(s.phase === 'road', 'not on the road'); arrive(s); },

    /* a question */
    takeDeal(s) { must(s.turn.step === 'offer', 'no offer'); s.turn.deal = s.turn.offer; s.turn.step = 'ask'; },
    refuseDeal(s) { must(s.turn.step === 'offer', 'no offer'); const p = s.turn.p; move(s, p, 'sonny', Math.min(C.deals.refuseFee, s.players[p].jar)); s.turn.step = 'ask'; },
    clockOn(s) { must(s.turn.step === 'work', 'not working'); s.turn.step = 'ask'; },
    claim(s) { const t = s.turn; must(t.step === 'ask', 'not now'); say(s, 'claim', { kid: face(s, t.p) }); t.step = t.deal || t.work ? 'sides' : 'bet'; },
    unclaim(s) { must(s.turn.step === 'bet', 'not now'); s.turn.step = 'ask'; },
    help(s, { id }) {
      const t = s.turn; must(t.step === 'ask', 'not now'); const no = helpBlocked(s, id); must(!no, no);
      if (id === 'hint') { move(s, t.p, s.quiz.where === 'camp' ? 'sonny' : 'farmer', C.hintCost); t.hints++; return; }
      const cost = helpCost(s, id), o = s.owner[id];
      move(s, t.p, o === t.p ? 'pot' : o, cost);
      t.used.push(id); say(s, 'help', { kid: ITEMS[id].kid });
      if (id === 'torch') t.hints++;
      if (id === 'toolbox') t.safe = true;
      if (id === 'notebook') t.out.push(pick(s, knockable(s)));
      if (id === 'slingshot') setQuestion(s, draw(s, t.group));
    },
    pass(s) {
      const t = s.turn; must(t.step === 'ask' && !t.deal && !t.work, 'you have to answer this one');
      t.passes++;
      if (t.passes >= s.players.length) { t.step = 'done'; t.nobody = true; return; }
      t.p = (t.p + 1) % s.players.length; t.used = []; t.safe = false;
    },
    bet(s, { n }) {
      const t = s.turn; must(t.step === 'bet' && Number.isInteger(n) && n > 0, 'not now');
      if (n > s.players[t.p].jar) askSonny(s, t.p, n, { type: 'bet', n }); else placeBet(s, n);
    },
    side(s, { p, side, n }) {
      const t = s.turn; must(t.step === 'sides' && p !== t.p, 'not now');
      if (!side) { delete t.sides[p]; return; }
      must(C.sideStakes.includes(n), 'no such stake');
      if (n > s.players[p].jar) askSonny(s, p, n, { type: 'side', p, side, n }); else placeSide(s, p, side, n);
    },
    lockSides(s) { const t = s.turn; must(t.step === 'sides', 'not now'); for (const [p, v] of Object.entries(t.sides)) move(s, +p, 'pot', v.n); t.step = 'answer'; },
    answer(s, { i }) { const t = s.turn; must(t.step === 'answer' && i >= 0 && i < 4 && !t.out.includes(i), 'not that one'); t.said = i; t.step = 'face'; say(s, 'face', {}); },
    reveal(s) { must(s.turn.step === 'face', 'not now'); reveal(s); },
    steal(s, { p, i }) {
      const t = s.turn; must(t.step === 'steal' && p !== t.p, 'not now');
      if (i == null) { delete t.steal[p]; return; }
      must(i !== t.said && !t.out.includes(i), 'not that one');
      if (s.players[p].jar < C.stealFee) askSonny(s, p, C.stealFee, { type: 'steal', p, i }); else t.steal[p] = i;
    },
    lockSteal(s) { must(s.turn.step === 'steal', 'not now'); settleSteal(s); },
    nextQuestion(s) {
      must(s.phase === 'quiz' && s.turn.step === 'done', 'finish this one'); s.quiz.n++;
      if (s.quiz.n < s.quiz.total) return nextTurn(s);
      if (s.quiz.where === 'stop') countQuestion(s); else s.phase = 'gift';
    },

    /* Sonny's loan */
    readPrint(s) { must(s.loan && s.loan.print, 'no small print'); s.loan.read = true; s.loan.fee = 0; },
    sign(s) {
      const l = s.loan; must(l, 'no loan'); const P = s.players[l.p], total = l.owe + l.fee;
      move(s, 'sonny', l.p, l.get); P.tab += total; P.loans++; P.borrowed += l.get;
      s.receipts.push({ p: l.p, what: `Borrowed ${l.get}`, owe: total });
      s.signed = { p: l.p, get: l.get, owe: total, fee: l.fee }; s.loan = null; say(s, 'signed', { p: l.p });
      const r = l.resume;
      if (r.type === 'bet') { s.turn.betLoan = l.get; placeBet(s, r.n); }
      if (r.type === 'side') placeSide(s, r.p, r.side, r.n);
      if (r.type === 'steal') s.turn.steal[r.p] = r.i;
    },
    decline(s) { must(s.loan, 'no loan'); s.loan = null; say(s, 'bye', {}); },

    /* "How many did we pass?" Everyone guesses in the open */
    guess(s, { p, i }) { must(s.phase === 'count' && !s.count.done, 'not now'); if (i == null) delete s.count.picks[p]; else s.count.picks[p] = i; },
    lockCount(s) { const c = s.count; must(s.phase === 'count' && !c.done, 'not now'); c.done = true; for (const [p, i] of Object.entries(c.picks)) if (c.options[i] === c.answer) move(s, 'farmer', +p, C.countPrize); },

    /* camp */
    settle(s, { how }) {
      must(s.phase === 'settle', 'not now'); const p = s.settle.who[s.settle.i], P = s.players[p];
      if (how === 'pay') { move(s, p, 'sonny', P.tab); P.paid += P.tab; P.tab = 0; }
      else if (how === 'wait') { move(s, p, 'sonny', C.loan.waitFee); P.paid += C.loan.waitFee; }
      else if (how === 'work') { must(P.jar < P.tab, 'can pay'); P.work = true; }
      else must(false, 'no such choice');
      s.settle.i++; nextDebtor(s);
    },
    category(s, { g }) { must(s.phase === 'category' && s.menu.includes(g), 'not on the list'); startQuiz(s, 'camp', g); },
  };
  /* what may still be tapped while Sonny is holding out a contract */
  const WITH_LOAN = ['sign', 'decline', 'readPrint'];

  function reduce(state, action) {
    const s = structuredClone(state);
    s.ev = [];
    must(DO[action.type], 'unknown move ' + action.type);
    must(!s.loan || WITH_LOAN.includes(action.type), 'answer Sonny first');
    if (s.signed && action.type !== 'sign') s.signed = null;
    DO[action.type](s, action);
    return s;
  }

  /* every legal move from here. The tests play whole games with this */
  function legal(s) {
    const t = s.turn, A = [], N = range(s.players.length), add = (type, o) => A.push({ type, ...o });
    if (s.loan) { add('sign'); add('decline'); if (s.loan.print && !s.loan.read) add('readPrint'); return A; }
    const lend = (p, n) => loansFor(s, p, n) <= C.loan.maxAtOnce;
    switch (s.phase) {
      case 'story': case 'split': case 'meet': case 'sonnyHello': case 'gift': add('next'); break;
      case 'auction': if (s.auction.sold) add('nextItem'); else { add('sell'); for (const p of bidders(s)) if (p !== s.auction.by && s.players[p].jar > s.auction.bid) add('bid', { p, n: s.auction.bid + 1 }); } break;
      case 'cart': if (s.cart.turn < N.length) DECOR.filter(d => !s.cart.decor.includes(d)).forEach(d => add('decorate', { d })); else add('drive'); break;
      case 'road': add('arrive'); break;
      case 'count': if (s.count.done) add('next'); else { add('lockCount'); for (const p of N) range(4).forEach(i => add('guess', { p, i })); } break;
      case 'settle': { const P = s.players[s.settle.who[s.settle.i]]; if (P.jar >= P.tab) add('settle', { how: 'pay' }); else add('settle', { how: 'work' }); if (P.jar >= C.loan.waitFee) add('settle', { how: 'wait' }); break; }
      case 'category': s.menu.forEach(g => add('category', { g })); break;
      case 'quiz':
        if (t.step === 'offer') { add('takeDeal'); add('refuseDeal'); }
        if (t.step === 'work') add('clockOn');
        if (t.step === 'ask') { add('claim'); if (!t.deal && !t.work) add('pass'); for (const id of ['hint', ...Object.keys(ITEMS)]) if (!helpBlocked(s, id)) add('help', { id }); }
        if (t.step === 'bet') { betOptions(s).forEach(b => add('bet', { n: b.n })); add('unclaim'); }
        if (t.step === 'sides') { add('lockSides'); for (const p of others(s)) for (const n of C.sideStakes) if (lend(p, n)) for (const side of ['back', 'doubt']) add('side', { p, side, n }); }
        if (t.step === 'answer') range(4).filter(i => !t.out.includes(i)).forEach(i => add('answer', { i }));
        if (t.step === 'face') add('reveal');
        if (t.step === 'steal') { add('lockSteal'); for (const p of others(s)) range(4).filter(i => i !== t.said && !t.out.includes(i)).forEach(i => add('steal', { p, i })); }
        if (t.step === 'done') add('nextQuestion');
    }
    return A;
  }

  const E = { C, ITEMS, KID, ITEM_OF, PAINTS, DECOR, SIGHTS, groups, newGame, reduce, legal, question, hintsFor, narrowed, others, face, bidders, quota, item, helpCost, helpBlocked, betOptions, loansFor, turnPlayer, debtors, standings, campGroups, poorest };
  if (node) module.exports = E; else root.Engine = E;
})(globalThis);
