/* Extra crayon doodles for this build: the cart and its decorations, roadside sights, treehouse, camp.
   Same units and strokes as crayon.js. */
(() => {
  const { ln, ring, hatch, say, star } = Crayon.tools, D = Crayon.DRAW, TAU = Math.PI * 2, X = { sharp: 1 };
  const box = (x0, y0, x1, y1) => [[x0, y1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  /* ---- the cart. Kids stand inside: back is behind them, front hides their legs ---- */
  D.cartBack = () => { ln('k', [[-168, -40], [-176, -128]], 4); ln('k', [[-168, -96], [150, -98]], 4); ln('brown', [[128, -90], [148, -150]], 6); ln('k', ring(150, -154, 13, 15), 5); };
  for (const p of ['red', 'blue', 'green', 'purple', 'orange']) D['cart_' + p] = () => {
    const b = [[-172, -34], [-178, -90], [152, -92], [184, -62], [176, -32], [-172, -34]];
    hatch('white', b, .5, 7, 8); hatch(p, b, .12, 6.4, 7.4); ln('k', b, 4.4, X); ln('k', [[-174, -62], [180, -63]], 2.8);
    for (const x of [-120, -52, 16, 84]) ln('k', [[x, -90], [x + 2, -35]], 2.4);
    for (const x of [-160, -132, 100, 140]) ln('k', ring(x, -76, 1.6), 3);
    ln('k', [[150, -54], [168, -54]], 3);
  };
  D.wheel = () => { hatch('yellow', ring(0, 0, 25), .4, 6, 5, 0); ln('k', ring(0, 0, 27), 6.4); for (let i = 0; i < 4; i++) { const a = i * TAU / 8; ln('brown', [[-23 * Math.cos(a), -23 * Math.sin(a)], [23 * Math.cos(a), 23 * Math.sin(a)]], 4); } ln('k', ring(0, 0, 4), 4); };
  D.d_flag = () => { ln('k', [[0, 0], [0, -112]], 4); const p = [[2, -112], [58, -94], [2, -72]]; hatch('yellow', p, .3, 6, 5, 0); ln('orange', [[2, -112], [58, -94], [2, -72]], 4); ln('red', star(20, -93, 10), 3.4, X); };
  D.d_horn = () => { const p = [[0, 0], [20, -8], [38, -22], [40, 16], [20, 6], [0, 4]]; hatch('yellow', p, .3, 5, 5, 0); ln('k', p, 3.6); hatch('red', ring(-10, 2, 11, 9), .3, 4, 4, 0); ln('k', ring(-10, 2, 11, 9), 3.4); };
  D.d_eyes = () => { for (const [x, r] of [[-15, 15], [17, 17]]) { hatch('white', ring(x, 0, r), .4, 4, 6, 0); ln('k', ring(x, 0, r), 3.8); ln('k', ring(x + 5, 3, 4), 7); } };
  D.d_duck = () => { const b = [[-30, -14], [-34, -28], [-20, -24], [4, -26], [8, -46], [22, -54], [34, -46], [34, -32], [26, -24], [26, -8], [10, 0], [-16, 0], [-30, -14]]; hatch('yellow', b, .3, 5, 5.4, 0); ln('orange', b, 3.8); ln('orange', [[34, -42], [48, -38], [34, -34]], 5); ln('k', ring(25, -43, 1.6), 4); ln('orange', [[-14, -14], [0, -8], [10, -16]], 3.2); };
  D.d_bunting = () => { ln('k', Array.from({ length: 15 }, (_, i) => [-160 + i * 22, 9 * Math.sin(i / 14 * Math.PI)]), 3); ['red', 'blue', 'yellow', 'green', 'pink', 'orange', 'purple'].forEach((k, i) => { const x = -150 + i * 44, y = 9 * Math.sin((i + .5) / 7 * Math.PI), p = [[x, y], [x + 24, y], [x + 12, y + 25], [x, y]]; hatch(k, p, .3, 4.6, 4.6, 0); ln('k', p, 2.8, X); }); };
  D.d_flames = () => { for (const [x, s] of [[0, 1], [34, .8], [62, .6]]) { const p = [[x - 20 * s, 14 * s], [x - 6 * s, -16 * s], [x + 8 * s, -4 * s], [x + 40 * s, -14 * s], [x + 20 * s, 14 * s], [x - 20 * s, 14 * s]]; hatch('yellow', p, .2, 4.6, 5, 0); ln('red', p, 4); } };
  D.d_antlers = () => { for (const m of [-1, 1]) { ln('brown', [[8 * m, 0], [16 * m, -26], [30 * m, -46], [28 * m, -64]], 6); ln('brown', [[16 * m, -26], [6 * m, -44]], 5); ln('brown', [[28 * m, -44], [44 * m, -54]], 5); } };
  D.d_pinwheel = () => { ln('k', [[0, 0], [0, -84]], 4); ['red', 'blue', 'yellow', 'green'].forEach((k, i) => { const a = i * TAU / 4 + .3, q = (r, b) => [r * Math.cos(a + b), -88 + r * Math.sin(a + b)], p = [q(0, 0), q(30, .1), q(22, .85), q(0, 0)]; hatch(k, p, .4, 4, 4.4, 0); ln('k', p, 3); }); ln('k', ring(0, -88, 3), 4); };
  /* ---- things to count ---- */
  D.windmill = () => { const b = [[-30, 0], [-19, -118], [19, -118], [30, 0]]; hatch('white', b, .3, 8, 7); ln('k', [...b, [-30, 0]], 4, X); hatch('red', [[-24, -116], [0, -148], [24, -116]], .2, 6, 5); ln('k', [[-25, -116], [0, -149], [25, -116], [-25, -116]], 3.8, X); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5, c = Math.cos(a), s = Math.sin(a), q = (r, o) => [r * c - o * s, -112 + r * s + o * c], p = [q(12, 0), q(74, -4), q(76, 16), q(16, 14), q(12, 0)]; hatch('blue', p, a, 6, 4.6, 0); ln('k', p, 3.2, X); } ln('k', ring(0, -112, 5), 5); hatch('brown', box(-9, -32, 9, 0), 1.4, 5, 4); ln('k', box(-9, -32, 9, 0), 3, X); };
  D.scarecrow = () => { ln('brown', [[0, 0], [0, -86]], 7); ln('brown', [[-46, -76], [46, -78]], 7); const b = [[-22, -34], [-24, -84], [24, -84], [22, -34], [-22, -34]]; hatch('purple', b, .4, 6, 6); ln('k', b, 3.8); ln('yellow', [[-46, -76], [-58, -68]], 4); ln('yellow', [[-46, -76], [-60, -80]], 4); ln('yellow', [[46, -78], [60, -72]], 4); ln('yellow', [[46, -78], [59, -86]], 4); hatch('orange', ring(0, -104, 18, 17), .3, 5, 5); ln('k', ring(0, -104, 18, 17), 3.6); ln('k', [[-8, -108], [-7, -104]], 4); ln('k', [[7, -108], [8, -104]], 4); ln('k', [[-8, -96], [-3, -93], [0, -97], [4, -93], [9, -97]], 2.8); hatch('brown', [[-14, -120], [0, -148], [14, -120]], .3, 5, 4.6); ln('k', [[-30, -119], [-14, -121], [0, -149], [14, -121], [30, -119], [-30, -119]], 3.8, X); };
  D.haybale = () => { hatch('yellow', ring(0, -34, 40, 34), .2, 7, 7); ln('orange', ring(0, -34, 40, 34), 4.2); for (const r of [28, 17, 7]) ln('orange', ring(2, -34, r, r * .85), 3.2); for (const x of [-34, -20, 28, 40]) ln('orange', [[x, 0], [x + 5, -9]], 3); };
  D.kiteUp = () => { ln('k', [[4, 0], [10, -40], [-4, -90], [6, -130]], 2.4); const p = [[6, -204], [40, -164], [6, -122], [-28, -164], [6, -204]]; hatch('pink', p, .7, 7, 6); ln('k', p, 4, X); ln('k', [[6, -204], [6, -122]], 3); ln('k', [[-28, -164], [40, -164]], 3); for (const y of [-104, -80, -56]) ln('blue', [[-10 + (y % 3) * 3, y - 4], [12 + (y % 3) * 3, y + 4], [12 + (y % 3) * 3, y - 5], [-10 + (y % 3) * 3, y + 4]], 3.4, X); };
  /* ---- places ---- */
  D.treehouse = () => {
    hatch('brown', [[-34, 0], [-22, -190], [24, -190], [40, 0]], 1.45, 7, 6); ln('k', [[-38, 0], [-22, -190]], 4.4); ln('k', [[42, 0], [24, -190]], 4.4);
    hatch('green', ring(0, -330, 178, 82), -.5, 13, 9); ln('green', Array.from({ length: 80 }, (_, i) => { const a = i / 78 * TAU, b = i / 5 * TAU; return [168 * Math.cos(a) + 20 * Math.cos(b), -330 + 72 * Math.sin(a) + 18 * Math.sin(b)]; }), 4.4);
    const h = box(-104, -282, 104, -186); hatch('white', h, .1, 9, 9); hatch('orange', h, .05, 8, 6); ln('k', h, 4.4, X); hatch('red', [[-124, -278], [0, -350], [124, -278]], .1, 8, 7); ln('k', [[-128, -278], [0, -353], [128, -278], [-126, -277]], 4.4, X);
    hatch('k', box(-22, -250, 20, -188), 1.4, 5, 5); ln('k', box(-22, -250, 20, -188), 3.6, X); for (const x of [-66, 62]) { hatch('yellow', box(x - 17, -254, x + 17, -222), .4, 5, 5); ln('k', box(x - 17, -254, x + 17, -222), 3.6, X); ln('k', [[x, -254], [x, -222]], 2.8); }
    ln('k', [[-118, -184], [120, -186]], 5.4); for (const x of [56, 80]) ln('brown', [[x, -186], [x + 6, 0]], 4.6); for (let y = -164; y < -8; y += 26) ln('brown', [[56, y], [84, y - 1]], 4.6);
    say('k', 'KEEP OUT', -44, -262, 0);
  };
  D.keepout = () => { const p = box(-52, -34, 52, 0); hatch('yellow', p, .1, 6, 6); ln('k', p, 3.6, X); say('red', 'KEEP OUT', -46, -9, 23, -.02); };
  D.fire = () => { for (const [a, b] of [[[-34, 0], [30, -14]], [[34, 0], [-30, -14]]]) ln('brown', [a, b], 9); const o = [[-26, -8], [-30, -34], [-14, -28], [-8, -66], [6, -40], [18, -56], [28, -26], [24, -8], [-26, -8]]; hatch('red', o, .7, 6, 6, 0); ln('orange', o, 4.4); const i = [[-12, -9], [-12, -26], [0, -44], [12, -24], [11, -9], [-12, -9]]; hatch('yellow', i, .6, 5, 5, 0); ln('yellow', i, 4); };
  D.glow = () => { for (const [r, k] of [[170, 'g1'], [120, 'yellow']]) hatch(k, ring(0, 0, r, r * .2), .05, 16, 6, 0); };
  D.lights = () => { ln('k', Array.from({ length: 21 }, (_, i) => [-300 + i * 30, 34 * Math.sin(i / 20 * Math.PI)]), 3); ['yellow', 'red', 'blue', 'green', 'pink', 'orange', 'yellow', 'red', 'blue'].forEach((k, i) => { const x = -266 + i * 66, y = 34 * Math.sin((i + .5) / 9 * Math.PI) + 12; hatch(k, ring(x, y, 9, 11), .4, 4, 5, 0); ln('k', ring(x, y, 10, 12), 2.8); }); };
  D.stars = () => { for (const [x, y, r] of [[-150, 0, 9], [-60, -40, 6], [30, 10, 7], [110, -30, 10], [170, 20, 6]]) ln('yellow', star(x, y, r), 3, X); };
  D.moon = () => { hatch('yellow', ring(0, 0, 34), .5, 7, 6); ln('yellow', ring(0, 0, 35), 4); ln('k', [[-8, -6], [-8, 0]], 3.4); ln('k', [[10, -6], [10, 0]], 3.4); ln('k', [[-6, 11], [2, 14], [10, 10]], 3); };
  /* Sonny got here first */
  D.billboard = () => { ln('brown', [[-70, 0], [-70, -60]], 7); ln('brown', [[70, 0], [70, -60]], 7); const p = box(-112, -156, 112, -54); hatch('g2', p, .1, 6, 8); hatch('g2', p, .9, 6, 8); ln('k', p, 4.4, X); say('k', 'SHORT?', -88, -118, 40, -.02); say('k', 'Ask for Sonny', -84, -82, 25, -.02); ln('yellow', ring(74, -128, 12), 3.8); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ln('yellow', [[74 + 17 * Math.cos(a), -128 + 17 * Math.sin(a)], [74 + 23 * Math.cos(a), -128 + 23 * Math.sin(a)]], 3); } };
  D.key = () => { hatch('yellow', ring(0, -22, 20), .4, 5, 5); ln('orange', ring(0, -22, 21), 4.6); ln('orange', ring(0, -22, 9), 3.6); ln('orange', [[0, 0], [0, 34], [14, 34], [2, 24], [12, 22]], 6, X); };
})();
