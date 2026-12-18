/* Spatial: every generated problem is solved again here from the data the
 * player is shown, with code that shares nothing with the generators.
 * Shapes are turned and mirrored afresh, paper is folded and punched square
 * by square, turns and walks are replayed from the instructions' own words,
 * and clock hands are read back through the view the player is told about. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp, LEVELS } = require('./helpers');

const MR = loadApp();
const sk = function (id) { const s = MR.skills[id]; assert.ok(s, 'skill ' + id + ' is registered'); return s; };
const isInt = Number.isInteger;
const sorted = function (list) { return list.slice().sort(function (a, b) { return a - b; }); };
const gcd = function (a, b) { while (b) { const r = a % b; a = b; b = r; } return a; };

const SKILLS = {
  'rot-2d': ['items', 'spa-rot'], 'rot-match': ['items', 'spa-pick'], 'rot-3d': ['items', 'spa-rot'],
  symmetry: ['items', 'spa-sym'], cubes: ['numeric'], 'fold-punch': ['items', 'spa-pick'],
  compass: ['items', 'spa-pick'], walk: ['items', 'spa-pick'], viewpoint: ['choice'],
  'route-turns': ['items', 'spa-pick'], 'path-recall': ['items', 'spa-path'], 'mirror-clock': ['numeric']
};

// seeds per level: levels 1–12 get the close look, the rest of LEVELS a lighter one
const LOW = 100, HIGH = 16, CLOSE = 12;

// only numbers, strings, booleans, null, arrays and plain objects (the problem crosses JSON on its way to the page)
function jsonable(v, where) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
  if (typeof v === 'number') { assert.ok(Number.isFinite(v), where + ' is a finite number'); return; }
  if (Array.isArray(v)) { v.forEach(function (x, i) { jsonable(x, where + '[' + i + ']'); }); return; }
  assert.strictEqual(Object.prototype.toString.call(v), '[object Object]', where + ' is plain data, got ' + typeof v);
  Object.keys(v).forEach(function (k) { jsonable(v[k], where + '.' + k); });
}

// run fn(problem, level, seed) over every test level; a failure names the level and seed
function sweep(id, fn, high) {
  const s = sk(id);
  LEVELS.forEach(function (L) {
    const seeds = L <= CLOSE ? LOW : high || HIGH;
    for (let k = 0; k < seeds; k++) {
      const seed = (MR.hash(id) ^ (L * 7919 + k * 104729)) >>> 0;
      try {
        const raw = s.gen(L, MR.rng(seed));
        jsonable(raw, 'problem');
        fn(JSON.parse(JSON.stringify(raw)), L, seed);
      } catch (e) {
        e.message = id + ' L' + L + ' seed ' + seed + ': ' + e.message;
        throw e;
      }
    }
  });
}

/* The difficulty ladder of one exercise: a number per level for each named
 * parameter (size, count, steps…). Nothing may shrink as the level rises,
 * except for the dips listed by the caller, and those only at a level where
 * another parameter steps up (a harder kind of task arriving in a shorter form).
 * mode 'same': every problem of a level agrees.
 * mode 'max' / 'min' / 'mean': the extreme or the average seen. These are
 * random, so the levels above CLOSE, which get few seeds, are pooled into one,
 * and an average may wobble by a tenth before it counts as shrinking. */
function ladder() {
  const exact = new Map(), spread = new Map(), averaged = {};
  function row(map, key) { if (!map.has(key)) map.set(key, {}); return map.get(key); }
  return {
    note: function (L, name, v, mode) {
      if (!mode || mode === 'same') {
        const r = row(exact, L);
        if (name in r) assert.strictEqual(v, r[name], name + ' is the same for every problem of a level'); else r[name] = v;
        return;
      }
      const r = row(spread, Math.min(L, CLOSE + 1));
      if (mode === 'mean') { averaged[name] = 1; r[name] = r[name] || [0, 0]; r[name][0] += v; r[name][1]++; }
      else r[name] = !(name in r) ? v : mode === 'max' ? Math.max(r[name], v) : Math.min(r[name], v);
    },
    check: function (id, dips) {
      dips = dips || [];
      let prev = null;
      LEVELS.forEach(function (L) {
        const now = Object.assign({}, exact.get(L), spread.get(Math.min(L, CLOSE + 1)));
        const names = Object.keys(now);
        names.forEach(function (n) { if (averaged[n]) now[n] = now[n][0] / now[n][1]; });
        if (prev) {
          const rises = names.filter(function (n) { return now[n] > prev[n] * (averaged[n] ? 1.1 : 1); });
          names.forEach(function (n) {
            if (now[n] >= prev[n] * (averaged[n] ? 0.9 : 1)) return;
            const what = id + ': ' + n + ' drops from ' + prev[n] + ' to ' + now[n] + ' at level ' + L;
            assert.ok(dips.indexOf(n + '@' + L) >= 0, what);
            assert.ok(rises.length > 0, what + ' with nothing else stepping up');
          });
        }
        prev = now;
      });
    }
  };
}

// ── flat shapes: lists of [x, y] squares ────────────────────────────────
function key2(cells) {
  const mx = Math.min.apply(null, cells.map(function (c) { return c[0]; })), my = Math.min.apply(null, cells.map(function (c) { return c[1]; }));
  return cells.map(function (c) { return (c[0] - mx) + ',' + (c[1] - my); }).sort().join(' ');
}
const flipped = function (cells) { return cells.map(function (c) { return [-c[0], c[1]]; }); };
// the shape after 0, 1, 2 and 3 quarter turns (wherever it ends up on the page)
function quarters(cells) {
  const out = [];
  let cur = cells;
  for (let i = 0; i < 4; i++) { out.push(key2(cur)); cur = cur.map(function (c) { return [-c[1], c[0]]; }); }
  return out;
}
const overlap = function (a, b) { return a.some(function (k) { return b.indexOf(k) >= 0; }); };
// one piece: every cell can be reached from the first through shared sides
function onePiece(cells) {
  const left = new Set(cells.map(String)), todo = [cells[0]];
  left.delete(String(cells[0]));
  while (todo.length) {
    const c = todo.pop();
    for (let d = 0; d < c.length; d++) {
      [-1, 1].forEach(function (s) {
        const nb = c.slice(); nb[d] += s;
        if (left.delete(String(nb))) todo.push(nb);
      });
    }
  }
  return left.size === 0;
}
function flatShape(cells, what) {
  assert.ok(Array.isArray(cells) && cells.length >= 4, what + ' has at least four squares');
  cells.forEach(function (c) { assert.ok(c.length === 2 && isInt(c[0]) && isInt(c[1]), what + ' is made of whole squares'); });
  assert.strictEqual(new Set(cells.map(String)).size, cells.length, what + ' lists no square twice');
  assert.ok(onePiece(cells), what + ' is one piece');
  // the drawing centres the shape assuming it sits against both axes
  assert.strictEqual(Math.min.apply(null, cells.map(function (c) { return c[0]; })), 0, what + ' starts at x = 0');
  assert.strictEqual(Math.min.apply(null, cells.map(function (c) { return c[1]; })), 0, what + ' starts at y = 0');
}
// what the player sees: square centres about the middle of the shape, tilted `deg` clockwise
function drawn(cells, deg) {
  let cx = 0, cy = 0;
  cells.forEach(function (c) { cx += c[0] / cells.length; cy += c[1] / cells.length; });
  const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  return cells.map(function (c) { const x = c[0] - cx, y = c[1] - cy; return [x * cs - y * sn, x * sn + y * cs]; });
}
function samePicture(A, B) {
  return A.length === B.length && A.every(function (p) {
    return B.some(function (q) { return Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6; });
  });
}
const tiltRank = function (turn) { return turn % 45 ? 2 : turn % 90 ? 1 : 0; };
function tiltOk(turn) { assert.ok(isInt(turn) && turn >= 0 && turn < 90 && turn % 15 === 0, 'tilt ' + turn + ' is a step of 15 degrees below a quarter turn'); }

