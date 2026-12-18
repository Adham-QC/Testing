/* MindReps — spatial exercises: rotation, symmetry, counting cubes, folding,
 * compass work, routes, path memory and mirrored clocks.
 *
 * Everything here is pure data and seeded generators (loadable in Node).
 * The drawings and the custom ask functions live in engines/spatial.js and are
 * reached through MR.spa.draw, which only exists in the browser. */
(function (g) {
  'use strict';
  var MR = g.MR, t = MR.t;

  MR.GROUPS.spshape = 'Shapes';
  MR.GROUPS.spdir = 'Directions';

  function grow(L, from, per, cap) { return Math.min(cap, Math.max(0, Math.floor((L - from) / per))); }
  function def(id, o) { o.id = id; o.domain = 'spatial'; return MR.registerSkill(o); }
  function un(skill, level) { return { skill: skill, level: level }; }
  // 3-star pace: a table for the first levels, then it tightens slowly once sizes are capped
  function pace(L, table, floor) {
    if (L <= table.length) return table[L - 1];
    return Math.max(floor, table[table.length - 1] * Math.pow(0.985, L - table.length));
  }
  function draw(name) {
    return function (a, b, c) { return MR.spa.draw[name](a, b, c); };
  }
  // one instruction never breaks across lines: its spaces become no-break spaces
  function nbsp(str) { return str.replace(/ /g, '\u00A0'); }

  var S = MR.spa = {};
  var STEP4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // ── Flat shapes: lists of [x, y] cells, y pointing down the screen ──────
  S.norm = function (cells) {
    var mx = Infinity, my = Infinity, i;
    for (i = 0; i < cells.length; i++) { if (cells[i][0] < mx) mx = cells[i][0]; if (cells[i][1] < my) my = cells[i][1]; }
    return cells.map(function (c) { return [c[0] - mx, c[1] - my]; })
      .sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
  };
  S.key = function (cells) { return S.norm(cells).map(function (c) { return c[0] + ',' + c[1]; }).join(';'); };
  // k quarter turns clockwise as seen on screen
  S.rot = function (cells, k) {
    var out = cells, n = ((k % 4) + 4) % 4;
    for (var i = 0; i < n; i++) out = out.map(function (c) { return [-c[1], c[0]]; });
    return S.norm(out);
  };
  S.flip = function (cells) { return S.norm(cells.map(function (c) { return [-c[0], c[1]]; })); };
  // true when all 8 turned and flipped versions look different (no symmetry at all)
  S.asym = function (cells) {
    var seen = {}, f = S.flip(cells), k, key;
    for (k = 0; k < 8; k++) {
      key = S.key(S.rot(k < 4 ? cells : f, k));
      if (seen[key]) return false;
      seen[key] = 1;
    }
    return true;
  };
  // a random connected shape of n cells inside a span x span box, with no symmetry
  S.poly = function (r, n, span) {
    for (var attempt = 0; attempt < 60; attempt++) {
      var cells = [[0, 0]], has = { '0,0': 1 }, guard = 0;
      var x0 = 0, x1 = 0, y0 = 0, y1 = 0;
      while (cells.length < n && guard++ < 400) {
        var c = r.pick(cells), d = r.pick(STEP4), x = c[0] + d[0], y = c[1] + d[1];
        if (has[x + ',' + y]) continue;
        if (Math.max(x1, x) - Math.min(x0, x) >= span || Math.max(y1, y) - Math.min(y0, y) >= span) continue;
        has[x + ',' + y] = 1; cells.push([x, y]);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      if (cells.length === n && S.asym(cells)) return S.norm(cells);
    }
    // a long bar with a foot at one end is never symmetric
    var out = [];
    for (var i = 0; i < n - 1; i++) out.push([0, i]);
    out.push([1, n - 2]);
    return S.norm(out);
  };

  // ── Block figures: lists of [x, y, z] unit cubes, z pointing up ─────────
  function mmul(A, B) {
    var out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) for (var k = 0; k < 3; k++) out[i][j] += A[i][k] * B[k][j];
    return out;
  }
  var RX = [[1, 0, 0], [0, 0, -1], [0, 1, 0]], RZ = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];
  // the 24 ways to turn a cube; the first four are the turns about the vertical
  S.ROTS = (function () {
    var I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], out = [I, RZ, mmul(RZ, RZ), mmul(RZ, mmul(RZ, RZ))], seen = {};
    out.forEach(function (M) { seen[JSON.stringify(M)] = 1; });
    for (var i = 0; i < out.length; i++) {
      [RX, RZ].forEach(function (G) {
        var M = mmul(G, out[i]), k = JSON.stringify(M);
        if (!seen[k]) { seen[k] = 1; out.push(M); }
      });
    }
    return out;
  })();
  S.norm3 = function (cubes) {
    var m = [Infinity, Infinity, Infinity];
    cubes.forEach(function (c) { for (var i = 0; i < 3; i++) if (c[i] < m[i]) m[i] = c[i]; });
    return cubes.map(function (c) { return [c[0] - m[0], c[1] - m[1], c[2] - m[2]]; })
      .sort(function (a, b) { return a[2] - b[2] || a[1] - b[1] || a[0] - b[0]; });
  };
  S.key3 = function (cubes) { return S.norm3(cubes).map(function (c) { return c.join(','); }).join(';'); };
  S.turn3 = function (cubes, M) {
    return S.norm3(cubes.map(function (c) {
      return [M[0][0] * c[0] + M[0][1] * c[1] + M[0][2] * c[2], M[1][0] * c[0] + M[1][1] * c[1] + M[1][2] * c[2], M[2][0] * c[0] + M[2][1] * c[1] + M[2][2] * c[2]];
    }));
  };
  S.mirror3 = function (cubes) { return S.norm3(cubes.map(function (c) { return [-c[0], c[1], c[2]]; })); };
  // true when no turn in space makes the figure equal to its mirror image
  S.chiral3 = function (cubes) {
    var mk = S.key3(S.mirror3(cubes));
    for (var i = 0; i < S.ROTS.length; i++) if (S.key3(S.turn3(cubes, S.ROTS[i])) === mk) return false;
    return true;
  };
  // Seen from the front-right-top corner, every cube shows at least half a face.
  // All outlines fall on one grid of triangles: a cube covers six of them (two
  // per face), each named here by the sight line through its middle, and the
  // nearest cube on a sight line is the one that is seen.
  function sightTris(c) {
    var a = 3 * (c[0] - c[2]), b = 3 * (c[1] - c[2]);
    return [(a - 1) + ',' + (b - 2), (a - 2) + ',' + (b - 1), (a + 2) + ',' + (b + 1), (a + 1) + ',' + (b - 1), (a + 1) + ',' + (b + 2), (a - 1) + ',' + (b + 1)];
  }
  S.clearView = function (cubes) {
    var front = {}, i, j, tris, depth, shows;
    for (i = 0; i < cubes.length; i++) {
      tris = sightTris(cubes[i]); depth = cubes[i][0] + cubes[i][1] + cubes[i][2];
      for (j = 0; j < 6; j++) if (front[tris[j]] === undefined || front[tris[j]] < depth) front[tris[j]] = depth;
    }
    for (i = 0; i < cubes.length; i++) {
      tris = sightTris(cubes[i]); depth = cubes[i][0] + cubes[i][1] + cubes[i][2]; shows = false;
      for (j = 0; j < 6; j++) if (front[tris[j]] === depth) shows = true;
      if (!shows) return false;                        // hidden behind the others: the figure could not be read
    }
    return true;
  };
  var DIR6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // a chain of straight arms, each at a right angle to the one before
  S.snake = function (r, arms, lo, hi) {
    for (var attempt = 0; attempt < 200; attempt++) {
      var pos = [0, 0, 0], cubes = [[0, 0, 0]], has = { '0,0,0': 1 }, prev = null, ok = true;
      for (var a = 0; a < arms && ok; a++) {
        var d;
        do { d = r.pick(DIR6); } while (prev && (d[0] * prev[0] + d[1] * prev[1] + d[2] * prev[2]) !== 0);
        var len = r.int(lo, hi);
        for (var s = 0; s < len; s++) {
          pos = [pos[0] + d[0], pos[1] + d[1], pos[2] + d[2]];
          if (has[pos.join(',')]) { ok = false; break; }
          has[pos.join(',')] = 1; cubes.push(pos);
        }
        prev = d;
      }
      if (!ok) continue;
      // arms must not brush against each other: only neighbours along the chain touch
      var touches = 0;
      cubes.forEach(function (c) {
        DIR6.forEach(function (e) { if (has[(c[0] + e[0]) + ',' + (c[1] + e[1]) + ',' + (c[2] + e[2])]) touches++; });
      });
      if (touches !== 2 * (cubes.length - 1)) continue;
      if (S.chiral3(cubes)) return S.norm3(cubes);
    }
    return [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0], [2, 1, 1], [2, 1, 2]];
  };

  // ══ Rotation ═══════════════════════════════════════════════════════════
  def('rot-2d', {
    group: 'spshape', name: 'Mental rotation', desc: 'Same shape turned round, or its mirror image?', icon: '\u21BB',
    engine: 'items', ask: 'spa-rot', lesson: 'spa-rotate',
    how: 'Turn the second shape in your head. If it can lie exactly on the first, it is the same. If it only fits flipped over, it is a mirror image.',
    n: 12,
    time: function (L) { return pace(L, [5, 5, 5, 6, 6, 6, 7, 7, 7, 7.5, 7.5, 8], 3); },
    gen: function (L, r) {
      var n = Math.min(10, 4 + Math.floor(L / 2)), span = n <= 5 ? 3 : n <= 8 ? 4 : 5;
      var turns = L <= 3 ? [0] : L <= 6 ? [0, 45] : [0, 15, 30, 45, 60, 75];
      var a = S.poly(r, n, span), mirror = r.chance(0.5);
      var k = r.int(mirror ? 0 : 1, 3), turn = r.pick(turns);
      return { kind: '2d', a: a, b: S.rot(mirror ? S.flip(a) : a, k), turn: turn, same: !mirror };
    }
  });

  def('rot-match', {
    group: 'spshape', name: 'Find the match', desc: 'Four look-alikes. Only one is the real shape, turned.', icon: '1/4',
    engine: 'items', ask: 'spa-pick', keep: true, layout: 'grid', unlock: un('rot-2d', 3), lesson: 'spa-rotate',
    how: 'Three of the four are mirror images. Find the one that is the same shape, just turned.',
    n: 8,
    time: function (L) { return pace(L, [8, 8, 9, 10, 10, 11, 12, 12], 5); },
    renderQ: draw('matchQ'), renderOpt: draw('matchOpt'),
    gen: function (L, r) {
      var n = Math.min(9, 5 + grow(L, 2, 2, 4)), span = n <= 5 ? 3 : n <= 8 ? 4 : 5;
      var turns = L <= 2 ? [0] : L <= 5 ? [0, 45] : [0, 15, 30, 45, 60, 75];
      var cells = S.poly(r, n, span), flip = S.flip(cells), slots = [], k, i;
      for (k = 0; k < 4; k++) for (i = 0; i < turns.length; i++) slots.push([k, turns[i]]);
      var right = r.pick(slots.filter(function (s) { return s[0] || s[1]; }));
      var cands = r.sample(slots, 3).map(function (s) { return { cells: S.rot(flip, s[0]), turn: s[1] }; });
      var a = r.int(0, 3);
      cands.splice(a, 0, { cells: S.rot(cells, right[0]), turn: right[1] });
      return { target: cells, cands: cands, options: ['A', 'B', 'C', 'D'], a: a, note: 'which one is the same shape, just turned?' };
    }
  });

  def('rot-3d', {
    group: 'spshape', name: 'Rotation in 3D', desc: 'Block figures turned in space: same, or mirrored?', icon: '3D',
    engine: 'items', ask: 'spa-rot', unlock: un('rot-2d', 4), lesson: 'spa-rotate',
    how: 'The second figure has been turned in space. Is it the same object, or its mirror image?',
    n: 10,
    time: function (L) { return pace(L, [7, 7, 8, 9, 9, 10, 10, 11, 11, 12], 5); },
    gen: function (L, r) {
      var arms = L <= 7 ? 3 : 4;
      var lo = L <= 3 ? 1 : 2, hi = L <= 5 ? 2 : 3;
      var fig = S.snake(r, arms, lo, hi), mirror = r.chance(0.5), i, a = null, b = null;
      var order = r.shuffle(S.ROTS);
      for (i = 0; i < order.length && !a; i++) { var v = S.turn3(fig, order[i]); if (S.clearView(v)) a = v; }
      if (!a) a = fig;
      var ak = S.key3(a), base = mirror ? S.mirror3(a) : a;
      // early levels only spin the figure on the table; later it tumbles freely
      var pool = r.shuffle(L <= 2 ? S.ROTS.slice(0, 4) : S.ROTS), spare = null;
      for (i = 0; i < pool.length && !b; i++) {
        var w = S.turn3(base, pool[i]);
        if (S.key3(w) === ak) continue;
        if (S.clearView(w)) b = w; else if (!spare) spare = w;
      }
      if (!b) b = spare || S.turn3(base, S.ROTS[1]);
      return { kind: '3d', a: a, b: b, turn: 0, same: !mirror };
    }
  });

  // ══ Symmetry ═══════════════════════════════════════════════════════════
  // every image of cell (x, y) under the symmetry, the cell itself left out
  S.symImages = function (axis, n, x, y) {
    var e = n - 1;
    if (axis === 'v') return [[e - x, y]];
    if (axis === 'h') return [[x, e - y]];
    if (axis === 'd') return [[y, x]];
    if (axis === 'a') return [[e - y, e - x]];
    if (axis === 'r') return [[e - x, e - y]];
    return [[e - x, y], [x, e - y], [e - x, e - y]];        // 'q': two mirror lines
  };

  def('symmetry', {
    group: 'spshape', name: 'Mirror patterns', desc: 'Complete the pattern on the other side of the mirror line', icon: 'b|d',
    engine: 'items', ask: 'spa-sym',
    how: 'Tap the squares that complete the pattern, so both sides of the dashed line match like a reflection. Then press Done.',
    n: function (L) { return L <= 2 ? 8 : 6; },
    time: function (L) { return pace(L, [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], 10); },
    gen: function (L, r) {
      var n = L <= 2 ? 4 : L <= 9 ? 6 : 7;        // 7 across is the most a phone can show with tappable squares
      var axes = L <= 1 ? ['v'] : L <= 3 ? ['v', 'h'] : L <= 5 ? ['v', 'h', 'd', 'a'] : L <= 9 ? ['v', 'h', 'd', 'a', 'r'] : ['v', 'h', 'd', 'a', 'r', 'q'];
      var axis = r.pick(axes), s1 = r.chance(0.5), s2 = r.chance(0.5);
      var src = [], line = [], x, y;
      for (y = 0; y < n; y++) {
        for (x = 0; x < n; x++) {
          var inSrc;
          if (axis === 'v') inSrc = s1 ? x < n / 2 : x >= n / 2;
          else if (axis === 'h') inSrc = s1 ? y < n / 2 : y >= n / 2;
          else if (axis === 'd') inSrc = s1 ? x > y : x < y;
          else if (axis === 'a') inSrc = s1 ? x + y < n - 1 : x + y > n - 1;
          else if (axis === 'r') inSrc = s1 ? y < n / 2 : x < n / 2;
          else inSrc = (s1 ? x < n / 2 : x >= n / 2) && (s2 ? y < n / 2 : y >= n / 2);
          if (inSrc) src.push([x, y]);
          if ((axis === 'd' && x === y) || (axis === 'a' && x + y === n - 1)) line.push([x, y]);
        }
      }
      var want = n === 4 ? (L <= 1 ? 3 : 4) : n === 6 ? 4 + (L - 3) : 9 + (L - 10);
      var k = Math.max(2, Math.min(want, Math.floor(src.length * 0.55)));
      var picked = r.sample(src, k), given = [], ans = [], isGiven = {}, seen = {};
      picked.forEach(function (c) { given.push(c[1] * n + c[0]); isGiven[c[1] * n + c[0]] = 1; });
      // squares on a diagonal mirror line are their own reflection: decoration only
      if (line.length && L >= 6) r.sample(line, r.int(1, 2)).forEach(function (c) { given.push(c[1] * n + c[0]); isGiven[c[1] * n + c[0]] = 1; });
      picked.forEach(function (c) {
        S.symImages(axis, n, c[0], c[1]).forEach(function (im) {
          var i = im[1] * n + im[0];
          if (!isGiven[i] && !seen[i]) { seen[i] = 1; ans.push(i); }
        });
      });
      given.sort(function (a, b) { return a - b; }); ans.sort(function (a, b) { return a - b; });
      return { n: n, axis: axis, given: given, ans: ans };
    }
  });

  // ══ Counting cubes ═════════════════════════════════════════════════════
  // hm[y][x] = height of the stack on floor square (x, y); the viewer stands
  // beyond the far x / far y corner, looking back and down.
  S.cubeCells = function (hm) {
    var out = [];
    for (var y = 0; y < hm.length; y++) for (var x = 0; x < hm[y].length; x++) for (var z = 0; z < hm[y][x]; z++) out.push([x, y, z]);
    return out;
  };
  // Sample the top face of the stack on (x, y): which points can the viewer see?
  function topScan(hm, x, y) {
    var top = hm[y][x], seen = 0, total = 0, ax = 0, ay = 0;
    function height(cx, cy) { return cy >= 0 && cy < hm.length && cx >= 0 && cx < hm[cy].length ? hm[cy][cx] : 0; }
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j < 4; j++) {
        // a point on the top face; the sight line climbs one unit per unit travelled towards the viewer
        var sx = x + 0.125 + 0.25 * i, sy = y + 0.07 + 0.25 * j, tt = 0, blocked = false;
        for (var step = 0; step < 24 && !blocked; step++) {
          var px = sx + tt, py = sy + tt;
          tt += Math.min(Math.floor(px) + 1 - px, Math.floor(py) + 1 - py) + 1e-6;
          if (height(Math.floor(sx + tt), Math.floor(sy + tt)) > top + tt) blocked = true;
        }
        total++;
        if (!blocked) { seen++; ax += sx; ay += sy; }
      }
    }
    return { share: seen / total, spot: seen ? [ax / seen, ay / seen] : [x + 0.5, y + 0.5] };
  }
  // share (0..1) of a stack's top face the viewer can actually see
  S.topSeen = function (hm, x, y) { return topScan(hm, x, y).share; };
  // the middle of the visible part of that top face, as floor coordinates
  S.topSpot = function (hm, x, y) { return topScan(hm, x, y).spot; };

  var STACKS = [[2, 2, 2], [3, 2, 2], [3, 3, 2], [3, 3, 3], [4, 3, 3], [4, 4, 3], [4, 4, 4], [5, 4, 4], [5, 4, 4], [5, 5, 4], [5, 5, 4], [5, 5, 5]];
  def('cubes', {
    group: 'spshape', name: 'Count the cubes', desc: 'How many blocks in the stack, hidden ones included?', icon: '[#]',
    engine: 'numeric', lesson: 'spa-cubes',
    how: 'Count every cube, including the hidden ones holding others up. Nothing is hidden unless it has to be there.',
    n: function (L) { return L <= 4 ? 8 : 6; },
    time: function (L) { return pace(L, [4, 5, 6, 7, 8, 9, 10, 11, 11, 12, 12, 13], 6); },
    renderQ: draw('cubesQ'),
    check: function (p, input) {
      var ok = MR.num.check(p, input);
      if (!ok && MR.spa.draw) MR.spa.draw.cubesReveal(p);
      return ok;
    },
    gen: function (L, r) {
      var d = STACKS[Math.min(L, STACKS.length) - 1], top = d[2], swap = r.chance(0.5);
      var w = swap ? d[1] : d[0], dp = swap ? d[0] : d[1], loose = L >= 6;
      var hm, total, x, y, i;
      for (var attempt = 0; attempt < 80; attempt++) {
        hm = []; total = 0;
        // a staircase that only ever steps down towards the viewer
        for (y = 0; y < dp; y++) {
          hm.push([]);
          for (x = 0; x < w; x++) {
            var cap = top;
            if (x > 0) cap = Math.min(cap, hm[y][x - 1]);
            if (y > 0) cap = Math.min(cap, hm[y - 1][x]);
            var v = (!x && !y) ? r.int(Math.max(1, top - 1), top) : r.int(Math.max(0, cap - (r.chance(0.6) ? 1 : 2)), cap);
            hm[y].push(v); total += v;
          }
        }
        if (loose) {
          // lift a stack or two so it is no longer a tidy staircase
          for (i = 0; i < (L >= 10 ? 2 : 1); i++) {
            x = r.int(0, w - 1); y = r.int(0, dp - 1);
            var nv = Math.min(top, hm[y][x] + r.int(1, 2));
            total += nv - hm[y][x]; hm[y][x] = nv;
          }
        }
        // each stack must show a good part of its top, or its height would be a guess
        var clear = true;
        for (y = 0; y < dp && clear; y++) for (x = 0; x < w; x++) if (hm[y][x] > 0 && S.topSeen(hm, x, y) < 0.45) { clear = false; break; }
        if (clear && total >= Math.max(3, Math.ceil(w * dp * 0.9))) break;
        hm = null;
      }
      if (!hm) {
        hm = []; total = 0;
        for (y = 0; y < dp; y++) { hm.push([]); for (x = 0; x < w; x++) { hm[y].push(!x && !y ? 2 : 1); total += !x && !y ? 2 : 1; } }
      }
      var sums = [];
      hm.forEach(function (row) { var s = MR.m.sum(row); if (s) sums.push(s); });
      var steps = [t('Add the heights, row by row:'), sums.length > 1 ? sums.join(' + ') + ' = ' + total : hm[0].join(' + ') + ' = ' + total];
      return { q: t('How many cubes?'), note: 'how many cubes, hidden ones included?', hm: hm, a: total, steps: steps };
    }
  });

  // ══ Fold and punch ═════════════════════════════════════════════════════
  // A square sheet of g x g squares. Folds: 'L' = left half folded over onto
  // the right, 'R', 'T' (top down onto the bottom), 'B'. Returns the visible
  // rectangle [x0, y0, x1, y1] before each fold and after the last one.
  S.foldRects = function (g2, folds) {
    var rc = [0, 0, g2, g2], out = [rc.slice()];
    folds.forEach(function (f) {
      var w = rc[2] - rc[0], hh = rc[3] - rc[1];
      if (f === 'L') rc[0] += w / 2; else if (f === 'R') rc[2] -= w / 2; else if (f === 'T') rc[1] += hh / 2; else rc[3] -= hh / 2;
      out.push(rc.slice());
    });
    return out;
  };
  // Open the folds again, last fold first. `slip` = [fold index, 'skip' | 'shift']
  // makes one deliberate mistake (used to build the wrong options).
  S.unfold = function (g2, folds, punches, slip) {
    var rects = S.foldRects(g2, folds), holes = punches.map(function (i) { return [i % g2, Math.floor(i / g2)]; });
    for (var f = folds.length - 1; f >= 0; f--) {
      var rc = rects[f], half = (folds[f] === 'L' || folds[f] === 'R') ? (rc[2] - rc[0]) / 2 : (rc[3] - rc[1]) / 2;
      var mode = slip && slip[0] === f ? slip[1] : 'ok', extra = [];
      if (mode === 'skip') continue;
      holes.forEach(function (c) {
        var x = c[0], y = c[1];
        if (folds[f] === 'L') x = mode === 'shift' ? x - half : 2 * (rc[0] + half) - 1 - x;
        else if (folds[f] === 'R') x = mode === 'shift' ? x + half : 2 * (rc[0] + half) - 1 - x;
        else if (folds[f] === 'T') y = mode === 'shift' ? y - half : 2 * (rc[1] + half) - 1 - y;
        else y = mode === 'shift' ? y + half : 2 * (rc[1] + half) - 1 - y;
        extra.push([x, y]);
      });
      holes = holes.concat(extra);
    }
    var seen = {}, out = [];
    holes.forEach(function (c) { var i = c[1] * g2 + c[0]; if (!seen[i]) { seen[i] = 1; out.push(i); } });
    return out.sort(function (a, b) { return a - b; });
  };

  def('fold-punch', {
    group: 'spshape', name: 'Fold and punch', desc: 'Fold the paper, punch a hole, unfold it in your head', icon: 'fold',
    engine: 'items', ask: 'spa-pick', keep: true, layout: 'grid', unlock: un('symmetry', 4), lesson: 'spa-fold',
    how: 'A square sheet is folded as shown, then a hole is punched through all the layers. Which sheet do you get when you open it up?',
    n: 6,
    time: function (L) { return pace(L, [7, 9, 10, 12, 12, 13, 15, 16, 17, 18], 9); },
    renderQ: draw('foldQ'), renderOpt: draw('foldOpt'),
    gen: function (L, r) {
      // The folded packet must keep room to choose where the holes go, or the
      // answer is always one of the same few stripes. So a 4x4 sheet takes two
      // folds at most, and an 8x8 sheet usually three (eight squares to punch).
      var G = L <= 3 ? 4 : 8;
      var nf = L <= 1 ? 1 : L <= 3 ? 2 : 3;
      var wantP = L <= 2 ? 1 : L <= 6 ? 2 : L <= 9 ? 3 : 4;
      // from level 10, some sheets take a fourth fold in place of the fourth hole
      if (L >= 10 && r.chance(0.35)) { nf = 4; wantP = 3; }
      for (var attempt = 0; attempt < 60; attempt++) {
        var rc = [0, 0, G, G], folds = [], i;
        for (i = 0; i < nf; i++) {
          var w = rc[2] - rc[0], hh = rc[3] - rc[1], ch = [];
          if (w >= 2) ch.push('L', 'R');
          if (hh >= 2) ch.push('T', 'B');
          var f = r.pick(ch);
          if (f === 'L') rc[0] += w / 2; else if (f === 'R') rc[2] -= w / 2; else if (f === 'T') rc[1] += hh / 2; else rc[3] -= hh / 2;
          folds.push(f);
        }
        var cells = [], x, y;
        for (y = rc[1]; y < rc[3]; y++) for (x = rc[0]; x < rc[2]; x++) cells.push(y * G + x);
        var np = Math.max(1, Math.min(wantP, cells.length - 1));
        var punches = r.sample(cells, np).sort(function (a, b) { return a - b; });
        var right = S.unfold(G, folds, punches), key = right.join(','), seen = {}, wrong = [];
        seen[key] = 1;
        var tries = [];
        for (i = 0; i < nf; i++) tries.push(S.unfold(G, folds, punches, [i, 'skip']), S.unfold(G, folds, punches, [i, 'shift']));
        // the punch itself mirrored inside the folded packet
        tries.push(S.unfold(G, folds, punches.map(function (p2) {
          var px = p2 % G, py = Math.floor(p2 / G);
          return (rc[1] + rc[3] - 1 - py) * G + (rc[0] + rc[2] - 1 - px);
        })));
        // the whole answer turned a quarter
        tries.push(right.map(function (p2) { var px = p2 % G, py = Math.floor(p2 / G); return px * G + (G - 1 - py); }).sort(function (a, b) { return a - b; }));
        r.shuffle(tries).forEach(function (h2) {
          var k2 = h2.join(',');
          if (wrong.length < 3 && !seen[k2] && h2.length) { seen[k2] = 1; wrong.push(h2); }
        });
        if (wrong.length < 3) continue;
        var a = r.int(0, 3);
        wrong.splice(a, 0, right);
        return { g: G, folds: folds, punches: punches, opts: wrong, options: ['A', 'B', 'C', 'D'], a: a, note: 'which sheet do you get when it is opened up?' };
      }
      return { g: 4, folds: ['L'], punches: [6], opts: [[5, 6], [6], [6, 7], [9, 10]], options: ['A', 'B', 'C', 'D'], a: 0, note: 'which sheet do you get when it is opened up?' };
    }
  });

  // ══ Compass ════════════════════════════════════════════════════════════
  var D4 = ['north', 'east', 'south', 'west'];
  var D8 = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  var CAP4 = ['North', 'East', 'South', 'West'];
  var AB8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function wrap(deg) { return ((deg % 360) + 360) % 360; }
  function dirName(deg) { return t(D8[wrap(deg) / 45]); }
  function compassSteps(L) { return L <= 1 ? 2 : L === 2 ? 3 : L === 3 ? 4 : L === 4 ? 3 : 3 + grow(L, 5, 2, 7); }

  def('compass', {
    group: 'spdir', name: 'Compass turns', desc: 'Left, right, around: which way do you face now?', icon: 'N',
    engine: 'items', ask: 'spa-pick', lesson: 'spa-compass',
    how: 'Follow the turns in your head, without moving your body, and say which way you end up facing.',
    n: function (L) { return L <= 4 ? 10 : 8; },
    time: function (L) {
      var base = 4 + 1.7 * compassSteps(L);
      return L <= 19 ? base : Math.max(11, base * Math.pow(0.985, L - 19));
    },
    gen: function (L, r) {
      var eight = L >= 5, unit = eight ? 45 : 90, k = compassSteps(L);
      var start = L <= 1 ? 0 : r.int(0, 360 / unit - 1) * unit;
      function short(deg) { return eight ? t(AB8[wrap(deg) / 45]) : dirName(deg); }
      var parts = [], trail = [short(start)], head = start, last = 0;
      for (var i = 0; i < k; i++) {
        var d;
        if (L <= 3) {
          do { d = r.pick([90, -90, 180]); } while (d === 180 && last === 180);
          parts.push(nbsp(d === 90 ? t('Turn right.') : d === -90 ? t('Turn left.') : t('Turn around.')));
        } else {
          var amounts = eight ? (L >= 8 ? [45, 90, 135, 180, 225, 270, 315] : [45, 90, 135, 180]) : [90, 180, 270];
          d = r.pick(amounts) * (r.chance(0.5) ? 1 : -1);
          parts.push(nbsp(t(d > 0 ? 'Turn {n}\u00B0 right.' : 'Turn {n}\u00B0 left.', { n: Math.abs(d) })));
        }
        last = d; head = wrap(head + d); trail.push(short(head));
      }
      // options are laid out like a compass rose (see .spa-rose4 / .spa-rose8)
      var order = eight ? [7, 0, 1, 6, 2, 5, 4, 3] : [0, 6, 2, 4];
      var options = order.map(function (i8) { return eight ? t(AB8[i8]) : t(CAP4[i8 / 2]); });
      return {
        q: t('You face {dir}.', { dir: dirName(start) }) + '\n' + parts.join(' ') + '\n' + t('Which way do you face now?'),
        options: options, a: order.indexOf(head / 45), layout: eight ? 'grid.spa-rose8' : 'grid.spa-rose4',
        steps: [trail.join(' \u2192 ')]
      };
    }
  });

  function place(dx, dy) {
    if (!dx && !dy) return t('Back at the start');
    var parts = [];
    if (dx) parts.push(t(dx > 0 ? '{n} east' : '{n} west', { n: Math.abs(dx) }));
    if (dy) parts.push(t(dy > 0 ? '{n} north' : '{n} south', { n: Math.abs(dy) }));
    return parts.join(', ');
  }
  function walkLegs(L) { return L <= 1 ? 3 : L === 2 ? 4 : L === 3 ? 3 : L === 4 ? 4 : 4 + grow(L, 5, 2, 5); }

  def('walk', {
    group: 'spdir', name: 'Walk the blocks', desc: 'Follow the walk in your head and say where you end up', icon: 'N3',
    engine: 'items', ask: 'spa-pick', layout: 'grid', unlock: un('compass', 3), lesson: 'spa-compass',
    how: 'Picture the walk on a street grid. Keep track of how far east or west and how far north or south you are from the start.',
    n: function (L) { return L <= 2 ? 8 : 6; },
    time: function (L) {
      var base = 5 + 2.2 * walkLegs(L);
      return L <= 15 ? base : Math.max(12, base * Math.pow(0.985, L - 15));
    },
    gen: function (L, r) {
      var legs = walkLegs(L), maxD = L <= 4 ? 4 : 6;
      var VX = [0, 1, 0, -1], VY = [1, 0, -1, 0];              // north, east, south, west
      var x = 0, y = 0, parts = [], trail = [], lead = '', i, dir, dist;
      if (L <= 2) {
        var prev = -1;
        for (i = 0; i < legs; i++) {
          do { dir = r.int(0, 3); } while (dir === prev);
          prev = dir; dist = r.int(1, maxD);
          x += VX[dir] * dist; y += VY[dir] * dist;
          parts.push(nbsp(t(dist === 1 ? 'Walk {n} block {dir}.' : 'Walk {n} blocks {dir}.', { n: dist, dir: t(D4[dir]) })));
          trail.push(t(D4[dir]) + ' ' + dist);
        }
      } else {
        dir = L <= 4 ? 0 : r.int(0, 3);
        lead = t('You face {dir}.', { dir: t(D4[dir]) }) + '\n';
        for (i = 0; i < legs; i++) {
          if (i) {
            var turn = L >= 6 && r.chance(0.15) ? 2 : r.chance(0.5) ? 1 : 3;
            dir = (dir + turn) % 4;
            parts.push(nbsp(turn === 1 ? t('Turn right.') : turn === 3 ? t('Turn left.') : t('Turn around.')));
          }
          dist = r.int(1, maxD);
          x += VX[dir] * dist; y += VY[dir] * dist;
          parts.push(nbsp(t(dist === 1 ? 'Walk {n} block.' : 'Walk {n} blocks.', { n: dist })));
          trail.push(t(D4[dir]) + ' ' + dist);
        }
      }
      var right = place(x, y), labels = [right];
      var cand = r.shuffle([[-x, y], [x, -y], [y, x], [-x, -y], [x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1], [y, -x], [x + 1, y - 1], [x - 1, y + 1]]);
      for (i = 0; i < cand.length && labels.length < 4; i++) {
        var lab = place(cand[i][0], cand[i][1]);
        if (labels.indexOf(lab) < 0) labels.push(lab);
      }
      var options = r.shuffle(labels);
      return { q: lead + parts.join(' ') + '\n' + t('Where are you from the start?'), options: options, a: options.indexOf(right), steps: [trail.join(' \u2192 ')] };
    }
  });

  // ══ Left or right from where the arrow stands ══════════════════════════
  var MARKS = ['dot', 'square', 'triangle', 'diamond'];
  def('viewpoint', {
    group: 'spdir', name: 'Left or right?', desc: 'See the map through the eyes of the arrow', icon: 'L\u00B7R',
    engine: 'choice', layout: 'grid', unlock: un('compass', 2),
    how: 'You are the arrow, looking where it points. Judge left and right from its point of view, not from yours.',
    n: 14,
    time: function (L) { return pace(L, [3, 4, 4.5, 5, 5.5, 6, 6, 6.5, 6.5, 7], 2.5); },
    renderQ: draw('sceneQ'),
    gen: function (L, r) {
      var four = L >= 4;
      var unit = L <= 1 ? 90 : L === 2 ? 45 : L === 3 ? 30 : L === 4 ? 90 : L === 5 ? 45 : 15;
      var count = L <= 5 ? 1 : Math.min(4, 2 + grow(L, 9, 4, 2));
      var margin = Math.max(12, 28 - L);
      var hd, you, marks, i, j;
      for (var attempt = 0; attempt < 200; attempt++) {
        hd = r.int(0, 360 / unit - 1) * unit;
        you = [r.int(38, 62), r.int(38, 62)];
        var shapes = count === 1 ? ['dot'] : r.shuffle(MARKS).slice(0, count), ok = true;
        marks = [];
        for (i = 0; i < count && ok; i++) {
          var rel;                                    // bearing from the arrow's nose, clockwise
          if (i) rel = r.int(0, 359);
          else if (four) rel = r.int(0, 3) * 90 + r.int(margin, 90 - margin);
          else rel = (r.chance(0.5) ? 1 : -1) * r.int(margin, 180 - margin);
          var dist = r.int(22, 42), b = (hd + rel) * Math.PI / 180;
          var x = Math.round(you[0] + dist * Math.sin(b)), y = Math.round(you[1] - dist * Math.cos(b));
          if (x < 8 || x > 92 || y < 8 || y > 92) ok = false;
          for (j = 0; j < marks.length; j++) if (Math.abs(marks[j].x - x) + Math.abs(marks[j].y - y) < 22) ok = false;
          marks.push({ s: shapes[i], x: x, y: y });
        }
        if (ok) break;
        marks = null;
      }
      if (!marks) { hd = 90; you = [50, 50]; marks = [{ s: 'dot', x: 60, y: 22 }]; }
      var vx = marks[0].x - you[0], vy = marks[0].y - you[1], rad = hd * Math.PI / 180;
      var ahead = vx * Math.sin(rad) - vy * Math.cos(rad) > 0, right = vx * Math.cos(rad) + vy * Math.sin(rad) > 0;
      var name = t(marks[0].s);
      return {
        hd: hd, you: you, marks: marks, ask: 0,
        options: four ? [t('Ahead, left'), t('Ahead, right'), t('Behind, left'), t('Behind, right')] : [t('Left'), t('Right')],
        a: four ? (ahead ? 0 : 2) + (right ? 1 : 0) : (right ? 1 : 0),
        note: four ? t('You are the arrow. Where is the {shape}?', { shape: name }) : t('You are the arrow. Is the {shape} on your left or right?', { shape: name })
      };
    }
  });

  // ══ Reading a route ════════════════════════════════════════════════════
  def('route-turns', {
    group: 'spdir', name: 'Read the route', desc: 'Call the turns along a route, whichever way it runs', icon: 'LRL',
    engine: 'items', ask: 'spa-pick', layout: 'grid.spa-seq', unlock: un('viewpoint', 3),
    how: 'Travel the route from the circle to the arrowhead. At each corner, is it a left or a right turn for the traveller?',
    n: 8,
    time: function (L) { var k = Math.min(9, L + 1); return L <= 8 ? 3 + 1.4 * k : Math.max(7, 15.6 * Math.pow(0.985, L - 8)); },
    renderQ: draw('routeQ'), reveal: draw('routeReveal'),
    gen: function (L, r) {
      var k = Math.min(9, L + 1);
      var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];              // up, right, down, left on screen
      var pts = null, seq = '', i;
      for (var attempt = 0; attempt < 400 && !pts; attempt++) {
        var dir = r.int(0, 3), x = 0, y = 0, p = [[0, 0]], seen = { '0,0': 1 }, s = '', ok = true;
        var x0 = 0, x1 = 0, y0 = 0, y1 = 0;
        for (var leg = 0; leg <= k && ok; leg++) {
          if (leg) { var rt = r.chance(0.5); dir = (dir + (rt ? 1 : 3)) % 4; s += rt ? 'R' : 'L'; }
          var len = r.int(1, k <= 4 ? 3 : 2);
          for (var u = 0; u < len; u++) {
            x += DX[dir]; y += DY[dir];
            if (seen[x + ',' + y]) { ok = false; break; }
            seen[x + ',' + y] = 1;
          }
          p.push([x, y]);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        if (!ok || x1 - x0 > 7 || y1 - y0 > 7) continue;
        pts = p.map(function (c) { return [c[0] - x0, c[1] - y0]; }); seq = s;
      }
      if (!pts) {                                              // a plain staircase always fits
        var px = 0, py = Math.ceil((k + 1) / 2);
        pts = [[px, py]]; seq = '';
        for (i = 0; i <= k; i++) {
          if (i % 2) px += 1; else py -= 1;
          pts.push([px, py]);
          if (i) seq += i % 2 ? 'R' : 'L';
        }
      }
      function flipAt(str, j) { return str.slice(0, j) + (str[j] === 'L' ? 'R' : 'L') + str.slice(j + 1); }
      var all = '', wrong = [], seenO = {};
      seenO[seq] = 1;
      for (i = 0; i < seq.length; i++) all += seq[i] === 'L' ? 'R' : 'L';
      var tries = [all, seq.split('').reverse().join('')];
      for (i = 0; i < seq.length; i++) tries.push(flipAt(seq, i));
      for (i = 0; i + 1 < seq.length; i++) tries.push(flipAt(flipAt(seq, i), i + 1));
      r.shuffle(tries).forEach(function (o) { if (wrong.length < 3 && !seenO[o]) { seenO[o] = 1; wrong.push(o); } });
      var a = r.int(0, wrong.length);
      wrong.splice(a, 0, seq);
      return {
        // short routes read best letter by letter, long ones in groups of three
        pts: pts, turns: seq, a: a,
        options: wrong.map(function (o) { return o.length <= 5 ? o.split('').join(' ') : o.replace(/(...)(?=.)/g, '$1 '); }),
        note: 'which turns, in order? L = left, R = right'
      };
    }
  });

  // ══ Path memory ════════════════════════════════════════════════════════
  S.pathOn = function (r, n, len) {
    for (var attempt = 0; attempt < 300; attempt++) {
      var x = r.int(0, n - 1), y = r.int(0, n - 1), seen = {}, out = [y * n + x];
      seen[out[0]] = 1;
      while (out.length < len) {
        var opts = [];
        for (var d = 0; d < 4; d++) {
          var nx = x + STEP4[d][0], ny = y + STEP4[d][1];
          if (nx >= 0 && nx < n && ny >= 0 && ny < n && !seen[ny * n + nx]) opts.push([nx, ny]);
        }
        if (!opts.length) break;
        var c = r.pick(opts);
        x = c[0]; y = c[1]; out.push(y * n + x); seen[y * n + x] = 1;
      }
      if (out.length === len) return out;
    }
    var snake = [];
    for (var i = 0; i < len; i++) { var row = Math.floor(i / n); snake.push(row * n + (row % 2 ? n - 1 - (i % n) : i % n)); }
    return snake;
  };
  S.tfCell = function (tf, n, i) {
    var x = i % n, y = Math.floor(i / n), e = n - 1;
    if (tf === 'mh') return y * n + (e - x);
    if (tf === 'mv') return (e - y) * n + x;
    if (tf === 'r180') return (e - y) * n + (e - x);
    if (tf === 'r90') return x * n + (e - y);              // quarter turn clockwise
    if (tf === 'l90') return (e - x) * n + y;
    return i;
  };
  function pathLen(L) {
    var n = L <= 1 ? 3 : L <= 3 ? 4 : L <= 8 ? 5 : 6;
    return { n: n, len: Math.min(Math.floor(n * n * 0.6), L + 3) };
  }

  def('path-recall', {
    group: 'spdir', name: 'Path memory', desc: 'Watch a path light up, then draw it back', icon: '\u21B3',
    engine: 'items', ask: 'spa-path',
    how: 'Watch the path being drawn. When it disappears, tap its squares in the same order.',
    n: 6,
    time: function (L) {
      var len = pathLen(L).len, base = 2 + 0.7 * len;
      return L <= 18 ? base : Math.max(8, base * Math.pow(0.985, L - 18));
    },
    gen: function (L, r) {
      var d = pathLen(L), n = d.n;
      var path = S.pathOn(r, n, d.len);
      var tfs = L < 5 ? ['none'] : L < 7 ? ['none', 'mh'] : L < 9 ? ['none', 'mh', 'mv', 'r180'] : ['none', 'mh', 'mv', 'r180', 'r90', 'l90'];
      var tf = r.pick(tfs);
      if (tf !== 'none' && r.chance(0.3)) tf = 'none';
      return {
        n: n, path: path, tf: tf, ans: path.map(function (i) { return S.tfCell(tf, n, i); }),
        stepMs: Math.round(Math.max(170, 480 - 12 * L))
      };
    }
  });

  // ══ Mirrored clock ═════════════════════════════════════════════════════
  // where a hand that really points at `ang` (degrees clockwise from 12) is drawn
  S.shownAngle = function (tf, ang) {
    var a = ang;
    if (tf === 'mirror') a = -ang;
    else if (tf === 'water') a = 180 - ang;
    else if (tf === 'flip') a = ang + 180;
    else if (tf === 'cw') a = ang + 90;
    else if (tf === 'ccw') a = ang - 90;
    else if (tf === 'mirror-cw') a = 90 - ang;
    return wrap(a);
  };
  function clockText(mins) { var hh = Math.floor(mins / 60) % 12; return (hh === 0 ? 12 : hh) + ':' + ('0' + (mins % 60)).slice(-2); }
  var CLOCK_NOTE = {
    mirror: 'seen in a mirror: what is the real time?',
    flip: 'hanging upside down: what is the real time?',
    water: 'reflected in water: what is the real time?',
    cw: 'turned a quarter right: what is the real time?',
    ccw: 'turned a quarter left: what is the real time?',
    'mirror-cw': 'mirrored, then a quarter right: the real time?'
  };

  def('mirror-clock', {
    group: 'spdir', name: 'Mirror clock', desc: 'Read a clock that is mirrored, upside down or turned', icon: '9:15',
    engine: 'numeric', unlock: un('symmetry', 2), lesson: 'spa-clock',
    how: 'The clock is seen in a mirror, upside down or turned on its side. Work out the real time and type it with the colon, like 9:40.',
    n: 8,
    time: function (L) { return pace(L, [7, 8, 9, 10, 12, 12, 13, 13, 14, 14, 15], 7); },
    renderQ: draw('clockQ'),
    check: function (p, input) {
      // a dial does not tell morning from evening: 0:30 for 12:30 and 21:40 for 9:40 are the same reading
      var ok = MR.num.check(p, input) || MR.num.check({ fmt: 'time', a: (p.a + 720) % 1440 }, input);
      if (!ok && MR.spa.draw) MR.spa.draw.clockReveal(p);
      return ok;
    },
    gen: function (L, r) {
      var step = L <= 1 ? 15 : L <= 9 ? 5 : 1;       // to the minute only once every kind of view is familiar
      var dial = L <= 2 ? 'num' : L <= 10 ? 'marks' : 'bare';
      var tfs = L <= 3 ? ['mirror'] : L <= 5 ? ['mirror', 'flip'] : L <= 6 ? ['mirror', 'flip', 'water']
        : L <= 8 ? ['mirror', 'flip', 'water', 'cw', 'ccw'] : ['mirror', 'flip', 'water', 'cw', 'ccw', 'mirror-cw'];
      var tf = r.pick(tfs), hh, mm, H, M, shown;
      do {
        hh = r.int(1, 12); mm = r.int(0, 60 / step - 1) * step;
        H = 30 * (hh % 12) + mm / 2; M = 6 * mm;
        shown = [S.shownAngle(tf, H), S.shownAngle(tf, M)];
      } while (shown[0] === H && shown[1] === M);
      var a = hh * 60 + mm, steps = null;
      if (tf === 'mirror') {
        var ap = (720 - (a % 720)) % 720;                 // what the mirror image seems to say
        steps = [t('The mirror reads {t}', { t: clockText(ap) }),
          '11:60 ' + MR.MINUS + ' ' + Math.floor(ap / 60) + ':' + ('0' + (ap % 60)).slice(-2) + ' = ' + clockText(a)];
        if (ap % 60 === 0) steps[1] = '12:00 ' + MR.MINUS + ' ' + clockText(ap) + ' = ' + clockText(a);
      }
      return { q: t('What time is it really?'), note: CLOCK_NOTE[tf], a: a, fmt: 'time', tf: tf, dial: dial, fine: step === 1, shown: shown, steps: steps };
    }
  });

  // ══ Lessons ════════════════════════════════════════════════════════════
  var LG = 'Spatial', lesson = MR.registerLesson;
  lesson({ id: 'spa-rotate', group: LG, title: 'Turning shapes in your head', sub: 'Anchor on one feature', body: [
    'Do not try to spin the whole shape at once. Pick one clear feature, like the longest arm, and turn just that until it lines up with the other picture.',
    'Then check one more part: on which side does the short piece stick out? The same side means the same shape. The opposite side means a mirror image.',
    { tip: 'A mirror image can never be turned into the original, however you rotate it on the page. Think of your left and right hands.' }
  ] });
  lesson({ id: 'spa-cubes', group: LG, title: 'Counting stacked cubes', sub: 'Count columns, not faces', body: [
    'Every cube you can see on top is sitting on a full column of cubes. So do not count the faces you see. Read the height of each column and add the heights.',
    { ex: ['back row: 3 + 2 + 1', 'front row: 2 + 1 + 0', '6 + 3 = 9 cubes'] },
    { tip: 'Or go floor by floor: count the ground layer, then the next one up. Use whichever feels easier, and the other as a check.' }
  ] });
  lesson({ id: 'spa-clock', group: LG, title: 'Reading a mirrored clock', sub: 'Take it away from 12:00', body: [
    'In a mirror, left and right swap, so the hands show the mirror-image time. Read the clock as if it were normal, then take that away from 12:00.',
    { ex: ['the mirror reads 2:20', '11:60 \u2212 2:20 = 9:40'] },
    'Writing 12:00 as 11:60 makes it easy: hours from 11, minutes from 60.',
    { tip: 'An upside-down clock is different: every hand points the opposite way. Picture each hand swung half a turn, then read it.' }
  ] });
  lesson({ id: 'spa-compass', group: LG, title: 'Keeping your bearings', sub: 'Count quarter turns', body: [
    'Going clockwise, the compass reads north, east, south, west. A right turn moves you one step along that list, a left turn one step back, and turning around is two steps.',
    'So you do not have to picture every turn. Keep a running count instead.',
    { ex: ['face north', 'right (+1), around (+2), left (\u22121)', 'net +2: you face south'] },
    { tip: 'Degrees add up the same way: right is plus, left is minus, and 360\u00B0 brings you back to where you started.' }
  ] });
  lesson({ id: 'spa-fold', group: LG, title: 'Unfolding in your head', sub: 'Undo one fold at a time', body: [
    'Work backwards. Start with the hole in the folded packet and undo the last fold first.',
    'Each time you open a fold, every hole gets a twin on the other side of the crease, the same distance from it. One fold gives 2 holes, two folds give 4, three give 8.',
    { tip: 'Quick check before anything else: count the holes. Wrong answers often have the wrong number.' }
  ] });
})(typeof window !== 'undefined' ? window : globalThis);
