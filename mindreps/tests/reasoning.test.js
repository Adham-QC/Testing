/* Reasoning: every generated problem is solved again here, by solvers that share
 * no code with the generators (nothing from MR.rsn is called to check an answer).
 * Wherever the player reads text, the text itself is parsed and solved, so a
 * sentence that says something else than the stored answer assumes is caught too.
 *
 *   series, symbol-eq   the rule named in the metadata / the displayed equations
 *   choice problems     one right option, re-derived by brute force
 *   matrices            the ninth cell from the row and column rules
 *   code-deduce         all codes tried against the clues
 *   balance             exact: the extreme rays of the cone of weights that fit
 *   make-target         exhaustive search under the rules of the round screen
 *   grid-logic          backtracking count of the completions
 *
 * Explanations are checked as well: a number, order or counter-example shown
 * after a wrong answer has to be true of the puzzle.
 *
 * Two answers cannot be proven unique in an absolute sense, only against a
 * list of readings a player might try (kept here, separately from the app's):
 * the odd one out, and analogies with a single example pair.
 *
 * Levels 1-12 are swept with 100 seeds, the rest of LEVELS with fewer.
 * SOAK=15 node --test tests/reasoning.test.js   runs 15 times as many seeds. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp, evalExpr, rat, R: Q, LEVELS } = require('./helpers');

const MR = loadApp();
const sk = function (id) { const s = MR.skills[id]; assert.ok(s, 'skill ' + id + ' is registered'); return s; };
const isInt = Number.isInteger;
const TIMES = '\u00D7', MINUS = '\u2212';
const num = function (s) { return Number(String(s).replace(/[\u202F\u2009\u00A0 ]/g, '').replace(MINUS, '-')); };
const allEq = function (a) { return a.every(function (x) { return x === a[0]; }); };
const diffs = function (s) { return s.slice(1).map(function (x, i) { return x - s[i]; }); };
const sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
const uniq = function (a) { return new Set(a).size === a.length; };
function isPrime(n) { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
function nextPrime(n) { do n++; while (!isPrime(n)); return n; }
function gcd2(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const x = a % b; a = b; b = x; } return a; }

// only what JSON can carry: finite numbers, strings, booleans, null, arrays, plain objects
function plain(v, where) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
  if (typeof v === 'number') { assert.ok(Number.isFinite(v), where + ': number ' + v); return; }
  assert.strictEqual(typeof v, 'object', where + ': ' + typeof v);
  if (Array.isArray(v)) { v.forEach(function (x, i) { plain(x, where + '[' + i + ']'); }); return; }
  Object.keys(v).forEach(function (k) { plain(v[k], where + '.' + k); });
}
// one problem, checked to survive JSON, handed back as the JSON copy
function make(id, L, seed) {
  const raw = sk(id).gen(L, MR.rng(seed));
  plain(raw, id);
  const json = JSON.stringify(raw), p = JSON.parse(json);
  assert.strictEqual(JSON.stringify(p), json, 'JSON round trip');
  return p;
}
// levels 1..12 get `lo` seeds each, the rest of LEVELS `hi`; SOAK=20 in the
// environment multiplies both for a longer hunt (the extra seeds are new ones)
const SOAK = Math.max(1, Number(process.env.SOAK) || 1);
function sweep(id, fn, lo, hi) {
  LEVELS.forEach(function (L) {
    const seeds = SOAK * (L <= 12 ? (lo || 100) : (hi || 12));
    for (let k = 0; k < seeds; k++) {
      const seed = (MR.hash(id) ^ (L * 7919 + k * 104729)) >>> 0;
      try {
        const p = make(id, L, seed);
        if (k < 2) assert.strictEqual(JSON.stringify(sk(id).gen(L, MR.rng(seed))), JSON.stringify(p), 'same seed, same problem');
        fn(p, L, seed);
      } catch (e) {
        e.message = id + ' level ' + L + ' seed ' + seed + ': ' + e.message;
        throw e;
      }
    }
  });
}
// a size that must never get smaller as the level rises: both the smallest
// and the largest value seen at a level are held to that
function ladder(name) {
  const lo = new Map(), hi = new Map();
  return {
    add: function (L, v) {
      lo.set(L, Math.min(v, lo.has(L) ? lo.get(L) : Infinity));
      hi.set(L, Math.max(v, hi.has(L) ? hi.get(L) : -Infinity));
    },
    check: function () {
      [[lo, 'smallest'], [hi, 'largest']].forEach(function (side) {
        let prev = -Infinity, prevL = 0;
        LEVELS.forEach(function (L) {
          if (!side[0].has(L)) return;
          const v = side[0].get(L);
          assert.ok(v >= prev, name + ' shrinks: ' + side[1] + ' seen is ' + prev + ' at level ' + prevL + ' but ' + v + ' at level ' + L);
          prev = v; prevL = L;
        });
      });
    }
  };
}
// largest stat(p) over `count` problems at one level (stat returns null to skip a problem)
function largest(id, L, count, stat) {
  let best = -Infinity, used = 0;
  for (let k = 0; k < count; k++) {
    const v = stat(sk(id).gen(L, MR.rng((k * 2654435761 + L * 97 + 13) >>> 0)));
    if (v !== null && v !== undefined) { used++; best = Math.max(best, v); }
  }
  assert.ok(used >= 20, id + ' level ' + L + ': only ' + used + ' samples');
  return best;
}
function smallest(id, L, count, stat) { return -largest(id, L, count, function (p) { const v = stat(p); return v === null || v === undefined ? v : -v; }); }
function rising(name, pairs) {
  for (let i = 1; i < pairs.length; i++) {
    assert.ok(pairs[i][1] >= pairs[i - 1][1], name + ' shrinks from ' + pairs[i - 1][1] + ' (level ' + pairs[i - 1][0] + ') to ' + pairs[i][1] + ' (level ' + pairs[i][0] + ')');
  }
}
function choiceShape(p, count) {
  assert.ok(Array.isArray(p.options) && p.options.length === count, count + ' options, got ' + JSON.stringify(p.options));
  p.options.forEach(function (o) { assert.ok(typeof o === 'string' && o.length > 0, 'option label ' + JSON.stringify(o)); });
  assert.ok(uniq(p.options), 'no duplicate options: ' + p.options.join(' | '));
  assert.ok(isInt(p.a) && p.a >= 0 && p.a < count, 'answer index ' + p.a);
  assert.ok(Array.isArray(p.steps) && p.steps.length >= 1 && p.steps.every(function (s) { return typeof s === 'string' && s.length > 0 && !/undefined|NaN|\{\w+\}/.test(s); }),
    'explanation ' + JSON.stringify(p.steps));
}
function permutations(n) {
  const out = [];
  (function rec(cur, left) {
    if (!left.length) { out.push(cur); return; }
    left.forEach(function (x, i) { rec(cur.concat([x]), left.slice(0, i).concat(left.slice(i + 1))); });
  })([], Array.from({ length: n }, function (x, i) { return i; }));
  return out;
}

test('reasoning: twelve exercises on the expected engines', function () {
  const want = {
    series: 'numeric', 'odd-one': 'choice', analogies: 'choice', matrices: 'items:rsnMatrix', syllogisms: 'choice', ordering: 'choice',
    'code-deduce': 'items:rsnCode', balance: 'items:rsnBalance', 'truth-tellers': 'choice', 'symbol-eq': 'numeric',
    'make-target': 'items:rsnTarget', 'grid-logic': 'items:rsnLatin'
  };
  Object.keys(want).forEach(function (id) {
    const s = sk(id);
    assert.strictEqual(s.domain, 'reasoning');
    assert.strictEqual(s.engine + (s.ask ? ':' + s.ask : ''), want[id], id);
  });
  const ids = Array.from(MR.skillsIn('reasoning')).filter(function (s) { return !s.special && !s.hidden; }).map(function (s) { return s.id; });
  assert.deepStrictEqual(ids.sort(), Object.keys(want).sort());
});

// ── Number series ───────────────────────────────────────────────────────
function simpleNext(sub) {                 // constant step, or constant ratio
  const d = diffs(sub), last = sub[sub.length - 1];
  if (sub.length < 3) return null;
  if (allEq(d)) return last + d[0];
  if (sub.indexOf(0) >= 0 || sub[1] === sub[0]) return null;
  for (let i = 1; i < sub.length - 1; i++) if (sub[i + 1] * sub[0] !== sub[i] * sub[1]) return null;
  return last * sub[1] / sub[0];
}
// the rule each family name stands for; returns the term that rule puts next
const SERIES = {
  arith: function (s) { const d = diffs(s); assert.ok(allEq(d) && d[0] !== 0, 'constant step'); return s[s.length - 1] + d[0]; },
  geom: function (s) {
    assert.ok(s[0] !== 0 && s[1] !== s[0]);
    for (let i = 1; i < s.length - 1; i++) assert.strictEqual(s[i + 1] * s[0], s[i] * s[1], 'constant ratio');
    return s[s.length - 1] * s[1] / s[0];
  },
  grow: function (s) { const d = diffs(s), dd = diffs(d); assert.ok(allEq(dd) && dd[0] > 0, 'steps grow evenly'); return s[s.length - 1] + d[d.length - 1] + dd[0]; },
  quad: function (s) { const d = diffs(s), dd = diffs(d); assert.ok(allEq(dd) && dd[0] !== 0, 'steps change evenly'); return s[s.length - 1] + d[d.length - 1] + dd[0]; },
  squares: function (s) {                   // n², n² + c, triangular or n(n+1), for consecutive n
    const forms = [-1, 0, 1, 2, 3].map(function (c) { return function (n) { return n * n + c; }; });
    forms.push(function (n) { return n * (n + 1) / 2; }, function (n) { return n * (n + 1); });
    const next = new Set();
    forms.forEach(function (fn) {
      for (let n0 = 0; fn(n0) <= s[0]; n0++) if (s.every(function (x, i) { return x === fn(n0 + i); })) next.add(fn(n0 + s.length));
    });
    assert.strictEqual(next.size, 1, 'a run of squares, triangular or n(n+1) numbers');
    return Array.from(next)[0];
  },
  cubes: function (s) {
    const n0 = Math.round(Math.cbrt(s[0]));
    s.forEach(function (x, i) { assert.strictEqual(x, Math.pow(n0 + i, 3), 'cubes in order'); });
    return Math.pow(n0 + s.length, 3);
  },
  altdiff: function (s) {
    const d = diffs(s);
    assert.notStrictEqual(d[0], d[1]);
    for (let i = 2; i < d.length; i++) assert.strictEqual(d[i], d[i - 2], 'two steps take turns');
    return s[s.length - 1] + d[d.length - 2];
  },
  fib: function (s) { for (let i = 2; i < s.length; i++) assert.strictEqual(s[i], s[i - 1] + s[i - 2]); return s[s.length - 1] + s[s.length - 2]; },
  trib: function (s) { for (let i = 3; i < s.length; i++) assert.strictEqual(s[i], s[i - 1] + s[i - 2] + s[i - 3]); return s[s.length - 1] + s[s.length - 2] + s[s.length - 3]; },
  inter: function (s) {
    const turn = s.length % 2, mine = s.filter(function (x, i) { return i % 2 === turn; }), other = s.filter(function (x, i) { return i % 2 !== turn; });
    const nx = simpleNext(mine);
    assert.ok(nx !== null && simpleNext(other) !== null, 'two simple series take turns');
    return nx;
  },
  affine: function (s) {
    const a = (s[2] - s[1]) / (s[1] - s[0]), b = s[1] - a * s[0];
    assert.ok(isInt(a) && a >= 2 && b !== 0, 'times a, then plus b');
    for (let i = 0; i < s.length - 1; i++) assert.strictEqual(s[i + 1], a * s[i] + b);
    return a * s[s.length - 1] + b;
  },
  altops: function (s) {                    // times a and plus b take turns, either one first
    const next = new Set();
    [0, 1].forEach(function (mulAt) {
      const a = s[mulAt + 1] / s[mulAt], b = s[2 - mulAt] - s[1 - mulAt];
      if (!isInt(a) || a < 2 || b === 0) return;
      for (let i = 0; i < s.length - 1; i++) if (s[i + 1] !== (i % 2 === mulAt ? s[i] * a : s[i] + b)) return;
      next.add((s.length - 1) % 2 === mulAt ? s[s.length - 1] * a : s[s.length - 1] + b);
    });
    assert.strictEqual(next.size, 1, 'two rules take turns');
    return Array.from(next)[0];
  },
  primes: function (s) {
    assert.ok(isPrime(s[0]));
    for (let i = 1; i < s.length; i++) assert.strictEqual(s[i], nextPrime(s[i - 1]), 'primes in order');
    return nextPrime(s[s.length - 1]);
  },
  diffgeom: function (s) {
    const d = diffs(s), q = d[1] / d[0];
    assert.ok(isInt(q) && q >= 2);
    for (let i = 1; i < d.length; i++) assert.strictEqual(d[i], q * d[i - 1], 'steps multiply');
    return s[s.length - 1] + q * d[d.length - 1];
  }
};
// the explanation a wrong answer is shown, rebuilt from the numbers (several entries = any of them is fine)
const signed = function (n) { return (n < 0 ? MINUS : '+') + Math.abs(n); };
function seriesWhy(fam, seq) {
  const d = diffs(seq), dd = diffs(d), stepList = d.slice(0, -1).map(signed).join(', ') + ' \u2192 ' + signed(d[d.length - 1]);
  const first3 = function (fn) { return [0, 1, 2].map(fn).join(', ') + ' \u2026'; };
  if (fam === 'arith') return [[d[0] > 0 ? 'Add ' + d[0] + ' each time' : 'Subtract ' + (-d[0]) + ' each time']];
  if (fam === 'geom') return [[seq[1] > seq[0] ? 'Multiply by ' + seq[1] / seq[0] + ' each time' : 'Divide by ' + seq[0] / seq[1] + ' each time']];
  if (fam === 'grow' || fam === 'quad') return [[dd[0] > 0 ? 'The steps grow by ' + dd[0] + ' each time' : 'The steps shrink by ' + (-dd[0]) + ' each time', stepList]];
  if (fam === 'altdiff') return [['Two steps take turns: ' + signed(d[0]) + ', then ' + signed(d[1])]];
  if (fam === 'fib') return [['Each number is the sum of the two before it']];
  if (fam === 'trib') return [['Each number is the sum of the three before it']];
  if (fam === 'primes') return [['Prime numbers in order']];
  if (fam === 'diffgeom') return [['The steps multiply by ' + d[1] / d[0] + ' each time', stepList]];
  if (fam === 'affine') {
    const a = d[1] / d[0], b = seq[1] - a * seq[0];
    return [[b > 0 ? 'Multiply by ' + a + ', then add ' + b : 'Multiply by ' + a + ', then subtract ' + (-b)]];
  }
  if (fam === 'cubes') { const n0 = Math.round(Math.cbrt(seq[0])); return [['Cube numbers: ' + first3(function (i) { return (n0 + i) + '\u00B3'; })]]; }
  if (fam === 'inter') {
    const A = seq.filter(function (x, i) { return i % 2 === 0; }).slice(0, 4), B = seq.filter(function (x, i) { return i % 2 === 1; }).slice(0, 4);
    return [['Two series take turns: ' + A.join(', ') + ' \u2026 and ' + B.join(', ') + ' \u2026']];
  }
  if (fam === 'altops') {
    const out = [];
    [0, 1].forEach(function (mulAt) {
      const a = seq[mulAt + 1] / seq[mulAt], b = seq[2 - mulAt] - seq[1 - mulAt];
      if (!isInt(a) || a < 2 || b === 0) return;
      for (let i = 0; i < seq.length - 1; i++) if (seq[i + 1] !== (i % 2 === mulAt ? seq[i] * a : seq[i] + b)) return;
      out.push(['Two rules take turns: ' + (mulAt === 0 ? TIMES + a + ', then ' + signed(b) : signed(b) + ', then ' + TIMES + a)]);
    });
    return out;
  }
  // squares: which of the four kinds is it?
  const out = [];
  for (let n0 = 0; n0 * n0 - 1 <= seq[0]; n0++) {
    const c = seq[0] - n0 * n0, names = first3(function (i) { return (n0 + i) + '\u00B2'; });
    if (c >= -1 && c <= 3 && seq.every(function (x, i) { return x === (n0 + i) * (n0 + i) + c; })) {
      out.push([c === 0 ? 'Square numbers: ' + names : c > 0 ? 'Square numbers plus ' + c + ': ' + names : 'Square numbers minus ' + (-c) + ': ' + names]);
    }
    if (seq.every(function (x, i) { return x === (n0 + i) * (n0 + i + 1); })) out.push(['Neighbours multiplied: ' + first3(function (i) { return (n0 + i) + TIMES + (n0 + i + 1); })]);
  }
  if (allEq(dd) && dd[0] === 1) out.push(['The steps grow by 1 each time', stepList]);
  return out;
}
// rules a solver would try without being told the family: all that fit must agree
function seriesReadings(s) {
  const out = [], last = s[s.length - 1], d = diffs(s), dd = diffs(d), d3 = diffs(dd), k = s.length;
  if (allEq(d)) out.push(['constant step', last + d[0]]);
  if (simpleNext(s) !== null && !allEq(d)) out.push(['constant ratio', simpleNext(s)]);
  if (allEq(dd)) out.push(['steps change by a constant', last + d[d.length - 1] + dd[0]]);
  if (d3.length >= 2 && allEq(d3)) out.push(['third differences constant', last + d[d.length - 1] + dd[dd.length - 1] + d3[0]]);
  if (d.length >= 4 && d.every(function (x, i) { return i < 2 || x === d[i - 2]; })) out.push(['two steps in turn', last + d[d.length - 2]]);
  if (k >= 4 && s.every(function (x, i) { return i < 2 || x === s[i - 1] + s[i - 2]; })) out.push(['sum of the last two', last + s[k - 2]]);
  if (k >= 6 && s.every(function (x, i) { return i < 3 || x === s[i - 1] + s[i - 2] + s[i - 3]; })) out.push(['sum of the last three', last + s[k - 2] + s[k - 3]]);
  if (d.length >= 3 && d.indexOf(0) < 0 && d[1] !== d[0] && d.every(function (x, i) { return i === 0 || x * d[0] === d[i - 1] * d[1]; })) {
    out.push(['steps multiply', last + d[d.length - 1] * d[1] / d[0]]);
  }
  if (k >= 6) {
    const mine = simpleNext(s.filter(function (x, i) { return i % 2 === k % 2; })), other = simpleNext(s.filter(function (x, i) { return i % 2 !== k % 2; }));
    if (mine !== null && other !== null) out.push(['two series in turn', mine]);
  }
  return out;
}

test('series: the next term follows from the named rule, and no other simple rule disagrees', function () {
  const fams = {};
  sweep('series', function (p, L) {
    const fam = p.meta[1], shown = p.meta[2];
    assert.strictEqual(p.meta[0], 'series');
    assert.ok(SERIES[fam], 'known family ' + fam);
    fams[fam] = 1;
    assert.ok(shown.length >= 5 && shown.every(isInt), 'at least five whole terms');
    const parts = p.q.split(', ');
    assert.strictEqual(parts.pop(), '?');
    assert.deepStrictEqual(parts.map(num), shown, 'the prompt shows the series');
    assert.strictEqual(p.a, SERIES[fam](shown), fam + ' rule on ' + shown.join(', '));
    seriesReadings(shown).forEach(function (rd) { assert.strictEqual(rd[1], p.a, '"' + rd[0] + '" also fits ' + shown.join(', ') + ' but gives ' + rd[1]); });
    assert.ok(isInt(p.a) && Math.abs(p.a) <= 2e6);
    assert.ok(new Set(shown.concat([p.a])).size >= 4, 'not a flat series');
    if (L < 16) assert.ok(shown.concat([p.a]).every(function (x) { return x >= 0; }), 'no negatives before level 16');
    if (p.a < 0) assert.strictEqual(p.neg, true, 'a negative answer needs the minus key');
    assert.ok(MR.num.check(p, MR.num.canon(p)), 'checker takes the answer');
    assert.ok(!MR.num.check(p, String(p.a + 1)));
    const told = p.steps.map(function (s) { return s.replace(/\u202F/g, ''); }).join(' | '), fine = seriesWhy(fam, shown.concat([p.a])).map(function (w) { return w.join(' | '); });
    assert.ok(fine.indexOf(told) >= 0, 'explanation "' + told + '" for ' + shown.join(', ') + ', expected "' + fine.join('" or "') + '"');
  }, 100, 40);
  assert.deepStrictEqual(Object.keys(fams).sort(), Object.keys(SERIES).sort(), 'every family turns up');
  // the range of an "add d" series: largest step seen at well separated levels
  const step = function (p) { return p.meta[1] === 'arith' ? Math.abs(p.meta[2][1] - p.meta[2][0]) : null; };
  rising('series step', [[1, largest('series', 1, 200, step)], [2, largest('series', 2, 200, step)], [30, largest('series', 30, 1500, step)], [100, largest('series', 100, 1500, step)]]);
});

// ── Odd one out ─────────────────────────────────────────────────────────
const digitsOf = function (n) { return String(n).split('').map(Number); };
function isTriangular(n) { for (let k = 1; k * (k + 1) / 2 <= n; k++) if (k * (k + 1) / 2 === n) return true; return false; }
function isPower(n, e) { for (let b = 1; Math.pow(b, e) <= n; b++) if (Math.pow(b, e) === n) return true; return false; }
// what a key in the metadata claims about a number
function oddProp(key) {
  let mm;
  if ((mm = /^mult(\d+)$/.exec(key))) return function (n) { return n % +mm[1] === 0; };
  if ((mm = /^dsum(\d+)$/.exec(key))) return function (n) { return sum(digitsOf(n)) === +mm[1]; };
  if ((mm = /^last(\d)$/.exec(key))) return function (n) { return digitsOf(n).pop() === +mm[1]; };
  if ((mm = /^first(\d)$/.exec(key))) return function (n) { return digitsOf(n)[0] === +mm[1]; };
  if ((mm = /^len(\d)$/.exec(key))) return function (n) { return digitsOf(n).length === +mm[1]; };
  return {
    odd: function (n) { return n % 2 === 1; },
    prime: isPrime,
    square: function (n) { return isPower(n, 2); },
    cube: function (n) { return isPower(n, 3); },
    pow2: function (n) { let x = n; while (x > 1 && x % 2 === 0) x /= 2; return n > 1 && x === 1; },
    tri: isTriangular,
    palin: function (n) { return n > 10 && String(n) === digitsOf(n).reverse().join(''); }
  }[key];
}
function oddText(key) {
  let mm;
  if (key === 'mult2') return 'even numbers';
  if ((mm = /^mult(\d+)$/.exec(key))) return 'multiples of ' + mm[1];
  if ((mm = /^dsum(\d+)$/.exec(key))) return 'numbers whose digits add up to ' + mm[1];
  if ((mm = /^last(\d)$/.exec(key))) return 'numbers ending in ' + mm[1];
  if ((mm = /^first(\d)$/.exec(key))) return 'numbers starting with ' + mm[1];
  if ((mm = /^len(\d)$/.exec(key))) return mm[1] + '-digit numbers';
  return { odd: 'odd numbers', prime: 'prime numbers', square: 'square numbers', cube: 'cube numbers', pow2: 'powers of 2',
    tri: 'triangular numbers (1, 3, 6, 10 \u2026)', palin: 'the same read backwards' }[key];
}
// everything a player might group the numbers by; `lone` marks the ones that jump out even when only one number has them
const ODD_READINGS = (function () {
  const out = [];
  function add(key, lone) { out.push({ key: key, has: oddProp(key), lone: !!lone }); }
  [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 25].forEach(function (k) { add('mult' + k, k === 2 || k === 5 || k === 10); });
  ['odd', 'prime', 'square', 'cube', 'pow2', 'palin'].forEach(function (k) { add(k, true); });
  add('tri');
  for (let k = 1; k <= 27; k++) add('dsum' + k);
  for (let k = 0; k <= 9; k++) add('last' + k);
  for (let k = 1; k <= 9; k++) add('first' + k);
  for (let k = 1; k <= 4; k++) add('len' + k);
  return out;
})();

test('odd-one: one number lacks the shared property, and no other grouping singles out a different one', function () {
  const lenLo = ladder('odd-one shortest number'), lenHi = ladder('odd-one longest number');
  sweep('odd-one', function (p, L) {
    choiceShape(p, 5);
    const key = p.meta[1], nums = p.meta[2], has = oddProp(key);
    assert.strictEqual(p.meta[0], 'odd');
    assert.ok(typeof has === 'function', 'known property ' + key);
    assert.deepStrictEqual(p.options, nums.map(String));
    assert.ok(nums.every(function (n) { return isInt(n) && n >= 2 && n <= 999; }));
    const lacking = nums.map(function (n, i) { return has(n) ? -1 : i; }).filter(function (i) { return i >= 0; });
    assert.deepStrictEqual(lacking, [p.a], key + ' in ' + nums.join(', '));
    assert.deepStrictEqual(p.steps, ['The others are all ' + oddText(key)]);
    assert.strictEqual(p.q, 'Which is the odd one out?');
    if (L >= 3) assert.ok(key !== 'mult2' && key !== 'odd', 'even/odd puzzles are for the first two levels (a stock puzzle slipped in?)');
    ODD_READINGS.forEach(function (rd) {
      const yes = nums.map(function (n, i) { return rd.has(n) ? i : -1; }).filter(function (i) { return i >= 0; });
      if (yes.length === 4) assert.ok(yes.indexOf(p.a) < 0, 'four of ' + nums.join(', ') + ' are also ' + rd.key + ', which leaves out a different number');
      if (yes.length === 1 && rd.lone) assert.strictEqual(yes[0], p.a, 'the only ' + rd.key + ' in ' + nums.join(', ') + ' is not the marked answer');
    });
    lenLo.add(L, Math.min.apply(null, nums.map(function (n) { return String(n).length; })));
    lenHi.add(L, Math.max.apply(null, nums.map(function (n) { return String(n).length; })));
  });
  lenLo.check(); lenHi.check();
});

// ── Analogies ───────────────────────────────────────────────────────────
const pos = function (c) { return c.charCodeAt(0) - 64; };
const letter = function (n) { return String.fromCharCode(65 + (((n - 1) % 26) + 26) % 26); };
const backwards = function (s) { return s.split('').reverse().join(''); };
const mirrored = function (s) { return s.split('').map(function (c) { return letter(27 - pos(c)); }).join(''); };
const shifted = function (s, vec) { return s.split('').map(function (c, i) { return letter(pos(c) + vec[i % vec.length]); }).join(''); };
// the rule the metadata names, as a function
function anaRule(kind, rule) {
  if (kind === 'num') {
    return {
      add: function (x) { return x + rule[1]; }, mul: function (x) { return x * rule[1]; }, div: function (x) { return x / rule[1]; },
      square: function (x) { return x * x; }, cube: function (x) { return x * x * x; }, lin: function (x) { return rule[1] * x + rule[2]; }
    }[rule[0]];
  }
  if (kind === 'ln') return rule[0] === 'pos' ? pos : undefined;
  return { shift: function (s) { return shifted(s, rule[1]); }, reverse: backwards, mirror: mirrored }[rule[0]];
}
function anaWhy(rule, q) {
  const k = rule[1];
  if (rule[0] === 'add') return [k > 0 ? 'Add ' + k : 'Subtract ' + (-k)];
  if (rule[0] === 'mul') return ['Multiply by ' + k];
  if (rule[0] === 'div') return ['Divide by ' + k];
  if (rule[0] === 'square') return ['Multiply the number by itself'];
  if (rule[0] === 'cube') return ['Cube the number'];
  if (rule[0] === 'lin') return [rule[2] > 0 ? 'Multiply by ' + k + ', then add ' + rule[2] : 'Multiply by ' + k + ', then subtract ' + (-rule[2])];
  if (rule[0] === 'reverse') return ['The letters are written backwards'];
  if (rule[0] === 'mirror') return ['Each letter swaps with its mirror in the alphabet: A with Z, B with Y \u2026'];
  if (rule[0] === 'pos') return ['The place of the letter in the alphabet'];
  if (q.length === 1) return [k[0] > 0 ? 'Move ' + k[0] + ' letters forward in the alphabet' : 'Move ' + (-k[0]) + ' letters back in the alphabet'];
  const out = ['Letter by letter: ' + k.map(signed).join(', ')];
  if (allEq(k)) out.push(k[0] > 0 ? 'Every letter moves ' + k[0] + ' forward' : 'Every letter moves ' + (-k[0]) + ' back');
  return out;
}
// other simple rules that turn every example's left side into its right side
function anaAlternatives(kind, pairs) {
  const fits = [];
  function tryRule(name, fn) { if (pairs.every(function (pr) { return fn(pr[0]) === pr[1]; })) fits.push([name, fn]); }
  const x = pairs[0][0], y = pairs[0][1];
  if (kind === 'num') {
    tryRule('add', function (v) { return v + (y - x); });
    if (y % x === 0 && y !== x) tryRule('times', function (v) { return v * (y / x); });
    if (x % y === 0 && y !== x) tryRule('divide', function (v) { return v / (x / y); });
    tryRule('square', function (v) { return v * v; });
    tryRule('cube', function (v) { return v * v * v; });
    tryRule('root', function (v) { return isPower(v, 2) ? Math.round(Math.sqrt(v)) : NaN; });
    for (let a = 2; a <= 5; a++) for (let b = -6; b <= 6; b++) if (b) (function (a2, b2) { tryRule(a2 + 'x' + (b2 > 0 ? '+' : '') + b2, function (v) { return a2 * v + b2; }); })(a, b);
    for (let c = -3; c <= 3; c++) if (c) (function (c2) { tryRule('square' + (c2 > 0 ? '+' : '') + c2, function (v) { return v * v + c2; }); })(c);
    tryRule('digits reversed', function (v) { return Number(backwards(String(v))); });
    tryRule('digit sum', function (v) { return sum(digitsOf(v)); });
    // readings outside the app's own rule families that one small example pair can still suggest
    tryRule('triangular number', function (v) { let total = 0; for (let i = 1; i <= v; i++) total += i; return total; });
    tryRule('times the number before', function (v) { return v * (v - 1); });
    tryRule('times the next number', function (v) { return v * (v + 1); });
    tryRule('times the number two on', function (v) { return v * (v + 2); });
    tryRule('half the square', function (v) { return v * v / 2; });
    tryRule('twice the square', function (v) { return 2 * v * v; });
    tryRule('square of the next number', function (v) { return (v + 1) * (v + 1); });
    tryRule('square of the number before', function (v) { return (v - 1) * (v - 1); });
    tryRule('cube plus one', function (v) { return v * v * v + 1; });
    tryRule('cube minus one', function (v) { return v * v * v - 1; });
    tryRule('power of 2', function (v) { return Math.pow(2, v); });
    tryRule('power of 3', function (v) { return Math.pow(3, v); });
    tryRule('to its own power', function (v) { return Math.pow(v, v); });
    tryRule('factorial', function (v) { let prod = 1; for (let i = 2; i <= v && prod < 1e12; i++) prod *= i; return prod; });
    tryRule('next prime', function (v) { return isInt(v) && v >= 1 ? nextPrime(v) : NaN; });
  } else if (kind === 'ln') {
    tryRule('place', pos);
    tryRule('place from the end', function (c) { return 27 - pos(c); });
    tryRule('place squared', function (c) { return pos(c) * pos(c); });
    tryRule('place doubled', function (c) { return 2 * pos(c); });
  } else {
    const vec = x.split('').map(function (c, i) { return pos(y[i]) - pos(c); });
    tryRule('shift', function (s) { return shifted(s, vec); });
    tryRule('mirror', mirrored);
    tryRule('reverse', backwards);
    tryRule('reverse and mirror', function (s) { return mirrored(backwards(s)); });
    const k = pos(y[0]) - pos(x[x.length - 1]);
    tryRule('reverse and shift', function (s) { return shifted(backwards(s), [k]); });
  }
  return fits;
}

test('analogies: the marked option is the rule applied to the query, and no other simple rule lands on an option', function () {
  const rules = {};
  const check = function (p) {
    choiceShape(p, 4);
    const kind = p.meta[1], pairs = p.meta[2], q = p.meta[3], rule = p.meta[4], fn = anaRule(kind, rule);
    assert.strictEqual(p.meta[0], 'ana');
    assert.ok(typeof fn === 'function', 'known rule ' + kind + '/' + rule[0]);
    rules[rule[0]] = 1;
    const halves = p.q.split('  as  ');
    assert.strictEqual(halves.length, 2);
    assert.deepStrictEqual(halves[0].split(',  '), pairs.map(function (pr) { return pr[0] + ' : ' + pr[1]; }), 'examples in the prompt');
    assert.strictEqual(halves[1], q + ' : ?');
    pairs.forEach(function (pr) {
      assert.strictEqual(fn(pr[0]), pr[1], 'example ' + pr.join(' : ') + ' under ' + JSON.stringify(rule));
      assert.notStrictEqual(pr[0], q, 'the query repeats an example');
    });
    assert.ok(uniq(pairs.map(function (pr) { return pr[0]; })), 'the same example twice: ' + p.q);
    assert.strictEqual(pairs.length, rule[0] === 'lin' ? 2 : 1, 'a two-step rule needs two examples to pin it down');
    const want = fn(q);
    assert.strictEqual(p.meta[5], want);
    assert.ok(p.steps.length === 1 && anaWhy(rule, String(q)).indexOf(p.steps[0]) >= 0, 'explanation "' + p.steps[0] + '" for ' + JSON.stringify(rule));
    if (kind === 'let' && rule[0] === 'shift') assert.ok(rule[1].length === q.length && rule[1].every(function (k) { return isInt(k) && k !== 0 && Math.abs(k) < 26; }), 'a real shift for every letter');
    assert.strictEqual(p.options[p.a], String(want), 'marked option');
    if (kind === 'let') {
      assert.ok(/^[A-Z]+$/.test(q) && p.options.every(function (o) { return /^[A-Z]+$/.test(o) && o.length === q.length; }));
    } else {
      assert.ok(isInt(want) && want >= 1 && want <= 99999);
      assert.ok(p.options.every(function (o) { return /^[1-9]\d*$/.test(o); }), 'options are positive whole numbers');
    }
    anaAlternatives(kind, pairs).forEach(function (alt) {
      const v = String(alt[1](q)), at = p.options.indexOf(v);
      assert.ok(at < 0 || at === p.a, '"' + alt[0] + '" also explains ' + JSON.stringify(pairs) + ' and makes option ' + v + ' right for ' + q);
    });
  };
  sweep('analogies', check);
  assert.deepStrictEqual(Object.keys(rules).sort(), ['add', 'cube', 'div', 'lin', 'mirror', 'mul', 'pos', 'reverse', 'shift', 'square']);
  // a wider net: a second reading that lands on an option is rare, and the small levels are where it happens
  let numeric = 0;
  [1, 2, 4, 6, 8, 10, 12, 20, 40, 60].forEach(function (L) {
    for (let k = 0; k < 600; k++) {
      const seed = (k * 2654435761 + L * 31) >>> 0;
      try {
        const p = make('analogies', L, seed);
        if (p.meta[1] === 'num') numeric++;
        check(p);
      } catch (e) { e.message = 'analogies level ' + L + ' seed ' + seed + ': ' + e.message; throw e; }
    }
  });
  assert.ok(numeric >= 3000, 'number analogies in the wider sample: ' + numeric);
  // With dice stuck on their lowest roll every attempt repeats its example as the query, so the
  // generator runs out of tries and hands out its stock puzzle. That one has to pass as well.
  const stuck = {
    next: function () { return 0; },
    int: function (lo, hi) { return Math.min(lo, hi); },
    pick: function (arr) { return arr[0]; },
    chance: function (pr) { return 0 < pr; },
    shuffle: function (arr) { const out = arr.slice(); for (let i = out.length - 1; i > 0; i--) { const x = out[i]; out[i] = out[0]; out[0] = x; } return out; },
    sample: function (arr, k) { return stuck.shuffle(arr).slice(0, Math.min(k, arr.length)); },
    weighted: function (items) { return items[0]; }
  };
  check(JSON.parse(JSON.stringify(sk('analogies').gen(1, stuck))));
  const addend = function (p) { return p.meta[4][0] === 'add' ? Math.abs(p.meta[4][1]) : null; };
  rising('analogies addend', [[1, largest('analogies', 1, 200, addend)], [20, largest('analogies', 20, 1500, addend)], [60, largest('analogies', 60, 1500, addend)]]);
});

// ── Pattern grids ───────────────────────────────────────────────────────
// A figure is [shape, count, shading, size, turn, dots]. Only shapes 2, 5, 6
// (triangle, half-disc, arrow) look different when turned.
const ATTR = ['shape', 'count', 'shading', 'size', 'turn', 'dots'], ATTR_KIND = ['cat', 'num', 'cat', 'num', 'rot', 'mask'];
const TURNABLE = [2, 5, 6];
const looks = function (c) { return [c[0], c[1], c[2], c[3], TURNABLE.indexOf(c[0]) >= 0 ? c[4] : 0, c[5]].join(); };
// every value a reader could defend for the end of a third line that starts x, y, given two full lines
function lineReadings(A, B, x, y, kind) {
  const out = new Set(), mod = kind === 'rot' ? 4 : 0;
  const stepTo = function (a, b) { return mod ? (((b - a) % mod) + mod) % mod : b - a; };
  if (allEq(A) && allEq(B) && x === y) out.add(x);
  if (kind === 'num' || kind === 'rot') {
    const s = stepTo(A[0], A[1]);
    if (s !== 0 && [stepTo(A[1], A[2]), stepTo(B[0], B[1]), stepTo(B[1], B[2]), stepTo(x, y)].every(function (v) { return v === s; })) out.add(mod ? (y + s) % mod : y + s);
  }
  if (new Set(A).size === 3 && B.every(function (v) { return A.indexOf(v) >= 0; }) && new Set(B).size === 3 && x !== y && A.indexOf(x) >= 0 && A.indexOf(y) >= 0) {
    out.add(A.filter(function (v) { return v !== x && v !== y; })[0]);
  }
  if (kind === 'mask') {
    if (A[2] === (A[0] ^ A[1]) && B[2] === (B[0] ^ B[1])) out.add(x ^ y);
    if (A[2] === (A[0] | A[1]) && B[2] === (B[0] | B[1])) out.add(x | y);
    if (A[2] === (A[0] & A[1]) && B[2] === (B[0] & B[1])) out.add(x & y);
  }
  return out;
}

test('matrices: the ninth figure follows from the stated rules and is the only option that fits', function () {
  const rules = ladder('matrices rule count'), types = {};
  sweep('matrices', function (p, L) {
    assert.strictEqual(p.meta[0], 'matrix');
    const axis = p.meta[1], plan = p.meta[2];
    assert.ok(axis === 0 || axis === 1);
    assert.strictEqual(p.cells.length, 8);
    assert.strictEqual(p.options.length, 6);
    assert.ok(isInt(p.a) && p.a >= 0 && p.a < 6);
    p.cells.concat(p.options).forEach(function (c) {
      assert.ok(c.length === 6 && c.every(isInt), 'a figure has six whole attributes');
      assert.ok(c[0] >= 0 && c[0] <= 6 && c[1] >= 1 && c[1] <= 4 && c[2] >= 0 && c[2] <= 2 && c[3] >= 0 && c[3] <= 2 && c[4] >= 0 && c[4] <= 3 && c[5] >= 0 && c[5] <= 15, 'drawable figure ' + c);
    });
    assert.ok(uniq(plan.map(function (r) { return r[0]; })), 'one rule per attribute');
    assert.strictEqual(p.steps.length, plan.length, 'one explanation line per rule');
    plan.forEach(function (r, i) {
      const line = p.steps[i], along = axis ? 'column' : 'row', across = axis ? 'row' : 'column';
      assert.ok(line.indexOf(['Shape', 'How many', 'Shading', 'Size', 'Turn', 'Dots'][r[0]]) === 0, 'explanation names the attribute: ' + line);
      if (r[1] === 'dist') assert.ok(/one of each kind in every row and column/.test(line), line);
      else assert.ok(line.indexOf(along) >= 0 && line.indexOf(across) < 0, 'explanation reads along the ' + along + 's: ' + line);
      assert.ok({ row: /the same all/, prog: /changes by one step/, dist: /one of each/, xor: /cancel out/, or: /put together/ }[r[1]].test(line), line);
    });
    rules.add(L, plan.length);
    const typeOf = {};
    plan.forEach(function (r) { typeOf[r[0]] = r[1]; types[r[1]] = 1; });
    if (typeOf[4]) p.cells.forEach(function (c) { assert.ok(TURNABLE.indexOf(c[0]) >= 0, 'a turn rule needs shapes whose turn shows'); });

    const at = function (r, c, attr) { return p.cells[r * 3 + c][attr]; };       // as drawn; (2,2) is the gap
    const want = [];
    for (let attr = 0; attr < 6; attr++) {
      // line i runs along the rule: a drawn row when axis is 0, a drawn column when it is 1
      const ln = function (i, j) { return axis ? at(j, i, attr) : at(i, j, attr); };
      const full = [[ln(0, 0), ln(0, 1), ln(0, 2)], [ln(1, 0), ln(1, 1), ln(1, 2)]], x = ln(2, 0), y = ln(2, 1), type = typeOf[attr] || 'const';
      const mod = attr === 4 ? 4 : 0;
      const stepTo = function (a, b) { return mod ? (((b - a) % mod) + mod) % mod : b - a; };
      let v;
      if (type === 'const') {
        v = x;
        assert.ok(allEq(full[0].concat(full[1], [x, y])), ATTR[attr] + ' has no rule and must stay put');
      } else if (type === 'row') {
        v = x;
        assert.ok(allEq(full[0]) && allEq(full[1]) && x === y, ATTR[attr] + ' the same along each line');
        assert.ok(!(full[0][0] === full[1][0] && full[1][0] === x), ATTR[attr] + ' should differ between lines');
      } else if (type === 'prog') {
        const s = stepTo(x, y);
        assert.ok(mod ? s === 1 || s === 3 : Math.abs(s) === 1, ATTR[attr] + ' moves one step');
        full.forEach(function (f) { assert.ok(stepTo(f[0], f[1]) === s && stepTo(f[1], f[2]) === s, ATTR[attr] + ' steps the same way in every line'); });
        v = mod ? (y + s) % mod : y + s;
      } else if (type === 'dist') {
        assert.ok(new Set(full[0]).size === 3 && full[0].slice().sort().join() === full[1].slice().sort().join() && x !== y, ATTR[attr] + ' one of each per line');
        const rest = full[0].filter(function (k) { return k !== x && k !== y; });
        assert.strictEqual(rest.length, 1);
        v = rest[0];
        for (let j = 0; j < 3; j++) assert.strictEqual(new Set([ln(0, j), ln(1, j), j < 2 ? ln(2, j) : v]).size, 3, ATTR[attr] + ' one of each across the lines too');
      } else {
        assert.ok(type === 'xor' || type === 'or', 'known rule type ' + type);
        assert.strictEqual(attr, 5);
        const op = type === 'xor' ? function (a, b) { return a ^ b; } : function (a, b) { return a | b; };
        full.forEach(function (f) { assert.strictEqual(f[2], op(f[0], f[1]), 'dots combine along the line'); });
        v = op(x, y);
      }
      // read along the drawn rows and down the drawn columns: nothing else may be defensible
      const g = function (r, c) { return at(r, c, attr); };
      const rows = lineReadings([g(0, 0), g(0, 1), g(0, 2)], [g(1, 0), g(1, 1), g(1, 2)], g(2, 0), g(2, 1), ATTR_KIND[attr]);
      const cols = lineReadings([g(0, 0), g(1, 0), g(2, 0)], [g(0, 1), g(1, 1), g(2, 1)], g(0, 2), g(1, 2), ATTR_KIND[attr]);
      const all = Array.from(new Set(Array.from(rows).concat(Array.from(cols))));
      assert.deepStrictEqual(all, [v], ATTR[attr] + ': rows and columns allow ' + all.join(' or ') + ', the rule gives ' + v);
      want.push(v);
    }
    assert.deepStrictEqual(p.options[p.a], want, 'marked option is the predicted figure');
    assert.ok(uniq(p.options.map(looks)), 'no two options look the same');
    assert.strictEqual(p.options.filter(function (o) { return looks(o) === looks(want); }).length, 1, 'one option fits');
  }, 100, 25);
  rules.check();
  assert.deepStrictEqual(Object.keys(types).sort(), ['dist', 'or', 'prog', 'row', 'xor']);
});

// ── Syllogisms ──────────────────────────────────────────────────────────
const SYL_FORMS = [
  [/^(So a|A)ll (\w+) are (\w+)\.$/, 'all'], [/^(So n|N)o (\w+) are (\w+)\.$/, 'no'],
  [/^(So s|S)ome (\w+) are not (\w+)\.$/, 'somenot'], [/^(So s|S)ome (\w+) are (\w+)\.$/, 'some']
];
function sylParse(line) {
  for (let i = 0; i < SYL_FORMS.length; i++) {
    const mm = SYL_FORMS[i][0].exec(line);
    if (mm) return { form: SYL_FORMS[i][1], x: mm[2], y: mm[3], so: mm[1].length > 1 };
  }
  throw new Error('unreadable statement "' + line + '"');
}
// A model is decided by which kinds of individual exist; a kind is the set of
// groups it belongs to. Every non-empty set of kinds is tried.
function sylTruth(st, kinds) {
  const xs = kinds.filter(function (k) { return k.indexOf(st.x) >= 0; }), inY = function (k) { return k.indexOf(st.y) >= 0; };
  return st.form === 'all' ? xs.every(inY) : st.form === 'no' ? !xs.some(inY) : st.form === 'some' ? xs.some(inY) : !xs.every(inY);
}
function sylSolve(terms, premises, conclusion) {
  const nK = 1 << terms.length, worlds = Math.pow(2, nK);
  const termMask = terms.map(function (tm, i) { let mk = 0; for (let k = 0; k < nK; k++) if (k >> i & 1) mk |= 1 << k; return mk; });
  const prep = function (st) {
    const xi = terms.indexOf(st.x), yi = terms.indexOf(st.y);
    let both = 0, only = 0;
    for (let k = 0; k < nK; k++) if (k >> xi & 1) { if (k >> yi & 1) both |= 1 << k; else only |= 1 << k; }
    return st.form === 'all' ? [only, 0] : st.form === 'no' ? [both, 0] : st.form === 'some' ? [both, 1] : [only, 1];   // [mask, must some kind in it exist?]
  };
  const P = premises.map(prep), C = prep(conclusion);
  let models = 0, breaks = 0;
  scan: for (let w = 1; w < worlds; w++) {
    for (let i = 0; i < termMask.length; i++) if (!(w & termMask[i])) continue scan;        // every group has a member
    for (let i = 0; i < P.length; i++) if (((w & P[i][0]) !== 0) !== (P[i][1] === 1)) continue scan;
    models++;
    if (((w & C[0]) !== 0) !== (C[1] === 1)) breaks++;
  }
  return { models: models, breaks: breaks };
}

test('syllogisms: "follows" exactly when no arrangement of the groups breaks the conclusion', function () {
  const groups = ladder('syllogism groups (levels below 9)'), formsSeen = {};
  // the mask shortcut in sylSolve agrees with the plain reading of the four sentence forms
  (function () {
    const terms = ['a', 'b', 'c'], kindsOf = function (w) { const out = []; for (let k = 0; k < 8; k++) if (w >> k & 1) out.push(terms.filter(function (tm, i) { return k >> i & 1; })); return out; };
    ['all', 'no', 'some', 'somenot'].forEach(function (form) {
      const st = { form: form, x: 'a', y: 'b' }, taut = { form: 'some', x: 'c', y: 'c' };
      let plainBreaks = 0;
      for (let w = 1; w < 256; w++) {
        const kinds = kindsOf(w);
        if (!terms.every(function (tm) { return kinds.some(function (k) { return k.indexOf(tm) >= 0; }); })) continue;
        if (!sylTruth(st, kinds)) plainBreaks++;
      }
      assert.strictEqual(sylSolve(terms, [taut], st).breaks, plainBreaks, form);
    });
  })();
  sweep('syllogisms', function (p, L) {
    choiceShape(p, 2);
    assert.deepStrictEqual(p.options, ['Follows', 'Does not follow']);
    const lines = p.q.split('\n').map(sylParse), concl = lines.pop(), terms = [];
    assert.ok(concl.so && lines.every(function (s) { return !s.so; }), 'premises first, then one "So ..." line');
    lines.concat([concl]).forEach(function (s) {
      [s.x, s.y].forEach(function (tm) { if (terms.indexOf(tm) < 0) terms.push(tm); });
      assert.notStrictEqual(s.x, s.y);
      formsSeen[s.form] = 1;
      if (L === 1) assert.strictEqual(s.form, 'all', 'level 1 uses "All" only');
      if (L <= 2) assert.ok(s.form === 'all' || s.form === 'no');
      if (L <= 3) assert.notStrictEqual(s.form, 'somenot');
    });
    assert.strictEqual(p.meta[0], 'syl');
    assert.strictEqual(terms.length, p.meta[1], 'number of groups');
    assert.ok(terms.length === 3 || (L >= 9 && terms.length === 4));
    assert.strictEqual(lines.length, terms.length - 1, 'one premise per link');
    if (L < 9) groups.add(L, terms.length);
    // the premises form a chain and the conclusion joins its two ends
    const deg = {};
    lines.forEach(function (s) { deg[s.x] = (deg[s.x] || 0) + 1; deg[s.y] = (deg[s.y] || 0) + 1; });
    const ends = terms.filter(function (tm) { return deg[tm] === 1; });
    assert.deepStrictEqual(ends.slice().sort(), [concl.x, concl.y].sort(), 'conclusion is about the two end groups');
    const res = sylSolve(terms, lines, concl);
    assert.ok(res.models > 0, 'the statements can all be true together');
    assert.strictEqual(p.a, res.breaks === 0 ? 0 : 1, p.q.replace(/\n/g, ' / ') + ' (' + res.breaks + ' of ' + res.models + ' arrangements break it)');
    // metadata says the same as the sentences
    const FORM = ['all', 'no', 'some', 'somenot'], stKey = function (s) { return s.form + ':' + s.x + ':' + s.y; };
    const fromMeta = function (st, names) { return FORM[st[0]] + ':' + names[st[1]] + ':' + names[st[2]]; };
    const names = [];
    names[p.meta[3][1]] = concl.x; names[p.meta[3][2]] = concl.y;
    assert.strictEqual(FORM[p.meta[3][0]], concl.form);
    for (let pass = 0; pass < 4; pass++) {
      p.meta[2].forEach(function (st) {
        lines.forEach(function (s) {
          if (FORM[st[0]] !== s.form) return;
          if (names[st[1]] === s.x && names[st[2]] === undefined && names.indexOf(s.y) < 0) names[st[2]] = s.y;
          if (names[st[2]] === s.y && names[st[1]] === undefined && names.indexOf(s.x) < 0) names[st[1]] = s.x;
        });
      });
    }
    assert.deepStrictEqual(p.meta[2].map(function (st) { return fromMeta(st, names); }).sort(), lines.map(stKey).sort(), 'metadata matches the sentences');
    // a "does not follow" comes with a picture of a world that breaks it: check the picture
    if (p.a === 1) {
      assert.ok(/It can fail/.test(p.steps[0]) && p.steps.length >= 2);
      const single = function (word) {
        const hit = terms.filter(function (tm) { return tm === word + 's' || tm === word + 'es'; });
        assert.strictEqual(hit.length, 1, 'group for "' + word + '"');
        return hit[0];
      };
      const kinds = p.steps.slice(1).map(function (line) {
        assert.ok(/^a \w+/.test(line), line);
        const halves = line.slice(2).split(/, but not a | that is not a /), yes = halves[0].split(/ that is also a | and a /).map(single);
        const no = halves[1] ? halves[1].split(' or a ').map(single) : [];
        assert.strictEqual(new Set(yes.concat(no)).size, terms.length, 'the picture places every group: ' + line);
        return yes;
      });
      assert.ok(terms.every(function (tm) { return kinds.some(function (k) { return k.indexOf(tm) >= 0; }); }), 'the counter-example leaves no group empty');
      lines.forEach(function (s) { assert.ok(sylTruth(s, kinds), 'the counter-example keeps "' + stKey(s) + '" true'); });
      assert.ok(!sylTruth(concl, kinds), 'the counter-example breaks the conclusion');
    } else {
      assert.strictEqual(p.steps.length, 1);
    }
  }, 100, 12);
  groups.check();
  assert.deepStrictEqual(Object.keys(formsSeen).sort(), ['all', 'no', 'some', 'somenot']);
  // four groups do turn up from level 9 on, and both verdicts stay in play
  [9, 20, 60].forEach(function (L) {
    let four = 0, yes = 0;
    for (let k = 0; k < 60; k++) { const p = sk('syllogisms').gen(L, MR.rng(k * 7919 + L)); if (p.meta[1] === 4) four++; if (p.a === 0) yes++; }
    assert.ok(four >= 5, 'four-group arguments at level ' + L + ': ' + four + ' of 60');
    assert.ok(yes >= 12 && yes <= 48, '"follows" share at level ' + L + ': ' + yes + ' of 60');
  });
});

// ── Ordering ────────────────────────────────────────────────────────────
const DIM_WORDS = [
  { more: 'taller', less: 'shorter', top: 'tallest', bottom: 'shortest', base: 'tall' },
  { more: 'older', less: 'younger', top: 'oldest', bottom: 'youngest', base: 'old' },
  { more: 'faster', less: 'slower', top: 'fastest', bottom: 'slowest', base: 'fast' },
  { more: 'heavier', less: 'lighter', top: 'heaviest', bottom: 'lightest', base: 'heavy' }
];
const dimOf = function (word) { const i = DIM_WORDS.findIndex(function (d) { return Object.keys(d).some(function (k) { return d[k] === word; }); }); assert.ok(i >= 0, 'known comparison word "' + word + '"'); return i; };
const PERMS = {};

test('ordering: the asked place is settled by the clues, or "Cannot tell" is the answer', function () {
  const people = ladder('ordering people'), seen = { sure: 0, unsure: 0, second: 0, notAs: 0 };
  sweep('ordering', function (p, L) {
    const lines = p.q.split('\n'), ask = /^Who is the (second )?(\w+)\?$/.exec(lines.pop());
    assert.ok(ask, 'question line');
    const names = p.options.filter(function (o) { return o !== 'Cannot tell'; }), n = names.length;
    choiceShape(p, n + (L >= 6 ? 1 : 0));
    assert.deepStrictEqual(names, names.slice().sort(), 'names in alphabetical order');
    people.add(L, n);
    const dim = dimOf(ask[2]), fromTop = DIM_WORDS[dim].top === ask[2];
    assert.ok(fromTop || DIM_WORDS[dim].bottom === ask[2]);
    const rank = ask[1] ? (fromTop ? 1 : n - 2) : (fromTop ? 0 : n - 1);
    if (ask[1]) { seen.second++; assert.ok(L >= 4 && n >= 4, 'second places need four people'); }
    // each clue as [more, less]
    const clues = lines.map(function (line) {
      let mm = /^(\w+) is not as (\w+) as (\w+)\.$/.exec(line);
      if (mm) { seen.notAs++; assert.strictEqual(dimOf(mm[2]), dim); assert.strictEqual(DIM_WORDS[dim].base, mm[2]); return [mm[3], mm[1]]; }
      mm = /^(\w+) is (\w+) than (\w+)\.$/.exec(line);
      assert.ok(mm, 'readable clue "' + line + '"');
      assert.strictEqual(dimOf(mm[2]), dim, 'one kind of comparison per puzzle');
      if (DIM_WORDS[dim].more === mm[2]) return [mm[1], mm[3]];
      assert.strictEqual(DIM_WORDS[dim].less, mm[2]);
      return [mm[3], mm[1]];
    }).map(function (c) {
      assert.ok(names.indexOf(c[0]) >= 0 && names.indexOf(c[1]) >= 0 && c[0] !== c[1], 'clue about two of the people');
      return [names.indexOf(c[0]), names.indexOf(c[1])];
    });
    names.forEach(function (nm, i) { assert.ok(clues.some(function (c) { return c[0] === i || c[1] === i; }), nm + ' appears in a clue'); });
    // every line-up (most first) that fits all clues
    const perms = PERMS[n] || (PERMS[n] = permutations(n)), who = new Set();
    let fits = 0;
    perms.forEach(function (order) {
      const place = [];
      order.forEach(function (person, k) { place[person] = k; });
      if (!clues.every(function (c) { return place[c[0]] < place[c[1]]; })) return;
      fits++; who.add(order[rank]);
    });
    assert.ok(fits >= 1, 'the clues do not contradict each other');
    if (who.size === 1) { seen.sure++; assert.strictEqual(p.options[p.a], names[Array.from(who)[0]], p.q.replace(/\n/g, ' ')); }
    else { seen.unsure++; assert.strictEqual(p.options[p.a], 'Cannot tell', p.q.replace(/\n/g, ' ') + ' could be ' + Array.from(who).map(function (i) { return names[i]; }).join(' or ')); }
    // metadata says the same as the sentences
    assert.strictEqual(p.meta[0], 'order');
    assert.strictEqual(p.meta[1], n);
    assert.strictEqual(p.meta[3], rank);
    assert.strictEqual(p.meta[4], who.size === 1 ? 0 : 1);
    const key = function (c) { return c[0] + '>' + c[1]; };
    assert.deepStrictEqual(p.meta[2].map(key).sort(), clues.map(key).sort(), 'metadata matches the sentences');
    assert.ok(uniq(clues.map(key)), 'no clue is given twice: ' + p.q.replace(/\n/g, ' '));
    // the explanation names what it claims
    if (who.size > 1) {
      const mm = /^It could be (\w+) or (\w+)\./.exec(p.steps[0]);
      assert.ok(mm && mm[1] !== mm[2] && who.has(names.indexOf(mm[1])) && who.has(names.indexOf(mm[2])), 'both names in the explanation are possible: ' + p.steps[0]);
    } else if (p.steps.length === 2) {
      assert.strictEqual(fits, 1, 'a full order is only shown when the clues fix it');
      const told = p.steps[1].split(' \u203A ').map(function (nm) { return names.indexOf(nm); }), place = [];
      told.forEach(function (person, k) { place[person] = k; });
      assert.ok(told.slice().sort().join() === names.map(function (x, i) { return i; }).join() && clues.every(function (c) { return place[c[0]] < place[c[1]]; }), 'the order in the explanation fits the clues');
    } else {
      assert.ok(p.steps[0].indexOf(p.options[p.a]) >= 0);
    }
  });
  people.check();
  assert.ok(seen.sure > 0 && seen.unsure > 0 && seen.second > 0 && seen.notAs > 0, JSON.stringify(seen));
});

// ── Crack the code ──────────────────────────────────────────────────────
// [right digit in the right place, right digit in the wrong place]
const CODE_TALLY = new Int8Array(20);
function codeScore(code, guess) {
  let exact = 0, shared = 0;
  CODE_TALLY.fill(0);
  for (let i = 0; i < code.length; i++) {
    if (code.charCodeAt(i) === guess.charCodeAt(i)) exact++;
    CODE_TALLY[code.charCodeAt(i) - 48]++;            // how often each digit is in the code ...
    CODE_TALLY[guess.charCodeAt(i) - 38]++;           // ... and in the guess
  }
  for (let d = 1; d <= 9; d++) shared += Math.min(CODE_TALLY[d], CODE_TALLY[d + 10]);
  return [exact, shared - exact];
}
function allCodes(n, d, rep) {
  let out = [''];
  for (let i = 0; i < n; i++) {
    const next = [];
    out.forEach(function (pre) { for (let x = 1; x <= d; x++) if (rep || pre.indexOf(String(x)) < 0) next.push(pre + x); });
    out = next;
  }
  return out;
}
const CODE_SPACES = {};

test('code-deduce: exactly one code fits every clue, and it is the stored one', function () {
  assert.deepStrictEqual(codeScore('1234', '1243'), [2, 2]);
  assert.deepStrictEqual(codeScore('1123', '1211'), [1, 2]);
  assert.deepStrictEqual(codeScore('1234', '5678'), [0, 0]);
  const floor = { len: 9, digits: 9 };
  sweep('code-deduce', function (p, L) {
    assert.ok(isInt(p.n) && p.n >= 3 && p.n <= 5 && isInt(p.d) && p.d >= 4 && p.d <= 9 && (p.rep === 0 || p.rep === 1), 'shape ' + [p.n, p.d, p.rep]);
    if (L >= 4) assert.ok(p.n >= 4, 'four digits from level 4');
    if (L >= 2) assert.ok(p.d >= 5);
    const valid = new RegExp('^[1-' + p.d + ']{' + p.n + '}$');
    assert.ok(typeof p.a === 'string' && valid.test(p.a), 'the code can be typed on the pad: ' + p.a);
    if (!p.rep) assert.ok(uniq(p.a.split('')), 'no repeats promised, code is ' + p.a);
    else assert.ok(p.a.split('').every(function (c) { return p.a.split(c).length - 1 <= 2; }), '"a digit may appear twice", code is ' + p.a);
    assert.ok(p.clues.length >= 2 && p.clues.length <= 20, p.clues.length + ' clues');
    assert.ok(uniq(p.clues.map(function (c) { return c[0]; })), 'no guess shown twice');
    p.clues.forEach(function (c) {
      assert.ok(typeof c[0] === 'string' && valid.test(c[0]), 'guess ' + c[0]);
      if (!p.rep) assert.ok(uniq(c[0].split('')), 'guess ' + c[0] + ' repeats a digit');
      assert.notStrictEqual(c[0], p.a, 'the code itself is not a clue');
      assert.deepStrictEqual([c[1], c[2]], codeScore(p.a, c[0]), 'score of ' + c[0] + ' against ' + p.a);
    });
    const key = p.n + '/' + p.d + '/' + p.rep, space = CODE_SPACES[key] || (CODE_SPACES[key] = allCodes(p.n, p.d, p.rep));
    const fits = space.filter(function (code) {
      return p.clues.every(function (c) { const s = codeScore(code, c[0]); return s[0] === c[1] && s[1] === c[2]; });
    });
    assert.deepStrictEqual(fits, [p.a], 'codes that fit all clues');
    const none = p.steps.filter(function (s) { return /scores nothing/.test(s); });
    none.forEach(function (s) { const row = +/Row (\d+)/.exec(s)[1]; assert.deepStrictEqual(p.clues[row - 1].slice(1), [0, 0], s); });
    if (L >= 13) { floor.len = Math.min(floor.len, p.n); floor.digits = Math.min(floor.digits, p.d); }
  }, 100, 10);
  assert.ok(floor.len >= 4 && floor.digits >= 6, 'far levels keep at least 4 places and 6 digits: ' + JSON.stringify(floor));
});

// ── Balance scales ──────────────────────────────────────────────────────
function det(M) {
  if (M.length === 1) return M[0][0];
  let total = 0;
  for (let j = 0; j < M.length; j++) total += (j % 2 ? -1 : 1) * M[0][j] * det(M.slice(1).map(function (row) { return row.filter(function (x, c) { return c !== j; }); }));
  return total;
}
function subsets(n, k) {
  const out = [];
  (function rec(start, cur) {
    if (cur.length === k) { out.push(cur); return; }
    for (let i = start; i < n; i++) rec(i + 1, cur.concat([i]));
  })(0, []);
  return out;
}
const dot = function (a, b) { return sum(a.map(function (x, i) { return x * b[i]; })); };
// The weights that fit the scales, with every ">" relaxed to ">=", form a pointed
// cone inside w >= 0. Its edges are found exactly: each lies on k-1 independent
// boundaries. Any fitting set of weights is a positive mix of these edges.
function coneEdges(k, level, tilted) {
  const walls = tilted.slice();
  for (let i = 0; i < k; i++) walls.push(Array.from({ length: k }, function (x, j) { return i === j ? 1 : 0; }));
  const rows = level.concat(walls), edges = [], seen = new Set();
  subsets(rows.length, k - 1).forEach(function (pick) {
    const M = pick.map(function (i) { return rows[i]; }), v = [];
    for (let j = 0; j < k; j++) v.push((j % 2 ? -1 : 1) * det(M.map(function (row) { return row.filter(function (x, c) { return c !== j; }); })));
    if (v.every(function (x) { return x === 0; })) return;
    [1, -1].forEach(function (sg) {
      const g = v.reduce(gcd2, 0), w = v.map(function (x) { return sg * x / g + 0; });
      if (!level.every(function (r) { return dot(r, w) === 0; }) || !walls.every(function (r) { return dot(r, w) >= 0; })) return;
      if (!seen.has(w.join())) { seen.add(w.join()); edges.push(w); }
    });
  });
  return edges;
}
const panVec = function (k, left, right) { const c = Array.from({ length: k }, function () { return 0; }); left.forEach(function (s) { c[s]++; }); right.forEach(function (s) { c[s]--; }); return c; };

test('balance: the answer holds for every set of weights that fits the scales', function () {
  // the edge finder on a case small enough to do by hand: a > b, b > c gives edges (1,0,0), (1,1,0), (1,1,1)
  assert.deepStrictEqual(coneEdges(3, [], [[1, -1, 0], [0, 1, -1]]).map(String).sort(), ['1,0,0', '1,1,0', '1,1,1']);
  const kinds = {}, shapesBy = { order: ladder('balance shapes (single-shape scales)'), mixed: ladder('balance shapes (mixed scales)'), count: ladder('balance shapes (counting)') };
  sweep('balance', function (p, L) {
    const k = p.k, w = p.w;
    assert.ok(k === 3 || k === 4);
    assert.ok(w.length === k && w.every(function (x) { return isInt(x) && x >= 1 && x <= 9; }), 'example weights ' + w);
    assert.ok(p.weighs.length >= 2 && p.weighs.length <= 5, p.weighs.length + ' scales');
    const level = [], tilted = [], seenVec = {};
    p.weighs.forEach(function (wg) {
      assert.ok(wg[0].length >= 1 && wg[1].length >= 1 && wg[0].length <= 3 && wg[1].length <= 3, 'pans hold one to three shapes');
      wg[0].concat(wg[1]).forEach(function (s) { assert.ok(isInt(s) && s >= 0 && s < k, 'shape ' + s); });
      assert.ok(!wg[0].some(function (s) { return wg[1].indexOf(s) >= 0; }), 'a shape on both pans of one scale');
      assert.ok(wg[2] === 1 || wg[2] === -1 || wg[2] === 0);
      const c = panVec(k, wg[0], wg[1]), tilt = Math.sign(dot(c, w));
      assert.strictEqual(wg[2] + 0, tilt + 0, 'the example weights ' + w + ' tip scale ' + JSON.stringify(wg) + ' as drawn');
      const key = (c.find(function (x) { return x !== 0; }) > 0 ? c : c.map(function (x) { return -x; })).join();
      assert.ok(!seenVec[key], 'the same scale twice');
      seenVec[key] = 1;
      if (wg[2] === 0) level.push(c); else tilted.push(wg[2] > 0 ? c : c.map(function (x) { return -x; }));
    });
    const edges = coneEdges(k, level, tilted);
    assert.ok(edges.length >= 1);
    const mode = p.kind === 'count' ? 'count' : p.weighs.every(function (wg) { return wg[0].length === 1 && wg[1].length === 1; }) ? 'order' : 'mixed';
    kinds[p.kind] = 1;
    shapesBy[mode].add(L, k);
    if (L >= 5) assert.notStrictEqual(mode, 'order', 'from level 5 on a scale holds several shapes, or the question is a count');
    assert.ok(isInt(p.a) && p.a >= 0 && p.a < p.options.length);
    // brute force over small whole weights as a second opinion
    const scales = p.weighs.map(function (wg) { return [panVec(k, wg[0], wg[1]), wg[2] + 0]; });
    const each = function (fn) {
      const cur = [], top = k === 3 ? 12 : 8;
      (function rec(i) {
        if (i === k) {
          for (let q = 0; q < scales.length; q++) {
            let d = 0;
            for (let j = 0; j < k; j++) d += scales[q][0][j] * cur[j];
            if ((d > 0 ? 1 : d < 0 ? -1 : 0) !== scales[q][1]) return;
          }
          fn(cur);
          return;
        }
        for (let v = 1; v <= top; v++) { cur[i] = v; rec(i + 1); }
      })(0);
    };
    if (p.kind === 'count') {
      assert.ok(/^How many (circles|squares|triangles|diamonds) make the last scale level\?$/.test(p.q), p.q);
      assert.strictEqual(['circles', 'squares', 'triangles', 'diamonds'][p.unit], /^How many (\w+)/.exec(p.q)[1], 'the question names the unit shape');
      assert.ok(p.target.length >= 1 && p.target.length <= 2 && p.target.indexOf(p.unit) < 0 && p.target.every(function (s) { return isInt(s) && s >= 0 && s < k; }));
      assert.ok(p.options.length === 4 && p.options.every(function (o) { return isInt(o) && o >= 1; }) && uniq(p.options), 'four different counts');
      const cnt = p.options[p.a], h = panVec(k, p.target, []);
      h[p.unit] -= cnt;
      assert.strictEqual(dot(h, w), 0, 'the example weights give ' + cnt);
      edges.forEach(function (e) { assert.strictEqual(dot(h, e), 0, 'weights ' + e + ' (a limit of what fits) give a different count'); });
      each(function (cur) { assert.strictEqual(dot(h, cur), 0, 'weights ' + cur + ' fit the scales but give a different count'); });
      p.weighs.forEach(function (wg) {
        [[wg[0], wg[1]], [wg[1], wg[0]]].forEach(function (pr) {
          assert.ok(!(pr[0].slice().sort().join() === p.target.slice().sort().join() && pr[1].every(function (s) { return s === p.unit; })), 'a scale shows the answer outright');
        });
      });
    } else {
      assert.ok(p.kind === 'max' || p.kind === 'min');
      assert.strictEqual(p.q, p.kind === 'max' ? 'Which shape is the heaviest?' : 'Which shape is the lightest?');
      assert.deepStrictEqual(p.options, Array.from({ length: k }, function (x, i) { return i; }), 'one option per shape');
      const x = p.options[p.a], sg = p.kind === 'max' ? 1 : -1;
      for (let j = 0; j < k; j++) {
        if (j === x) continue;
        assert.ok(sg * (w[x] - w[j]) > 0, 'example weights ' + w);
        // strictly ahead for every fitting weight set <=> never behind on any edge of the cone
        edges.forEach(function (e) { assert.ok(sg * (e[x] - e[j]) >= 0, 'weights near ' + e + ' fit the scales but shape ' + j + ' beats shape ' + x); });
      }
      each(function (cur) { for (let j = 0; j < k; j++) if (j !== x) assert.ok(sg * (cur[x] - cur[j]) > 0, 'weights ' + cur + ' fit the scales but shape ' + j + ' ties or beats shape ' + x); });
    }
    // the explanation: every weight or order it states has to be forced by the scales, not just true of the example
    const SHAPE = ['circle', 'square', 'triangle', 'diamond'];
    if (mode === 'count') {
      const mm = /^Count everything in (\w+): (.+)$/.exec(p.steps[0]);
      assert.ok(mm && p.steps.length === 1 && mm[1] === SHAPE[p.unit] + 's', p.steps[0]);
      assert.strictEqual(w[p.unit], 1);
      const said = mm[2].split(', ').map(function (part) { const m2 = /^(\w+) = (\d+)$/.exec(part); assert.ok(m2, part); return [SHAPE.indexOf(m2[1]), +m2[2]]; });
      said.forEach(function (x) {
        assert.ok(x[0] >= 0 && x[0] < k && x[0] !== p.unit && x[1] === w[x[0]], p.steps[0]);
        edges.forEach(function (e) { assert.strictEqual(e[x[0]] - x[1] * e[p.unit], 0, 'the scales do not fix "' + SHAPE[x[0]] + ' = ' + x[1] + '" (weights ' + e + ' fit too)'); });
      });
      const listed = said.map(function (x) { return x[0]; });
      assert.ok(uniq(listed) && p.target.every(function (sh) { return listed.indexOf(sh) >= 0; }), 'the explanation counts every shape on the asked pan: ' + p.steps[0]);
      assert.strictEqual(sum(p.target.map(function (sh) { return w[sh]; })), p.options[p.a], 'and those counts add up to the answer');
    } else if (mode === 'order') {
      const mm = /^Heaviest to lightest: (.+)$/.exec(p.steps[0]);
      assert.ok(mm && p.steps.length === 1, p.steps[0]);
      const order = mm[1].split(', ').map(function (nm) { return SHAPE.indexOf(nm); });
      assert.deepStrictEqual(order.slice().sort(), SHAPE.slice(0, k).map(function (x, i) { return i; }));
      for (let i = 1; i < k; i++) {
        assert.ok(w[order[i - 1]] > w[order[i]]);
        edges.forEach(function (e) { assert.ok(e[order[i - 1]] >= e[order[i]], 'the scales do not fix the order in the explanation'); });
      }
    } else {
      assert.deepStrictEqual(p.steps, ['Whatever weights fit the scales, the ' + SHAPE[p.options[p.a]] + ' is the ' + (p.kind === 'max' ? 'heaviest' : 'lightest') + '.',
        'For example: ' + w.map(function (y, i) { return SHAPE[i] + ' ' + y; }).join(', ')]);
    }
  }, 100, 12);
  assert.deepStrictEqual(Object.keys(kinds).sort(), ['count', 'max', 'min']);
  Object.keys(shapesBy).forEach(function (mode) { shapesBy[mode].check(); });
});

// ── Truth-tellers and liars ─────────────────────────────────────────────
function truthStatement(text, names) {
  const who = function (nm) { const i = names.indexOf(nm); assert.ok(i >= 0, 'known person ' + nm); return i; };
  const liars = function (count) { return function (world) { return world.filter(function (x) { return !x; }).length === count; }; };
  let mm;
  if ((mm = /^(\w+) tells the truth\.$/.exec(text))) { const y = who(mm[1]); return function (world) { return world[y]; }; }
  if ((mm = /^(\w+) is a liar\.$/.exec(text))) { const y = who(mm[1]); return function (world) { return !world[y]; }; }
  if ((mm = /^(\w+) and I are the same kind\.$/.exec(text))) { const y = who(mm[1]); return function (world, me) { return world[y] === world[me]; }; }
  if ((mm = /^(\w+) and I are different kinds\.$/.exec(text))) { const y = who(mm[1]); return function (world, me) { return world[y] !== world[me]; }; }
  if ((mm = /^(\w+) and (\w+) both tell the truth\.$/.exec(text))) { const y = who(mm[1]), z = who(mm[2]); assert.notStrictEqual(y, z); return function (world) { return world[y] && world[z]; }; }
  if (text === 'None of us is a liar.') return liars(0);
  if (text === 'Exactly one of us is a liar.') return liars(1);
  if ((mm = /^Exactly (\d+) of us are liars\.$/.exec(text))) { assert.ok(+mm[1] >= 2); return liars(+mm[1]); }
  throw new Error('unreadable statement "' + text + '"');
}

test('truth-tellers: the asked person is settled by trying every mix of truth-tellers and liars', function () {
  const people = ladder('truth-tellers people'), seen = { 'Truth-teller': 0, Liar: 0, 'Cannot tell': 0 };
  sweep('truth-tellers', function (p, L) {
    choiceShape(p, L >= 8 ? 3 : 2);
    assert.deepStrictEqual(p.options, ['Truth-teller', 'Liar', 'Cannot tell'].slice(0, p.options.length));
    const lines = p.q.split('\n'), ask = /^What is (\w+)\?$/.exec(lines.pop());
    assert.ok(ask, 'question line');
    const said = lines.map(function (line) { const mm = /^(\w+): \u201C(.+)\u201D$/.exec(line); assert.ok(mm, 'speech line "' + line + '"'); return [mm[1], mm[2]]; });
    const names = said.map(function (s) { return s[0]; }), n = names.length, asked = names.indexOf(ask[1]);
    assert.ok(uniq(names) && asked >= 0 && n >= 2 && n <= 4);
    people.add(L, n);
    const claims = said.map(function (s, me) {
      assert.ok(s[1].indexOf(s[0]) < 0, s[0] + ' talks about ' + s[0]);
      return truthStatement(s[1], names);
    });
    const worlds = [];
    for (let bits = 0; bits < (1 << n); bits++) {
      const world = names.map(function (x, i) { return (bits >> i & 1) === 1; });
      if (claims.every(function (claim, me) { return !!claim(world, me) === world[me]; })) worlds.push(world);
    }
    assert.ok(worlds.length >= 1, 'some mix holds together');
    if (L <= 4) assert.strictEqual(worlds.length, 1, 'early levels have one mix only');
    const kindsOfAsked = new Set(worlds.map(function (wd) { return wd[asked]; }));
    const want = kindsOfAsked.size > 1 ? 'Cannot tell' : worlds[0][asked] ? 'Truth-teller' : 'Liar';
    assert.strictEqual(p.options[p.a], want, p.q.replace(/\n/g, ' ') + ' (' + worlds.length + ' mixes hold)');
    seen[want]++;
    assert.strictEqual(p.meta[0], 'truth');
    assert.strictEqual(p.meta[1], n);
    assert.strictEqual(p.meta[3], asked);
    assert.strictEqual(p.meta[2].length, n);
    // the explanation only shows mixes that really hold together
    const mixKey = function (world) { return names.map(function (nm, i) { return nm + (world[i] ? ' truthful' : ' lying'); }).join(', '); };
    const holding = worlds.map(mixKey);
    if (want === 'Cannot tell') {
      assert.strictEqual(p.steps.length, 3);
      assert.ok(holding.indexOf(p.steps[1]) >= 0 && holding.indexOf(p.steps[2]) >= 0, 'both mixes shown hold together');
      const shownKinds = [p.steps[1], p.steps[2]].map(function (s) { return s.indexOf(ask[1] + ' truthful') >= 0; });
      assert.notStrictEqual(shownKinds[0], shownKinds[1], 'the two mixes shown differ on ' + ask[1] + ': ' + p.steps.slice(1).join(' / '));
    } else if (worlds.length === 1) {
      assert.deepStrictEqual(p.steps, ['Only one mix holds together:', holding[0]]);
    } else {
      assert.strictEqual(p.steps.length, 2);
      assert.ok(p.steps[0].indexOf(ask[1] + (want === 'Liar' ? ' lies' : ' tells the truth')) === 0, p.steps[0]);
      assert.ok(holding.indexOf(p.steps[1].replace('For example: ', '')) >= 0, 'the example mix holds together');
    }
  });
  people.check();
  assert.ok(seen['Truth-teller'] > 200 && seen.Liar > 200 && seen['Cannot tell'] > 20, JSON.stringify(seen));
});

// ── Shape sums ──────────────────────────────────────────────────────────
const GLYPHS = ['\u25B2', '\u25CF', '\u25A0', '\u25C6'];
// "▲ + ▲ × ● = 14" as tokens: glyphs, numbers and + − ×
function symTokens(text) {
  return text.split(' ').map(function (tk) {
    if (GLYPHS.indexOf(tk) >= 0 || tk === '+' || tk === MINUS || tk === TIMES || tk === '=' || tk === '?') return tk;
    assert.ok(/^\d+$/.test(tk), 'token "' + tk + '" in "' + text + '"');
    return Number(tk);
  });
}
function symValue(tokens, vals) {            // products first, then left to right
  let total = 0, sign = 1, term = null;
  tokens.forEach(function (tk) {
    if (tk === '+' || tk === MINUS) { total += sign * term; sign = tk === '+' ? 1 : -1; term = null; }
    else if (tk !== TIMES) { const v = typeof tk === 'number' ? tk : vals[tk]; term = term === null ? v : term * v; }
  });
  return total + sign * term;
}
// all ways to give the shapes whole values from 1 up to their bound (stops at `limit` solutions)
function symSolve(eqs, shapes, bound, limit) {
  const found = [], vals = {};
  (function go() {
    if (found.length >= limit) return;
    let pickShape = null, fewest = 99;
    for (let i = 0; i < eqs.length; i++) {
      const open = eqs[i].shapes.filter(function (s) { return !(s in vals); });
      if (!open.length) { if (symValue(eqs[i].lhs, vals) !== eqs[i].rhs) return; }
      else if (open.length < fewest) { fewest = open.length; pickShape = open[0]; }
    }
    if (pickShape === null) { found.push(Object.assign({}, vals)); return; }
    for (let v = 1; v <= bound[pickShape]; v++) { vals[pickShape] = v; go(); }
    delete vals[pickShape];
  })();
  return found;
}

test('symbol-eq: the lines pin every shape to one value, and the stored answer is the value asked for', function () {
  sweep('symbol-eq', function (p, L) {
    const lines = p.q.split('\n').map(symTokens), askLine = lines.pop();
    assert.deepStrictEqual(askLine.slice(-2), ['=', '?']);
    const ask = askLine.slice(0, -2);
    const eqs = lines.map(function (tk) {
      assert.ok(tk.length >= 5 && tk[tk.length - 2] === '=' && typeof tk[tk.length - 1] === 'number', 'a line ends in "= number"');
      const lhs = tk.slice(0, -2);
      lhs.forEach(function (x, i) { assert.strictEqual(i % 2 === 1, x === '+' || x === MINUS || x === TIMES, 'values and operations take turns'); });
      return { lhs: lhs, rhs: tk[tk.length - 1], shapes: GLYPHS.filter(function (gl) { return lhs.indexOf(gl) >= 0; }) };
    });
    const shapes = GLYPHS.filter(function (gl) { return eqs.some(function (e) { return e.shapes.indexOf(gl) >= 0; }); });
    ask.forEach(function (x, i) { assert.ok(i % 2 === 1 ? x === '+' || x === TIMES : shapes.indexOf(x) >= 0, 'the question uses shapes from the lines'); });
    assert.ok(uniq(lines.map(String)), 'no line twice');
    // a shape in a line with no minus cannot exceed that line's total (everything is 1 or more)
    const bound = {};
    shapes.forEach(function (gl) {
      const free = eqs.filter(function (e) { return e.shapes.indexOf(gl) >= 0 && e.lhs.indexOf(MINUS) < 0; });
      assert.ok(free.length >= 1, gl + ' only appears in lines with a minus, so nothing caps it');
      bound[gl] = Math.min.apply(null, free.map(function (e) { return e.rhs; }));
    });
    const sols = symSolve(eqs, shapes, bound, 2);
    assert.strictEqual(sols.length, 1, 'exactly one set of values fits ' + p.q.replace(/\n/g, ' ; '));
    const vals = sols[0];
    assert.strictEqual(p.a, symValue(ask, vals), 'value asked for');
    assert.ok(isInt(p.a) && p.a >= 1 && !p.neg && MR.num.check(p, MR.num.canon(p)));
    // second opinion on the arithmetic: the exact evaluator from the math tests, on the displayed text
    const subst = function (tokens) { return tokens.map(function (tk) { return tk in vals ? vals[tk] : tk; }).join(' '); };
    eqs.forEach(function (e) { assert.ok(Q.eq(evalExpr(subst(e.lhs)), rat(BigInt(e.rhs))), subst(e.lhs) + ' = ' + e.rhs); });
    assert.ok(Q.eq(evalExpr(subst(ask)), rat(BigInt(p.a))));
    // what the drawing code gets (tokens + which glyph each letter wears) is the same puzzle as the text
    assert.deepStrictEqual(p.look.slice().sort(), [0, 1, 2, 3]);
    const draw = function (tokens) { return tokens.map(function (x) { return typeof x === 'number' ? x : x === '*' ? TIMES : x === '-' ? MINUS : /^[A-D]$/.test(x) ? GLYPHS[p.look[x.charCodeAt(0) - 65]] : x; }); };
    assert.deepStrictEqual(p.eqs.map(draw), lines, 'tokens match the text');
    assert.deepStrictEqual(draw(p.ask), ask);
    // every "shape = value" in the explanation is true
    p.steps.forEach(function (s) {
      assert.ok(typeof s === 'string' && s && !/undefined|NaN|\{\w+\}/.test(s), s);
      const re = /(?<![+\u2212\u00D7] )([\u25B2\u25CF\u25A0\u25C6]) = (\d+)/g;
      let mm;
      while ((mm = re.exec(s))) assert.strictEqual(vals[mm[1]], +mm[2], 'explanation "' + s + '"');
    });
    if (L <= 4) assert.ok(shapes.every(function (gl) { return vals[gl] <= 9; }), 'values up to 9 on the first levels');
    assert.ok(shapes.every(function (gl) { return vals[gl] <= 21; }));
  });
  const top = function (p) { return Math.max.apply(null, p.eqs.map(function (e) { return e[e.length - 1]; })); };
  rising('symbol-eq totals', [[1, largest('symbol-eq', 1, 300, top)], [4, largest('symbol-eq', 4, 300, top)], [9, largest('symbol-eq', 9, 300, top)], [60, largest('symbol-eq', 60, 300, top)]]);
});

// ── Make the target ─────────────────────────────────────────────────────
// What the round screen allows: pick two numbers and one of + − × ÷; minus is
// always larger minus smaller, division larger by smaller; the result has to be
// a whole number of 1 or more.
function tapResults(a, b) {
  const hi = Math.max(a, b), lo = Math.min(a, b), out = [hi + lo, hi * lo];
  if (hi - lo >= 1) out.push(hi - lo);
  if (hi % lo === 0) out.push(hi / lo);
  return out;
}
function canMake(nums, target) {
  const dead = new Set();
  return (function go(list) {
    if (list.length === 1) return list[0] === target;
    const key = list.slice().sort(function (x, y) { return x - y; }).join();
    if (dead.has(key)) return false;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const rest = list.filter(function (x, q) { return q !== i && q !== j; }), made = tapResults(list[i], list[j]);
      for (let o = 0; o < made.length; o++) if (go(rest.concat([made[o]]))) return true;
    }
    dead.add(key);
    return false;
  })(nums);
}

test('make-target: the target can be reached on the round screen, and the stored way works', function () {
  assert.ok(canMake([3, 4, 5, 6], 42) && !canMake([1, 1, 1], 7) && canMake([2, 8], 4) && !canMake([2, 2], 0));
  const count = ladder('make-target numbers');
  const ops = {};
  sweep('make-target', function (p, L) {
    assert.ok(p.nums.length >= 3 && p.nums.length <= 5 && p.nums.every(function (x) { return isInt(x) && x >= 1 && x <= 50; }), 'numbers ' + p.nums);
    assert.deepStrictEqual(p.nums, p.nums.slice().sort(function (x, y) { return x - y; }), 'shown in ascending order');
    assert.ok(isInt(p.target) && p.target >= 5 && p.target <= 500, 'target ' + p.target);
    assert.ok(p.nums.indexOf(p.target) < 0, 'the target is not already on the table');
    count.add(L, p.nums.length);
    // the stored solution, replayed with the numbers on the table
    const pool = p.nums.slice();
    assert.strictEqual(p.sol.length, p.nums.length - 1, 'every number is used once');
    p.sol.forEach(function (s) {
      [s[0], s[2]].forEach(function (v) { const at = pool.indexOf(v); assert.ok(at >= 0, v + ' is not on the table in step ' + s.join(' ')); pool.splice(at, 1); });
      const v = s[1] === '+' ? s[0] + s[2] : s[1] === '*' ? s[0] * s[2] : s[1] === '-' ? s[0] - s[2] : s[1] === '/' ? s[0] / s[2] : NaN;
      assert.ok(isInt(v) && v >= 1 && v === s[3], 'step ' + s.join(' '));
      assert.ok(tapResults(s[0], s[2]).indexOf(v) >= 0, 'the screen allows ' + s.join(' '));
      ops[s[1]] = 1;
      pool.push(v);
    });
    assert.deepStrictEqual(pool, [p.target], 'the stored way ends on the target');
    assert.ok(canMake(p.nums, p.target), p.nums + ' -> ' + p.target);
  });
  count.check();
  assert.deepStrictEqual(Object.keys(ops).sort(), ['*', '+', '-', '/']);
  // the stock puzzle (three numbers) must not slip in where the search for a fresh one is hardest
  const howMany = function (p) { return p.nums.length; };
  assert.deepStrictEqual([6, 9, 10].map(function (L) { return smallest('make-target', L, 3000, howMany); }), [4, 5, 5], 'fewest numbers at levels 6, 9, 10');
  const tgt = function (p) { return p.target; };
  rising('make-target target', [[1, largest('make-target', 1, 300, tgt)], [4, largest('make-target', 4, 300, tgt)], [9, largest('make-target', 9, 300, tgt)], [60, largest('make-target', 60, 300, tgt)]]);
});

// ── Grid logic ──────────────────────────────────────────────────────────
// counts the ways to finish the grid (up to `limit`), by plain backtracking on the cell with fewest options
function latinCount(n, givens, gt, limit) {
  const N = n * n, vals = givens.slice(), rowUsed = [], colUsed = [], above = [], below = [];
  let found = 0, first = null;
  for (let i = 0; i < n; i++) { rowUsed.push(0); colUsed.push(0); }
  for (let i = 0; i < N; i++) { above.push([]); below.push([]); }
  gt.forEach(function (pr) { below[pr[0]].push(pr[1]); above[pr[1]].push(pr[0]); });      // pr[0] holds the bigger digit
  for (let i = 0; i < N; i++) if (vals[i]) {
    const bit = 1 << vals[i];
    if ((rowUsed[Math.floor(i / n)] & bit) || (colUsed[i % n] & bit)) return { count: 0 };
    rowUsed[Math.floor(i / n)] |= bit; colUsed[i % n] |= bit;
  }
  for (let i = 0; i < N; i++) if (vals[i]) {
    if (below[i].some(function (j) { return vals[j] && vals[j] >= vals[i]; })) return { count: 0 };
  }
  function options(i) {
    const out = [];
    for (let v = 1; v <= n; v++) {
      if ((rowUsed[Math.floor(i / n)] | colUsed[i % n]) & (1 << v)) continue;
      if (below[i].some(function (j) { return vals[j] ? vals[j] >= v : v === 1; })) continue;
      if (above[i].some(function (j) { return vals[j] ? vals[j] <= v : v === n; })) continue;
      out.push(v);
    }
    return out;
  }
  (function go() {
    if (found >= limit) return;
    let best = -1, bestOpts = null;
    for (let i = 0; i < N; i++) {
      if (vals[i]) continue;
      const o = options(i);
      if (!o.length) return;
      if (!bestOpts || o.length < bestOpts.length) { best = i; bestOpts = o; if (o.length === 1) break; }
    }
    if (best < 0) { found++; if (!first) first = vals.slice(); return; }
    const r = Math.floor(best / n), c = best % n;
    for (let q = 0; q < bestOpts.length; q++) {
      const v = bestOpts[q];
      vals[best] = v; rowUsed[r] |= 1 << v; colUsed[c] |= 1 << v;
      go();
      vals[best] = 0; rowUsed[r] &= ~(1 << v); colUsed[c] &= ~(1 << v);
    }
  })();
  return { count: found, first: first };
}

test('grid-logic: the clues leave exactly one way to fill the grid, and it is the stored one', function () {
  assert.strictEqual(latinCount(2, [0, 0, 0, 0], [], 9).count, 2);
  assert.strictEqual(latinCount(2, [0, 0, 0, 0], [[0, 1]], 9).count, 1);
  assert.strictEqual(latinCount(3, [0, 0, 0, 0, 0, 0, 0, 0, 0], [], 99).count, 12);
  assert.strictEqual(latinCount(4, new Array(16).fill(0), [], 999).count, 576);
  const size = ladder('grid-logic size');
  let withSigns = 0;
  sweep('grid-logic', function (p, L) {
    const n = p.n, N = n * n;
    assert.ok(n >= 4 && n <= 6);
    size.add(L, n);
    assert.ok(p.sol.length === N && p.givens.length === N);
    assert.ok(p.sol.every(function (v) { return isInt(v) && v >= 1 && v <= n; }));
    for (let i = 0; i < n; i++) {
      assert.strictEqual(new Set(p.sol.slice(i * n, i * n + n)).size, n, 'row ' + i + ' of the solution');
      assert.strictEqual(new Set(p.sol.filter(function (v, q) { return q % n === i; })).size, n, 'column ' + i + ' of the solution');
    }
    p.givens.forEach(function (v, i) { assert.ok(v === 0 || v === p.sol[i], 'given ' + v + ' at cell ' + i); });
    assert.ok(p.givens.some(function (v) { return v === 0; }), 'something to fill in');
    assert.ok(uniq(p.gt.map(function (pr) { return Math.min(pr[0], pr[1]) + '-' + Math.max(pr[0], pr[1]); })), 'one sign per pair of cells');
    p.gt.forEach(function (pr) {
      const lo = Math.min(pr[0], pr[1]), hi = Math.max(pr[0], pr[1]);
      assert.ok(isInt(lo) && lo >= 0 && hi < N && (hi - lo === n || (hi - lo === 1 && hi % n !== 0)), 'sign between neighbours: ' + pr);
      assert.ok(p.sol[pr[0]] > p.sol[pr[1]], 'the sign points at the smaller digit');
    });
    if (p.gt.length) withSigns++;
    const res = latinCount(n, p.givens, p.gt, 2);
    assert.strictEqual(res.count, 1, res.count ? 'more than one way to finish the grid' : 'no way to finish the grid');
    assert.deepStrictEqual(res.first, p.sol, 'the one completion is the stored solution');
  }, 100, 8);
  size.check();
  assert.ok(withSigns > 100, 'puzzles with > signs: ' + withSigns);
});