// ── block figures: lists of [x, y, z] unit cubes ────────────────────────
// the 24 ways to turn a cube: the axes swapped and reversed, without mirroring (determinant +1)
const TURNS3 = (function () {
  const out = [];
  [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]].forEach(function (perm, i) {
    const swap = i < 3 ? 1 : -1;                        // the last three exchange two axes: a mirror on their own
    for (let bits = 0; bits < 8; bits++) {
      const s = [bits & 1 ? -1 : 1, bits & 2 ? -1 : 1, bits & 4 ? -1 : 1];
      if (swap * s[0] * s[1] * s[2] === 1) out.push(function (c) { return [s[0] * c[perm[0]], s[1] * c[perm[1]], s[2] * c[perm[2]]]; });
    }
  });
  return out;
})();
function key3(cubes) {
  const m = [0, 1, 2].map(function (i) { return Math.min.apply(null, cubes.map(function (c) { return c[i]; })); });
  return cubes.map(function (c) { return (c[0] - m[0]) + ',' + (c[1] - m[1]) + ',' + (c[2] - m[2]); }).sort().join(' ');
}
const turns3 = function (cubes) { return new Set(TURNS3.map(function (f) { return key3(cubes.map(f)); })); };
const mirrored3 = function (cubes) { return cubes.map(function (c) { return [c[0], c[1], -c[2]]; }); };
function blockFigure(cubes, what) {
  assert.ok(Array.isArray(cubes) && cubes.length >= 4, what + ' has at least four cubes');
  cubes.forEach(function (c) { assert.ok(c.length === 3 && c.every(isInt), what + ' is made of whole cubes'); });
  assert.strictEqual(new Set(cubes.map(String)).size, cubes.length, what + ' lists no cube twice');
  assert.ok(onePiece(cubes), what + ' is one piece');
}
/* The block drawings look along (1, 1, 1): the viewer is out past the corner
 * where x, y and z are all large. Every cube outline then falls on one grid
 * of triangles, each face covering two of them, so half a face is either
 * seen whole or not at all and one sight line from its middle settles it.
 * Returns how many halves (0, 1 or 2) of one face of cube c can be seen
 * (face 0: its +x side, 1: its +y side, 2: its top). */
function halvesSeen(cubes, c, face) {
  let clear = 0;
  [[2 / 3, 1 / 3], [1 / 3, 2 / 3]].forEach(function (mid) {
    const u = mid[0], v = mid[1];
    const pt = face === 0 ? [c[0] + 1, c[1] + u, c[2] + v] : face === 1 ? [c[0] + u, c[1] + 1, c[2] + v] : [c[0] + u, c[1] + v, c[2] + 1];
    // the sight line pt + t(1, 1, 1) is inside cube q while lo < t < hi
    const hit = cubes.some(function (q) {
      const lo = Math.max(q[0] - pt[0], q[1] - pt[1], q[2] - pt[2], 0);
      const hi = Math.min(q[0] + 1 - pt[0], q[1] + 1 - pt[1], q[2] + 1 - pt[2]);
      return hi - lo > 1e-9;
    });
    if (!hit) clear++;
  });
  return clear;
}
// a chain of cubes, bending at right angles: the length (in steps) of each straight arm
function armsOf(cubes) {
  const has = new Set(cubes.map(String));
  const next = function (c) {
    const out = [];
    for (let d = 0; d < 3; d++) [-1, 1].forEach(function (s) { const nb = c.slice(); nb[d] += s; if (has.has(String(nb))) out.push(nb); });
    return out;
  };
  const ends = cubes.filter(function (c) { return next(c).length === 1; });
  assert.strictEqual(ends.length, 2, 'the figure is a single chain with two ends');
  cubes.forEach(function (c) { assert.ok(next(c).length <= 2, 'no cube touches more than its two neighbours in the chain'); });
  const arms = [];
  let prev = null, cur = ends[0], dir = null;
  for (let i = 1; i < cubes.length; i++) {
    const nb = next(cur).filter(function (c) { return !prev || String(c) !== String(prev); });
    assert.strictEqual(nb.length, 1);
    const d = String([nb[0][0] - cur[0], nb[0][1] - cur[1], nb[0][2] - cur[2]]);
    if (d === dir) arms[arms.length - 1]++; else arms.push(1);
    dir = d; prev = cur; cur = nb[0];
  }
  return arms;
}

test('spatial: the twelve exercises are registered on the engines they are drawn by', function () {
  Object.keys(SKILLS).forEach(function (id) {
    const s = sk(id);
    assert.strictEqual(s.domain, 'spatial');
    assert.strictEqual(s.engine, SKILLS[id][0], id + ' engine');
    if (SKILLS[id][1]) assert.strictEqual(s.ask, SKILLS[id][1], id + ' ask');
    assert.strictEqual(typeof s.gen, 'function');
  });
  assert.strictEqual(MR.skillsIn('spatial').filter(function (s) { return !s.special && !s.hidden; }).length, Object.keys(SKILLS).length);
  assert.strictEqual(TURNS3.length, 24);
  assert.strictEqual(new Set(TURNS3.map(function (f) { return String(f([1, 2, 3])); })).size, 24);
});

test('spatial: every generator runs at any level, repeats itself for a seed and returns plain data', function () {
  Object.keys(SKILLS).forEach(function (id) {
    const s = sk(id);
    LEVELS.concat([1000, 12345, 1e6]).forEach(function (L) {
      for (let k = 0; k < 3; k++) {
        const seed = (MR.hash(id) + L * 31 + k) >>> 0;
        const a = s.gen(L, MR.rng(seed));
        jsonable(a, id + ' L' + L);
        assert.strictEqual(JSON.stringify(a), JSON.stringify(s.gen(L, MR.rng(seed))), id + ' L' + L + ': same seed, same problem');
      }
    });
  });
});

