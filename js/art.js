/*
 * Hand-built SVG art: player shapes, Mr. Pickles, Captain Scroll, the jar and
 * the route. Everything uses the same ink outline (stroke var(--ink), 3 units)
 * so the cast reads as one drawn world. Original characters, no references
 * copied: pie-cut eyes and white gloves are the shared 1930s vocabulary.
 */
(function (root) {
  'use strict';

  var INK = '#1E1A16';

  function shape(kind, color, size, opts) {
    opts = opts || {};
    var s = size || 32;
    var dash = opts.ghost ? ' stroke-dasharray="5 4"' : '';
    var fill = opts.ghost ? 'none' : color;
    var stroke = opts.ghost ? color : INK;
    var body;
    switch (kind) {
      case 'triangle': body = '<path d="M16 3 L29.5 28 H2.5 Z"/>'; break;
      case 'square': body = '<rect x="4" y="4" width="24" height="24" rx="3"/>'; break;
      case 'diamond': body = '<path d="M16 2 L30 16 L16 30 L2 16 Z"/>'; break;
      default: body = '<circle cx="16" cy="16" r="13"/>';
    }
    return '<svg class="shape" viewBox="0 0 32 32" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="3" stroke-linejoin="round"' + dash + '>' + body + '</g></svg>';
  }

  // Pie-cut eye: a black oval with a wedge of light cut out.
  function eye(cx, cy, rx, ry, look) {
    var lx = cx + (look || 0) * rx * 0.3;
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#fff" stroke="' + INK + '" stroke-width="3"/>' +
      '<ellipse cx="' + lx + '" cy="' + (cy + ry * 0.25) + '" rx="' + rx * 0.55 + '" ry="' + ry * 0.62 + '" fill="' + INK + '"/>' +
      '<path d="M' + lx + ' ' + (cy + ry * 0.1) + ' l' + rx * 0.32 + ' ' + -ry * 0.45 + ' l' + rx * 0.12 + ' ' + ry * 0.38 + ' Z" fill="#fff"/>';
  }

  // Mr. Pickles: the host. A pickle in a top hat with a too-wide grin.
  // mood: 'grin' (default) or 'sly' (half-lidded, used for ghost lines).
  function pickles(mood) {
    var sly = mood === 'sly';
    return '<svg class="pickles" viewBox="0 0 200 240" aria-hidden="true">' +
      // hat
      '<g stroke="' + INK + '" stroke-width="4" stroke-linejoin="round">' +
      '<rect x="62" y="6" width="76" height="52" rx="6" fill="' + INK + '"/>' +
      '<rect x="62" y="40" width="76" height="10" fill="#E5483A"/>' +
      '<rect x="42" y="54" width="116" height="12" rx="6" fill="' + INK + '"/>' +
      // body
      '<path d="M100 64 C150 64 164 110 160 160 C156 214 132 234 100 234 C68 234 44 214 40 160 C36 110 50 64 100 64 Z" fill="#7DB84A"/>' +
      '</g>' +
      // bumps
      '<g fill="#5E9A35">' +
      '<circle cx="62" cy="120" r="5"/><circle cx="140" cy="132" r="5"/><circle cx="70" cy="190" r="4"/>' +
      '<circle cx="132" cy="200" r="4"/><circle cx="100" cy="214" r="4"/><circle cx="56" cy="160" r="3.5"/></g>' +
      eye(80, 112, 14, 20, sly ? 1 : 0) + eye(120, 112, 14, 20, sly ? 1 : 0) +
      (sly ? '<path d="M64 100 Q80 96 95 104 M105 104 Q120 96 136 100" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' : '') +
      // grin
      '<path d="M62 150 Q100 ' + (sly ? 168 : 190) + ' 138 150 Q100 ' + (sly ? 158 : 168) + ' 62 150 Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M84 160 Q100 ' + (sly ? 162 : 172) + ' 116 160" fill="none" stroke="#E5483A" stroke-width="6" stroke-linecap="round"/>' +
      '</svg>';
  }

  // Captain Scroll: the talking map.
  function scroll() {
    return '<svg class="scroll" viewBox="0 0 220 180" aria-hidden="true">' +
      '<g stroke="' + INK + '" stroke-width="4" stroke-linejoin="round">' +
      '<path d="M40 30 H180 V150 H40 Z" fill="#FFF9EC"/>' +
      '<rect x="22" y="20" width="26" height="140" rx="13" fill="#F2C230"/>' +
      '<rect x="172" y="20" width="26" height="140" rx="13" fill="#F2C230"/>' +
      '</g>' +
      '<path d="M64 118 C84 96 100 128 120 104 S150 92 158 70" fill="none" stroke="' + INK + '" stroke-width="3" stroke-dasharray="6 6"/>' +
      '<path d="M150 62 l12 12 M162 62 l-12 12" stroke="#E5483A" stroke-width="5" stroke-linecap="round"/>' +
      eye(92, 66, 11, 15, 0.6) + eye(124, 66, 11, 15, 0.6) +
      // captain's cap
      '<path d="M84 34 Q108 6 132 34 Z" fill="#2F7FD8" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '</svg>';
  }

  function star(size, filled) {
    var s = size || 24;
    return '<svg class="star" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<path d="M12 2.5 L14.8 8.6 L21.4 9.3 L16.4 13.7 L17.9 20.3 L12 16.9 L6.1 20.3 L7.6 13.7 L2.6 9.3 L9.2 8.6 Z" ' +
      'fill="' + (filled === false ? 'none' : '#FFD23F') + '" stroke="' + (filled === false ? '#FFD23F' : INK) + '" stroke-width="2" stroke-linejoin="round"/></svg>';
  }

  // The route Captain Scroll draws: three stops, then home.
  // done = stops finished, at = the current stop (or -1).
  function route(places, home, at, big) {
    var stops = places.concat([home]);
    var w = 100 / (stops.length - 1);
    var dots = stops.map(function (name, i) {
      var cls = i < at ? 'done' : i === at ? 'here' : '';
      if (i === stops.length - 1) cls += ' home';
      return '<li class="stop ' + cls + '" style="left:' + (i * w) + '%"><span class="dot"></span>' +
        (big ? '<span class="stop-name">' + name + '</span>' : '') + '</li>';
    }).join('');
    return '<ol class="route' + (big ? ' big' : '') + '" aria-label="Route: ' + stops.join(', ') + '">' +
      '<li class="track" aria-hidden="true"><span style="width:' + Math.max(0, at) * w + '%"></span></li>' + dots + '</ol>';
  }

  root.Art = { shape: shape, pickles: pickles, scroll: scroll, star: star, route: route, INK: INK };
})(this);
