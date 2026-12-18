/* MindReps — mental math: real life. Percentages, money, time, units,
 * estimation. Prompts are sentences, so each problem carries `meta` with the
 * raw operands for independent verification in the tests. */
(function (g) {
  'use strict';
  var MR = g.MR, m = MR.m, f = MR.fmt, T = MR.TIMES, D = MR.DIV, M = MR.MINUS;
  var K = MR.kit, def = K.def, un = K.un, grow = K.grow, t = MR.t;

  function money(cents) { return f(cents / 100, 2); }
  function tstr(mins) { mins = ((mins % 1440) + 1440) % 1440; return Math.floor(mins / 60) + ':' + ('0' + (mins % 60)).slice(-2); }
  K.tstr = tstr; K.money = money;

  // ── Percentages ────────────────────────────────────────────────────────
  function pctSteps(p, n) {
    var out = [], v = function (x) { return f(m.round(x, 2)); };
    if (p % 5 === 0 && p < 100 && p !== 50 && p !== 25 && p !== 75) {
      var tens = Math.floor(p / 10), five = p % 10 === 5;
      out.push('10% = ' + v(n / 10));
      if (tens > 1) out.push(tens * 10 + '% = ' + v(n / 10 * tens));
      if (five) out.push('5% = ' + v(n / 20));
      if (five && tens) out.push(v(n / 10 * tens) + ' + ' + v(n / 20) + ' = ' + v(n * p / 100));
    } else if (p === 50) out.push(f(n) + ' ' + D + ' 2 = ' + v(n / 2));
    else if (p === 25) out.push(f(n) + ' ' + D + ' 4 = ' + v(n / 4));
    else if (p === 75) { out.push('25% = ' + v(n / 4)); out.push(v(n / 4) + ' ' + T + ' 3 = ' + v(n * 0.75)); }
    else { out.push('1% = ' + v(n / 100)); out.push(v(n / 100) + ' ' + T + ' ' + p + ' = ' + v(n * p / 100)); }
    return out;
  }

  def('pct-of', {
    group: 'life', name: 'Percent of a number', desc: 'Build any percentage from 10% and 1%', icon: '%',
    lesson: 'percent', how: 'Find 10% first, then build what you need from it.',
    time: function (L) { return [3.5, 5, 6, 7, 7][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var p, n, dec = L >= 4;
      if (L <= 1) { p = r.pick([10, 50]); n = r.int(2, 40) * 10; }
      else if (L === 2) { p = r.pick([25, 20, 5, 1]); n = r.int(1, 12) * (p === 1 ? 100 : 20); }
      else if (L === 3) { p = r.pick([15, 30, 40, 60, 75]); n = r.int(1, 15) * 20; }
      else if (L === 4) { p = r.int(1, 19) * 5; n = r.int(1, 50) * 10; }
      else if (L === 5) { p = r.pick([4, 8, 12, 16, 24, 32, 36, 44, 48, 2, 6]); n = r.pick([25, 50, 75, 250]); }
      else {
        p = r.int(1, L >= 10 ? 199 : 99);
        n = r.int(11, Math.min(99999, 300 * Math.pow(2, grow(L, 6, 2, 8))));
      }
      var ans = m.round(p * n / 100, 2);
      var o = { q: t('{p}% of {n}', { p: p, n: f(n) }), a: ans, steps: pctSteps(p, n), meta: ['pct', p, n] };
      if (dec) { o.fmt = 'dec'; o.dp = 2; }
      return o;
    }
  });

  def('pct-change', {
    group: 'life', name: 'Percent up and down', desc: 'Raises, discounts, and working backwards', icon: '\u00B1%',
    unlock: un('pct-of', 3), lesson: 'percent-change',
    time: function (L) { return [6, 7, 8, 10, 11][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 5 ? L : r.int(1, 6), s = 1 + grow(L, 6, 2, 20);
      var n, p, q2, o;
      if (v === 1) { p = r.pick([10, 20, 50, 100]); n = r.int(2, 30 * s) * 10; return { q: t('Increase {n} by {p}%', { n: f(n), p: p }), a: n + n * p / 100, meta: ['pctseq', n, [p]] }; }
      if (v === 2) { p = r.pick([10, 20, 25, 50]); n = r.int(1, 25 * s) * 20; return { q: t('Decrease {n} by {p}%', { n: f(n), p: p }), a: n - n * p / 100, meta: ['pctseq', n, [-p]] }; }
      if (v === 3) {
        p = r.pick([5, 10, 20, 25, 50, 75, 100]); n = r.int(1, 20 * s) * 20;
        if (r.chance(0.5)) return { q: t('From {a} up to {b}. Rise in percent?', { a: f(n), b: f(n + n * p / 100) }), a: p, unit: '%', meta: ['pctdelta', n, n + n * p / 100] };
        if (p === 100) p = 50;
        return { q: t('From {a} down to {b}. Fall in percent?', { a: f(n), b: f(n - n * p / 100) }), a: p, unit: '%', meta: ['pctdelta', n, n - n * p / 100] };
      }
      if (v === 4) {
        p = r.pick([10, 20, 25, 40, 50]); n = r.int(1, 25 * s) * 20;
        return { q: t('After {p}% off, the price is {x}. What was it before?', { p: p, x: f(n - n * p / 100) }), a: n, steps: [(100 - p) + '% = ' + f(n - n * p / 100), '1% = ' + f(m.round(n / 100, 2)), '100% = ' + f(n)], meta: ['pctrev', n - n * p / 100, -p] };
      }
      if (v === 5) {
        p = r.pick([10, 20, 25, 50]); n = r.int(1, 25 * s) * 20;
        return { q: t('After a {p}% rise it is {x}. What was it before?', { p: p, x: f(n + n * p / 100) }), a: n, steps: [(100 + p) + '% = ' + f(n + n * p / 100), '1% = ' + f(m.round(n / 100, 2)), '100% = ' + f(n)], meta: ['pctrev', n + n * p / 100, p] };
      }
      p = r.pick([10, 20, 50]); q2 = r.pick([10, 20, 50]); n = r.int(1, 10 * s) * 100;
      o = { q: t('Increase {n} by {p}%, then decrease the result by {q}%', { n: f(n), p: p, q: q2 }), a: n * (100 + p) * (100 - q2) / 10000, meta: ['pctseq', n, [p, -q2]] };
      return o;
    }
  });

  // ── Money ──────────────────────────────────────────────────────────────
  def('tip-split', {
    group: 'life', name: 'Tips and splitting bills', desc: 'What do you leave, and what does each person owe?', icon: '\u00F7$',
    unlock: un('pct-of', 2), lesson: 'percent',
    time: function (L) { return [5, 7, 6, 10][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 4 ? L : r.int(1, 4), b, p, k, c;
      if (v === 1) {
        if (L <= 4) { b = r.int(2, 20) * 1000; p = 10; } else { b = r.int(60, 60 * L) * 20; p = r.pick([10, 15, 20]); }
        return { q: t('Bill {b}. Tip {p}%. How much is the tip?', { b: money(b), p: p }), a: b * p / 10000, fmt: 'dec', dp: 2, fix: true, meta: ['tip', b, p, 1, 'tip'] };
      }
      if (v === 2) {
        if (L <= 4) { b = r.int(1, 12) * 2000; p = r.pick([10, 15, 20]); } else { b = r.int(60, 60 * L) * 20; p = r.pick([10, 15, 18, 20, 25]); if (p === 18) b = r.int(10, 12 * L) * 100; }
        return { q: t('Bill {b}. Tip {p}%. Total to pay?', { b: money(b), p: p }), a: (b + b * p / 100) / 100, fmt: 'dec', dp: 2, fix: true, meta: ['tip', b, p, 1, 'total'] };
      }
      if (v === 3) {
        k = r.int(2, 6 + grow(L, 5, 2, 6)); c = r.int(300, 2500 + 500 * grow(L, 5, 1, 20));
        if (L <= 4) c = r.int(4, 30) * 100;
        return { q: t('Split {b} between {k} people. Each pays?', { b: money(c * k), k: k }), a: c / 100, fmt: 'dec', dp: 2, fix: true, meta: ['tip', c * k, 0, k, 'each'] };
      }
      k = r.int(2, 6); p = r.pick([10, 15, 20, 25]);
      b = 2000 * k * r.int(1, 6 + grow(L, 5, 2, 10));
      return { q: t('Bill {b}, plus {p}% tip, split {k} ways. Each pays?', { b: money(b), p: p, k: k }), a: (b + b * p / 100) / k / 100, fmt: 'dec', dp: 2, fix: true, meta: ['tip', b, p, k, 'each'] };
    }
  });

  def('discount', {
    group: 'life', name: 'Discounts and tax', desc: 'Sale prices and adding tax on top', icon: '\u2212%',
    unlock: un('pct-of', 2), lesson: 'percent-change',
    time: function (L) { return [5, 6, 6, 9, 11][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 5 ? L : r.int(1, 6), x, p, q2;
      if (v === 1) { p = r.pick([10, 20, 50]); x = r.int(2, 30) * 1000; return { q: t('{p}% off {x}. You pay?', { p: p, x: money(x) }), a: x * (100 - p) / 10000, fmt: 'dec', dp: 2, fix: true, meta: ['price', x, [-p]] }; }
      if (v === 2) { p = r.pick([15, 25, 30, 40]); x = r.int(1, 20) * 2000; return { q: t('{p}% off {x}. You pay?', { p: p, x: money(x) }), a: x * (100 - p) / 10000, fmt: 'dec', dp: 2, fix: true, meta: ['price', x, [-p]] }; }
      if (v === 3) { p = r.pick([10, 20]); x = r.int(2, 40) * 1000; return { q: t('{x} plus {p}% tax. Total?', { p: p, x: money(x) }), a: x * (100 + p) / 10000, fmt: 'dec', dp: 2, fix: true, meta: ['price', x, [p]] }; }
      if (v === 4) { p = r.pick([19, 7, 8]); x = r.int(1, 30) * 1000; return { q: t('{x} plus {p}% tax. Total?', { p: p, x: money(x) }), a: x * (100 + p) / 10000, fmt: 'dec', dp: 2, fix: true, meta: ['price', x, [p]] }; }
      if (v === 5) {
        p = r.pick([10, 20, 25, 50]); q2 = r.pick([10, 20, 50]); x = r.int(1, 12) * 10000;
        return { q: t('{x} at {p}% off, then another {q}% off. You pay?', { p: p, q: q2, x: money(x) }), a: x * (100 - p) * (100 - q2) / 1000000, fmt: 'dec', dp: 2, fix: true, meta: ['price', x, [-p, -q2]] };
      }
      p = r.int(1, 15) * 5; x = r.int(20, 200 + 100 * grow(L, 6, 1, 30)) * 20;
      return { q: t('{p}% off {x}. You pay?', { p: p, x: money(x) }), a: x * (100 - p) / 10000, fmt: 'dec', dp: 2, fix: true, meta: ['price', x, [-p]] };
    }
  });

  def('change', {
    group: 'life', name: 'Making change', desc: 'Count up from the price to what you handed over', icon: '\u21BA$',
    lesson: 'count-up',
    time: function (L) { return [4, 5, 6, 8, 11][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 2; },
    gen: function (L, r) {
      var items = [], paid, c;
      function note(total) {
        var notes = [500, 1000, 2000, 5000, 10000, 20000, 50000];
        for (var i = 0; i < notes.length; i++) if (notes[i] > total) return notes[i];
        return Math.ceil((total + 1) / 10000) * 10000;
      }
      if (L <= 1) c = r.int(2, 18) * 100;
      else if (L === 2) c = r.int(2, 18) * 100 + 50;
      else if (L === 3) c = r.int(21, 380) * 5;
      else if (L === 4) c = r.int(205, 4800);
      if (L <= 4) { if (c % 100 === 0 && L > 1) c += 35; items.push(c); }
      else {
        var k = Math.min(6, 2 + grow(L, 5, 2, 4));
        for (var i = 0; i < k; i++) items.push(r.int(30, 500 + 150 * grow(L, 5, 1, 10)) * 5);
      }
      var total = m.sum(items);
      paid = note(total);
      if (L >= 4 && r.chance(0.4)) paid = note(paid);
      var q = items.length === 1 ? t('Cost {c}. You pay {p}. Change?', { c: money(total), p: money(paid) })
        : t('You buy {list}. You pay {p}. Change?', { list: items.map(money).join(' + '), p: money(paid) });
      return { q: q, a: (paid - total) / 100, fmt: 'dec', dp: 2, fix: true, meta: ['change', paid, items] };
    }
  });

  // ── Time ───────────────────────────────────────────────────────────────
  def('time-calc', {
    group: 'life', name: 'Clock arithmetic', desc: 'Add time, find durations, cross midnight', icon: 'h:m',
    lesson: 'time-calc', how: 'For a clock time, type hours, the colon, then minutes \u2014 like 14:05.',
    time: function (L) { return [5, 7, 8, 9, 10][Math.min(L, 5) - 1] + grow(L, 6, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 5 ? L : r.int(2, 7), start, add, h, mi, end;
      if (v === 1) {
        start = r.int(6, 20) * 60 + r.int(1, 11) * 5; add = r.int(2, 11) * 5;
        return { q: t('{t} + {m} min', { t: tstr(start), m: add }), a: start + add, fmt: 'time', meta: ['tadd', start, add] };
      }
      if (v === 2) {
        start = r.int(5, 18) * 60 + r.int(0, 11) * 5; h = r.int(1, 4); mi = r.int(1, 11) * 5;
        return { q: t('{t} + {h} h {m} min', { t: tstr(start), h: h, m: mi }), a: start + h * 60 + mi, fmt: 'time', meta: ['tadd', start, h * 60 + mi] };
      }
      if (v === 3) {
        start = r.int(6, 17) * 60 + r.int(0, 59); end = start + r.int(25, 300);
        if (L <= 5) { start -= start % 5; end -= end % 5; }
        return { q: t('From {a} to {b}. How many minutes?', { a: tstr(start), b: tstr(end) }), a: end - start, unit: ' min', meta: ['tdiff', start, end] };
      }
      if (v === 4) {
        start = r.int(10, 23) * 60 + r.int(0, 11) * 5; h = r.int(1, 5); mi = r.int(1, 11) * 5;
        return { q: t('{t} \u2212 {h} h {m} min', { t: tstr(start), h: h, m: mi }), a: start - h * 60 - mi, fmt: 'time', meta: ['tadd', start, -(h * 60 + mi)] };
      }
      if (v === 5) {
        start = r.int(19, 23) * 60 + r.int(0, 59); add = r.int(2, 9) * 60 + r.int(1, 59);
        if (start + add < 1440) add += 300;
        return { q: t('{t} + {h} h {m} min', { t: tstr(start), h: Math.floor(add / 60), m: add % 60 }), a: (start + add) % 1440, fmt: 'time', meta: ['tadd', start, add] };
      }
      if (v === 6) {
        h = r.int(1, 12 + grow(L, 6, 1, 40)); mi = r.int(1, 59);
        return { q: t('How many minutes is {h} h {m} min?', { h: h, m: mi }), a: h * 60 + mi, unit: ' min', meta: ['durmin', h, mi] };
      }
      add = r.int(61, 1380);
      return { q: t('{n} minutes is how many hours and minutes?', { n: add }), note: 'type it like 3:25', a: add, fmt: 'time', meta: ['tadd', 0, add] };
    }
  });

  // ── Units ──────────────────────────────────────────────────────────────
  var METRIC = [['km', 'm', 1000], ['m', 'cm', 100], ['kg', 'g', 1000], ['L', 'ml', 1000], ['cm', 'mm', 10]];
  var TIMEU = [['h', 'min', 60], ['min', 's', 60], ['days', 'h', 24], ['weeks', 'days', 7]];

  def('units', {
    group: 'life', name: 'Unit conversions', desc: 'Metric, time, temperature, speed', icon: 'km',
    unlock: un('mul-2x1', 2), lesson: 'units',
    time: function (L) { return [4, 5, 6, 8, 9, 8][Math.min(L, 6) - 1] + grow(L, 7, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 6 ? L : r.int(1, 7), u, val, big = 1 + grow(L, 7, 2, 20);
      function make(val2, from, to, num, den, off, neg) {
        var ans = m.round(val2 * num / den + (off || 0), 3);
        var o = { q: t('{v} {from} = ? {to}', { v: f(val2), from: from, to: to }), a: ans, unit: ' ' + to, meta: ['conv', val2, num, den, off || 0] };
        if (!Number.isInteger(ans)) { o.fmt = 'dec'; o.dp = 3; }
        if (neg) o.neg = true;
        return o;
      }
      if (v === 1) { u = r.pick(METRIC); val = r.int(2, 30 * big); return make(val, u[0], u[1], u[2], 1); }
      if (v === 2) { u = r.pick(METRIC); val = r.int(2, 99 * big) * u[2] / (u[2] >= 100 ? 20 : 2); var o = make(val, u[1], u[0], 1, u[2]); o.fmt = 'dec'; o.dp = 3; return o; }
      if (v === 3) { u = r.pick(TIMEU); val = r.int(2, 12 * big); return make(val, u[0], u[1], u[2], 1); }
      if (v === 4) { val = r.int(-2, 8 + big) * 5; return make(val, '\u00B0C', '\u00B0F', 9, 5, 32, false); }
      if (v === 5) { val = 32 + 9 * r.int(-1, 9 + big); return make(val, '\u00B0F', '\u00B0C', 5, 9, -160 / 9, true); }
      if (v === 6) {
        if (r.chance(0.5)) { val = r.int(1, 8 * big) * 18; return make(val, 'km/h', 'm/s', 5, 18); }
        val = r.int(1, 8 * big) * 5; return make(val, 'm/s', 'km/h', 18, 5);
      }
      val = r.int(2, 9 * big);
      return r.chance(0.5) ? make(val, 'm\u00B2', 'cm\u00B2', 10000, 1) : make(val, 'L', 'cm\u00B3', 1000, 1);
    }
  });

  // ── Estimation ─────────────────────────────────────────────────────────
  function sig(x, n) {
    if (x === 0) return 0;
    var p = Math.pow(10, Math.floor(Math.log(Math.abs(x)) / Math.LN10) - (n - 1));
    return Math.round(x / p) * p;
  }

  def('estimate', {
    group: 'life', name: 'Estimation', desc: 'Close enough, fast: round first, then compute', icon: '\u2248', engine: 'choice', layout: 'grid',
    lesson: 'estimate', how: 'Do not work it out exactly. Round the numbers and pick the closest answer.',
    time: function (L) { return Math.max(5, [6, 8, 9, 9, 10][Math.min(L, 5) - 1] - grow(L, 8, 4, 4)); },
    gen: function (L, r) {
      var v = L <= 5 ? L : r.int(2, 6), a, b, exact, q, d = grow(L, 6, 3, 4);
      for (var guard = 0; guard < 200; guard++) {
        if (v === 1) { a = r.int(12, 99); b = r.int(3, 9); exact = a * b; q = f(a) + ' ' + T + ' ' + f(b); }
        else if (v === 2) { a = r.int(12, 99); b = r.int(12, 99); exact = a * b; q = f(a) + ' ' + T + ' ' + f(b); }
        else if (v === 3) { a = m.nd(r, 3 + d); b = m.nd(r, 2); exact = a * b; q = f(a) + ' ' + T + ' ' + f(b); }
        else if (v === 4) { b = r.int(12, 99); a = m.nd(r, 4 + d); exact = a / b; q = f(a) + ' ' + D + ' ' + f(b); }
        else if (v === 5) {
          var k = r.int(4, 6), list = [];
          for (var i = 0; i < k; i++) list.push(m.nd(r, 3 + (d > 1 ? 1 : 0)));
          exact = m.sum(list); q = list.map(function (n) { return f(n); }).join(' + ');
        }
        else { a = m.nd(r, 3 + d); b = r.int(3, 97); exact = a * b / 100; q = t('{p}% of {n}', { p: b, n: f(a) }); }
        // spread of the wrong options tightens as levels rise
        var fac = L <= 3 ? [0.25, 0.5, 2, 4] : L <= 7 ? [0.5, 0.7, 1.5, 2] : [0.7, 0.8, 1.25, 1.5];
        var right = sig(exact, 2), vals = [right];
        r.shuffle(fac).forEach(function (x) { var c = sig(right * x, 2); if (vals.length < 4 && vals.indexOf(c) < 0) vals.push(c); });
        if (vals.length < 4 || right <= 0) continue;
        // the right option must be clearly the closest
        var gapRight = Math.abs(right - exact), ok = true;
        for (var j = 1; j < vals.length; j++) if (Math.abs(vals[j] - exact) < gapRight * 3 + 1e-9) ok = false;
        if (!ok) continue;
        var sorted = vals.slice().sort(function (x, y) { return x - y; });
        return { q: q, note: 'which is closest?', options: sorted.map(function (n) { return f(n); }), vals: sorted, a: sorted.indexOf(right), meta: ['est', exact] };
      }
      return { q: '48 ' + T + ' 21', note: 'which is closest?', options: ['250', '500', '1000', '2000'], vals: [250, 500, 1000, 2000], a: 2, meta: ['est', 1008] };
    }
  });

  def('unit-price', {
    group: 'life', name: 'Better deal', desc: 'Which offer is cheaper per item?', icon: '$/1', engine: 'choice', layout: 'list',
    unlock: un('div-tables', 3), lesson: 'unit-price',
    time: function (L) { return [5, 6, 8][Math.min(L, 3) - 1] + grow(L, 4, 1, 20) * 0.5; },
    gen: function (L, r) {
      var q1, c1, q2, c2;
      for (var guard = 0; guard < 200; guard++) {
        if (L <= 1) {
          q1 = r.int(2, 8); c1 = r.int(4, 40) * 25;
          if (r.chance(0.5)) { q2 = q1; c2 = c1 + r.pick([-50, -25, 25, 50]); } else { q2 = q1 + r.pick([-1, 1]); c2 = c1; }
        } else if (L === 2) {
          q1 = r.int(2, 6); c1 = r.int(4, 40) * 25; q2 = q1 * 2; c2 = c1 * 2 + r.pick([-100, -50, 50, 100]);
        } else {
          q1 = r.int(2, 12); q2 = r.int(2, 12); c1 = r.int(4, 80) * 25;
          var spread = Math.max(0.04, 0.3 - 0.02 * L);
          c2 = Math.round(c1 / q1 * q2 * (1 + (r.chance(0.5) ? 1 : -1) * r.int(4, 100) / 100 * spread * 3) / 5) * 5;
        }
        if (q2 < 1 || c2 <= 0 || c1 * q2 === c2 * q1 || (q1 === q2 && c1 === c2)) continue;
        return {
          q: t('Which is the better deal?'),
          options: [t('{k} for {c}', { k: q1, c: money(c1) }), t('{k} for {c}', { k: q2, c: money(c2) })],
          a: c1 * q2 < c2 * q1 ? 0 : 1, meta: ['deal', q1, c1, q2, c2]
        };
      }
      return { q: t('Which is the better deal?'), options: [t('{k} for {c}', { k: 2, c: money(300) }), t('{k} for {c}', { k: 3, c: money(400) })], a: 1, meta: ['deal', 2, 300, 3, 400] };
    }
  });

  // ── Averages, ratios, rates ────────────────────────────────────────────
  def('average', {
    group: 'life', name: 'Averages', desc: 'Find the middle of a handful of numbers', icon: 'x\u0304',
    unlock: un('add-2d', 4), lesson: 'average',
    time: function (L) { return [4, 6, 9, 11][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var k = L <= 1 ? 2 : L === 2 ? 3 : L === 3 ? 4 : Math.min(9, 5 + grow(L, 5, 3, 4));
      var base = L <= 2 ? r.int(5, 15) : r.int(20, Math.min(9000, 80 * Math.pow(2, grow(L, 5, 2, 7))));
      var spread = L <= 2 ? 6 : Math.min(40, 10 + L * 2), list = [], total = 0;
      for (var i = 0; i < k - 1; i++) { var x = Math.max(1, base + r.int(-spread, spread)); list.push(x); total += x; }
      // last number makes the total divisible by k
      var last = Math.max(1, base + r.int(-spread, spread));
      last += (k - (total + last) % k) % k;
      list.push(last); total += last;
      return { q: t('Average of {list}', { list: list.map(function (n) { return f(n); }).join(', ') }), a: total / k, meta: ['avg', list] };
    }
  });

  def('ratio', {
    group: 'life', name: 'Ratios and scaling', desc: 'Recipes, shares, and "if 3 cost \u2026"', icon: 'a:b',
    unlock: un('mul-tables', 4), lesson: 'ratio',
    time: function (L) { return [5, 7, 8, 9][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 4 ? L : r.int(1, 5), s = 1 + grow(L, 5, 2, 20), a, b, k, n;
      if (v === 1) { a = r.int(2, 9); b = r.int(2, 9); if (a === b) b += 1; k = r.int(2, 9 * s); return { q: a + ' : ' + b + ' = ' + f(a * k) + ' : ?', a: b * k, meta: ['prop', a, b, a * k] }; }
      if (v === 2) {
        a = r.pick([2, 4, 5, 6, 8]); k = r.int(2, 12); n = r.pick([2, 3, 5, 6, 10, 12].filter(function (x) { return x !== a; }));
        b = a * 25 * r.int(1, 8 * s);
        return { q: t('A recipe for {a} people needs {b} g of flour. How much for {c} people?', { a: a, b: f(b), c: n }), a: b / a * n, unit: ' g', meta: ['prop', a, b, n] };
      }
      if (v === 3) {
        a = r.int(1, 5); b = r.int(a + 1, 9); k = r.int(2, 20 * s);
        return { q: t('Split {n} in the ratio {a} : {b}. How big is the larger share?', { n: f((a + b) * k), a: a, b: b }), a: b * k, meta: ['share', (a + b) * k, [a, b]] };
      }
      if (v === 4) {
        a = r.int(2, 9); n = r.int(2, 12); if (n === a) n += 1; k = r.int(2, 40 * s) * 25;
        return { q: t('{a} items cost {b}. What do {c} cost?', { a: a, b: money(a * k), c: n }), a: n * k / 100, fmt: 'dec', dp: 2, fix: true, meta: ['prop', a, a * k / 100, n] };
      }
      a = r.int(1, 4); b = r.int(a + 1, 6); n = r.int(b + 1, 9); k = r.int(2, 20 * s);
      return { q: t('Split {n} in the ratio {a} : {b} : {c}. How big is the largest share?', { n: f((a + b + n) * k), a: a, b: b, c: n }), a: n * k, meta: ['share', (a + b + n) * k, [a, b, n]] };
    }
  });

  def('rate', {
    group: 'life', name: 'Speed, distance, time', desc: 'How far, how fast, how long', icon: 'km/h',
    unlock: un('div-tables', 4), lesson: 'rate',
    time: function (L) { return [5, 7, 8, 9][Math.min(L, 4) - 1] + grow(L, 5, 1, 20) * 1.5; },
    gen: function (L, r) {
      var v = L <= 4 ? L : r.int(1, 4), s = 1 + grow(L, 5, 3, 10), sp, mins, d, c;
      if (v === 1) {
        sp = r.int(3, 12 * s) * 10; mins = r.pick(L <= 4 ? [60, 120, 180, 30, 90] : [30, 90, 45, 150, 20, 40, 15]);
        if ((sp * mins) % 60) sp = sp - (sp % 60) + 60;
        return { q: t('{v} km/h for {t}. How many km?', { v: sp, t: K.dur(mins) }), a: sp * mins / 60, unit: ' km', meta: ['dist', sp, mins] };
      }
      if (v === 2) {
        sp = r.pick([30, 40, 60, 80, 90, 100, 120]); mins = r.int(1, 12 * s) * 15;
        if ((sp * mins) % 60) mins = mins - (mins % 60) + 60;
        return { q: t('{d} km at {v} km/h. How many minutes?', { d: f(sp * mins / 60), v: sp }), a: mins, unit: ' min', meta: ['mins', sp * mins / 60, sp] };
      }
      if (v === 3) {
        sp = r.int(2, 14 * s) * 10; mins = r.pick([30, 90, 120, 20, 40, 45, 15, 150]);
        if ((sp * mins) % 60) sp = sp - (sp % 60) + 60;
        return { q: t('{d} km in {t}. What speed in km/h?', { d: f(sp * mins / 60), t: K.dur(mins) }), a: sp, unit: ' km/h', meta: ['speed', sp * mins / 60, mins] };
      }
      c = r.int(4, 12); d = r.int(1, 16 * s) * 50;
      return { q: t('A car uses {c} L per 100 km. How many litres for {d} km?', { c: c, d: f(d) }), a: c * d / 100, fmt: 'dec', dp: 2, unit: ' L', meta: ['fuel', c, d] };
    }
  });
  K.dur = function (mins) {
    var h = Math.floor(mins / 60), mm = mins % 60;
    if (!h) return t('{m} min', { m: mm });
    if (!mm) return t('{h} h', { h: h });
    return t('{h} h {m} min', { h: h, m: mm });
  };

  def('interest', {
    group: 'life', name: 'Interest and growth', desc: 'Simple interest, compounding, doubling time', icon: '%\u2191',
    unlock: un('pct-of', 3), lesson: 'interest',
    time: function (L) { return [5, 7, 8, 11, 14, 6][Math.min(L, 6) - 1] + grow(L, 7, 1, 20); },
    gen: function (L, r) {
      var v = L <= 6 ? L : r.int(2, 6), P, rt, y, s = 1 + grow(L, 7, 2, 20);
      if (v === 1) { P = r.int(1, 20 * s) * 500; rt = r.int(1, 8); return { q: t('{P} at {r}% a year. Interest after 1 year?', { P: f(P), r: rt }), a: P * rt / 100, meta: ['simple', P, rt, 1, 'i'] }; }
      if (v === 2) { P = r.int(1, 20 * s) * 500; rt = r.int(2, 8); y = r.int(2, 6); return { q: t('{P} at {r}% simple interest. Interest after {y} years?', { P: f(P), r: rt, y: y }), a: P * rt * y / 100, meta: ['simple', P, rt, y, 'i'] }; }
      if (v === 3) { P = r.int(1, 20 * s) * 500; rt = r.int(2, 8); y = r.int(2, 6); return { q: t('{P} at {r}% simple interest. Total after {y} years?', { P: f(P), r: rt, y: y }), a: P + P * rt * y / 100, meta: ['simple', P, rt, y, 't'] }; }
      if (v === 4) { rt = r.pick([10, 20, 50, 5]); P = r.int(1, 10 * s) * (rt === 5 ? 400 : 100); return { q: t('{P} grows {r}% a year, compounded. Value after 2 years?', { P: f(P), r: rt }), a: P * (100 + rt) * (100 + rt) / 10000, meta: ['compound', P, rt, 2] }; }
      if (v === 5) { rt = r.pick([10, 20, 50, 100]); P = r.int(1, 10 * s) * 1000; return { q: t('{P} grows {r}% a year, compounded. Value after 3 years?', { P: f(P), r: rt }), a: P * Math.pow(100 + rt, 3) / 1000000, meta: ['compound', P, rt, 3] }; }
      rt = r.pick([2, 3, 4, 6, 8, 9, 12]);
      return { q: t('Roughly how many years for money to double at {r}% a year?', { r: rt }), note: 'rule of 72', a: 72 / rt, meta: ['rule72', rt] };
    }
  });

  // ── Calendar ───────────────────────────────────────────────────────────
  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  K.DAYS = DAYS; K.MONTHS = MONTHS;
  K.ord = function (n) {
    if (MR.dict[MR.lang] && MR.dict[MR.lang].__ord) return MR.dict[MR.lang].__ord(n);
    var v = n % 100;
    return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][Math.min(n % 10, 4) % 4] || 'th');
  };
  // Sakamoto: 0 = Sunday
  function dow(y, mo, d) {
    var tt = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
    if (mo < 3) y -= 1;
    return (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + tt[mo - 1] + d) % 7;
  }
  function daysIn(y, mo) { return [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]; }

  def('weekday', {
    group: 'life', name: 'Day of the week', desc: 'From "in 45 days" to any date in history', icon: 'Mon', engine: 'choice', layout: 'grid',
    unlock: un('add-2d', 3), lesson: 'weekday',
    time: function (L) { return [7, 8, 20, 25, 30][Math.min(L, 5) - 1] + grow(L, 6, 2, 5) * 3; },
    n: function (L) { return L <= 2 ? 10 : 6; },
    gen: function (L, r) {
      var opts = DAYS.map(function (d) { return t(d); });
      var start, n, y, mo, d;
      if (L <= 1) {
        start = r.int(0, 6); n = r.int(8, 31);
        return { q: t('The 1st of the month is a {day}. What day is the {n}?', { day: t(DAYS[start]), n: K.ord(n) }), options: opts, a: (start + n - 1) % 7, meta: ['wdoff', start, n - 1] };
      }
      if (L === 2) {
        start = r.int(0, 6); n = r.int(9, 100);
        return { q: t('Today is {day}. What day is it in {n} days?', { day: t(DAYS[start]), n: n }), options: opts, a: (start + n) % 7, meta: ['wdoff', start, n] };
      }
      if (L === 3) y = r.int(2024, 2027);
      else if (L === 4) y = r.int(2000, 2099);
      else if (L === 5) y = r.int(1900, 2099);
      else y = r.int(1600, 2399);
      mo = r.int(1, 12); d = r.int(1, daysIn(y, mo));
      return { q: t('{d} {month} {y}', { d: d, month: t(MONTHS[mo - 1]), y: y }), note: 'which day of the week?', options: opts, a: (dow(y, mo, d) + 6) % 7, meta: ['wddate', y, mo, d] };
    }
  });

  // ── Mixed review: every question from a different skill ────────────────
  def('boss-math', {
    group: 'mixed', name: 'Mixed review', desc: 'A shuffle of everything you have unlocked. Mixing is what makes it stick.', icon: '\u2605', engine: 'mix',
    unlock: un('add-2d', 3), special: true,
    how: 'Each question comes from a different skill, at your own level in it.',
    n: function (L) { return 10 + Math.min(10, Math.floor(L / 3)); },
    time: 8,
    pace: function (L) { return Math.max(0.6, 1.1 - 0.02 * L); },
    gen: function (L, r) {
      var pool = MR.skillList.filter(function (s) {
        return s.domain === 'math' && (s.engine === 'numeric' || s.engine === 'choice') && MR.levels.unlocked(s);
      });
      var n = 10 + Math.min(10, Math.floor(L / 3)), out = [];
      var frac = Math.min(1, 0.5 + 0.05 * L);
      var order = r.shuffle(pool);
      for (var i = 0; i < n; i++) {
        var s = order[i % order.length];
        var st = MR.state && MR.state.skills[s.id];
        var top = st ? Math.max(1, st.lv - 1) : 1;
        out.push({ id: s.id, lv: Math.max(1, Math.round(top * frac)) });
      }
      return out;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