// ── rotation ────────────────────────────────────────────────────────────
test('rot-2d: "same" is a pure turn, "mirror" needs a flip, and no shape is its own mirror image', function () {
  const lad = ladder();
  sweep('rot-2d', function (p, L) {
    assert.strictEqual(p.kind, '2d');
    flatShape(p.a, 'first shape'); flatShape(p.b, 'second shape');
    assert.strictEqual(p.b.length, p.a.length);
    tiltOk(p.turn);
    const turned = quarters(p.a), mirrored = quarters(flipped(p.a)), kb = key2(p.b);
    assert.ok(!overlap(turned, mirrored), 'the shape can be turned onto its mirror image: no right answer');
    assert.ok(turned.indexOf(kb) >= 0 || mirrored.indexOf(kb) >= 0, 'second shape is neither the first turned nor its mirror image');
    assert.strictEqual(p.same, turned.indexOf(kb) >= 0, 'stated answer');
    assert.strictEqual(typeof p.same, 'boolean');
    assert.ok(!samePicture(drawn(p.a, 0), drawn(p.b, p.turn)), 'second picture is a plain copy of the first');
    lad.note(L, 'squares', p.a.length);
    lad.note(L, 'tilt', tiltRank(p.turn), 'max');
  });
  lad.check('rot-2d');
  // both answers come up
  [1, 6, 30].forEach(function (L) {
    let same = 0;
    for (let k = 0; k < 400; k++) if (sk('rot-2d').gen(L, MR.rng(k * 7 + L)).same) same++;
    assert.ok(same > 140 && same < 260, 'about half are "same" at L' + L + ': ' + same + '/400');
  });
});

test('rot-match: one option is the shape turned, three are mirror images, all four look different', function () {
  const lad = ladder();
  sweep('rot-match', function (p, L) {
    flatShape(p.target, 'target');
    assert.deepStrictEqual(p.options, ['A', 'B', 'C', 'D']);
    assert.strictEqual(p.cands.length, 4);
    const turned = quarters(p.target), mirrored = quarters(flipped(p.target));
    assert.ok(!overlap(turned, mirrored), 'the shape can be turned onto its mirror image: four right answers');
    const right = [], pics = [];
    let tilt = 0;
    p.cands.forEach(function (c, i) {
      flatShape(c.cells, 'option ' + i);
      tiltOk(c.turn);
      const k = key2(c.cells);
      assert.ok(turned.indexOf(k) >= 0 || mirrored.indexOf(k) >= 0, 'option ' + i + ' is neither the shape nor its mirror image');
      if (turned.indexOf(k) >= 0) right.push(i);
      pics.push(drawn(c.cells, c.turn));
      tilt = Math.max(tilt, tiltRank(c.turn));
    });
    assert.deepStrictEqual(right, [p.a], 'exactly one option is the shape itself, the marked one');
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(!samePicture(pics[i], pics[j]), 'options ' + i + ' and ' + j + ' look the same');
    assert.ok(!samePicture(pics[p.a], drawn(p.target, 0)), 'the match is a plain copy of the target');
    lad.note(L, 'squares', p.target.length);
    lad.note(L, 'tilt', tilt, 'max');
  });
  lad.check('rot-match');
});

test('rot-3d: the second figure is the first turned in space or its mirror image, never both', function () {
  const lad = ladder();
  sweep('rot-3d', function (p, L) {
    assert.strictEqual(p.kind, '3d');
    blockFigure(p.a, 'first figure'); blockFigure(p.b, 'second figure');
    assert.strictEqual(p.b.length, p.a.length);
    const turned = turns3(p.a), mirrored = turns3(mirrored3(p.a)), kb = key3(p.b);
    turned.forEach(function (k) { assert.ok(!mirrored.has(k), 'the figure can be turned onto its mirror image: no right answer'); });
    assert.ok(turned.has(kb) || mirrored.has(kb), 'second figure is neither the first turned nor its mirror image');
    assert.strictEqual(p.same, turned.has(kb), 'stated answer');
    assert.strictEqual(typeof p.same, 'boolean');
    assert.notStrictEqual(kb, key3(p.a), 'second drawing is a plain copy of the first');
    // nothing the answer hangs on is out of sight: every cube shows in both drawings
    [p.a, p.b].forEach(function (fig, f) {
      fig.forEach(function (c) {
        const seen = halvesSeen(fig, c, 0) + halvesSeen(fig, c, 1) + halvesSeen(fig, c, 2);
        assert.ok(seen > 0, 'cube ' + c + ' of figure ' + (f + 1) + ' is completely hidden');
      });
    });
    const arms = armsOf(p.a);
    assert.deepStrictEqual(sorted(armsOf(p.b)), sorted(arms), 'both figures have the same arms');
    lad.note(L, 'arms', arms.length);
    lad.note(L, 'shortest arm', Math.min.apply(null, arms), 'min');
    lad.note(L, 'longest arm', Math.max.apply(null, arms), 'max');
  });
  lad.check('rot-3d');
});

// ── symmetry ────────────────────────────────────────────────────────────
// what each symmetry does to a point measured from the middle of the board (x right, y down)
const REFLECT = {
  v: function (x, y) { return [-x, y]; },          // upright mirror line
  h: function (x, y) { return [x, -y]; },          // level mirror line
  d: function (x, y) { return [y, x]; },           // line from top left to bottom right
  a: function (x, y) { return [-y, -x]; },         // line from top right to bottom left
  r: function (x, y) { return [-x, -y]; }          // half turn
};
const AXES = ['v', 'h', 'd', 'a', 'r', 'q'];
function images(axis, n, i) {
  const mid = (n - 1) / 2, x = i % n - mid, y = Math.floor(i / n) - mid;
  return (axis === 'q' ? ['v', 'h', 'r'] : [axis]).map(function (k) {
    const im = REFLECT[k](x, y);
    return (im[1] + mid) * n + (im[0] + mid);
  });
}

