/* Attention & speed: every generated problem is checked against the rule a
 * player is told, re-stated here independently of the generator. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp, LEVELS } = require('./helpers');

const MR = loadApp();
const A = MR.att;
const sk = function (id) { const s = MR.skills[id]; assert.ok(s, 'skill ' + id + ' is registered'); return s; };

// run fn(problem, level, seed) over every test level with several seeds
function sweep(id, seeds, fn) {
  const s = sk(id);
  LEVELS.forEach(function (L) {
    for (let k = 0; k < seeds; k++) {
      const seed = (MR.hash(id) ^ (L * 7919 + k * 104729)) >>> 0;
      fn(s.gen(L, MR.rng(seed)), L, seed);
    }
  });
}
// share of problems at one level for which pred holds
function share(id, L, count, pred) {
  const s = sk(id);
  let hit = 0;
  for (let k = 0; k < count; k++) if (pred(s.gen(L, MR.rng(k * 2654435761 + L)))) hit++;
  return hit / count;
}
const near = function (x, want, tol, msg) { assert.ok(Math.abs(x - want) <= tol, msg + ': got ' + x.toFixed(3) + ', want ' + want.toFixed(3) + ' +/- ' + tol); };
const isInt = Number.isInteger;

test('attention: the domain is complete and playable from the start', function () {
  const ids = ['colour-word', 'flanker', 'size-conflict', 'go-nogo', 'task-switch', 'digit-stream', 'dual-count',
    'tap-order', 'tap-reverse', 'tap-alt', 'visual-search', 'symbol-code', 'wide-view', 'reaction', 'dot-tracking'];
  ids.forEach(function (id) { assert.strictEqual(sk(id).domain, 'attention'); });
  assert.strictEqual(MR.skillsIn('attention').filter(function (s) { return !s.special && !s.hidden; }).length, ids.length);
  ['control', 'speed'].forEach(function (g) {
    assert.ok(MR.skillsIn('attention').some(function (s) { return s.group === g && !s.unlock; }), g + ' has an open exercise');
  });
  assert.ok(MR.skillsIn('attention').filter(function (s) { return !s.unlock; }).length >= 4);
  ['grid-scan', 'soft-focus'].forEach(function (id) {
    assert.ok(MR.lessons[id] && MR.lessons[id].body.length >= 3, 'lesson ' + id);
    assert.ok(MR.skillList.some(function (s) { return s.lesson === id; }), 'lesson ' + id + ' is used');
  });
});

test('colour-word: the answer is the ink, or the word when boxed', function () {
  sweep('colour-word', 40, function (p, L) {
    [p.word, p.ink, p.a].forEach(function (v) { assert.ok(isInt(v) && v >= 0 && v <= 3); });
    assert.ok(p.read === 0 || p.read === 1);
    if (L < 5) assert.strictEqual(p.read, 0, 'no rule flips before level 5');
    assert.strictEqual(p.a, p.read ? p.word : p.ink);
    assert.ok(p.deadline >= 900 && p.deadline <= 3200, 'deadline ' + p.deadline);
    assert.ok(p.fore >= 300 && p.fore <= 500);
  });
  assert.strictEqual(A.COLORS.length, 4);
  assert.strictEqual(new Set(A.COLORS).size, 4);
  [1, 5, 12, 100].forEach(function (L) {
    near(share('colour-word', L, 3000, function (p) { return p.word !== p.ink; }), Math.min(0.85, 0.4 + 0.05 * L), 0.04, 'conflict share at L' + L);
  });
  assert.ok(share('colour-word', 9, 2000, function (p) { return p.read === 1; }) > 0.15, 'boxed words do turn up');
});

test('flanker: the answer follows the middle arrow, reversed when boxed', function () {
  sweep('flanker', 40, function (p, L) {
    assert.ok(p.dir === 0 || p.dir === 1);
    assert.strictEqual(p.fl, p.type === 2 ? 1 - p.dir : p.type === 1 ? 2 : p.dir, 'flankers match the trial type');
    if (L < 8) assert.strictEqual(p.rev, 0);
    assert.strictEqual(p.a, p.rev ? 1 - p.dir : p.dir);
    assert.ok(isInt(p.side) && p.side >= 1 && p.side <= 3);
    assert.ok(p.big >= 1 && p.big <= 1.5);
    assert.ok(Math.abs(p.dx) <= 1 && Math.abs(p.dy) <= 1);
    assert.ok(p.deadline >= 650 && p.deadline <= 2500);
  });
  [1, 6, 30].forEach(function (L) {
    near(share('flanker', L, 3000, function (p) { return p.type === 2; }), Math.min(0.7, 0.35 + 0.04 * L), 0.04, 'opposite-flanker share at L' + L);
  });
});

test('size-conflict: value and print size are judged by the stated question', function () {
  sweep('size-conflict', 40, function (p, L) {
    assert.ok(isInt(p.l) && isInt(p.r) && p.l > 0 && p.r > 0 && p.l !== p.r, p.l + ' vs ' + p.r);
    assert.strictEqual(String(p.l).length, String(p.r).length, 'same number of digits');
    if (L < 6) assert.strictEqual(p.task, 0);
    const bigVal = p.l > p.r ? 0 : 1, bigPrint = p.ls > p.rs ? 0 : p.rs > p.ls ? 1 : -1;
    if (p.task === 0) assert.strictEqual(p.a, bigVal);
    else { assert.notStrictEqual(bigPrint, -1, 'a print question needs different sizes'); assert.strictEqual(p.a, bigPrint); }
    if (p.rel === 2) assert.strictEqual(bigPrint, 1 - bigVal, 'conflict: the larger value is printed smaller');
    else if (p.rel === 0) assert.strictEqual(bigPrint, bigVal, 'agreement');
    else { assert.strictEqual(bigPrint, -1); assert.strictEqual(p.task, 0); }
    [p.ls, p.rs].forEach(function (s) { assert.ok(s >= 0.45 && s <= 1); });
    assert.ok(p.deadline >= 700);
  });
  [1, 4, 40].forEach(function (L) {
    near(share('size-conflict', L, 3000, function (p) { return p.rel === 2; }), Math.min(0.8, 0.4 + 0.05 * L), 0.04, 'conflict share at L' + L);
  });
});

test('go/no-go: flags follow the rule, with the stated mix and spacing', function () {
  const kinds = new Set();
  sweep('go-nogo', 10, function (p, L) {
    const n = MR.roundOf(sk('go-nogo'), L).n, rule = p.rule;
    kinds.add(rule.type);
    assert.strictEqual(p.trials.length, n);
    assert.strictEqual(p.nGo + p.nNo, n);
    assert.ok(Math.abs(p.nGo - n * Math.min(0.85, 0.68 + 0.02 * L)) <= 0.5, 'go share');
    assert.ok(p.nNo >= 5, 'enough no-go trials to mean something');
    assert.ok(p.win >= 550 && p.win <= 1100);
    let go = 0, prev = -1;
    p.trials.forEach(function (t, i) {
      let nogo;
      if (rule.type === 'shape') nogo = rule.nogo.indexOf(t.s) >= 0;
      else if (rule.type === 'repeat') nogo = t.s === prev;
      else nogo = rule.combo.some(function (c) { return c[0] === t.s && c[1] === t.f; });
      assert.strictEqual(t.go, nogo ? 0 : 1, 'trial ' + i + ' at L' + L);
      assert.ok(rule.set.indexOf(t.s) >= 0, 'shape comes from the announced set');
      assert.ok(t.f === 0 || t.f === 1);
      assert.ok(t.gap >= 350 && t.gap <= 650);
      if (i < 2) assert.strictEqual(t.go, 1, 'the round opens with go trials');
      if (i >= 2) assert.ok(t.go || p.trials[i - 1].go || p.trials[i - 2].go, 'never three no-go in a row');
      go += t.go; prev = t.s;
    });
    assert.strictEqual(go, p.nGo);
    if (rule.type === 'shape') {
      assert.ok(rule.nogo.length >= 1 && rule.nogo.length < rule.set.length);
      rule.nogo.forEach(function (s) { assert.ok(rule.set.indexOf(s) >= 0); });
    }
    if (rule.type === 'combo') assert.ok(p.trials.some(function (t) {
      return t.go && rule.combo.some(function (c) { return c[0] === t.s || c[1] === t.f; });
    }), 'go trials include look-alikes of the forbidden shape');
  });
  assert.deepStrictEqual(Array.from(kinds).sort(), ['combo', 'repeat', 'shape']);
});

test('task switching: each digit is answered by its own question', function () {
  sweep('task-switch', 12, function (p, L) {
    const n = MR.roundOf(sk('task-switch'), L).n;
    assert.strictEqual(p.trials.length, n);
    assert.strictEqual(p.nt, L >= 8 ? 3 : 2);
    let switches = 0;
    p.trials.forEach(function (t, i) {
      assert.ok(isInt(t.d) && t.d >= 1 && t.d <= 9 && t.d !== 5, 'digit ' + t.d);
      assert.ok(t.k >= 0 && t.k < p.nt);
      const want = t.k === 0 ? (t.d % 2 ? 0 : 1) : t.k === 1 ? (t.d < 5 ? 0 : 1) : ([3, 6, 9].indexOf(t.d) >= 0 ? 1 : 0);
      assert.strictEqual(t.a, want, 'task ' + t.k + ' digit ' + t.d);
      assert.strictEqual(t.sw, i > 0 && t.k !== p.trials[i - 1].k ? 1 : 0, 'switch flag');
      if (i > 0) assert.notStrictEqual(t.d, p.trials[i - 1].d, 'no digit twice in a row');
      switches += t.sw;
    });
    assert.strictEqual(switches, p.nsw);
    assert.ok(switches >= 3 && switches <= n * 0.6);
    assert.ok(p.lead >= 0 && p.lead <= 600);
    assert.ok(p.deadline >= 900);
  });
  assert.strictEqual(A.TASKS.length, 3);
});

test('digit stream: targets are exactly where the announced pattern occurs', function () {
  const RULE = {
    rep: function (s, i) { return i >= 1 && s[i] === s[i - 1]; },
    sum10: function (s, i) { return i >= 1 && s[i] + s[i - 1] === 10; },
    odd3: function (s, i) { return i >= 2 && [s[i], s[i - 1], s[i - 2]].every(function (d) { return d % 2 === 1; }); },
    even3: function (s, i) { return i >= 2 && [s[i], s[i - 1], s[i - 2]].every(function (d) { return d % 2 === 0; }); },
    up3: function (s, i) { return i >= 2 && s[i - 2] < s[i - 1] && s[i - 1] < s[i]; },
    ax: function (s, i, p) { return i >= 1 && s[i - 1] === p.c && s[i] === p.t; }
  };
  const seen = new Set();
  sweep('digit-stream', 12, function (p, L) {
    const n = p.d.length;
    assert.ok(n >= 50 && n <= 120, 'length ' + n);
    assert.ok(p.rate >= 600 && p.rate <= 1150);
    assert.ok(n * p.rate >= 55000 && n * p.rate <= 70000, 'about a minute');
    assert.ok(p.rule.length >= 1 && p.rule.length <= 2 && new Set(p.rule).size === p.rule.length);
    if (L < 11) assert.strictEqual(p.rule.length, 1);
    assert.notStrictEqual(p.c, p.t);
    let count = 0;
    p.d.forEach(function (d, i) {
      assert.ok(isInt(d) && d >= 1 && d <= 9);
      const hit = p.rule.some(function (id) { seen.add(id); return RULE[id](p.d, i, p); });
      assert.strictEqual(p.tg[i], hit ? 1 : 0, 'position ' + i + ' at L' + L + ' rule ' + p.rule);
      count += hit ? 1 : 0;
    });
    assert.strictEqual(p.nt, count);
    assert.ok(count >= MR.roundOf(sk('digit-stream'), L).n - 2, 'the planned targets made it in: ' + count);
    assert.ok(count / n >= 0.1 && count / n <= 0.22, 'target share ' + (count / n));
    assert.ok(!p.tg[0] && !p.tg[n - 1], 'no target on the first or last digit');
    const text = A.streamRuleText(p);
    assert.strictEqual(text.length, p.rule.length);
    text.forEach(function (line) { assert.ok(typeof line === 'string' && line.length > 10 && line.indexOf('{') < 0); });
    if (p.rule.indexOf('ax') >= 0) assert.ok(text.join(' ').indexOf(String(p.c)) >= 0 && text.join(' ').indexOf(String(p.t)) >= 0);
  });
  assert.strictEqual(seen.size, 6, 'every pattern family is used: ' + Array.from(seen));
});

test('dual counting: the totals are the counts of what was shown', function () {
  sweep('dual-count', 30, function (p, L) {
    const K = p.kinds.length;
    assert.strictEqual(K, L >= 12 ? 3 : 2);
    const all = p.kinds.concat(p.dis >= 0 ? [p.dis] : []);
    assert.strictEqual(new Set(all).size, all.length, 'shapes are all different');
    all.forEach(function (s) { assert.ok(isInt(s) && s >= 0 && s <= 5); });
    if (L < 3) assert.strictEqual(p.dis, -1);
    const counts = Array.from(p.kinds, function () { return 0; });
    assert.ok(p.ev.length >= 10 && p.ev.length <= 33);
    p.ev.forEach(function (e) {
      assert.ok(e.length === 1 || e.length === 2);
      if (L < 8) assert.strictEqual(e.length, 1);
      e.forEach(function (x) {
        assert.ok(isInt(x) && x >= 0 && x <= (p.dis >= 0 ? K : K - 1));
        if (x < K) counts[x]++;
      });
    });
    assert.deepStrictEqual(Array.from(p.counts), counts);
    counts.forEach(function (c) { assert.ok(c >= 1); });
    assert.ok(p.rate >= 600 && p.rate <= 1000);
  });
});

test('number grids: every label once, tapped in the stated order', function () {
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  ['tap-order', 'tap-reverse', 'tap-alt'].forEach(function (id) {
    sweep(id, 12, function (p, L) {
      const n = p.cols * p.rows;
      assert.strictEqual(p.labels.length, n);
      assert.ok(n >= 9 && n <= 42 && p.cols <= 6, 'tiles stay big enough to tap');
      assert.strictEqual(new Set(p.labels).size, n, 'labels are unique');
      assert.deepStrictEqual(Array.from(p.seq).sort(function (a, b) { return a - b; }), Array.from({ length: n }, function (_, i) { return i; }), 'seq visits every cell once');
      const order = Array.from(p.seq).map(function (c) { return p.labels[c]; });
      if (id === 'tap-alt') {
        order.forEach(function (lab, i) { assert.strictEqual(lab, i % 2 === 0 ? String(i / 2 + 1) : ABC[(i - 1) / 2], 'step ' + i); });
      } else {
        const nums = order.map(Number);
        nums.forEach(function (v, i) {
          assert.ok(isInt(v) && v >= 1 && v <= 99 && String(v) === order[i]);
          if (i) assert.ok(id === 'tap-order' ? v > nums[i - 1] : v < nums[i - 1], 'order at step ' + i);
        });
        if (L < 11) assert.strictEqual(Math.max.apply(null, nums), n, 'plain 1..n below level 11');
      }
      assert.ok(p.mark === 0 || p.mark === 1);
      const r = MR.roundOf(sk(id), L);
      assert.ok(r.n * n * r.target <= 150, 'a round stays short: ' + r.n + ' grids of ' + n);
      // scoring: one slip in a round keeps three stars possible; a grid is only cut short once the stars are gone
      assert.ok((r.n - A.gridPenalty(n)) / r.n >= 0.95, 'one wrong tap in ' + r.n + ' grids of ' + n);
      assert.ok(A.gridLimit(n) >= 5);
      assert.ok(1 - A.gridPenalty(n) * (A.gridLimit(n) - 1) < 0.7, 'one tap short of the limit earns no star');
    });
  });
});

test('visual search: exactly one item differs from the rest', function () {
  const fams = new Set();
  sweep('visual-search', 25, function (p, L) {
    const n = p.cols * p.rows;
    fams.add(p.fam + p.sub);
    ['rot', 'v', 'jx', 'jy'].forEach(function (k) { assert.strictEqual(p[k].length, n, k); });
    assert.ok(n >= 16 && n <= 42 && p.cols <= 6);
    assert.ok(isInt(p.target) && p.target >= 0 && p.target < n);
    p.jx.concat(p.jy).forEach(function (j) { assert.ok(Math.abs(j) <= 100); });
    const others = [];
    for (let i = 0; i < n; i++) if (i !== p.target) others.push(i);
    if (p.fam === 'tilt') {
      // bars: the target leans d degrees off the common direction, further than any wobble
      assert.ok(p.d >= 10);
      assert.strictEqual(Math.abs(p.rot[p.target] - p.base), p.d);
      others.forEach(function (i) { assert.ok(Math.abs(p.rot[i] - p.base) <= p.jit, 'distractor ' + i); });
      assert.ok(p.d - p.jit >= 8, 'the lean stands out from the wobble');
    } else if (p.fam === 'lt') {
      // the stem sits at the very end of the bar on the target only
      assert.strictEqual(p.v[p.target], 0);
      others.forEach(function (i) { assert.ok(p.v[i] >= 24 && p.v[i] <= 50, 'T stem offset ' + p.v[i]); });
      p.rot.forEach(function (r) { assert.ok([0, 90, 180, 270].indexOf(r) >= 0); });
    } else {
      assert.strictEqual(p.fam, 'gap');
      assert.ok(p.d >= 16 && p.d <= 80);
      if (p.sub === 0) {
        assert.strictEqual(p.v[p.target], p.d);
        others.forEach(function (i) { assert.strictEqual(p.v[i], 0, 'closed ring'); });
      } else {
        p.v.forEach(function (v) { assert.strictEqual(v, p.d); });
        const dirs = new Set(others.map(function (i) { return p.rot[i]; }));
        assert.ok(!dirs.has(p.rot[p.target]), 'no other ring opens the same way');
        assert.strictEqual(dirs.size, p.sub === 1 ? 1 : 3);
        p.rot.forEach(function (r) { assert.ok([0, 90, 180, 270].indexOf(r) >= 0); });
      }
    }
  });
  ['gap0', 'gap1', 'gap2', 'tilt0', 'lt0'].forEach(function (f) { assert.ok(fams.has(f), 'family ' + f + ' is used'); });
  assert.ok(A.searchSpec(1).n < A.searchSpec(10).n && A.searchSpec(10).n < A.searchSpec(30).n, 'set size grows');
});

test('symbol code: keys are permutations of one glyph set', function () {
  sweep('symbol-code', 12, function (p, L) {
    const n = MR.roundOf(sk('symbol-code'), L).n;
    assert.strictEqual(p.k, Math.min(9, 3 + L));
    assert.strictEqual(p.trials.length, n);
    assert.ok(p.keys.length >= 1);
    const base = Array.from(p.keys[0]).sort(function (a, b) { return a - b; });
    assert.strictEqual(new Set(base).size, p.k, 'k different glyphs');
    base.forEach(function (gid) { assert.ok(isInt(gid) && gid >= 0 && gid <= 18); });
    p.keys.forEach(function (key) { assert.deepStrictEqual(Array.from(key).sort(function (a, b) { return a - b; }), base); });
    if (L < 10) { assert.strictEqual(p.seg, 0); assert.strictEqual(p.keys.length, 1); }
    else { assert.ok(p.seg >= 8); assert.strictEqual(p.keys.length, Math.ceil(n / p.seg)); }
    p.trials.forEach(function (s, i) {
      assert.ok(isInt(s) && s >= 0 && s < p.k);
      if (i) assert.notStrictEqual(s, p.trials[i - 1], 'no symbol twice in a row');
    });
    assert.ok(new Set(p.trials).size >= Math.min(p.k, 4), 'most symbols get asked');
  });
});

test('wide view: target and clutter stay where they can be seen', function () {
  const spots = [];
  for (let i = 0; i < 16; i++) spots.push(A.widePos(i));
  spots.forEach(function (a, i) {
    assert.ok(a[0] >= 0.08 && a[0] <= 0.92 && a[1] >= 0.08 && a[1] <= 0.92);
    assert.ok(Math.hypot(a[0] - 0.5, a[1] - 0.5) >= 0.2, 'away from the centre shape');
    spots.forEach(function (b, j) { if (j > i) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 0.14, 'spots ' + i + ' and ' + j + ' do not overlap'); });
  });
  let prevBase = Infinity;
  sweep('wide-view', 20, function (p, L) {
    assert.strictEqual(p.npos, L >= 8 ? 16 : 8);
    assert.ok(isInt(p.pos) && p.pos >= 0 && p.pos < p.npos);
    assert.ok(p.c === 0 || p.c === 1);
    assert.ok(isInt(p.pair) && p.pair >= 0 && p.pair <= 3);
    assert.ok(p.base >= 40 && p.base <= 500 && p.base <= prevBase, 'flash time only shrinks');
    assert.strictEqual(p.base, A.wideBase(L));
    assert.ok(p.dis.length % 2 === 0 && p.dis.length <= 80);
    if (L < 4) assert.strictEqual(p.dis.length, 0);
    if (L >= 6) assert.ok(p.dis.length >= 2 * Math.min(40, 4 * (L - 3)) - 8, 'clutter count ' + p.dis.length / 2);
    const at = A.widePos(p.pos);
    for (let i = 0; i < p.dis.length; i += 2) {
      const x = p.dis[i] / 100, y = p.dis[i + 1] / 100;
      assert.ok(x >= 0.06 && x <= 0.94 && y >= 0.06 && y <= 0.94);
      assert.ok(Math.hypot(x - 0.5, y - 0.5) >= 0.16, 'clutter keeps off the centre shape');
      assert.ok(Math.hypot(x - at[0], y - at[1]) >= 0.1, 'clutter keeps off the target');
    }
  });
  LEVELS.forEach(function (L) { const b = A.wideBase(L); assert.ok(b <= prevBase); prevBase = b; });
});

test('reaction: the right pad for each kind of signal', function () {
  sweep('reaction', 40, function (p, L) {
    assert.strictEqual(p.alts, L <= 2 ? 1 : L <= 4 ? 2 : L <= 6 ? 3 : 4);
    assert.ok(isInt(p.pos) && p.pos >= 0 && p.pos < p.alts);
    if (p.kind === 'go') assert.strictEqual(p.a, p.pos);
    else if (p.kind === 'catch') { assert.strictEqual(p.a, -1); assert.ok(L === 2 || L >= 4); }
    else {
      assert.strictEqual(p.kind, 'anti');
      assert.ok(L >= 9 && p.alts === 4);
      assert.strictEqual(p.a, 3 - p.pos);
      assert.notStrictEqual(p.a, p.pos);
    }
    assert.ok(p.fore >= 900 && p.fore <= 3800, 'foreperiod ' + p.fore);
    assert.ok(p.deadline >= (p.alts === 1 ? 450 : 650), 'deadline ' + p.deadline);
  });
  assert.strictEqual(share('reaction', 1, 1000, function (p) { return p.kind !== 'go'; }), 0);
  near(share('reaction', 2, 3000, function (p) { return p.kind === 'catch'; }), 0.15, 0.03, 'catch share at L2');
  near(share('reaction', 20, 3000, function (p) { return p.kind === 'catch'; }), 0.25, 0.04, 'catch share at L20');
  near(share('reaction', 20, 3000, function (p) { return p.kind === 'anti'; }), 0.4, 0.04, 'opposite-side share at L20');
  // foreperiods must not be guessable
  const fores = new Set();
  for (let k = 0; k < 40; k++) fores.add(Math.round(sk('reaction').gen(3, MR.rng(k + 1)).fore / 200));
  assert.ok(fores.size >= 6, 'foreperiods vary');
});

test('dot tracking: stated targets, a reproducible path, dots that stay apart', function () {
  let prevK = 0;
  LEVELS.forEach(function (L) { const s = A.trackSpec(L); assert.ok(s.k >= prevK && s.k >= 2 && s.k <= 6 && s.n >= 2 * s.k && s.n <= 12); prevK = s.k; });
  sweep('dot-tracking', 6, function (p, L) {
    const spec = A.trackSpec(L);
    assert.strictEqual(p.k, spec.k);
    assert.strictEqual(p.n, spec.n);
    ['x', 'y', 'ang'].forEach(function (k) { assert.strictEqual(p[k].length, p.n); });
    assert.ok(p.speed > 0.1 && p.speed <= 0.7 && p.dur >= 5 && p.dur <= 10);
    assert.ok(isInt(p.seed) && p.seed > 0);
    const lo = p.rad - 1e-9, hi = 1 - p.rad + 1e-9;
    function apart(x, y, min, when) {
      for (let i = 0; i < p.n; i++) {
        assert.ok(x[i] >= lo && x[i] <= hi && y[i] >= lo && y[i] <= hi, when + ': dot ' + i + ' is inside the arena');
        for (let j = i + 1; j < p.n; j++) assert.ok(Math.hypot(x[i] - x[j], y[i] - y[j]) >= min * p.rad, when + ': dots ' + i + ' and ' + j + ' at L' + L);
      }
    }
    apart(p.x, p.y, 2.6, 'start');
    const a = A.trackSim(p), b = A.trackSim(JSON.parse(JSON.stringify(p)));
    assert.strictEqual(a.total, Math.round(p.dur * 60));
    let moved = 0;
    while (a.steps() < a.total) {
      const x0 = a.x[0], y0 = a.y[0];
      a.step();
      moved += Math.hypot(a.x[0] - x0, a.y[0] - y0);
      if (a.steps() % 20 === 0) apart(a.x, a.y, 1.6, 'step ' + a.steps());
    }
    while (b.steps() < b.total) b.step();
    assert.deepStrictEqual(Array.from(a.x), Array.from(b.x), 'same problem, same path');
    assert.deepStrictEqual(Array.from(a.y), Array.from(b.y));
    apart(a.x, a.y, 2, 'end');                       // each dot can be tapped on its own
    assert.ok(moved > 0.5 * p.speed * p.dur, 'dots really travel');
    // the path cannot be guessed from the start: some target ends far from where it began
    let far = 0;
    for (let i = 0; i < p.n; i++) far = Math.max(far, Math.hypot(a.x[i] - p.x[i], a.y[i] - p.y[i]));
    assert.ok(far > 0.1);
  });
});

test('attention: pace targets and round lengths stay humanly possible at every level', function () {
  const floor = { 'colour-word': 0.7, flanker: 0.45, 'size-conflict': 0.45, 'go-nogo': 0.38, 'task-switch': 0.7, 'digit-stream': 0.5, reaction: 0.3, 'symbol-code': 0.8 };
  MR.skillsIn('attention').forEach(function (s) {
    let prev = null;
    LEVELS.forEach(function (L) {
      const r = MR.roundOf(s, L);
      assert.ok(isInt(r.n) && r.n >= 1 && r.n <= 80, s.id + ' n at L' + L);
      if (floor[s.id]) assert.ok(r.target >= floor[s.id] - 1e-9, s.id + ' pace ' + r.target + ' at L' + L);
      prev = r;
    });
    assert.ok(prev.target > 0.2);
  });
});
