/* Every math generator, across levels 1–60 (+ far-out levels), many seeds each.
 * Answers are re-derived independently of the generator:
 *   - skills flagged `expr` have their displayed prompt parsed and evaluated
 *     with exact rational arithmetic;
 *   - the rest carry raw operands in `meta`, recomputed here with separate formulas.
 * The canonical answer string must be accepted by the app's own checker and be
 * typeable on the keys the numpad will show. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp, evalExpr, rat, ratFromNumber, R, gcd, LEVELS } = require('./helpers');

const MR = loadApp();
const big = BigInt;

function ansRat(p) {
  const f = p.fmt || 'int';
  if (f === 'frac') return rat(big(p.a[0]), big(p.a[1]));
  return ratFromNumber(p.a);
}

// independent recomputation for meta-carrying problems; each returns nothing and asserts
const META = {
  missing: function (p, a, target) { assert.strictEqual(p.a, target - a); },
  divrem: function (p, n, d) {
    assert.deepStrictEqual(Array.from(p.a), [Math.trunc(n / d), n % d]);
    assert.ok(p.a[1] >= 0 && p.a[1] < d);
  },
  solve: function (p) {
    const sides = p.q.split('=');
    assert.strictEqual(sides.length, 2, 'one equals sign');
    const lhs = evalExpr(sides[0].replace('?', '(' + String(p.a).replace('-', '\u2212') + ')'));
    assert.ok(R.eq(lhs, evalExpr(sides[1])), p.q + ' with ? = ' + p.a);
    assert.strictEqual((p.q.match(/\?/g) || []).length, 1);
  },
  simplify: function (p, n, d) {
    const k = Number(gcd(big(n), big(d)));
    assert.deepStrictEqual(Array.from(p.a), [n / k, d / k]);
    assert.ok(k > 1, 'fraction to simplify must be reducible');
  },
  fracop: function (p, op, n1, d1, n2, d2) {
    const a = rat(big(n1), big(d1)), b = rat(big(n2), big(d2));
    const v = op === '+' ? R.add(a, b) : op === '-' ? R.sub(a, b) : op === '*' ? R.mul(a, b) : R.div(a, b);
    assert.ok(v.n >= 0n, 'non-negative result');
    assert.deepStrictEqual([big(p.a[0]), big(p.a[1])], [v.n, v.d], 'answer in lowest terms');
  },
  fracof: function (p, n, d, N) { assert.strictEqual(p.a * d, N * n); assert.ok(Number.isInteger(p.a)); },
  fraccmp: function (p, n1, d1, n2, d2) {
    const c = R.cmp(rat(big(n1), big(d1)), rat(big(n2), big(d2)));
    assert.notStrictEqual(c, 0, 'never equal');
    assert.strictEqual(p.a, c > 0 ? 0 : 1);
  }
};

// ── techniques ──────────────────────────────────────────────────────────
function digitSum(n) { return String(n).split('').reduce(function (t, c) { return t + Number(c); }, 0); }
Object.assign(META, {
  sq: function (p, n) {
    assert.ok(R.eq(evalExpr(p.q.replace('\u00B2', '')), rat(big(n))), 'prompt shows the number being squared');
    assert.strictEqual(big(p.a), big(n) * big(n));
  },
  divis: function (p, n, d) {
    assert.ok(n > 0 && d > 1);
    assert.strictEqual(p.a, big(n) % big(d) === 0n ? 0 : 1);
    assert.ok(p.q.indexOf(MR.fmt(n)) >= 0 && p.q.indexOf(' ' + d + '?') >= 0, 'prompt shows both numbers');
  },
  dsum: function (p, n) { assert.strictEqual(p.a, digitSum(n)); },
  droot: function (p, n) {
    let v = n;
    while (v > 9) v = digitSum(v);
    assert.strictEqual(p.a, v);
    assert.ok(Number.isSafeInteger(n) && n > 0);
  },
  sqrt: function (p, n) { assert.strictEqual(p.a * p.a, n); assert.ok(p.a > 0); },
  cbrt: function (p, n) { assert.strictEqual(p.a * p.a * p.a, n); assert.ok(p.a > 0); },
  sqrtnear: function (p, n) {
    // unambiguous: n lies strictly inside (a - 0.4)^2 .. (a + 0.4)^2 and is not a perfect square
    assert.ok(n > (p.a - 0.4) * (p.a - 0.4) && n < (p.a + 0.4) * (p.a + 0.4), 'root of ' + n + ' is clearly nearest ' + p.a);
    assert.notStrictEqual(p.a * p.a, n);
  },
  pow: function (p, b, e) {
    assert.strictEqual(big(p.a), big(b) ** big(e));
    assert.ok(Number.isSafeInteger(p.a));
  }
});

// ── real life ───────────────────────────────────────────────────────────
function near(a, b, msg) { assert.ok(Math.abs(a - b) < 1e-6, (msg || 'value') + ': expected ' + b + ', got ' + a); }
function whole(x, msg) { assert.ok(Math.abs(x - Math.round(x)) < 1e-9, (msg || 'value') + ' should be whole, got ' + x); }
function chain(n, pcts) { let v = rat(big(n)); pcts.forEach(function (q) { v = R.mul(v, rat(big(100 + q), 100n)); }); return v; }

const FACTOR = {
  'km>m': [1000, 1], 'm>cm': [100, 1], 'kg>g': [1000, 1], 'L>ml': [1000, 1], 'cm>mm': [10, 1],
  'h>min': [60, 1], 'min>s': [60, 1], 'days>h': [24, 1], 'weeks>days': [7, 1],
  'km/h>m/s': [5, 18], 'm\u00B2>cm\u00B2': [10000, 1], 'L>cm\u00B3': [1000, 1]
};
Object.keys(FACTOR).forEach(function (k) {
  const ab = k.split('>');
  if (!FACTOR[ab[1] + '>' + ab[0]]) FACTOR[ab[1] + '>' + ab[0]] = [FACTOR[k][1], FACTOR[k][0]];
});

Object.assign(META, {
  pct: function (p, pc, n) { assert.ok(R.eq(ansRat(p), rat(big(pc) * big(n), 100n)), pc + '% of ' + n); },
  pctseq: function (p, n, pcts) { assert.ok(R.eq(ansRat(p), chain(n, pcts))); assert.ok(p.a > 0); },
  pctdelta: function (p, a, b) {
    assert.ok(R.eq(rat(big(p.a)), rat(big(Math.abs(b - a)) * 100n, big(a))));
    assert.ok(p.a > 0 && a !== b && b > 0, 'a real change to a positive number');
  },
  pctrev: function (p, x, pc) { assert.ok(R.eq(chain(p.a, [pc]), ratFromNumber(x))); },
  tip: function (p, bill, pc, people, kind) {
    const tipC = bill * pc / 100, cents = kind === 'tip' ? tipC : (bill + tipC) / people;
    whole(cents, 'amount in cents');
    near(p.a * 100, cents, 'cents');
    assert.ok(cents > 0);
    assert.ok(kind === 'each' || people === 1);
  },
  price: function (p, cents, pcts) {
    const v = R.num(chain(cents, pcts));
    whole(v, 'price in cents'); near(p.a * 100, v, 'cents');
  },
  change: function (p, paid, items) {
    const total = items.reduce(function (t, c) { return t + c; }, 0);
    assert.ok(paid > total, 'paid more than the total');
    near(p.a * 100, paid - total, 'cents');
  },
  tadd: function (p, start, delta) {
    assert.strictEqual(p.a, (((start + delta) % 1440) + 1440) % 1440);
    assert.strictEqual(p.fmt, 'time');
  },
  tdiff: function (p, start, end) { assert.strictEqual(p.a, end - start); assert.ok(end > start && end < 1440); },
  durmin: function (p, hh, mm) { assert.strictEqual(p.a, hh * 60 + mm); },
  conv: function (p) {
    const mm = /^(.+) (\S+) = \? (\S+)$/.exec(p.q);
    assert.ok(mm, 'conversion prompt has the expected shape');
    const v = R.num(evalExpr(mm[1])), from = mm[2], to = mm[3];
    let want;
    if (from === '\u00B0C' && to === '\u00B0F') want = v * 9 / 5 + 32;
    else if (from === '\u00B0F' && to === '\u00B0C') want = (v - 32) * 5 / 9;
    else {
      const fct = FACTOR[from + '>' + to];
      assert.ok(fct, 'known unit pair ' + from + ' > ' + to);
      want = v * fct[0] / fct[1];
    }
    near(p.a, want, from + ' to ' + to);
    assert.strictEqual(p.unit, ' ' + to);
  },
  est: function (p, exact) {
    assert.ok(Array.isArray(p.vals) && p.vals.length === p.options.length);
    const pc = /^(\d+)% of (.+)$/.exec(p.q);
    const fromPrompt = pc ? Number(pc[1]) * R.num(evalExpr(pc[2])) / 100 : R.num(evalExpr(p.q));
    assert.ok(Math.abs(fromPrompt - exact) <= 1e-9 * Math.abs(exact), 'exact value matches the prompt');
    const gap = Math.abs(p.vals[p.a] - exact);
    p.vals.forEach(function (v, i) {
      assert.strictEqual(MR.fmt(v), p.options[i]);
      if (i !== p.a) assert.ok(Math.abs(v - exact) > gap * 2, 'option ' + v + ' is not clearly further from ' + exact + ' than ' + p.vals[p.a]);
    });
    assert.ok(gap <= Math.abs(exact) * 0.06, 'the right option is within 6% of the exact value');
  },
  deal: function (p, q1, c1, q2, c2) {
    assert.ok(q1 > 0 && q2 > 0 && c1 > 0 && c2 > 0);
    const c = R.cmp(rat(big(c1), big(q1)), rat(big(c2), big(q2)));
    assert.notStrictEqual(c, 0, 'never a tie');
    assert.strictEqual(p.a, c < 0 ? 0 : 1);
  },
  avg: function (p, list) {
    const total = list.reduce(function (t, c) { return t + c; }, 0);
    assert.strictEqual(p.a * list.length, total);
    list.forEach(function (v) { assert.ok(v > 0); });
  },
  prop: function (p, a, b, c) { near(p.a, b / a * c, 'proportion'); assert.ok(p.a > 0); },
  share: function (p, n, parts) {
    const total = parts.reduce(function (t, c) { return t + c; }, 0);
    assert.strictEqual(p.a * total, n * Math.max.apply(null, parts));
  },
  dist: function (p, speed, mins) { assert.strictEqual(p.a * 60, speed * mins); },
  mins: function (p, dist, speed) { assert.strictEqual(p.a * speed, dist * 60); },
  speed: function (p, dist, mins) { assert.strictEqual(p.a * mins, dist * 60); },
  fuel: function (p, c, d) { near(p.a * 100, c * d, 'litres'); },
  simple: function (p, P, r, y, kind) { assert.strictEqual(p.a * 100, (kind === 't' ? P * 100 : 0) + P * r * y); },
  compound: function (p, P, r, years) {
    let v = rat(big(P));
    for (let i = 0; i < years; i++) v = R.mul(v, rat(big(100 + r), 100n));
    assert.ok(R.eq(rat(big(p.a)), v));
  },
  rule72: function (p, r) { assert.strictEqual(p.a * r, 72); },
  wdoff: function (p, start, n) { assert.strictEqual(p.a, (start + n) % 7); assert.strictEqual(p.options.length, 7); },
  wddate: function (p, y, mo, d) {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    assert.strictEqual(dt.getUTCMonth(), mo - 1, 'a real calendar date');
    assert.strictEqual(p.a, (dt.getUTCDay() + 6) % 7);          // options start on Monday
    assert.strictEqual(p.options[0], 'Monday');
  }
});
module.exports.META = META;

function checkSteps(p) {
  if (p.steps == null) return;
  assert.ok(Array.isArray(p.steps), 'steps is an array');
  p.steps.forEach(function (line) {
    assert.strictEqual(typeof line, 'string');
    const parts = line.split(' = ');
    if (parts.length < 2) return;
    let vals;
    try { vals = parts.map(evalExpr); } catch (e) { return; }      // prose or arrows: not checkable
    for (let i = 1; i < vals.length; i++) assert.ok(R.eq(vals[0], vals[i]), 'worked step is false: "' + line + '"');
  });
}

function checkNumeric(skill, p) {
  assert.ok(typeof p.q === 'string' && p.q.length > 0 || typeof skill.renderQ === 'function', 'has a prompt');
  const f = p.fmt || 'int';
  if (f === 'int') assert.ok(Number.isSafeInteger(p.a), 'integer answer, got ' + p.a);
  if (f === 'dec') {
    assert.ok(Number.isFinite(p.a), 'finite answer');
    const dp = p.dp == null ? 2 : p.dp;
    assert.ok(Math.abs(p.a * 10 ** dp - Math.round(p.a * 10 ** dp)) < 1e-6, 'answer has at most ' + dp + ' decimals: ' + p.a);
  }
  if (f === 'frac') {
    assert.ok(Number.isSafeInteger(p.a[0]) && Number.isSafeInteger(p.a[1]) && p.a[1] > 0);
    assert.strictEqual(Number(gcd(big(p.a[0]), big(p.a[1]))), p.a[0] === 0 ? p.a[1] : 1, 'canonical fraction is reduced');
  }
  if (f === 'time') assert.ok(Number.isInteger(p.a) && p.a >= 0 && p.a < 1440, 'time in range');
  if (f === 'qr') assert.ok(Number.isSafeInteger(p.a[0]) && Number.isSafeInteger(p.a[1]) && p.a[1] >= 0);
  if ((f === 'int' || f === 'dec') && p.a < 0) assert.ok(p.neg, 'negative answer needs the minus key');
  if (f === 'frac' && p.a[0] < 0) assert.ok(p.neg, 'negative answer needs the minus key');

  const canon = MR.num.canon(p);
  assert.ok(MR.num.check(p, canon), 'checker accepts the canonical answer "' + canon + '"');
  assert.ok(!MR.num.check(p, MR.num.wrong(p)), 'checker rejects a wrong answer');
  assert.ok(!MR.num.check(p, ''), 'checker rejects empty input');
  const extra = MR.num.keys(p);
  assert.ok(extra.length <= 2, 'at most two extra keys');
  const keys = new Set('0123456789'.split('').concat(extra));
  for (const ch of canon) assert.ok(keys.has(ch), 'key "' + ch + '" is on the pad for ' + canon);
  assert.ok(canon.length <= 18, 'answer fits the input box');
  assert.ok(typeof MR.num.show(p) === 'string' && MR.num.show(p).length > 0);
}

function checkChoice(skill, p) {
  assert.ok(Array.isArray(p.options) && p.options.length >= 2 && p.options.length <= 7, 'has 2–7 options');
  assert.ok(Number.isInteger(p.a) && p.a >= 0 && p.a < p.options.length, 'answer index in range');
  if (!skill.renderOpt) {
    const labels = p.options.map(String);
    assert.strictEqual(new Set(labels).size, labels.length, 'options are distinct: ' + labels.join(' | '));
  }
  assert.ok(p.q != null || typeof skill.renderQ === 'function', 'has a prompt');
}

function verify(skill, p) {
  if (skill.expr) {
    const v = evalExpr(p.q);
    assert.ok(R.eq(v, ansRat(p)), 'prompt evaluates to ' + R.num(v) + ' but answer is ' + JSON.stringify(p.a));
  } else {
    assert.ok(Array.isArray(p.meta) && META[p.meta[0]], 'skill ' + skill.id + ' needs expr or a known meta (got ' + JSON.stringify(p.meta) + ')');
    META[p.meta[0]].apply(null, [p].concat(p.meta.slice(1)));
  }
}

const mathSkills = MR.skillList.filter(function (s) { return s.domain === 'math' && (s.engine === 'numeric' || s.engine === 'choice'); });

test('math skills are registered', function () {
  assert.ok(mathSkills.length >= 20, 'expected many math skills, got ' + mathSkills.length);
});

mathSkills.forEach(function (skill) {
  test('math: ' + skill.id, function () {
    LEVELS.forEach(function (L) {
      const round = MR.roundOf(skill, L);
      assert.ok(Number.isInteger(round.n) && round.n >= 1 && round.n <= 60, 'round size at level ' + L);
      assert.ok(Number.isFinite(round.target) && round.target > 0.5 && round.target < 600, 'time target at level ' + L + ': ' + round.target);
      const seeds = L <= 12 ? 120 : 30;
      for (let seed = 1; seed <= seeds; seed++) {
        let p;
        try {
          p = skill.gen(L, MR.rng(seed * 7919 + L));
          if (skill.engine === 'choice') checkChoice(skill, p); else checkNumeric(skill, p);
          verify(skill, p);
          checkSteps(p);
        } catch (e) {
          e.message = skill.id + ' L' + L + ' seed ' + seed + ' :: ' + (p ? JSON.stringify(p.q) + ' -> ' + JSON.stringify(p.a) : 'gen threw') + ' :: ' + e.message;
          throw e;
        }
      }
    });
  });
});

test('mixed review draws valid skills at sensible levels', function () {
  const boss = MR.skills['boss-math'];
  assert.ok(boss, 'boss-math exists');
  [1, 5, 20, 100].forEach(function (L) {
    const items = boss.gen(L, MR.rng(L));
    assert.strictEqual(items.length, MR.roundOf(boss, L).n);
    items.forEach(function (it) {
      const s = MR.skills[it.id];
      assert.ok(s && s.domain === 'math' && s.id !== 'boss-math');
      assert.ok(Number.isInteger(it.lv) && it.lv >= 1);
      assert.ok(MR.levels.unlocked(s), it.id + ' is unlocked');
    });
    assert.ok(boss.pace(L) > 0.3 && boss.pace(L) <= 1.2);
  });
});

test('every lesson a skill points at exists', function () {
  MR.skillList.forEach(function (s) {
    if (s.lesson) assert.ok(MR.lessons[s.lesson], s.id + ' -> lesson "' + s.lesson + '"');
    if (s.unlock) assert.ok(MR.skills[s.unlock.skill], s.id + ' unlocks after unknown skill ' + s.unlock.skill);
  });
  MR.lessonList.forEach(function (l) {
    assert.ok(l.title && Array.isArray(l.body) && l.body.length, l.id);
  });
});

test('generators are deterministic for a given seed', function () {
  mathSkills.forEach(function (skill) {
    const a = JSON.stringify(skill.gen(7, MR.rng(4242))), b = JSON.stringify(skill.gen(7, MR.rng(4242)));
    assert.strictEqual(a, b, skill.id);
  });
});

test('difficulty actually grows: later levels produce longer answers on average', function () {
  ['add-big', 'sub-big', 'mul-2x1', 'mul-2x2', 'div-short'].forEach(function (id) {
    const skill = MR.skills[id];
    if (!skill) return;
    function avgLen(L) {
      let t = 0;
      for (let s = 1; s <= 60; s++) t += String(skill.gen(L, MR.rng(s)).q).length;
      return t / 60;
    }
    assert.ok(avgLen(12) > avgLen(1), id + ' should get harder');
  });
});