test('symmetry: the expected squares are exactly the reflection of the shown ones', function () {
  const lad = ladder();
  sweep('symmetry', function (p, L) {
    const n = p.n;
    assert.ok(isInt(n) && n >= 4 && n <= 7, 'board of ' + n + ' fits a phone');
    assert.ok(AXES.indexOf(p.axis) >= 0, 'axis ' + p.axis);
    [p.given, p.ans].forEach(function (list) {
      list.forEach(function (i) { assert.ok(isInt(i) && i >= 0 && i < n * n, 'square ' + i + ' is on the board'); });
      assert.strictEqual(new Set(list).size, list.length, 'no square listed twice');
    });
    const shown = new Set(p.given), want = new Set();
    p.given.forEach(function (i) { images(p.axis, n, i).forEach(function (j) { if (!shown.has(j)) want.add(j); }); });
    assert.ok(want.size >= 1, 'something is left to fill in');
    assert.deepStrictEqual(sorted(p.ans), sorted(Array.from(want)), 'expected squares');
    // and with them in place the whole board has the symmetry
    const full = new Set(p.given.concat(p.ans));
    full.forEach(function (i) { images(p.axis, n, i).forEach(function (j) { assert.ok(full.has(j), 'finished board is not symmetric at ' + i); }); });
    assert.ok(full.size < n * n, 'the finished pattern is not just a full board');
    lad.note(L, 'board', n);
    lad.note(L, 'kinds of symmetry', AXES.indexOf(p.axis), 'max');
    lad.note(L, 'squares to fill', p.ans.length, 'mean');
  });
  lad.check('symmetry');
});

// ── counting cubes ──────────────────────────────────────────────────────
/* What a stack looks like on the page. A triangle of the drawing's grid (see
 * halvesSeen) is named by the sight line through its middle, which is fixed by
 * x - z and y - z, here in thirds. The two triangles of the top (T), the +x
 * side (R) and the +y side (L) of the unit cube at (x, y, z): */
function cubeTriangles(x, y, z) {
  const a = 3 * (x - z), b = 3 * (y - z);
  return {
    T: [(a - 1) + ',' + (b - 2), (a - 2) + ',' + (b - 1)],
    R: [(a + 2) + ',' + (b + 1), (a + 1) + ',' + (b - 1)],
    L: [(a + 1) + ',' + (b + 2), (a - 1) + ',' + (b + 1)]
  };
}
// everything a stack of h cubes on floor square (x, y) could show, as [triangle, kind]; bare floor shows as F
function stackFaces(x, y, h) {
  const out = cubeTriangles(x, y, h - 1).T.map(function (k) { return [k, h ? 'T' : 'F']; });
  for (let z = 0; z < h; z++) {
    const t = cubeTriangles(x, y, z);
    t.R.forEach(function (k) { out.push([k, 'R']); });
    t.L.forEach(function (k) { out.push([k, 'L']); });
  }
  return out;
}
// floor squares, nearest the viewer first: a stack can only be hidden by stacks earlier in this list
function nearestFirst(w, d) {
  const out = [];
  for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) out.push([x, y]);
  return out.sort(function (p, q) { return (q[0] + q[1]) - (p[0] + p[1]); });
}
// the drawing: for each triangle, the kind of face that shows there and the floor square whose stack shows it
function stackPicture(hm) {
  const kind = new Map(), owner = new Map();
  nearestFirst(hm[0].length, hm.length).forEach(function (c) {
    stackFaces(c[0], c[1], hm[c[1]][c[0]]).forEach(function (f) {
      if (!kind.has(f[0])) { kind.set(f[0], f[1]); owner.set(f[0], c[0] + ',' + c[1]); }
    });
  });
  return { kind: kind, owner: owner };
}
/* "Nothing is hidden unless it has to be there": is there a way to stack fewer
 * than `limit` cubes on the same floor that draws exactly the same picture?
 * Returns the cube count of the first one found, or null when there is none
 * (the search is exhaustive). Stacks are tried nearest first, so whatever a
 * stack shows is final the moment it is placed. */
function smallerStack(hm, limit) {
  const w = hm[0].length, d = hm.length, target = stackPicture(hm).kind, squares = nearestFirst(w, d);
  // a taller stack than this would stick out above the picture
  const tallest = Math.max.apply(null, hm.map(function (row) { return Math.max.apply(null, row); })) + Math.max(w, d) - 1;
  // the triangles of the picture each square could ever show, and how many squares are still to come for each
  const waiting = new Map();
  const reach = squares.map(function (c) {
    const set = new Set();
    stackFaces(c[0], c[1], tallest).forEach(function (f) { if (target.has(f[0])) set.add(f[0]); });
    for (let h = 0; h < tallest; h++) cubeTriangles(c[0], c[1], h - 1).T.forEach(function (k) { if (target.has(k)) set.add(k); });
    set.forEach(function (k) { waiting.set(k, (waiting.get(k) || 0) + 1); });
    return Array.from(set);
  });
  const shown = new Set();
  let found = null;
  (function place(i, sum) {
    if (found !== null || sum >= limit) return;
    if (i === squares.length) { if (shown.size === target.size) found = sum; return; }
    for (let h = 0; h <= tallest && found === null; h++) {
      const mine = [];
      let ok = true;
      stackFaces(squares[i][0], squares[i][1], h).forEach(function (f) {
        if (!ok || shown.has(f[0])) return;
        if (target.get(f[0]) !== f[1]) { ok = false; return; }
        shown.add(f[0]); mine.push(f[0]);
      });
      if (ok) {
        // a triangle that no square further back can show must be showing by now
        reach[i].forEach(function (k) { waiting.set(k, waiting.get(k) - 1); if (!waiting.get(k) && !shown.has(k)) ok = false; });
        if (ok) place(i + 1, sum + h);
        reach[i].forEach(function (k) { waiting.set(k, waiting.get(k) + 1); });
      }
      mine.forEach(function (k) { shown.delete(k); });
    }
  })(0, 0);
  return found;
}

