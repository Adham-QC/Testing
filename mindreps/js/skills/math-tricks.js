/* MindReps — mental math: techniques. Each skill drills one shortcut and has a
 * lesson card (content/lessons.js). Same contract as math-basic.js. */
(function (g) {
  'use strict';
  var MR = g.MR, m = MR.m, f = MR.fmt, T = MR.TIMES, D = MR.DIV, M = MR.MINUS;
  var K = MR.kit, def = K.def, un = K.un, grow = K.grow;

  var SUP = { '0': '\u2070', '1': '\u00B9', '2': '\u00B2', '3': '\u00B3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079' };
  K.sup = function (n) { return String(n).split('').map(function (c) { return SUP[c]; }).join(''); };
  function eq(l, r) { return l + ' = ' + f(r); }
  function x(a, b) { return f(a) + ' ' + T + ' ' + f(b); }

  // ── Round and adjust ───────────────────────────────────────────────────
  def('add-comp', {
    group: 'tricks', name: 'Round and adjust', desc: '298 is just 300 minus 2', icon: '\u2248+', expr: true,
    unlock: un('add-2d', 4), lesson: 'round-adjust',
    time: function (L) { return [5, 6, 6, 8][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var a, round, delta, sub = false;
      if (L <= 1) { a = r.int(13, 68); round = r.int(2, 3) * 10; delta = r.int(1, 2); }
      else if (L === 2) { a = r.int(15, 400); round = r.int(1, 3) * 100; delta = r.int(1, 3); }
      else if (L === 3) { sub = true; round = r.chance(0.5) ? r.int(2, 4) * 10 : r.int(1, 2) * 100; delta = r.int(1, 2); a = round + r.int(12, 99); }
      else if (L === 4) { round = r.int(2, 8) * 100; delta = r.int(1, 4); a = r.int(125, 899); sub = r.chance(0.4); }
      else {
        var k = 3 + grow(L, 5, 2, 5);
        round = r.int(2, 9) * Math.pow(10, k); delta = r.int(1, L >= 8 ? 25 : 9);
        a = m.nd(r, k + 1); sub = r.chance(0.5);
      }
      var b = round - delta;
      if (sub && a <= b) a = b + r.int(11, 99);
      var mid = sub ? a - round : a + round, ans = sub ? a - b : a + b;
      return {
        q: f(a) + (sub ? ' ' + M + ' ' : ' + ') + f(b), a: ans,
        steps: [eq(f(a) + (sub ? ' ' + M + ' ' : ' + ') + f(round), mid), eq(f(mid) + (sub ? ' + ' : ' ' + M + ' ') + delta, ans)]
      };
    }
  });

  def('sub-addup', {
    group: 'tricks', name: 'Subtract by counting up', desc: 'Close numbers? Count the gap instead', icon: '\u2191' + M, expr: true,
    unlock: un('sub-2d', 4), lesson: 'count-up',
    time: function (L) { return [4.5, 5, 7, 9][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { a = r.int(31, 99); b = a - r.int(2, 9); }
      else if (L === 2) { a = 100 + r.int(1, 25); b = 100 - r.int(2, 25); }
      else if (L === 3) { a = r.pick([1000, 1000, 500, 2000]); b = r.int(Math.floor(a / 10) + 1, a - 11); if (b % 10 === 0) b += r.int(1, 9); }
      else if (L === 4) { a = r.int(300, 999); b = a - r.int(60, 250); }
      else {
        var k = 4 + grow(L, 5, 2, 5);
        if (r.chance(0.5)) { a = r.int(1, 9) * Math.pow(10, k - 1); b = r.int(Math.floor(a / 10) + 1, a - 11); }
        else { a = m.nd(r, k); b = a - r.int(Math.pow(10, k - 3), Math.pow(10, k - 2) * 3); }
        if (b % 10 === 0) b += r.int(1, 9);
      }
      return { q: f(a) + ' ' + M + ' ' + f(b), a: a - b, steps: K.stepsCountUp(b, a) };
    }
  });

  // ── Multiplying by friendly numbers ────────────────────────────────────
  def('x5', {
    group: 'tricks', name: '\u00D75, \u00D725, \u00D750', desc: 'Halve it and shift: 5 is half of 10', icon: T + '5', expr: true,
    unlock: un('mul-tables', 3), lesson: 'x5',
    time: function (L) { return [4, 5, 6, 6, 8, 7][Math.min(L, 6) - 1] + grow(L, 7, 1, 20) * 1.5; },
    gen: function (L, r) {
      var a, k, v = L <= 6 ? L : r.int(2, 7);
      var d = L <= 6 ? 2 : Math.min(6, 3 + grow(L, 7, 3, 3));
      if (v === 1) { a = r.int(6, 49) * 2; k = 5; }
      else if (v === 2) { a = m.nd(r, d); k = 5; }
      else if (v === 3) { if (r.chance(0.5)) { a = m.nd(r, d); k = 50; } else { a = m.nd(r, d + 1); k = 5; } }
      else if (v === 4) { a = r.int(3, 24) * 4; k = 25; }
      else if (v === 5) { a = m.nd(r, d); k = 25; }
      else if (v === 6) {
        k = r.pick([5, 5, 25]); a = m.nd(r, d + (k === 5 ? 1 : 0));
        return { q: f(a * k) + ' ' + D + ' ' + k, a: a, steps: k === 5 ? [eq(x(a * k, 2), a * 10), eq(f(a * 10) + ' ' + D + ' 10', a)] : [eq(x(a * k, 4), a * 100), eq(f(a * 100) + ' ' + D + ' 100', a)] };
      }
      else { a = r.int(2, 60) * 8; k = 125; }
      if (a % 10 === 0) a += r.pick([2, 4, 6, 8]);
      var steps;
      if (k === 5) steps = a % 2 === 0 ? [eq(f(a) + ' ' + D + ' 2', a / 2), eq(x(a / 2, 10), a * 5)] : [eq(x(a, 10), a * 10), eq(f(a * 10) + ' ' + D + ' 2', a * 5)];
      else if (k === 50) steps = [eq(x(a, 100), a * 100), eq(f(a * 100) + ' ' + D + ' 2', a * 50)];
      else if (k === 25) steps = [eq(x(a, 100), a * 100), eq(f(a * 100) + ' ' + D + ' 4', a * 25)];
      else steps = [eq(x(a, 1000), a * 1000), eq(f(a * 1000) + ' ' + D + ' 8', a * 125)];
      return { q: x(a, k), a: a * k, steps: steps };
    }
  });

  def('x9-x11', {
    group: 'tricks', name: '\u00D79, \u00D711, \u00D799, \u00D7101', desc: 'Multiply by the round neighbour, then fix it', icon: T + '11', expr: true,
    unlock: un('mul-2x1', 2), lesson: 'x9-x11',
    time: function (L) { return [5, 5, 6, 7, 9][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var a, k;
      if (L <= 1) { a = r.int(12, 99); k = 9; }
      else if (L === 2) { a = r.int(12, 99); k = 11; }
      else if (L === 3) { a = r.int(12, 99); k = 99; }
      else if (L === 4) { if (r.chance(0.5)) { a = r.int(12, 99); k = 101; } else { a = r.int(101, 999); k = 11; } }
      else if (L === 5) { a = r.int(101, 999); k = r.pick([9, 99]); }
      else { a = m.nd(r, Math.min(6, 2 + grow(L, 6, 2, 4))); k = r.pick([9, 11, 99, 101, 999, 1001]); }
      if (a % 10 === 0) a += r.int(1, 9);
      var round = k % 10 === 9 ? k + 1 : k - 1, up = k % 10 === 9;
      return {
        q: x(a, k), a: a * k,
        steps: [eq(x(a, round), a * round), eq(f(a * round) + (up ? ' ' + M + ' ' : ' + ') + f(a), a * k)]
      };
    }
  });

  def('x12-x15', {
    group: 'tricks', name: '\u00D712, \u00D715, \u00D719, \u00D721', desc: 'Split the multiplier into easy parts', icon: T + '15', expr: true,
    unlock: un('mul-2x1', 3), lesson: 'split-mult',
    time: function (L) { return [6, 6, 7, 8, 9][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2; },
    gen: function (L, r) {
      var a, k;
      if (L <= 1) { a = r.int(11, 30); k = 12; }
      else if (L === 2) { a = r.int(6, 30) * 2; k = 15; }
      else if (L === 3) { a = r.int(12, 99); k = r.pick([12, 15]); }
      else if (L === 4) { a = r.int(12, 99); k = r.pick([19, 21]); }
      else if (L === 5) { a = r.int(12, 99); k = r.pick([18, 22, 29, 31]); }
      else { a = m.nd(r, Math.min(5, 2 + grow(L, 6, 3, 3))); k = r.pick([12, 15, 19, 21, 29, 31, 49, 51, 98, 102]); }
      if (a % 10 === 0) a += r.int(1, 9);
      var steps;
      if (k === 15) steps = [eq(x(a, 10), a * 10), eq(x(a, 5), a * 5), eq(f(a * 10) + ' + ' + f(a * 5), a * 15)];
      else {
        var round = Math.round(k / 10) * 10, e = k - round;
        steps = [eq(x(a, round), a * round), eq(x(a, Math.abs(e)), a * Math.abs(e)), eq(f(a * round) + (e > 0 ? ' + ' : ' ' + M + ' ') + f(a * Math.abs(e)), a * k)];
      }
      return { q: x(a, k), a: a * k, steps: steps };
    }
  });

  def('double-halve', {
    group: 'tricks', name: 'Doubling and halving', desc: '\u00D74 is double-double; 16 \u00D7 35 is 8 \u00D7 70', icon: '2' + T,
    expr: true, lesson: 'double-halve',
    time: function (L) { return [3.5, 4, 5, 7, 8][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var a, b, v = L <= 5 ? L : r.int(3, 6);
      var big = L > 5 ? Math.min(3, grow(L, 6, 3, 3)) : 0;
      if (v === 1) { a = r.int(1, 4) * 10 + r.int(1, 4); return { q: x(a, 2), a: a * 2 }; }
      if (v === 2) {
        if (r.chance(0.5)) { a = r.int(15, 99); return { q: x(a, 2), a: a * 2 }; }
        a = r.int(12, 49) * 2; return { q: f(a) + ' ' + D + ' 2', a: a / 2 };
      }
      if (v === 3) {
        if (r.chance(0.6)) { a = m.nd(r, 2 + big); return { q: x(a, 4), a: a * 4, steps: [eq(x(a, 2), a * 2), eq(x(a * 2, 2), a * 4)] }; }
        a = r.int(51, 499) * 2; return { q: f(a) + ' ' + D + ' 2', a: a / 2 };
      }
      if (v === 4) {
        if (r.chance(0.5)) { a = m.nd(r, 2 + big); return { q: x(a, 8), a: a * 8, steps: [eq(x(a, 2), a * 2), eq(x(a * 2, 2), a * 4), eq(x(a * 4, 2), a * 8)] }; }
        a = m.nd(r, 2 + big); return { q: f(a * 4) + ' ' + D + ' 4', a: a, steps: [eq(f(a * 4) + ' ' + D + ' 2', a * 2), eq(f(a * 2) + ' ' + D + ' 2', a)] };
      }
      if (v === 5) {
        a = r.pick([12, 14, 16, 18, 22, 24, 26, 28]); b = r.pick([15, 25, 35, 45, 55]);
        return { q: x(a, b), a: a * b, steps: [eq(f(a) + ' ' + D + ' 2', a / 2), eq(x(b, 2), b * 2), eq(x(a / 2, b * 2), a * b)] };
      }
      a = r.int(3, 30) * 4; b = r.pick([25, 75, 125, 35, 45]);
      return { q: x(a, b), a: a * b, steps: [eq(f(a) + ' ' + D + ' 2', a / 2), eq(x(b, 2), b * 2), eq(x(a / 2, b * 2), a * b)] };
    }
  });

  // ── Squares ────────────────────────────────────────────────────────────
  function sqSteps(n, base) {
    var d = n - base;
    if (!d) return null;
    return [eq(x(base, n + d), base * (n + d)), eq(x(Math.abs(d), Math.abs(d)), d * d), eq(f(base * (n + d)) + ' + ' + f(d * d), n * n)];
  }

  def('sq-5', {
    group: 'tricks', name: 'Squares ending in 5', desc: '35\u00B2: 3 \u00D7 4 = 12, then stick 25 on the end', icon: '5\u00B2',
    unlock: un('mul-tables', 4), lesson: 'sq-5',
    time: function (L) { return [4, 6, 9][Math.min(L, 3) - 1] + grow(L, 4, 1, 20) * 3; },
    gen: function (L, r) {
      var k = L <= 1 ? r.int(1, 9) : L === 2 ? r.int(10, 19) : L === 3 ? r.int(20, 99) : r.int(100, Math.min(9999, 100 * Math.pow(2, L - 3)));
      var n = k * 10 + 5;
      return { q: f(n) + '\u00B2', a: n * n, steps: [eq(x(k, k + 1), k * (k + 1)), f(k * (k + 1)) + ' | 25 \u2192 ' + f(n * n)], meta: ['sq', n] };
    }
  });

  def('sq-near', {
    group: 'tricks', name: 'Squares near 50 and 100', desc: '47\u00B2 and 104\u00B2 in a couple of seconds', icon: '\u224850\u00B2',
    unlock: un('sq-5', 2), lesson: 'sq-near',
    time: function (L) { return [7, 7, 9, 11][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 2; },
    gen: function (L, r) {
      var base, d;
      if (L <= 1) { base = 50; d = r.int(1, 9) * (r.chance(0.5) ? 1 : -1); }
      else if (L === 2) { base = 100; d = r.int(1, 9) * (r.chance(0.5) ? 1 : -1); }
      else if (L === 3) { base = r.pick([50, 100]); d = r.int(10, base === 50 ? 19 : 15) * (r.chance(0.5) ? 1 : -1); }
      else if (L === 4) { base = r.pick([500, 1000]); d = r.int(1, 10) * (r.chance(0.5) ? 1 : -1); }
      else { base = r.int(2, 9 + grow(L, 5, 1, 90)) * 100; d = r.int(1, Math.min(49, 9 + grow(L, 5, 2, 40))) * (r.chance(0.5) ? 1 : -1); }
      var n = base + d;
      return { q: f(n) + '\u00B2', a: n * n, steps: sqSteps(n, base), meta: ['sq', n] };
    }
  });

  def('sq-2d', {
    group: 'tricks', name: 'Any two-digit square', desc: 'Slide to the nearest ten, multiply, add the square of the gap', icon: 'n\u00B2',
    unlock: un('sq-near', 2), lesson: 'sq-any',
    time: function (L) { return [5, 9, 11, 13][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 3; },
    gen: function (L, r) {
      var n = L <= 1 ? r.int(11, 20) : L === 2 ? r.int(21, 40) : L === 3 ? r.int(41, 99) : L === 4 ? r.int(101, 130) : r.int(131, Math.min(2000, 130 + 60 * (L - 4)));
      if (n % 10 === 0) n += r.int(1, 9);
      var base = Math.round(n / 10) * 10;
      if (n > 100) base = Math.abs(n - Math.round(n / 100) * 100) <= 12 ? Math.round(n / 100) * 100 : base;
      return { q: f(n) + '\u00B2', a: n * n, steps: sqSteps(n, base), meta: ['sq', n] };
    }
  });

  // ── Products with structure ────────────────────────────────────────────
  def('near-100', {
    group: 'tricks', name: 'Products near 100', desc: '97 \u00D7 96 without the long way round', icon: '97' + T, expr: true,
    unlock: un('mul-2x1', 3), lesson: 'near-100',
    time: function (L) { return [8, 8, 10, 13, 13][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2; },
    gen: function (L, r) {
      var base = 100, da, db;
      function off(lo, hi, sign) { return r.int(lo, hi) * sign; }
      if (L <= 1) { da = off(1, 9, -1); db = off(1, 9, -1); }
      else if (L === 2) { da = off(1, 9, 1); db = off(1, 9, 1); }
      else if (L === 3) { da = off(1, 9, -1); db = off(1, 9, 1); }
      else if (L === 4) { da = off(1, 15, r.chance(0.5) ? 1 : -1); db = off(1, 15, r.chance(0.5) ? 1 : -1); }
      else if (L === 5) { base = 1000; da = off(1, 9, r.chance(0.5) ? 1 : -1); db = off(1, 9, r.chance(0.5) ? 1 : -1); }
      else {
        base = r.chance(0.5) ? r.int(2, 9) * 100 : Math.pow(10, 3 + grow(L, 8, 4, 3));
        var w = Math.min(25, 9 + grow(L, 6, 2, 16));
        da = off(1, w, r.chance(0.5) ? 1 : -1); db = off(1, w, r.chance(0.5) ? 1 : -1);
      }
      var a = base + da, b = base + db, cross = a + db, prod = da * db;
      return {
        q: x(a, b), a: a * b,
        steps: [
          eq(f(a) + (db < 0 ? ' ' + M + ' ' : ' + ') + f(Math.abs(db)), cross),
          eq(x(cross, base), cross * base),
          eq(MR.opnd(da) + ' ' + T + ' ' + MR.opnd(db), prod),
          eq(f(cross * base) + (prod < 0 ? ' ' + M + ' ' : ' + ') + f(Math.abs(prod)), a * b)
        ]
      };
    }
  });

  def('teens', {
    group: 'tricks', name: 'Teens \u00D7 teens', desc: '17 \u00D7 14: add the ones across, then the little product', icon: '1\u00B7' + T, expr: true,
    unlock: un('mul-tables', 5), lesson: 'teens',
    time: function (L) { return [6, 7, 7, 10][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var t, ua, ub;
      if (L <= 1) { t = 1; ua = r.int(1, 5); ub = r.int(1, 5); }
      else if (L === 2) { t = 1; ua = r.int(1, 9); ub = r.int(1, 9); }
      else if (L === 3) { t = r.int(2, 9); ua = r.int(1, 9); ub = 10 - ua; }
      else if (L === 4) { t = 2; ua = r.int(1, 9); ub = r.int(1, 9); }
      else { t = r.int(3, Math.min(99, 9 + grow(L, 5, 1, 90))); ua = r.int(1, 9); ub = r.int(1, 9); }
      var a = t * 10 + ua, b = t * 10 + ub, s = a + ub;
      return {
        q: x(a, b), a: a * b,
        steps: [eq(f(a) + ' + ' + ub, s), eq(x(s, t * 10), s * t * 10), eq(x(ua, ub), ua * ub), eq(f(s * t * 10) + ' + ' + f(ua * ub), a * b)]
      };
    }
  });

  def('diff-squares', {
    group: 'tricks', name: 'Either side of a round number', desc: '23 \u00D7 17 is 20\u00B2 \u2212 3\u00B2', icon: 'a\u00B2\u2212b\u00B2', expr: true,
    unlock: un('sq-5', 2), lesson: 'diff-squares',
    time: function (L) { return [5, 6, 8, 10][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var c, d;
      if (L <= 1) { c = r.int(2, 9) * 10; d = 1; }
      else if (L === 2) { c = r.int(2, 9) * 10; d = r.int(2, 3); }
      else if (L === 3) { c = r.int(2, 20) * 10; d = r.int(1, 5); }
      else if (L === 4) { c = r.int(1, 20) * 50; d = r.int(1, 9); }
      else { c = r.int(2, Math.min(999, 20 + 10 * (L - 4))) * 10; d = r.int(1, Math.min(30, 9 + L - 4)); }
      var a = c + d, b = c - d;
      if (r.chance(0.5)) { var t = a; a = b; b = t; }
      return { q: x(a, b), a: a * b, steps: [eq(x(c, c), c * c), eq(x(d, d), d * d), eq(f(c * c) + ' ' + M + ' ' + f(d * d), a * b)] };
    }
  });

  // ── Number sense ───────────────────────────────────────────────────────
  def('divisibility', {
    group: 'tricks', name: 'Divisibility rules', desc: 'Spot it without dividing', icon: '\u2223', engine: 'choice', layout: 'row',
    unlock: un('div-tables', 2), lesson: 'divisibility',
    time: function (L) { return [3, 5, 5, 7, 9][Math.min(L, 5) - 1] + grow(L, 6, 2, 10); },
    gen: function (L, r) {
      var sets = [[2, 5, 10], [3, 9], [4, 6], [8, 11], [7, 12, 15]];
      var d = L <= 5 ? r.pick(sets[L - 1]) : r.pick([2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 15, 25]);
      var digits = Math.min(9, 3 + (L >= 2 ? 1 : 0) + grow(L, 6, 2, 5));
      if (d === 7) digits = Math.min(digits, 3 + grow(L, 8, 3, 3));
      var n = m.nd(r, digits), yes = r.chance(0.5);
      n -= n % d;
      if (n < d) n += d;
      if (!yes) n += r.int(1, d - 1);
      return { q: MR.t('Is {n} divisible by {d}?', { n: f(n), d: d }), options: [MR.t('Yes'), MR.t('No')], a: yes ? 0 : 1, meta: ['divis', n, d] };
    }
  });

  def('digit-sums', {
    group: 'tricks', name: 'Digit sums', desc: 'The quick check behind casting out nines', icon: '\u03A3',
    unlock: un('add-1d', 4), lesson: 'digit-root',
    time: function (L) { return [4, 5, 7, 8][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var n;
      if (L <= 1) { n = m.nd(r, 3); return { q: MR.t('Digit sum of {n}', { n: f(n) }), a: m.digitSum(n), meta: ['dsum', n] }; }
      if (L === 4 || (L > 4 && r.chance(0.4))) {
        var d = Math.min(4, 2 + grow(L, 5, 3, 2)), a = m.nd(r, d), b = m.nd(r, d);
        return { q: MR.t('Digital root of {expr}', { expr: x(a, b) }), note: 'roots multiply: no need for the product', a: 1 + (a * b - 1) % 9, meta: ['droot', a * b] };
      }
      n = m.nd(r, L === 2 ? r.int(3, 4) : Math.min(12, 6 + grow(L, 5, 2, 6)));
      return { q: MR.t('Digital root of {expr}', { expr: f(n) }), note: 'add the digits until one digit is left', a: 1 + (n - 1) % 9, meta: ['droot', n] };
    }
  });

  def('roots', {
    group: 'tricks', name: 'Square and cube roots', desc: 'Undo the square', icon: '\u221A',
    unlock: un('mul-tables', 5), lesson: 'roots',
    time: function (L) { return [4, 5, 7, 7, 10, 9][Math.min(L, 6) - 1] + grow(L, 7, 1, 20) * 1.5; },
    gen: function (L, r) {
      var k, v = L <= 6 ? L : r.pick([3, 4, 5, 6, 6]);
      if (v <= 3) { k = v === 1 ? r.int(2, 12) : v === 2 ? r.int(11, 20) : r.int(13, 32); return { q: '\u221A' + f(k * k), a: k, meta: ['sqrt', k * k] }; }
      if (v === 4) { k = r.int(2, Math.min(30, 10 + grow(L, 7, 2, 20))); return { q: '\u221B' + f(k * k * k), a: k, meta: ['cbrt', k * k * k] }; }
      if (v === 5) { k = r.int(32, Math.min(999, 99 + grow(L, 7, 1, 900) * 40)); return { q: '\u221A' + f(k * k), a: k, meta: ['sqrt', k * k] }; }
      // nearest whole number to the root of a non-square; stay clear of the .5 boundary
      var top = Math.min(100000, 400 * Math.pow(2, grow(L, 7, 2, 8))), n, root;
      do { n = r.int(10, top); root = Math.sqrt(n); } while (Math.abs(root - Math.round(root)) > 0.35 || Math.round(root) * Math.round(root) === n);
      return { q: '\u221A' + f(n), note: 'to the nearest whole number', a: Math.round(root), meta: ['sqrtnear', n] };
    }
  });

  def('powers', {
    group: 'tricks', name: 'Powers', desc: 'Powers of 2 and friends, by heart', icon: '2\u207F',
    unlock: un('mul-tables', 4),
    time: function (L) { return [3, 5, 5, 8, 8][Math.min(L, 5) - 1] + grow(L, 6, 1, 20); },
    gen: function (L, r) {
      var b, e, pick;
      if (L <= 1) { b = 2; e = r.int(1, 6); }
      else if (L === 2) { pick = r.pick([[2, r.int(7, 10)], [3, r.int(2, 4)]]); b = pick[0]; e = pick[1]; }
      else if (L === 3) { pick = r.pick([[r.int(11, 15), 2], [r.int(2, 5), 3], [10, r.int(2, 6)]]); b = pick[0]; e = pick[1]; }
      else if (L === 4) { pick = r.pick([[2, r.int(11, 16)], [3, r.int(5, 6)], [4, r.int(3, 5)], [5, r.int(3, 4)]]); b = pick[0]; e = pick[1]; }
      else if (L === 5) { b = r.int(6, 10); e = 3; }
      else {
        var hi = Math.min(40, 15 + grow(L, 6, 1, 25));
        pick = r.pick([[r.int(11, hi), 3], [2, r.int(11, Math.min(30, 16 + grow(L, 6, 2, 14)))], [r.int(6, 9), 4], [3, r.int(5, Math.min(12, 7 + grow(L, 6, 3, 5)))], [r.int(16, hi * 3), 2]]);
        b = pick[0]; e = pick[1];
      }
      return { q: f(b) + K.sup(e), a: Math.pow(b, e), meta: ['pow', b, e] };
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
