/* MindReps — reasoning: patterns, logic and puzzles.
 *
 * Everything here is pure: seeded generators plus the small solvers they
 * need (shared with the tests through MR.rsn). Drawing lives in
 * engines/reasoning.js. A puzzle is only ever handed out after its answer
 * has been proven unique by the solver that sits next to its generator. */
(function (g) {
  'use strict';
  var MR = g.MR, m = MR.m, f = MR.fmt, t = MR.t, T = MR.TIMES, D = MR.DIV, M = MR.MINUS;

  MR.GROUPS.patterns = 'Patterns';
  MR.GROUPS.logic = 'Logic';
  MR.GROUPS.puzzles = 'Puzzles';

  var R = MR.rsn = MR.rsn || {};
  function def(id, o) { o.id = id; o.domain = 'reasoning'; return MR.registerSkill(o); }
  function un(skill, level) { return { skill: skill, level: level }; }
  function grow(L, from, per, cap) { return Math.min(cap, Math.max(0, Math.floor((L - from) / per))); }
  function tier(L, table) { return table[Math.min(L, table.length) - 1]; }
  function sgn(n) { return (n < 0 ? M : '+') + f(Math.abs(n)); }
  function same(arr) { for (var j = 1; j < arr.length; j++) if (arr[j] !== arr[0]) return false; return true; }
  function nextPrime(n) { n++; while (!m.isPrime(n)) n++; return n; }
  function isSquare(n) { var q = Math.round(Math.sqrt(n)); return n >= 0 && q * q === n; }
  function isCube(n) { var q = Math.round(Math.pow(n, 1 / 3)); return n >= 0 && q * q * q === n; }

  // ══ Number series ══════════════════════════════════════════════════════
  // Every simple rule that explains the terms shown, with the term it predicts
  // next. A series is only used when all of them agree on the answer.
  function subNext(sub) {
    var d = [], i;
    if (sub.length < 3) return null;
    for (i = 1; i < sub.length; i++) d.push(sub[i] - sub[i - 1]);
    if (same(d)) return sub[sub.length - 1] + d[0];
    if (sub.indexOf(0) >= 0 || sub[1] === sub[0]) return null;
    for (i = 1; i < sub.length - 1; i++) if (sub[i + 1] * sub[0] !== sub[i] * sub[1]) return null;
    return sub[sub.length - 1] * sub[1] / sub[0];
  }
  R.seriesFits = function (s) {
    var k = s.length, out = [], d = [], dd = [], d3 = [], i, ok, a, b, last = s[k - 1];
    for (i = 1; i < k; i++) d.push(s[i] - s[i - 1]);
    for (i = 1; i < d.length; i++) dd.push(d[i] - d[i - 1]);
    for (i = 1; i < dd.length; i++) d3.push(dd[i] - dd[i - 1]);
    function put(fam, next) { out.push({ fam: fam, next: next }); }

    if (k >= 3 && same(d)) put('arith', last + d[0]);
    if (k >= 3 && s[0] !== 0 && s[1] !== s[0] && s.indexOf(0) < 0) {
      ok = true;
      for (i = 1; i < k - 1; i++) if (s[i + 1] * s[0] !== s[i] * s[1]) ok = false;
      if (ok) put('geom', last * s[1] / s[0]);
    }
    if (k >= 4 && same(dd)) put('quad', last + d[d.length - 1] + dd[0]);
    if (k >= 5 && same(d3)) put('cubic', last + d[d.length - 1] + dd[dd.length - 1] + d3[0]);
    if (k >= 5 && d[0] !== d[1]) {
      ok = true;
      for (i = 2; i < d.length; i++) if (d[i] !== d[i - 2]) ok = false;
      if (ok) put('altdiff', last + d[d.length - 2]);
    }
    if (k >= 4) {
      ok = true;
      for (i = 2; i < k; i++) if (s[i] !== s[i - 1] + s[i - 2]) ok = false;
      if (ok) put('fib', last + s[k - 2]);
    }
    if (k >= 6) {
      ok = true;
      for (i = 3; i < k; i++) if (s[i] !== s[i - 1] + s[i - 2] + s[i - 3]) ok = false;
      if (ok) put('trib', last + s[k - 2] + s[k - 3]);
    }
    if (k >= 4 && d[0] !== 0 && d[1] % d[0] === 0) {
      a = d[1] / d[0];
      if (a !== 1 && a !== 0) {
        b = s[1] - a * s[0]; ok = true;
        for (i = 0; i < k - 1; i++) if (s[i + 1] !== a * s[i] + b) ok = false;
        if (ok) put('affine', a * last + b);
      }
    }
    if (k >= 6) {
      var ev = [], od = [];
      for (i = 0; i < k; i++) (i % 2 ? od : ev).push(s[i]);
      var ne = subNext(ev), no = subNext(od);
      if (ne !== null && no !== null) put('inter', k % 2 ? no : ne);
    }
    if (k >= 5 && s[0] !== 0 && s[1] % s[0] === 0 && Math.abs(s[1] / s[0]) >= 2 && s[2] !== s[1]) {
      a = s[1] / s[0]; b = s[2] - s[1]; ok = true;                // ×a first, then +b
      for (i = 0; i < k - 1; i++) if (s[i + 1] !== (i % 2 ? s[i] + b : s[i] * a)) ok = false;
      if (ok) put('altops', (k - 1) % 2 ? last + b : last * a);
    }
    if (k >= 5 && s[1] !== s[0] && s[1] !== 0 && s[2] % s[1] === 0 && Math.abs(s[2] / s[1]) >= 2) {
      b = s[1] - s[0]; a = s[2] / s[1]; ok = true;                // +b first, then ×a
      for (i = 0; i < k - 1; i++) if (s[i + 1] !== (i % 2 ? s[i] * a : s[i] + b)) ok = false;
      if (ok) put('altops', (k - 1) % 2 ? last * a : last + b);
    }
    if (k >= 4 && m.isPrime(s[0])) {
      ok = true;
      for (i = 0; i < k - 1; i++) if (nextPrime(s[i]) !== s[i + 1]) ok = false;
      if (ok) put('primes', nextPrime(last));
    }
    return out;
  };
  R.seriesNatural = function (shown, next) {
    var fits = R.seriesFits(shown);
    if (!fits.length) return false;
    for (var i = 0; i < fits.length; i++) if (fits[i].next !== next) return false;
    return true;
  };

  function run(a0, n, fn) { var out = [a0]; while (out.length < n) out.push(fn(out[out.length - 1], out.length - 1)); return out; }
  function steps(seq) { var d = []; for (var i = 1; i < seq.length; i++) d.push(seq[i] - seq[i - 1]); return d; }
  function stepList(seq) {
    var d = steps(seq);
    return d.slice(0, -1).map(sgn).join(', ') + ' \u2192 ' + sgn(d[d.length - 1]);
  }

  // each returns { seq: shown terms followed by the answer, why: [lines] }
  var SER = {
    arith: function (r, s, L) {
      var d = r.int(2, 3 + 2 * s), down = L >= 2 && r.chance(0.4);
      var a0 = down ? d * 5 + r.int(1, 9 * s) : r.int(1, 9 * s);
      return { seq: run(a0, 6, function (x) { return x + (down ? -d : d); }),
        why: [down ? t('Subtract {d} each time', { d: d }) : t('Add {d} each time', { d: d })] };
    },
    geom: function (r, s, L) {
      var q = s <= 2 ? r.pick([2, 2, 3]) : r.pick([2, 3, 4, 5, 10]), a0 = r.int(1, 3 + s);
      var seq = run(a0, 6, function (x) { return x * q; });
      if (L >= 11 && r.chance(0.4)) return { seq: seq.reverse(), why: [t('Divide by {q} each time', { q: q })] };
      return { seq: seq, why: [t('Multiply by {q} each time', { q: q })] };
    },
    grow: function (r, s) {
      var e = r.int(1, 3 + s), c = r.int(1, 1 + s), a0 = r.int(1, 9 * s);
      var seq = run(a0, 7, function (x, i) { return x + e + i * c; });
      return { seq: seq, why: [t('The steps grow by {c} each time', { c: c }), stepList(seq)] };
    },
    altdiff: function (r, s) {
      var p = r.int(2, 4 + 2 * s), q = r.chance(0.5) ? -r.int(1, p - 1) : r.int(1, 4 + 2 * s), a0 = r.int(1, 9 * s);
      if (q === p) q += 1;
      var seq = run(a0, 8, function (x, i) { return x + (i % 2 ? q : p); });
      return { seq: seq, why: [t('Two steps take turns: {a}, then {b}', { a: sgn(p), b: sgn(q) })] };
    },
    squares: function (r, s) {
      var v = r.pick(['sq', 'sq', 'sqc', 'tri', 'pron']), n0 = r.int(1, 2 + 2 * s), c, seq, i, names = [];
      if (v === 'sq' || v === 'sqc') {
        c = v === 'sq' ? 0 : r.pick([-1, 1, 2, 3]);
        seq = run(n0 * n0 + c, 6, function (x, j) { return (n0 + j + 1) * (n0 + j + 1) + c; });
        for (i = 0; i < 3; i++) names.push((n0 + i) + '\u00B2');
        return { seq: seq, why: [c === 0 ? t('Square numbers: {list}', { list: names.join(', ') + ' \u2026' })
          : c > 0 ? t('Square numbers plus {c}: {list}', { c: c, list: names.join(', ') + ' \u2026' })
            : t('Square numbers minus {c}: {list}', { c: -c, list: names.join(', ') + ' \u2026' })] };
      }
      if (v === 'tri') {
        seq = run(n0 * (n0 + 1) / 2, 6, function (x, j) { return (n0 + j + 1) * (n0 + j + 2) / 2; });
        return { seq: seq, why: [t('The steps grow by {c} each time', { c: 1 }), stepList(seq)] };
      }
      seq = run(n0 * (n0 + 1), 6, function (x, j) { return (n0 + j + 1) * (n0 + j + 2); });
      for (i = 0; i < 3; i++) names.push((n0 + i) + T + (n0 + i + 1));
      return { seq: seq, why: [t('Neighbours multiplied: {list}', { list: names.join(', ') + ' \u2026' })] };
    },
    fib: function (r, s) {
      var a = r.int(1, 4 * s), b = r.int(1, 4 * s), seq = [a, b];
      while (seq.length < 7) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
      return { seq: seq, why: [t('Each number is the sum of the two before it')] };
    },
    trib: function (r, s) {
      var seq = [r.int(1, 2 * s), r.int(1, 2 * s), r.int(1, 3 * s)];
      while (seq.length < 8) seq.push(seq[seq.length - 1] + seq[seq.length - 2] + seq[seq.length - 3]);
      return { seq: seq, why: [t('Each number is the sum of the three before it')] };
    },
    inter: function (r, s, L) {
      var a0 = r.int(1, 9 * s), d1 = r.int(1, 3 + s), b0 = r.int(10, 30 * s), d2 = r.chance(0.5) ? -r.int(1, 3) : r.int(2, 4 + s);
      var A = run(a0, 5, function (x) { return x + d1; }), B, seq = [], i;
      if (L >= 13 && r.chance(0.5)) { b0 = r.int(1, 3); d2 = r.pick([2, 3]); B = run(b0, 4, function (x) { return x * d2; }); }
      else { if (d2 === d1) d2 += 1; if (d2 < 0) b0 += 12; B = run(b0, 4, function (x) { return x + d2; }); }
      for (i = 0; i < 4; i++) { seq.push(A[i]); seq.push(B[i]); }
      seq.push(A[4]);
      return { seq: seq, why: [t('Two series take turns: {a} and {b}', {
        a: A.slice(0, 4).map(function (x) { return f(x); }).join(', ') + ' \u2026',
        b: B.slice(0, 4).map(function (x) { return f(x); }).join(', ') + ' \u2026' })] };
    },
    affine: function (r, s) {
      var a = s > 3 ? r.pick([2, 3, 4]) : r.pick([2, 2, 3]), b = r.int(1, 2 + s) * (r.chance(0.5) ? 1 : -1), x0 = r.int(1, 4 + s);
      if (a * x0 + b <= x0) x0 += Math.abs(b) + 1;
      return { seq: run(x0, 6, function (x) { return a * x + b; }),
        why: [b > 0 ? t('Multiply by {a}, then add {b}', { a: a, b: b }) : t('Multiply by {a}, then subtract {b}', { a: a, b: -b })] };
    },
    altops: function (r, s) {
      var a = r.pick([2, 2, 3]), b = r.int(1, 3 + s) * (r.chance(0.3) ? -1 : 1), x0 = r.int(2, 4 + s), mulFirst = r.chance(0.5);
      if (b < 0 && x0 + b < 1) x0 = 2 - b;
      var seq = run(x0, 7, function (x, i) { return (i % 2 === 0) === mulFirst ? x * a : x + b; });
      var A = T + a, B = sgn(b);
      return { seq: seq, why: [t('Two rules take turns: {a}, then {b}', mulFirst ? { a: A, b: B } : { a: B, b: A })] };
    },
    quad: function (r, s, L) {
      var e = r.int(-3 * s, 3 * s), c = r.int(2, 2 + s) * (r.chance(0.3) ? -1 : 1), a0 = r.int(1, 20 * s);
      var seq = run(a0, 7, function (x, i) { return x + e + i * c; });
      if (L < 16) { var lo = Math.min.apply(null, seq); if (lo < 1) seq = seq.map(function (x) { return x + 1 - lo + r.int(0, 5); }); }
      if (L < 16 && Math.min.apply(null, seq) < 1) seq = seq.map(function (x) { return x + 10; });
      return { seq: seq, why: [c > 0 ? t('The steps grow by {c} each time', { c: c }) : t('The steps shrink by {c} each time', { c: -c }), stepList(seq)] };
    },
    cubes: function (r, s) {
      var n0 = r.int(1, 2 + s), names = [];
      for (var i = 0; i < 3; i++) names.push((n0 + i) + '\u00B3');
      return { seq: run(n0 * n0 * n0, 6, function (x, j) { var n = n0 + j + 1; return n * n * n; }),
        why: [t('Cube numbers: {list}', { list: names.join(', ') + ' \u2026' })] };
    },
    primes: function (r, s) {
      return { seq: run(nextPrime(r.int(1, 10 * s)), 7, function (x) { return nextPrime(x); }), why: [t('Prime numbers in order')] };
    },
    diffgeom: function (r, s) {
      var e = r.int(1, 3 + s), q = r.pick([2, 2, 3]), a0 = r.int(1, 9 * s), step = e;
      var seq = run(a0, 6, function (x) { var y = x + step; step *= q; return y; });
      return { seq: seq, why: [t('The steps multiply by {q} each time', { q: q }), stepList(seq)] };
    }
  };
  var SER_LEVELS = [['arith'], ['arith'], ['geom'], ['grow'], ['altdiff'], ['squares'], ['fib'], ['inter'], ['affine'], ['altops'],
    ['quad', 'cubes', 'primes', 'geom', 'diffgeom']];
  var SER_ALL = ['arith', 'geom', 'grow', 'altdiff', 'squares', 'fib', 'inter', 'affine', 'altops', 'quad', 'cubes', 'primes', 'diffgeom', 'trib', 'inter'];

  def('series', {
    group: 'patterns', name: 'Number series', desc: 'Find the rule, then say what comes next', icon: '1,2,?',
    lesson: 'series-attack', how: 'Work out the rule behind the numbers and type the one that comes next.',
    engine: 'numeric', n: 8,
    time: function (L) { return tier(L, [8, 9, 10, 12, 14, 14, 15, 18, 16, 18, 18]) + (L > 11 ? Math.max(-4, -grow(L, 20, 10, 4)) + 2 : 0); },
    gen: function (L, r) {
      var s = L <= 1 ? 1 : L <= 11 ? 2 : 2 + grow(L, 12, 3, 30);
      var fams = L <= SER_LEVELS.length ? SER_LEVELS[L - 1] : SER_ALL;
      for (var guard = 0; guard < 40; guard++) {
        var fam = r.pick(fams), o = SER[fam](r, s, L), seq = o.seq;
        var shown = seq.slice(0, -1), next = seq[seq.length - 1], big = 0, distinct = {}, n = 0, i;
        for (i = 0; i < seq.length; i++) { big = Math.max(big, Math.abs(seq[i])); if (!distinct[seq[i]]) { distinct[seq[i]] = 1; n++; } }
        if (big > 2e6 || n < 4 || !Number.isInteger(next)) continue;
        if (L < 16 && Math.min.apply(null, seq) < 0) continue;
        if (!R.seriesNatural(shown, next)) continue;
        var p = { q: shown.map(function (x) { return f(x); }).join(', ') + ', ?', a: next, steps: o.why, meta: ['series', fam, shown] };
        if (next < 0) p.neg = true;
        return p;
      }
      var a0 = r.int(1, 9), d = r.int(2, 9), sh = run(a0, 5, function (x) { return x + d; });
      return { q: sh.join(', ') + ', ?', a: sh[4] + d, steps: [t('Add {d} each time', { d: d })], meta: ['series', 'arith', sh] };
    }
  });

  // ══ Odd one out ════════════════════════════════════════════════════════
  // The catalogue of "readings" a person might try. A set of five is only
  // used when no reading singles out anything but the intended number.
  var ODD = [], ODDKEY = {};
  var ODD_SOLO = { mult2: 1, mult5: 1, mult10: 1, odd: 1, prime: 1, square: 1, cube: 1, pow2: 1, palin: 1 };
  function odd(key, fn, text, vars) { var o = { key: key, test: fn, text: text, vars: vars || null, solo: !!ODD_SOLO[key] }; ODD.push(o); ODDKEY[key] = o; }
  [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 25].forEach(function (k) {
    odd('mult' + k, function (n) { return n % k === 0; }, k === 2 ? 'even numbers' : 'multiples of {k}', { k: k });
  });
  odd('odd', function (n) { return n % 2 === 1; }, 'odd numbers');
  odd('prime', function (n) { return m.isPrime(n); }, 'prime numbers');
  odd('square', isSquare, 'square numbers');
  odd('cube', isCube, 'cube numbers');
  odd('pow2', function (n) { return n > 1 && (n & (n - 1)) === 0; }, 'powers of 2');
  odd('tri', function (n) { return isSquare(8 * n + 1); }, 'triangular numbers (1, 3, 6, 10 \u2026)');
  odd('palin', function (n) { var s = String(n); return n > 10 && s === s.split('').reverse().join(''); }, 'the same read backwards');
  (function () {
    var k;
    function ds(k2) { odd('dsum' + k2, function (n) { return m.digitSum(n) === k2; }, 'numbers whose digits add up to {k}', { k: k2 }); }
    function la(k2) { odd('last' + k2, function (n) { return n % 10 === k2; }, 'numbers ending in {k}', { k: k2 }); }
    function fi(k2) { odd('first' + k2, function (n) { return +String(n)[0] === k2; }, 'numbers starting with {k}', { k: k2 }); }
    function le(k2) { odd('len' + k2, function (n) { return String(n).length === k2; }, '{k}-digit numbers', { k: k2 }); }
    for (k = 2; k <= 20; k++) ds(k);
    for (k = 0; k <= 9; k++) la(k);
    for (k = 1; k <= 9; k++) fi(k);
    for (k = 1; k <= 4; k++) le(k);
  })();
  R.ODD = ODD;
  // indices that some reading singles out: four share a property and one does not,
  // or (for the properties people notice at a glance) one has it alone
  R.oddOutliers = function (nums) {
    var hit = {}, i, j, yes, idx;
    for (i = 0; i < ODD.length; i++) {
      yes = []; idx = -1;
      for (j = 0; j < nums.length; j++) if (ODD[i].test(nums[j])) yes.push(j);
      if (yes.length === 1 && ODD[i].solo) idx = yes[0];
      else if (yes.length === nums.length - 1) { for (j = 0; j < nums.length; j++) if (yes.indexOf(j) < 0) idx = j; }
      if (idx >= 0) hit[idx] = 1;
    }
    return Object.keys(hit).map(Number);
  };
  var ODD_LEVELS = [['mult2', 'odd'], ['mult5', 'mult10', 'mult2', 'odd'], ['mult3', 'mult4'], ['square', 'prime'],
    ['dsum6', 'dsum7', 'dsum8', 'dsum9', 'dsum10', 'last3', 'last7', 'last4'], ['mult6', 'mult7', 'mult9', 'mult8'], ['cube', 'pow2', 'palin', 'tri']];
  var ODD_HARD = ['mult3', 'mult4', 'mult6', 'mult7', 'mult8', 'mult9', 'mult11', 'mult12', 'mult25', 'prime', 'square', 'cube', 'tri', 'palin',
    'dsum9', 'dsum10', 'dsum11', 'dsum12', 'dsum13', 'dsum15', 'last1', 'last3', 'last7', 'last9'];

  def('odd-one', {
    group: 'patterns', name: 'Odd one out', desc: 'Four numbers share something. One does not.', icon: '\u2260',
    how: 'Four of the numbers have something in common. Tap the one that does not belong.',
    engine: 'choice', layout: 'grid', n: 8,
    time: function (L) { return tier(L, [6, 7, 9, 10, 12, 12, 13, 14]) - Math.min(4, grow(L, 12, 6, 4)); },
    gen: function (L, r) {
      var lo = L <= 2 ? 2 : L <= 7 ? 10 : 100, hi = L <= 2 ? 40 : L <= 4 ? 99 : L <= 7 ? 160 : Math.min(999, 300 + 60 * (L - 8));
      var keys = L <= ODD_LEVELS.length ? ODD_LEVELS[L - 1] : ODD_HARD;
      for (var guard = 0; guard < 400; guard++) {
        var prop = ODDKEY[r.pick(keys)], yes = [], n;
        for (n = lo; n <= hi; n++) if (prop.test(n)) yes.push(n);
        if (yes.length < 4) continue;
        var four = r.sample(yes, 4), mn = Math.min.apply(null, four), mx = Math.max.apply(null, four), no = [];
        for (n = mn + 1; n < mx; n++) if (!prop.test(n)) no.push(n);
        if (!no.length) continue;
        var out = r.pick(no), nums = r.shuffle(four.concat([out])), a = nums.indexOf(out);
        var hits = R.oddOutliers(nums);
        if (hits.length !== 1 || hits[0] !== a) continue;
        return { q: t('Which is the odd one out?'), options: nums.map(String), a: a,
          steps: [t('The others are all {what}', { what: t(prop.text, prop.vars) })], meta: ['odd', prop.key, nums] };
      }
      return { q: t('Which is the odd one out?'), options: ['12', '18', '35', '24', '28'], a: 2,
        steps: [t('The others are all {what}', { what: t('even numbers') })], meta: ['odd', 'mult2', [12, 18, 35, 24, 28]] };
    }
  });

  // ══ Analogies ══════════════════════════════════════════════════════════
  function L2N(c) { return c.charCodeAt(0) - 64; }
  function N2L(n) { return String.fromCharCode(65 + ((n - 1) % 26 + 26) % 26); }
  function rev(s) { return s.split('').reverse().join(''); }
  function mirror(s) { return s.split('').map(function (c) { return N2L(27 - L2N(c)); }).join(''); }
  function shiftBy(s, vec) { return s.split('').map(function (c, i) { return N2L(L2N(c) + vec[i % vec.length]); }).join(''); }

  // every simple rule that turns each x into its y; value for the query under each
  R.numRulePreds = function (pairs, q) {
    var out = [], x = pairs[0][0], y = pairs[0][1], a, b, c;
    function put(name, fn) {
      for (var i = 0; i < pairs.length; i++) if (fn(pairs[i][0]) !== pairs[i][1]) return;
      out.push({ rule: name, v: fn(q) });
    }
    function lin(a2, b2) { return function (v) { return a2 * v + b2; }; }
    function sqc(c2) { return function (v) { return v * v + c2; }; }
    put('add', lin(1, y - x));
    if (x !== 0 && y % x === 0 && y !== x) put('mul', lin(y / x, 0));
    if (y !== 0 && x % y === 0 && y !== x) put('div', (function (k) { return function (v) { return v / k; }; })(x / y));
    put('square', sqc(0));
    put('cube', function (v) { return v * v * v; });
    put('root', function (v) { return isSquare(v) ? Math.round(Math.sqrt(v)) : NaN; });
    for (a = 2; a <= 5; a++) for (b = -6; b <= 6; b++) if (b) put('lin', lin(a, b));
    for (c = -3; c <= 3; c++) if (c) put('sqc', sqc(c));
    put('rev', function (v) { return parseInt(rev(String(v)), 10); });
    put('dsum', function (v) { return m.digitSum(v); });
    // Readings outside the rule families used here that one small example can still suggest
    // (2 : 6 is "times 3", but also 2 x 3). No wrong option may fit one of them either.
    put('tri', function (v) { return v * (v + 1) / 2; });
    put('nprev', function (v) { return v * (v - 1); });
    put('nnext', function (v) { return v * (v + 1); });
    put('nnext2', function (v) { return v * (v + 2); });
    put('halfsq', function (v) { return v * v / 2; });
    put('twosq', function (v) { return 2 * v * v; });
    put('sqnext', function (v) { return (v + 1) * (v + 1); });
    put('sqprev', function (v) { return (v - 1) * (v - 1); });
    put('cubeup', function (v) { return v * v * v + 1; });
    put('cubedown', function (v) { return v * v * v - 1; });
    put('pow2', function (v) { return Math.pow(2, v); });
    put('pow3', function (v) { return Math.pow(3, v); });
    put('self', function (v) { return Math.pow(v, v); });
    put('fact', function (v) { var f2 = 1; for (var k = 2; k <= v && f2 < 1e12; k++) f2 *= k; return f2; });
    put('prime', function (v) { return Number.isInteger(v) && v >= 1 ? nextPrime(v) : NaN; });
    return out;
  };
  R.letterRulePreds = function (pairs, q) {
    var out = [], x = pairs[0][0], y = pairs[0][1], k;
    function put(name, fn) {
      for (var i = 0; i < pairs.length; i++) if (fn(pairs[i][0]) !== pairs[i][1]) return;
      out.push({ rule: name, v: fn(q) });
    }
    if (x.length === y.length) {
      var vec = x.split('').map(function (c, i) { return L2N(y[i]) - L2N(c); });
      put('shift', function (s) { return s.length === vec.length ? shiftBy(s, vec) : ''; });
      put('mirror', mirror);
      put('reverse', rev);
      k = L2N(y[0]) - L2N(x[x.length - 1]);
      put('revshift', function (s) { return shiftBy(rev(s), [k]); });
      put('revmirror', function (s) { return mirror(rev(s)); });
    }
    return out;
  };
  R.letterNumPreds = function (pairs, q) {
    var out = [];
    function put(name, fn) {
      for (var i = 0; i < pairs.length; i++) if (fn(pairs[i][0]) !== pairs[i][1]) return;
      out.push({ rule: name, v: fn(q) });
    }
    put('pos', function (c) { return L2N(c); });
    put('posback', function (c) { return 27 - L2N(c); });
    put('pos2', function (c) { return L2N(c) * L2N(c); });
    put('posx2', function (c) { return 2 * L2N(c); });
    return out;
  };

  function anaQ(pairs, q) {
    return pairs.map(function (p) { return p[0] + ' : ' + p[1]; }).join(',  ') + '  ' + t('as') + '  ' + q + ' : ?';
  }
  function numOptions(r, ans, preds, extra) {
    var bad = {}, pool = [], out = [], i;
    preds.forEach(function (p) { bad[p.v] = 1; });
    [1, -1, 2, -2, 3, -3, 10, -10, 5, -5, 4, -4, 6, -6].forEach(function (dv) { pool.push(ans + dv); });
    pool = r.shuffle((extra || []).concat(pool.slice(0, 6))).concat(pool.slice(6));
    for (i = 0; i < pool.length && out.length < 3; i++) {
      if (pool[i] > 0 && Number.isInteger(pool[i]) && pool[i] !== ans && !bad[pool[i]] && out.indexOf(pool[i]) < 0) out.push(pool[i]);
    }
    out.push(ans);
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  function letterOptions(r, ans, preds) {
    var bad = {}, pool = [], out = [], i, n = ans.length;
    preds.forEach(function (p) { bad[p.v] = 1; });
    for (i = 0; i < n; i++) [1, -1, 2, -2].forEach(function (dv) {
      var vec = []; for (var j = 0; j < n; j++) vec.push(j === i ? dv : 0);
      pool.push(shiftBy(ans, vec));
    });
    pool = r.shuffle(pool);
    if (n > 1) { pool.unshift(shiftBy(ans, [1])); pool.unshift(rev(ans)); }
    for (i = 0; i < pool.length && out.length < 3; i++) {
      if (pool[i] !== ans && !bad[pool[i]] && out.indexOf(pool[i]) < 0) out.push(pool[i]);
    }
    return r.shuffle(out.concat([ans]));
  }
  function randWord(r, n, lo, hi) {            // n distinct letters with positions in lo..hi
    var out = [], c;
    while (out.length < n) { c = N2L(r.int(lo, hi)); if (out.indexOf(c) < 0) out.push(c); }
    return out.join('');
  }

  var ANA = {
    add: function (r, s) {
      var k = r.int(2, 6 * s) * (s > 1 && r.chance(0.3) ? -1 : 1), x = r.int(k < 0 ? 1 - k : 1, 12 * s), q = r.int(k < 0 ? 1 - k : 1, 12 * s);
      return { kind: 'num', pairs: [[x, x + k]], q: q, a: q + k, rule: ['add', k], why: k > 0 ? t('Add {k}', { k: k }) : t('Subtract {k}', { k: -k }) };
    },
    mul: function (r, s) {
      var k = r.int(2, 3 + s), x = r.int(2, 6 + s), q = r.int(2, 9 + s);
      return { kind: 'num', pairs: [[x, x * k]], q: q, a: q * k, rule: ['mul', k], why: t('Multiply by {k}', { k: k }) };
    },
    div: function (r, s) {
      var k = r.int(2, 3 + s), x = r.int(2, 6 + s), q = r.int(2, 9 + s);
      return { kind: 'num', pairs: [[x * k, x]], q: q * k, a: q, rule: ['div', k], why: t('Divide by {k}', { k: k }) };
    },
    square: function (r, s) {
      var x = r.int(2, 6 + s), q = r.int(2, 8 + s);
      return { kind: 'num', pairs: [[x, x * x]], q: q, a: q * q, rule: ['square'], why: t('Multiply the number by itself') };
    },
    cube: function (r) {
      var x = r.int(2, 4), q = r.int(2, 6);
      return { kind: 'num', pairs: [[x, x * x * x]], q: q, a: q * q * q, rule: ['cube'], why: t('Cube the number') };
    },
    lin: function (r, s) {
      var a = r.int(2, 2 + Math.min(3, s)), b = r.int(1, 3 + s) * (r.chance(0.5) ? 1 : -1), x1 = r.int(2, 5 + s), x2 = r.int(2, 6 + s), q = r.int(2, 8 + s);
      if (x2 === x1) x2 += 1;                    // two different examples, or the rule is not pinned down
      return { kind: 'num', pairs: [[x1, a * x1 + b], [x2, a * x2 + b]], q: q, a: a * q + b, rule: ['lin', a, b],
        why: b > 0 ? t('Multiply by {a}, then add {b}', { a: a, b: b }) : t('Multiply by {a}, then subtract {b}', { a: a, b: -b }) };
    },
    shift1: function (r, s) {
      var k = r.int(1, 3 + s) * (r.chance(0.35) ? -1 : 1), lo = s > 3 ? 1 : Math.max(1, 1 - k), hi = s > 3 ? 26 : Math.min(26, 26 - k);
      var x = N2L(r.int(lo, hi)), q = N2L(r.int(lo, hi));
      return { kind: 'let', pairs: [[x, shiftBy(x, [k])]], q: q, a: shiftBy(q, [k]), rule: ['shift', [k]],
        why: k > 0 ? t('Move {k} letters forward in the alphabet', { k: k }) : t('Move {k} letters back in the alphabet', { k: -k }) };
    },
    shiftn: function (r, s) {
      var n = s > 2 && r.chance(0.5) ? 3 : 2, vec = [], i, mx = 1 + Math.min(4, s), uniform = r.chance(0.35), k0 = r.int(1, mx) * (r.chance(0.3) ? -1 : 1);
      for (i = 0; i < n; i++) vec.push(uniform ? k0 : r.int(1, mx) * (r.chance(0.4) ? -1 : 1));
      var x = randWord(r, n, 6, 21), q = randWord(r, n, 6, 21);
      return { kind: 'let', pairs: [[x, shiftBy(x, vec)]], q: q, a: shiftBy(q, vec), rule: ['shift', vec],
        why: uniform ? (k0 > 0 ? t('Every letter moves {k} forward', { k: k0 }) : t('Every letter moves {k} back', { k: -k0 }))
          : t('Letter by letter: {list}', { list: vec.map(sgn).join(', ') }) };
    },
    reverse: function (r, s) {
      var n = s > 3 ? 4 : 3, x = randWord(r, n, 1, 26), q = randWord(r, n, 1, 26);
      return { kind: 'let', pairs: [[x, rev(x)]], q: q, a: rev(q), rule: ['reverse'], why: t('The letters are written backwards') };
    },
    mirror: function (r, s) {
      var n = s > 2 ? 2 : 1, x = randWord(r, n, 1, 26), q = randWord(r, n, 1, 26);
      return { kind: 'let', pairs: [[x, mirror(x)]], q: q, a: mirror(q), rule: ['mirror'],
        why: t('Each letter swaps with its mirror in the alphabet: A with Z, B with Y \u2026') };
    },
    pos: function (r) {
      var x = N2L(r.int(1, 26)), q = N2L(r.int(1, 26));
      return { kind: 'ln', pairs: [[x, L2N(x)]], q: q, a: L2N(q), rule: ['pos'], why: t('The place of the letter in the alphabet') };
    }
  };
  var ANA_LEVELS = [['add'], ['mul'], ['shift1'], ['square', 'div', 'cube'], ['shiftn'], ['lin'], ['reverse', 'pos', 'mirror']];
  var ANA_ALL = ['add', 'mul', 'div', 'square', 'cube', 'lin', 'lin', 'shift1', 'shiftn', 'shiftn', 'reverse', 'mirror', 'pos'];

  def('analogies', {
    group: 'patterns', name: 'Analogies', desc: 'This is to that as the third is to \u2026 what?', icon: 'a:b',
    unlock: un('series', 2), engine: 'choice', layout: 'grid', n: 8,
    how: 'The first pair is linked by a rule. Apply the same rule to the last item.',
    time: function (L) { return tier(L, [8, 9, 10, 12, 14, 16, 14, 15]) - Math.min(4, grow(L, 14, 6, 4)); },
    gen: function (L, r) {
      var s = L <= 7 ? 1 + (L > 3 ? 1 : 0) : 2 + grow(L, 8, 3, 12);
      var kinds = L <= ANA_LEVELS.length ? ANA_LEVELS[L - 1] : ANA_ALL;
      for (var guard = 0; guard < 40; guard++) {
        var o = ANA[r.pick(kinds)](r, s), preds, opts, a, i, hits = 0;
        if (o.pairs.some(function (p) { return p[0] === o.q; })) continue;          // the query must not repeat an example
        if (o.kind === 'num') {
          if (o.a < 1 || o.a > 99999) continue;
          preds = R.numRulePreds(o.pairs, o.q);
          opts = numOptions(r, o.a, preds, [o.q + 1, o.a + o.q, o.q * 2]);
        } else if (o.kind === 'ln') {
          preds = R.letterNumPreds(o.pairs, o.q);
          opts = numOptions(r, o.a, preds, []);
        } else {
          preds = R.letterRulePreds(o.pairs, o.q);
          opts = letterOptions(r, o.a, preds);
        }
        if (opts.length !== 4) continue;
        for (i = 0; i < preds.length; i++) if (opts.indexOf(preds[i].v) >= 0 && preds[i].v !== o.a) hits++;
        if (hits || !preds.some(function (p) { return p.v === o.a; })) continue;
        a = opts.indexOf(o.a);
        return { q: anaQ(o.pairs, o.q), options: opts.map(String), a: a, steps: [o.why], meta: ['ana', o.kind, o.pairs, o.q, o.rule, o.a] };
      }
      return { q: anaQ([[2, 6]], 5), options: ['7', '11', '13', '15'], a: 3, steps: [t('Multiply by {k}', { k: 3 })], meta: ['ana', 'num', [[2, 6]], 5, ['mul', 3], 15] };
    }
  });

  // ══ Pattern matrices ═══════════════════════════════════════════════════
  // A figure is [shape, count, fill, size, turn, dots]:
  //   shape 0 circle 1 square 2 triangle 3 diamond 4 cross 5 half-disc 6 arrow
  //   count 1..4 · fill 0 outline 1 tinted 2 solid · size 0..2 · turn 0..3 quarter turns
  //   dots: 4-bit mask of corner dots
  var ATTR_KIND = ['cat', 'num', 'cat', 'num', 'rot', 'mask'];
  var ATTR_NAME = ['Shape', 'How many', 'Shading', 'Size', 'Turn', 'Dots'];
  var ORIENT = [2, 5, 6];                         // shapes whose turn can be seen
  R.ORIENT = ORIENT;

  function stepOf(a, b, mod) { return mod ? ((b - a) % mod + mod) % mod : b - a; }
  function linePredict(A, B, x, y, kind) {
    var out = [], mod = kind === 'rot' ? 4 : 0, s, set, sb;
    if (A[0] === A[1] && A[1] === A[2] && B[0] === B[1] && B[1] === B[2] && x === y) out.push(x);
    if (kind === 'num' || kind === 'rot') {
      s = stepOf(A[0], A[1], mod);
      if (s !== 0 && !(mod && s === 2) && stepOf(A[1], A[2], mod) === s && stepOf(B[0], B[1], mod) === s && stepOf(B[1], B[2], mod) === s && stepOf(x, y, mod) === s) {
        out.push(mod ? (y + s) % mod : y + s);
      }
    }
    if (A[0] !== A[1] && A[0] !== A[2] && A[1] !== A[2] && x !== y) {
      set = A.slice().sort(function (p, q) { return p - q; }); sb = B.slice().sort(function (p, q) { return p - q; });
      if (set[0] === sb[0] && set[1] === sb[1] && set[2] === sb[2] && set.indexOf(x) >= 0 && set.indexOf(y) >= 0) {
        out.push(set.filter(function (v) { return v !== x && v !== y; })[0]);
      }
    }
    if (kind === 'mask') {
      if (A[2] === (A[0] ^ A[1]) && B[2] === (B[0] ^ B[1])) out.push(x ^ y);
      if (A[2] === (A[0] | A[1]) && B[2] === (B[0] | B[1])) out.push(x | y);
      if (A[2] === (A[0] & A[1]) && B[2] === (B[0] & B[1])) out.push(x & y);
    }
    return out;
  }
  // every value the missing corner could take, reading along rows or down columns
  R.matrixPredict = function (v, kind) {
    var a = linePredict(v[0], v[1], v[2][0], v[2][1], kind);
    var b = linePredict([v[0][0], v[1][0], v[2][0]], [v[0][1], v[1][1], v[2][1]], v[0][2], v[1][2], kind);
    var out = [];
    a.concat(b).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  };

  function latin3(r, vals) {
    var base = r.chance(0.5) ? [[0, 1, 2], [1, 2, 0], [2, 0, 1]] : [[0, 1, 2], [2, 0, 1], [1, 2, 0]];
    return r.shuffle([0, 1, 2]).map(function (ri) { return base[ri].map(function (i) { return vals[i]; }); });
  }
  function grid3(fn) { var out = []; for (var i = 0; i < 3; i++) { out.push([]); for (var j = 0; j < 3; j++) out[i].push(fn(i, j)); } return out; }

  // values for one attribute laid out along rows
  function matrixAttr(r, attr, type, dom) {
    var vals, v, step, lo, hi, starts, s0, rows, i, a, b;
    if (type === 'const') { v = r.pick(dom); return grid3(function () { return v; }); }
    if (type === 'row') { vals = r.sample(dom, 3); return grid3(function (i2) { return vals[i2]; }); }
    if (type === 'dist') { return latin3(r, r.sample(dom, 3)); }
    if (type === 'prog') {
      if (attr === 4) {
        step = r.pick([1, 3]); s0 = r.int(0, 3);
        starts = r.chance(0.5) ? [s0, s0, s0] : [r.int(0, 3), r.int(0, 3), r.int(0, 3)];
        return grid3(function (i2, j) { return (starts[i2] + step * j) % 4; });
      }
      lo = Math.min.apply(null, dom); hi = Math.max.apply(null, dom); step = r.chance(0.7) ? 1 : -1;
      var first = step > 0 ? r.int(lo, hi - 2) : r.int(lo + 2, hi);
      starts = hi - lo > 2 && r.chance(0.5) ? [0, 0, 0].map(function () { return step > 0 ? r.int(lo, hi - 2) : r.int(lo + 2, hi); }) : [first, first, first];
      return grid3(function (i2, j) { return starts[i2] + step * j; });
    }
    // dots: the third is the first two combined
    rows = [];
    for (i = 0; i < 3; i++) {
      a = r.int(1, 14); b = r.int(1, 14);
      if (a === b) b = a ^ r.pick([1, 2, 4, 8]) || 3;
      // the first row always overlaps, so "combined" and "cancel out" cannot be confused
      if (i === 0 && !(a & b)) b |= a & -a;
      if (i === 0 && a === b) a ^= (15 ^ b) & -(15 ^ b);
      rows.push([a, b, type === 'xor' ? a ^ b : a | b]);
    }
    return rows;
  }

  var MAT_SIMPLE = [[[1, 'prog']], [[0, 'row']], [[2, 'row']], [[3, 'prog']]];
  var MAT_L2 = [[[0, 'dist']], [[2, 'dist']], [[1, 'dist']], [[3, 'row']]];
  var MAT_TYPES = { 0: ['row', 'dist'], 1: ['row', 'prog', 'dist'], 2: ['row', 'dist'], 3: ['row', 'prog', 'dist'], 4: ['prog', 'dist'], 5: ['xor', 'or'] };
  function matrixPlan(L, r) {
    var k, pool, plan = [], i, attrs;
    if (L <= 1) return r.pick(MAT_SIMPLE);
    if (L === 2) return r.pick(MAT_L2);
    k = L <= 6 ? 2 : L <= 9 ? 3 : L <= 13 ? 4 : 5;
    if (L === 5) attrs = [4].concat(r.sample([0, 1, 2, 3], 1));
    else if (L === 6) attrs = [5].concat(r.sample([0, 1, 2, 3], 1));
    else {
      pool = L <= 4 ? [0, 1, 2, 3] : L <= 9 ? [0, 1, 2, 3, r.pick([4, 5])] : [0, 1, 2, 3, 4, 5];
      attrs = r.sample(pool, k);
    }
    for (i = 0; i < attrs.length; i++) {
      var types = MAT_TYPES[attrs[i]];
      plan.push([attrs[i], L === 3 && i === 0 ? types[0] : r.pick(types)]);
    }
    return plan;
  }
  var MAT_TEXT = {
    row: ['{a}: the same all along each row', '{a}: the same all down each column'],
    prog: ['{a}: changes by one step along each row', '{a}: changes by one step down each column'],
    dist: ['{a}: one of each kind in every row and column', '{a}: one of each kind in every row and column'],
    xor: ['Dots: the third box in each row is the first two combined, and dots in both cancel out', 'Dots: the third box in each column is the first two combined, and dots in both cancel out'],
    or: ['Dots: the third box in each row is the first two put together', 'Dots: the third box in each column is the first two put together']
  };

  function matrixBuild(L, r, plan) {
    var active = {}, i, V = [], attr;
    plan.forEach(function (p) { active[p[0]] = p[1]; });
    var turning = active[4] !== undefined;
    var shapes = turning ? ORIENT.slice() : r.sample([0, 1, 2, 3, 4, 5, 6], 4);
    var sizing = active[3] !== undefined, counting = active[1] !== undefined;
    var dom = [shapes, counting ? (sizing ? [1, 2, 3] : [1, 2, 3, 4]) : [1], [0, 1, 2], sizing ? [0, 1, 2] : [2], [0, 1, 2, 3], null];
    for (attr = 0; attr < 6; attr++) {
      if (active[attr] !== undefined) V.push(matrixAttr(r, attr, active[attr], dom[attr]));
      else if (attr === 5 || attr === 4) V.push(grid3(function () { return 0; }));
      else V.push(matrixAttr(r, attr, 'const', attr === 2 ? [0, 2, 2] : dom[attr]));
    }
    // each attribute must have exactly one possible value in the missing corner
    for (attr = 0; attr < 6; attr++) {
      var pr = R.matrixPredict(V[attr], ATTR_KIND[attr]);
      if (pr.length !== 1 || pr[0] !== V[attr][2][2]) return null;
    }
    var axis = L >= 4 && r.chance(0.5) ? 1 : 0;
    function cell(i2, j) { return V.map(function (g2) { return axis ? g2[j][i2] : g2[i2][j]; }); }
    var cells = [], ans = cell(2, 2), j;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) if (i < 2 || j < 2) cells.push(cell(i, j));

    // wrong options: each breaks one rule (or changes one thing that should have stayed put)
    var hot = [], cold = [], seen = {};
    seen[ans.join()] = 1;
    function variant(a2, val) {
      var c = ans.slice(); c[a2] = val;
      if (seen[c.join()]) return null;
      return c;
    }
    function alts(a2) {
      var cur = ans[a2], out = [], d2;
      if (a2 === 0) out = shapes.filter(function (s) { return s !== cur; });
      else if (a2 === 1) { if (cur > 1) out.push(cur - 1); if (cur < 4) out.push(cur + 1); }
      else if (a2 === 2) out = [0, 1, 2].filter(function (x) { return x !== cur; });
      else if (a2 === 3) out = (ans[1] > 1 || sizing ? [0, 1, 2] : [0, 1, 2]).filter(function (x) { return x !== cur; });
      else if (a2 === 4) { if (ORIENT.indexOf(ans[0]) >= 0) out = [0, 1, 2, 3].filter(function (x) { return x !== cur; }); }
      else if (active[5] !== undefined) { for (d2 = 1; d2 <= 8; d2 *= 2) out.push(cur ^ d2); }
      return out;
    }
    for (attr = 0; attr < 6; attr++) {
      alts(attr).forEach(function (val) {
        var c = variant(attr, val);
        // a changed shape must keep the turn readable
        if (c && attr === 0 && ORIENT.indexOf(val) < 0 && c[4] !== 0) return;
        if (c) (active[attr] !== undefined ? hot : cold).push(c);
      });
    }
    hot = r.shuffle(hot); cold = r.shuffle(cold);
    var wrong = [], want = Math.min(hot.length, plan.length >= 3 ? 5 : 3);
    function take(list) { while (list.length && wrong.length < 5) { var c = list.shift(); if (!seen[c.join()]) { seen[c.join()] = 1; wrong.push(c); return true; } } return false; }
    while (wrong.length < want && take(hot)) { /* rule-breaking options first */ }
    while (wrong.length < 5 && (take(cold) || take(hot))) { /* then fill up */ }
    if (wrong.length < 5) return null;
    var options = r.shuffle(wrong.concat([ans]));
    var a = -1;
    for (i = 0; i < options.length; i++) if (options[i].join() === ans.join()) a = i;
    return {
      cells: cells, options: options, a: a,
      steps: plan.map(function (p) { return t(MAT_TEXT[p[1]][axis], { a: t(ATTR_NAME[p[0]]) }); }),
      meta: ['matrix', axis, plan]
    };
  }

  def('matrices', {
    group: 'patterns', name: 'Pattern grids', desc: 'Eight figures follow rules. Choose the ninth.', icon: '\u25CB\u25A1?',
    unlock: un('odd-one', 2), engine: 'items', ask: 'rsnMatrix', n: 7,
    how: 'Look along the rows and down the columns to find what changes and what stays. Then pick the missing piece.',
    time: function (L) { return tier(L, [10, 12, 16, 18, 20, 22, 26, 26, 28, 32]) - Math.min(8, grow(L, 16, 5, 8)); },
    gen: function (L, r) {
      for (var guard = 0; guard < 30; guard++) {
        var p = matrixBuild(L, r, matrixPlan(L, r));
        if (p) return p;
      }
      return matrixBuild(1, r, [[1, 'prog']]) || matrixBuild(1, r, [[1, 'prog']]) || {
        cells: [[0, 1, 2, 2, 0, 0], [0, 2, 2, 2, 0, 0], [0, 3, 2, 2, 0, 0], [0, 1, 2, 2, 0, 0], [0, 2, 2, 2, 0, 0], [0, 3, 2, 2, 0, 0], [0, 1, 2, 2, 0, 0], [0, 2, 2, 2, 0, 0]],
        options: [[0, 3, 2, 2, 0, 0], [0, 2, 2, 2, 0, 0], [0, 4, 2, 2, 0, 0], [1, 3, 2, 2, 0, 0], [0, 3, 0, 2, 0, 0], [3, 3, 2, 2, 0, 0]], a: 0,
        steps: [t(MAT_TEXT.prog[0], { a: t(ATTR_NAME[1]) })], meta: ['matrix', 0, [[1, 'prog']]]
      };
    }
  });

  // ══ Syllogisms ═════════════════════════════════════════════════════════
  // A "world" is the set of kinds of individual that exist; a kind is which of
  // the groups it belongs to. Statement forms: 0 All x are y · 1 No x are y ·
  // 2 Some x are y · 3 Some x are not y. Every group has at least one member.
  var SYL_REAL = [['chefs', 'chef'], ['cyclists', 'cyclist'], ['dancers', 'dancer'], ['painters', 'painter'], ['runners', 'runner'], ['singers', 'singer'],
    ['gardeners', 'gardener'], ['swimmers', 'swimmer'], ['writers', 'writer'], ['pilots', 'pilot'], ['bakers', 'baker'], ['drummers', 'drummer'],
    ['poets', 'poet'], ['skaters', 'skater'], ['climbers', 'climber'], ['sailors', 'sailor']];
  var SYL_FAKE = [['wugs', 'wug'], ['daxes', 'dax'], ['blickets', 'blicket'], ['zibs', 'zib'], ['toves', 'tove'], ['gorps', 'gorp'], ['fendles', 'fendle'],
    ['miffs', 'miff'], ['plooms', 'ploom'], ['yarks', 'yark'], ['snibs', 'snib'], ['quorts', 'quort'], ['vims', 'vim'], ['hobs', 'hob'], ['jups', 'jup'], ['kleps', 'klep']];
  var SYL_TEXT = ['All {a} are {b}', 'No {a} are {b}', 'Some {a} are {b}', 'Some {a} are not {b}'];
  var SYL_SO = ['So all {a} are {b}', 'So no {a} are {b}', 'So some {a} are {b}', 'So some {a} are not {b}'];

  function sylMask(nT, x, y, both) {          // kinds that are x and (y or not y)
    var mask = 0, k;
    for (k = 0; k < (1 << nT); k++) if ((k >> x & 1) && (k >> y & 1) === (both ? 1 : 0)) mask |= 1 << k;
    return mask;
  }
  function sylHolds(world, st, nT) {
    var both = sylMask(nT, st[1], st[2], true), only = sylMask(nT, st[1], st[2], false);
    return st[0] === 0 ? !(world & only) : st[0] === 1 ? !(world & both) : st[0] === 2 ? !!(world & both) : !!(world & only);
  }
  // { valid, possible, counter: a smallest world where the premises hold and the conclusion fails }
  R.sylCheck = function (nT, premises, conclusion) {
    var kinds = 1 << nT, total = Math.pow(2, kinds), world, i, ok, counter = 0, best = 99, possible = false, bits, term = [];
    for (i = 0; i < nT; i++) { bits = 0; for (var k = 0; k < kinds; k++) if (k >> i & 1) bits |= 1 << k; term.push(bits); }
    var tests = premises.concat([conclusion]).map(function (st) {
      return { f: st[0], both: sylMask(nT, st[1], st[2], true), only: sylMask(nT, st[1], st[2], false) };
    });
    function holds(w, q) { return q.f === 0 ? !(w & q.only) : q.f === 1 ? !(w & q.both) : q.f === 2 ? !!(w & q.both) : !!(w & q.only); }
    for (world = 1; world < total; world++) {
      ok = true;
      for (i = 0; i < nT && ok; i++) if (!(world & term[i])) ok = false;
      for (i = 0; i < premises.length && ok; i++) if (!holds(world, tests[i])) ok = false;
      if (!ok) continue;
      possible = true;
      if (!holds(world, tests[premises.length])) {
        bits = 0; for (i = world; i; i &= i - 1) bits++;
        if (bits < best) { best = bits; counter = world; }
      }
    }
    return { valid: possible && !counter, possible: possible, counter: counter };
  };
  R.sylHolds = sylHolds;
  // One pass over every world for a whole list of candidate conclusions.
  function sylSurvey(nT, premises, concls) {
    var kinds = 1 << nT, total = Math.pow(2, kinds), world, i, k, bits, term = [], possible = false;
    function prep(st) { return { f: st[0], both: sylMask(nT, st[1], st[2], true), only: sylMask(nT, st[1], st[2], false) }; }
    function holds(w, q) { return q.f === 0 ? !(w & q.only) : q.f === 1 ? !(w & q.both) : q.f === 2 ? !!(w & q.both) : !!(w & q.only); }
    for (i = 0; i < nT; i++) { bits = 0; for (k = 0; k < kinds; k++) if (k >> i & 1) bits |= 1 << k; term.push(bits); }
    var P = premises.map(prep), C = concls.map(prep), out = concls.map(function () { return { counter: 0, size: 99 }; });
    scan: for (world = 1; world < total; world++) {
      for (i = 0; i < nT; i++) if (!(world & term[i])) continue scan;
      for (i = 0; i < P.length; i++) if (!holds(world, P[i])) continue scan;
      possible = true; bits = -1;
      for (i = 0; i < C.length; i++) {
        if (holds(world, C[i])) continue;
        if (bits < 0) { bits = 0; for (k = world; k; k &= k - 1) bits++; }
        if (bits < out[i].size) { out[i].size = bits; out[i].counter = world; }
      }
    }
    return { possible: possible, list: out };
  }

  def('syllogisms', {
    group: 'logic', name: 'Does it follow?', desc: 'Two statements and a conclusion. Is it watertight?', icon: 'A\u2192C',
    unlock: un('ordering', 2), lesson: 'syllogism-circles', engine: 'choice', layout: 'row', n: 8,
    how: 'Take both statements as true, and assume every group has at least one member. Does the conclusion have to be true?',
    time: function (L) { return tier(L, [9, 10, 12, 14, 15, 16, 16, 18, 22]) - Math.min(5, grow(L, 14, 6, 5)); },
    gen: function (L, r) {
      var forms = L <= 1 ? [0] : L === 2 ? [0, 0, 1] : L === 3 ? [0, 1, 2] : [0, 1, 2, 3];
      var nT = L >= 9 && r.chance(Math.min(0.6, 0.3 + 0.03 * (L - 9))) ? 4 : 3;
      var pool = L <= 4 ? SYL_REAL : L <= 6 ? (r.chance(0.5) ? SYL_REAL : SYL_FAKE) : SYL_FAKE;
      var nouns = r.sample(pool, nT), want = r.chance(0.5), prem, concl, res = null, i, guard, cands, sv, fit;
      function st(form, x, y) { return [form, x, y]; }
      function link(x, y) { return r.chance(0.5) ? st(r.pick(forms), x, y) : st(r.pick(forms), y, x); }
      function both(x, y) { var out = []; for (var fm = 0; fm < 4; fm++) { out.push(st(fm, x, y)); out.push(st(fm, y, x)); } return out; }
      function valid(sv2) { var out = []; for (var q = 0; q < sv2.list.length; q++) if (sv2.possible && !sv2.list[q].counter) out.push(q); return out; }
      // A four-group chain that holds is built from two three-group steps, so no
      // search over the 65 536 four-group worlds is needed to find one.
      for (guard = 0; nT === 4 && want && guard < 60 && !res; guard++) {
        var p1 = link(0, 1), p2 = link(1, 2), mids = both(0, 2), ok1 = valid(sylSurvey(3, [p1, p2], mids));
        if (!ok1.length) continue;
        var mid = mids[r.pick(ok1)], p3 = link(2, 3), re = [0, 0, 1, 2];
        var ends = both(0, 2), ok2 = valid(sylSurvey(3, [st(mid[0], re[mid[1]], re[mid[2]]), st(p3[0], re[p3[1]], re[p3[2]])], ends));
        if (!ok2.length) continue;
        fit = ends[r.pick(ok2)];
        prem = [p1, p2, p3]; concl = st(fit[0], fit[1] ? 3 : 0, fit[2] ? 3 : 0);
        res = { valid: true, counter: 0 };
      }
      if (nT === 4 && want && !res) { nT = 3; nouns = nouns.slice(0, 3); }
      for (guard = 0; guard < (nT === 4 ? 8 : 60) && !res; guard++) {
        prem = [];
        for (i = 0; i < nT - 1; i++) prem.push(link(i, i + 1));
        cands = [];
        forms.forEach(function (fm) {
          if (cands.some(function (c) { return c[0] === fm; })) return;
          cands.push(st(fm, 0, nT - 1));
          if (L >= 5) cands.push(st(fm, nT - 1, 0));
        });
        sv = sylSurvey(nT, prem, cands);
        if (!sv.possible) continue;
        fit = [];
        for (i = 0; i < cands.length; i++) if ((sv.list[i].counter === 0) === want) fit.push(i);
        if (!fit.length) continue;
        i = r.pick(fit); concl = cands[i];
        res = { valid: want, counter: sv.list[i].counter };
      }
      if (!res) { prem = [st(0, 0, 1), st(0, 1, 2)]; concl = st(0, 0, 2); nT = 3; nouns = nouns.slice(0, 3); res = R.sylCheck(3, prem, concl); }
      var order = L >= 4 ? r.shuffle(prem) : prem;
      function say(tpl, s2) { return t(tpl[s2[0]], { a: nouns[s2[1]][0], b: nouns[s2[2]][0] }); }
      var q = order.map(function (s2) { return say(SYL_TEXT, s2) + '.'; }).join('\n') + '\n' + say(SYL_SO, concl) + '.';
      var why;
      if (res.valid) why = [t('Whenever the statements are true, the conclusion is true too. No arrangement breaks it.')];
      else {
        why = [t('It can fail. Picture a world with only:')];
        for (var k = 0; k < (1 << nT); k++) {
          if (!(res.counter >> k & 1)) continue;
          var yes = [], no = [];
          for (i = 0; i < nT; i++) (k >> i & 1 ? yes : no).push(nouns[i][1]);
          var v3 = { a: yes[0], b: yes.slice(1).join(t(' and a ')), c: no.join(t(' or a ')) };
          why.push(yes.length > 1 && no.length ? t('a {a} that is also a {b}, but not a {c}', v3) : yes.length > 1 ? t('a {a} that is also a {b}', v3)
            : no.length ? t('a {a} that is not a {c}', v3) : t('a {a}', v3));
        }
      }
      return { q: q, note: 'does the last line have to be true?', options: [t('Follows'), t('Does not follow')], a: res.valid ? 0 : 1, steps: why,
        meta: ['syl', nT, prem, concl] };
    }
  });

  // ══ Ordering ═══════════════════════════════════════════════════════════
  var NAMES = ['Ali', 'Ben', 'Caro', 'Dina', 'Emre', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kofi', 'Lena', 'Mei', 'Nico', 'Omar', 'Priya',
    'Quinn', 'Rosa', 'Sami', 'Tara', 'Uma', 'Vik', 'Wen', 'Yara', 'Zoe'];
  R.NAMES = NAMES;
  var DIMS = [
    { more: 'taller', less: 'shorter', top: 'tallest', bottom: 'shortest', base: 'tall' },
    { more: 'older', less: 'younger', top: 'oldest', bottom: 'youngest', base: 'old' },
    { more: 'faster', less: 'slower', top: 'fastest', bottom: 'slowest', base: 'fast' },
    { more: 'heavier', less: 'lighter', top: 'heaviest', bottom: 'lightest', base: 'heavy' }
  ];
  // who can sit at each rank (0 = most) given true pairs [more, less]
  R.orderCandidates = function (n, pairs, rank) {
    var found = {}, pos = [], used = [], count = 0;
    function place(k) {
      var i, j, ok;
      if (k === n) { found[pos[rank]] = 1; count++; return; }
      for (i = 0; i < n; i++) {
        if (used[i]) continue;
        // person i takes rank k: everyone who must be above i has to be placed already
        ok = true;
        for (j = 0; j < pairs.length && ok; j++) if (pairs[j][1] === i && !used[pairs[j][0]]) ok = false;
        if (!ok) continue;
        used[i] = true; pos[k] = i; place(k + 1); used[i] = false;
      }
    }
    place(0);
    return { who: Object.keys(found).map(Number), orders: count };
  };

  def('ordering', {
    group: 'logic', name: 'Who comes first?', desc: 'Line people up from a few comparisons', icon: 'A>B',
    engine: 'choice', layout: 'grid', n: 8,
    how: 'Read the clues, build the order in your head, and answer the question.',
    time: function (L) { return tier(L, [8, 10, 13, 15, 18, 20, 22, 26]) - Math.min(6, grow(L, 14, 5, 6)); },
    gen: function (L, r) {
      var n = tier(L, [3, 3, 4, 4, 5, 5, 5, 6]), dim = r.pick(DIMS);
      var names = r.sample(NAMES, n).sort(), order = r.shuffle(names.map(function (x, i) { return i; }));   // order[0] is the most
      var ranks = [0, n - 1];
      if (L >= 4) { ranks.push(1); ranks.push(n - 2); }
      var rank = r.pick(ranks), unsure = L >= 6 && r.chance(0.25), pairs = null, cand, i, guard, a, b;
      function chain() { var out = []; for (var k = 0; k < n - 1; k++) out.push([order[k], order[k + 1]]); return out; }
      for (guard = 0; guard < 30 && !pairs; guard++) {
        var tryPairs = chain();
        if (L >= 7 || unsure) {
          // swap some neighbour clues for longer-range ones (or drop one) and see what is still certain
          var edits = unsure ? 1 : r.int(1, 2);
          for (i = 0; i < edits; i++) {
            var at = r.int(0, tryPairs.length - 1);
            a = r.int(0, n - 3); b = r.int(a + 2, n - 1);
            tryPairs.splice(at, 1, [order[a], order[b]]);
          }
        }
        // everyone has to be named in a clue: a person who is only an answer button is not part of the story
        var named = {}, nNamed = 0;
        tryPairs.forEach(function (pr) { named[pr[0]] = 1; named[pr[1]] = 1; });
        for (i = 0; i < n; i++) if (named[i]) nNamed++;
        if (nNamed < n) continue;
        cand = R.orderCandidates(n, tryPairs, rank);
        if (unsure ? cand.who.length > 1 : cand.who.length === 1) pairs = tryPairs;
      }
      if (!pairs) { pairs = chain(); unsure = false; cand = R.orderCandidates(n, pairs, rank); }
      var shown = L >= 2 ? r.shuffle(pairs) : pairs;
      var lines = shown.map(function (p) {
        var flip = L >= 3 && r.chance(0.5);
        if (L >= 7 && r.chance(0.25)) return t('{a} is not as {adj} as {b}.', { a: names[p[1]], b: names[p[0]], adj: t(dim.base) });
        return flip ? t('{a} is {rel} than {b}.', { a: names[p[1]], b: names[p[0]], rel: t(dim.less) })
          : t('{a} is {rel} than {b}.', { a: names[p[0]], b: names[p[1]], rel: t(dim.more) });
      });
      var sup = rank === 0 || rank === 1 ? t(dim.top) : t(dim.bottom);
      var ask = rank === 0 || rank === n - 1 ? t('Who is the {sup}?', { sup: sup }) : t('Who is the second {sup}?', { sup: sup });
      var options = names.slice();
      if (L >= 6) options.push(t('Cannot tell'));
      var why;
      if (unsure) why = [t('It could be {a} or {b}. The clues do not settle it.', { a: names[cand.who[0]], b: names[cand.who[1]] })];
      else if (cand.orders === 1) why = [t('From {top} to {bottom}:', { top: t(dim.top), bottom: t(dim.bottom) }), order.map(function (i2) { return names[i2]; }).join(' \u203A ')];
      else why = [t('Whatever the rest of the order is, it has to be {name}.', { name: names[cand.who[0]] })];
      return { q: lines.join('\n') + '\n' + ask, options: options, a: unsure ? n : cand.who[0], steps: why, meta: ['order', n, pairs, rank, unsure ? 1 : 0] };
    }
  });

  // ══ Code deduction ═════════════════════════════════════════════════════
  // [digits in the code, highest digit, repeats allowed]
  var CODE_LEVELS = [[3, 4, 0], [3, 5, 0], [3, 6, 0], [4, 5, 0], [4, 6, 0], [4, 6, 1], [4, 7, 0], [4, 8, 0], [4, 7, 1], [5, 6, 0], [5, 7, 0], [4, 9, 0], [5, 8, 0]];
  var codeSpaces = {};
  R.codeSpace = function (n, d, rep) {
    var key = n + '/' + d + '/' + rep, out = [];
    if (codeSpaces[key]) return codeSpaces[key];
    (function rec(prefix) {
      if (prefix.length === n) { out.push(prefix); return; }
      for (var x = 1; x <= d; x++) if (rep || prefix.indexOf(String(x)) < 0) rec(prefix + x);
    })('');
    codeSpaces[key] = out;
    return out;
  };
  function fbKey(code, guess) {               // exact * 10 + misplaced
    var n = code.length, exact = 0, common = 0, used = 0, i, j;
    for (i = 0; i < n; i++) {
      if (code.charCodeAt(i) === guess.charCodeAt(i)) exact++;
      for (j = 0; j < n; j++) {
        if (!(used >> j & 1) && code.charCodeAt(i) === guess.charCodeAt(j)) { used |= 1 << j; common++; break; }
      }
    }
    return exact * 10 + common - exact;
  }
  // [digits right and in the right place, digits right but in the wrong place]
  R.codeFeedback = function (code, guess) { var k = fbKey(String(code), String(guess)); return [Math.floor(k / 10), k % 10]; };
  function codeFits(space, clues, stopAt) {
    var out = [], i, j, ok;
    for (i = 0; i < space.length; i++) {
      ok = true;
      for (j = 0; j < clues.length && ok; j++) if (fbKey(space[i], clues[j][0]) !== clues[j][1] * 10 + clues[j][2]) ok = false;
      if (ok) { out.push(space[i]); if (out.length >= stopAt) break; }
    }
    return out;
  }

  def('code-deduce', {
    group: 'logic', name: 'Crack the code', desc: 'Each clue scores a guess. Only one code fits them all.', icon: '#?',
    unlock: un('ordering', 3), engine: 'items', ask: 'rsnCode',
    how: 'Every row is a guess with its score: how many digits are right and in place, and how many are right but in the wrong place. Find the code.',
    n: function (L) { return L <= 3 ? 5 : L <= 9 ? 4 : 3; },
    time: function (L) { return tier(L, [20, 25, 30, 40, 50, 60, 60, 70, 80, 90, 100, 100, 120]) - Math.min(40, grow(L, 16, 2, 40)); },
    gen: function (L, r) {
      var cfg = L <= CODE_LEVELS.length ? CODE_LEVELS[L - 1] : r.pick(CODE_LEVELS.slice(-5));
      var n = cfg[0], d = cfg[1], rep = cfg[2], space = R.codeSpace(n, d, rep);
      var code, left, clues, used, guard, i, j, g2, key, keep, best, bestLeft, attempt, rest;
      function distinct(c) { var seen = {}, k = 0; for (var q = 0; q < c.length; q++) if (!seen[c.charAt(q)]) { seen[c.charAt(q)] = 1; k++; } return k; }
      function cut(guess) {
        var k2 = fbKey(code, guess), out = [];
        for (var q = 0; q < left.length; q++) if (fbKey(left[q], guess) === k2) out.push(left[q]);
        return { clue: [guess, Math.floor(k2 / 10), k2 % 10], left: out };
      }
      for (attempt = 0; attempt < 4; attempt++) {
        // a code with the same digit three times over is no fun to hunt for
        for (guard = 0; guard < 20; guard++) { code = r.pick(space); if (distinct(code) >= n - 1) break; }
        left = space; clues = []; used = {};
        for (guard = 0; guard < 16 && left.length > 1; guard++) {
          best = null;
          for (i = 0; i < 4; i++) {
            g2 = guard >= 8 ? r.pick(left) : r.pick(space);     // late guesses come from what is still possible: they always cut
            if (g2 === code || used[g2]) continue;
            keep = cut(g2);
            if (keep.left.length < left.length && (!best || keep.left.length < best.left.length)) best = keep;
          }
          if (best) { clues.push(best.clue); used[best.clue[0]] = 1; left = best.left; }
        }
        while (left.length > 1) {                               // very rare: finish off with the leftovers themselves
          keep = cut(left[0] === code ? left[1] : left[0]);
          clues.push(keep.clue); left = keep.left;
        }
        if (space.length <= 2600) {                             // drop clues the others already cover
          for (i = clues.length - 1; i >= 0 && clues.length > 2; i--) {
            rest = clues.slice(0, i).concat(clues.slice(i + 1));
            if (codeFits(space, rest, 2).length === 1) clues = rest;
          }
        }
        if (clues.length >= (n >= 4 ? 3 : 2)) break;            // two-line giveaways on long codes: try another code
      }
      var why = [t('It is the only code that fits every clue.')];
      for (i = 0; i < clues.length; i++) {
        if (clues[i][1] + clues[i][2] === 0) {
          why.push(t('Row {i} scores nothing, so none of its digits are in the code.', { i: i + 1 }));
          break;
        }
      }
      return { n: n, d: d, rep: rep, clues: clues, a: code, steps: why };
    }
  });

  // ══ Balance scales ═════════════════════════════════════════════════════
  // A weighing is [left pan, right pan, sign]: sign 1 = left side is heavier
  // (it drops), -1 = right side is heavier, 0 = level. Pans list shape numbers.
  var BAL = ['circle', 'square', 'triangle', 'diamond'], BAL_PL = ['circles', 'squares', 'triangles', 'diamonds'];
  R.BAL = BAL;
  function balVec(k, left, right) {
    var c = [], i;
    for (i = 0; i < k; i++) c.push(0);
    left.forEach(function (s) { c[s]++; });
    right.forEach(function (s) { c[s]--; });
    return c;
  }
  function rowNorm(c) {
    var gg = 0, i;
    for (i = 0; i < c.length; i++) gg = m.gcd(gg, c[i]);
    return gg > 1 ? c.map(function (x) { return x / gg; }) : c;
  }
  // Can positive weights satisfy every weighing plus the extra conditions
  // (each { c: coefficients, s: 1 for "> 0", 0 for ">= 0" })? Exact: level scales
  // remove one unknown each, the rest go by Fourier–Motzkin elimination.
  R.balanceFeasible = function (k, weighs, extra) {
    var rows = [], eqs = [], i, j, v, c, e, a, b, pos, neg, keep, seen, key;
    weighs.forEach(function (wg) {
      var c2 = balVec(k, wg[0], wg[1]);
      if (wg[2] === 0) eqs.push(c2);
      else rows.push({ c: wg[2] > 0 ? c2 : c2.map(function (x) { return -x; }), s: 1 });
    });
    (extra || []).forEach(function (x) { rows.push({ c: x.c.slice(), s: x.s ? 1 : 0 }); });
    for (i = 0; i < k; i++) { c = []; for (j = 0; j < k; j++) c.push(i === j ? 1 : 0); rows.push({ c: c, s: 1 }); }
    function combine(c1, k1, c2, k2) { var out = []; for (var q = 0; q < k; q++) out.push(k1 * c1[q] + k2 * c2[q]); return rowNorm(out); }
    for (i = 0; i < eqs.length; i++) {
      e = eqs[i]; v = -1;
      for (j = 0; j < k; j++) if (e[j] !== 0) { v = j; break; }
      if (v < 0) continue;
      a = e[v];
      for (j = i + 1; j < eqs.length; j++) if (eqs[j][v] !== 0) eqs[j] = combine(eqs[j], a, e, -eqs[j][v]);
      for (j = 0; j < rows.length; j++) {
        b = rows[j].c[v];
        if (b !== 0) rows[j].c = combine(rows[j].c, Math.abs(a), e, a > 0 ? -b : b);
      }
    }
    for (v = 0; v < k; v++) {
      pos = []; neg = []; keep = []; seen = {};
      for (i = 0; i < rows.length; i++) (rows[i].c[v] > 0 ? pos : rows[i].c[v] < 0 ? neg : keep).push(rows[i]);
      for (i = 0; i < pos.length; i++) for (j = 0; j < neg.length; j++) {
        keep.push({ c: combine(pos[i].c, -neg[j].c[v], neg[j].c, pos[i].c[v]), s: pos[i].s | neg[j].s });
      }
      rows = [];
      for (i = 0; i < keep.length; i++) {
        key = keep[i].c.join() + '/' + keep[i].s;
        if (seen[key]) continue;
        seen[key] = 1;
        for (j = 0; j < k; j++) if (keep[i].c[j] !== 0) break;
        if (j === k) { if (keep[i].s) return false; continue; }      // "0 > 0" can never hold
        rows.push(keep[i]);
      }
      if (rows.length > 600) return true;                              // too tangled to prove: count it as possible
    }
    return true;
  };
  // Is the answer forced? kind 'max'/'min': shape x is strictly the heaviest/lightest.
  // kind 'count': pan `target` weighs exactly x times the shape `unit`.
  R.balanceForced = function (k, weighs, kind, x, target, unit) {
    var j, c;
    function unitVec(pl, mi) { var o = []; for (var q = 0; q < k; q++) o.push(q === pl ? 1 : q === mi ? -1 : 0); return o; }
    if (!R.balanceFeasible(k, weighs, [])) return false;
    if (kind === 'count') {
      c = balVec(k, target, []); c[unit] -= x;
      return !R.balanceFeasible(k, weighs, [{ c: c, s: 1 }]) &&
        !R.balanceFeasible(k, weighs, [{ c: c.map(function (y) { return -y; }), s: 1 }]);
    }
    for (j = 0; j < k; j++) {
      if (j === x) continue;
      if (R.balanceFeasible(k, weighs, [{ c: kind === 'max' ? unitVec(j, x) : unitVec(x, j), s: 0 }])) return false;
    }
    return true;
  };

  function panWeight(pan, w) { var s = 0; for (var i = 0; i < pan.length; i++) s += w[pan[i]]; return s; }
  function multisets(shapes, maxSize) {
    var out = [];
    (function rec(start, cur) {
      if (cur.length) out.push(cur);
      if (cur.length === maxSize) return;
      for (var i = start; i < shapes.length; i++) rec(i, cur.concat([shapes[i]]));
    })(0, []);
    return out;
  }
  function balPrune(k, weighs, kind, x, target, unit, r) {
    var order = r.shuffle(weighs.map(function (wg, i) { return i; })), gone = {}, i, rest;
    for (i = 0; i < order.length; i++) {
      gone[order[i]] = 1;
      rest = weighs.filter(function (wg, q) { return !gone[q]; });
      if (rest.length < 2 || !R.balanceForced(k, rest, kind, x, target, unit)) gone[order[i]] = 0;
    }
    return weighs.filter(function (wg, q) { return !gone[q]; });
  }
  function balFlip(r, wg) { return r.chance(0.5) ? [wg[1], wg[0], -wg[2]] : wg; }
  function balOrder(L, r) {
    var k = L >= 4 ? 4 : 3, w = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], k), i;
    var by = w.map(function (x, i2) { return i2; }).sort(function (p, q) { return w[q] - w[p]; });
    var weighs = [];
    for (i = 0; i < k - 1; i++) weighs.push([[by[i]], [by[i + 1]], 1]);
    if (L >= 2) weighs = r.shuffle(weighs.map(function (wg) { return balFlip(r, wg); }));
    var kind = L >= 2 && r.chance(0.4) ? 'min' : 'max', x = kind === 'max' ? by[0] : by[k - 1];
    return { kind: kind, k: k, weighs: weighs, target: [], unit: 0, options: w.map(function (y, i2) { return i2; }), a: x, w: w,
      q: kind === 'max' ? t('Which shape is the heaviest?') : t('Which shape is the lightest?'),
      steps: [t('Heaviest to lightest: {list}', { list: by.map(function (s) { return t(BAL[s]); }).join(', ') })] };
  }
  function balMixed(L, r) {
    var k = L >= 7 ? 4 : 3, w = r.sample(L >= 7 ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5], k), maxPan = L >= 10 ? 3 : 2, maxW = L >= 10 ? 5 : 4;
    var kind = r.chance(0.6) ? 'max' : 'min', x = 0, i, pool = [], seen = {}, guard, shapes = [];
    for (i = 0; i < k; i++) { shapes.push(i); if (kind === 'max' ? w[i] > w[x] : w[i] < w[x]) x = i; }
    for (guard = 0; guard < 40 && pool.length < (k === 3 ? 5 : 7); guard++) {
      var A = [], B = [], na = r.int(1, maxPan), nb = r.int(1, maxPan), c, key, d;
      for (i = 0; i < na; i++) A.push(r.pick(shapes));
      for (i = 0; i < nb; i++) B.push(r.pick(shapes));
      c = balVec(k, A, B); A = []; B = [];
      for (i = 0; i < k; i++) { for (d = 0; d < c[i]; d++) A.push(i); for (d = 0; d < -c[i]; d++) B.push(i); }
      if (!A.length || !B.length || (A.length === 1 && B.length === 1 && r.chance(0.5))) continue;
      key = c.join(); if (seen[key] || seen[c.map(function (y) { return -y; }).join()]) continue;
      seen[key] = 1;
      d = panWeight(A, w) - panWeight(B, w);
      pool.push([A, B, d > 0 ? 1 : d < 0 ? -1 : 0]);
    }
    if (!R.balanceForced(k, pool, kind, x, [], 0)) return null;
    var weighs = balPrune(k, pool, kind, x, [], 0, r);
    if (weighs.length > maxW || !weighs.some(function (wg) { return wg[0].length + wg[1].length > 2; })) return null;
    return { kind: kind, k: k, weighs: weighs, target: [], unit: 0, options: shapes, a: x, w: w,
      q: kind === 'max' ? t('Which shape is the heaviest?') : t('Which shape is the lightest?'),
      steps: [kind === 'max' ? t('Whatever weights fit the scales, the {shape} is the heaviest.', { shape: t(BAL[x]) })
        : t('Whatever weights fit the scales, the {shape} is the lightest.', { shape: t(BAL[x]) }),
      t('For example: {list}', { list: w.map(function (y, s) { return t(BAL[s]) + ' ' + y; }).join(', ') })] };
  }
  function balCount(L, r) {
    var k = L >= 8 ? 4 : 3, shapes = [], i, w = [], unit, others = r.sample(L >= 8 ? [2, 3, 4, 5, 6, 8] : [2, 3, 4, 6], k - 1);
    for (i = 0; i < k; i++) shapes.push(i);
    unit = r.pick(shapes);
    for (i = 0; i < k; i++) w.push(i === unit ? 1 : others.pop());
    var heavy = shapes.filter(function (s) { return s !== unit; }), target;
    if (L >= 6 && r.chance(0.5)) target = r.sample(heavy, 2).sort(); else target = [r.pick(heavy)];
    var cnt = panWeight(target, w);
    if (cnt > 12 || cnt < 2) return null;
    var sets = multisets(shapes, 3), cands = [], a, b, A, B, same2;
    for (a = 0; a < sets.length; a++) for (b = a + 1; b < sets.length; b++) {
      A = sets[a]; B = sets[b];
      if (panWeight(A, w) !== panWeight(B, w)) continue;
      if (A.some(function (s) { return B.indexOf(s) >= 0; })) continue;
      // never show the asked-for answer directly
      same2 = function (P, Q) { return P.join() === target.join() && Q.every(function (s) { return s === unit; }); };
      if (same2(A, B) || same2(B, A)) continue;
      cands.push([A, B, 0]);
    }
    cands = r.shuffle(cands).slice(0, 6);
    if (!R.balanceForced(k, cands, 'count', cnt, target, unit)) return null;
    var weighs = balPrune(k, cands, 'count', cnt, target, unit, r).map(function (wg) { return balFlip(r, wg); });
    if (weighs.length > 4) return null;
    // the explanation may only count shapes the scales pin down, and it needs every shape of the asked pan
    var fixed = heavy.filter(function (s) { return R.balanceForced(k, weighs, 'count', w[s], [s], unit); });
    if (target.some(function (s) { return fixed.indexOf(s) < 0; })) return null;
    var opts = [cnt], pool = r.shuffle([cnt - 1, cnt + 1, cnt - 2, cnt + 2]).concat([cnt + 3, cnt + 4, cnt * 2]);
    for (i = 0; i < pool.length && opts.length < 4; i++) if (pool[i] >= 1 && opts.indexOf(pool[i]) < 0) opts.push(pool[i]);
    opts.sort(function (p, q) { return p - q; });
    return { kind: 'count', k: k, weighs: weighs, target: target, unit: unit, options: opts, a: opts.indexOf(cnt), w: w,
      q: t('How many {shapes} make the last scale level?', { shapes: t(BAL_PL[unit]) }),
      steps: [t('Count everything in {shapes}: {list}', { shapes: t(BAL_PL[unit]),
        list: fixed.map(function (s) { return t(BAL[s]) + ' = ' + w[s]; }).join(', ') })] };
  }

  def('balance', {
    group: 'logic', name: 'Balance scales', desc: 'Read the scales and work out what outweighs what', icon: 'A=B',
    unlock: un('ordering', 2), engine: 'items', ask: 'rsnBalance', n: 7,
    how: 'The lower side of a scale is the heavier one. A level scale means both sides weigh the same. Shapes of one kind always weigh the same.',
    time: function (L) { return tier(L, [10, 12, 18, 16, 24, 26, 30, 32, 36]) - Math.min(8, grow(L, 14, 5, 8)); },
    gen: function (L, r) {
      var mode = L > 9 ? r.pick(['mixed', 'mixed', 'count']) : tier(L, ['order', 'order', 'count', 'order', 'mixed', 'count', 'mixed', 'count', 'mixed']);
      for (var guard = 0; guard < 60; guard++) {
        var p = mode === 'order' ? balOrder(L, r) : mode === 'count' ? balCount(L, r) : balMixed(L, r);
        if (p) return p;
      }
      return balOrder(Math.min(L, 4), r);
    }
  });

  // ══ Truth-tellers and liars ════════════════════════════════════════════
  // world: bit i set = person i always tells the truth. Statements:
  //   ['is', y, kind]  ['same', y]  ['diff', y]  ['liars', count]  ['both', y, z]
  R.truthValue = function (st, world, me, n) {
    var bit = function (i) { return world >> i & 1; }, c, i;
    if (st[0] === 'is') return bit(st[1]) === st[2];
    if (st[0] === 'same') return bit(st[1]) === bit(me);
    if (st[0] === 'diff') return bit(st[1]) !== bit(me);
    if (st[0] === 'both') return bit(st[1]) === 1 && bit(st[2]) === 1;
    c = 0; for (i = 0; i < n; i++) if (!bit(i)) c++;
    return c === st[1];
  };
  R.truthWorlds = function (n, says) {
    var out = [], world, i, ok;
    for (world = 0; world < (1 << n); world++) {
      ok = true;
      for (i = 0; i < n && ok; i++) if (R.truthValue(says[i], world, i, n) !== ((world >> i & 1) === 1)) ok = false;
      if (ok) out.push(world);
    }
    return out;
  };
  function truthText(st, names) {
    if (st[0] === 'is') return st[2] ? t('{a} tells the truth.', { a: names[st[1]] }) : t('{a} is a liar.', { a: names[st[1]] });
    if (st[0] === 'same') return t('{a} and I are the same kind.', { a: names[st[1]] });
    if (st[0] === 'diff') return t('{a} and I are different kinds.', { a: names[st[1]] });
    if (st[0] === 'both') return t('{a} and {b} both tell the truth.', { a: names[st[1]], b: names[st[2]] });
    return st[1] === 0 ? t('None of us is a liar.') : st[1] === 1 ? t('Exactly one of us is a liar.') : t('Exactly {n} of us are liars.', { n: st[1] });
  }

  def('truth-tellers', {
    group: 'logic', name: 'Truth or lie', desc: 'Some always tell the truth, the rest always lie', icon: 'T/F',
    unlock: un('syllogisms', 3), engine: 'choice', layout: 'row', n: 7,
    how: 'Each person either always tells the truth or always lies. Test both possibilities and see which one holds together.',
    time: function (L) { return tier(L, [14, 16, 20, 22, 26, 28, 32, 36]) - Math.min(8, grow(L, 14, 5, 8)); },
    gen: function (L, r) {
      var n = L <= 2 ? 2 : L <= 6 ? 3 : 4, names = r.sample(NAMES, n), kinds = L <= 1 ? ['is'] : L <= 3 ? ['is', 'same', 'diff'] : L <= 6 ? ['is', 'same', 'diff', 'liars'] : ['is', 'same', 'diff', 'liars', 'both'];
      var wantUnsure = L >= 8 && r.chance(0.2), wantKind = r.int(0, 1), says, worlds, who, i, guard, found = null;
      function other(i2) { var y = r.int(0, n - 2); return y >= i2 ? y + 1 : y; }
      for (guard = 0; guard < 80 && !found; guard++) {
        says = [];
        for (i = 0; i < n; i++) {
          var kd = r.pick(kinds), y = other(i), z;
          if (kd === 'is') says.push(['is', y, r.int(0, 1)]);
          else if (kd === 'liars') says.push(['liars', r.int(n > 2 ? 1 : 0, n - 1)]);
          else if (kd === 'both') { z = other(i); if (z === y) z = (y + 1) % n === i ? (y + 2) % n : (y + 1) % n; says.push(['both', Math.min(y, z), Math.max(y, z)]); }
          else says.push([kd, y]);
        }
        worlds = R.truthWorlds(n, says);
        if (!worlds.length || (L <= 4 && worlds.length !== 1)) continue;
        var fixed = [], loose = [];
        for (i = 0; i < n; i++) {
          var k0 = worlds[0] >> i & 1;
          (worlds.every(function (w2) { return (w2 >> i & 1) === k0; }) ? fixed : loose).push(i);
        }
        if (wantUnsure) { if (loose.length) found = { who: r.pick(loose), a: 2 }; continue; }
        fixed = fixed.filter(function (i2) { return guard > 40 || (worlds[0] >> i2 & 1) === wantKind; });
        if (fixed.length) { who = r.pick(fixed); found = { who: who, a: worlds[0] >> who & 1 ? 0 : 1 }; }
      }
      if (!found) {
        says = [['is', 1, 0], ['same', 0]]; n = 2; names = names.slice(0, 2); worlds = R.truthWorlds(2, says); found = { who: 0, a: worlds[0] & 1 ? 0 : 1 };
      }
      function mix(world) {
        return names.map(function (nm, i2) { return world >> i2 & 1 ? t('{a} truthful', { a: nm }) : t('{a} lying', { a: nm }); }).join(', ');
      }
      // for "cannot tell", show two mixes that disagree about the person asked for
      var other2 = worlds[worlds.length - 1];
      if (found.a === 2) for (i = worlds.length - 1; i > 0; i--) if ((worlds[i] >> found.who & 1) !== (worlds[0] >> found.who & 1)) other2 = worlds[i];
      var why = found.a === 2 ? [t('Both of these hold together:'), mix(worlds[0]), mix(other2)]
        : worlds.length === 1 ? [t('Only one mix holds together:'), mix(worlds[0])]
          : [found.a === 0 ? t('{a} tells the truth in every mix that holds together.', { a: names[found.who] })
            : t('{a} lies in every mix that holds together.', { a: names[found.who] }), t('For example: {mix}', { mix: mix(worlds[0]) })];
      var q = says.map(function (st, i2) { return names[i2] + ': \u201C' + truthText(st, names) + '\u201D'; }).join('\n') + '\n' + t('What is {a}?', { a: names[found.who] });
      var options = [t('Truth-teller'), t('Liar')];
      if (L >= 8) options.push(t('Cannot tell'));
      return { q: q, options: options, a: found.a, steps: why, meta: ['truth', n, says, found.who] };
    }
  });

  // ══ Symbol equations ═══════════════════════════════════════════════════
  // Tokens: 'A'..'D' are the shapes, numbers are numbers, '+' '-' '*' and '='.
  // look[i] says which drawing letter i gets (0 triangle, 1 circle, 2 square, 3 diamond).
  var SYM_GLYPH = ['\u25B2', '\u25CF', '\u25A0', '\u25C6'];
  R.SYM_GLYPH = SYM_GLYPH;
  function symText(tokens, look) {
    return tokens.map(function (x) {
      if (typeof x === 'number') return f(x);
      if (x === '*') return T;
      if (x === '-') return M;
      if (x === '+' || x === '=') return x;
      return SYM_GLYPH[look[x.charCodeAt(0) - 65]];
    }).join(' ');
  }
  R.symText = symText;
  R.symEval = function (tokens, vals) {         // no brackets; multiplying binds tighter
    var total = 0, sign = 1, prod = null, i, x, v;
    for (i = 0; i < tokens.length; i++) {
      x = tokens[i];
      if (x === '+' || x === '-') { total += sign * prod; sign = x === '+' ? 1 : -1; prod = null; }
      else if (x !== '*') { v = typeof x === 'number' ? x : vals[x]; prod = prod === null ? v : prod * v; }
    }
    return total + sign * prod;
  };

  var SYM_PLANS = [[['anchor']], [['anchor', 'link']], [['anchor', 'link2']], [['anchor', 'link', 'link2']], [['pair']],
    [['anchor', 'linkx', 'link']], [['cycle']], [['pair', 'linkx'], ['pair', 'link2']], [['anchor', 'link', 'linkx', 'link2']]];
  var SYM_HARD = [['pair', 'linkx', 'link2'], ['cycle', 'linkx'], ['cycle', 'link2'], ['anchor', 'linkx', 'link2', 'linkx'], ['pair', 'link2', 'linkx'], ['pair2', 'linkx', 'link']];

  function symBuild(L, r, plan) {
    var maxV = L <= 4 ? 9 : L <= 9 ? 12 : Math.min(20, 12 + grow(L, 10, 4, 8));
    var S = { vals: {}, letters: [], eqs: [], why: [], swap: {} }, look = r.shuffle([0, 1, 2, 3]), usedV = {};
    function gl(x) { return SYM_GLYPH[look[x.charCodeAt(0) - 65]]; }
    function fresh(lo) {
      var letter = 'ABCD'.charAt(S.letters.length), v, tries = 0;
      do { v = r.int(lo || 1, maxV); tries++; } while (usedV[v] && tries < 12);
      usedV[v] = 1; S.vals[letter] = v; S.letters.push(letter);
      return letter;
    }
    function eq(tokens) { S.eqs.push(tokens); return symText(tokens, look); }
    function so(text, X) { S.why.push(t('{eq}, so {x} = {v}', { eq: text, x: gl(X), v: S.vals[X] })); }
    plan.forEach(function (unit) {
      var X, Y, Z, x, y, z, form, c, known = S.letters.slice();
      if (unit === 'anchor') {
        X = fresh(L >= 6 ? 2 : 1); x = S.vals[X];
        form = L <= 1 ? r.pick(['dbl', 'plus']) : L >= 6 ? r.pick(['dbl', 'tri', 'sq']) : r.pick(['dbl', 'dbl', 'tri']);
        if (form === 'dbl') so(eq([X, '+', X, '=', 2 * x]), X);
        else if (form === 'tri') so(eq([X, '+', X, '+', X, '=', 3 * x]), X);
        else if (form === 'sq') so(eq([X, '*', X, '=', x * x]), X);
        else { c = r.int(1, 9); so(eq([X, '+', c, '=', x + c]), X); }
      } else if (unit === 'link' || unit === 'link2' || unit === 'linkx') {
        X = known[known.length - 1]; if (known.length > 1 && r.chance(0.3)) X = r.pick(known);
        Y = fresh(unit === 'linkx' ? 2 : 1); x = S.vals[X]; y = S.vals[Y];
        if (unit === 'linkx') so(eq(r.chance(0.5) ? [X, '*', Y, '=', x * y] : [Y, '*', X, '=', x * y]), Y);
        else if (unit === 'link' || x === y) so(eq(r.chance(0.5) ? [Y, '+', X, '=', x + y] : [X, '+', Y, '=', x + y]), Y);
        else {
          form = r.pick(['sub', 'two', 'sub']);
          if (form === 'two') so(eq([Y, '+', Y, '+', X, '=', 2 * y + x]), Y);
          else {
            S.swap[Y] = [S.eqs.length, S.why.length, X];           // may be rewritten as a sum later
            so(eq(y > x ? [Y, '-', X, '=', y - x] : [X, '-', Y, '=', x - y]), Y);
          }
        }
      } else if (unit === 'pair' || unit === 'pair2') {
        X = fresh(2); Y = fresh(1);
        if (S.vals[X] === S.vals[Y]) S.vals[X] += 1;
        if (S.vals[X] < S.vals[Y]) { c = S.vals[X]; S.vals[X] = S.vals[Y]; S.vals[Y] = c; }
        x = S.vals[X]; y = S.vals[Y];
        if (unit === 'pair') {
          eq([X, '+', Y, '=', x + y]); eq([X, '-', Y, '=', x - y]);
          S.why.push(t('Add the two lines: {x} + {x} = {s}, so {x} = {v}', { x: gl(X), s: 2 * x, v: x }));
        } else {
          eq([X, '+', X, '+', Y, '=', 2 * x + y]); eq([X, '+', Y, '=', x + y]);
          S.why.push(t('One line has one more {x} than the other, so {x} = {v}', { x: gl(X), v: x }));
        }
        S.why.push(t('Then {y} = {v}', { y: gl(Y), v: y }));
      } else {                                                      // three sums in a ring
        X = fresh(1); Y = fresh(1); Z = fresh(1); x = S.vals[X]; y = S.vals[Y]; z = S.vals[Z];
        eq([X, '+', Y, '=', x + y]); eq([Y, '+', Z, '=', y + z]); eq([X, '+', Z, '=', x + z]);
        S.why.push(t('Add all three lines: two of each shape make {s}, so one of each makes {h}', { s: 2 * (x + y + z), h: x + y + z }));
        S.why.push(gl(X) + ' = ' + x + ', ' + gl(Y) + ' = ' + y + ', ' + gl(Z) + ' = ' + z);
      }
    });
    // every shape must sit in at least one line without a minus (that bounds it)
    S.letters.forEach(function (Y) {
      var free = S.eqs.some(function (e) { return e.indexOf(Y) >= 0 && e.indexOf('-') < 0; });
      if (free || !S.swap[Y]) return;
      var sw = S.swap[Y], X = sw[2], tokens = [Y, '+', X, '=', S.vals[Y] + S.vals[X]];
      S.eqs[sw[0]] = tokens;
      S.why[sw[1]] = t('{eq}, so {x} = {v}', { eq: symText(tokens, look), x: gl(Y), v: S.vals[Y] });
    });
    var n = S.letters.length, last = S.letters[n - 1], ask = [last], P, Q;
    if (plan[0] !== 'anchor' && plan.length === 1) ask = [r.pick(S.letters)];
    if (n >= 2 && L >= 6 && r.chance(L >= 10 ? 0.7 : 0.4)) {
      P = r.pick(S.letters); Q = r.pick(S.letters.filter(function (c2) { return c2 !== P; }));
      ask = r.chance(0.5) && S.vals[P] * S.vals[Q] <= 200 ? [P, '*', Q] : n >= 3 && r.chance(0.4) ? [S.letters[0], '+', S.letters[1], '+', S.letters[2]] : [P, '+', Q];
    }
    var a = R.symEval(ask, S.vals), eqs = L >= 5 ? r.shuffle(S.eqs) : S.eqs, why = S.why.slice();
    if (ask.length > 1) why.push(symText(ask, look) + ' = ' + f(a));
    return { q: eqs.map(function (e) { return symText(e, look); }).join('\n') + '\n' + symText(ask, look) + ' = ?',
      a: a, eqs: eqs, ask: ask, look: look, steps: why.slice(-5) };
  }

  def('symbol-eq', {
    group: 'puzzles', name: 'Shape sums', desc: 'Each shape hides a number. Work out what it is.', icon: '\u25B2+\u25CF',
    engine: 'numeric', n: 7,
    how: 'Every shape stands for a whole number, 1 or more, and keeps that value in every line. Find the value asked for.',
    renderQ: function (p, el) { MR.rsn.drawEquations(p, el); },
    time: function (L) { return tier(L, [8, 12, 15, 20, 22, 26, 30, 32, 38]) + (L > 9 ? 6 - Math.min(10, grow(L, 14, 4, 10)) : 0); },
    gen: function (L, r) {
      var plans = L <= SYM_PLANS.length ? SYM_PLANS[L - 1] : SYM_HARD;
      return symBuild(L, r, r.pick(plans));
    }
  });

  // ══ Make the target ════════════════════════════════════════════════════
  // Combine two numbers at a time until one is left. Every step has to give a
  // positive whole number. A step is [a, op, b, result].
  R.targetApply = function (a, op, b) {
    var v = op === '+' ? a + b : op === '*' ? a * b : op === '-' ? a - b : b !== 0 && a % b === 0 ? a / b : 0;
    return v >= 1 && Number.isInteger(v) ? v : 0;
  };
  R.targetSolve = function (nums, target) {
    var dead = {}, OPS = ['+', '*', '-', '/'];
    function go(list) {
      var i, j, o, a, b, v, rest, sub, key;
      if (list.length === 1) return list[0] === target ? [] : null;
      key = list.slice().sort(function (p, q) { return p - q; }).join();
      if (dead[key]) return null;
      for (i = 0; i < list.length; i++) for (j = i + 1; j < list.length; j++) {
        a = Math.max(list[i], list[j]); b = Math.min(list[i], list[j]);
        rest = list.filter(function (x, q) { return q !== i && q !== j; });
        for (o = 0; o < 4; o++) {
          v = R.targetApply(a, OPS[o], b);
          if (!v) continue;
          sub = go(rest.concat([v]));
          if (sub) return [[a, OPS[o], b, v]].concat(sub);
        }
      }
      dead[key] = 1;
      return null;
    }
    return go(nums.slice());
  };

  def('make-target', {
    group: 'puzzles', name: 'Make the target', desc: 'Combine every number once to hit the target', icon: '=24',
    unlock: un('symbol-eq', 3), lesson: 'target-backwards', engine: 'items', ask: 'rsnTarget',
    how: 'Tap a number, an operation, then another number to combine them. Use every number once and end on the target.',
    n: function (L) { return L <= 2 ? 6 : L <= 6 ? 5 : 4; },
    time: function (L) { return tier(L, [12, 15, 25, 30, 35, 40, 55, 60, 70]) - Math.min(20, grow(L, 14, 3, 20)); },
    gen: function (L, r) {
      var k = L <= 2 ? 3 : L <= 6 ? 4 : 5, maxN = L <= 2 ? 9 : L <= 4 ? 10 : L <= 8 ? 12 : 15;
      var ops = L <= 1 ? ['+', '-'] : L <= 3 ? ['+', '-', '*'] : ['+', '-', '*', '*', '/'];
      var tMin = L <= 2 ? 5 : 10, tMax = L <= 2 ? 30 : L <= 4 ? 50 : L <= 6 ? 80 : L <= 9 ? 120 : Math.min(500, 150 + 30 * (L - 10));
      for (var guard = 0; guard < 400; guard++) {
        var nums = [], i, pool, sol = [], used = {}, bad = false;
        for (i = 0; i < k; i++) nums.push(L >= 9 && i === 0 && r.chance(0.4) ? r.pick([20, 25, 50]) : r.int(1, maxN));
        pool = nums.slice();
        while (pool.length > 1 && !bad) {
          var ix = r.shuffle(pool.map(function (x, q) { return q; })), a = Math.max(pool[ix[0]], pool[ix[1]]), b = Math.min(pool[ix[0]], pool[ix[1]]);
          var op = r.pick(ops), v = R.targetApply(a, op, b);
          if (!v || ((op === '*' || op === '/') && b === 1) || v > 2000) { bad = true; break; }
          sol.push([a, op, b, v]); used[op] = 1;
          pool = pool.filter(function (x, q) { return q !== ix[0] && q !== ix[1]; }).concat([v]);
        }
        if (bad) continue;
        var target = pool[0];
        if (target < tMin || target > tMax || nums.indexOf(target) >= 0) continue;
        if (L >= 3 && Object.keys(used).length < 2) continue;
        if (L >= 5 && !used['*'] && !used['/']) continue;
        if (L >= 3 && target === m.sum(nums)) continue;
        return { nums: nums.sort(function (p, q) { return p - q; }), target: target, sol: sol };
      }
      return { nums: [2, 3, 4], target: 9, sol: [[3, '+', 2, 5], [5, '+', 4, 9]] };
    }
  });

  // ══ Grid logic ═════════════════════════════════════════════════════════
  // An n × n grid, each digit 1..n once per row and column. `gt` lists pairs of
  // neighbouring cells [bigger, smaller]. Blank cells are 0.
  // Solves by plain logic only (a cell with one option, a digit with one place,
  // greater-than limits). Returns the finished grid, or null if logic gets stuck.
  R.latinLogic = function (n, givens, gt) {
    var N = n * n, full = (1 << n) - 1, cand = [], i, j, k, v, bit, cnt, pos, row, col, changed = true, lo, hi, mask;
    for (i = 0; i < N; i++) cand.push(givens[i] ? 1 << (givens[i] - 1) : full);
    while (changed) {
      changed = false;
      for (i = 0; i < N; i++) {
        bit = cand[i];
        if (!bit) return null;
        if (bit & (bit - 1)) continue;
        row = i - i % n; col = i % n;
        for (k = 0; k < n; k++) {
          j = row + k; if (j !== i && (cand[j] & bit)) { cand[j] &= ~bit; changed = true; }
          j = k * n + col; if (j !== i && (cand[j] & bit)) { cand[j] &= ~bit; changed = true; }
        }
      }
      for (k = 0; k < n; k++) for (v = 0; v < n; v++) {
        bit = 1 << v;
        cnt = 0; pos = -1;
        for (j = 0; j < n; j++) if (cand[k * n + j] & bit) { cnt++; pos = k * n + j; }
        if (!cnt) return null;
        if (cnt === 1 && cand[pos] !== bit) { cand[pos] = bit; changed = true; }
        cnt = 0; pos = -1;
        for (j = 0; j < n; j++) if (cand[j * n + k] & bit) { cnt++; pos = j * n + k; }
        if (!cnt) return null;
        if (cnt === 1 && cand[pos] !== bit) { cand[pos] = bit; changed = true; }
      }
      for (i = 0; i < gt.length; i++) {
        hi = cand[gt[i][0]]; lo = cand[gt[i][1]];
        if (!hi || !lo) return null;
        v = 0; while (!(lo >> v & 1)) v++;                 // smallest value the low cell can take
        mask = full & ~((2 << v) - 1);
        if (hi & ~mask) { cand[gt[i][0]] = hi & mask; changed = true; }
        hi = cand[gt[i][0]];
        if (!hi) return null;
        v = n - 1; while (!(hi >> v & 1)) v--;             // largest value the high cell can take
        mask = (1 << v) - 1;
        if (lo & ~mask) { cand[gt[i][1]] = lo & mask; changed = true; }
      }
    }
    var out = [];
    for (i = 0; i < N; i++) {
      bit = cand[i];
      if (!bit || (bit & (bit - 1))) return null;
      v = 0; while (!(bit >> v & 1)) v++;
      out.push(v + 1);
    }
    return out;
  };

  //            L:  1   2  3  4  5 | 6   7  8  9 10 11 | 12  13  14 15  16  17 18
  var GRID_KEEP = [10, 8, 0, 5, 0, 15, 12, 0, 9, 6, 0, 24, 20, 17, 0, 14, 10, 0];
  var GRID_SIGNS = [0, 0, 0, 4, 7, 0, 0, 0, 6, 9, 12, 0, 0, 0, 0, 8, 12, 16];
  def('grid-logic', {
    group: 'puzzles', name: 'Grid logic', desc: 'Every digit once in each row and each column', icon: '123',
    unlock: un('symbol-eq', 2), engine: 'items', ask: 'rsnLatin',
    how: 'Fill the grid so that every row and every column holds each digit exactly once. A > sign between two cells points at the smaller one.',
    n: function (L) { return L <= 5 ? 3 : L <= 11 ? 2 : 1; },
    time: function (L) { return L <= 5 ? tier(L, [40, 45, 55, 60, 70]) : L <= 11 ? 90 + 10 * (L - 6) : Math.max(210, Math.min(300, 220 + 15 * (L - 12)) - 3 * Math.max(0, L - 18)); },
    gen: function (L, r) {
      var n = L <= 5 ? 4 : L <= 11 ? 5 : 6, N = n * n, i, j, li = Math.min(L, GRID_KEEP.length) - 1;
      var rp = r.shuffle([0, 1, 2, 3, 4, 5].slice(0, n)), cp = r.shuffle([0, 1, 2, 3, 4, 5].slice(0, n)), sp = r.shuffle([1, 2, 3, 4, 5, 6].slice(0, n));
      var sol = [];
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) sol.push(sp[(rp[i] + cp[j]) % n]);
      var pairs = [], gt;
      for (i = 0; i < N; i++) {
        if (i % n < n - 1) pairs.push([i, i + 1]);
        if (i + n < N) pairs.push([i, i + n]);
      }
      gt = r.sample(pairs, GRID_SIGNS[li] + (L > 18 ? Math.min(4, grow(L, 19, 4, 4)) : 0))
        .map(function (p) { return sol[p[0]] > sol[p[1]] ? [p[0], p[1]] : [p[1], p[0]]; })
        .sort(function (p, q) { return Math.min(p[0], p[1]) - Math.min(q[0], q[1]) || Math.max(p[0], p[1]) - Math.max(q[0], q[1]); });
      var givens = sol.slice(), order = r.shuffle(sol.map(function (x, q) { return q; })), left = N, keep = GRID_KEEP[li];
      for (i = 0; i < N && left > keep; i++) {
        givens[order[i]] = 0;
        if (R.latinLogic(n, givens, gt)) left--; else givens[order[i]] = sol[order[i]];
      }
      return { n: n, givens: givens, gt: gt, sol: sol };
    }
  });

  // ══ Lessons ════════════════════════════════════════════════════════════
  var LG = 'Reasoning';
  MR.registerLesson({ id: 'series-attack', group: LG, title: 'Cracking a number series', sub: 'Differences, then ratios, then every other term', body: [
    'Do not stare at the numbers and hope. Run three quick checks, always in the same order.',
    { h: '1. Differences' },
    'Write down the step between each pair of neighbours. A constant step is the rule. If the steps themselves grow steadily, look at the steps of the steps.',
    { ex: ['3, 7, 12, 18, 25, ?', 'steps: +4, +5, +6, +7 \u2192 next +8', '25 + 8 = 33'] },
    { h: '2. Ratios' },
    'If the numbers take off too fast for adding, divide each one by the one before.',
    { ex: ['2, 6, 18, 54, ?', 'each is \u00D73 \u2192 162'] },
    { h: '3. Every other term' },
    'Still nothing? Read only the 1st, 3rd, 5th terms, then the 2nd, 4th, 6th. Two simple series may be taking turns.',
    { ex: ['5, 20, 7, 18, 9, 16, ?', '5, 7, 9 \u2192 11 and 20, 18, 16', 'next is 11'] },
    { tip: 'Also worth a glance: squares (1, 4, 9, 16), cubes (1, 8, 27), primes, and "add the last two".' }
  ] });

  MR.registerLesson({ id: 'syllogism-circles', group: LG, title: 'Check an argument with circles', sub: 'Try to draw a picture where it fails', body: [
    'Draw each group as a circle. "All A are B" puts circle A inside circle B. "No A are B" keeps the two apart. "Some A are B" means they overlap and something sits in the overlap.',
    'A conclusion follows only if it is true in every picture the statements allow. So hunt for one picture where the statements hold and the conclusion fails.',
    { ex: ['All wugs are daxes.', 'All daxes are zibs.', 'So all wugs are zibs.', 'wugs inside daxes inside zibs: no way out \u2192 follows'] },
    { ex: ['All wugs are daxes.', 'Some daxes are zibs.', 'So some wugs are zibs.', 'the zibs may sit in the part of daxes with no wugs \u2192 does not follow'] },
    { tip: 'In these exercises every group has at least one member, so "All A are B" also gives you "Some A are B".' },
    { tip: 'Ignore whether the sentences are true in real life. Only the shape of the argument counts.' }
  ] });

  MR.registerLesson({ id: 'target-backwards', group: LG, title: 'Work back from the target', sub: 'Ask what the last step could be', body: [
    'Starting from the numbers gives you too many paths. Start from the target: what could the very last step be?',
    { ex: ['3, 4, 5, 6 \u2192 42', '42 = 6 \u00D7 7 and 7 = 3 + 4 \u2026 but 5 is left over', '42 = 30 + 12 = 6 \u00D7 5 + 3 \u00D7 4', '6 \u00D7 5 = 30, 3 \u00D7 4 = 12, 30 + 12 = 42'] },
    'Good last steps to test: is the target a multiple of one of your numbers? Is it one of your numbers away from an easy multiple?',
    { tip: 'Every number has to be used exactly once, so check what would be left over before you commit.' }
  ] });
})(typeof window !== 'undefined' ? window : globalThis);