test('cubes: the answer is the number of cubes drawn, every one supported and none unknowable', function () {
  const lad = ladder(), s = sk('cubes');
  // the searcher itself: a cube standing right behind a taller stack need not be there; a staircase needs all of its cubes
  assert.strictEqual(smallerStack([[1, 0], [0, 2]], 3), 2);
  assert.strictEqual(smallerStack([[2, 1], [1, 1]], 5), null);
  assert.strictEqual(smallerStack([[2, 1], [1, 1]], 6), 5);
  sweep('cubes', function (p, L) {
    const hm = p.hm;
    assert.ok(Array.isArray(hm) && hm.length >= 1 && hm[0].length >= 1);
    let count = 0, tallest = 0;
    hm.forEach(function (row) {
      assert.strictEqual(row.length, hm[0].length, 'the floor is a rectangle');
      row.forEach(function (v) { assert.ok(isInt(v) && v >= 0, 'stack height ' + v); count += v; tallest = Math.max(tallest, v); });
    });
    assert.ok(count >= 3);
    assert.strictEqual(p.a, count, 'stated answer');
    // the cubes handed to the drawing: that many, inside the floor, each on the floor or on another cube
    const cubes = JSON.parse(JSON.stringify(MR.spa.cubeCells(hm))), has = new Set(cubes.map(String));
    assert.strictEqual(cubes.length, count);
    assert.strictEqual(has.size, count, 'no cube drawn twice');
    cubes.forEach(function (c) {
      assert.ok(c[0] >= 0 && c[0] < hm[0].length && c[1] >= 0 && c[1] < hm.length && c[2] >= 0, 'cube ' + c + ' is over the floor');
      assert.ok(c[2] === 0 || has.has(String([c[0], c[1], c[2] - 1])), 'cube ' + c + ' floats');
    });
    // each stack shows at least half of its top, or its height would be a guess
    const pic = stackPicture(hm);
    hm.forEach(function (row, y) {
      row.forEach(function (v, x) {
        if (!v) return;
        const seen = halvesSeen(cubes, [x, y, v - 1], 2);
        assert.ok(seen >= 1, 'the top of the stack at ' + x + ',' + y + ' is hidden');
        // (the picture worked out on the triangle grid agrees with the sight lines traced through the cubes)
        assert.strictEqual(cubeTriangles(x, y, v - 1).T.filter(function (k) { return pic.owner.get(k) === x + ',' + y; }).length, seen);
      });
    });
    // and no smaller stack draws the same picture: every cube counted has to be there
    assert.strictEqual(smallerStack(hm, count), null, 'the same picture can be drawn with fewer cubes');
    // typed answer
    assert.strictEqual(p.fmt || 'int', 'int');
    assert.strictEqual(MR.num.canon(p), String(count));
    assert.ok(s.check(p, String(count)), 'the right count is accepted');
    assert.ok(!s.check(p, String(count + 1)) && !s.check(p, String(count - 1)), 'a miscount is refused');
    // worked answer: the row sums add up to it
    const sum = /^([\d +]+) = (\d+)$/.exec(p.steps[1]);
    assert.ok(sum, 'worked answer "' + p.steps[1] + '"');
    assert.strictEqual(sum[1].split(' + ').reduce(function (t, v) { return t + Number(v); }, 0), count);
    assert.strictEqual(Number(sum[2]), count);
    lad.note(L, 'floor, short side', Math.min(hm.length, hm[0].length));
    lad.note(L, 'floor, long side', Math.max(hm.length, hm[0].length));
    lad.note(L, 'tallest stack', tallest, 'max');
    lad.note(L, 'cubes to count', count, 'mean');
  }, 8);                                            // this generator is slow, and its sizes stop growing at level 12
  lad.check('cubes');
});

// ── fold and punch ──────────────────────────────────────────────────────
/* Fold a g x g sheet as told ('L': the left half goes over onto the right,
 * 'R', 'T': the top half comes down onto the bottom, 'B'), punch through all
 * the layers, open it up. Returns the squares of the sheet that have a hole. */
function foldAndPunch(g, folds, punches) {
  const at = [];                                   // where each square of the sheet lies now
  for (let i = 0; i < g * g; i++) at.push([i % g, Math.floor(i / g)]);
  let x0 = 0, y0 = 0, x1 = g, y1 = g;              // the packet
  folds.forEach(function (f) {
    const side = f === 'L' || f === 'R' ? 0 : 1, lo = side ? y0 : x0, hi = side ? y1 : x1, mid = (lo + hi) / 2;
    assert.ok('LRTB'.indexOf(f) >= 0 && f.length === 1, 'fold ' + f);
    assert.ok(isInt(mid) && hi - lo >= 2, 'the packet folds in half along a grid line');
    const lowHalfMoves = f === 'L' || f === 'T';
    at.forEach(function (c) { if (lowHalfMoves ? c[side] < mid : c[side] >= mid) c[side] = 2 * mid - 1 - c[side]; });
    if (side) { if (lowHalfMoves) y0 = mid; else y1 = mid; } else if (lowHalfMoves) x0 = mid; else x1 = mid;
  });
  at.forEach(function (c) { assert.ok(c[0] >= x0 && c[0] < x1 && c[1] >= y0 && c[1] < y1); });
  const holes = [];
  at.forEach(function (c, i) { if (punches.indexOf(c[1] * g + c[0]) >= 0) holes.push(i); });
  return { holes: holes, packet: [x0, y0, x1, y1] };
}

test('fold-punch: folding, punching and opening the sheet gives the marked option and no other', function () {
  const lad = ladder();
  // the simulator itself, on a case small enough to do by hand
  assert.deepStrictEqual(foldAndPunch(4, ['L'], [6]).holes, [5, 6]);
  assert.deepStrictEqual(foldAndPunch(4, ['T', 'R'], [8]).holes, [4, 7, 8, 11]);
  sweep('fold-punch', function (p, L) {
    const g = p.g;
    assert.ok(g === 4 || g === 8, 'sheet of ' + g);
    assert.ok(p.folds.length >= 1 && p.punches.length >= 1);
    assert.strictEqual(new Set(p.punches).size, p.punches.length, 'no hole punched twice');
    const sim = foldAndPunch(g, p.folds, p.punches), box = sim.packet;
    p.punches.forEach(function (i) {
      assert.ok(isInt(i) && i % g >= box[0] && i % g < box[2] && Math.floor(i / g) >= box[1] && Math.floor(i / g) < box[3], 'punch ' + i + ' goes through the folded packet');
    });
    assert.strictEqual(sim.holes.length, p.punches.length * Math.pow(2, p.folds.length), 'one hole per punch per layer');
    assert.deepStrictEqual(p.options, ['A', 'B', 'C', 'D']);
    assert.strictEqual(p.opts.length, 4);
    p.opts.forEach(function (o, i) {
      assert.ok(o.length >= 1, 'option ' + i + ' has a hole');
      o.forEach(function (c) { assert.ok(isInt(c) && c >= 0 && c < g * g, 'option ' + i + ': hole on the sheet'); });
      assert.strictEqual(new Set(o).size, o.length, 'option ' + i + ' lists no hole twice');
    });
    const keys = p.opts.map(function (o) { return sorted(o).join(','); });
    assert.strictEqual(new Set(keys).size, 4, 'two options show the same sheet');
    assert.strictEqual(keys.indexOf(sim.holes.join(',')), p.a, 'the marked option is the opened sheet');
    // the packet keeps room to choose: folded down to two squares, every answer is the same few stripes
    const room = (box[2] - box[0]) * (box[3] - box[1]);
    assert.ok(room >= 4 && p.punches.length < room, 'the folded packet has ' + room + ' squares for ' + p.punches.length + ' holes');
    lad.note(L, 'sheet', g);
    // from level 10 a sheet has either a fourth fold or a fourth hole, so these are averages
    lad.note(L, 'folds', p.folds.length, 'mean');
    lad.note(L, 'punches', p.punches.length, 'mean');
  });
  lad.check('fold-punch');
});

