/* MindReps — mental math: the basics.
 * Every gen(level, rng) is pure and returns { q, a, … , meta }.
 * `expr: true` on a skill means q is a plain arithmetic expression that the
 * test-suite re-evaluates independently; otherwise `meta` carries the raw
 * operands so the tests can recompute the answer their own way. */
(function (g) {
  'use strict';
  var MR = g.MR, m = MR.m, f = MR.fmt, T = MR.TIMES, D = MR.DIV, M = MR.MINUS;

  var K = MR.kit = {};
  K.def = function (id, o) {
    o.id = id; o.domain = 'math'; o.engine = o.engine || 'numeric';
    return MR.registerSkill(o);
  };
  K.un = function (skill, level) { return { skill: skill, level: level }; };
  var def = K.def, un = K.un;

  // ── worked-step helpers (shown after a miss) ───────────────────────────
  K.stepsAdd = function (a, b) {
    var s = String(b), out = [], acc = a;
    if (s.length < 2) return out;
    for (var i = 0; i < s.length; i++) {
      var part = +s[i] * Math.pow(10, s.length - 1 - i);
      if (!part) continue;
      out.push(f(acc) + ' + ' + f(part) + ' = ' + f(acc + part)); acc += part;
    }
    return out;
  };
  K.stepsSub = function (a, b) {
    var s = String(b), out = [], acc = a;
    if (s.length < 2) return out;
    for (var i = 0; i < s.length; i++) {
      var part = +s[i] * Math.pow(10, s.length - 1 - i);
      if (!part) continue;
      out.push(f(acc) + ' ' + M + ' ' + f(part) + ' = ' + f(acc - part)); acc -= part;
    }
    return out;
  };
  // a (any digits) × b, splitting a by place value
  K.stepsMul = function (a, b) {
    var s = String(a), out = [], parts = [];
    if (s.length < 2) return out;
    for (var i = 0; i < s.length; i++) {
      var part = +s[i] * Math.pow(10, s.length - 1 - i);
      if (!part) continue;
      out.push(f(part) + ' ' + T + ' ' + f(b) + ' = ' + f(part * b)); parts.push(part * b);
    }
    if (parts.length > 1) out.push(parts.map(function (x) { return f(x); }).join(' + ') + ' = ' + f(a * b));
    return out;
  };
  // jump from b up to a through round numbers
  K.stepsCountUp = function (b, a) {
    var cur = b, jumps = [];
    [10, 100, 1000, 10000, 100000].forEach(function (p) {
      if (cur % p === 0) return;
      var nxt = Math.ceil(cur / p) * p;
      if (nxt > a) return;
      jumps.push([cur, nxt]); cur = nxt;
    });
    if (cur < a) jumps.push([cur, a]);
    if (jumps.length < 2) return [];
    var out = jumps.map(function (j) { return f(j[0]) + ' \u2192 ' + f(j[1]) + ': ' + f(j[1] - j[0]); });
    out.push(jumps.map(function (j) { return f(j[1] - j[0]); }).join(' + ') + ' = ' + f(a - b));
    return out;
  };

  function grow(L, from, per, cap) { return Math.min(cap, Math.max(0, Math.floor((L - from) / per))); }
  K.grow = grow;

  // ══ Addition ═══════════════════════════════════════════════════════════
  def('add-1d', {
    group: 'basics', name: 'Single digits', desc: 'Adding small numbers until it is instant', icon: '1+1', expr: true,
    how: 'Type the sum, then press OK.',
    time: function (L) { return L <= 3 ? 3 : 2.5 + 1.1 * Math.min(10, 3 + Math.floor((L - 4) / 2)); },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { a = r.int(1, 5); b = r.int(1, 5); }
      else if (L === 2) { a = r.int(1, 9); b = r.int(1, 10 - a); }
      else if (L === 3) { a = r.int(2, 9); b = r.int(2, 9); }
      else {
        var k = Math.min(10, 3 + Math.floor((L - 4) / 2)), t = [];
        for (var i = 0; i < k; i++) t.push(r.int(L >= 8 ? 3 : 1, 9));
        return { q: t.join(' + '), a: m.sum(t) };
      }
      return { q: a + ' + ' + b, a: a + b };
    }
  });

  def('add-2d', {
    group: 'basics', name: 'Two-digit addition', desc: 'Add left to right: tens first, then ones', icon: '+', expr: true,
    lesson: 'ltr-add', how: 'Work from the left: add the tens, then the ones.',
    time: function (L) { return [4, 5, 5, 6, 6.5, 9][Math.min(L, 6) - 1] + grow(L, 7, 2, 5) * 3; },
    gen: function (L, r) {
      var a, b, t, i;
      if (L <= 1) { a = r.int(11, 88); if (a % 10 === 9) a -= 1; b = r.int(1, 9 - a % 10); }
      else if (L === 2) { a = r.int(12, 89); if (a % 10 < 2) a += 3; b = r.int(10 - a % 10, 9); }
      else if (L === 3) { a = r.int(11, 78); if (a % 10 === 9) a -= 2; b = r.int(1, 8 - Math.floor(a / 10)) * 10 + r.int(0, 9 - a % 10); }
      else if (L === 4) {
        a = r.int(12, 79); if (a % 10 < 2) a += 4;
        var tb = r.int(1, Math.max(1, 8 - Math.floor(a / 10)));
        b = tb * 10 + r.int(10 - a % 10, 9);
        if (a + b > 99) b -= 10;
        if (b < 10) b += 10;
      }
      else if (L === 5) { a = r.int(25, 99); b = r.int(25, 99); }
      else {
        var k = Math.min(8, 3 + Math.floor((L - 6) / 2)); t = [];
        for (i = 0; i < k; i++) t.push(r.int(12, 99));
        return { q: t.join(' + '), a: m.sum(t) };
      }
      return { q: a + ' + ' + b, a: a + b, steps: K.stepsAdd(a, b) };
    }
  });

  def('add-big', {
    group: 'basics', name: 'Big addition', desc: 'Three digits and up — it never stops growing', icon: '++', expr: true,
    unlock: un('add-2d', 4), lesson: 'ltr-add',
    time: function (L) { return 7 + Math.min(L, 14) * 1.6 + grow(L, 15, 2, 20); },
    gen: function (L, r) {
      var d = Math.min(9, 3 + Math.floor((L - 1) / 2));
      var a = m.nd(r, d), b = m.nd(r, L % 2 ? d - 1 : d);
      if (L >= 15) {
        var k = Math.min(6, 3 + Math.floor((L - 15) / 3)), t = [a, b];
        while (t.length < k) t.push(m.nd(r, d));
        return { q: t.map(function (x) { return f(x); }).join(' + '), a: m.sum(t) };
      }
      return { q: f(a) + ' + ' + f(b), a: a + b, steps: K.stepsAdd(a, b) };
    }
  });

  // ══ Subtraction ════════════════════════════════════════════════════════
  def('sub-1d', {
    group: 'basics', name: 'Subtraction facts', desc: 'Taking away within 20', icon: '2\u22121', expr: true,
    time: function (L) { return L <= 3 ? 3 : 3 + grow(L, 4, 1, 8) * 1.2; },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { a = r.int(3, 10); b = r.int(1, a - 1); }
      else if (L === 2) { a = r.int(11, 18); b = r.int(a - 9, 9); }
      else if (L === 3) { a = r.int(6, 20); b = r.int(2, Math.min(a - 1, 12)); }
      else {
        var k = Math.min(8, 2 + Math.floor((L - 3) / 2)), t = [], total = 0, i;
        for (i = 0; i < k; i++) { var x = r.int(2, 9); t.push(x); total += x; }
        a = total + r.int(1, 12);
        return { q: a + ' ' + M + ' ' + t.join(' ' + M + ' '), a: a - total };
      }
      return { q: a + ' ' + M + ' ' + b, a: a - b };
    }
  });

  def('sub-2d', {
    group: 'basics', name: 'Two-digit subtraction', desc: 'Take the tens, then the ones', icon: M, expr: true,
    lesson: 'ltr-sub', how: 'Subtract the tens first, then the ones.',
    time: function (L) { return [4.5, 5.5, 5.5, 7, 7, 8][Math.min(L, 6) - 1] + grow(L, 7, 2, 6) * 2.5; },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { a = r.int(12, 99); if (a % 10 === 0) a += 4; b = r.int(1, a % 10); }
      else if (L === 2) { a = r.int(21, 98); if (a % 10 === 9) a -= 3; b = r.int(a % 10 + 1, 9); }
      else if (L === 3) { a = r.int(31, 99); if (a % 10 === 0) a += 5; b = r.int(1, Math.floor(a / 10) - 1) * 10 + r.int(0, a % 10); }
      else if (L === 4) { a = r.int(31, 98); if (a % 10 === 9) a -= 2; b = r.int(1, Math.floor(a / 10) - 1) * 10 + r.int(a % 10 + 1, 9); }
      else if (L === 5) { a = r.int(100, 199); b = r.int(13, 99); }
      else if (L === 6) { a = r.int(200, 999); b = r.int(13, 99); }
      else {
        var k = Math.min(5, 2 + Math.floor((L - 7) / 2)), t = [], total = 0;
        for (var i = 0; i < k; i++) { var x = r.int(12, 99); t.push(x); total += x; }
        a = total + r.int(5, 400);
        return { q: f(a) + ' ' + M + ' ' + t.join(' ' + M + ' '), a: a - total };
      }
      return { q: a + ' ' + M + ' ' + b, a: a - b, steps: K.stepsSub(a, b) };
    }
  });

  def('sub-big', {
    group: 'basics', name: 'Big subtraction', desc: 'Three digits and up', icon: M + M, expr: true,
    unlock: un('sub-2d', 4), lesson: 'ltr-sub',
    time: function (L) { return 8 + Math.min(L, 14) * 1.8 + grow(L, 15, 2, 20); },
    gen: function (L, r) {
      var d = Math.min(9, 3 + Math.floor((L - 1) / 2));
      var a = m.nd(r, d), b = m.nd(r, L % 2 ? d - 1 : d);
      if (b > a) { var s = a; a = b; b = s; }
      if (a === b) a += r.int(1, 9);
      return { q: f(a) + ' ' + M + ' ' + f(b), a: a - b, steps: K.stepsSub(a, b) };
    }
  });

  def('complements', {
    group: 'basics', name: 'Make 10, 100, 1000', desc: 'What is missing to reach the round number?', icon: '\u219210',
    how: 'Type the number that completes the sum.',
    time: function (L) { return [2.5, 3.5, 5, 5, 7][Math.min(L, 5) - 1] + grow(L, 6, 2, 10) * 1.5; },
    gen: function (L, r) {
      var target, a;
      if (L <= 1) { target = 10; a = r.int(1, 9); }
      else if (L === 2) { target = 100; a = r.int(1, 19) * 5; }
      else if (L === 3) { target = 100; a = r.int(11, 89); if (a % 10 === 0) a += r.int(1, 9); }
      else if (L === 4) { target = 1000; a = r.int(11, 98) * 10; }
      else if (L === 5) { target = 1000; a = r.int(101, 989); if (a % 10 === 0) a += r.int(1, 9); }
      else {
        var k = Math.min(9, 4 + Math.floor((L - 6) / 3));
        target = Math.pow(10, k) * (L % 3 === 2 ? r.pick([2, 5]) : 1);
        a = r.int(Math.floor(target / 10), target - 2);
        if (a % 10 === 0) a += r.int(1, 9);
      }
      return { q: f(a) + ' + ? = ' + f(target), a: target - a, steps: K.stepsCountUp(a, target), meta: ['missing', a, target] };
    }
  });

  def('chain', {
    group: 'basics', name: 'Plus-minus chains', desc: 'Keep a running total through a string of steps', icon: '\u00B1', expr: true,
    unlock: un('add-1d', 3),
    time: function (L) { return 3 + Math.min(9, 3 + Math.floor((L - 1) / 2)) * 1.4; },
    gen: function (L, r) {
      var k = Math.min(9, 3 + Math.floor((L - 1) / 2));
      var big = L >= 5, total = r.int(big ? 20 : 4, big ? 60 : 12), q = String(total);
      for (var i = 1; i < k; i++) {
        var x = r.int(2, big && r.chance(0.4) ? 30 : 9);
        if (r.chance(0.5) && total - x >= 0) { total -= x; q += ' ' + M + ' ' + x; }
        else { total += x; q += ' + ' + x; }
      }
      return { q: q, a: total };
    }
  });

  // ══ Multiplication ═════════════════════════════════════════════════════
  function tablePair(L, r) {
    if (L <= 1) return [r.pick([2, 5, 10]), r.int(1, 10)];
    if (L === 2) return [r.pick([2, 3, 4, 5, 10]), r.int(2, 10)];
    if (L === 3) return [r.int(2, 6), r.int(2, 9)];
    if (L === 4) return [r.int(3, 9), r.int(3, 9)];
    if (L === 5) return [r.int(6, 12), r.int(6, 12)];
    if (L === 6) return [r.int(11, 15), r.int(3, 9)];
    if (L === 7) return [r.int(11, 20), r.int(3, 9)];
    if (L === 8) return [r.int(11, 20), r.int(11, 20)];
    return [r.int(11, Math.min(99, 20 + 2 * (L - 8))), r.int(3, 12)];
  }
  K.tablePair = tablePair;

  def('mul-tables', {
    group: 'basics', name: 'Times tables', desc: 'From 2\u00D72 up to 20\u00D720 and past it', icon: T, expr: true,
    how: 'Answer as fast as you can. Speed is the point here.',
    time: function (L) { return [3, 3, 3.5, 3.5, 4, 6, 7, 9][Math.min(L, 8) - 1] + grow(L, 9, 3, 6); },
    gen: function (L, r) {
      var p = tablePair(L, r), a = p[0], b = p[1];
      if (r.chance(0.5)) { var s = a; a = b; b = s; }
      return { q: a + ' ' + T + ' ' + b, a: a * b, steps: a > 10 && b <= 10 ? K.stepsMul(a, b) : (b > 10 && a <= 10 ? K.stepsMul(b, a) : null) };
    }
  });

  def('mul-2x1', {
    group: 'basics', name: 'Long \u00D7 one digit', desc: 'Multiply the big part first, then add the rest', icon: '47' + T, expr: true,
    unlock: un('mul-tables', 4), lesson: 'ltr-mul',
    time: function (L) { return [5, 6, 7.5, 11, 15][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2.5; },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { b = r.int(2, 4); a = r.int(1, Math.floor(9 / b)) * 10 + r.int(1, Math.floor(9 / b)); }
      else if (L === 2) { a = r.int(12, 99); b = r.int(2, 5); }
      else if (L === 3) { a = r.int(12, 99); b = r.int(3, 9); }
      else { a = m.nd(r, Math.min(9, L - 1)); b = r.int(3, 9); }
      if (a % 10 === 0) a += r.int(1, 9);
      return { q: f(a) + ' ' + T + ' ' + b, a: a * b, steps: K.stepsMul(a, b) };
    }
  });

  def('mul-2x2', {
    group: 'basics', name: 'Two digits \u00D7 two digits', desc: 'Split one number, multiply, add', icon: 'ab' + T, expr: true,
    unlock: un('mul-2x1', 3), lesson: 'ltr-mul',
    time: function (L) { return [6, 10, 13, 18, 28, 40][Math.min(L, 6) - 1] + grow(L, 7, 1, 20) * 8; },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { a = r.int(12, 99); b = r.int(2, 9) * 10; }
      else if (L === 2) { a = r.int(12, 30); b = r.int(11, 19); }
      else if (L === 3) { a = r.int(21, 50); b = r.int(12, 30); }
      else if (L === 4) { a = r.int(21, 99); b = r.int(21, 99); }
      else if (L === 5) { a = r.int(101, 999); b = r.int(12, 99); }
      else { a = m.nd(r, Math.min(6, 3 + Math.floor((L - 6) / 2))); b = m.nd(r, Math.min(4, 3 + Math.floor((L - 7) / 4))); }
      // split b by place value: a × tens, a × ones …
      var steps = [], parts = [], s = String(b);
      for (var i = 0; i < s.length; i++) {
        var part = +s[i] * Math.pow(10, s.length - 1 - i);
        if (!part) continue;
        steps.push(f(a) + ' ' + T + ' ' + f(part) + ' = ' + f(a * part)); parts.push(a * part);
      }
      if (parts.length > 1) steps.push(parts.map(function (x) { return f(x); }).join(' + ') + ' = ' + f(a * b));
      return { q: f(a) + ' ' + T + ' ' + f(b), a: a * b, steps: steps };
    }
  });

  // ══ Division ═══════════════════════════════════════════════════════════
  def('div-tables', {
    group: 'basics', name: 'Division facts', desc: 'Times tables, backwards', icon: D, expr: true,
    unlock: un('mul-tables', 3),
    time: function (L) { return [3.5, 3.5, 4, 4, 4.5, 7, 8, 10][Math.min(L, 8) - 1] + grow(L, 9, 3, 6); },
    gen: function (L, r) {
      var p = tablePair(L, r), a = p[0], b = p[1];
      if (r.chance(0.5)) { var s = a; a = b; b = s; }
      return { q: f(a * b) + ' ' + D + ' ' + a, a: b };
    }
  });

  def('div-short', {
    group: 'basics', name: 'Short division', desc: 'Bigger numbers, divided in your head', icon: '84' + D, expr: true,
    unlock: un('div-tables', 4), lesson: 'chunk-div',
    time: function (L) { return [6, 9, 13, 14, 20][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 5; },
    gen: function (L, r) {
      var d, q;
      if (L <= 1) { d = r.int(2, 5); q = r.int(11, 30); }
      else if (L === 2) { d = r.int(2, 9); q = r.int(25, 150); }
      else if (L === 3) { d = r.int(3, 9); q = r.int(151, 999); }
      else if (L === 4) { d = r.int(11, 25); q = r.int(4, 20); }
      else if (L === 5) { d = r.int(11, 50); q = r.int(21, 99); }
      else { d = r.int(11, 99); q = m.nd(r, Math.min(6, 2 + Math.floor((L - 4) / 2))); }
      var steps = null;
      if (L <= 3) {
        // chunking: take the biggest easy multiple first
        var big = Math.floor(q / 10) * 10, rest = q - big;
        if (big && rest) steps = [f(big * d) + ' ' + D + ' ' + d + ' = ' + f(big), f(rest * d) + ' ' + D + ' ' + d + ' = ' + f(rest), f(big) + ' + ' + f(rest) + ' = ' + f(q)];
      }
      return { q: f(q * d) + ' ' + D + ' ' + d, a: q, steps: steps };
    }
  });

  def('div-rem', {
    group: 'basics', name: 'Division with remainders', desc: 'How many times, and what is left over', icon: 'r',
    unlock: un('div-tables', 3),
    how: 'Type the quotient, press r, then the remainder. If nothing is left over, the quotient alone is fine.',
    time: function (L) { return [6, 8, 12, 16][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 4; },
    gen: function (L, r) {
      var d, n;
      if (L <= 1) { d = r.int(2, 5); n = r.int(d + 1, 50); }
      else if (L === 2) { d = r.int(3, 9); n = r.int(20, 99); }
      else if (L === 3) { d = r.int(3, 9); n = r.int(100, 999); }
      else if (L === 4) { d = r.int(11, 20); n = r.int(100, 999); }
      else { d = r.int(11, Math.min(99, 20 + 8 * (L - 4))); n = m.nd(r, Math.min(7, 4 + Math.floor((L - 5) / 3))); }
      var q = Math.floor(n / d), rem = n - q * d;
      return {
        q: f(n) + ' ' + D + ' ' + d, a: [q, rem], fmt: 'qr',
        steps: [d + ' ' + T + ' ' + f(q) + ' = ' + f(q * d), f(n) + ' ' + M + ' ' + f(q * d) + ' = ' + rem],
        meta: ['divrem', n, d]
      };
    }
  });

  // ══ Mixed operations ═══════════════════════════════════════════════════
  def('order-ops', {
    group: 'basics', name: 'Order of operations', desc: 'Brackets, then \u00D7 and \u00F7, then + and \u2212', icon: '( )', expr: true,
    unlock: un('mul-tables', 3), lesson: 'order-ops',
    time: function (L) { return [5, 6, 7, 9, 12][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2; },
    gen: function (L, r) {
      var hi = Math.min(30, 9 + Math.max(0, L - 5) * 2);
      var a = r.int(2, hi), b = r.int(2, 9), c = r.int(2, 9), d = r.int(2, 9), e = r.int(2, 9);
      var v = ((L - 1) % 5) + 1;
      if (L > 5 && r.chance(0.5)) v = r.int(3, 5);
      if (v === 1) return { q: a + ' + ' + b + ' ' + T + ' ' + c, a: a + b * c };
      if (v === 2) {
        if (r.chance(0.5)) return { q: b + ' ' + T + ' ' + c + ' ' + M + ' ' + Math.min(a, b * c), a: b * c - Math.min(a, b * c) };
        a = b * c + r.int(1, 20);
        return { q: a + ' ' + M + ' ' + b + ' ' + T + ' ' + c, a: a - b * c };
      }
      if (v === 3) {
        if (r.chance(0.5)) return { q: '(' + a + ' + ' + b + ') ' + T + ' ' + c, a: (a + b) * c };
        a = b + r.int(1, hi);
        return { q: c + ' ' + T + ' (' + a + ' ' + M + ' ' + b + ')', a: c * (a - b) };
      }
      if (v === 4) return { q: a + ' ' + T + ' ' + b + ' + ' + c + ' ' + T + ' ' + d, a: a * b + c * d };
      // a + b × c − (d·e) ÷ e
      return { q: a + ' + ' + b + ' ' + T + ' ' + c + ' ' + M + ' ' + (d * e) + ' ' + D + ' ' + e, a: a + b * c - d };
    }
  });

  def('missing', {
    group: 'basics', name: 'Missing number', desc: 'Find the number that makes it true', icon: '?',
    unlock: un('add-2d', 3), how: 'Type the number that replaces the question mark.',
    time: function (L) { return [4, 5, 5, 6, 9][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var s = Math.min(6, 1 + Math.floor((L - 1) / 5));          // size multiplier for later levels
      var v = L <= 5 ? L : r.int(1, 6);
      var x, a, b;
      if (v === 1) { x = r.int(2, 30 * s); a = r.int(2, 40 * s); return { q: f(a) + ' + ? = ' + f(a + x), a: x, meta: ['solve'] }; }
      if (v === 2) {
        x = r.int(5, 40 * s); a = r.int(2, 30 * s);
        if (r.chance(0.5)) return { q: '? ' + M + ' ' + f(a) + ' = ' + f(x), a: x + a, meta: ['solve'] };
        return { q: f(x + a) + ' ' + M + ' ? = ' + f(a), a: x, meta: ['solve'] };
      }
      if (v === 3) { x = r.int(2, 9 + 3 * (s - 1)); a = r.int(3, 9 + 3 * (s - 1)); return { q: a + ' ' + T + ' ? = ' + f(a * x), a: x, meta: ['solve'] }; }
      if (v === 4) {
        x = r.int(2, 12 * s); a = r.int(3, 9);
        if (r.chance(0.5)) return { q: '? ' + D + ' ' + a + ' = ' + f(x), a: x * a, meta: ['solve'] };
        return { q: f(x * a) + ' ' + D + ' ? = ' + f(x), a: a, meta: ['solve'] };
      }
      if (v === 5) { x = r.int(2, 9 + 2 * s); a = r.int(2, 9); b = r.int(1, 20 * s); return { q: a + ' ' + T + ' ? + ' + b + ' = ' + f(a * x + b), a: x, meta: ['solve'] }; }
      x = r.int(2, 12 + 2 * s); a = r.int(1, 12); b = r.int(2, 9);
      return { q: '(? + ' + a + ') ' + T + ' ' + b + ' = ' + f((x + a) * b), a: x, meta: ['solve'] };
    }
  });

  def('negatives', {
    group: 'basics', name: 'Negative numbers', desc: 'Below zero and back', icon: M + '1', expr: true,
    unlock: un('sub-2d', 3), lesson: 'negatives', how: 'Use the \u2212 key to flip the sign of your answer.',
    time: function (L) { return [4, 5, 6, 5, 7][Math.min(L, 5) - 1] + grow(L, 6, 2, 10) * 1.5; },
    gen: function (L, r) {
      var hi = L <= 5 ? 20 : Math.min(500, 20 + (L - 5) * 15);
      var a = r.int(2, hi), b = r.int(2, hi), o = MR.opnd;
      var v = L <= 5 ? L : r.int(1, 5);
      var q, ans;
      if (v === 1) { if (b <= a) b = a + r.int(1, 9); q = f(a) + ' ' + M + ' ' + f(b); ans = a - b; }
      else if (v === 2) {
        if (r.chance(0.5)) { q = f(-a) + ' + ' + f(b); ans = -a + b; }
        else { q = f(-a) + ' ' + M + ' ' + f(b); ans = -a - b; }
      }
      else if (v === 3) {
        if (r.chance(0.5)) { q = f(a) + ' ' + M + ' ' + o(-b); ans = a + b; }
        else { q = f(-a) + ' ' + M + ' ' + o(-b); ans = -a + b; }
      }
      else if (v === 4) {
        var x = r.int(2, 9 + Math.max(0, L - 5)), y = r.int(2, 9);
        var sx = r.chance(0.5) ? -1 : 1, sy = sx === 1 ? -1 : (r.chance(0.5) ? -1 : 1);
        if (r.chance(0.5)) { q = f(sx * x) + ' ' + T + ' ' + o(sy * y); ans = sx * x * sy * y; }
        else { q = f(sx * x * y) + ' ' + D + ' ' + o(sy * y); ans = sx * x * y / (sy * y); }
      }
      else {
        var c = r.int(2, hi);
        q = f(-a) + ' + ' + f(b) + ' ' + M + ' ' + f(c); ans = -a + b - c;
      }
      return { q: q, a: ans, neg: true };
    }
  });

  // ══ Decimals ═══════════════════════════════════════════════════════════
  function dstr(hundredths, dp) { return (hundredths / 100).toFixed(dp); }

  def('dec-addsub', {
    group: 'basics', name: 'Decimals: add and subtract', desc: 'Line up the point in your head', icon: '0.5', expr: true,
    unlock: un('add-2d', 5),
    time: function (L) { return [5, 6, 7, 9, 9][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2; },
    gen: function (L, r) {
      var a, b, dp = 1, sub = false, t;
      if (L <= 1) { a = r.int(11, 99) * 10; b = r.int(11, 99) * 10; }
      else if (L === 2) { a = r.int(21, 99) * 10; b = r.int(11, a / 10 - 1) * 10; sub = true; }
      else if (L === 3) { a = r.int(20, 199) * 5; b = r.int(20, 199) * 5; dp = 2; }
      else if (L === 4) { a = r.int(101, 1999); b = r.int(101, 1999); dp = 2; sub = r.chance(0.5); }
      else if (L === 5) { a = r.int(21, 199) * 50; b = r.int(101, a - 1); dp = 2; sub = true; }
      else {
        var top = Math.min(1000000, 2000 * Math.pow(2, Math.min(9, L - 5)));
        a = r.int(1001, top); b = r.int(101, top); dp = 2; sub = r.chance(0.5);
        if (L >= 9) {
          t = r.int(101, top);
          return { q: dstr(a, 2) + ' + ' + dstr(b, 2) + ' + ' + dstr(t, 2), a: (a + b + t) / 100, fmt: 'dec', dp: 2 };
        }
      }
      if (sub && b > a) { t = a; a = b; b = t; }
      var v = sub ? a - b : a + b;
      return { q: dstr(a, dp) + (sub ? ' ' + M + ' ' : ' + ') + dstr(b, dp), a: v / 100, fmt: 'dec', dp: 2 };
    }
  });

  def('dec-mul', {
    group: 'basics', name: 'Decimals: multiply and divide', desc: 'Ignore the point, multiply, put it back', icon: T + '.5', expr: true,
    unlock: un('mul-2x1', 2), lesson: 'dec-mul',
    time: function (L) { return [5, 6, 7, 9, 8][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2.5; },
    gen: function (L, r) {
      var a, b;
      if (L <= 1) { a = r.int(1, 9); b = r.int(2, 9); return { q: '0.' + a + ' ' + T + ' ' + b, a: a * b / 10, fmt: 'dec', dp: 2 }; }
      if (L === 2) { a = r.int(1, 9) * 10 + 5; b = r.int(2, 12); return { q: dstr(a * 10, 1) + ' ' + T + ' ' + b, a: a * b / 10, fmt: 'dec', dp: 2 }; }
      if (L === 3) { a = r.int(2, 9); b = r.int(2, 9); return { q: '0.' + a + ' ' + T + ' 0.' + b, a: a * b / 100, fmt: 'dec', dp: 2 }; }
      if (L === 4) { a = r.int(11, 99); b = r.int(11, 30); if (a % 10 === 0) a += 3; return { q: dstr(a * 10, 1) + ' ' + T + ' ' + b, a: a * b / 10, fmt: 'dec', dp: 2 }; }
      if (L === 5 || (L > 5 && r.chance(0.35))) {
        var dv = r.pick([[0.5, 2], [0.25, 4], [0.1, 10], [0.2, 5]]);
        a = r.int(3, 30 + Math.max(0, L - 5) * 20);
        return { q: a + ' ' + D + ' ' + dv[0], a: a * dv[1], fmt: 'dec', dp: 2 };
      }
      var hi = Math.min(999, 49 + (L - 5) * 30);
      a = r.int(11, hi); b = r.int(11, Math.min(99, 19 + (L - 5) * 8));
      if (a % 10 === 0) a += 1; if (b % 10 === 0) b += 1;
      return { q: dstr(a * 10, 1) + ' ' + T + ' ' + dstr(b * 10, 1), a: a * b / 100, fmt: 'dec', dp: 2 };
    }
  });

  // ══ Fractions ══════════════════════════════════════════════════════════
  function fr(n, d) { return '{' + n + '/' + d + '}'; }
  function simp(n, d) { var k = m.gcd(n, d) || 1; return [n / k, d / k]; }
  function coprimePair(r, maxD, proper) {
    for (var i = 0; i < 50; i++) {
      var d = r.int(2, maxD), n = r.int(1, proper ? d - 1 : d * 2);
      if (m.gcd(n, d) === 1 && n !== d) return [n, d];
    }
    return [1, 2];
  }
  K.fr = fr; K.simp = simp;

  def('frac-simplify', {
    group: 'basics', name: 'Simplify fractions', desc: 'Divide top and bottom by the same number', icon: '\u00BD',
    unlock: un('div-tables', 3), lesson: 'frac-basics', how: 'Type it like 2/3.',
    time: function (L) { return [5, 6, 7, 8][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1; },
    gen: function (L, r) {
      var maxD = L <= 1 ? 6 : L === 2 ? 10 : Math.min(40, 10 + L * 2);
      var maxK = L <= 1 ? 4 : L === 2 ? 6 : Math.min(25, 6 + L);
      var p = coprimePair(r, maxD, L < 6), k = r.int(2, maxK);
      return { q: fr(p[0] * k, p[1] * k), a: p, fmt: 'frac', simplest: true, note: 'in simplest form', meta: ['simplify', p[0] * k, p[1] * k] };
    }
  });

  def('frac-addsub', {
    group: 'basics', name: 'Fractions: add and subtract', desc: 'Same bottoms first, then mixed', icon: '\u2153+',
    unlock: un('frac-simplify', 2), lesson: 'frac-add',
    time: function (L) { return [6, 6, 9, 12, 15][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2; },
    gen: function (L, r) {
      var d1, d2, n1, n2, sub = false;
      if (L <= 2) { d1 = d2 = r.int(3, 12); n1 = r.int(1, d1 - 1); n2 = r.int(1, d1 - 1); sub = L === 2; }
      else if (L === 3) { d1 = r.int(2, 6); d2 = d1 * r.int(2, 3); n1 = r.int(1, d1 - 1); n2 = r.int(1, d2 - 1); sub = r.chance(0.4); }
      else if (L === 4) {
        d1 = r.pick([2, 3, 4, 5]); d2 = r.pick([2, 3, 4, 5, 7].filter(function (x) { return m.gcd(x, d1) === 1; }));
        n1 = r.int(1, d1 - 1); n2 = r.int(1, d2 - 1); sub = r.chance(0.4);
      }
      else {
        var top = Math.min(30, 12 + Math.max(0, L - 5) * 2);
        d1 = r.int(2, top); d2 = r.int(2, top); n1 = r.int(1, d1 - 1); n2 = r.int(1, d2 - 1); sub = r.chance(0.5);
      }
      if (sub && n1 * d2 < n2 * d1) { var t = n1; n1 = n2; n2 = t; t = d1; d1 = d2; d2 = t; }
      if (sub && n1 * d2 === n2 * d1) { sub = false; }
      var num = sub ? n1 * d2 - n2 * d1 : n1 * d2 + n2 * d1, den = d1 * d2;
      return { q: fr(n1, d1) + (sub ? ' ' + M + ' ' : ' + ') + fr(n2, d2), a: simp(num, den), fmt: 'frac', note: 'as a fraction', meta: ['fracop', sub ? '-' : '+', n1, d1, n2, d2] };
    }
  });

  def('frac-muldiv', {
    group: 'basics', name: 'Fractions: multiply and divide', desc: 'Tops together, bottoms together; flip to divide', icon: '\u00BD' + T,
    unlock: un('frac-simplify', 3), lesson: 'frac-mul',
    time: function (L) { return [6, 8, 10][Math.min(L, 3) - 1] + grow(L, 4, 1, 20) * 1.5; },
    gen: function (L, r) {
      var top = Math.min(20, 6 + L);
      var p = coprimePair(r, top, true), q2 = coprimePair(r, top, true), k;
      if (L <= 1) { k = r.int(2, 12); return { q: fr(p[0], p[1]) + ' ' + T + ' ' + k, a: simp(p[0] * k, p[1]), fmt: 'frac', note: 'as a fraction or whole number', meta: ['fracop', '*', p[0], p[1], k, 1] }; }
      var div = L >= 3 && (L === 3 || r.chance(0.5));
      if (div) return { q: fr(p[0], p[1]) + ' ' + D + ' ' + fr(q2[0], q2[1]), a: simp(p[0] * q2[1], p[1] * q2[0]), fmt: 'frac', note: 'as a fraction or whole number', meta: ['fracop', '/', p[0], p[1], q2[0], q2[1]] };
      return { q: fr(p[0], p[1]) + ' ' + T + ' ' + fr(q2[0], q2[1]), a: simp(p[0] * q2[0], p[1] * q2[1]), fmt: 'frac', note: 'as a fraction', meta: ['fracop', '*', p[0], p[1], q2[0], q2[1]] };
    }
  });

  def('frac-of', {
    group: 'basics', name: 'Fraction of a number', desc: 'Divide by the bottom, multiply by the top', icon: '\u00BE\u00B7n',
    unlock: un('div-tables', 2),
    time: function (L) { return [4, 6, 7, 9][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var d, n, k;
      if (L <= 1) { d = r.pick([2, 3, 4, 5, 10]); n = 1; k = r.int(2, 12); }
      else if (L === 2) { d = r.pick([3, 4, 5, 8, 10]); n = r.int(2, d - 1); k = r.int(2, 12); }
      else if (L === 3) { d = r.int(3, 9); n = r.int(2, d - 1); k = r.int(11, 40); }
      else { d = r.int(3, 12); n = r.int(2, d - 1); k = r.int(20, Math.min(5000, 60 * (L - 2))); }
      var p = simp(n, d);
      return { q: MR.t('{f} of {n}', { f: fr(p[0], p[1]), n: f(p[1] * k) }), a: p[0] * k, steps: [f(p[1] * k) + ' ' + D + ' ' + p[1] + ' = ' + f(k), f(k) + ' ' + T + ' ' + p[0] + ' = ' + f(p[0] * k)], meta: ['fracof', p[0], p[1], p[1] * k] };
    }
  });

  def('frac-compare', {
    group: 'basics', name: 'Which fraction is bigger?', desc: 'Compare at a glance', icon: '<>', engine: 'choice', layout: 'row',
    unlock: un('frac-simplify', 2), lesson: 'frac-compare',
    time: function (L) { return Math.max(3, 6 - L * 0.2) + (L > 4 ? 2 : 0); },
    gen: function (L, r) {
      var a, b, tries = 0;
      do {
        if (L <= 1) { var d = r.int(3, 12); a = [r.int(1, d - 1), d]; b = r.chance(0.5) ? [r.int(1, d - 1), d] : [a[0], r.int(2, 12)]; }
        else if (L === 2) { a = [1, 2]; b = coprimePair(r, 9, true); if (r.chance(0.5)) { var t = a; a = b; b = t; } }
        else { var top = Math.min(30, 5 + L * 2); a = coprimePair(r, top, true); b = coprimePair(r, top, true); }
        tries++;
      } while (a[0] * b[1] === b[0] * a[1] && tries < 100);
      if (a[0] * b[1] === b[0] * a[1]) { a = [1, 2]; b = [2, 3]; }
      return { q: MR.t('Which is bigger?'), options: [fr(a[0], a[1]), fr(b[0], b[1])], a: a[0] * b[1] > b[0] * a[1] ? 0 : 1, meta: ['fraccmp', a[0], a[1], b[0], b[1]] };
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
