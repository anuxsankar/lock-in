/* The screens: one task at a time, said in the bar at the bottom, with its buttons beside it. */
(() => {
  const E = Engine, C = E.C, $ = i => document.getElementById(i), SAVE = 'lockin-v3', SEEN = 'lockin-v3-seen';
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* same */ } } };
  let G = null, past = [], ui = { screen: 'title', help: false, stake: {}, names: ['', '', '', ''], arrived: false, menu: false }, hideT = 0;

  /* ---- building blocks ---- */
  const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'on') Object.assign(e, v); else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
  /* o: go = the main button, off = why it can't be used, small = second line, on = toggled */
  const btn = (label, run, o = {}) => el('button', { type: 'button', class: [o.go && 'go', o.sonny && 'sonny', o.class].filter(Boolean).join(' ') || null, disabled: !!o.off, 'aria-pressed': o.on == null ? null : String(!!o.on), 'aria-label': o.aria, id: o.id, on: { onclick: run } }, label, o.small ? el('small', {}, o.small) : null);
  const who = (p, title, row) => el('div', { class: 'who', role: 'group', 'aria-label': name(p) }, el('div', { class: 'whoTop' }, el('span', { class: 'hand' }, Scene.plain(name(p))), title), el('div', { class: 'row' }, row));
  const name = p => G.players[p].name, many = (n, w = 'marble') => `${n} ${w}${n === 1 ? '' : 's'}`;
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  const kidOwner = kid => G.players.findIndex(p => p.kids.includes(kid));

  /* ---- playing a move ---- */
  const NO_UNDO = ['reveal', 'lockSteal', 'lockCount', 'arrive', 'nextQuestion', 'category'];
  function act(type, o = {}) {
    let n; try { n = E.reduce(G, { type, ...o }); } catch (e) { console.warn(e.message); return; }
    if (NO_UNDO.includes(type)) past = []; else { past.push(G); if (past.length > 30) past.shift(); }
    G = n; ui.help = false;
    if (type === 'claim' && G.turn.step === 'bet') hide(1.6); else if (type === 'reveal') hide(1.7); else if (type !== 'answer') unhide();
    if (['bid', 'side', 'steal', 'guess', 'paint', 'decorate'].includes(type)) Sound.play(type === 'bid' ? 'bid' : 'tap');
    if (type === 'category') { const m = store.get(SEEN) || { q: {}, g: {} }; m.g[o.g] = (m.g[o.g] || 0) + 1; store.set(SEEN, m); }
    if (type === 'reveal' || (type === 'pass' && G.turn.nobody)) { const m = store.get(SEEN) || { q: {}, g: {} }; m.q[G.turn.q] = (m.q[G.turn.q] || 0) + 1; store.set(SEEN, m); }
    store.set(SAVE, G); Scene.show(G, G.ev); render();
  }
  const next = () => act('next');
  const hide = s => { if (Scene.calm) return; $('card').classList.add('away'); clearTimeout(hideT); hideT = setTimeout(unhide, s * 1000); };
  const unhide = () => { clearTimeout(hideT); $('card').classList.remove('away'); };
  const undo = () => { if (!past.length) return; G = past.pop(); store.set(SAVE, G); unhide(); Scene.show(G); render(); };
  function begin(names) { const m = store.get(SEEN) || { q: {}, g: {} }; G = E.newGame({ names, seed: Date.now() % 2147483647, seen: m.q, played: m.g }); past = []; ui.stake = {}; ui.arrived = false; ui.screen = 'game'; store.set(SAVE, G); Scene.show(G); render(); }

  /* ---- each screen returns { say, sub, acts, card, deal } ---- */
  const FIRST = {
    title() { const old = store.get(SAVE), can = old && old.v === 3 && old.phase !== 'final'; return { say: 'Know it, or bluff it.', sub: 'Betting trivia for 2 to 4 people and one screen. One of you taps for everybody.', acts: [can && btn('Carry on', () => { G = old; ui.screen = 'game'; ui.arrived = false; Scene.show(G); render(); }, { go: 1 }), btn(can ? 'New game' : 'Play', () => { ui.screen = 'names'; render(); $('n0')?.focus(); }, { go: !can })] }; },
    names() {
      const go = btn('Open the treehouse', () => start(), { go: 1, id: 'start' }), ready = () => ui.names.filter(n => n.trim()).length, start = () => { if (ready() >= 2) begin(ui.names.map(n => n.trim()).filter(Boolean)); };
      const field = i => { const inp = el('input', { id: 'n' + i, maxlength: 10, autocomplete: 'off', spellcheck: 'false', value: ui.names[i], placeholder: i < 2 ? 'Name' : 'Name (optional)', on: { oninput: e => { ui.names[i] = e.target.value; go.disabled = ready() < 2; }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); const nx = $('n' + (i + 1)); if (nx && ui.names[i].trim()) nx.focus(); else start(); } } } }); return el('label', { for: 'n' + i }, el('span', {}, 'Jar ' + (i + 1)), inp); };
      go.disabled = ready() < 2; return { card: { class: 'slim', body: [el('h2', {}, 'Whose jars are these?'), el('div', { class: 'names' }, [0, 1, 2, 3].map(field))] }, say: 'Write your names on the jars.', sub: 'You need at least two people.', acts: [btn('Back', () => { ui.screen = 'title'; render(); }), go] };
    },
  };
  const PHASE = {
    story: () => G.beat === 0
      ? { say: 'Mr. Pickles stole every marble in town.', sub: 'His sack has a hole in it, so he’s leaving a trail.', acts: [btn('What’s left?', next, { go: 1 })] }
      : { say: 'He missed one stash. Yours.', sub: 'It’s in the treehouse. Split it evenly, then go and get the rest back.', acts: [btn('Split the stash', next, { go: 1 })] },
    split: () => ({ say: `${C.startMarbles} each. That’s everything you have.`, sub: 'There are four things worth taking along. You’ll have to bid for them.', acts: [btn('Start bidding', next, { go: 1 })] }),
    auction() {
      const a = G.auction, id = E.item(G), I = E.ITEMS[id], can = E.bidders(G), card = { class: 'slim', body: [el('h2', {}, `The ${I.name}`), el('p', {}, WHAT[id]), el('p', { class: 'dim' }, `Win it and you play ${E.KID[I.kid]}. Anyone can use it on their question, but they pay you ${C.rent}. You pay ${C.ownUse}.`)] };
      if (a.sold) return { card, say: `${name(a.to)} gets the ${I.name}${a.bid ? ` for ${a.bid}` : ' for nothing'}.`, sub: `${name(a.to)} is ${E.KID[I.kid]}, ${ROLE[I.kid]}.`, acts: [btn(a.i < 3 ? 'Next item' : 'Build the cart', () => act('nextItem'), { go: 1 })] };
      if (can.length < 2) { const p = can[0] ?? E.poorest(G, G.players.map((_, i) => i)); return { card, say: `Nobody’s left to bid against ${name(p)}.`, sub: can.length ? `So the ${I.name} is free.` : `The spare item goes to whoever has the fewest marbles.`, acts: [btn(`Give it to ${name(p)}`, () => act('sell'), { go: 1 })] }; }
      return { card, say: a.by == null ? `Who wants the ${I.name}?` : `${name(a.by)} bids ${a.bid}. Anyone else?`, sub: a.by == null ? 'Shout a number. The bids pay for the cart, so they’re gone for good.' : 'Take your time. It’s sold when everyone stops.', acts: [...can.map(p => who(p, null, [1, 5].map(x => a.bid + x).map(n => btn(`Bid ${n}`, () => act('bid', { p, n }), { off: p === a.by || n > G.players[p].jar, aria: `${name(p)} bids ${n}` })))), btn(a.by == null ? 'Nobody wants it' : `Sold to ${name(a.by)}`, () => act('sell'), { go: a.by != null })] };
    },
    cart() {
      const k = G.cart, done = k.turn >= G.players.length, inp = el('input', { id: 'cartName', maxlength: 20, autocomplete: 'off', spellcheck: 'false', value: k.name, placeholder: 'The Wobbler', on: { onchange: e => { G = E.reduce(G, { type: 'nameCart', name: e.target.value }); store.set(SAVE, G); } } });
      return { card: { class: 'slim', body: [el('h2', {}, 'Build the cart'), el('p', { class: 'lab', id: 'pl' }, 'Paint'), el('div', { class: 'row', role: 'group', 'aria-labelledby': 'pl' }, E.PAINTS.map(p => btn('', () => act('paint', { paint: p }), { class: 'sw sw-' + p, on: k.paint === p, aria: p }))), el('p', { class: 'lab', id: 'dl' }, 'Bits and pieces'), el('div', { class: 'row', role: 'group', 'aria-labelledby': 'dl' }, E.DECOR.map(d => btn(DECOR[d], () => act('decorate', { d }), { on: k.decor.includes(d), off: done || k.decor.includes(d) }))), el('label', { class: 'cartName', for: 'cartName' }, el('span', { class: 'lab' }, 'Name'), inp)] },
        say: done ? 'It has wheels. Good enough.' : `${name(k.turn)}, stick something on it.`, sub: done ? 'Argue about the paint and the name, then go.' : 'One piece each. It won’t go any faster, but it’ll be yours.', acts: [btn('Hit the road', () => { const v = $('cartName')?.value; if (v != null) G = E.reduce(G, { type: 'nameCart', name: v }); ui.arrived = false; act('drive'); }, { go: 1, off: !done })] };
    },
    road() {
      const d = kidOwner('meera'), hold = (label, v, o) => { const b = btn(label, () => {}, o), on = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); Scene.drive(v); }, off = () => Scene.drive(0); b.onpointerdown = on; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off; b.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); Scene.drive(v); } }; b.onkeyup = off; b.onblur = off; return b; };
      const first = G.leg === 1;
      return { say: ui.arrived ? (first ? 'There’s a man with a goat in the road.' : 'Somebody’s already lit a fire.') : first ? `${name(d)} has the toolbox, so ${name(d)} drives.` : 'It’s getting dark. Keep going.', sub: ui.arrived ? 'You can still roll back for another look.' : first ? 'Keep your eyes open on the way. Hold the button, or the arrow keys.' : `${name(d)}’s still driving. Hold the button, or the arrow keys.`, acts: [btn('Honk', honk), hold('Roll back', -1), ui.arrived ? btn(first ? 'Stop here' : 'Make camp', () => { ui.arrived = false; Scene.drive(0); act('arrive'); }, { go: 1 }) : hold('Drive', 1, { go: 1, id: 'drive' })] };
    },
    meet: () => ({ say: '“I sold my hill. Now I rent it.”', sub: `${C.localName}, the goat farmer. He found some of Pickles’ marbles, and he’ll bet them against you.`, acts: [btn('Ask us something', next, { go: 1 })] }),
    count() {
      const c = G.count, S1 = SIGHT[c.sight], ps = G.players.map((_, p) => p);
      if (!c.done) return { card: { body: [el('p', { class: 'q' }, `How many ${S1[1]} did you pass on the way here?`)] }, say: '“Did anyone look?”', sub: `Everyone guesses, and it’s free. Get it right for ${many(C.countPrize)}.`, acts: [...ps.map(p => who(p, null, c.options.map((n, i) => btn(String(n), () => act('guess', { p, i: c.picks[p] === i ? null : i }), { on: c.picks[p] === i, class: 'sm', aria: `${name(p)} says ${n}` })))), btn('Lock in', () => act('lockCount'), { go: 1, off: !Object.keys(c.picks).length })] };
      const won = ps.filter(p => c.options[c.picks[p]] === c.answer);
      return { card: { body: [el('p', { class: 'q' }, `There were ${c.answer} ${S1[1]}.`)] }, say: won.length ? `${list(won.map(name))} ${won.length > 1 ? 'were' : 'was'} paying attention.` : '“Nobody looks any more.”', sub: `${won.length ? many(C.countPrize) + (won.length > 1 ? ' each. ' : '. ') : ''}The farmer says Pickles went over the hill, and that a nice man is camping there.`, acts: [btn('Back in the cart', next, { go: 1 })] };
    },
    sonnyHello: () => ({ say: '“Mr. Fairweather was my father. Call me Sonny.”', sub: `You covered ${G.went} km today and Pickles did ${C.chase.picklesPerLeg}. He’s ${G.gap} km ahead. Sonny has soup, a fire and a quiz.`, acts: [btn(E.debtors(G).length ? 'Talk about what we owe' : 'Sit down', next, { go: 1 })] }),
    settle() {
      const p = G.settle.who[G.settle.i], P = G.players[p], short = P.jar < P.tab;
      return { deal: { title: P.name, rows: [['You owe', P.tab], ['You have', P.jar]], text: short ? '“Can’t cover it? Don’t you worry. You can help me out tonight instead.”' : '“No rush. There’s never any rush.”' }, say: '“Pay me back whenever, kiddo.”', sub: short ? `Work it off: Sonny picks your question, puts up ${C.work.bet} of his own and keeps ${C.work.keeps} if you win.` : `Waiting costs ${C.loan.waitFee}, and you’ll still owe ${P.tab}.`, acts: [btn(`Pay ${P.tab}`, () => act('settle', { how: 'pay' }), { go: !short, off: short, small: short ? `${P.tab - P.jar} short` : 'and you’re square' }), btn(`Pay ${C.loan.waitFee} to wait`, () => act('settle', { how: 'wait' }), { off: P.jar < C.loan.waitFee, small: `still owe ${P.tab}` }), short && btn('Work it off', () => act('settle', { how: 'work' }), { go: 1, small: 'tonight' })] };
    },
    category: () => ({ card: { body: [el('h2', {}, 'Sonny’s quiz night'), el('div', { class: 'cats' }, G.menu.map(g => { const m = E.groups[g] || { name: 'Lucky dip', about: 'A bit of everything' }; return btn(el('b', {}, m.name), () => { ui.cat = g; act('category', { g }); }, { class: 'cat', small: m.about + (G.played[g] ? '. Played before' : '') }); }))] }, say: '“You pick, I ask.”', sub: 'Agree on one category. Everybody’s question tonight comes from it.', acts: [] }),
    gift: () => ({ say: '“For you. Found it. No charge.”', sub: 'Sonny gives you a piece of a key. He says it opens Mr. Pickles’ vault, and he seems sure about it.', acts: [btn('Count the marbles', next, { go: 1 })] }),
    final() {
      const R = E.standings(G), top = R[0], b = G.biggest, owed = R.reduce((n, r) => n + r.tab, 0);
      return { card: { class: 'receipt', body: [el('h2', {}, G.cart.name + ', first night'), el('table', {}, el('thead', {}, el('tr', {}, ['', 'In the jar', 'Owes Sonny', 'Really has'].map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, R.map(r => el('tr', {}, el('th', { scope: 'row' }, name(r.p)), el('td', {}, r.jar), el('td', { class: r.tab ? 'red' : null }, r.tab || '0'), el('td', {}, el('b', {}, r.net < 0 ? '−' + -r.net : r.net)))))), el('p', {}, [b ? `Biggest bet: ${b.n} by ${name(b.p)}${b.borrowed ? `, ${b.borrowed} of it Sonny’s` : ''}.` : '', G.receipts.length ? ` Papers signed: ${G.receipts.length}.` : ' Nobody signed anything.'].join(''))] }, say: owed ? '“Sleep well. It’ll keep.”' : '“Nobody owes me? Well. There’s always tomorrow.”', sub: `${name(top.p)} is ahead with ${many(top.net)} after debts. Pickles is ${G.gap} km ahead. To be continued.`, acts: [btn('New players', () => { ui.screen = 'names'; G = null; Scene.show(null); render(); }), btn('Play again', () => begin(G.players.map(p => p.name)), { go: 1 })] };
    },
    quiz() { return STEP[G.turn.step](); },
  };
  const WHAT = { torch: 'Opens a hint on your question.', toolbox: `Gives back up to ${C.toolboxCovers} of a wrong bet.`, notebook: 'Knocks out one wrong answer.', slingshot: 'Swaps your question for a new one.' };
  const SHORT = { hint: 'open a hint', torch: 'open a hint', toolbox: `saves up to ${C.toolboxCovers}`, notebook: 'knock one out', slingshot: 'new question' };
  const ROLE = { avi: 'the reckless one', meera: 'the fixer', ash: 'the know-it-all', kabir: 'the troublemaker' };
  const DECOR = { flag: 'Flag', horn: 'Horn', eyes: 'Googly eyes', duck: 'Lucky duck', bunting: 'Bunting', flames: 'Flames', antlers: 'Antlers', pinwheel: 'Pinwheel' };
  const SIGHT = { windmill: ['windmill', 'windmills'], scarecrow: ['scarecrow', 'scarecrows'], kite: ['kite', 'kites'], haybale: ['hay bale', 'hay bales'] };
  const OOPS = { avi: '“Still counts.”', meera: '“Who built this question?”', ash: '“Technically, the question is wrong.”', kabir: '“I was testing you.”' };

  /* ---- the question card ---- */
  function qCard(pickable) {
    const T = G.turn, q = E.question(G), over = T.step === 'done';
    const opts = q.options.map((o, i) => { const out = T.out.includes(i), said = T.said === i, wrongSaid = said && T.right === false, cls = ['opt', out && 'out', over && i === q.answer && 'yes', wrongSaid && 'no', said && T.right == null && 'said'].filter(Boolean).join(' '); const b = btn('', () => act('answer', { i }), { class: cls, off: !pickable || out }); b.append(el('b', {}, 'ABCD'[i]), el('span', {}, o)); if (over && i === q.answer) b.setAttribute('aria-label', o + ', right answer'); return b; });
    const hints = E.hintsFor(G).slice(0, T.hints);
    return { class: 'speech', body: [el('p', { class: 'q' }, q.q), el('div', { class: 'opts' }, opts), hints.length ? el('ol', { class: 'hints hand' }, hints.map(h => el('li', {}, Scene.plain(h)))) : null, over && q.fact ? el('p', { class: 'fact' }, q.fact) : null] };
  }
  const host = () => G.quiz.where === 'camp' ? 'Sonny' : 'The farmer';
  const STEP = {
    offer() { const T = G.turn, o = T.offer, n = name(T.p), I = o.item && E.ITEMS[o.item], fee = Math.min(C.deals.refuseFee, G.players[T.p].jar); return { deal: o.kind === 'tab' ? { title: 'Double or nothing', rows: [['Right', 'debt gone'], ['Wrong', `owe ${o.tab * 2}`]], text: `${n} owes ${o.tab} now.` } : { title: `Your ${I.name}`, rows: [['Right', `win ${o.prize}`], ['Wrong', `I own the ${I.name}`]], text: '“You’d still get to use it! I’d just have the owning part.”' }, say: `“${n}. Let’s make it interesting.”`, sub: 'You hear the question after you decide. No passing it on.', acts: [btn('Deal', () => act('takeDeal'), { go: 1 }), btn('Just marbles', () => act('refuseDeal'), { small: fee ? `costs ${fee} to say no` : 'no hard feelings' })] }; },
    work() { const P = G.players[G.turn.p]; return { deal: { title: 'Helping out', rows: [['Sonny puts up', C.work.bet], ['He keeps', C.work.keeps], ['You keep', C.work.bet - C.work.keeps]], text: `Until the ${P.tab} is paid.` }, say: `“${P.name}, I picked this one for you.”`, sub: 'His question, his marbles. If you’re wrong, you still owe him.', acts: [btn('Clock on', () => act('clockOn'), { go: 1 })] }; },
    ask() {
      const T = G.turn, n = name(T.p), P = G.players[T.p], notes = [T.passes ? `${name(T.asked)} passed.` : '', T.safe ? `The Toolbox will save up to ${C.toolboxCovers}.` : ''].filter(Boolean).join(' ');
      if (ui.help) return { card: qCard(), say: 'Who can help?', sub: `${n} has ${many(P.jar)}. You pay whoever owns it.`, acts: [helpBtn('hint', host()), ...Object.keys(E.ITEMS).map(id => helpBtn(id)), btn('Back', () => { ui.help = false; render(); })] };
      return { card: qCard(), say: `${n}, do you know this one?`, sub: notes || (T.deal ? (T.deal.kind === 'tab' ? 'Right clears your debt. Wrong doubles it.' : `Your ${E.ITEMS[T.deal.item].name} is on the table.`) : T.work ? `Right pays ${C.work.keeps} off your debt.` : 'Say you do, even if you don’t. Then bet on it.'), acts: [btn('I’ve got this', () => act('claim'), { go: 1 }), btn('Get help', () => { ui.help = true; render(); }), !T.deal && !T.work && btn('Pass it on', () => act('pass'))] };
    },
    bet() {
      const n = name(G.turn.p), jar = G.players[G.turn.p].jar;
      return { card: qCard(), say: `How much, ${n}?`, sub: `${jar ? `${n} has ${many(jar)}.` : `${n}’s jar is empty.`} Win what you bet, or lose it.`, acts: [...E.betOptions(G).map(b => btn(b.loans ? `Bet ${b.n}` : b.all && b.n === jar ? `All ${b.n}` : `Bet ${b.n}`, () => act('bet', { n: b.n }), { sonny: b.loans, small: b.loans ? `${b.loans * C.loan.get} of it Sonny’s` : `win ${b.n}, lose ${b.n}` })), btn('Back', () => act('unclaim'))] };
    },
    sides() {
      const T = G.turn, n = name(T.p), stakeOf = p => T.sides[p]?.n || ui.stake[p] || C.sideStakes[0], top = p => el('span', { class: 'stakes' }, C.sideStakes.map(v => btn(String(v), () => { ui.stake[p] = v; if (T.sides[p]) act('side', { p, side: T.sides[p].side, n: v }); else render(); }, { on: stakeOf(p) === v, class: 'xs', off: E.loansFor(G, p, v) > C.loan.maxAtOnce, aria: `${name(p)} stakes ${v}` })));
      const S = (p, side, label) => { const on = T.sides[p]?.side === side, short = stakeOf(p) > G.players[p].jar && !on; return btn(label, () => act('side', on ? { p, side: null } : { p, side, n: stakeOf(p) }), { on, sonny: short, aria: `${name(p)}: ${label} for ${stakeOf(p)}${short ? ', borrowing from Sonny' : ''}` }); };
      return { card: qCard(), say: `Does ${n} really know?`, sub: `${T.deal ? '' : T.work ? '' : `${n} bet ${T.bet}${T.betLoan ? `, ${T.betLoan} of it borrowed` : ''}. `}Back if you believe it, Doubt if you don’t. Right, and you win your stake.`, acts: [...E.others(G).map(p => who(p, top(p), [S(p, 'back', 'Back'), S(p, 'doubt', 'Doubt')])), btn('Lock in', () => act('lockSides'), { go: 1 })] };
    },
    answer() { const T = G.turn; return { card: qCard(true), say: `Say it, ${name(T.p)}.`, sub: 'Then tap that answer on the board.', acts: [] }; },
    face() { const T = G.turn, D = E.others(G).filter(p => T.sides[p]?.side === 'doubt').map(name); const on = T.deal || T.work ? '' : `${T.bet} on it${T.betLoan ? `, and ${T.betLoan} of that is Sonny’s` : ''}. `; return { say: `${name(T.p)} says “${E.question(G).options[T.said]}”.`, sub: on + (D.length ? `${list(D)} ${D.length > 1 ? 'don’t' : 'doesn’t'} buy it.` : `Nobody doubts it. ${host()} isn’t saying.`), acts: [btn('Show us', () => act('reveal'), { go: 1 })] }; },
    steal() {
      const T = G.turn, lost = Math.max(0, T.bet - (T.saved || 0)); return { card: qCard(), say: `Wrong! Who wants to steal it?`, sub: `${many(C.stealFee)} to try. Right gets that back and ${lost > C.stealFloor ? `a share of the ${lost} ${name(T.p)} lost` : `${C.stealFloor} more`}.`, acts: [...E.others(G).map(p => who(p, null, [0, 1, 2, 3].filter(i => i !== T.said && !T.out.includes(i)).map(i => btn('ABCD'[i], () => act('steal', { p, i: T.steal[p] === i ? null : i }), { on: T.steal[p] === i, class: 'sm', sonny: G.players[p].jar < C.stealFee, aria: `${name(p)} says ${E.question(G).options[i]}` })))), btn(Object.keys(T.steal).length ? 'Lock in' : 'Nobody', () => act('lockSteal'), { go: 1 })] };
    },
    done() {
      const T = G.turn, n = name(T.p), P = G.players[T.p], q = E.question(G), last = G.quiz.n + 1 >= G.quiz.total, parts = Object.entries(T.won).filter(e => e[1]).map(([p, v]) => `${name(p)} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
      let say; if (T.nobody) say = 'Nobody? Nobody at all?'; else if (T.right) say = `${n} knew it!`; else if (T.stolen?.length) say = `${list(T.stolen.map(name))} stole it!`; else say = OOPS[E.face(G, T.p)];
      let extra = ''; if (T.deal?.kind === 'tab') extra = T.right ? `${n} owes nothing.` : `${n} now owes ${P.tab}.`; else if (T.deal) extra = T.right ? '' : `Sonny owns the ${E.ITEMS[T.deal.item].name} now.`; else if (T.work) extra = T.right ? (P.tab ? `${n} still owes ${P.tab}.` : `${n} has paid Sonny off.`) : `${n} still owes ${P.tab}.`; else if (T.saved) extra = `The Toolbox saved ${T.saved}.`;
      const debt = !T.deal && !T.work && P.tab && !T.nobody ? `${n} still owes Sonny ${P.tab}.` : '';
      return { card: qCard(), say, sub: [parts.length ? parts.join(', ') + '.' : T.nobody ? `It was “${q.options[q.answer]}”.` : '', extra, debt].filter(Boolean).join(' '), acts: [btn(last ? (G.quiz.where === 'camp' ? 'Finish the quiz' : 'What else, farmer?') : `${name((G.first + G.quiz.n + 1) % G.players.length)}’s question`, () => act('nextQuestion'), { go: 1 })] };
    },
  };
  function helpBtn(id, from) { const no = E.helpBlocked(G, id), hint = id === 'hint', cost = hint ? C.hintCost : E.helpCost(G, id), o = hint ? null : G.owner[id], to = hint ? from : o === 'sonny' ? 'Sonny' : o === G.turn.p ? 'yours' : name(o); return btn(hint ? 'Buy a hint' : E.ITEMS[id].name, () => act('help', { id }), { off: no, small: no || (hint ? `${cost} to ${from === 'Sonny' ? 'Sonny' : 'the farmer'}` : `${SHORT[id]}, ${cost}${to === 'yours' ? ' (yours)' : ' to ' + to}`) }); }

  /* Sonny's contract sits on top of whatever was going on */
  function loanScreen() {
    const l = G.loan, n = name(l.p), again = G.players[l.p].loans > 0;
    const fine = l.print ? btn(l.read ? `Handling fee of ${C.finePrint.fee} marbles.` : `Handling fee of ${C.finePrint.fee} marbles added on signing. Marbles are heavy. Somebody has to carry them.`, () => act('readPrint'), { off: l.read, class: 'fine' + (l.read ? ' gone' : '') }) : null;
    return { deal: { side: true, title: again ? 'A little more help' : 'A little help', rows: [['You get now', l.get], ['You owe Sonny', l.owe]], fine }, say: l.read ? '“Oh, that? That’s just decoration.”' : again ? `“Back so soon, ${n}? Lovely.”` : `“Bit short, ${n}? I’ve got you.”`, sub: l.read ? 'You read it out, so Sonny crossed it off.' : `Sonny Fairweather will lend ${n} ${l.get} marbles. ${again ? '' : 'Pay him back whenever.'}`, acts: [btn('Shake on it', () => act('sign'), { go: 1 }), btn('No thanks', () => act('decline'))] };
  }

  /* ---- putting a screen up ---- */
  let lastCard = '';
  function render() {
    const V = ui.screen !== 'game' ? FIRST[ui.screen]() : G.loan ? { ...PHASE.quiz(), ...loanScreen() } : PHASE[G.phase]();
    const signed = ui.screen === 'game' && G.signed && G.phase === 'quiz' && !G.loan ? `${name(G.signed.p)} owes Sonny ${G.players[G.signed.p].tab}.${G.signed.fee ? ` The extra ${G.signed.fee} was in the small print.` : ''} ` : '';
    const had = $('acts').contains(document.activeElement);
    $('say').textContent = Scene.plain(V.say); $('sub').textContent = signed + (V.sub || '');
    $('acts').replaceChildren(...(V.acts || []).filter(Boolean));
    const card = $('card'); card.hidden = !V.card; if (V.card) { card.dataset.kind = V.card.class || ''; card.replaceChildren(...V.card.body.filter(Boolean)); }
    const d = $('deal'); d.hidden = !V.deal; d.dataset.side = V.deal?.side ? 'yes' : ''; $('top').hidden = !!V.deal?.side && !Scene.S.narrow; if (V.deal) d.replaceChildren(el('h2', { class: 'hand' }, Scene.plain(V.deal.title)), el('dl', {}, V.deal.rows.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, String(b))])), ...[V.deal.text && el('p', {}, V.deal.text), V.deal.fine].filter(Boolean));
    const chase = ui.screen === 'game' && !['story', 'split', 'auction', 'cart'].includes(G.phase); $('chase').hidden = !chase; if (chase) $('km').textContent = G.gap + ' km ahead';
    $('undo').disabled = !past.length;
    Scene.aside(ui.screen === 'names');
    if (had) ($('acts').querySelector('.go:not(:disabled)') || $('acts').querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  const honk = () => { Sound.play('horn'); Scene.honk(); };

  /* ---- menu ---- */
  const menu = $('menu'); $('menuBtn').onclick = () => menu.showModal(); $('undo').onclick = () => { menu.close(); undo(); };
  $('sound').onclick = e => { Sound.on = !Sound.on; e.currentTarget.textContent = Sound.on ? 'Sound is on' : 'Sound is off'; e.currentTarget.setAttribute('aria-pressed', Sound.on); };
  $('quit').onclick = () => { menu.close(); ui.screen = 'title'; Scene.show(null); G = null; past = []; render(); };

  /* ---- keys: Enter for the main button, A to D for an answer, arrows to drive ---- */
  addEventListener('keydown', e => {
    if (menu.open || e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return;
    const driving = ui.screen === 'game' && G.phase === 'road';
    if (driving && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); Scene.drive(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.repeat) return;
    if (driving && e.key.toLowerCase() === 'h') honk();
    if (e.key === 'Enter' && !e.target.closest?.('button')) { const b = $('acts').querySelector('.go:not(:disabled)'); if (b && b.id !== 'drive') { e.preventDefault(); b.click(); } }
    const i = 'abcd'.indexOf(e.key.toLowerCase()); if (i >= 0 && ui.screen === 'game' && G.phase === 'quiz' && G.turn.step === 'answer') act('answer', { i });
  });
  addEventListener('keyup', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') Scene.drive(0); });
  addEventListener('blur', () => Scene.drive(0));

  Scene.start($('scene'), v => { ui.arrived = v; if (ui.screen === 'game' && G.phase === 'road') render(); });
  Scene.show(null); render();
  if (location.hash === '#test') window.LockIn = { get state() { return G; }, set state(v) { G = v; ui.screen = 'game'; past = []; Scene.show(G); render(); }, act, Scene, ui };
})();
