/*
 * Hand-built art for Are We Home Yet?: player shapes, Mr. Pickles, Captain
 * Scroll, the illustrated route map (SVG) and the pixel-art landscape (canvas)
 * behind the title and story beats. All original; every outline uses the same
 * navy ink so the cast reads as one drawn world.
 */
(function (root) {
  'use strict';

  var INK = '#22283F';
  var C = {
    sky: ['#58B6F0', '#6DC0F2', '#86CBF5', '#A3D9F8', '#C2E6FA'],
    cloud: '#FFFFFF', cloudShade: '#D6ECFA',
    snow: '#FFFFFF', rock: '#8FAEDD', rockShade: '#7193C9',
    hillFar: '#6CC46A', hill: '#7FD35B', grass: '#5BB848', grassDark: '#3F9A3E', tuft: '#2F7D3C',
    path: '#FBE7B0', pathEdge: '#E2C27E',
    leaf: '#3E9E4A', leafLight: '#62BE55', trunk: '#8A5A3C',
    water: '#5EC3F0', waterLight: '#A6E2FA', wood: '#B47A4C', roof: '#F0533F', wall: '#FFF6DE',
    pickle: '#7BC94A', pickleDark: '#4E9A2E', red: '#F0533F', sun: '#FFD23F'
  };

  // ---------- player shapes ----------

  function shape(kind, color, size, opts) {
    opts = opts || {};
    var s = size || 32;
    var dash = opts.ghost ? ' stroke-dasharray="4 3.5"' : '';
    var fill = opts.ghost ? 'none' : color;
    var stroke = opts.ghost ? color : INK;
    var body;
    switch (kind) {
      case 'triangle': body = '<path d="M16 3.5 L29 27.5 H3 Z"/>'; break;
      case 'square': body = '<rect x="4.5" y="4.5" width="23" height="23" rx="4"/>'; break;
      case 'diamond': body = '<path d="M16 2.5 L29.5 16 L16 29.5 L2.5 16 Z"/>'; break;
      default: body = '<circle cx="16" cy="16" r="12.5"/>';
    }
    return '<svg class="shape" viewBox="0 0 32 32" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.6" stroke-linejoin="round"' + dash + '>' + body + '</g></svg>';
  }

  function marble(color) {
    return '<i class="mb" style="--c:' + color + '"></i>';
  }

  // ---------- characters ----------

  function dotEye(cx, cy, r, look) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + INK + '"/>' +
      '<circle cx="' + (cx - r * 0.35 + (look || 0)) + '" cy="' + (cy - r * 0.35) + '" r="' + r * 0.32 + '" fill="#fff"/>';
  }

  // Mr. Pickles: the host. A pickle in a top hat. mood 'grin' or 'sly'.
  function pickles(mood) {
    var sly = mood === 'sly';
    return '<svg class="pickles" viewBox="0 0 200 250" aria-hidden="true">' +
      '<g stroke="' + INK + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' +
      // noodle arms
      '<path d="M46 150 Q18 130 26 98" fill="none"/>' +
      '<path d="M154 150 Q186 ' + (sly ? 160 : 126) + ' 178 ' + (sly ? 182 : 96) + '" fill="none"/>' +
      '<circle cx="26" cy="94" r="9" fill="#fff"/><circle cx="178" cy="' + (sly ? 186 : 92) + '" r="9" fill="#fff"/>' +
      // body
      '<path d="M100 66 C150 66 162 112 158 162 C154 214 130 236 100 236 C70 236 46 214 42 162 C38 112 50 66 100 66 Z" fill="' + C.pickle + '"/>' +
      // hat
      '<rect x="64" y="10" width="72" height="48" rx="8" fill="' + INK + '"/>' +
      '<rect x="44" y="54" width="112" height="12" rx="6" fill="' + INK + '"/>' +
      '</g>' +
      '<rect x="66" y="40" width="68" height="9" fill="' + C.red + '"/>' +
      '<g fill="' + C.pickleDark + '"><circle cx="62" cy="128" r="4.5"/><circle cx="140" cy="140" r="4.5"/><circle cx="72" cy="196" r="4"/>' +
      '<circle cx="130" cy="204" r="4"/><circle cx="104" cy="218" r="3.5"/></g>' +
      dotEye(82, 116, 8, sly ? 2 : 0) + dotEye(118, 116, 8, sly ? 2 : 0) +
      (sly ? '<path d="M70 104 L94 110 M130 104 L106 110" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' :
        '<circle cx="66" cy="138" r="7" fill="#F49AA6" opacity=".8"/><circle cx="134" cy="138" r="7" fill="#F49AA6" opacity=".8"/>') +
      '<path d="M78 146 Q100 ' + (sly ? 154 : 172) + ' 122 146" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
      '</svg>';
  }

  // Captain Scroll: the talking map.
  function scroll(cls) {
    return '<svg class="scroll ' + (cls || '') + '" viewBox="0 0 160 190" aria-hidden="true">' +
      '<g stroke="' + INK + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M40 40 H124 V168 H40 Z" fill="#FFF6DE"/>' +
      '<rect x="30" y="160" width="104" height="20" rx="10" fill="#F6D98C"/>' +
      '<rect x="30" y="30" width="104" height="20" rx="10" fill="#F6D98C"/>' +
      '<path d="M58 18 Q82 -2 106 18 L112 32 H52 Z" fill="#3E63DD"/>' +
      '<path d="M52 32 H118" />' +
      '</g>' +
      dotEye(70, 84, 7) + dotEye(96, 84, 7) +
      '<path d="M68 106 Q83 120 98 106" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M54 140 C70 128 80 150 96 136 S110 128 114 132" fill="none" stroke="' + INK + '" stroke-width="3" stroke-dasharray="5 5"/>' +
      '</svg>';
  }

  function star(size, filled) {
    var s = size || 24;
    return '<svg class="star" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<path d="M12 2.5 L14.8 8.6 L21.4 9.3 L16.4 13.7 L17.9 20.3 L12 16.9 L6.1 20.3 L7.6 13.7 L2.6 9.3 L9.2 8.6 Z" ' +
      'fill="' + (filled === false ? 'none' : C.sun) + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  }

  // Small HUD route: three stops, then home.
  function route(places, home, at) {
    var stops = places.concat([home]);
    var w = 100 / (stops.length - 1);
    var dots = stops.map(function (name, i) {
      var cls = i < at ? 'done' : i === at ? 'here' : '';
      if (i === stops.length - 1) cls += ' home';
      return '<li class="stop ' + cls + '" style="left:' + (i * w) + '%" title="' + name + '"><span class="dot"></span></li>';
    }).join('');
    return '<ol class="route" aria-label="Route: ' + stops.join(', ') + '">' +
      '<li class="track" aria-hidden="true"><span style="width:' + Math.max(0, at) * w + '%"></span></li>' + dots + '</ol>';
  }

  // ---------- the illustrated map ----------

  var STOPS = [{ x: 175, y: 345 }, { x: 345, y: 205 }, { x: 545, y: 300 }, { x: 700, y: 125 }];

  function tree(x, y, s, light) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
      '<path d="M0 0 Q4 -14 -2 -26" stroke="' + INK + '" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      '<path d="M0 0 Q4 -14 -2 -26" stroke="' + C.trunk + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
      '<circle cx="-2" cy="-36" r="17" fill="' + (light ? C.leafLight : C.leaf) + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="-8" cy="-41" r="5" fill="#fff" opacity=".25"/></g>';
  }
  function palm(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' +
      '<path d="M0 0 Q6 -22 2 -44" fill="none" stroke-width="7"/><path d="M0 0 Q6 -22 2 -44" fill="none" stroke="' + C.trunk + '" stroke-width="3.5"/>' +
      '<path d="M2 -44 Q-18 -54 -30 -40 Q-14 -46 2 -44 Z M2 -44 Q20 -58 34 -44 Q18 -48 2 -44 Z M2 -44 Q-4 -66 -18 -66 Q-6 -58 2 -44 Z M2 -44 Q12 -66 26 -62 Q12 -56 2 -44 Z" fill="' + C.leafLight + '"/></g>';
  }
  function bush(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-22 0 Q-26 -14 -12 -16 Q-8 -28 6 -22 Q20 -26 22 -10 Q30 -4 24 0 Z" fill="' + C.leaf + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/></g>';
  }
  function house(x, y, roof) {
    return '<g transform="translate(' + x + ' ' + y + ')" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' +
      '<rect x="-16" y="-24" width="32" height="24" fill="' + C.wall + '"/><path d="M-21 -22 L0 -42 L21 -22 Z" fill="' + roof + '"/>' +
      '<rect x="-5" y="-12" width="10" height="12" fill="' + C.wood + '"/></g>';
  }

  // at: current stop index (0-2), 3 for home, -1 for "not started".
  function map(places, home, at) {
    var labels = places.concat([home]);
    var p = STOPS;
    var d = 'M40 420 C90 400 130 380 ' + p[0].x + ' ' + p[0].y +
      ' S270 230 ' + p[1].x + ' ' + p[1].y +
      ' S470 330 ' + p[2].x + ' ' + p[2].y +
      ' S650 160 ' + p[3].x + ' ' + p[3].y;
    var svg = '<svg class="map" viewBox="0 0 800 460" role="img" aria-label="Map: ' + labels.join(', then ') + '">' +
      '<defs><clipPath id="mapclip"><rect x="6" y="6" width="788" height="448" rx="28"/></clipPath></defs>' +
      '<g clip-path="url(#mapclip)">' +
      '<rect width="800" height="460" fill="#8EDB6A"/>' +
      // far mountains and sky strip
      '<rect width="800" height="70" fill="#BDE5FA"/>' +
      '<path d="M0 80 L70 22 L130 70 L200 8 L270 66 L340 30 L410 74 L480 14 L560 70 L630 26 L700 64 L760 20 L800 50 V90 H0 Z" fill="' + C.rock + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M200 8 L222 28 L210 26 L198 34 L186 24 Z M480 14 L500 32 L488 30 L476 38 L466 28 Z M760 20 L778 36 L766 34 L754 40 L746 32 Z" fill="#fff"/>' +
      '<path d="M0 92 Q200 60 400 88 T800 84 V130 H0 Z" fill="' + C.hillFar + '"/>' +
      // river with the bridge stop on it
      '<path d="M600 70 C560 170 520 230 548 300 C576 370 520 420 500 470" fill="none" stroke="' + INK + '" stroke-width="40" stroke-linecap="round"/>' +
      '<path d="M600 70 C560 170 520 230 548 300 C576 370 520 420 500 470" fill="none" stroke="' + C.water + '" stroke-width="32" stroke-linecap="round"/>' +
      '<path d="M584 120 q8 -6 16 0 M536 260 q8 -6 16 0 M548 390 q8 -6 16 0" stroke="' + C.waterLight + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      // pond at the pier
      '<ellipse cx="400" cy="160" rx="70" ry="34" fill="' + C.water + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M372 150 q8 -6 16 0 M410 170 q8 -6 16 0" stroke="' + C.waterLight + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<g stroke="' + INK + '" stroke-width="3"><rect x="346" y="176" width="44" height="12" fill="' + C.wood + '"/><path d="M356 188 v14 M380 188 v14"/></g>' +
      // the path
      '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + C.path + '" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + C.pathEdge + '" stroke-width="3" stroke-dasharray="10 12" stroke-linecap="round"/>' +
      // bridge over the river at stop 3
      '<path d="M518 316 Q545 280 574 316" fill="' + C.wood + '" stroke="' + INK + '" stroke-width="4"/>' +
      '<path d="M522 304 Q545 270 570 304" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
      // the woods (a jungle around stop 1)
      tree(70, 330, 1.1) + tree(110, 300, 0.9, true) + palm(250, 380, 1) + tree(230, 430, 1.1, true) + tree(80, 440, 1.2) +
      palm(120, 260, 0.8) + tree(260, 300, 0.8) + bush(150, 420, 1) + bush(40, 380, 0.8) + tree(300, 440, 0.9) +
      // scattered life
      palm(450, 260, 0.9) + bush(430, 330, 1) + bush(640, 380, 1.1) + tree(700, 330, 1) + tree(740, 400, 1.1, true) +
      bush(300, 120, 0.8) + palm(250, 150, 0.8) + tree(660, 240, 0.8, true) + bush(760, 230, 0.9) + tree(420, 430, 0.9) +
      // home: Sunnyside Hollow
      '<circle cx="760" cy="80" r="22" fill="' + C.sun + '" stroke="' + INK + '" stroke-width="3"/>' +
      house(675, 120, C.roof) + house(722, 108, '#3E63DD') + house(706, 150, '#9A55D6') +
      '</g>' +
      '<rect x="6" y="6" width="788" height="448" rx="28" fill="none" stroke="' + INK + '" stroke-width="6"/>';
    // stop badges and labels
    p.forEach(function (pt, i) {
      var cls = i < at ? 'done' : i === at ? 'here' : '';
      var fill = i === at ? C.sun : i < at ? '#fff' : '#fff';
      var below = i === 3 ? 62 : i === 1 ? -40 : 46;
      svg += '<g class="map-stop ' + cls + '">' +
        '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="17" fill="' + fill + '" stroke="' + INK + '" stroke-width="4"/>' +
        (i < at ? '<path d="M' + (pt.x - 7) + ' ' + pt.y + ' l5 6 l10 -12" fill="none" stroke="' + INK + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' :
          '<text x="' + pt.x + '" y="' + (pt.y + 7) + '" text-anchor="middle" class="map-num">' + (i === 3 ? '⌂' : i + 1) + '</text>') +
        '<text x="' + pt.x + '" y="' + (pt.y + below) + '" text-anchor="middle" class="map-label">' + labels[i] + '</text>' +
        '</g>';
    });
    if (at >= 0 && at <= 3) {
      var h = p[Math.min(at, 3)];
      svg += '<g class="map-flag"><path d="M' + (h.x + 10) + ' ' + (h.y - 14) + ' v-44" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M' + (h.x + 10) + ' ' + (h.y - 58) + ' l30 9 l-30 9 Z" fill="' + C.red + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/></g>';
    }
    return svg + '</svg>';
  }

  // ---------- the pixel landscape (canvas, 320 x 180, scaled up crisp) ----------

  var SPRITE = [
    '....kkkkkk....',
    '....khhhhk....',
    '....khhhhk....',
    '....krrrrk....',
    '..kkkkkkkkkk..',
    '....kggggk....',
    '...kggggggk...',
    '..kgwkggwkgk..',
    '..kgkkggkkgk..',
    '..kggggggggk..',
    '..kgdgggggdk..',
    '..kggkkkkggk..',
    '..kgggrrgggk..',
    '..kdggggggdk..',
    '..kggggdgggk..',
    '..kggggggggk..',
    '...kggggggk...',
    '...kgdggggk...',
    '....kggggk....',
    '.....kkkk.....',
    '.....k..k.....',
    '....kk..kk....'
  ];
  var SPRITE_COL = { k: INK, h: INK, r: C.red, g: C.pickle, d: C.pickleDark, w: '#FFFFFF' };

  function rng(seed) {
    var x = seed >>> 0 || 1;
    return function () { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  }

  function scene(canvas, opts) {
    opts = opts || {};
    var W = 320, H = 180;
    canvas.width = W; canvas.height = H;
    var g = canvas.getContext('2d');
    var r = rng(opts.seed || 7);
    function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

    // sky bands, dithered at each seam
    var band = 22;
    C.sky.forEach(function (c, i) { px(0, i * band, W, band + 1, c); });
    for (var i = 1; i < C.sky.length; i++) {
      for (var x = 0; x < W; x += 2) px(x + (i % 2), i * band - 1, 1, 1, C.sky[i]);
    }
    px(0, C.sky.length * band, W, H, C.sky[C.sky.length - 1]);

    // clouds: stacks of rounded rect rows
    function cloud(cx, cy, s) {
      var rows = [[6, 1], [10, 2], [16, 2], [20, 3]];
      var y = cy;
      rows.forEach(function (row) { px(cx - row[0] * s / 2, y, row[0] * s, row[1] * s, C.cloud); y += row[1] * s; });
      px(cx - 10 * s, y, 20 * s, 1 * s, C.cloudShade);
    }
    cloud(40, 18, 2); cloud(130, 8, 1.5); cloud(230, 22, 2); cloud(296, 10, 1.2); cloud(180, 44, 1);

    // mountains
    function mountain(cx, base, h, w) {
      for (var y = 0; y < h; y++) {
        var half = Math.floor((y / h) * w / 2) + 1;
        var top = base - h + y;
        px(cx - half, top, half, 1, C.rock);
        px(cx, top, half, 1, C.rockShade);
        if (y < h * 0.32) { px(cx - half, top, half * 2, 1, C.snow); if (y > h * 0.22 && (y % 2)) px(cx + 1, top, half - 1, 1, '#DCEBFA'); }
      }
    }
    mountain(30, 112, 46, 70); mountain(92, 112, 60, 84); mountain(160, 112, 40, 64); mountain(230, 112, 66, 90); mountain(300, 112, 48, 74);

    // rolling hills, far to near
    function hill(base, amp, freq, phase, color) {
      for (var x = 0; x < W; x++) {
        var y = base + Math.round(Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase) * amp * 0.3);
        px(x, y, 1, H - y, color);
      }
    }
    hill(108, 5, 0.035, 1, C.hillFar);
    hill(124, 6, 0.022, 3, C.hill);
    hill(146, 5, 0.03, 0.5, C.grass);

    // path winding to the horizon
    for (var y2 = 128; y2 < H; y2++) {
      var t = (y2 - 128) / (H - 128);
      var cx = 150 + Math.sin(t * 3.2) * 26 * (1 - t) - 30 * t;
      var w = 4 + t * 46;
      px(cx - w / 2 - 1, y2, w + 2, 1, C.pathEdge);
      px(cx - w / 2, y2, w, 1, C.path);
    }

    // lollipop trees on the far hill
    function ptree(x, y, s) {
      px(x, y - 4 * s, 2 * s, 5 * s, C.trunk);
      px(x - 3 * s, y - 10 * s, 8 * s, 6 * s, C.leaf);
      px(x - 2 * s, y - 12 * s, 6 * s, 2 * s, C.leaf);
      px(x - 2 * s, y - 10 * s, 2 * s, 2 * s, C.leafLight);
    }
    [[20, 118], [52, 122], [196, 120], [212, 124], [268, 118], [300, 122]].forEach(function (t2) { ptree(t2[0], t2[1], 1); });

    // bushes and tufts in the foreground
    function pbush(x, y, w) {
      px(x, y - 6, w, 6, C.leaf); px(x + 2, y - 9, w - 4, 3, C.leaf); px(x + 3, y - 8, 3, 2, C.leafLight);
      px(x, y, w, 1, C.tuft);
    }
    pbush(18, 164, 22); pbush(240, 160, 26); pbush(282, 172, 18); pbush(70, 176, 16);
    for (var k = 0; k < 70; k++) {
      var tx = Math.floor(r() * W), ty = 150 + Math.floor(r() * 30);
      px(tx, ty, 1, 2, C.tuft); px(tx + 1, ty - 1, 1, 2, C.grassDark);
    }
    // flowers
    for (var f = 0; f < 14; f++) {
      px(Math.floor(r() * W), 152 + Math.floor(r() * 26), 1, 1, f % 2 ? '#FF7EB6' : C.sun);
    }

    // Mr. Pickles, standing on the hill
    if (opts.pickles !== false) {
      var sx = opts.px || 236, sy = opts.py || 128, sc = 1;
      px(sx + 2, sy + SPRITE.length * sc, 10, 2, 'rgba(34,40,63,.35)');
      SPRITE.forEach(function (row, yy) {
        for (var xx = 0; xx < row.length; xx++) {
          var col = SPRITE_COL[row[xx]];
          if (col) px(sx + xx * sc, sy + yy * sc, sc, sc, col);
        }
      });
    }
  }

  root.Art = { shape: shape, marble: marble, pickles: pickles, scroll: scroll, star: star, route: route, map: map, scene: scene, INK: INK };
})(this);
