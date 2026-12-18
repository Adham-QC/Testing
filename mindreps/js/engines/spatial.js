/* MindReps — spatial drawings and the three custom question types
 * (same-or-mirror, complete the pattern, redraw the path). Browser only.
 *
 * Everything is drawn as inline SVG that takes its colours from CSS
 * (css/spatial.css), so both themes work without a line of code here. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, svg = ui.svg, t = MR.t, S = MR.spa, doc = g.document;
  var D = S.draw = {};

  function n2(v) { return Math.round(v * 100) / 100; }
  function pts(list) { return list.map(function (p) { return n2(p[0]) + ',' + n2(p[1]); }).join(' '); }
  function pic(box, cls, kids) {
    return svg('svg', { viewBox: box.map(n2).join(' '), 'class': 'spa-svg ' + cls, 'aria-hidden': 'true', focusable: 'false' }, kids);
  }
  function line(x1, y1, x2, y2, cls) { return svg('line', { x1: n2(x1), y1: n2(y1), x2: n2(x2), y2: n2(y2), 'class': cls }); }
  function label(x, y, text, cls) {
    var el = svg('text', { x: n2(x), y: n2(y), dy: '0.35em', 'text-anchor': 'middle', 'class': cls });
    el.textContent = text;
    return el;
  }
  function noop() {}

  // ── Flat shapes ────────────────────────────────────────────────────────
  function span(cells) {
    var w = 0, hh = 0;
    cells.forEach(function (c) { if (c[0] + 1 > w) w = c[0] + 1; if (c[1] + 1 > hh) hh = c[1] + 1; });
    return [w, hh];
  }
  // half the side of a square frame that holds the shape (at any angle when `free`)
  function shapeR(cells, free) {
    var s = span(cells);
    return (free ? Math.sqrt(s[0] * s[0] + s[1] * s[1]) : Math.max(s[0], s[1])) * 5 + 3;
  }
  D.shape = function (cells, turn, R) {
    var s = span(cells), cx = s[0] * 5, cy = s[1] * 5;
    var grp = svg('g', { transform: 'rotate(' + (turn || 0) + ')' }, cells.map(function (c) {
      return svg('rect', { x: c[0] * 10 - cx + 0.5, y: c[1] * 10 - cy + 0.5, width: 9, height: 9, rx: 1.2, 'class': 'spa-cell' });
    }));
    R = R || shapeR(cells, true);
    return pic([-R, -R, 2 * R, 2 * R], 'spa-shape', [grp]);
  };

  function anyTilt(p) { return p.cands.some(function (c) { return c.turn % 90 !== 0; }); }
  D.matchQ = function (p, el) {
    el.appendChild(h('div.spa-target', { dir: 'ltr' }, [D.shape(p.target, 0, shapeR(p.target, anyTilt(p)))]));
  };
  D.matchOpt = function (p, i, el) {
    el.classList.add('spa-opt');
    el.setAttribute('aria-label', String(p.options[i]));
    el.appendChild(D.shape(p.cands[i].cells, p.cands[i].turn, shapeR(p.target, anyTilt(p))));
  };

  // ── Block figures ──────────────────────────────────────────────────────
  // The viewer looks from the corner where x, y and z are all large: x runs
  // down to the right, y down to the left, z straight up.
  var CX = 8.66, CY = 5, CZ = 10;
  function P(x, y, z) { return [(x - y) * CX, (x + y) * CY - z * CZ]; }
  function isoBox(cubes, floor) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    function eat(p) {
      if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1];
      if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1];
    }
    cubes.forEach(function (c) {
      eat(P(c[0], c[1] + 1, c[2] + 1)); eat(P(c[0] + 1, c[1], c[2] + 1));
      eat(P(c[0], c[1], c[2] + 1)); eat(P(c[0] + 1, c[1] + 1, c[2]));
    });
    if (floor) { eat(P(0, 0, 0)); eat(P(floor[0], 0, 0)); eat(P(0, floor[1], 0)); eat(P(floor[0], floor[1], 0)); }
    return b;
  }
  D.isoSize = function (cubes, floor) { var b = isoBox(cubes, floor); return [b[2] - b[0], b[3] - b[1]]; };
  // o: { floor: [w, d] (draw the floor squares), size: [W, H] (shared frame), cls }
  D.iso = function (cubes, o) {
    o = o || {};
    var has = {}, kids = [], x, y;
    cubes.forEach(function (c) { has[c.join(',')] = 1; });
    function face(list, cls) { kids.push(svg('polygon', { points: pts(list), 'class': cls })); }
    if (o.floor) {
      for (y = 0; y < o.floor[1]; y++) for (x = 0; x < o.floor[0]; x++) face([P(x, y, 0), P(x + 1, y, 0), P(x + 1, y + 1, 0), P(x, y + 1, 0)], 'spa-floor');
    }
    // far cubes first; a face pressed against a neighbour is never seen
    cubes.slice().sort(function (a, b) { return (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]); }).forEach(function (c) {
      var cx = c[0], cy = c[1], cz = c[2];
      if (!has[cx + ',' + cy + ',' + (cz + 1)]) face([P(cx, cy, cz + 1), P(cx + 1, cy, cz + 1), P(cx + 1, cy + 1, cz + 1), P(cx, cy + 1, cz + 1)], 'spa-top');
      if (!has[(cx + 1) + ',' + cy + ',' + cz]) face([P(cx + 1, cy, cz), P(cx + 1, cy + 1, cz), P(cx + 1, cy + 1, cz + 1), P(cx + 1, cy, cz + 1)], 'spa-right');
      if (!has[cx + ',' + (cy + 1) + ',' + cz]) face([P(cx, cy + 1, cz), P(cx + 1, cy + 1, cz), P(cx + 1, cy + 1, cz + 1), P(cx, cy + 1, cz + 1)], 'spa-left');
    });
    var b = isoBox(cubes, o.floor), w = b[2] - b[0], hh = b[3] - b[1];
    var W = o.size ? Math.max(w, o.size[0]) : w, H = o.size ? Math.max(hh, o.size[1]) : hh, pad = 2;
    return pic([b[0] - (W - w) / 2 - pad, b[1] - (H - hh) / 2 - pad, W + 2 * pad, H + 2 * pad], 'spa-iso' + (o.cls ? ' ' + o.cls : ''), kids);
  };

  var lastStack = null;
  D.cubesQ = function (p, el) {
    var drawing = D.iso(S.cubeCells(p.hm), { floor: [p.hm[0].length, p.hm.length] });
    lastStack = { p: p, svg: drawing };
    el.appendChild(h('div.spa-qfig', { dir: 'ltr' }, [drawing]));
  };
  // after a miss: write each stack's height on its top face
  D.cubesReveal = function (p) {
    if (!lastStack || lastStack.p !== p) return;
    var box = lastStack.svg;
    lastStack = null;
    if (box.parentNode) box.parentNode.classList.add('spa-reveal');      // the number pad is gone: room for a bigger picture
    p.hm.forEach(function (row, y) {
      row.forEach(function (hgt, x) {
        if (!hgt) return;
        var spot = S.topSpot(p.hm, x, y), at = P(spot[0], spot[1], hgt);
        box.appendChild(svg('circle', { cx: n2(at[0]), cy: n2(at[1]), r: 3.7, 'class': 'spa-num-bg' }));
        box.appendChild(label(at[0], at[1], String(hgt), 'spa-num'));
      });
    });
  };

  // ── Folded paper ───────────────────────────────────────────────────────
  // sheets are drawn in units of one square: a g x g sheet is g units wide
  function gridLines(rc) {
    var out = [], i;
    for (i = rc[0] + 1; i < rc[2]; i++) out.push(line(i, rc[1], i, rc[3], 'spa-grid'));
    for (i = rc[1] + 1; i < rc[3]; i++) out.push(line(rc[0], i, rc[2], i, 'spa-grid'));
    return out;
  }
  function rect(rc, cls) { return svg('rect', { x: rc[0], y: rc[1], width: rc[2] - rc[0], height: rc[3] - rc[1], 'class': cls }); }
  function hole(G, i) { return svg('circle', { cx: i % G + 0.5, cy: Math.floor(i / G) + 0.5, r: 0.3, 'class': 'spa-punch' }); }
  // a bowed arrow from (sx, sy) to (ex, ey)
  function arrow(sx, sy, ex, ey, bend, size) {
    var dx = ex - sx, dy = ey - sy, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var cx = (sx + ex) / 2 + dy / len * bend, cy = (sy + ey) / 2 - dx / len * bend;
    var tx = ex - cx, ty = ey - cy, tl = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= tl; ty /= tl;
    var bx = ex - tx * size, by = ey - ty * size, wing = size * 0.62;
    return [
      svg('path', { d: 'M' + n2(sx) + ' ' + n2(sy) + ' Q' + n2(cx) + ' ' + n2(cy) + ' ' + n2(bx) + ' ' + n2(by), 'class': 'spa-arrow' }),
      svg('polygon', { points: pts([[ex, ey], [bx - ty * wing, by + tx * wing], [bx + ty * wing, by - tx * wing]]), 'class': 'spa-arrowhead' })
    ];
  }
  function sheetPic(G, kids, cls) { return pic([-0.5, -0.5, G + 1, G + 1], 'spa-sheet' + (cls ? ' ' + cls : ''), kids); }
  function foldStep(G, rc, f) {
    var w = rc[2] - rc[0], hh = rc[3] - rc[1], mx = (rc[0] + rc[2]) / 2, my = (rc[1] + rc[3]) / 2;
    var reach = ((f === 'L' || f === 'R') ? w : hh) * 0.6;              // how far the arrow travels
    var bend = Math.min(G * 0.14, reach * 0.4), head = Math.min(G * 0.1, reach * 0.42), flap, crease, arr;
    if (f === 'L') { flap = [rc[0], rc[1], mx, rc[3]]; crease = [mx, rc[1], mx, rc[3]]; arr = arrow(rc[0] + w * 0.2, my, rc[0] + w * 0.8, my, bend, head); }
    else if (f === 'R') { flap = [mx, rc[1], rc[2], rc[3]]; crease = [mx, rc[1], mx, rc[3]]; arr = arrow(rc[0] + w * 0.8, my, rc[0] + w * 0.2, my, -bend, head); }
    else if (f === 'T') { flap = [rc[0], rc[1], rc[2], my]; crease = [rc[0], my, rc[2], my]; arr = arrow(mx, rc[1] + hh * 0.2, mx, rc[1] + hh * 0.8, bend, head); }
    else { flap = [rc[0], my, rc[2], rc[3]]; crease = [rc[0], my, rc[2], my]; arr = arrow(mx, rc[1] + hh * 0.8, mx, rc[1] + hh * 0.2, -bend, head); }
    var kids = [rect([0, 0, G, G], 'spa-ghost'), rect(rc, 'spa-paper'), rect(flap, 'spa-flap')].concat(gridLines(rc));
    kids.push(line(crease[0], crease[1], crease[2], crease[3], 'spa-crease'));
    return sheetPic(G, kids.concat(arr));
  }
  D.foldQ = function (p, el) {
    var G = p.g, rects = S.foldRects(G, p.folds), count = p.folds.length + 1;
    var row = h('div.spa-folds', { dir: 'ltr', 'data-n': count });
    p.folds.forEach(function (f, i) {
      row.appendChild(h('div.spa-step', [foldStep(G, rects[i], f), h('div.spa-cap', { text: t('fold {n}', { n: i + 1 }) })]));
    });
    var last = rects[rects.length - 1];
    var kids = [rect([0, 0, G, G], 'spa-ghost'), rect(last, 'spa-paper spa-packet')].concat(gridLines(last));
    p.punches.forEach(function (i) { kids.push(hole(G, i)); });
    row.appendChild(h('div.spa-step', [sheetPic(G, kids), h('div.spa-cap', { text: t('punch') })]));
    el.appendChild(row);
  };
  D.foldOpt = function (p, i, el) {
    var G = p.g, kids = [rect([0, 0, G, G], 'spa-paper')].concat(gridLines([0, 0, G, G]));
    p.opts[i].forEach(function (c) { kids.push(hole(G, c)); });
    el.classList.add('spa-opt');
    el.setAttribute('aria-label', String(p.options[i]));
    el.appendChild(sheetPic(G, kids, 'spa-sheet-opt'));
  };

  // ── Maps ───────────────────────────────────────────────────────────────
  function mark(s, x, y) {
    if (s === 'dot') return svg('circle', { cx: x, cy: y, r: 5, 'class': 'spa-mark' });
    if (s === 'square') return svg('rect', { x: x - 4.5, y: y - 4.5, width: 9, height: 9, 'class': 'spa-mark' });
    if (s === 'triangle') return svg('polygon', { points: pts([[x, y - 5.6], [x + 5.8, y + 4.4], [x - 5.8, y + 4.4]]), 'class': 'spa-mark' });
    return svg('polygon', { points: pts([[x, y - 6.2], [x + 6.2, y], [x, y + 6.2], [x - 6.2, y]]), 'class': 'spa-mark' });
  }
  D.sceneQ = function (p, el) {
    var kids = [svg('rect', { x: 1, y: 1, width: 98, height: 98, rx: 7, 'class': 'spa-map' })];
    p.marks.forEach(function (m) { kids.push(mark(m.s, m.x, m.y)); });
    kids.push(svg('path', {
      d: 'M0 -9.5 L7 7.5 L0 3.6 L-7 7.5 Z', 'class': 'spa-you',
      transform: 'translate(' + p.you[0] + ' ' + p.you[1] + ') rotate(' + p.hd + ')'
    }));
    el.appendChild(h('div.spa-scene', { dir: 'ltr' }, [pic([0, 0, 100, 100], 'spa-map-pic', kids)]));
  };
  var lastRoute = null;
  D.routeQ = function (p, el) {
    var U = 10, w = 0, hh = 0;
    var at = p.pts.map(function (c) { if (c[0] > w) w = c[0]; if (c[1] > hh) hh = c[1]; return [c[0] * U, c[1] * U]; });
    var n = at.length, tip = at[n - 1], prev = at[n - 2];
    var dx = tip[0] - prev[0], dy = tip[1] - prev[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= len; dy /= len;
    // the line stops short so the arrowhead ends exactly on the last corner
    var base = [tip[0] - dx * 5.5, tip[1] - dy * 5.5];
    var side = Math.max(w * U, hh * U, 40) + 16;
    var drawing = pic([w * U / 2 - side / 2, hh * U / 2 - side / 2, side, side], 'spa-route-pic', [
      svg('polyline', { points: pts(at.slice(0, n - 1).concat([base])), 'class': 'spa-route' }),
      svg('polygon', { points: pts([tip, [base[0] - dy * 3.6, base[1] + dx * 3.6], [base[0] + dy * 3.6, base[1] - dx * 3.6]]), 'class': 'spa-route-head' }),
      svg('circle', { cx: at[0][0], cy: at[0][1], r: 3.4, 'class': 'spa-route-start' })
    ]);
    lastRoute = { p: p, svg: drawing, at: at };
    el.appendChild(h('div.spa-scene', { dir: 'ltr' }, [drawing]));
  };
  // after a miss: write L or R on the outside of every corner
  D.routeReveal = function (p) {
    if (!lastRoute || lastRoute.p !== p) return;
    var at = lastRoute.at, box = lastRoute.svg;
    lastRoute = null;
    for (var i = 1; i < at.length - 1; i++) {
      var ix = at[i][0] - at[i - 1][0], iy = at[i][1] - at[i - 1][1], ox = at[i + 1][0] - at[i][0], oy = at[i + 1][1] - at[i][1];
      var il = Math.sqrt(ix * ix + iy * iy) || 1, ol = Math.sqrt(ox * ox + oy * oy) || 1;
      var x = at[i][0] + (ix / il - ox / ol) * 3.9, y = at[i][1] + (iy / il - oy / ol) * 3.9;
      box.appendChild(svg('circle', { cx: n2(x), cy: n2(y), r: 3.1, 'class': 'spa-turn-bg' }));
      box.appendChild(label(x, y, p.turns.charAt(i - 1), 'spa-turn'));
    }
  };

  // ── Clock ──────────────────────────────────────────────────────────────
  // the dial (ticks and numerals) is transformed as a whole; the hands are
  // drawn where the generator says they appear
  var DIAL = { mirror: 'scale(-1 1)', water: 'scale(1 -1)', flip: 'rotate(180)', cw: 'rotate(90)', ccw: 'rotate(-90)', 'mirror-cw': 'rotate(90) scale(-1 1)' };
  function polar(ang, r) { var a = ang * Math.PI / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; }
  function clockPic(kind, tf, fine, hourAt, minuteAt) {
    var dial = [], i, a, b;
    if (fine) for (i = 0; i < 60; i++) if (i % 5) { a = polar(i * 6, 43.2); b = polar(i * 6, 46.2); dial.push(line(a[0], a[1], b[0], b[1], 'spa-tick-min')); }
    for (i = 0; i < 12; i++) {
      a = polar(i * 30, kind === 'num' ? 42.4 : 39.5); b = polar(i * 30, 46.2);
      dial.push(line(a[0], a[1], b[0], b[1], 'spa-tick'));
    }
    if (kind === 'num') for (i = 1; i <= 12; i++) { a = polar(i * 30, 34.5); dial.push(label(a[0], a[1], String(i), 'spa-clock-num')); }
    // without numerals, a marker still shows where the 12 is (until the dial goes bare)
    if (kind === 'marks') dial.push(svg('polygon', { points: pts([[0, -36], [-3.2, -30.2], [3.2, -30.2]]), 'class': 'spa-clock-12' }));
    var hr = polar(hourAt, 25), mn = polar(minuteAt, fine ? 41.5 : 38);
    return pic([-50, -50, 100, 100], 'spa-clock', [
      svg('circle', { cx: 0, cy: 0, r: 48, 'class': 'spa-clock-face' }),
      svg('g', tf ? { transform: DIAL[tf] } : {}, dial),
      line(0, 0, hr[0], hr[1], 'spa-hand-h'),
      line(0, 0, mn[0], mn[1], 'spa-hand-m'),
      svg('circle', { cx: 0, cy: 0, r: 2.6, 'class': 'spa-clock-hub' })
    ]);
  }
  var lastClock = null;
  D.clockQ = function (p, el) {
    var box = h('div.spa-qfig', { dir: 'ltr' }, [clockPic(p.dial, p.tf, p.fine, p.shown[0], p.shown[1])]);
    lastClock = { p: p, box: box };
    el.appendChild(box);
  };
  // after a miss: the same clock the right way round, with its numerals
  D.clockReveal = function (p) {
    if (!lastClock || lastClock.p !== p) return;
    var box = lastClock.box, hh = Math.floor(p.a / 60) % 12, mm = p.a % 60;
    lastClock = null;
    ui.clear(box).appendChild(clockPic('num', null, p.fine, hh * 30 + mm / 2, mm * 6));
    box.classList.add('spa-reveal');
  };

  // ══ Pick one of four, with a proper look at the answer after a miss ════
  // The plain choice engine puts its explanation above the options, which
  // does not fit under a drawing or a long list of moves. Here the options
  // make way for the worked answer (or, for picture options with
  // skill.keep, stay marked right and wrong until Continue is pressed).
  // skill.reveal(p) may add the solution to the drawing.
  MR.ask['spa-pick'] = function (ctx, p) {
    var sk = ctx.skill || {}, q = {}, k;
    for (k in p) if (k !== 'steps') q[k] = p[k];
    return MR.ask.choice(ctx, q, { quick: true }).then(function (res) {
      var opts = ctx.el.querySelector('.opts');
      if (res.ok || !opts) return res;
      var note = ctx.el.querySelector('.q-note'), box = h('div.spa-after');
      if (sk.reveal) sk.reveal(p);
      if (sk.keep) {
        if (note) note.remove();
        opts.parentNode.appendChild(box);
        return MR.ask.verdict(ctx, box, false, { label: false }).then(function () { return res; });
      }
      opts.parentNode.replaceChild(box, opts);
      return MR.ask.verdict(ctx, box, false, { answer: String(p.options[p.a]), steps: p.steps }).then(function () { return res; });
    });
  };

  // ══ Same or mirror image? ══════════════════════════════════════════════
  // p: { kind: '2d' | '3d', a, b, turn, same }
  function swapXY(cubes) { return S.norm3(cubes.map(function (c) { return [c[1], c[0], c[2]]; })); }
  MR.ask['spa-rot'] = function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Same shape, or a mirror image?') });
    var solid = p.kind === '3d', size = null, R = 0;
    // what the second figure looks like once it is turned back to sit like the first
    var back = solid ? (p.same ? p.a : swapXY(p.a)) : (p.same ? p.a : S.flip(p.a));
    if (solid) {
      size = [0, 0];
      [p.a, p.b, back].forEach(function (c) { var s = D.isoSize(c); size = [Math.max(size[0], s[0]), Math.max(size[1], s[1])]; });
    } else R = shapeR(p.a, p.turn % 90 !== 0);
    function fig(cells, turn) { return solid ? D.iso(cells, { size: size }) : D.shape(cells, turn, R); }
    // wide block figures get the full width each, one above the other
    var stacked = solid && size[0] >= size[1] * 1.2;
    var boxB = h('div.spa-fig', [fig(p.b, p.turn)]);
    f.stage.appendChild(h('div.spa-pair' + (solid ? '.spa-pair3' : '') + (stacked ? '.spa-col' : ''), { dir: 'ltr' }, [h('div.spa-fig', [fig(p.a, 0)]), boxB]));
    var bSame = h('button.opt', { type: 'button', text: t('Same') });
    var bMirror = h('button.opt', { type: 'button', text: t('Mirror image') });
    var choices = h('div.opts.grid.spa-two', [bSame, bMirror]);
    f.foot.appendChild(choices);
    var t0 = ctx.now();

    return ctx.until(function (resolve) {
      var done = false;
      function pick(same) {
        if (done) return;
        done = true; off();
        var ms = ctx.now() - t0, ok = same === p.same, res = { ok: ok, ms: ms };
        ctx.feedback(ok);
        bSame.disabled = bMirror.disabled = true;
        (p.same ? bSame : bMirror).classList.add('right');
        if (ok) { ctx.wait(300).then(function () { resolve(res); }, noop); return; }
        (same ? bSame : bMirror).classList.add('wrong');
        ui.clear(boxB).appendChild(fig(back, 0));
        boxB.classList.add('spa-back');
        if (stacked) choices.remove();                 // no room for both; the sentence below names the answer
        MR.ask.verdict(ctx, f.foot, false, {
          label: false,
          steps: [p.same ? t('Turned back, it sits exactly like the first one: the same shape.')
            : t('Turned back as far as it will go, it is still flipped: a mirror image.')]
        }).then(function () { resolve(res); }, noop);
      }
      bSame.addEventListener('click', function () { pick(true); });
      bMirror.addEventListener('click', function () { pick(false); });
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.key === '1' || e.key === 'ArrowLeft') pick(true);
        else if (e.key === '2' || e.key === 'ArrowRight') pick(false);
      });
      ctx.auto(function (mode) { pick(mode === 'wrong' ? !p.same : p.same); });
    });
  };

  // ══ Complete the symmetric pattern ═════════════════════════════════════
  // p: { n, axis: v | h | d | a | r | q, given: [cell…], ans: [cell…] }
  var SYM_NOTE = {
    v: 'Both sides of the dashed line must match.', h: 'Both sides of the dashed line must match.',
    d: 'Both sides of the dashed line must match.', a: 'Both sides of the dashed line must match.',
    r: 'Half-turn symmetry: it must look the same upside down.',
    q: 'Two mirror lines: all four quarters must match.'
  };
  function axisPic(axis) {
    var kids = [];
    if (axis === 'v' || axis === 'q') kids.push(line(50, -4, 50, 104, 'spa-axis-line'));
    if (axis === 'h' || axis === 'q') kids.push(line(-4, 50, 104, 50, 'spa-axis-line'));
    if (axis === 'd') kids.push(line(-3, -3, 103, 103, 'spa-axis-line'));
    if (axis === 'a') kids.push(line(103, -3, -3, 103, 'spa-axis-line'));
    if (axis === 'r') kids.push(svg('circle', { cx: 50, cy: 50, r: 5.5, 'class': 'spa-axis-line' }), svg('circle', { cx: 50, cy: 50, r: 1.8, 'class': 'spa-axis-dot' }));
    var el = pic([0, 0, 100, 100], 'spa-axis', kids);
    el.setAttribute('preserveAspectRatio', 'none');
    return el;
  }
  MR.ask['spa-sym'] = function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Complete the pattern'), note: t(SYM_NOTE[p.axis]) });
    var n = p.n, given = {}, want = {}, picked = {}, count = 0, finished = false;
    p.given.forEach(function (i) { given[i] = 1; });
    p.ans.forEach(function (i) { want[i] = 1; });
    var done = h('button.btn.primary.big', { type: 'button', text: t('Done'), disabled: true });
    var board = ui.tiles({
      cols: n, n: n * n, cls: n >= 7 ? 'tight.spa-g7' : n >= 6 ? 'tight' : '',
      onTap: function (i, el) {
        if (finished || given[i]) return;
        if (picked[i]) { delete picked[i]; count--; } else { picked[i] = 1; count++; }
        el.classList.toggle('picked', !!picked[i]);
        MR.audio.play('tap');
        done.disabled = !count;
      }
    });
    p.given.forEach(function (i) { board.cells[i].classList.add('spa-given'); board.cells[i].disabled = true; });
    f.stage.appendChild(h('div.spa-board', { dir: 'ltr' }, [board.el, axisPic(p.axis)]));
    f.foot.appendChild(done);
    var t0 = ctx.now();

    return ctx.until(function (resolve) {
      function submit(force) {
        if (finished || (!count && !force)) return;
        finished = true; off();
        var ms = ctx.now() - t0, hits = 0, extra = 0;
        board.lock();
        board.cells.forEach(function (c, i) {
          if (picked[i]) { c.classList.remove('picked'); c.classList.add(want[i] ? 'right' : 'wrong'); if (want[i]) hits++; else extra++; }
          else if (want[i]) c.classList.add('spa-missed');
        });
        var ok = hits === p.ans.length && !extra;
        var res = { score: ok ? 1 : Math.max(0, hits - extra) / p.ans.length, ms: ms };
        ctx.feedback(ok);
        done.disabled = true;
        if (!ok) done.remove();
        MR.ask.verdict(ctx, f.foot, ok, { label: false, ms: 450 }).then(function () { resolve(res); }, noop);
      }
      done.addEventListener('click', function () { submit(); });
      var off = ctx.listen(doc, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      ctx.auto(function (mode) {
        if (mode === 'wrong') {
          for (var i = 0; i < n * n; i++) if (!given[i] && !want[i]) { picked[i] = 1; count++; break; }
        } else p.ans.forEach(function (i) { picked[i] = 1; count++; });
        submit(true);
      });
    });
  };

  // ══ Watch a path, then draw it back ════════════════════════════════════
  // p: { n, path: [cell…], tf, ans: [cell…], stepMs }
  var PATH_NEXT = {
    none: 'Remember the order of the squares.',
    mh: 'Next: draw it mirrored, left to right.', mv: 'Next: draw it flipped, top to bottom.',
    r180: 'Next: draw it upside down.', r90: 'Next: draw it turned a quarter right.',
    l90: 'Next: draw it turned a quarter left.'
  };
  var PATH_DO = {
    none: 'Draw the path', mh: 'Draw it mirrored, left to right', mv: 'Draw it flipped, top to bottom',
    r180: 'Draw it upside down', r90: 'Draw it turned a quarter right', l90: 'Draw it turned a quarter left'
  };
  MR.ask['spa-path'] = async function (ctx, p) {
    var n = p.n, want = p.ans, stage = 'watch', at = 1, entered = {}, t0 = 0, finish = noop;
    var f = ui.frame(ctx.el, { q: t('Watch the path'), note: t(PATH_NEXT[p.tf]) });
    function tap(i, dragging) {
      if (stage !== 'recall' || entered[i]) return;
      if (dragging) {
        // a sliding finger only ever steps to the square next door
        var last = want[at - 1], gap = Math.abs(i % n - last % n) + Math.abs(Math.floor(i / n) - Math.floor(last / n));
        if (gap !== 1) return;
      }
      if (i === want[at]) {
        entered[i] = 1; at++;
        board.cells[i].classList.add('on');
        MR.audio.play('tap');
        if (at === want.length) finish(true);
      } else {
        board.cells[i].classList.add('wrong');
        finish(false);
      }
    }
    var board = ui.tiles({ cols: n, n: n * n, cls: n >= 6 ? 'tight' : '', onTap: function (i) { tap(i, false); } });
    board.lock();
    f.stage.appendChild(h('div.spa-board.spa-draw', { dir: 'ltr' }, [board.el]));

    await ctx.wait(450);
    for (var k = 0; k < p.path.length; k++) {
      if (k) board.cells[p.path[k - 1]].classList.remove('spa-head');
      board.cells[p.path[k]].classList.add('on');
      board.cells[p.path[k]].classList.add(k ? 'spa-head' : 'spa-start');
      await ctx.wait(p.stepMs);
    }
    await ctx.wait(Math.max(450, p.stepMs * 1.5));
    board.cells.forEach(function (c) { c.className = 'tile'; });

    f.q.textContent = t(PATH_DO[p.tf]);
    f.note.textContent = t('Start at the dot, one step at a time.');
    entered[want[0]] = 1;
    board.cells[want[0]].classList.add('on');
    board.cells[want[0]].classList.add('spa-start');
    board.lock(false);
    stage = 'recall';
    t0 = ctx.now();

    // sliding across the squares draws too
    var down = false, offs = [];
    offs.push(ctx.listen(board.el, 'pointerdown', function () { down = true; }));
    offs.push(ctx.listen(doc, 'pointerup', function () { down = false; }));
    offs.push(ctx.listen(doc, 'pointercancel', function () { down = false; }));
    offs.push(ctx.listen(board.el, 'pointermove', function (e) {
      if (!down || stage !== 'recall') return;
      var el = doc.elementFromPoint(e.clientX, e.clientY);
      if (!el || el.parentNode !== board.el) return;
      var rc = el.getBoundingClientRect(), fx = (e.clientX - rc.left) / rc.width, fy = (e.clientY - rc.top) / rc.height;
      if (fx < 0.18 || fx > 0.82 || fy < 0.18 || fy > 0.82) return;      // only once well inside the square
      tap(parseInt(el.getAttribute('data-i'), 10), true);
    }));

    return ctx.until(function (resolve) {
      finish = function (ok) {
        stage = 'done';
        offs.forEach(function (off) { off(); });
        board.lock();
        var res = { score: (at - 1) / (want.length - 1), ms: ctx.now() - t0 };
        ctx.feedback(ok);
        if (ok) { ctx.wait(380).then(function () { resolve(res); }, noop); return; }
        // show the whole path with its order
        want.forEach(function (ci, step) {
          var c = board.cells[ci];
          c.classList.remove('spa-start');
          c.textContent = String(step + 1);
          if (!entered[ci]) c.classList.add('spa-missed');
        });
        MR.ask.verdict(ctx, f.foot, false, { label: false }).then(function () { resolve(res); }, noop);
      };
      ctx.auto(function (mode) {
        var i;
        if (mode === 'wrong') { for (i = 0; i < n * n; i++) if (i !== want[0] && i !== want[1]) { tap(i, false); break; } }
        else for (i = 1; i < want.length; i++) tap(want[i], false);
      });
    });
  };
})(window);
