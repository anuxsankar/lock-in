/* Everything drawn on the stage. It reads the game state and never changes it.
   Units match the art: ground at y 0, up is negative, the stage is about 920 wide. */
const Scene = (() => {
  const { REST, CLAIM, mix, breathe, walk, base } = Line, E = Engine;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MARBLE = ['#ff5a5a', '#5a78ff', '#ffbd45', '#12c97b', '#a078ff', '#ff9ecb', '#67d3ff'];
  const LID = { avi: '#ff5a5a', meera: '#5a78ff', ash: '#12c97b', kabir: '#ffbd45' };
  const ALL = ['avi', 'meera', 'ash', 'kabir'], SEATS = ['avi', 'ash', 'kabir', 'meera'];
  const S = { t: 3, go: 0, k: 0, hit: {}, zoom: 0, fx: 0, view: 'title', born: 3, mood: 'day', speed: 0, want: 0, cap: '', capT: -9, son: null, sonOut: 0, face: 0, push: 0, floats: [], bubble: null };
  let G = null, shown = [], dirty = true, onArrive = null, cv, fly = [], spot = {}, bg = [], bgKey = '', trip = null, preview = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), back = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
  const plain = s => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

  /* ---- which picture goes with which part of the game ---- */
  const viewOf = s => !s ? 'title' : s.phase === 'story' && s.beat === 0 ? 'poster' : ['story', 'split', 'auction'].includes(s.phase) ? 'tree' : s.phase === 'cart' ? 'yard' : s.phase === 'road' ? 'road' + s.leg : ['meet', 'count'].includes(s.phase) || (s.phase === 'quiz' && s.quiz.where === 'stop') ? 'farm' : 'camp';
  const PLACES = {
    poster: [['hill', -250, 0, 1.1], ['hill', 230, 0, .9], ['cloud', -380, -340, .9], ['tree', -470, 0, 1.1], ['house', 560, 0, 1.1], ['fence', 40, 0, 1], ['pine', 640, 0, 1]],
    tree: [['hill', -230, 0, 1], ['hill', 520, 0, .8], ['treehouse', 345, 0, .96], ['fence', -480, 0, 1], ['tree', -570, 0, 1], ['flower', -20, 30, 1]],
    yard: [['hill', -330, 0, 1], ['hill', 390, 0, .9], ['sun', 420, -330, .9], ['house', -440, 0, 1.2], ['tree', 440, 0, 1.1], ['fence', -230, 0, 1], ['pine', 560, 0, 1]],
    farm: [['hill', -250, 0, 1.1], ['hill', 210, 0, .9], ['sun', 420, -318, .95], ['tree', -460, 0, 1.1], ['house', -560, 0, 1.1], ['fence', 375, 0, 1.1], ['pine', 480, 0, 1.1], ['sold', 228, 0, 1], ['bank', 620, 0, 1]],
    camp: [['hill', -300, 0, 1.1], ['hill', 300, 0, 1], ['stars', -330, -330, 1.1], ['moon', 420, -330, 1], ['stars', 300, -300, .8], ['pine', -480, 0, 1.3], ['pine', 480, 0, 1.4], ['tent', 400, 0, 1.25], ['pine', -560, 0, 1], ['tree', 600, 0, 1], ['lights', 230, -210, .9]],
  };
  const NARROW = { half: 205, H: 440 };

  /* ---- where everybody stands ---- */
  const seats = (n, narrow) => ({ 4: [-395, -290, -185, -80], 3: [-378, -232, -88], 2: [-330, -132], 0: [] })[n].map(x => narrow ? (x + 237) * .66 - 72 : x);
  const crew = () => { const L = []; if (!G) return L; const X = seats(G.players.length, S.narrow); G.players.forEach((P, p) => { const g = P.kids.length > 1 ? (S.narrow ? 30 : 47) : 0; P.kids.forEach((k, i) => L.push({ k, p, x: X[p] + (i ? g : -g) })); }); return L; };
  const jarX = p => seats(G.players.length, S.narrow)[p];

  /* ---- things in motion ---- */
  const roll = (from, to, n) => { if (calm) return; for (let i = 0; i < Math.min(n, 18); i++) fly.push({ from, to, t: S.t + i * .045, c: MARBLE[(i * 3 + n) % 7], h: 60 + i * 7 % 40 }); };
  const shout = (c, m, x, y, f, col, rot = -.04) => { if (!m) return; m = plain(m); c.save(); c.translate(x, y); c.rotate(rot + .012 * Math.floor(S.t * 6 % 3)); c.font = `700 ${f}px Gaegu, "Comic Sans MS", cursive`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = f * .36; c.strokeStyle = '#fff'; c.strokeText(m, 0, 0); c.fillStyle = c.strokeStyle = col; c.lineWidth = f * .05; c.strokeText(m, 0, 0); c.fillText(m, 0, 0); c.restore(); };
  function posed(k, i, t) {
    const h = S.hit[k], go = S.go, R = breathe(REST[k], t, i * 1.7), q = go > 0 ? (go < 1 ? mix(R, walk(k, t + i * .3), go) : walk(k, t + i * .3)) : R;
    if (h == null) return q; const u = t - h; if (u < 0) return q;
    const dip = { ...q, pel: [q.pel[0], q.pel[1] + .2], lean: q.lean + .12, hn: [-.4, .7], mood: { ...q.mood, shut: 1 } };
    if (u < .14) return mix(q, dip, u / .14);
    if (u < .4) return mix(dip, { ...q, ...CLAIM[k], wind: .9 * (1 - (u - .14) / .26) }, Math.max(.02, back((u - .14) / .26)));
    const hop = k === 'avi' || k === 'kabir', end = hop ? 1 : 1.7, C = { ...q, ...CLAIM[k], wind: hop ? -.3 : .1, tilt: CLAIM[k].tilt + .03 * Math.sin(t * 9) };
    if (u < end) return C;
    if (u < end + .22) { const v = (u - end) / .22; return mix(C, { ...q, pel: [q.pel[0], q.pel[1] + (hop ? .16 * Math.sin(v * Math.PI) : 0)] }, v * v * (3 - 2 * v)); }
    if (u > 2.1) S.hit[k] = null; return q;
  }
  const LONG = 1.9;
  function adult(k, t, i) { const R = breathe(REST[k], t, i), u = S.hit[k] == null ? -1 : t - S.hit[k]; if (u < 0 || u > LONG + .3) return R; const C = { ...R, ...CLAIM[k], mood: { ...CLAIM[k].mood, mouth: ['yell', 'grin', 'smirk', 'yell'][Math.floor(t * 9) % 4] } }; return u < .36 ? mix(R, C, Math.max(.02, back(Math.min(1, u / .36)))) : u < LONG ? C : mix(C, R, (u - LONG) / .3); }
  function kid(c, k, x, y, t, i, o = {}) {
    let q = posed(k, i, t); if (o.sour) q = { ...q, mood: { ...q.mood, mouth: 'flat', brow: 1.1 } }; if (o.pose) q = o.pose(q);
    c.save(); c.translate(x, y); if (o.k) c.scale(o.k, o.k); const R = Line.draw(c, k, q, t, { loose: 1 }); c.restore(); return R;
  }
  const flip = (c, x, fn) => { c.save(); c.translate(x, 0); c.scale(-1, 1); fn(); c.restore(); };

  /* ---- the crayon world. Still scenes are painted once per wobble and reused ---- */
  function ground(c, w, h, g, M) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = M.sky; c.fillRect(0, 0, w, h); c.fillStyle = M.ground; c.fillRect(0, g, w, h); }
  function still(c, w, h, s, gy, t) {
    const M = Crayon.MOOD[S.mood], half = w / 2 / s, g = h * gy, items = (PLACES[S.view] || []).filter(i => !S.narrow || i[0] !== 'treehouse');
    const put = (c, fr, prog) => {
      const T = fr / 6 + .01; ground(c, w, h, g, M); c.setTransform(s, 0, 0, s, w / 2, g);
      const D = (n, x, y, k = 1) => Crayon.draw(c, n, x, y, T, prog, S.mood, s, { k, id: n + x });
      for (let x = -Math.ceil(half / 300) * 300; x < half + 300; x += 300) D('skyA', x, -g / s + 14);
      const far = i => ['hill', 'moon', 'stars'].includes(i[0]); items.filter(far).forEach(i => D(...i));
      for (let x = -Math.ceil(half / 330) * 330; x < half + 330; x += 330) { D('grassB', x, 24); D('grassA', x + 20, 34); D('edge', x, 0); }
      items.filter(i => !far(i)).forEach(i => D(...i));
    };
    if (t - S.born < 1.5 && !calm) { put(c, Math.floor(t * 6) % 3, Math.min(1, (t - S.born) / 1.4)); return; }
    const key = [w, h, S.font, S.view].join(); if (bgKey !== key) { bg = []; bgKey = key; }
    const f = calm ? 0 : Math.floor(t * 6) % 3; if (!bg[f]) { const v = document.createElement('canvas'); v.width = w; v.height = h; put(v.getContext('2d'), f, 1); bg[f] = v; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg[f], 0, 0);
  }

  /* ---- marbles and jars ---- */
  const disc = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#1f1f1f'; c.stroke(); c.beginPath(); c.arc(x - r * .3, y - r * .35, r * .24, 0, 7); c.fillStyle = '#fff'; c.fill(); };
  function jar(c, x, y, p, n, on) {
    const nr = S.narrow, W = nr ? 23 : 33, H = nr ? 46 : 58, P = G.players[p]; c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round';
    if (on) { c.beginPath(); c.ellipse(0, 1, W + 14, 9, 0, 0, 7); c.fillStyle = '#ffd02e'; c.fill(); }
    const shape = () => { c.beginPath(); c.moveTo(-W * .72, -H); c.quadraticCurveTo(-W * .72, -H + 7, -W, -H + 13); c.lineTo(-W, -7); c.quadraticCurveTo(-W, 0, -W + 8, 0); c.lineTo(W - 8, 0); c.quadraticCurveTo(W, 0, W, -7); c.lineTo(W, -H + 13); c.quadraticCurveTo(W * .72, -H + 7, W * .72, -H); c.closePath(); };
    shape(); c.fillStyle = '#ffffffd9'; c.fill(); c.save(); shape(); c.clip();
    const r = nr ? 4.6 : 6, per = Math.floor((W * 2 - 4) / (r * 2)), m = Math.min(Math.round(n), per * 7);
    for (let i = 0; i < m; i++) { const row = Math.floor(i / per); disc(c, -W + r + 2 + (i % per) * r * 2 + (row % 2 ? r * .7 : 0), -r - 1 - row * r * 1.72, r, MARBLE[(i * 3 + p * 2 + row) % 7]); }
    c.restore(); shape(); c.lineWidth = 2.4; c.strokeStyle = '#1f1f1f'; c.stroke(); c.beginPath(); c.roundRect(-W * .8, -H - 7, W * 1.6, 8, 3); c.fillStyle = LID[P.kids[0]] || '#ff831e'; c.fill(); c.stroke();
    const f = nr ? 14.5 : 24, T = plain(`${P.name} ${Math.round(n)}`); c.font = `700 ${f}px Gaegu, "Comic Sans MS", cursive`; c.textAlign = 'center'; c.lineWidth = f * .3; c.strokeStyle = '#fff'; c.strokeText(T, 0, f + 1); c.fillStyle = '#1f1f1f'; c.fillText(T, 0, f + 1);
    /* what they owe is stuck on the jar for everyone to see */
    if (P.tab) { c.save(); c.translate(nr ? -13 : -19, -H * .68); c.rotate(-.08); const z = nr ? .7 : 1; c.scale(z, z); c.fillStyle = '#fff'; c.strokeStyle = '#1f1f1f'; c.lineWidth = 2; c.beginPath(); c.rect(-6, -13, 50, 34); c.fill(); c.stroke(); c.fillStyle = '#b3261e'; c.font = '700 15px Gaegu, cursive'; c.fillText('owes', 19, 1); c.font = '700 19px Gaegu, cursive'; c.fillText(P.tab, 19, 17); c.restore(); }
    c.restore();
  }
  function jars(c, dt, active) {
    G.players.forEach((P, p) => { if (shown[p] == null) shown[p] = P.jar; shown[p] += (P.jar - shown[p]) * Math.min(1, dt * 3.2); if (calm || Math.abs(shown[p] - P.jar) < .4) shown[p] = P.jar; jar(c, jarX(p) + (S.narrow ? 0 : 4), S.narrow ? 66 : 88, p, shown[p], active === p); spot[p] = [jarX(p), 24]; });
    S.floats = S.floats.filter(f => S.t - f.t < 3.4 || calm);
    for (const f of S.floats) { const u = calm ? 1 : clamp((S.t - f.t) / .35, 0, 1); if (u > 0) shout(c, (f.n > 0 ? '+' : f.n < 0 ? '-' : '') + Math.abs(f.n), jarX(f.p) + 4, (S.narrow ? 14 : 24) - 16 * back(u), (S.narrow ? 26 : 44) * Math.max(.1, back(u)), f.n > 0 ? '#0b7a49' : '#c42222'); }
  }
  function pot(c, x, n) {
    const nr = S.narrow; c.save(); c.beginPath(); c.ellipse(x, 16, nr ? 25 : 40, nr ? 9 : 13, 0, 0, 7); c.fillStyle = '#fff6d8'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#1f1f1f'; c.setLineDash([7, 5]); c.stroke(); c.setLineDash([]);
    const per = nr ? 6 : 8; for (let i = 0; i < Math.min(n, 48); i++) { const row = Math.floor(i / per); disc(c, x + ((i % per) - (per - 1) / 2) * (nr ? 7 : 9) + (row % 2) * 3, 14 - row * (nr ? 6 : 8), nr ? 4 : 5.4, MARBLE[i * 3 % 7]); }
    if (n && !nr) { c.font = '700 26px Gaegu, cursive'; c.textAlign = 'center'; c.lineWidth = 8; c.strokeStyle = '#fff'; c.strokeText('Pot ' + n, x, 54); c.fillStyle = '#1f1f1f'; c.fillText('Pot ' + n, x, 54); } c.restore();
  }
  function flying(c) { for (let i = fly.length; i--;) { const m = fly[i], u = (S.t - m.t) / .55; if (u >= 1) { fly.splice(i, 1); continue; } if (u < 0) continue; const a = spot[m.from] || spot.pot, b = spot[m.to] || spot.pot; if (a && b) disc(c, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * m.h, S.narrow ? 4.6 : 6, m.c); } }

  /* ---- the cart ---- */
  const DECOR_AT = { flag: [-168, -96, 1], horn: [172, -100, 1], eyes: [118, -62, .9], duck: [158, -160, .9], bunting: [0, -92, .98], flames: [-128, -56, .95], antlers: [170, -90, .75], pinwheel: [-140, -92, .9] };
  function cart(c, x, k, t, s, o = {}) {
    const kart = G.cart, D = (n, X, Y, z = 1, r = 0) => Crayon.draw(c, n, X, Y, t, 1, S.mood, s, { k: z, rot: r }), bump = o.speed ? Math.sin(t * 17) * 1.6 * o.speed : 0;
    c.save(); c.translate(x, 0); c.scale(k, k); c.translate(0, bump); D('cartBack', 0, 0);
    if (o.decor !== 0) for (const d of ['flag', 'pinwheel']) if (kart.decor.includes(d)) D('d_' + d, ...DECOR_AT[d]);
    SEATS.forEach((id, i) => { const X = [-118, -46, 24, 98][i]; o.heads && (o.heads[id] = [x + X * k, (-Line.KIDS[id].leg - Line.KIDS[id].tor - 96) * k]); kid(c, id, X, -34 - Math.abs(Math.sin(t * 9 + i)) * 3 * (o.speed || 0), t, i, { pose: id === 'meera' ? q => S.hit.meera ? q : ({ ...q, hf: [.78, .16], of: 0, gf: 'grip' }) : null }); });
    D('cart_' + (o.paint || kart.paint), 0, 0); for (const X of [-104, 106]) D('wheel', X, -27, 1, (o.turn || 0));
    for (const d of ['bunting', 'flames', 'eyes', 'horn', 'antlers', 'duck']) if (kart.decor.includes(d)) D('d_' + d, ...DECOR_AT[d]);
    c.restore();
  }

  /* ---- the road ---- */
  const LINES = { windmill: ['See, a windmill!', 'Big spinny thing.', 'Another one.'], scarecrow: ['That one’s staring at me.', 'Oi, scarecrow!', 'Another one.'], kite: ['Ooh, a kite!', 'Who’s flying that?', 'Another one.'], haybale: ['Hay.', 'Hay again.', 'Do not jump in it, Avi.'], billboard: ['Who’s Sonny?', 'Him again.', 'He must be nice. He’s on a sign.'], lighthouse: ['Is that light always on?'], fire: ['I can see a fire!'] };
  function makeTrip() {
    const two = G.leg === 2, list = two ? ['billboard', 'pine', 'billboard', 'lighthouse', 'billboard'] : G.road.sights, gap = two ? 430 : 380, at = list.map((n, i) => ({ n: n === 'kite' ? 'kiteUp' : n, kind: n, x: 620 + i * gap + (i * 71 % 50), at: (i * 53 % 3) }));
    const seen = {}; at.forEach(a => { a.no = seen[a.kind] = (seen[a.kind] || 0) + 1; a.who = SEATS[(a.x * 7 | 0) % 4]; a.line = (LINES[a.kind] || [])[Math.min(a.no, 3) - 1]; if (!two && a.no === 2) a.line = null; });
    const len = 620 + list.length * gap + 200, trim = []; for (let x = 200, i = 0; x < len + 900; x += 250, i++) trim.push({ n: ['tree', 'pine', 'flower', 'tree', 'tulip', 'pine', 'fence'][(i * 5 + (two ? 1 : 0)) % 7], x: x + 60, small: 1 });
    trip = { key: G.leg, at, trim, len, turn: 0, told: false }; S.k = 0; S.speed = 0;
  }
  function road(c, w, h, t, dt) {
    if (!trip || trip.key !== G.leg) makeTrip();
    const nr = S.narrow, s = Math.min(h / (nr ? 500 : 540), w / (nr ? 460 : 920)), gy = .72, g = h * gy, half = w / 2 / s, M = Crayon.MOOD[S.mood], cx = nr ? -40 : -150;
    S.speed += (S.want - S.speed) * Math.min(1, dt * 5); if (Math.abs(S.speed) < .01 && !S.want) S.speed = 0; const was = S.k; S.k = clamp(S.k + S.speed * 330 * dt, 0, trip.len); trip.turn += (S.k - was) / 27;
    ground(c, w, h, g, M); c.setTransform(s, 0, 0, s, w / 2, g); const D = (n, x, y, k = 1) => Crayon.draw(c, n, x, y, t, 1, S.mood, s, { k }), tile = (n, y, L, sp) => { const o = S.k * sp; for (let i = Math.floor((o - half - 200) / L); i <= Math.ceil((o + half + 200) / L); i++) D(n, i * L - o, y); };
    tile('skyA', -g / s + 14, 300, .03); for (let i = -1; i < 8; i++) { const x = i * 420 - S.k * .25; if (Math.abs(x) < half + 200) D('hill', x, 0, i % 2 ? .8 : 1.1); } if (S.mood === 'day') D('sun', half * .72, -g / s + 95, .9); else { D('moon', half * .72, -g / s + 90); D('stars', -half * .4, -g / s + 90); }
    const near = x => Math.abs(x - S.k) < half + 220; for (const d of trip.trim) if (near(d.x)) D(d.n, d.x - S.k, -4, .8);
    tile('grassB', 0, 320, 1); tile('grassA', 60, 360, 1); tile('edge', 0, 330, 1);
    for (const d of trip.at) if (near(d.x)) D(d.n, d.x - S.k, 0, 1.18);
    const end = trip.len + 330; if (near(end)) { if (G.leg === 1) { flip(c, end - S.k + 60, () => Cast.goat(c, t)); D('fence', end - S.k + 150, 0); } else { D('tent', end - S.k + 60, 0, 1.2); D('fire', end - S.k - 60, 4, 1); } }
    c.fillStyle = S.mood === 'day' ? '#e9c98f' : '#8c7a8f'; c.fillRect(-half, 26, half * 2, 34); tile('edge', 30, 330, 1);
    c.save(); c.translate(0, 44); const heads = {}; cart(c, cx, 1, t, s, { speed: Math.abs(S.speed), turn: trip.turn, heads }); c.restore();
    /* somebody points it out, now and then */
    for (const d of trip.at) { const rel = d.x - S.k - cx; if (d.line && rel < 420 && rel > -60) talk(c, d.line, heads[d.who], half); }
    if (S.k >= trip.len - 1 && S.speed >= 0 && !trip.told) { trip.told = true; S.want = 0; onArrive?.(true); } else if (trip.told && S.k < trip.len - 40) { trip.told = false; onArrive?.(false); }
    if (Math.abs(S.speed) > 0) dirty = true;
  }
  function talk(c, m, at, half) { if (!at) return; m = plain(m); const f = S.narrow ? 22 : 28; c.save(); c.font = `700 ${f}px Gaegu, "Comic Sans MS", cursive`; const W = c.measureText(m).width + 34, x = clamp(at[0] - 30, -half + 10, half - W - 10), y = at[1] - 6; c.beginPath(); c.roundRect(x, y - f - 14, W, f + 18, 16); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#1f1f1f'; c.stroke(); c.beginPath(); c.moveTo(at[0] - 8, y + 3); c.lineTo(at[0], y + 18); c.lineTo(at[0] + 10, y + 3); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.fillRect(at[0] - 8, y + .5, 19, 3); c.fillStyle = '#1f1f1f'; c.textAlign = 'left'; c.fillText(m, x + 17, y - 8); c.restore(); }

  /* ---- the standoff before a reveal: the claimer against whoever doubts. It waits for the driver ---- */
  function standoff(c, w, h, s, t) {
    const T = G.turn, nr = S.narrow, u = calm ? 1 : Math.min(1, (t - S.face) / .28), e = 1 - (1 - u) ** 3, me = E.face(G, T.p), D = E.others(G).filter(p => T.sides[p]?.side === 'doubt').map(p => E.face(G, p)), host = G.quiz.where === 'camp' ? 'money' : 'farmer', R = D.length ? D : [host], cut = w * .04;
    const half = (col, off, fn) => { c.setTransform(1, 0, 0, 1, 0, 0); c.save(); c.beginPath(); if (off < 0) { c.moveTo(0, 0); c.lineTo(w / 2 + cut, 0); c.lineTo(w / 2 - cut, h); c.lineTo(0, h); } else { c.moveTo(w / 2 + cut, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w / 2 - cut, h); } c.closePath(); c.clip(); c.fillStyle = col; c.fillRect(0, 0, w, h); c.translate((1 - e) * off * w * .5, 0); fn(); c.restore(); };
    const k0 = h / (nr ? 205 : 190);
    half('#ffd02e', -1, () => { c.translate(w * .25, h * 1.32); c.scale(k0, k0); Crayon.draw(c, 'burst', 0, -125, t, 1, S.mood, s, { k: 1.05, a: .55 }); kid(c, me, 0, 0, t, 1); });
    half(host === 'money' && !D.length ? '#a89df0' : '#7cc4f4', 1, () => { const n = R.length, big = R[0] === host, k1 = k0 * (n > 1 ? (nr ? .62 : .8) : 1) * (big ? .8 : 1); R.forEach((k, i) => { c.save(); c.translate(w * (.76 + (i - (n - 1) / 2) * (nr ? .17 : .155)), h * (n > 1 ? 1.2 : big ? (host === 'money' ? 1.36 : 1.22) : 1.32)); c.scale(-k1, k1); if (big) Cast.draw(c, k, { ...breathe(REST[k], t, 2), mood: { ...REST[k].mood, brow: host === 'money' ? -.5 : 1 } }, t); else kid(c, k, 0, 0, t, i, { sour: 1 }); c.restore(); }); });
    c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.moveTo(w / 2 + cut, 0); c.lineTo(w / 2 - cut, h); c.lineWidth = Math.max(6, w * .007); c.strokeStyle = '#1f1f1f'; c.stroke();
  }

  /* ---- one frame ---- */
  function scene(c, w, h, t, dt) {
    S.narrow = w / h < 1.25; const nr = S.narrow, v = S.view;
    if (v.startsWith('road')) return road(c, w, h, t, dt);
    if (v === 'title') return title(c, w, h, t, dt);
    const H = nr ? NARROW.H : 540, half0 = nr ? NARROW.half : 460, gy = nr ? .76 : .755, s = Math.min(h / H, w / (half0 * 2)), g = h * gy, half = w / 2 / s, T = G.turn, quiz = G.phase === 'quiz', step = quiz ? T.step : '';
    if (step === 'face') return standoff(c, w, h, s, t);
    const L = crew(), at = k => L.find(o => o.k === k)?.x ?? 0;
    /* crash zoom on whoever is claiming */
    let who = null; for (const k of ALL) if (S.hit[k] != null && t - S.hit[k] < 1.8 && t >= S.hit[k]) who = k;
    const zoomed = who && !calm && quiz && ['bet', 'sides', 'done'].includes(step) && who === E.face(G, T.p) && S.zoomOk; S.zoom += ((zoomed ? 1 : 0) - S.zoom) * Math.min(1, dt * 13); if (zoomed) S.fx = at(who);
    still(c, w, h, s, gy, t); const z = 1 + S.zoom * (nr ? .3 : .55), px = w / 2 + S.fx * s, py = g - 92 * s;
    if (z > 1.005 && bg[0]) { c.setTransform(z, 0, 0, z, px - px * z, py - py * z); c.drawImage(bg[Math.floor(t * 6) % 3] || bg[0], 0, 0); }
    c.setTransform(s * z, 0, 0, s * z, (w / 2) * z + px - px * z, g * z + py - py * z);
    const D = (n, x, y, k = 1, o = {}) => Crayon.draw(c, n, x, y, t, o.p ?? 1, S.mood, s, { k, ...o });
    if (v === 'poster') { D('poster', nr ? 90 : 215, 20, nr ? 1.5 : 2.5); ALL.forEach((k, i) => kid(c, k, nr ? -170 + i * 52 : -350 + i * 105, 0, t, i)); return captions(c, w, h, s, g, half); }
    if (v === 'yard') { const paint = preview?.paint; cart(c, nr ? 0 : 205, nr ? .95 : 1.16, t, s, { paint }); return captions(c, w, h, s, g, half); }
    const camp = v === 'camp', P = { pot: nr ? 62 : 30, farm: nr ? 128 : 305, goat: nr ? 190 : 415, son: nr ? 92 : 300, sonny: nr ? 140 : 300 };
    if (v === 'tree') {
      Object.assign(spot, { stash: [nr ? 100 : 300, -210], cart: [nr ? 130 : 200, 40], pot: [130, 0] });
      const a = G.auction, id = G.phase === 'auction' && a.i < 4 ? E.ITEMS[E.item(G)].kid : null;
      if (id && a.sold) D('burst', at(id) + 4, -88, 1, { p: clamp((t - (S.hit[id] ?? t - 9) - .12) / .25, 0, 1), id: 'fx' });
      L.forEach((o, i) => kid(c, o.k, o.x, 0, t, i));
      if (G.phase !== 'auction') { if (G.phase === 'story') jars(c, dt, -1); else jars(c, dt, -1); }
      else { if (!a.sold) { const x = nr ? 100 : 130; c.beginPath(); c.ellipse(x, 6, 62, 14, 0, 0, 7); c.fillStyle = '#ffd02e'; c.fill(); kid(c, id, x, 4, t, 2, { k: nr ? 1.1 : 1.3 }); } jars(c, dt, a.sold ? a.to : a.by); }
      flying(c); return captions(c, w, h, s, g, half);
    }
    Object.assign(spot, { pot: [P.pot, 8], farmer: [P.farm, -70], sonny: [camp ? P.sonny : P.son, -110] });
    const shows = G.phase !== 'meet' && G.phase !== 'sonnyHello';
    if (camp) D('fire', nr ? 62 : 118, 6, nr ? .8 : 1);
    if (zoomed) { D('burst', at(who) + 4, -88, 1, { p: clamp((t - S.hit[who] - .12) / .25, 0, 1), id: 'fx' }); if (step === 'done') D('rain', at(who), -100, 1, { p: clamp((t - S.hit[who] - .3) / .5, 0, 1), id: 'rn' }); }
    const chance = quiz && !camp || G.phase === 'gift'; if (quiz && ['bet', 'sides', 'answer', 'steal'].includes(step) || quiz && step === 'done' && fly.length) pot(c, P.pot, T.deal || step === 'done' ? 0 : potNow());
    /* the host */
    if (camp) { flip(c, P.sonny, () => Cast.draw(c, 'money', G.loan ? { ...adult('money', t, 5), ...holding(t) } : adult('money', t, 5), t)); if (G.rightAnswers >= 0) D('cloud', P.sonny, nr ? -238 : -262, .62, { p: clamp((t - S.born - 1.6) / 1, 0, 1), id: 'son' }); if (G.phase === 'gift') { D('key', P.sonny - 74, -128 + 5 * Math.sin(t * 2), 1.1); } }
    else { flip(c, P.goat + S.push, () => Cast.goat(c, t)); flip(c, P.farm + S.push, () => Cast.draw(c, 'farmer', adult('farmer', t, 3), t)); }
    L.forEach((o, i) => kid(c, o.k, o.x, 0, t, i, { sour: quiz && T.sides[o.p]?.side === 'doubt' && ['sides', 'answer'].includes(step) }));
    if (!camp) stroll(c, P, half, t, D);
    if (shows) jars(c, dt, quiz && step !== 'done' ? (G.loan ? G.loan.p : T.p) : G.loan ? G.loan.p : G.phase === 'settle' ? G.settle.who[G.settle.i] : -1);
    flying(c);
    if (quiz && ['sides', 'answer'].includes(step)) for (const [p, o] of Object.entries(T.sides)) shout(c, (o.side === 'back' ? 'YES! ' : 'NOPE ') + o.n, jarX(+p) + 4, nr ? 18 : 24, nr ? 20 : 32, o.side === 'back' ? '#0b7a49' : '#c42222');
    if (quiz && step === 'steal') for (const [p, i] of Object.entries(T.steal)) shout(c, 'ABCD'[i] + '!', jarX(+p) + 4, nr ? 18 : 24, nr ? 26 : 42, '#2458b8');
    if (G.phase === 'count') for (const [p, i] of Object.entries(G.count.picks)) shout(c, String(G.count.options[i]), jarX(+p) + 4, nr ? 18 : 24, nr ? 26 : 42, G.count.done ? (G.count.options[i] === G.count.answer ? '#0b7a49' : '#c42222') : '#2458b8');
    captions(c, w, h, s, g, half);
  }
  const holding = t => ({ hf: [.8, -.2], pull: .45 + .05 * Math.sin(t * 2) });
  const potNow = () => { const T = G.turn; let n = T.bet || 0; if (T.step === 'answer') for (const o of Object.values(T.sides)) n += o.n; if (T.step === 'steal') n = Math.max(0, T.bet - (T.saved || 0)); return n; };
  /* at a stop, Sonny strolls in when somebody is short, and out again */
  function stroll(c, P, half, t, D) {
    if (S.son == null) return; const out = S.sonOut && t > S.sonOut, far = half + 70, a = calm ? 1 : Math.min(1, (t - S.son) / 1.1), b = out ? (calm ? 1 : Math.min(1, (t - S.sonOut) / 1.1)) : 0; S.push = (S.narrow ? 60 : 135) * Math.min(a, 1 - b);
    if (b >= 1) { S.son = null; S.sonOut = 0; S.push = 0; return; }
    const e = 1 - (1 - a) ** 2, x = P.son + (far - P.son) * (out ? b * b : 1 - e), mv = (a < 1 || b > 0) && !calm; c.save(); c.translate(x, 0); if (!out) c.scale(-1, 1); const R = Cast.draw(c, 'money', mv ? walk('money', t * 1.5) : { ...adult('money', t, 5), ...(G.loan ? holding(t) : {}) }, t); c.restore();
    if (!mv) D('cloud', x, R.head[1] - 88, .62, { p: calm ? 1 : clamp((t - S.son - 1.1) / .8, 0, 1), id: 'sn' });
  }
  function captions(c, w, h, s, g, half) {
    const u = S.t - S.capT; if (!S.cap || u > 1.9 || calm) return; c.setTransform(s, 0, 0, s, w / 2, g); const f = S.narrow ? 36 : 66, m = plain(S.cap); c.font = `700 ${f}px Gaegu, cursive`; const W = c.measureText(m).width / 2 + 20, x = clamp(S.capX ?? 0, -half + W, half - W); shout(c, m.slice(0, Math.ceil(m.length * clamp((u - .15) / .3, 0, 1))), x, -g / s + f + 10, f, S.capC || '#e23434');
  }
  function title(c, w, h, t, dt) {
    const nr = S.narrow, s = Math.min(h / (nr ? 460 : 470), w / (nr ? 392 : 820)), g = h * .8, half = w / 2 / s, M = Crayon.MOOD.day; if (!calm) S.k += dt * 62; S.go = calm ? 0 : 1;
    ground(c, w, h, g, M); c.setTransform(s, 0, 0, s, w / 2, g); const D = (n, x, y, k = 1) => Crayon.draw(c, n, x, y, t, 1, 'day', s, { k }), tile = (n, y, L, sp) => { const o = S.k * sp; for (let i = Math.floor((o - half - 200) / L); i <= Math.ceil((o + half + 200) / L); i++) D(n, i * L - o, y); }, wrap = (x, sp) => ((x - S.k * sp + 1000) % 2000 + 2000) % 2000 - 1000;
    tile('skyA', -g / s + 14, 300, .03); for (const [n, x, k] of [['hill', -330, 1], ['hill', 330, .8], ['hill', 820, 1.1]]) D(n, wrap(x, .35), 0, k);
    tile('grassB', 0, 320, 1); tile('grassA', 4, 360, 1); tile('edge', 0, 330, 1);
    for (const [n, x, k] of [['house', -372, 1.05], ['tree', -200, 1], ['fence', 40, 1], ['poster', 250, 1.05], ['windmill', 520, 1.1], ['pine', 700, 1], ['goat', 860, 1], ['billboard', -720, 1], ['scarecrow', -560, 1]]) { const X = wrap(x, 1); if (Math.abs(X) < half + 200) D(n, X, 0, k); }
    ALL.forEach((k, i) => kid(c, k, (i - 1.5) * (nr ? 84 : 104), 0, t, i)); shout(c, 'Lock In', S.aside && !nr ? 215 : 0, -g / s + (nr ? 105 : 128), nr ? 100 : 132, '#e23434', -.05);
  }

  /* ---- hooks for the app ---- */
  const SND = { claim: 'claim', right: 'right', wrong: 'wrong', steal: 'steal', sonny: 'sonny', signed: 'signed', face: 'face' };
  function show(s, ev = []) {
    const was = G, v = viewOf(s); G = s; dirty = true;
    if (v !== S.view) { S.view = v; S.born = S.t; S.want = 0; S.mood = v === 'camp' || v === 'road2' ? 'dusk' : 'day'; S.go = 0; S.zoom = 0; S.hit = {}; fly = []; S.cap = ''; S.son = null; S.push = 0; S.floats = []; trip = null; bg = []; bgKey = ''; }
    if (!s) return; if (!was || was.players.length !== s.players.length) shown = s.players.map(p => p.jar);
    const cap = (m, x, col) => { S.cap = m; S.capT = S.t; S.capX = x; S.capC = col; }, step = s.phase === 'quiz' ? s.turn.step : '';
    S.zoomOk = false; if (step === 'done' && was?.turn?.step !== 'done') S.floats = Object.entries(s.turn.won).filter(e => e[1]).map(([p, n]) => ({ p: +p, n, t: S.t + .7 })); else if (step !== 'done') S.floats = [];
    let coins = 0;
    for (const e of ev) {
      if (e.type === 'roll') { roll(e.from, e.to, e.n); coins += e.n; }
      if (SND[e.type]) Sound.play(SND[e.type]);
      if (e.type === 'claim') { S.hit = { [e.kid]: S.t }; if (s.phase === 'auction') cap(`${s.players[s.auction.to].name} is ${E.KID[e.kid]}!`, 200); else { S.zoomOk = true; cap('I’VE GOT THIS!', -120); } }
      if (e.type === 'help') S.hit = { [e.kid]: S.t };
      if (e.type === 'right') { S.hit = { [E.face(s, e.p)]: S.t }; S.zoomOk = true; cap(s.turn.deal?.kind === 'tab' ? 'DEBT GONE!' : 'KNEW IT!', 120, '#0b7a49'); }
      if (e.type === 'wrong') { S.hit = s.quiz.where === 'camp' ? { money: S.t } : { farmer: S.t }; cap('WRONG!', 60); }
      if (e.type === 'steal') { S.hit = { [E.face(s, e.p)]: S.t }; cap('STOLEN!', 0, '#2458b8'); }
      if (e.type === 'sonny' && S.view === 'farm') { S.son = S.t; S.sonOut = 0; }
      if (e.type === 'signed') { S.hit = { ...S.hit, money: S.t }; S.sonOut = S.t + 1.5; }
      if (e.type === 'bye') S.sonOut = S.t + .2;
    }
    if (coins) Sound.play('marbles', coins);
    if (S.zoomOk && step === 'sides') S.zoomOk = true;
  }
  function start(canvas, arrive) {
    cv = canvas; onArrive = arrive; let was = performance.now() / 1000;
    const paint = dt => { const cw = cv.clientWidth, d = cw > 1500 ? 1 : Math.min(2, devicePixelRatio || 1), w = Math.round(cw * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } scene(cv.getContext('2d'), w, h, S.t, dt); };
    const loop = () => { const n = performance.now() / 1000, dt = Math.min(.05, n - was); was = n; if (!document.hidden) { if (!calm) { S.t += dt; paint(dt); } else if (dirty) { dirty = false; S.t += .05; paint(dt); } } requestAnimationFrame(loop); };
    document.fonts?.load('700 20px Gaegu').then(() => { Crayon.clear(); S.font = 1; bgKey = ''; dirty = true; }); addEventListener('resize', () => { dirty = true; }); loop();
  }
  return { show, start, drive: v => { S.want = v; dirty = true; }, aside: v => { S.aside = v; dirty = true; }, honk: () => { S.hit = { ...S.hit, meera: S.t }; dirty = true; }, paint: p => { preview = p ? { paint: p } : null; dirty = true; }, get progress() { return trip ? S.k / trip.len : 0; }, calm, plain, S };
})();