// ── compass and walks ───────────────────────────────────────────────────
const NBSP = /\u00A0/g;
const BEARING = {
  north: 0, 'north-east': 45, east: 90, 'south-east': 135, south: 180, 'south-west': 225, west: 270, 'north-west': 315,
  n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315
};
function bearing(name) {
  const key = String(name).toLowerCase();
  assert.ok(Object.prototype.hasOwnProperty.call(BEARING, key), 'compass point "' + name + '"');
  return BEARING[key];
}
// "Turn right. Turn 135° left." -> the sentences, each matched in full
function sentences(line) {
  const plain = line.replace(NBSP, ' '), out = plain.match(/[^.]+\./g) || [];
  assert.strictEqual(out.map(function (s) { return s.trim(); }).join(' '), plain, 'instructions are whole sentences');
  return out.map(function (s) { return s.trim(); });
}
function turnOf(s) {
  if (s === 'Turn right.') return 90;
  if (s === 'Turn left.') return 270;
  if (s === 'Turn around.') return 180;
  const m = /^Turn (\d+)\u00B0 (right|left)\.$/.exec(s);
  return m ? (m[2] === 'right' ? Number(m[1]) : 360 - Number(m[1]) % 360) % 360 : null;
}

test('compass: replaying the turns from the start gives the marked heading', function () {
  const lad = ladder();
  sweep('compass', function (p, L) {
    const lines = p.q.split('\n');
    assert.strictEqual(lines.length, 3);
    const first = /^You face ([a-z-]+)\.$/.exec(lines[0]);
    assert.ok(first, 'opening line "' + lines[0] + '"');
    assert.strictEqual(lines[2], 'Which way do you face now?');
    const moves = sentences(lines[1]), trail = p.steps[0].split(' \u2192 ');
    let head = bearing(first[1]), degrees = 0;
    assert.strictEqual(trail.length, moves.length + 1);
    assert.strictEqual(bearing(trail[0]), head, 'the worked answer starts where the player starts');
    moves.forEach(function (s, i) {
      const d = turnOf(s);
      assert.ok(d !== null && d > 0 && d < 360, 'instruction "' + s + '"');
      if (/\d/.test(s)) degrees = 1;
      head = (head + d) % 360;
      assert.strictEqual(bearing(trail[i + 1]), head, 'worked answer after turn ' + (i + 1));
    });
    const points = p.options.map(bearing);
    assert.ok(points.length === 4 || points.length === 8);
    assert.deepStrictEqual(sorted(points), points.length === 4 ? [0, 90, 180, 270] : [0, 45, 90, 135, 180, 225, 270, 315], 'every compass point is offered once');
    assert.strictEqual(points[p.a], head, 'marked heading');
    assert.strictEqual(p.layout, 'grid.spa-rose' + points.length);
    lad.note(L, 'turns', moves.length);
    lad.note(L, 'compass points', points.length);
    lad.note(L, 'turns given in degrees', degrees);
  });
  lad.check('compass', ['turns@4']);                // degrees arrive at level 4, with one turn fewer
});

// "3 east, 2 north" -> [3, 2]
function placeOf(label) {
  if (label === 'Back at the start') return [0, 0];
  const at = [0, 0], used = [0, 0];
  label.split(', ').forEach(function (part) {
    const m = /^(\d+) (east|west|north|south)$/.exec(part);
    assert.ok(m && Number(m[1]) > 0, 'place "' + label + '"');
    const axis = m[2] === 'east' || m[2] === 'west' ? 0 : 1;
    assert.strictEqual(used[axis]++, 0, 'place "' + label + '" names each axis once');
    at[axis] = (m[2] === 'east' || m[2] === 'north' ? 1 : -1) * Number(m[1]);
  });
  return at;
}
const COMPASS_STEP = { north: [0, 1], east: [1, 0], south: [0, -1], west: [-1, 0] };
const CLOCKWISE = ['north', 'east', 'south', 'west'];

test('walk: replaying the walk from the start lands on the marked place', function () {
  const lad = ladder();
  sweep('walk', function (p, L) {
    const lines = p.q.split('\n');
    let facing = null;
    if (lines.length === 3) {
      const first = /^You face (north|east|south|west)\.$/.exec(lines.shift());
      assert.ok(first, 'opening line');
      facing = first[1];
    }
    assert.strictEqual(lines.length, 2);
    assert.strictEqual(lines[1], 'Where are you from the start?');
    const relative = facing ? 1 : 0, startsAnyWay = facing && facing !== 'north' ? 1 : 0;
    const trail = [];
    let x = 0, y = 0, longest = 0, expectWalk = true;
    sentences(lines[0]).forEach(function (s) {
      const turn = turnOf(s);
      if (turn !== null) {
        assert.ok(relative && !expectWalk && [90, 180, 270].indexOf(turn) >= 0, 'unexpected "' + s + '"');
        facing = CLOCKWISE[(CLOCKWISE.indexOf(facing) + turn / 90) % 4];
        expectWalk = true;
        return;
      }
      const m = relative ? /^Walk (\d+) (blocks?)\.$/.exec(s) : /^Walk (\d+) (blocks?) (north|east|south|west)\.$/.exec(s);
      assert.ok(m, 'instruction "' + s + '"');
      assert.ok(expectWalk || !relative, 'two walks in a row without a turn');
      const dist = Number(m[1]), dir = relative ? facing : m[3];
      assert.ok(dist >= 1);
      assert.strictEqual(m[2], dist === 1 ? 'block' : 'blocks');
      x += COMPASS_STEP[dir][0] * dist; y += COMPASS_STEP[dir][1] * dist;
      longest = Math.max(longest, dist);
      trail.push(dir + ' ' + dist);
      expectWalk = !relative;
    });
    assert.ok(!relative || !expectWalk, 'the walk ends with a turn');
    assert.strictEqual(p.steps[0], trail.join(' \u2192 '), 'worked answer');
    assert.strictEqual(p.options.length, 4);
    const places = p.options.map(function (o) { return String(placeOf(o)); });
    assert.strictEqual(new Set(places).size, 4, 'two options name the same place');
    assert.strictEqual(places.indexOf(String([x, y])), p.a, 'marked place');
    lad.note(L, 'legs', trail.length);
    lad.note(L, 'turns to keep track of', relative);
    lad.note(L, 'longest leg', longest, 'max');
    lad.note(L, 'starts facing any way', startsAnyWay, 'max');
  });
  lad.check('walk', ['legs@3']);                    // turns arrive at level 3, with one leg fewer
});

