/* MindReps — memory exercises. Generators only (pure, seeded, no DOM); the
 * screens live in js/engines/memory.js. Problems are plain data, and every
 * recall problem carries its own `target` so tests can check it. */
(function (g) {
  'use strict';
  var MR = g.MR, t = MR.t, D = MR.memdata;

  function def(id, o) { o.id = id; o.domain = 'memory'; o.engine = o.engine || 'items'; return MR.registerSkill(o); }
  function un(skill, level) { return { skill: skill, level: level }; }
  function grow(L, from, per, cap) { return Math.min(cap, Math.max(0, Math.floor((L - from) / per))); }
  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  // rounds get shorter as each item gets longer
  function trials(len, a, b) { return len <= a ? 5 : len <= b ? 4 : 3; }
  function showMs(L, start, step, floor) { return Math.max(floor, start - step * (L - 1)); }
  function without(arr, taken) {
    var set = {};
    taken.forEach(function (x) { set[x] = 1; });
    return arr.filter(function (x) { return !set[x]; });
  }

  var M = MR.mem = { grow: grow };

  // ── Scoring (pure; the screens in js/engines/memory.js call these) ──────
  // Order recall. Credit is the longest run of answers that are in the right
  // relative order, over the longer of the two lengths, so one slip or one
  // dropped item costs one item instead of the whole trial.
  //   M.match(['4','9','7'], ['4','1','9','7']) -> { len: 3, score: 0.75, inInput: [1,1,1], inTarget: [1,0,1,1] }
  M.match = function (input, target) {
    var a = input.map(String), b = target.map(String), n = a.length, m = b.length, T = [], i, j;
    for (i = 0; i <= n; i++) { T.push([]); for (j = 0; j <= m; j++) T[i].push(0); }
    for (i = n - 1; i >= 0; i--) {
      for (j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    }
    var inI = a.map(function () { return 0; }), inT = b.map(function () { return 0; });
    i = 0; j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { inI[i] = 1; inT[j] = 1; i++; j++; }
      else if (T[i + 1][j] >= T[i][j + 1]) i++;
      else j++;
    }
    return { len: T[0][0], score: T[0][0] / Math.max(n, m, 1), inInput: inI, inTarget: inT };
  };
  // Yes/no judgements (recognition, n-back): hit rate minus false-alarm rate,
  // so answering "yes" to everything scores nothing.
  M.detect = function (hits, targets, falseAlarms, nonTargets) {
    return clamp((targets ? hits / targets : 1) - (nonTargets ? falseAlarms / nonTargets : 0), 0, 1);
  };
  // Matching pairs: full marks at or under par, sliding to zero at the cap.
  M.pairsScore = function (moves, par, cap) {
    return moves <= par ? 1 : clamp(1 - (moves - par) / Math.max(1, cap - par), 0, 1);
  };

  // ══ Span: hold a sequence, give it back ════════════════════════════════

  // digits with no immediate repeats and no three-step runs like 4-5-6
  function digitSeq(r, len) {
    var out = [];
    while (out.length < len) {
      var d = r.int(0, 9), n = out.length;
      if (n && d === out[n - 1]) continue;
      if (n >= 2 && Math.abs(d - out[n - 1]) === 1 && d - out[n - 1] === out[n - 1] - out[n - 2]) continue;
      out.push(d);
    }
    return out;
  }
  function ordered(items, order) {
    if (order === 'back') return items.slice().reverse();
    if (order === 'sort') return items.slice().sort(function (a, b) { return a - b; });
    return items.slice();
  }
  M.ordered = ordered;

  function digitSpan(order, lenOf) {
    return function (L, r) {
      var items = digitSeq(r, lenOf(L));
      return { mode: 'digits', order: order, items: items, target: ordered(items, order), showMs: showMs(L, 1000, 20, 350), gapMs: 250 };
    };
  }
  function lenFwd(L) { return Math.min(16, 3 + Math.floor(L / 2)); }
  function lenBack(L) { return Math.min(14, 2 + Math.floor((L + 1) / 2)); }
  function lenSort(L) { return Math.min(14, 3 + Math.floor(L / 2)); }

  def('span-digits', {
    group: 'span', name: 'Digit span', desc: 'Hold a string of digits, then type it back', icon: '123',
    lesson: 'mem-chunking', ask: 'mem-span',
    how: 'Watch the digits one by one. When they stop, type them in the same order.',
    n: function (L) { return trials(lenFwd(L), 6, 9); },
    time: function (L) { return 2 + 0.9 * lenFwd(L); },
    gen: digitSpan('fwd', lenFwd)
  });

  def('span-digits-back', {
    group: 'span', name: 'Digit span, backwards', desc: 'Type the digits back in reverse order', icon: '321',
    unlock: un('span-digits', 3), ask: 'mem-span',
    how: 'Watch the digits, then type them starting from the last one.',
    n: function (L) { return trials(lenBack(L), 5, 8); },
    time: function (L) { return 3 + 1.2 * lenBack(L); },
    gen: digitSpan('back', lenBack)
  });

  def('span-digits-sort', {
    group: 'span', name: 'Digit span, sorted', desc: 'Type the digits back from smallest to largest', icon: '1<2',
    unlock: un('span-digits-back', 3), ask: 'mem-span',
    how: 'Watch the digits, then type them sorted from the smallest to the largest.',
    n: function (L) { return trials(lenSort(L), 5, 8); },
    time: function (L) { return 3 + 1.2 * lenSort(L); },
    gen: digitSpan('sort', lenSort)
  });

  function lenLetters(L) { return Math.min(11, 3 + Math.floor(L / 2)); }
  def('span-letters', {
    group: 'span', name: 'Letter span', desc: 'Remember a run of letters in order', icon: 'ABC',
    unlock: un('span-digits', 2), ask: 'mem-span',
    how: 'Watch the letters one by one, then tap them in the same order.',
    n: function (L) { return trials(lenLetters(L), 5, 8); },
    time: function (L) { return 2 + lenLetters(L); },
    gen: function (L, r) {
      var pool = r.sample(D.consonants, 12).sort();
      var items = r.sample(pool, lenLetters(L));
      return { mode: 'letters', order: 'fwd', items: items, target: items.slice(), pool: pool, showMs: showMs(L, 1000, 20, 350), gapMs: 250 };
    }
  });

  function lenWords(L) { return Math.min(12, 2 + Math.floor((L + 1) / 2)); }
  def('span-words', {
    group: 'span', name: 'Word span', desc: 'Remember a run of words in order', icon: 'abc',
    unlock: un('span-letters', 3), lesson: 'mem-link', ask: 'mem-span',
    how: 'Read the words one by one, then tap them in the order they came. Some extra words are mixed in.',
    n: function (L) { return trials(lenWords(L), 4, 7); },
    time: function (L) { return 2.5 + 1.3 * lenWords(L); },
    gen: function (L, r) {
      var len = lenWords(L), lures = Math.min(6, 2 + Math.floor(L / 4));
      var picked = r.sample(D.nouns, len + lures);
      var items = picked.slice(0, len);
      return { mode: 'words', order: 'fwd', items: items, target: items.slice(), pool: r.shuffle(picked), showMs: showMs(L, 1300, 25, 600), gapMs: 250 };
    }
  });

  function lenShapes(L) { return Math.min(12, 3 + Math.floor(L / 2)); }
  def('order-shapes', {
    group: 'span', name: 'Shape order', desc: 'Shapes appear one by one. Put them back in order', icon: '1st',
    unlock: un('pattern-grid', 3), ask: 'mem-span',
    how: 'Watch the shapes one by one. Then tap them in the order they appeared.',
    n: function (L) { return trials(lenShapes(L), 5, 8); },
    time: function (L) { return 2 + 1.1 * lenShapes(L); },
    gen: function (L, r) {
      var len = lenShapes(L), items;
      if (L < 8) {
        // easy: every shape is different
        items = r.sample(D.shapes.map(function (_, i) { return i; }), len).map(function (s) { return s * D.nColors + r.int(0, D.nColors - 1); });
      } else {
        // harder: a few shapes in several colours, so both have to be remembered
        var shapes = r.sample(D.shapes.map(function (_, i) { return i; }), Math.max(2, Math.ceil(len / 3))), all = [];
        shapes.forEach(function (s) { for (var c = 0; c < D.nColors; c++) all.push(s * D.nColors + c); });
        items = r.sample(all, len);
      }
      return { mode: 'shapes', order: 'fwd', items: items, target: items.slice(), pool: r.shuffle(items), showMs: showMs(L, 1100, 25, 450), gapMs: 250 };
    }
  });

  // ── Spatial span (block tapping) ───────────────────────────────────────
  function corsiCols(L) { return L <= 3 ? 3 : L <= 10 ? 4 : 5; }
  function corsiLen(L) { return Math.min(16, 2 + Math.floor((L + 1) / 2)); }
  function corsiLenBack(L) { return Math.min(14, 2 + Math.floor((L + 2) / 3)); }
  function corsi(back, lenOf) {
    return function (L, r) {
      var cols = corsiCols(L), cells = cols * cols, len = Math.min(cells - 2, lenOf(L));
      var all = [];
      for (var i = 0; i < cells; i++) all.push(i);
      var seq = r.sample(all, len);
      return { cols: cols, cells: cells, seq: seq, back: back, target: back ? seq.slice().reverse() : seq.slice(), showMs: showMs(L, 750, 15, 300), gapMs: 220 };
    };
  }
  def('span-spatial', {
    group: 'span', name: 'Block tapping', desc: 'Blocks light up one by one. Tap them in the same order', icon: 'tap\u2192',
    ask: 'mem-corsi',
    how: 'Watch the blocks light up. Then tap the same blocks in the same order.',
    n: function (L) { return trials(corsiLen(L), 5, 8); },
    time: function (L) { return 1.5 + 0.7 * corsiLen(L); },
    gen: corsi(false, corsiLen)
  });
  def('span-spatial-back', {
    group: 'span', name: 'Block tapping, backwards', desc: 'Tap the blocks in reverse order', icon: 'tap\u2190',
    unlock: un('span-spatial', 3), ask: 'mem-corsi',
    how: 'Watch the blocks light up. Then tap them starting from the last one.',
    n: function (L) { return trials(corsiLenBack(L), 4, 7); },
    time: function (L) { return 2 + 0.9 * corsiLenBack(L); },
    gen: corsi(true, corsiLenBack)
  });

  // ── Pattern grid ───────────────────────────────────────────────────────
  function patCols(L) { return L <= 2 ? 3 : L <= 6 ? 4 : L <= 12 ? 5 : L <= 20 ? 6 : 7; }
  function patCount(L) { var c = patCols(L); return Math.min(Math.floor(c * c * 0.45), 3 + Math.floor(L * 0.9)); }
  def('pattern-grid', {
    group: 'span', name: 'Pattern grid', desc: 'A pattern flashes on a grid. Rebuild it from memory', icon: '#',
    ask: 'mem-pattern',
    how: 'Some squares light up for a moment. When they go dark, tap the squares that were lit.',
    n: function (L) { var k = patCount(L); return k <= 6 ? 6 : k <= 10 ? 5 : 4; },
    time: function (L) { return 1.5 + 0.6 * patCount(L); },
    gen: function (L, r) {
      var cols = patCols(L), all = [];
      for (var i = 0; i < cols * cols; i++) all.push(i);
      var cells = r.sample(all, patCount(L)).sort(function (a, b) { return a - b; });
      return { cols: cols, rows: cols, cells: cells, showMs: clamp(900 + cells.length * 220 - 25 * L, 700, 5000) };
    }
  });

  // ══ Working memory ═════════════════════════════════════════════════════

  // n-back streams. Positions are cells of a 3 × 3 board without the centre.
  var NB_CELLS = [0, 1, 2, 3, 5, 6, 7, 8];
  M.NB_CELLS = NB_CELLS;
  function nbChannel(r, N, S, nvals, lure) {
    var T = N + S, nt = Math.max(4, Math.round(S * 0.3)), idx = [], i;
    for (i = N; i < T; i++) idx.push(i);
    var isT = {};
    r.sample(idx, nt).forEach(function (k) { isT[k] = 1; });
    var vals = [], flags = [];
    for (i = 0; i < T; i++) {
      if (isT[i]) { vals.push(vals[i - N]); flags.push(1); continue; }
      var v = -1;
      // a near miss: the item from one step too far back
      if (i >= N + 1 && r.chance(lure) && vals[i - N - 1] !== vals[i - N]) v = vals[i - N - 1];
      if (v < 0) { do { v = r.int(0, nvals - 1); } while (i >= N && v === vals[i - N]); }
      vals.push(v); flags.push(0);
    }
    return { vals: vals, flags: flags };
  }
  function nbN(L, band) { return Math.min(9, 1 + Math.floor((L - 1) / band)); }
  function nbS(L) { return Math.min(32, 20 + Math.floor(L / 3)); }
  function nback(kind, band) {
    return function (L, r) {
      var N = nbN(L, band), S = nbS(L), step = (L - 1) % band;
      var lure = Math.min(0.35, 0.05 + 0.03 * L);
      var p = { N: N, kind: kind, S: S, pos: null, ltr: null, tp: null, tl: null,
        isi: Math.max(1700, 2800 - 150 * step - 12 * L), show: 650 };
      if (kind !== 'letter') { var a = nbChannel(r, N, S, NB_CELLS.length, lure); p.pos = a.vals.map(function (v) { return NB_CELLS[v]; }); p.tp = a.flags; }
      if (kind !== 'pos') { var b = nbChannel(r, N, S, D.nbackLetters.length, lure); p.ltr = b.vals.map(function (v) { return D.nbackLetters[v]; }); p.tl = b.flags; }
      return p;
    };
  }
  var NB_HOW = 'Each item is compared with the one a fixed number of steps before it. Tap Match only when they are the same.';
  def('nback-pos', {
    group: 'working', name: 'N-back: position', desc: 'Is the square where it was a few steps ago?', icon: 'n\u2190',
    engine: 'mem-nback', how: NB_HOW,
    n: nbS, time: 1.6,
    gen: nback('pos', 4)
  });
  def('nback-letter', {
    group: 'working', name: 'N-back: letters', desc: 'Is the letter the same as a few steps ago?', icon: 'nA',
    engine: 'mem-nback', unlock: un('nback-pos', 3), how: NB_HOW,
    n: nbS, time: 1.6,
    gen: nback('letter', 4)
  });
  def('nback-dual', {
    group: 'working', name: 'Dual n-back', desc: 'Track the square and the letter at the same time', icon: '2n',
    engine: 'mem-nback', unlock: un('nback-letter', 4),
    how: 'Two streams at once. Tap Position when the square repeats, Letter when the letter repeats. Sometimes both.',
    n: nbS, time: 1.8,
    gen: nback('dual', 5)
  });

  // ── Operation span ─────────────────────────────────────────────────────
  function equation(L, r) {
    var T = MR.TIMES, Mn = MR.MINUS, lhs, val, a, b, c;
    if (L <= 3) {
      a = r.int(2, 9); b = r.int(1, 9);
      if (r.chance(0.5) || a <= b) { lhs = a + ' + ' + b; val = a + b; } else { lhs = a + ' ' + Mn + ' ' + b; val = a - b; }
    } else if (L <= 8) {
      a = r.int(2, 9); b = r.int(2, 9); c = r.int(1, 9);
      if (r.chance(0.5)) { lhs = a + ' ' + T + ' ' + b + ' + ' + c; val = a * b + c; } else { lhs = a + ' ' + T + ' ' + b + ' ' + Mn + ' ' + c; val = a * b - c; }
    } else {
      a = r.int(3, 12); b = r.int(3, 9); c = r.int(2, Math.min(60, 10 + 2 * L));
      if (r.chance(0.5)) { lhs = a + ' ' + T + ' ' + b + ' + ' + c; val = a * b + c; } else { lhs = c + ' + ' + a + ' ' + T + ' ' + b; val = c + a * b; }
    }
    var ok = r.chance(0.5), shown = val;
    if (!ok) { do { shown = val + r.pick([-10, -2, -1, 1, 2, 10]); } while (shown === val || shown < 0); }
    return { eq: lhs + ' = ' + MR.fmt(shown), ok: ok };
  }
  function ospanLen(L) { return Math.min(9, 2 + Math.floor(L / 2)); }
  def('op-span', {
    group: 'working', name: 'Operation span', desc: 'Check sums while holding letters in mind', icon: '+A',
    unlock: un('span-letters', 3), ask: 'mem-ospan',
    how: 'Say whether each sum is right, then note the letter that follows. At the end, tap the letters in order. Both parts count.',
    n: function (L) { var k = ospanLen(L); return k <= 3 ? 4 : k <= 5 ? 3 : 2; },
    time: function (L) { return 2 + ospanLen(L); },
    gen: function (L, r) {
      var k = ospanLen(L), pool = r.sample(D.consonants, 12).sort(), letters = r.sample(pool, k), steps = [];
      for (var i = 0; i < k; i++) { var e = equation(L, r); steps.push({ eq: e.eq, ok: e.ok, letter: letters[i] }); }
      return { steps: steps, pool: pool, target: letters.slice(), showMs: showMs(L, 1000, 15, 600) };
    }
  });

  // ── Keep count ─────────────────────────────────────────────────────────
  function cntM(L) { return Math.min(5, 2 + Math.floor(L / 4)); }
  function cntE(L) { return Math.min(20, 3 + L); }
  def('counters', {
    group: 'working', name: 'Keep count', desc: 'Track several running totals at once', icon: '+1',
    unlock: un('span-digits-back', 2), ask: 'mem-counters',
    how: 'Each box holds a number. Changes flash one at a time: keep every total in your head, then type them in.',
    n: function (L) { return cntE(L) <= 8 ? 3 : 2; },
    time: 4,
    gen: function (L, r) {
      var m = cntM(L), E = cntE(L), maxD = L <= 2 ? 1 : L <= 7 ? 2 : 3, names = 'ABCDE'.slice(0, m).split('');
      var start = [], cur, events = [], i;
      for (i = 0; i < m; i++) start.push(L <= 4 ? 0 : r.int(0, 9));
      cur = start.slice();
      for (i = 0; i < E; i++) {
        var c = i < m ? i : r.int(0, m - 1);                       // every box changes at least once
        if (i >= m && events[i - 1].i === c && m > 1) c = (c + 1 + r.int(0, m - 2)) % m;
        var d = r.int(1, maxD);
        if (L >= 3 && cur[c] - d >= 0 && r.chance(0.35)) d = -d;
        if (cur[c] + d > 30) d = -Math.abs(d);
        cur[c] += d;
        events.push({ i: c, d: d });
      }
      // shuffle which box the first m events hit, so the order is not A, B, C …
      var perm = r.shuffle(names.map(function (_, k) { return k; }));
      events.forEach(function (e) { e.i = perm[e.i]; });
      var st2 = [], fin = [];
      for (i = 0; i < m; i++) { st2[perm[i]] = start[i]; fin[perm[i]] = cur[i]; }
      return { names: names, start: st2, events: events, final: fin, showMs: showMs(L, 1800, 40, 700) };
    }
  });

  // ── Matching pairs ─────────────────────────────────────────────────────
  var PAIR_BOARDS = [[3, 2], [4, 2], [4, 3], [4, 4], [4, 4], [4, 5], [4, 5], [4, 6], [4, 6], [4, 6], [5, 6], [5, 6], [5, 6], [5, 6], [6, 6]];
  function pairBoard(L) { return PAIR_BOARDS[Math.min(L, PAIR_BOARDS.length) - 1]; }
  function symbolSet(r, k, confusable) {
    var shapes = D.shapes.map(function (_, i) { return i; }), out = [];
    if (!confusable) {
      r.sample(shapes, Math.min(k, shapes.length)).forEach(function (s) { out.push(s * D.nColors + r.int(0, D.nColors - 1)); });
      return out.slice(0, k);
    }
    r.sample(shapes, Math.ceil(k / 3)).forEach(function (s) {
      r.sample([0, 1, 2, 3, 4, 5], 3).forEach(function (c) { out.push(s * D.nColors + c); });
    });
    return r.shuffle(out).slice(0, k);
  }
  M.symbolSet = symbolSet;
  def('pairs', {
    group: 'working', name: 'Matching pairs', desc: 'Find the pairs in as few flips as you can', icon: 'AA',
    ask: 'mem-pairs',
    how: 'Turn over two cards at a time. Remember where things are and clear the board in as few turns as you can.',
    n: function (L) { return L <= 2 ? 2 : 1; },
    time: function (L) { return Math.max(2, 3.2 - 0.05 * L); },
    gen: function (L, r) {
      var b = pairBoard(L), k = b[0] * b[1] / 2;
      var codes = symbolSet(r, k, L >= 8);
      var factor = Math.max(1.6, 2 - 0.02 * Math.max(0, L - PAIR_BOARDS.length));
      return { cols: b[0], rows: b[1], k: k, deck: r.shuffle(codes.concat(codes)), par: Math.ceil(k * factor), cap: 4 * k,
        flipMs: Math.max(400, 1000 - 15 * L) };
    }
  });

  // ── What changed? ──────────────────────────────────────────────────────
  function chgCols(L) { return L <= 2 ? 2 : L <= 6 ? 3 : L <= 12 ? 4 : 5; }
  def('what-changed', {
    group: 'working', name: 'What changed?', desc: 'One thing on the board changes. Spot it', icon: '\u2260',
    unlock: un('pattern-grid', 2), ask: 'mem-change',
    how: 'Study the board. It disappears and comes back with one square changed. Tap that square.',
    n: 8,
    time: function (L) { var c = chgCols(L); return 3 + 0.1 * c * c; },
    gen: function (L, r) {
      var cols = chgCols(L), cells = cols * cols, all = [], i;
      for (i = 0; i < D.shapes.length * D.nColors; i++) all.push(i);
      var before = r.sample(all, cells), changed = r.int(0, cells - 1), old = before[changed];
      var s = Math.floor(old / D.nColors), c = old % D.nColors, used = {}, cand = [];
      before.forEach(function (x) { used[x] = 1; });
      // how alike the replacement is: early levels change shape and colour, later ones only one of them
      var kind = L < 5 ? 'both' : L < 10 ? r.pick(['both', 'shape', 'colour']) : r.pick(['shape', 'colour']);
      all.forEach(function (x) {
        if (used[x]) return;
        var s2 = Math.floor(x / D.nColors), c2 = x % D.nColors;
        if (kind === 'both' && s2 !== s && c2 !== c) cand.push(x);
        if (kind === 'shape' && s2 !== s && c2 === c) cand.push(x);
        if (kind === 'colour' && s2 === s && c2 !== c) cand.push(x);
      });
      if (!cand.length) cand = without(all, before);
      var after = before.slice();
      after[changed] = r.pick(cand);
      return { cols: cols, rows: cols, before: before, after: after, changed: changed,
        showMs: clamp(600 + cells * 220 - 40 * L, 700, 6000), blankMs: 600 };
    }
  });

  // ══ Long-term: study now, recall after other things got in the way ═════

  function sameStart(r, pool, studied, n) {
    // lures that begin like studied words are harder to reject
    var first = {}, like = [], rest = [];
    studied.forEach(function (w) { first[w[0]] = 1; });
    r.shuffle(pool).forEach(function (w) { (first[w[0]] ? like : rest).push(w); });
    return like.concat(rest).slice(0, n);
  }

  function recogLen(L) { return Math.min(30, 5 + L); }
  def('word-recog', {
    group: 'longterm', name: 'Word list', desc: 'Study a list, then pick out the words that were on it', icon: 'list',
    lesson: 'mem-link', ask: 'mem-recog',
    how: 'Read each word. Afterwards words come up one at a time: say whether each one was on the list.',
    n: function (L) { return recogLen(L) >= 8 ? 1 : 2; },
    time: 2.2,
    gen: function (L, r) {
      var k = recogLen(L), T = Math.min(k, 12);
      var study = r.sample(D.nouns, k), rest = without(D.nouns, study);
      var news = L >= 6 ? sameStart(r, rest, study, T) : r.sample(rest, T);
      var test = r.shuffle(r.sample(study, T).map(function (w) { return { w: w, old: 1 }; })
        .concat(news.map(function (w) { return { w: w, old: 0 }; })));
      return { study: study, test: test, showMs: showMs(L, 1800, 40, 800) };
    }
  });

  function pairLen(L) { return Math.min(16, 3 + Math.floor(L / 2)); }
  def('pair-assoc', {
    group: 'longterm', name: 'Word pairs', desc: 'Learn pairs of words, then recall the partner', icon: 'a\u2013b',
    unlock: un('word-recog', 2), lesson: 'mem-link', ask: 'mem-pairs-recall',
    how: 'Each pair is shown once. Then you see one word and pick its partner. Picture the two things together.',
    n: function (L) { return pairLen(L) <= 4 ? 2 : 1; },
    time: 4,
    gen: function (L, r) {
      var k = pairLen(L), w = r.sample(D.nouns, 2 * k), pairs = [], i;
      for (i = 0; i < k; i++) pairs.push([w[2 * i], w[2 * i + 1]]);
      var order = r.sample(pairs.map(function (_, j) { return j; }), Math.min(k, 10));
      var tests = order.map(function (j) {
        var rev = L >= 8 && r.chance(0.5), side = rev ? 0 : 1;      // later levels also ask right-to-left
        var others = r.sample(pairs.filter(function (_, x) { return x !== j; }), 3).map(function (p) { return p[side]; });
        var options = r.shuffle(others.concat([pairs[j][side]]));
        return { cue: pairs[j][1 - side], options: options, a: options.indexOf(pairs[j][side]) };
      });
      return { pairs: pairs, tests: tests, showMs: showMs(L, 3200, 60, 1500) };
    }
  });

  // ── Names and faces ────────────────────────────────────────────────────
  // A face is a bundle of small integers; the engine draws it.
  var FACE_KEYS = ['skin', 'shape', 'hair', 'hairCol', 'glasses', 'beard', 'extra'];
  function faceDiff(a, b) { var n = 0; FACE_KEYS.forEach(function (k) { if (a[k] !== b[k]) n++; }); return n; }
  M.faceDiff = faceDiff;
  function makeFace(r, male) {
    return {
      skin: r.int(0, 4), shape: r.int(0, 2), hair: male ? r.int(0, 6) : r.int(1, 6), hairCol: r.int(0, 4),
      eyes: r.int(0, 2), brow: r.int(0, 2), mouth: r.int(0, 3),
      glasses: r.chance(0.6) ? 0 : r.int(1, 2),
      beard: male && r.chance(0.45) ? r.int(1, 2) : 0,
      extra: r.chance(0.55) ? 0 : r.int(1, 3), top: r.int(0, 5)
    };
  }
  function faceLen(L) { return Math.min(12, 2 + Math.floor((L + 1) / 2)); }
  def('names-faces', {
    group: 'longterm', name: 'Names and faces', desc: 'Meet a few people, then put names to faces', icon: ':)',
    lesson: 'mem-names', ask: 'mem-faces',
    how: 'Meet each person. Then the faces come back one at a time: pick the right name.',
    n: function (L) { return faceLen(L) <= 4 ? 2 : 1; },
    time: 4,
    gen: function (L, r) {
      var k = faceLen(L), minDiff = L < 8 ? 3 : 2, withJob = L >= 6;
      var f = r.shuffle(D.namesF), mN = r.shuffle(D.namesM), jobs = r.shuffle(D.jobs), people = [], fi = 0, mi = 0, i, j;
      for (i = 0; i < k; i++) {
        var male = r.chance(0.5), face, tries = 0, okFace;
        do {
          face = makeFace(r, male); okFace = true;
          for (j = 0; j < people.length; j++) if (faceDiff(face, people[j].face) < minDiff) okFace = false;
        } while (!okFace && ++tries < 80);
        var person = { face: face, name: male ? mN[mi++] : f[fi++], male: male ? 1 : 0 };
        if (withJob) person.job = jobs[i];
        people.push(person);
      }
      var tests = [];
      r.shuffle(people.map(function (_, x) { return x; })).forEach(function (x) {
        var p = people[x];
        var same = people.filter(function (q, y) { return y !== x; }).map(function (q) { return q.name; });
        var spare = (p.male ? mN.slice(mi) : f.slice(fi));
        var others = r.shuffle(same).slice(0, 3);
        for (j = 0; others.length < 3; j++) others.push(spare[j]);
        var options = r.shuffle(others.concat([p.name]));
        tests.push({ i: x, kind: 'name', options: options, a: options.indexOf(p.name) });
      });
      if (withJob) {
        r.sample(people.map(function (_, x) { return x; }), Math.ceil(k / 2)).forEach(function (x) {
          var p = people[x];
          var others = r.sample(without(D.jobs, [p.job]), 3);
          var options = r.shuffle(others.concat([p.job]));
          tests.push({ i: x, kind: 'job', options: options, a: options.indexOf(p.job) });
        });
      }
      return { people: people, tests: tests, showMs: showMs(L, 3500, 60, 1800) };
    }
  });

  // ── Long numbers ───────────────────────────────────────────────────────
  function numLen(L) { return Math.min(80, 6 + 2 * (L - 1)); }
  def('long-number', {
    group: 'longterm', name: 'Long numbers', desc: 'Memorise a long number, then type it out', icon: '3.14',
    unlock: un('span-digits', 4), lesson: 'mem-major', ask: 'mem-number',
    how: 'You get a little time to study the number. Group it into chunks, then type it from memory.',
    n: function (L) { var d = numLen(L); return d <= 10 ? 3 : d <= 20 ? 2 : 1; },
    time: function (L) { return 2 + 0.8 * numLen(L); },
    gen: function (L, r) {
      var d = numLen(L), seq = digitSeq(r, d);
      if (seq[0] === 0) { var d0 = r.int(1, 9); seq[0] = d0 === seq[1] ? d0 % 9 + 1 : d0; }   // a number does not start with 0
      return { digits: seq.join(''), chunk: d % 3 === 0 || d < 8 ? 3 : 4, studyMs: d * Math.max(600, 1100 - 15 * L) };
    }
  });

  // ── Story details ──────────────────────────────────────────────────────
  function clock(h, mi) { return h + ':' + ('0' + mi).slice(-2); }
  function near(r, v, lo, hi, n) {
    var out = [], guard = 0;
    while (out.length < n && guard++ < 200) {
      var x = v + r.pick([-3, -2, -1, 1, 2, 3]) * (hi - lo > 60 ? r.pick([1, 1, 10]) : 1);
      if (x >= lo && x <= hi && x !== v && out.indexOf(x) < 0) out.push(x);
    }
    for (var y = lo; out.length < n; y++) if (y !== v && out.indexOf(y) < 0) out.push(y);
    return out;
  }
  function storySlots(r, takenNames) {
    var names = r.shuffle(without(D.namesF.concat(D.namesM), takenNames));
    var cities = r.sample(D.cities, 2);
    var h1 = r.int(6, 11), h2 = r.int(14, 21);
    return {
      name: names[0], name2: names[1], day: r.pick(D.days), time: clock(h1, r.int(0, 11) * 5), time2: clock(h2, r.int(0, 11) * 5),
      transport: r.pick(D.transport), city: cities[0], city2: cities[1], color: r.pick(D.colors), n: r.int(2, 9),
      thing: r.pick(D.things), job: r.pick(D.jobs), food: r.pick(D.foods), price: r.int(12, 95), plat: r.int(2, 19),
      room: r.int(101, 420), hobby: r.pick(D.hobbies)
    };
  }
  var SLOT_POOL = { day: 'days', transport: 'transport', color: 'colors', thing: 'things', job: 'jobs', food: 'foods', hobby: 'hobbies' };
  function distract(r, slot, S) {
    var v = S[slot], out, twin = null;
    if (slot === 'n') return near(r, v, 2, 12, 3).map(String);
    if (slot === 'plat') return near(r, v, 1, 24, 3).map(String);
    if (slot === 'price') return near(r, v, 5, 120, 3).map(String);
    if (slot === 'room') return near(r, v, 100, 440, 3).map(String);
    if (slot === 'time' || slot === 'time2') {
      var parts = v.split(':'), hh = +parts[0], mm = +parts[1];
      out = [clock(hh, (mm + 15) % 60), clock(hh + (r.chance(0.5) || hh < 2 ? 1 : -1), mm), clock(hh + (hh > 12 ? -2 : 2), (mm + 30) % 60)];
      return out;
    }
    if (slot === 'name' || slot === 'name2') { out = without(D.namesF.concat(D.namesM), [S.name, S.name2]); twin = slot === 'name' ? S.name2 : S.name; }
    else if (slot === 'city' || slot === 'city2') { out = without(D.cities, [S.city, S.city2]); twin = slot === 'city' ? S.city2 : S.city; }
    else out = without(D[SLOT_POOL[slot]], [v]);
    out = r.sample(out, 3);
    // the other person or place from the same story makes the best wrong answer
    if (twin && r.chance(0.6)) out[0] = twin;
    return out;
  }
  function fill(tpl, S) { return tpl.replace(/\{(\w+)\}/g, function (_, k) { return S[k]; }); }
  function storyLines(L) { return Math.min(18, 2 + Math.floor(L / 2)); }
  def('story-recall', {
    group: 'longterm', name: 'Story details', desc: 'Read a short story, then answer questions about it', icon: '\u00B6',
    unlock: un('word-recog', 2), lesson: 'mem-link', ask: 'mem-story',
    how: 'Read the story once, carefully. Then it is hidden and you answer questions about the details.',
    n: function (L) { var s = storyLines(L); return s <= 3 ? 3 : s <= 6 ? 2 : 1; },
    time: 6,
    gen: function (L, r) {
      var total = storyLines(L), frames = r.shuffle(D.stories), text = [], facts = [], taken = [];
      for (var fi = 0; fi < frames.length && text.length < total; fi++) {
        var S = storySlots(r, taken), lines = frames[fi].lines.slice(0, total - text.length);
        taken.push(S.name, S.name2);
        lines.forEach(function (ln) {
          text.push(fill(ln.t, S));
          Object.keys(ln.q).forEach(function (slot) { facts.push({ slot: slot, q: ln.q[slot], S: S }); });
        });
      }
      var nq = Math.min(facts.length, 12, 3 + Math.floor(L / 3));
      var qs = r.sample(facts, nq).map(function (f) {
        var ans = String(f.S[f.slot]);
        var options = r.shuffle(distract(r, f.slot, f.S).concat([ans]));
        return { q: f.q, slot: f.slot, options: options, a: options.indexOf(ans) };
      });
      return { text: text, qs: qs };
    }
  });

  // ── Memory palace ──────────────────────────────────────────────────────
  function palaceLen(L) { return Math.min(D.loci.length, 4 + L); }
  def('palace-list', {
    group: 'longterm', name: 'Memory palace', desc: 'Place a list along a route, then walk it back', icon: 'loci',
    unlock: un('word-recog', 3), lesson: 'mem-palace', ask: 'mem-palace',
    how: 'Each thing is left at a stop on a fixed route through a house. Picture it there. Then say what was at each stop.',
    n: function (L) { return palaceLen(L) >= 7 ? 1 : 2; },
    time: 4.5,
    gen: function (L, r) {
      var k = palaceLen(L), items = r.sample(D.nouns, k), places = D.loci.slice(0, k);
      var tests = r.sample(items.map(function (_, i) { return i; }), Math.min(k, 8)).map(function (i) {
        // neighbours on the route are the natural mix-ups
        var nearBy = [], far = [];
        items.forEach(function (w, j) { if (j !== i) (Math.abs(j - i) <= 3 ? nearBy : far).push(w); });
        var others = r.shuffle(nearBy).concat(r.shuffle(far)).slice(0, 3);
        var options = r.shuffle(others.concat([items[i]]));
        return { i: i, options: options, a: options.indexOf(items[i]) };
      });
      return { places: places, items: items, tests: tests, showMs: showMs(L, 3000, 50, 1400) };
    }
  });

  // ══ Delayed recall: start of the workout → end of it → next day ════════
  // The planner add-on below schedules these three (`planned`), so the normal
  // skill picker leaves them alone. Each also works when played on its own.
  function recallLen(L) { return Math.min(20, 4 + L); }
  function recallGen(L, r) {
    var k = recallLen(L), w = r.sample(D.nouns, 3 * k + 2);
    var words = w.slice(0, k), l1 = w.slice(k, 2 * k), l2 = w.slice(2 * k, 3 * k), l0 = w.slice(3 * k);
    var check = r.shuffle(r.sample(words, 2).map(function (x) { return { w: x, old: 1 }; }).concat(l0.map(function (x) { return { w: x, old: 0 }; })));
    return { words: words, l0: l0, l1: l1, l2: l2, check: check, showMs: showMs(L, 1900, 30, 1100) };
  }
  M.recallLen = recallLen;
  def('recall-study', {
    group: 'longterm', name: 'Remember for later', desc: 'Learn a short list now. It comes back at the end of the workout', icon: '\u2192?',
    engine: 'mem-recall-study', planned: true, lesson: 'mem-link',
    how: 'Learn these words. You will be asked for them at the end of this workout, and again tomorrow.',
    n: 1, time: 3, gen: recallGen
  });
  def('recall-test', {
    group: 'longterm', name: 'Later recall', desc: 'The list from the start of the workout, tested at the end', icon: '?\u2190',
    engine: 'mem-recall-test', planned: true, phase: 1,
    how: 'Which of these words were on the list you learned at the start?',
    n: 1, time: 2.5, gen: recallGen
  });
  def('recall-next', {
    group: 'longterm', name: 'Next-day recall', desc: 'Yesterday\u2019s list, tested a day later', icon: '+1d',
    engine: 'mem-recall-test', planned: true, phase: 2,
    how: 'Which of these words were on the list you learned last time?',
    n: 1, time: 2.5, gen: recallGen
  });

  // Stored lists: MR.state.recall = { lists: [{ day, w, l1, l2, t1, t2 }] }, newest last.
  M.recall = {
    lists: function () {
      var rc = MR.state.recall;
      if (!rc || !Array.isArray(rc.lists)) rc = MR.state.recall = { lists: [] };
      return rc.lists;
    },
    store: function (day, p) {
      var lists = M.recall.lists().filter(function (l) { return l.day !== day; });
      lists.push({ day: day, w: p.words.slice(), l1: p.l1.slice(), l2: p.l2.slice(), t1: 0, t2: 0 });
      MR.state.recall.lists = lists.slice(-3);
    },
    // phase 1: today's list, not yet tested today. phase 2: the newest earlier list not yet tested a day later.
    pending: function (phase, day) {
      var lists = M.recall.lists(), i;
      for (i = lists.length - 1; i >= 0; i--) {
        var l = lists[i];
        if (phase === 1 && l.day === day && !l.t1) return l;
        if (phase === 2 && l.day < day && day - l.day <= 4 && !l.t2) return l;
      }
      return null;
    }
  };

  // The normal picker must never choose a scheduled-only skill.
  var basePick = MR.planner.pickSkill;
  MR.planner.pickSkill = function (domain, rng, used, day, yesterday, preferGroup) {
    var mask = {}, k;
    for (k in used) mask[k] = used[k];
    MR.skillList.forEach(function (s) { if (s.planned) mask[s.id] = 1; });
    return basePick.call(MR.planner, domain, rng, mask, day, yesterday, preferGroup);
  };

  MR.planner.addons.push(function (items, day, rng, setIndex) {
    if (setIndex) return;                                    // extra sets stay as they are
    var at = items.length && items[0].k === 'facts' ? 1 : 0;
    var add = [];
    if (M.recall.pending(2, day)) add.push({ k: 'skill', s: 'recall-next', label: 'From last time' });
    var st = MR.state.skills['recall-test'];             // list length follows how the delayed test is going
    add.push({ k: 'skill', s: 'recall-study', lv: st ? st.lv : 1, label: 'For the end of this workout' });
    Array.prototype.splice.apply(items, [at, 0].concat(add));
    items.push({ k: 'skill', s: 'recall-test', label: 'From the start of this workout' });
  });

  // ══ Lessons ════════════════════════════════════════════════════════════
  var G = 'Memory techniques', L_ = MR.registerLesson;

  L_({ id: 'mem-chunking', group: G, title: 'Chunking', sub: 'Fewer, bigger pieces', body: [
    'Short-term memory holds only a handful of things at once. The trick is to make each thing bigger.',
    { ex: ['4 9 1 7 2 0 3 6', '49 \u00B7 17 \u00B7 20 \u00B7 36'] },
    'Eight loose digits are hard. Four two-digit numbers are easy. Say them in a rhythm, the way you say a phone number.',
    { tip: 'Look for meaning inside a chunk: a year, a price, a birthday, a bus line. Anything familiar counts as one piece.' }
  ] });

  L_({ id: 'mem-link', group: G, title: 'Link it into a story', sub: 'Pictures stick, lists slide off', body: [
    'A bare list gives your memory nothing to hold. Turn each word into a picture and make every picture do something to the next one.',
    { ex: ['candle \u2192 goat \u2192 bridge', 'A candle sets fire to a goat\u2019s beard.', 'The goat jumps off a bridge to put it out.'] },
    'The stranger, louder and more physical the scene, the better it sticks. Sensible pictures are forgettable.',
    { tip: 'For a pair of words, one picture is enough: put both things in the same scene, touching.' }
  ] });

  L_({ id: 'mem-palace', group: G, title: 'The memory palace', sub: 'Leave things along a route you know', body: [
    'Pick a route you can walk with your eyes closed: your front door, the hallway, the coat rack, the stairs. Each stop holds one thing.',
    'To store a list, put a vivid picture of each item at the next stop. To recall it, walk the route and look.',
    { ex: ['front door \u2192 a giant lemon blocks it', 'hallway \u2192 flooded with milk', 'coat rack \u2192 a wolf wearing your coat'] },
    'The order comes for free, because the route never changes. This is the method memory champions use, and it works just as well for a shopping list.',
    { tip: 'Always walk the route in the same direction, and never put two things on one stop.' }
  ] });

  L_({ id: 'mem-major', group: G, title: 'Numbers into words', sub: 'The Major system', body: [
    'Digits are abstract, so they fade. The Major system swaps each digit for a consonant sound, and the sounds make words you can picture.',
    { ex: ['0 s, z \u00B7 1 t, d \u00B7 2 n \u00B7 3 m \u00B7 4 r', '5 l \u00B7 6 j, sh, ch \u00B7 7 k, g \u00B7 8 f, v \u00B7 9 p, b'] },
    'Vowels are free: add any you like. So 32 is m-n, "moon". 15 is t-l, "tail". 94 is b-r, "bear".',
    { ex: ['321594', '32 \u00B7 15 \u00B7 94', 'the moon has a tail that a bear is pulling'] },
    'It takes a while to learn the ten sounds. Until then, plain chunking gets you most of the way.',
    { tip: 'There is a fact deck for the ten sounds under More \u2192 Fact decks.' }
  ] });

  L_({ id: 'mem-names', group: G, title: 'Remembering names', sub: 'Look, link, say it back', body: [
    'Most forgotten names were never stored: you were thinking about what to say next. So first, actually listen.',
    { h: 'Three steps' },
    'Pick one feature of the face that stands out: the glasses, the curls, the beard.',
    'Turn the name into a picture and hang it on that feature. Rosa has a rose tucked behind her glasses. Felix has a cat asleep in his beard.',
    'Say the name back once, out loud: "Nice to meet you, Rosa."',
    { tip: 'If you only do one thing, do the third. Using a name within the first minute roughly doubles the chance you still have it later.' }
  ] });
})(typeof window !== 'undefined' ? window : globalThis);
