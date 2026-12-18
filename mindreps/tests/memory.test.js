/* Memory: every generated problem is checked against what the player is shown.
 * The expected response is re-derived here from the shown material alone (the
 * sequence, the stream, the events, the study list, the story text) and
 * compared with the key the problem stores, without calling the generators'
 * own helpers. The app's scorers on MR.mem must then give that answer full
 * marks and a wrong one less.
 *
 * Levels 1-12 get 100 seeds each, every further level in LEVELS a dozen. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp, evalExpr, R, LEVELS, ROOT } = require('./helpers');

const MR = loadApp();
const D = MR.memdata, M = MR.mem;
const sk = function (id) { const s = MR.skills[id]; assert.ok(s, 'skill ' + id + ' is registered'); return s; };
const isInt = Number.isInteger;
const arr = function (x) { return Array.from(x); };      // sandbox arrays differ from ours by prototype
const NSYM = D.shapes.length * D.nColors;                // symbol code = shape * nColors + colour
const NAMES = arr(D.namesF).concat(arr(D.namesM));

const IDS = ['span-digits', 'span-digits-back', 'span-digits-sort', 'span-letters', 'span-words', 'order-shapes',
  'span-spatial', 'span-spatial-back', 'pattern-grid', 'nback-pos', 'nback-letter', 'nback-dual', 'op-span', 'counters',
  'pairs', 'what-changed', 'word-recog', 'pair-assoc', 'names-faces', 'long-number', 'story-recall', 'palace-list',
  'recall-study', 'recall-test', 'recall-next'];

// ── helpers ─────────────────────────────────────────────────────────────
const SEEDS_LOW = 100, SEEDS_HIGH = 12;
function seedOf(id, L, k) { return (MR.hash(id) ^ (L * 7919 + k * 104729)) >>> 0; }

// only numbers, strings, booleans, null, arrays without holes and plain objects
function plain(v, where) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
  if (typeof v === 'number') { assert.ok(Number.isFinite(v), where + ' is not a finite number'); return; }
  assert.strictEqual(typeof v, 'object', where + ' is ' + typeof v);
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) { assert.ok(i in v, where + '[' + i + '] is a hole'); plain(v[i], where + '[' + i + ']'); }
    return;
  }
  Object.keys(v).forEach(function (k) { plain(v[k], where + '.' + k); });
}

// run fn(problem, level, seed) over every test level; a failure names the level and seed
function sweep(id, fn) {
  const s = sk(id);
  LEVELS.forEach(function (L) {
    const n = L <= 12 ? SEEDS_LOW : SEEDS_HIGH;
    for (let k = 0; k < n; k++) {
      const seed = seedOf(id, L, k);
      try {
        const p = s.gen(L, MR.rng(seed));
        plain(p, 'problem');
        fn(p, L, seed);
      } catch (e) {
        e.message = id + ' level ' + L + ' seed ' + seed + ': ' + e.message;
        throw e;
      }
    }
  });
}

// A size that is fixed by the level, is bigger at level 12 than at level 1, and never shrinks.
function grows(id, sizeOf, lo, hi) {
  const s = sk(id), sizes = [];
  LEVELS.forEach(function (L, i) {
    const here = [1, 2, 3].map(function (k) { return sizeOf(s.gen(L, MR.rng(L * 131 + k))); });
    assert.ok(here.every(function (v) { return v === here[0]; }), id + ': size differs within level ' + L + ': ' + here);
    assert.ok(isInt(here[0]) && here[0] >= lo && here[0] <= hi, id + ': size ' + here[0] + ' at level ' + L + ' is outside ' + lo + '..' + hi);
    if (i) assert.ok(here[0] >= sizes[i - 1], id + ' shrinks from level ' + LEVELS[i - 1] + ' to level ' + L);
    sizes.push(here[0]);
  });
  assert.ok(sizes[LEVELS.indexOf(12)] > sizes[0], id + ' is no bigger at level 12 than at level 1');
  return sizes;
}

function distinct(list, what) {
  assert.strictEqual(new Set(list).size, list.length, what + ' holds a duplicate: ' + JSON.stringify(list));
}
const isWord = function (w) { return typeof w === 'string' && /^[a-z]+$/.test(w); };

// A multiple-choice question: `count` different options, and the keyed one is `want`.
function keyed(options, a, want, count, about) {
  options = arr(options);
  assert.strictEqual(options.length, count, about + ': number of options');
  options.forEach(function (o) { assert.ok(typeof o === 'string' && o.length > 0 && o === o.trim(), about + ': blank option'); });
  distinct(options, about + ': options');
  assert.ok(isInt(a) && a >= 0 && a < options.length, about + ': key ' + a + ' is not an option');
  assert.strictEqual(options[a], want, about + ': keyed option');
}

// The order scorer must give the re-derived answer full marks, and less for a slip.
function orderScored(want, target) {
  assert.strictEqual(M.match(want.map(String), target).score, 1, 'the right answer gets full marks');
  for (let i = 0; i + 1 < want.length; i++) {
    if (want[i] === want[i + 1]) continue;
    const wrong = want.slice();
    wrong[i] = want[i + 1]; wrong[i + 1] = want[i];
    assert.ok(M.match(wrong.map(String), target).score < 1, 'two swapped items lose marks');
    break;
  }
  assert.ok(M.match(want.slice(1).map(String), target).score < 1, 'a dropped item loses marks');
}

// The answer tiles can each be tapped once, so the answer must be spelled from different tiles.
function pickable(pool, target) {
  distinct(pool, 'answer tiles');
  distinct(target, 'answer');
  target.forEach(function (x) { assert.ok(pool.indexOf(x) >= 0, 'no tile for ' + x); });
}

function showTimes(p) {
  assert.ok(p.showMs >= 250 && p.showMs <= 5000, 'showMs ' + p.showMs);
  if ('gapMs' in p) assert.ok(p.gapMs >= 100 && p.gapMs <= 1000, 'gapMs ' + p.gapMs);
}

// ── the whole domain ────────────────────────────────────────────────────
test('memory: all 25 exercises are registered, have a screen, and generate the same plain data for the same seed', function () {
  // the benchmark and the boss round also sit in this domain; they are `special` and have no generator of their own
  const own = arr(MR.skillsIn('memory')).filter(function (s) { return !s.special; }).map(function (s) { return s.id; });
  assert.strictEqual(own.sort().join(), IDS.slice().sort().join(), 'a memory exercise is missing here, or new and unchecked');
  const screens = fs.readFileSync(path.join(ROOT, 'js/engines/memory.js'), 'utf8');
  IDS.forEach(function (id) {
    const s = sk(id);
    assert.strictEqual(s.domain, 'memory');
    if (s.engine === 'items') assert.ok(screens.indexOf("MR.ask['" + s.ask + "']") >= 0, id + ': no screen for ' + s.ask);
    else assert.ok(screens.indexOf("MR.registerEngine('" + s.engine + "'") >= 0, id + ': no engine ' + s.engine);
    const seen = new Set();
    LEVELS.forEach(function (L) {
      for (let k = 0; k < 4; k++) {
        const seed = seedOf(id, L, 1000 + k);
        const p = s.gen(L, MR.rng(seed)), a = JSON.stringify(p);
        plain(p, id + ' level ' + L);
        assert.strictEqual(JSON.stringify(s.gen(L, MR.rng(seed))), a, id + ' level ' + L + ': same seed, different problem');
        assert.strictEqual(JSON.stringify(JSON.parse(a)), a, id + ' level ' + L + ': does not survive JSON');
        if (L === 6) seen.add(a);
      }
    });
    assert.ok(seen.size > 1, id + ': every seed gives the same problem');
  });
});

test('scoring: order recall, yes/no detection and pairs', function () {
  const m = M.match(['4', '9', '7'], ['4', '1', '9', '7']);
  assert.strictEqual(m.len, 3);
  assert.strictEqual(m.score, 0.75);
  assert.deepStrictEqual(arr(m.inInput), [1, 1, 1]);
  assert.deepStrictEqual(arr(m.inTarget), [1, 0, 1, 1]);
  assert.strictEqual(M.match(['1', '2', '3'], [1, 2, 3]).score, 1, 'typed digits match stored numbers');
  assert.strictEqual(M.match([], [1, 2, 3]).score, 0);
  assert.strictEqual(M.match([3, 2, 1], [1, 2, 3]).score, 1 / 3);
  assert.strictEqual(M.match([1, 3], [1, 2, 3]).score, 2 / 3);
  assert.strictEqual(M.match([1, 2, 3, 3], [1, 2, 3]).score, 0.75, 'an extra item costs marks');
  // full marks for the exact sequence and nothing else: every answer of up to four items over {1, 2, 3}
  const target = [1, 2, 1], answers = [[]];
  for (let i = 0; i < answers.length; i++) {
    if (answers[i].length < 4) [1, 2, 3].forEach(function (d) { answers.push(answers[i].concat([d])); });
  }
  assert.strictEqual(answers.length, 121);
  answers.forEach(function (ans) {
    const s = M.match(ans, target).score;
    assert.ok(s >= 0 && s <= 1);
    assert.strictEqual(s === 1, ans.join() === target.join(), 'answer ' + ans + ' scored ' + s);
  });

  assert.strictEqual(M.detect(6, 6, 0, 14), 1, 'every match caught, no false alarm');
  assert.strictEqual(M.detect(6, 6, 14, 14), 0, 'saying yes to everything scores nothing');
  assert.strictEqual(M.detect(0, 6, 0, 14), 0, 'never answering yes scores nothing');
  assert.strictEqual(M.detect(3, 6, 0, 14), 0.5);
  assert.ok(M.detect(6, 6, 7, 14) < M.detect(6, 6, 1, 14));
  assert.ok(M.detect(0, 6, 14, 14) >= 0, 'never negative');

  assert.strictEqual(M.pairsScore(8, 14, 32), 1);
  assert.strictEqual(M.pairsScore(14, 14, 32), 1);
  assert.strictEqual(M.pairsScore(23, 14, 32), 0.5);
  assert.strictEqual(M.pairsScore(32, 14, 32), 0);
  assert.strictEqual(M.pairsScore(99, 14, 32), 0);
});

// ── span: digits ────────────────────────────────────────────────────────
function backwards(items) { const out = []; for (let i = items.length - 1; i >= 0; i--) out.push(items[i]); return out; }
function smallestFirst(digits) {        // counting sort: shares no code with Array#sort
  const out = [];
  for (let d = 0; d <= 9; d++) digits.forEach(function (x) { if (x === d) out.push(d); });
  return out;
}

[['span-digits', 'fwd', 'in the order shown'], ['span-digits-back', 'back', 'reversed'], ['span-digits-sort', 'sort', 'sorted']].forEach(function (c) {
  const id = c[0], order = c[1];
  test(id + ': the expected answer is the shown digits ' + c[2] + '; no doubles or counting runs; longer with level', function () {
    let reordered = 0, total = 0;
    sweep(id, function (p) {
      const items = arr(p.items);
      assert.strictEqual(p.mode, 'digits');
      assert.strictEqual(p.order, order);
      items.forEach(function (d) { assert.ok(isInt(d) && d >= 0 && d <= 9, 'not a digit: ' + d); });
      for (let i = 1; i < items.length; i++) assert.notStrictEqual(items[i], items[i - 1], 'the same digit twice in a row: ' + items);
      for (let i = 2; i < items.length; i++) {
        const s1 = items[i - 1] - items[i - 2], s2 = items[i] - items[i - 1];
        assert.ok(!(s1 === s2 && Math.abs(s1) === 1), 'a counting run: ' + items);
      }
      const want = order === 'back' ? backwards(items) : order === 'sort' ? smallestFirst(items) : items.slice();
      assert.deepStrictEqual(arr(p.target), want);
      orderScored(want, p.target);
      showTimes(p);
      total++;
      if (want.join() !== items.join()) reordered++;
    });
    if (order === 'fwd') assert.strictEqual(reordered, 0);
    else assert.ok(reordered / total > 0.8, 'the ' + c[2] + ' answer is nearly always different from the shown order: ' + reordered + '/' + total);
    grows(id, function (p) { return p.items.length; }, 2, 20);
  });
});

// ── span: letters, words, shapes ────────────────────────────────────────
test('span-letters: the answer is the shown letters in order, all different, each on an answer tile', function () {
  sweep('span-letters', function (p) {
    const items = arr(p.items), pool = arr(p.pool);
    assert.strictEqual(p.mode, 'letters');
    assert.strictEqual(p.order, 'fwd');
    items.forEach(function (x) { assert.match(x, /^[B-DF-HJ-NP-TV-Z]$/); });
    assert.deepStrictEqual(arr(p.target), items);
    pickable(pool, items);
    pool.forEach(function (x) { assert.match(x, /^[B-DF-HJ-NP-TV-Z]$/); });
    assert.ok(pool.length > items.length, 'at least one tile is not part of the answer');
    assert.deepStrictEqual(pool, pool.slice().sort(), 'tiles are in alphabetical order');
    orderScored(items, p.target);
    showTimes(p);
  });
  grows('span-letters', function (p) { return p.items.length; }, 2, 12);
});

test('span-words: the answer is the shown words in order, all different, with extra words among the tiles', function () {
  sweep('span-words', function (p) {
    const items = arr(p.items), pool = arr(p.pool);
    assert.strictEqual(p.mode, 'words');
    assert.strictEqual(p.order, 'fwd');
    items.concat(pool).forEach(function (w) { assert.ok(isWord(w), 'not a word: ' + w); });
    assert.deepStrictEqual(arr(p.target), items);
    pickable(pool, items);
    assert.ok(pool.length >= items.length + 2, 'extra words are mixed in');
    orderScored(items, p.target);
    showTimes(p);
  });
  grows('span-words', function (p) { return p.items.length; }, 2, 20);
});

test('order-shapes: the answer is the shown shapes in order; the tiles are exactly those shapes', function () {
  sweep('order-shapes', function (p, L) {
    const items = arr(p.items), pool = arr(p.pool);
    assert.strictEqual(p.mode, 'shapes');
    assert.strictEqual(p.order, 'fwd');
    items.forEach(function (c) { assert.ok(isInt(c) && c >= 0 && c < NSYM, 'no such symbol: ' + c); });
    assert.deepStrictEqual(arr(p.target), items);
    pickable(pool, items);
    assert.deepStrictEqual(pool.slice().sort(function (a, b) { return a - b; }), items.slice().sort(function (a, b) { return a - b; }));
    if (L < 8) distinct(items.map(function (c) { return Math.floor(c / D.nColors); }), 'early levels: shapes');
    orderScored(items, p.target);
    showTimes(p);
  });
  grows('order-shapes', function (p) { return p.items.length; }, 2, 20);
});

// ── spatial span and pattern grid ───────────────────────────────────────
[['span-spatial', false], ['span-spatial-back', true]].forEach(function (c) {
  const id = c[0], back = c[1];
  test(id + ': blocks are on the board and all different; the answer is the lit order' + (back ? ' reversed' : ''), function () {
    sweep(id, function (p) {
      const seq = arr(p.seq);
      assert.ok(isInt(p.cols) && p.cols >= 3 && p.cols <= 6);
      assert.strictEqual(p.cells, p.cols * p.cols);
      seq.forEach(function (x) { assert.ok(isInt(x) && x >= 0 && x < p.cells, 'block ' + x + ' is off the board'); });
      distinct(seq, 'lit blocks');
      assert.ok(seq.length >= 2 && seq.length < p.cells);
      assert.strictEqual(Boolean(p.back), back);
      const want = back ? backwards(seq) : seq.slice();
      assert.deepStrictEqual(arr(p.target), want);
      if (back) assert.notDeepStrictEqual(want, seq);
      orderScored(want, p.target);
      showTimes(p);
    });
    grows(id, function (p) { return p.seq.length; }, 2, 25);
    grows(id, function (p) { return p.cells; }, 9, 36);
  });
});

test('pattern-grid: lit squares are on the grid and all different; never none, never most of the grid', function () {
  sweep('pattern-grid', function (p) {
    const cells = arr(p.cells), total = p.cols * p.rows;
    assert.ok(isInt(p.cols) && p.cols >= 3 && p.cols <= 8);
    assert.strictEqual(p.rows, p.cols);
    cells.forEach(function (x) { assert.ok(isInt(x) && x >= 0 && x < total, 'square ' + x + ' is off the grid'); });
    distinct(cells, 'lit squares');
    assert.ok(cells.length >= 3 && cells.length <= total / 2, cells.length + ' of ' + total + ' squares lit');
    assert.ok(p.showMs >= 500 && p.showMs <= 6000);
  });
  grows('pattern-grid', function (p) { return p.cells.length; }, 3, 40);
  grows('pattern-grid', function (p) { return p.cols * p.rows; }, 9, 64);
});

// ── n-back ──────────────────────────────────────────────────────────────
// a match is an item equal to the one n steps before it; the first n items have nothing to be compared with
function matchesIn(stream, n) { return stream.map(function (v, i) { return i >= n && v === stream[i - n] ? 1 : 0; }); }

[['nback-pos', 'pos'], ['nback-letter', 'letter'], ['nback-dual', 'dual']].forEach(function (c) {
  const id = c[0], kind = c[1];
  test(id + ': the stored targets are exactly the n-back matches of the stream; about a third are matches; n grows', function () {
    let both = 0, apart = 0;
    sweep(id, function (p) {
      assert.strictEqual(p.kind, kind);
      assert.ok(isInt(p.N) && p.N >= 1 && p.N <= 12, 'n = ' + p.N);
      assert.ok(isInt(p.S) && p.S >= 15 && p.S <= 60, p.S + ' scored items');
      assert.ok(p.show >= 300 && p.isi > p.show, 'each item is shown, then cleared before the next');
      const chans = [];
      if (kind === 'letter') { assert.strictEqual(p.pos, null); assert.strictEqual(p.tp, null); }
      else {
        arr(p.pos).forEach(function (x) { assert.ok(isInt(x) && x >= 0 && x <= 8 && x !== 4, 'square ' + x + ' is not on the ring of the 3 x 3 board'); });
        chans.push([arr(p.pos), arr(p.tp)]);
      }
      if (kind === 'pos') { assert.strictEqual(p.ltr, null); assert.strictEqual(p.tl, null); }
      else {
        arr(p.ltr).forEach(function (x) { assert.match(x, /^[A-Z]$/); });
        chans.push([arr(p.ltr), arr(p.tl)]);
      }
      assert.strictEqual(chans.length, kind === 'dual' ? 2 : 1);
      chans.forEach(function (ch) {
        const stream = ch[0], flags = ch[1];
        assert.strictEqual(stream.length, p.N + p.S);
        assert.deepStrictEqual(flags, matchesIn(stream, p.N));
        const hits = flags.reduce(function (t, x) { return t + x; }, 0);
        assert.ok(hits >= 4 && hits / p.S >= 0.2 && hits / p.S <= 0.45, hits + ' matches in ' + p.S + ' items');
        assert.ok(new Set(stream).size >= 4, 'the stream hardly varies');
        // catching exactly these scores 1; pressing every time or never scores 0
        assert.strictEqual(M.detect(hits, hits, 0, p.S - hits), 1);
        assert.strictEqual(M.detect(hits, hits, p.S - hits, p.S - hits), 0);
        assert.strictEqual(M.detect(0, hits, 0, p.S - hits), 0);
      });
      if (kind === 'dual') {
        const tp = chans[0][1], tl = chans[1][1];
        if (tp.some(function (x, i) { return x && tl[i]; })) both++;
        if (tp.join() !== tl.join()) apart++;
      }
    });
    if (kind === 'dual') {
      assert.ok(both > 100, 'sometimes both streams match at once');
      assert.ok(apart > 1500, 'the two streams have their own matches');
    }
    grows(id, function (p) { return p.N; }, 1, 12);
  });
});

// ── operation span ──────────────────────────────────────────────────────
test('op-span: every sum is keyed right or wrong correctly, and the letters to recall are the ones shown', function () {
  let right = 0, total = 0;
  const perLevel = {};
  sweep('op-span', function (p, L) {
    const steps = arr(p.steps), pool = arr(p.pool);
    const letters = steps.map(function (s) { return s.letter; });
    steps.forEach(function (s) {
      const sides = s.eq.split('=');
      assert.strictEqual(sides.length, 2, 'one equals sign in ' + s.eq);
      const lhs = evalExpr(sides[0]), shown = evalExpr(sides[1]);
      assert.strictEqual(typeof s.ok, 'boolean');
      assert.strictEqual(s.ok, R.eq(lhs, shown), s.eq + ' is keyed ' + (s.ok ? 'right' : 'wrong'));
      assert.match(sides[1].trim(), /^\d+$/, 'the shown result is a plain whole number, never negative: ' + s.eq);
      assert.ok(lhs.d === 1n, 'whole-number sum');
      assert.match(s.letter, /^[B-DF-HJ-NP-TV-Z]$/);
      total++;
      if (s.ok) right++;
      const t = perLevel[L] || (perLevel[L] = [0, 0]);
      t[0] += s.ok ? 1 : 0; t[1]++;
    });
    assert.deepStrictEqual(arr(p.target), letters);
    pickable(pool, letters);
    assert.ok(pool.length > letters.length, 'at least one tile is not part of the answer');
    orderScored(letters, p.target);
    showTimes(p);
  });
  assert.ok(Math.abs(right / total - 0.5) < 0.03, 'half the sums are right: ' + right + '/' + total);
  for (let L = 1; L <= 12; L++) {
    const share = perLevel[L][0] / perLevel[L][1];
    assert.ok(share > 0.38 && share < 0.62, 'level ' + L + ': ' + share.toFixed(2) + ' of the sums are right');
  }
  grows('op-span', function (p) { return p.steps.length; }, 2, 12);
});

// ── keep count ──────────────────────────────────────────────────────────
test('counters: replaying the changes from the starting numbers gives the stored totals', function () {
  sweep('counters', function (p) {
    const names = arr(p.names), start = arr(p.start), fin = arr(p.final), events = arr(p.events), m = names.length;
    assert.ok(m >= 2 && m <= 6);
    distinct(names, 'box names');
    assert.strictEqual(start.length, m);
    assert.strictEqual(fin.length, m);
    // totals are typed on a digit pad with room for three digits: whole numbers from 0 to 999
    start.forEach(function (v) { assert.ok(isInt(v) && v >= 0 && v <= 999, 'start ' + v); });
    const cur = start.slice(), touched = new Set();
    events.forEach(function (e) {
      assert.ok(isInt(e.i) && e.i >= 0 && e.i < m, 'change to box ' + e.i + ' of ' + m);
      assert.ok(isInt(e.d) && e.d !== 0 && Math.abs(e.d) <= 5, 'change of ' + e.d);
      cur[e.i] += e.d;
      touched.add(e.i);
      assert.ok(cur[e.i] >= 0 && cur[e.i] <= 999, 'a running total leaves 0..999: ' + cur[e.i]);
    });
    assert.deepStrictEqual(fin, cur);
    assert.strictEqual(touched.size, m, 'every box changes at least once');
    showTimes(p);
  });
  grows('counters', function (p) { return p.events.length; }, 3, 40);
  grows('counters', function (p) { return p.names.length; }, 2, 6);
});

// ── matching pairs ──────────────────────────────────────────────────────
test('pairs: the board is full and every symbol is on exactly two cards', function () {
  sweep('pairs', function (p) {
    const deck = arr(p.deck), seen = {};
    assert.strictEqual(deck.length, p.cols * p.rows);
    assert.strictEqual(deck.length, 2 * p.k);
    deck.forEach(function (c) {
      assert.ok(isInt(c) && c >= 0 && c < NSYM, 'no such symbol: ' + c);
      seen[c] = (seen[c] || 0) + 1;
    });
    Object.keys(seen).forEach(function (c) { assert.strictEqual(seen[c], 2, 'symbol ' + c + ' is on ' + seen[c] + ' cards'); });
    assert.strictEqual(Object.keys(seen).length, p.k);
    assert.ok(p.par >= p.k && p.cap > p.par, 'par ' + p.par + ', cap ' + p.cap + ' for ' + p.k + ' pairs');
    assert.strictEqual(M.pairsScore(p.k, p.par, p.cap), 1, 'a perfect game gets full marks');
    assert.ok(p.flipMs >= 200 && p.flipMs <= 2000);
  });
  grows('pairs', function (p) { return p.k; }, 3, 32);
});

// ── what changed? ───────────────────────────────────────────────────────
test('what-changed: exactly one square differs between the two boards, and it is the keyed one', function () {
  sweep('what-changed', function (p) {
    const before = arr(p.before), after = arr(p.after), n = p.cols * p.rows;
    assert.strictEqual(p.rows, p.cols);
    assert.strictEqual(before.length, n);
    assert.strictEqual(after.length, n);
    before.concat(after).forEach(function (c) { assert.ok(isInt(c) && c >= 0 && c < NSYM, 'no such symbol: ' + c); });
    distinct(before, 'the board');
    distinct(after, 'the changed board');
    const diff = [];
    before.forEach(function (c, i) { if (c !== after[i]) diff.push(i); });
    assert.deepStrictEqual(diff, [p.changed]);
    assert.ok(before.indexOf(after[p.changed]) < 0, 'the new symbol was already on the board');
    assert.ok(p.showMs >= 500 && p.blankMs >= 200);
  });
  grows('what-changed', function (p) { return p.before.length; }, 4, 49);
});

// ── word list ───────────────────────────────────────────────────────────
test('word-recog: a test word is keyed "seen" exactly when it was on the studied list; half are', function () {
  sweep('word-recog', function (p) {
    const study = arr(p.study), tests = arr(p.test);
    study.forEach(function (w) { assert.ok(isWord(w), 'not a word: ' + w); });
    distinct(study, 'the studied list');
    distinct(tests.map(function (x) { return x.w; }), 'the test');
    let olds = 0;
    tests.forEach(function (x) {
      assert.ok(isWord(x.w), 'not a word: ' + x.w);
      assert.ok(x.old === 0 || x.old === 1);
      const was = study.indexOf(x.w) >= 0;
      assert.strictEqual(x.old, was ? 1 : 0, '"' + x.w + '" was ' + (was ? '' : 'not ') + 'on the list');
      if (was) olds++;
    });
    assert.ok(tests.length >= 8);
    assert.strictEqual(olds * 2, tests.length, 'as many old words as new ones');
    showTimes(p);
  });
  grows('word-recog', function (p) { return p.study.length; }, 4, 40);
});

// ── word pairs ──────────────────────────────────────────────────────────
test('pair-assoc: the keyed option is the studied partner of the cue; options are studied words from the same side', function () {
  let leftToRight = 0, rightToLeft = 0;
  sweep('pair-assoc', function (p) {
    const pairs = arr(p.pairs).map(arr), k = pairs.length, flat = [];
    pairs.forEach(function (pr) { assert.strictEqual(pr.length, 2); flat.push(pr[0], pr[1]); });
    flat.forEach(function (w) { assert.ok(isWord(w), 'not a word: ' + w); });
    distinct(flat, 'the pairs');
    const tests = arr(p.tests);
    assert.ok(tests.length >= Math.min(k, 3) && tests.length <= k);
    distinct(tests.map(function (x) { return x.cue; }), 'the cues');
    tests.forEach(function (x) {
      const mine = pairs.filter(function (pr) { return pr.indexOf(x.cue) >= 0; });
      assert.strictEqual(mine.length, 1, 'cue "' + x.cue + '" was not studied');
      const side = mine[0].indexOf(x.cue), partner = mine[0][1 - side];
      keyed(x.options, x.a, partner, Math.min(4, k), 'partner of ' + x.cue);
      arr(x.options).forEach(function (o) {
        assert.ok(pairs.some(function (pr) { return pr[1 - side] === o; }), 'option "' + o + '" was not studied on the answer\'s side');
      });
      if (side === 0) leftToRight++; else rightToLeft++;
    });
    showTimes(p);
  });
  assert.ok(leftToRight > 0 && rightToLeft > 0, 'both directions are asked somewhere');
  grows('pair-assoc', function (p) { return p.pairs.length; }, 3, 30);
});

// ── names and faces ─────────────────────────────────────────────────────
// what tells two drawn faces apart at a glance
const FACE_LOOK = ['skin', 'shape', 'hair', 'hairCol', 'glasses', 'beard', 'extra'];
// the screen has this many skin tones, hair colours, tops, mouths and brows
const FACE_MAX = { skin: 4, hairCol: 4, top: 5, mouth: 3, brow: 2 };

test('names-faces: the keyed name and job belong to the face shown; faces are told apart by at least two features', function () {
  let jobAsked = 0;
  sweep('names-faces', function (p) {
    const people = arr(p.people), k = people.length;
    distinct(people.map(function (q) { return q.name; }), 'names');
    people.forEach(function (q) {
      assert.ok(q.male === 0 || q.male === 1);
      assert.ok((q.male ? D.namesM : D.namesF).indexOf(q.name) >= 0, q.name + ' is not a ' + (q.male ? 'male' : 'female') + ' name');
      Object.keys(q.face).forEach(function (f) { assert.ok(isInt(q.face[f]) && q.face[f] >= 0, 'face.' + f); });
      FACE_LOOK.forEach(function (f) { assert.ok(f in q.face, 'face.' + f + ' is missing'); });
      Object.keys(FACE_MAX).forEach(function (f) { assert.ok(q.face[f] <= FACE_MAX[f], 'face.' + f + ' = ' + q.face[f] + ' cannot be drawn'); });
      if (!q.male) assert.strictEqual(q.face.beard, 0, 'a beard goes with a male name');
    });
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < i; j++) {
        const a = people[i].face, b = people[j].face;
        const differ = FACE_LOOK.filter(function (f) { return a[f] !== b[f]; });
        assert.ok(differ.length >= 2, people[i].name + ' and ' + people[j].name + ' look alike');
        // hair colour shows only on hair or a beard: two bald, clean-shaven faces need something else to differ
        const noHair = !a.hair && !a.beard && !b.hair && !b.beard;
        assert.ok(differ.some(function (f) { return f !== 'hairCol' || !noHair; }), people[i].name + ' and ' + people[j].name + ' are drawn the same');
      }
    }
    const withJob = people.some(function (q) { return 'job' in q; });
    if (withJob) {
      people.forEach(function (q) { assert.ok(D.jobs.indexOf(q.job) >= 0, q.name + ' has no job'); });
      distinct(people.map(function (q) { return q.job; }), 'jobs');
    }
    const asked = {};
    arr(p.tests).forEach(function (x) {
      assert.ok(isInt(x.i) && x.i >= 0 && x.i < k, 'no such person: ' + x.i);
      assert.ok(x.kind === 'name' || x.kind === 'job');
      const who = people[x.i], want = x.kind === 'job' ? who.job : who.name;
      assert.ok(want, 'asked for a ' + x.kind + ' that was never shown');
      keyed(x.options, x.a, want, 4, x.kind + ' of ' + who.name);
      arr(x.options).forEach(function (o) {
        assert.ok((x.kind === 'job' ? arr(D.jobs) : NAMES).indexOf(o) >= 0, '"' + o + '" is not a ' + x.kind);
      });
      assert.ok(!asked[x.kind + x.i], who.name + ' is asked for the same thing twice');
      asked[x.kind + x.i] = 1;
      if (x.kind === 'job') jobAsked++;
    });
    people.forEach(function (q, i) { assert.ok(asked['name' + i], q.name + ' is never asked for'); });
    showTimes(p);
  });
  assert.ok(jobAsked > 0, 'jobs are asked at some level');
  grows('names-faces', function (p) { return p.people.length; }, 2, 20);
});

// ── long numbers ────────────────────────────────────────────────────────
test('long-number: a number with no leading zero or doubled digit, typed back digit for digit; longer with level', function () {
  sweep('long-number', function (p) {
    assert.match(p.digits, /^[1-9]\d+$/);
    for (let i = 1; i < p.digits.length; i++) assert.notStrictEqual(p.digits[i], p.digits[i - 1], 'doubled digit in ' + p.digits);
    assert.ok(p.chunk === 3 || p.chunk === 4);
    assert.ok(p.studyMs >= 400 * p.digits.length && p.studyMs <= 2000 * p.digits.length, 'study time ' + p.studyMs + ' for ' + p.digits.length + ' digits');
    orderScored(p.digits.split(''), p.digits.split(''));
  });
  grows('long-number', function (p) { return p.digits.length; }, 4, 120);
});

// ── story details ───────────────────────────────────────────────────────
// What sort of answer a question's wording asks for, read from the wording alone.
const ASKS_FOR = [
  [/^Who\b/, 'name'], [/^On which day\b/, 'day'], [/^What time\b/, 'time'], [/^How (many|much)\b/, 'number'],
  [/^Which (platform|room|hotel room)\b|\bnumber\?$/, 'number'], [/^What colour\b/, 'colour'], [/^(Where|In which city)\b/, 'city'],
  [/^How did\b/, 'transport'], [/\bjob\b/, 'job'], [/^What kind of\b/, 'hobby'], [/\b(eat|food)\b/, 'food'],
  [/^What (was in|did each guest bring)\b/, 'thing']
];
function asksFor(q) {
  for (let i = 0; i < ASKS_FOR.length; i++) if (ASKS_FOR[i][0].test(q)) return ASKS_FOR[i][1];
  return null;
}
const inList = function (list) { return function (v) { return arr(list).indexOf(v) >= 0; }; };
const IS_A = {
  name: inList(NAMES), day: inList(D.days), colour: inList(D.colors), city: inList(D.cities), transport: inList(D.transport),
  job: inList(D.jobs), hobby: inList(D.hobbies), food: inList(D.foods), thing: inList(D.things),
  time: function (v) { return /^([1-9]|1\d|2[0-3]):[0-5]\d$/.test(v); },
  number: function (v) { return /^[1-9]\d*$/.test(v); }
};
const SLOT_HOLDS = { name: 'name', name2: 'name', day: 'day', time: 'time', time2: 'time', transport: 'transport', city: 'city', city2: 'city',
  color: 'colour', n: 'number', price: 'number', plat: 'number', room: 'number', thing: 'thing', job: 'job', food: 'food', hobby: 'hobby' };

// "the parcel", "the bag" …: whatever a question refers to must have come up in the story.
// A few are worded differently in the stories; the generic ones need no mention.
const SAID_AS = { journey: 'took the', traveller: 'took the', gifts: 'brought a', things: 'inside were', food: 'served', arrival: 'arrived at',
  person: '', job: '' };
function refersTo(q) {
  const out = [], re = /\bthe (\w+)/g;
  let mm;
  while ((mm = re.exec(q))) out.push(mm[1] in SAID_AS ? SAID_AS[mm[1]] : mm[1]);
  return out;
}

// Each question, with a pattern that reads its answer back out of the sentence that states it.
const escRe = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
const STORY_Q = {};
arr(D.stories).forEach(function (st) {
  arr(st.lines).forEach(function (ln) {
    Object.keys(ln.q).forEach(function (slot) {
      const src = ln.t.split(/\{(\w+)\}/).map(function (s, i) { return i % 2 ? (s === slot ? '(\\S+?)' : '\\S+?') : escRe(s); }).join('');
      STORY_Q[ln.q[slot]] = new RegExp('^' + src + '$');
    });
  });
});

test('story-recall: each question is answered by one sentence of the story, and the keyed option is what that sentence says', function () {
  sweep('story-recall', function (p) {
    const text = arr(p.text), qs = arr(p.qs);
    text.forEach(function (line) {
      assert.ok(typeof line === 'string' && line.length > 10 && line === line.trim(), 'blank line');
      assert.ok(!/[{}]|undefined|NaN/.test(line), 'unfilled gap in: ' + line);
      assert.match(line, /^[A-Z0-9].*\.$/);
    });
    distinct(text, 'the story');
    assert.ok(qs.length >= 3 && qs.length <= 12);
    distinct(qs.map(function (x) { return x.q; }), 'the questions');
    const whole = text.join(' ').toLowerCase();
    qs.forEach(function (x) {
      const re = STORY_Q[x.q];
      assert.ok(re, 'unknown question: ' + x.q);
      const said = text.map(function (line) { return re.exec(line); }).filter(Boolean);
      assert.strictEqual(said.length, 1, '"' + x.q + '" is answered by ' + said.length + ' sentences of the story');
      keyed(x.options, x.a, said[0][1], 4, x.q);
      refersTo(x.q).forEach(function (w) {
        assert.ok(whole.indexOf(w) >= 0, '"' + x.q + '" asks about "' + w + '", which the story never mentions');
      });
      const sort = asksFor(x.q);
      arr(x.options).forEach(function (o) { assert.ok(IS_A[sort](o), '"' + o + '" is not a ' + sort + ' (' + x.q + ')'); });
    });
  });
  grows('story-recall', function (p) { return p.text.length; }, 2, 30);
  grows('story-recall', function (p) { return p.qs.length; }, 3, 12);
});

// ── memory palace ───────────────────────────────────────────────────────
test('palace-list: the keyed option is the thing left at that stop; the route is fixed and no thing is itself a stop', function () {
  sweep('palace-list', function (p) {
    const places = arr(p.places), items = arr(p.items), k = items.length;
    assert.strictEqual(places.length, k, 'one thing per stop');
    assert.deepStrictEqual(places, arr(D.loci).slice(0, k), 'always the same walk from the front door');
    items.forEach(function (w) {
      assert.ok(isWord(w), 'not a word: ' + w);
      assert.ok(places.indexOf(w) < 0, 'the thing to remember, "' + w + '", is also the name of a stop on the route');
    });
    distinct(items, 'the things');
    const tests = arr(p.tests);
    assert.ok(tests.length >= Math.min(k, 4) && tests.length <= k);
    distinct(tests.map(function (x) { return x.i; }), 'the stops asked');
    tests.forEach(function (x) {
      assert.ok(isInt(x.i) && x.i >= 0 && x.i < k, 'no such stop: ' + x.i);
      keyed(x.options, x.a, items[x.i], 4, 'at the ' + places[x.i]);
      arr(x.options).forEach(function (o) { assert.ok(items.indexOf(o) >= 0, 'option "' + o + '" was never on the route'); });
    });
    showTimes(p);
  });
  grows('palace-list', function (p) { return p.items.length; }, 4, D.loci.length);
});

// ── delayed recall ──────────────────────────────────────────────────────
test('delayed recall: the study list, both sets of lures and the quick check are well-formed', function () {
  ['recall-study', 'recall-test', 'recall-next'].forEach(function (id) {
    assert.strictEqual(sk(id).planned, true, id + ' is scheduled by the workout, not picked');
    sweep(id, function (p) {
      const words = arr(p.words), l0 = arr(p.l0), l1 = arr(p.l1), l2 = arr(p.l2), check = arr(p.check);
      const all = words.concat(l0, l1, l2);
      all.forEach(function (w) { assert.ok(isWord(w), 'not a word: ' + w); });
      distinct(all, 'studied words and lures together');
      assert.ok(l1.length >= Math.min(words.length, 5) && l2.length >= Math.min(words.length, 5), 'enough lures for both tests');
      distinct(check.map(function (x) { return x.w; }), 'the quick check');
      let olds = 0;
      check.forEach(function (x) {
        const was = words.indexOf(x.w) >= 0;
        assert.ok(x.old === 0 || x.old === 1);
        assert.strictEqual(x.old, was ? 1 : 0, '"' + x.w + '" was ' + (was ? '' : 'not ') + 'on the list');
        assert.ok(was || (l1.indexOf(x.w) < 0 && l2.indexOf(x.w) < 0), 'the quick check uses up a lure of a later test');
        if (was) olds++;
      });
      assert.ok(olds >= 1 && olds < check.length, 'the quick check has both kinds of word');
      showTimes(p);
    });
    grows(id, function (p) { return p.words.length; }, 3, 30);
  });
});

test('delayed recall: a stored list is offered once at the end of the workout and once on a later day', function () {
  const A = loadApp(), rc = A.mem.recall, day = 20000;
  assert.strictEqual(rc.pending(1, day), null);
  assert.strictEqual(rc.pending(2, day), null);
  const p = A.skills['recall-study'].gen(6, A.rng(11));
  rc.store(day, p);
  let l = rc.pending(1, day);
  assert.ok(l, 'today\'s list is waiting for the end of the workout');
  assert.deepStrictEqual(arr(l.w), arr(p.words));
  assert.deepStrictEqual(arr(l.l1), arr(p.l1));
  assert.deepStrictEqual(arr(l.l2), arr(p.l2));
  assert.strictEqual(rc.pending(2, day), null, 'not a next-day list on the day it was learned');
  assert.strictEqual(rc.pending(1, day + 1), null, 'yesterday\'s list is not "the list from the start of this workout"');

  // the saved state is plain JSON and works the same after a save and load
  plain(A.state.recall, 'state.recall');
  A.state.recall = JSON.parse(JSON.stringify(A.state.recall));
  l = rc.pending(1, day);
  assert.deepStrictEqual(arr(l.w), arr(p.words));
  l.t1 = 1;                                           // what the test screen does once the list was asked
  assert.strictEqual(rc.pending(1, day), null, 'not asked twice in one workout');
  assert.strictEqual(rc.pending(2, day + 1), l, 'asked again the next day');
  assert.strictEqual(rc.pending(2, day + 60), null, 'a list from long ago is dropped');
  l.t2 = 1;
  assert.strictEqual(rc.pending(2, day + 1), null, 'not asked twice the next day');

  // studying again on the same day replaces that day's list; next-day recall takes the newest earlier list
  const p2 = A.skills['recall-study'].gen(6, A.rng(12)), p3 = A.skills['recall-study'].gen(6, A.rng(13));
  rc.store(day, p2);
  assert.strictEqual(rc.lists().length, 1);
  assert.deepStrictEqual(arr(rc.pending(1, day).w), arr(p2.words));
  rc.store(day + 1, p3);
  assert.deepStrictEqual(arr(rc.pending(1, day + 1).w), arr(p3.words));
  assert.deepStrictEqual(arr(rc.pending(2, day + 1).w), arr(p2.words));
  assert.deepStrictEqual(arr(rc.pending(2, day + 2).w), arr(p3.words));
  for (let d = 2; d < 8; d++) rc.store(day + d, p);
  assert.ok(rc.lists().length <= 3, 'old lists do not pile up in the save');
  distinct(arr(rc.lists()).map(function (x) { return x.day; }), 'stored days');
});

test('delayed recall: the test screen keys "Yes" for the stored words and "No" for that test\'s lures', async function () {
  // The questions are put together by the screen, which needs a browser. Run it here in the
  // app's own realm with stub widgets, and catch each yes/no question on its way to the player.
  const A = loadApp();
  ['mem-nback', 'mem-recall-study', 'mem-recall-test'].forEach(function (k) { delete A.engines[k]; });
  A.ui = { h: function () { return {}; }, svg: function () { return {}; } };
  A.store.saveSoon = function () {};
  let asked = [];
  A.ask.say = function () { return Promise.resolve(); };
  A.ask.choice = function (ctx, q) { asked.push(q); return Promise.resolve({ ok: true, ms: 1 }); };
  new A.hash.constructor(fs.readFileSync(path.join(ROOT, 'js/engines/memory.js'), 'utf8'))();
  const today = 20000;
  A.clock.day = function () { return today; };

  for (const c of [['recall-test', 1], ['recall-next', 2]]) {
    const id = c[0], phase = c[1];
    assert.strictEqual(A.skills[id].phase, phase);
    for (const L of [1, 2, 3, 4, 6, 9, 12, 20, 60, 500]) {
      for (let k = 0; k < 8; k++) {
        const p = A.skills['recall-study'].gen(L, A.rng(L * 31 + k));
        const words = arr(p.words), lures = arr(phase === 1 ? p.l1 : p.l2);
        A.state.recall = null;
        A.mem.recall.store(phase === 1 ? today : today - 1, p);
        asked = [];
        const res = await A.engines['mem-recall-test'].run({ skill: A.skills[id], level: L, rng: A.rng(k + 1), round: { n: 2 }, progress: function () {} });
        const about = id + ' level ' + L + ' seed ' + k;
        assert.ok(asked.length >= 8, about + ': only ' + asked.length + ' questions');
        distinct(asked.map(function (q) { return q.q; }), about + ': the test');
        let olds = 0;
        asked.forEach(function (q) {
          assert.deepStrictEqual(arr(q.options), ['Yes', 'No']);
          const was = words.indexOf(q.q) >= 0;
          assert.strictEqual(q.a, was ? 0 : 1, about + ': "' + q.q + '" was ' + (was ? '' : 'not ') + 'on the list');
          assert.ok(was || lures.indexOf(q.q) >= 0, about + ': "' + q.q + '" is not a lure kept for this test');
          if (was) olds++;
        });
        assert.strictEqual(olds * 2, asked.length, about + ': as many old words as new ones');
        assert.strictEqual(res.score, 1, about + ': all answers as keyed is a full score');
        assert.strictEqual(A.mem.recall.pending(phase, today), null, about + ': the list is marked as tested');
      }
    }
  }
});

test('delayed recall: a workout studies the list early and tests it last; next-day recall shows up only when a list is waiting', function () {
  const A = loadApp();
  const times = function (plan, id) { return plan.filter(function (x) { return x === id; }).length; };
  for (let day = 20000; day < 20040; day++) {
    const ids = function (set) { return arr(A.planner.build(day, set)).map(function (it) { return it.s || it.k; }); };
    A.state.recall = null;
    let plan = ids(0);
    assert.strictEqual(times(plan, 'recall-study'), 1);
    assert.strictEqual(times(plan, 'recall-test'), 1);
    assert.strictEqual(times(plan, 'recall-next'), 0, 'nothing from last time when no list is stored');
    assert.strictEqual(plan[plan.length - 1], 'recall-test', 'the delayed test closes the workout');
    assert.ok(plan.length - 1 - plan.indexOf('recall-study') >= 2, 'other exercises come between study and test: ' + plan);

    A.mem.recall.store(day - 1, A.skills['recall-study'].gen(3, A.rng(day)));
    plan = ids(0);
    assert.strictEqual(times(plan, 'recall-next'), 1, 'yesterday\'s list comes back');
    assert.ok(plan.indexOf('recall-next') < plan.indexOf('recall-study'), 'the old list is tested before a new one is learned');
    assert.strictEqual(plan[plan.length - 1], 'recall-test');
    assert.ok(ids(1).every(function (x) { return !/^recall-/.test(x); }), 'extra sets carry no delayed recall');

    for (let i = 0; i < 20; i++) {
      const s = A.planner.pickSkill('memory', A.rng(day * 31 + i), {}, day);
      assert.ok(s && !s.planned, 'the normal picker chose ' + (s && s.id));
    }
  }
});

// ── content ─────────────────────────────────────────────────────────────
test('memory content: no blank or repeated entries in any list; the stories are well-formed', function () {
  const LISTS = ['nouns', 'namesF', 'namesM', 'jobs', 'cities', 'days', 'colors', 'transport', 'hobbies', 'foods', 'things',
    'consonants', 'nbackLetters', 'loci', 'shapes', 'shapeNames'];
  Object.keys(D).forEach(function (k) {
    if (Array.isArray(D[k]) && typeof D[k][0] === 'string') assert.ok(LISTS.indexOf(k) >= 0, 'list ' + k + ' is not checked here');
  });
  LISTS.forEach(function (k) {
    const list = arr(D[k]);
    assert.ok(list.length >= 5, k + ' is nearly empty');
    list.forEach(function (w) { assert.ok(typeof w === 'string' && w.length > 0 && w === w.trim(), 'blank or padded entry in ' + k); });
    distinct(list.map(function (w) { return w.toLowerCase(); }), k);
  });
  // one plain word each, where a sentence or an answer tile needs one
  ['nouns', 'jobs', 'days', 'colors', 'transport', 'hobbies', 'foods', 'things'].forEach(function (k) {
    arr(D[k]).forEach(function (w) { assert.match(w, k === 'days' ? /^[A-Z][a-z]+$/ : /^[a-z]+$/, k); });
  });
  ['namesF', 'namesM', 'cities'].forEach(function (k) { arr(D[k]).forEach(function (w) { assert.match(w, /^[A-Z][a-z]+$/, k); }); });
  distinct(NAMES, 'female and male names together');
  ['consonants', 'nbackLetters'].forEach(function (k) { arr(D[k]).forEach(function (w) { assert.match(w, /^[B-DF-HJ-NP-TV-Z]$/, k); }); });
  assert.strictEqual(D.shapes.length, D.shapeNames.length, 'every shape has a name');
  assert.ok(isInt(D.nColors) && D.nColors >= 2);

  // stories: every gap is a known slot, every question asks about a slot its own sentence states,
  // its wording asks for what that slot holds, and no two sentences share a question
  const questions = [];
  assert.ok(D.stories.length >= 2);
  distinct(arr(D.stories).map(function (st) { return st.id; }), 'story ids');
  arr(D.stories).forEach(function (st) {
    assert.ok(st.lines.length >= 2, st.id);
    arr(st.lines).forEach(function (ln) {
      const gaps = (ln.t.match(/\{\w+\}/g) || []).map(function (s) { return s.slice(1, -1); });
      gaps.forEach(function (s) { assert.ok(s in SLOT_HOLDS, st.id + ': unknown gap {' + s + '}'); });
      distinct(gaps, st.id + ': gaps of "' + ln.t + '"');
      assert.ok(!/[{}]/.test(ln.t.replace(/\{\w+\}/g, '')), st.id + ': stray brace in "' + ln.t + '"');
      assert.ok(Object.keys(ln.q).length >= 1, st.id + ': a sentence with nothing to ask');
      Object.keys(ln.q).forEach(function (slot) {
        const q = ln.q[slot];
        assert.ok(gaps.indexOf(slot) >= 0, st.id + ': "' + q + '" asks about {' + slot + '}, which its sentence does not state');
        assert.match(q, /^[A-Z][^{}]*\?$/);
        assert.strictEqual(asksFor(q), SLOT_HOLDS[slot], st.id + ': "' + q + '" is keyed to {' + slot + '}');
        questions.push(q);
      });
    });
  });
  distinct(questions, 'story questions');
});