// ── left or right of the arrow ──────────────────────────────────────────
test('viewpoint: the asked mark really is on that side of the arrow, clear of the dividing lines', function () {
  const lad = ladder(), fine = {};
  sweep('viewpoint', function (p, L) {
    assert.ok(isInt(p.hd) && p.hd >= 0 && p.hd < 360, 'heading ' + p.hd);
    assert.ok(p.marks.length >= 1 && p.marks.length <= 4);
    assert.ok(isInt(p.ask) && p.ask >= 0 && p.ask < p.marks.length);
    const shapes = p.marks.map(function (m) { return m.s; }), mark = p.marks[p.ask];
    assert.strictEqual(new Set(shapes).size, shapes.length, 'two marks share a shape: which one is asked?');
    shapes.forEach(function (s) { assert.ok(['dot', 'square', 'triangle', 'diamond'].indexOf(s) >= 0, 'shape ' + s); });
    assert.ok(p.note.indexOf('the ' + mark.s) >= 0, 'the question names the ' + mark.s);
    [p.you].concat(p.marks.map(function (m) { return [m.x, m.y]; })).forEach(function (c) {
      assert.ok(c[0] >= 7 && c[0] <= 93 && c[1] >= 7 && c[1] <= 93, 'everything is on the map');
    });
    p.marks.forEach(function (m, i) {
      assert.ok(Math.hypot(m.x - p.you[0], m.y - p.you[1]) >= 20, 'mark ' + i + ' sits on the arrow');
      p.marks.slice(0, i).forEach(function (o) { assert.ok(Math.hypot(m.x - o.x, m.y - o.y) >= 13, 'two marks overlap'); });
    });
    // direction of the mark on screen (0 = up, clockwise), then as the arrow sees it: 0 dead ahead, positive to its right
    const onScreen = Math.atan2(mark.x - p.you[0], p.you[1] - mark.y) * 180 / Math.PI;
    const rel = (((onScreen - p.hd) % 360) + 540) % 360 - 180;
    const side = rel > 0 ? 'right' : 'left', depth = Math.abs(rel) < 90 ? 'Ahead' : 'Behind';
    assert.ok(Math.min(Math.abs(rel), 180 - Math.abs(rel)) >= 10, 'the mark is almost dead ahead or dead behind (' + rel.toFixed(1) + ')');
    if (p.options.length === 4) assert.ok(Math.abs(Math.abs(rel) - 90) >= 10, 'the mark is almost level with the arrow (' + rel.toFixed(1) + ')');
    assert.deepStrictEqual(p.options, p.options.length === 2 ? ['Left', 'Right'] : ['Ahead, left', 'Ahead, right', 'Behind, left', 'Behind, right']);
    assert.strictEqual(p.options[p.a], p.options.length === 2 ? (side === 'right' ? 'Right' : 'Left') : depth + ', ' + side, 'marked answer');
    lad.note(L, 'marks', p.marks.length);
    lad.note(L, 'answers', p.options.length);
    fine[L] = gcd(fine[L] || 0, p.hd);
  });
  // how many ways the arrow can point: the common step of all headings seen at a level
  LEVELS.forEach(function (L) { lad.note(L, 'headings', 360 / (fine[L] || 360)); });
  lad.check('viewpoint', ['headings@4']);           // ahead / behind arrives at level 4, on a square-on arrow
});

// ── reading a route ─────────────────────────────────────────────────────
test('route-turns: the turns read off the drawn route are the marked option', function () {
  const lad = ladder();
  sweep('route-turns', function (p, L) {
    const pts = p.pts, seen = new Set([String(pts[0])]);
    assert.ok(pts.length >= 3);
    pts.forEach(function (c) { assert.ok(c.length === 2 && c.every(isInt) && Math.min(c[0], c[1]) >= 0 && Math.max(c[0], c[1]) <= 7, 'corner ' + c + ' is inside the 8 x 8 picture'); });
    let turns = '';
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      assert.ok((dx === 0) !== (dy === 0), 'leg ' + i + ' runs straight along the grid');
      for (let s = 1; s <= Math.abs(dx + dy); s++) {
        const at = String([pts[i - 1][0] + Math.sign(dx) * s, pts[i - 1][1] + Math.sign(dy) * s]);
        assert.ok(!seen.has(at), 'the route crosses itself at ' + at);
        seen.add(at);
      }
      if (i > 1) {
        // the traveller came along (px, py); y runs down the screen, so a positive cross product is a turn to the right
        const px = pts[i - 1][0] - pts[i - 2][0], py = pts[i - 1][1] - pts[i - 2][1], cross = px * dy - py * dx;
        assert.notStrictEqual(cross, 0, 'corner ' + (i - 1) + ' is not a turn');
        turns += cross > 0 ? 'R' : 'L';
      }
    }
    assert.strictEqual(p.turns, turns, 'the turns written on the corners after a miss');
    const opts = p.options.map(function (o) { return o.replace(/ /g, ''); });
    assert.strictEqual(opts.length, 4);
    opts.forEach(function (o) { assert.ok(/^[LR]+$/.test(o) && o.length === turns.length, 'option "' + o + '"'); });
    assert.strictEqual(new Set(opts).size, 4, 'two options read the same');
    assert.strictEqual(opts.indexOf(turns), p.a, 'marked option');
    lad.note(L, 'turns', turns.length);
  });
  lad.check('route-turns');
});

// ── path memory ─────────────────────────────────────────────────────────
// how each redraw instruction moves a point measured from the middle of the board (x right, y down)
const REDRAW = {
  none: function (x, y) { return [x, y]; },
  mh: function (x, y) { return [-x, y]; },          // mirrored, left to right
  mv: function (x, y) { return [x, -y]; },          // flipped, top to bottom
  r180: function (x, y) { return [-x, -y]; },       // upside down
  r90: function (x, y) { return [-y, x]; },         // a quarter turn to the right: the top goes to the right
  l90: function (x, y) { return [y, -x]; }          // a quarter turn to the left: the top goes to the left
};
const REDRAW_RANK = { none: 0, mh: 1, mv: 2, r180: 2, r90: 3, l90: 3 };
function walkable(path, n, what) {
  assert.ok(path.length >= 2, what + ' has at least one step');
  path.forEach(function (i, k) {
    assert.ok(isInt(i) && i >= 0 && i < n * n, what + ' leaves the board at step ' + k);
    if (k) assert.strictEqual(Math.abs(i % n - path[k - 1] % n) + Math.abs(Math.floor(i / n) - Math.floor(path[k - 1] / n)), 1, what + ' jumps at step ' + k);
  });
  // a square that is already lit cannot be tapped again
  assert.strictEqual(new Set(path).size, path.length, what + ' visits a square twice');
}

test('path-recall: the path keeps to neighbouring squares, never returns, and the answer is its stated redraw', function () {
  const lad = ladder();
  sweep('path-recall', function (p, L) {
    const n = p.n, mid = (n - 1) / 2;
    assert.ok(isInt(n) && n >= 3 && n <= 6);
    assert.ok(Object.prototype.hasOwnProperty.call(REDRAW, p.tf), 'redraw ' + p.tf);
    walkable(p.path, n, 'the shown path');
    walkable(p.ans, n, 'the expected path');
    assert.deepStrictEqual(p.ans, p.path.map(function (i) {
      const to = REDRAW[p.tf](i % n - mid, Math.floor(i / n) - mid);
      return (to[1] + mid) * n + (to[0] + mid);
    }), 'expected path for "' + p.tf + '"');
    assert.ok(isInt(p.stepMs) && p.stepMs >= 150 && p.stepMs <= 500, 'pace ' + p.stepMs);
    lad.note(L, 'board', n);
    lad.note(L, 'squares', p.path.length);
    lad.note(L, 'pace', -p.stepMs);
    lad.note(L, 'redraws', REDRAW_RANK[p.tf], 'max');
  });
  lad.check('path-recall');
});

// ── mirrored clock ──────────────────────────────────────────────────────
// what the player is told for each view, and how to undo it: a point seen at (x, y) on the page
// (x right, y down, from the hub) is really at undo(x, y) on the clock face
const VIEW = {
  mirror: { say: /seen in a mirror/, undo: function (x, y) { return [-x, y]; } },
  water: { say: /reflected in water/, undo: function (x, y) { return [x, -y]; } },
  flip: { say: /upside down/, undo: function (x, y) { return [-x, -y]; } },
  cw: { say: /turned a quarter right/, undo: function (x, y) { return [y, -x]; } },
  ccw: { say: /turned a quarter left/, undo: function (x, y) { return [-y, x]; } },
  // mirrored, then a quarter right: turn it back a quarter left, then mirror again
  'mirror-cw': { say: /mirrored, then a quarter right/, undo: function (x, y) { return [-y, -x]; } }
};
const VIEW_RANK = { mirror: 0, flip: 1, water: 2, cw: 3, ccw: 3, 'mirror-cw': 4 };
const DIAL_RANK = { num: 0, marks: 1, bare: 2 };
// where a hand drawn at `shown` degrees (clockwise from the top) really points, in half degrees
function realHalfDegrees(tf, shown) {
  const a = shown * Math.PI / 180, to = VIEW[tf].undo(Math.sin(a), -Math.cos(a));
  const deg = (Math.atan2(to[0], -to[1]) * 180 / Math.PI + 360) % 360, half = Math.round(deg * 2);
  assert.ok(Math.abs(deg * 2 - half) < 1e-6, 'a hand rests ' + deg + ' degrees round');
  return half % 720;
}
// the time two hands tell, as [hour 1..12, minute]; fails if the hour hand is not where the minute hand says
function readHands(hourHalf, minuteHalf) {
  assert.strictEqual(minuteHalf % 12, 0, 'minute hand sits on a minute');
  const mm = minuteHalf / 12, hh = (hourHalf - mm) / 60;
  assert.ok(isInt(hh) && hh >= 0 && hh < 12, 'hour hand agrees with the minute hand');
  return [hh === 0 ? 12 : hh, mm];
}
const clockText = function (hm) { return hm[0] + ':' + (hm[1] < 10 ? '0' : '') + hm[1]; };

test('mirror-clock: reading the hands back through the stated view gives the answer, and typing it is accepted', function () {
  const lad = ladder(), s = sk('mirror-clock');
  sweep('mirror-clock', function (p, L) {
    assert.ok(Object.prototype.hasOwnProperty.call(VIEW, p.tf), 'view ' + p.tf);
    assert.ok(VIEW[p.tf].say.test(p.note), 'the player is told "' + p.note + '" for view ' + p.tf);
    assert.strictEqual(p.fmt, 'time');
    assert.ok(Object.prototype.hasOwnProperty.call(DIAL_RANK, p.dial), 'dial ' + p.dial);
    assert.strictEqual(p.shown.length, 2);
    const real = readHands(realHalfDegrees(p.tf, p.shown[0]), realHalfDegrees(p.tf, p.shown[1])), text = clockText(real);
    assert.strictEqual(p.a, real[0] * 60 + real[1], 'stated answer for ' + text);
    assert.ok(p.fine || real[1] % 5 === 0, 'minute ' + real[1] + ' needs the minute marks');
    // the clock does not look right as it is: the view changes at least one hand
    assert.ok(realHalfDegrees(p.tf, p.shown[0]) !== Math.round(p.shown[0] * 2) % 720 || realHalfDegrees(p.tf, p.shown[1]) !== Math.round(p.shown[1] * 2) % 720, 'the clock is shown as it really is');
    // typed answer
    assert.strictEqual(MR.num.canon(p), text);
    assert.ok(MR.num.check(p, text) && s.check(p, text), text + ' is accepted');
    assert.ok(MR.num.keys(p).indexOf(':') >= 0, 'the colon can be typed');
    const off = [real[0], (real[1] + 5) % 60];
    assert.ok(!s.check(p, clockText(off)) && !s.check(p, clockText([real[0] % 12 + 1, real[1]])), 'a wrong time is refused');
    // the same dial reading typed the 24-hour way is still the right time
    assert.ok(s.check(p, clockText([real[0] % 12, real[1]])) && s.check(p, clockText([real[0] % 12 + 12, real[1]])), text + ' typed as a 24-hour time is accepted');
    if (p.tf === 'mirror') {
      // worked answer: what the mirror seems to say, taken from twelve hours
      const mirrorHands = readHands(Math.round(p.shown[0] * 2), Math.round(p.shown[1] * 2)), seems = clockText(mirrorHands);
      assert.strictEqual(p.steps[0], 'The mirror reads ' + seems);
      assert.ok(!s.check(p, seems), 'reading the mirror image as it stands is refused');
      const sum = /^(\d+):(\d\d) \u2212 (\d+):(\d\d) = (\d+:\d\d)$/.exec(p.steps[1]);
      assert.ok(sum, 'worked answer "' + p.steps[1] + '"');
      const from = Number(sum[1]) * 60 + Number(sum[2]), take = Number(sum[3]) * 60 + Number(sum[4]);
      assert.strictEqual(from, 720, 'the sum starts from twelve hours (12:00, or 11:60 to borrow)');
      assert.strictEqual(take % 720, (mirrorHands[0] * 60 + mirrorHands[1]) % 720, 'the sum takes away the mirror time');
      assert.strictEqual((from - take + 720) % 720, p.a % 720, 'the sum is right');
      assert.strictEqual(sum[5], text, 'the sum ends on the answer');
    } else assert.strictEqual(p.steps, null);
    lad.note(L, 'minute marks needed', p.fine ? 1 : 0);
    lad.note(L, 'bare dial', DIAL_RANK[p.dial]);
    lad.note(L, 'views', VIEW_RANK[p.tf], 'max');
    lad.note(L, 'minute detail', real[1] % 15 ? (real[1] % 5 ? 2 : 1) : 0, 'max');
  });
  lad.check('mirror-clock');
});
