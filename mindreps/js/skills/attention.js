/* MindReps — attention & speed. Problem generators only (pure, seeded, no DOM);
 * the screens live in js/engines/attention.js.
 *
 * Per-question skills use the shared `items` engine with an ask kind; tasks
 * where one trial depends on the last (task switching, go/no-go, the digit
 * stream, the symbol code) generate a whole round at once.
 *
 * Every deadline and display time shrinks with the level down to a floor a
 * person can still meet; after that, set sizes, conflict rates and rule
 * complexity carry the difficulty. All formulas are valid for any level >= 1. */
(function (g) {
  'use strict';
  var MR = g.MR, t = MR.t;
  var A = MR.att = {};

  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  // shrink `start` by `factor` per level, never below `floor`
  function decay(L, start, factor, floor) { return Math.max(floor, Math.round(start * Math.pow(factor, Math.max(1, L) - 1))); }
  function pace(L, start, factor, floor) { return Math.max(floor, Math.round(start * Math.pow(factor, Math.max(1, L) - 1) * 100) / 100); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function def(id, o) { o.id = id; o.domain = 'attention'; return MR.registerSkill(o); }
  function un(skill, level) { return { skill: skill, level: level }; }
  A.decay = decay;

  // ═══ CONTROL ═══════════════════════════════════════════════════════════

  // ── Colour-word interference ───────────────────────────────────────────
  A.COLORS = ['red', 'blue', 'green', 'yellow'];
  A.COLOR_NAMES = ['Red', 'Blue', 'Green', 'Yellow'];

  def('colour-word', {
    group: 'control', engine: 'items', ask: 'att-stroop',
    name: 'Colour or word', desc: 'Tap the ink colour while the word shouts a different one', icon: 'Aa',
    how: 'Tap the colour the word is printed in, not what it says. From level 5, a boxed word flips the rule: tap what it says.',
    n: function (L) { return L < 6 ? 30 : 36; },
    time: function (L) { return pace(L, 1.45, 0.97, 0.7); },
    gen: function (L, r) {
      var word = r.int(0, 3), inc = r.chance(A.stroopMix(L));
      var ink = inc ? (word + r.int(1, 3)) % 4 : word;
      var read = L >= 5 && r.chance(Math.min(0.4, 0.15 + 0.025 * (L - 5)));
      return { word: word, ink: ink, read: read ? 1 : 0, a: read ? word : ink, deadline: decay(L, 3200, 0.93, 900), fore: 300 + r.int(0, 200) };
    }
  });
  // share of trials where word and ink disagree
  A.stroopMix = function (L) { return Math.min(0.85, 0.4 + 0.05 * L); };

  // ── Flanker arrows ─────────────────────────────────────────────────────
  A.flankerMix = function (L) { return Math.min(0.7, 0.35 + 0.04 * L); };
  def('flanker', {
    group: 'control', engine: 'items', ask: 'att-flanker', unlock: un('colour-word', 2),
    name: 'Middle arrow', desc: 'Follow the centre arrow and ignore its noisy neighbours', icon: '<<>',
    how: 'Which way does the MIDDLE arrow point? From level 8, a boxed row means: answer the opposite way.',
    n: 40,
    time: function (L) { return pace(L, 0.95, 0.97, 0.45); },
    gen: function (L, r) {
      var dir = r.int(0, 1), x = r.next(), pInc = A.flankerMix(L);
      var type = x < pInc ? 2 : x < pInc + 0.15 ? 1 : 0;            // 0 same way, 1 neutral bars, 2 opposite
      var side = L <= 2 ? 2 : r.pick([1, 2, 2, 3]);
      var rev = L >= 8 && r.chance(Math.min(0.4, 0.2 + 0.02 * (L - 8)));
      var jit = L >= 6 ? Math.min(1, 0.3 + 0.07 * (L - 6)) : 0;
      return {
        dir: dir, type: type, side: side, fl: type === 2 ? 1 - dir : type === 1 ? 2 : dir, rev: rev ? 1 : 0,
        big: L >= 5 ? r2(Math.min(1.5, 1.1 + 0.04 * (L - 5))) : 1,
        dx: jit ? r2((r.next() * 2 - 1) * jit) : 0, dy: jit ? r2((r.next() * 2 - 1) * jit) : 0,
        a: rev ? 1 - dir : dir, deadline: decay(L, 2500, 0.92, 650), fore: 350 + r.int(0, 300)
      };
    }
  });

  // ── Number-size conflict ───────────────────────────────────────────────
  A.sizeMix = function (L) { return Math.min(0.8, 0.4 + 0.05 * L); };
  def('size-conflict', {
    group: 'control', engine: 'items', ask: 'att-size', unlock: un('colour-word', 3),
    name: 'Big number, small print', desc: 'Pick the larger value when the print size lies', icon: '2>9',
    how: 'Tap the number that is worth more, however small it is printed. From level 6, a boxed question asks for the bigger PRINT instead.',
    n: 40,
    time: function (L) { return pace(L, 0.95, 0.97, 0.45); },
    gen: function (L, r) {
      var digits = L <= 6 ? 1 : L <= 13 ? 2 : 3;
      var lo = digits === 1 ? 1 : Math.pow(10, digits - 1), hi = Math.pow(10, digits) - 1;
      var maxGap = digits === 1 ? Math.max(1, 6 - L) + 1 : Math.max(2, Math.round((hi - lo) * Math.max(0.03, 0.4 - 0.03 * L)));
      var a = r.int(lo, hi), gap = r.int(1, maxGap), b = a + gap <= hi ? a + gap : a - gap;
      if (b < lo || b === a) b = a < hi ? a + 1 : a - 1;
      var small = Math.min(a, b), large = Math.max(a, b);
      var task = L >= 6 && r.chance(Math.min(0.5, 0.2 + 0.04 * (L - 6))) ? 1 : 0;   // 0 bigger value, 1 bigger print
      var x = r.next(), pInc = A.sizeMix(L);
      var rel = x < pInc ? 2 : (task === 0 && x < pInc + 0.1 ? 1 : 0);              // 2 conflict, 1 same print, 0 agree
      var sc = r2(Math.min(0.78, 0.46 + 0.015 * L));
      var largeSc = rel === 1 ? 0.8 : rel === 0 ? 1 : sc, smallSc = rel === 1 ? 0.8 : rel === 0 ? sc : 1;
      var largeLeft = r.chance(0.5);
      var ls = largeLeft ? largeSc : smallSc, rs = largeLeft ? smallSc : largeSc;
      return {
        l: largeLeft ? large : small, r: largeLeft ? small : large, ls: ls, rs: rs, task: task, rel: rel,
        a: task === 0 ? (largeLeft ? 0 : 1) : (ls > rs ? 0 : 1),
        deadline: decay(L, 2800, 0.92, 700), fore: 300 + r.int(0, 250)
      };
    }
  });

  // ── Go / no-go ─────────────────────────────────────────────────────────
  // shapes: 0 circle, 1 square, 2 triangle, 3 diamond, 4 star, 5 hexagon
  A.SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon'];
  A.SHAPE_NAMES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon'];
  A.SHAPE_PLURAL = ['circles', 'squares', 'triangles', 'diamonds', 'stars', 'hexagons'];

  function gngRule(L, r) {
    var s = r.shuffle([0, 1, 2, 3, 4, 5]);
    if (L <= 2) return { type: 'shape', set: s.slice(0, 2), nogo: [s[1]], combo: [] };
    if (L <= 4) return { type: 'shape', set: s.slice(0, 4), nogo: [s[3]], combo: [] };
    if (L <= 6) return { type: 'shape', set: s.slice(0, 5), nogo: [s[3], s[4]], combo: [] };
    if (L >= 10 && L % 2 === 0) return { type: 'repeat', set: s.slice(0, 4), nogo: [], combo: [] };
    return { type: 'combo', set: s.slice(0, 3), nogo: [], combo: L >= 13 ? [[s[0], 1], [s[1], 0]] : [[s[0], 1]] };
  }
  // is this trial a no-go under the rule? (prev = shape of the trial before, or -1)
  A.gngNoGo = function (rule, s, f, prev) {
    var i;
    if (rule.type === 'shape') return rule.nogo.indexOf(s) >= 0;
    if (rule.type === 'repeat') return s === prev;
    for (i = 0; i < rule.combo.length; i++) if (rule.combo[i][0] === s && rule.combo[i][1] === f) return true;
    return false;
  };
  A.gngShare = function (L) { return Math.min(0.85, 0.68 + 0.02 * L); };          // share of go trials
  function gngCount(L) { return 44 + Math.min(16, 2 * Math.floor(L / 3)); }

  def('go-nogo', {
    group: 'control', engine: 'att-gonogo',
    name: 'Go / no-go', desc: 'Tap fast for most shapes, hold back for the forbidden one', icon: 'go',
    how: 'Tap as soon as a shape appears, unless it is the one you were told to leave alone. The rule is shown before each round.',
    n: gngCount,
    time: function (L) { return pace(L, 0.6, 0.975, 0.38); },
    gen: function (L, r) {
      var n = gngCount(L), nGo = Math.round(n * A.gngShare(L)), nNo = n - nGo;
      var rule = gngRule(L, r), win = decay(L, 1100, 0.94, 550);
      // where the no-go trials fall: never first or second, never three in a row
      var flags = null, tries, i, k;
      for (tries = 0; tries < 60 && !flags; tries++) {
        var f = [], picks = r.sample(Array.apply(null, { length: n - 2 }).map(function (_, j) { return j + 2; }), nNo), bad = false;
        for (i = 0; i < n; i++) f.push(1);
        picks.forEach(function (p) { f[p] = 0; });
        for (i = 2; i < n; i++) if (!f[i] && !f[i - 1] && !f[i - 2]) bad = true;
        if (!bad) flags = f;
      }
      if (!flags) {
        flags = [];
        for (i = 0; i < n; i++) flags.push(1);
        for (k = 0; k < nNo; k++) flags[2 + Math.floor(k * (n - 2) / nNo)] = 0;
      }
      var goShapes = rule.set.filter(function (s) { return rule.nogo.indexOf(s) < 0; });
      var trials = [], prev = -1;
      for (i = 0; i < n; i++) {
        var go = flags[i], s, fill = 1, guard = 0;
        if (rule.type === 'shape') s = go ? r.pick(goShapes) : r.pick(rule.nogo);
        else if (rule.type === 'repeat') {
          if (go) { do { s = r.pick(rule.set); } while (s === prev && guard++ < 50); if (s === prev) s = rule.set[(rule.set.indexOf(prev) + 1) % rule.set.length]; }
          else s = prev;
        } else if (go) {
          // lures share the shape or the fill of a forbidden combination
          do {
            if (r.chance(0.6)) { var c = r.pick(rule.combo); if (r.chance(0.5)) { s = c[0]; fill = 1 - c[1]; } else { s = r.pick(rule.set); fill = c[1]; } }
            else { s = r.pick(rule.set); fill = r.int(0, 1); }
          } while (A.gngNoGo(rule, s, fill, prev) && guard++ < 80);
          if (A.gngNoGo(rule, s, fill, prev)) { s = rule.set[2]; fill = 1; }
        } else { var c2 = r.pick(rule.combo); s = c2[0]; fill = c2[1]; }
        trials.push({ s: s, f: fill, go: go, gap: r.int(350, 650) });
        prev = s;
      }
      return { rule: rule, win: win, nGo: nGo, nNo: nNo, trials: trials };
    }
  });

  // ── Task switching ─────────────────────────────────────────────────────
  // task 0: odd (left) / even (right); 1: low (left) / high (right); 2: multiple of 3? no (left) / yes (right)
  A.TASKS = [
    { cue: 'Odd or even?', l: 'Odd', r: 'Even' },
    { cue: 'Low or high?', l: 'Low', r: 'High' },
    { cue: 'Multiple of 3?', l: 'No', r: 'Yes' }
  ];
  A.switchAnswer = function (task, d) {
    return task === 0 ? (d % 2 === 0 ? 1 : 0) : task === 1 ? (d > 5 ? 1 : 0) : (d % 3 === 0 ? 1 : 0);
  };
  A.switchRate = function (L) { return Math.min(0.55, 0.2 + 0.05 * (L - 1)); };
  function switchCount(L) { return 28 + Math.min(12, L); }

  def('task-switch', {
    group: 'control', engine: 'att-switch', unlock: un('flanker', 3),
    name: 'Task switching', desc: 'Odd or even? Low or high? The question keeps changing', icon: 'A/B',
    how: 'Read the question above the digit, then answer left or right. Low means below 5, high means above 5. The question changes without warning.',
    n: switchCount,
    time: function (L) { return pace(L, 1.3, 0.97, 0.7); },
    gen: function (L, r) {
      var n = switchCount(L), nt = L >= 8 ? 3 : 2;
      var nsw = Math.max(3, Math.round((n - 1) * A.switchRate(L)));
      var sw = {}, i, task = r.int(0, nt - 1), prev = 0, trials = [];
      r.sample(Array.apply(null, { length: n - 1 }).map(function (_, j) { return j + 1; }), nsw).forEach(function (p) { sw[p] = 1; });
      for (i = 0; i < n; i++) {
        if (sw[i]) task = (task + r.int(1, nt - 1)) % nt;
        var d, guard = 0;
        do {
          if (task === 2) d = r.chance(0.5) ? r.pick([3, 6, 9]) : r.pick([1, 2, 4, 7, 8]);
          else d = r.pick([1, 2, 3, 4, 6, 7, 8, 9]);
        } while (d === prev && guard++ < 50);
        prev = d;
        trials.push({ k: task, d: d, a: A.switchAnswer(task, d), sw: sw[i] ? 1 : 0 });
      }
      return { nt: nt, nsw: nsw, lead: Math.max(0, 600 - 80 * (L - 1)), deadline: decay(L, 3500, 0.93, 900), trials: trials };
    }
  });

  // ── Sustained attention: the digit stream ──────────────────────────────
  var RULES = {
    rep: { is: function (s, i) { return i >= 1 && s[i] === s[i - 1]; } },
    sum10: { is: function (s, i) { return i >= 1 && s[i] + s[i - 1] === 10; } },
    odd3: { is: function (s, i) { return i >= 2 && s[i] % 2 === 1 && s[i - 1] % 2 === 1 && s[i - 2] % 2 === 1; } },
    even3: { is: function (s, i) { return i >= 2 && s[i] % 2 === 0 && s[i - 1] % 2 === 0 && s[i - 2] % 2 === 0; } },
    up3: { is: function (s, i) { return i >= 2 && s[i - 2] < s[i - 1] && s[i - 1] < s[i]; } },
    ax: { is: function (s, i, p) { return i >= 1 && s[i - 1] === p.c && s[i] === p.t; } }
  };
  A.streamIs = function (p, s, i) {
    for (var k = 0; k < p.rule.length; k++) if (RULES[p.rule[k]].is(s, i, p)) return true;
    return false;
  };
  A.streamRuleText = function (p) {
    var T = {
      rep: t('a digit is the same as the one before'),
      sum10: t('a digit and the one before it add up to 10'),
      odd3: t('you see the third odd digit in a row'),
      even3: t('you see the third even digit in a row'),
      up3: t('three digits in a row keep going up'),
      ax: t('{t} comes right after {c}', { t: p.t, c: p.c })
    };
    return p.rule.map(function (id) { return T[id]; });
  };
  A.streamRate = function (L) { return decay(L, 1150, 0.95, 600); };

  function streamGen(L, r) {
    var rate = A.streamRate(L), n = clamp(Math.round(62000 / rate), 50, 120);
    var FAM = ['even3', 'ax', 'sum10', 'up3', 'odd3'];
    var rule = L === 1 ? ['rep'] : L === 2 ? ['ax'] : L === 3 ? ['sum10'] : L === 4 ? ['odd3'] : L === 5 ? ['up3'] : [FAM[(L - 6) % 5]];
    if (L >= 11 && r.chance(0.5)) rule.push(r.pick(['rep', 'sum10'].filter(function (x) { return x !== rule[0]; })));
    var c = r.int(1, 9), tt = r.int(1, 9);
    if (tt === c) tt = c % 9 + 1;
    var spec = { rule: rule, c: c, t: tt };
    // target positions: spaced out, never in the first three or the very last slot
    var nT = Math.max(5, Math.round(n / 6.5)), minGap = 4, first = 3, k, i;
    var slack = (n - 2 - first) - minGap * (nT - 1);
    while (slack < 0) { nT--; slack += minGap; }
    var cuts = [];
    for (k = 0; k < nT; k++) cuts.push(r.int(0, slack));
    cuts.sort(function (x, y) { return x - y; });
    var want = {};
    for (k = 0; k < nT; k++) want[first + minGap * k + cuts[k]] = rule[k % rule.length];

    var s = [];
    function fits(i) { return want[i] ? RULES[want[i]].is(s, i, spec) : !A.streamIs(spec, s, i); }
    // Can the plan still be met up to the next target? A pattern spans three digits and the slot before
    // it must not complete one early, so a choice matters up to three slots ahead.
    function reachable(i, depth) {
      if (depth === 0 || i >= n) return true;
      if (!want[i] && !want[i + 1] && !want[i + 2]) return true;
      for (var d = 1; d <= 9; d++) {
        s.push(d);
        var good = fits(i) && (want[i] ? true : reachable(i + 1, depth - 1));
        s.pop();
        if (good) return true;
      }
      return false;
    }
    for (i = 0; i < n; i++) {
      var cand = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]), pick = 0, soft = 0, j;
      // near-misses keep you honest: the cue digit without its partner, and the other way round
      if (rule.indexOf('ax') >= 0 && r.chance(0.3)) cand.unshift(r.chance(0.6) ? c : tt);
      for (j = 0; j < cand.length && !pick; j++) {
        s.push(cand[j]);
        if (fits(i)) { if (!soft) soft = cand[j]; if (reachable(i + 1, 3)) pick = cand[j]; }
        s.pop();
      }
      s.push(pick || soft || cand[0]);
    }
    var tg = [], count = 0;
    for (i = 0; i < n; i++) { var hit = A.streamIs(spec, s, i) ? 1 : 0; tg.push(hit); count += hit; }
    return { rule: rule, c: c, t: tt, d: s, tg: tg, nt: count, rate: rate, grace: 280 };
  }

  def('digit-stream', {
    group: 'control', engine: 'att-stream', unlock: un('go-nogo', 2),
    name: 'Digit stream', desc: 'Watch the digits fly by and catch the hidden pattern', icon: '357',
    how: 'Digits appear one at a time for about a minute. Tap only when the pattern shown before the round turns up.',
    n: function (L) { return Math.max(5, Math.round(clamp(Math.round(62000 / A.streamRate(L)), 50, 120) / 6.5)); },
    time: function (L) { return pace(L, 0.8, 0.985, 0.5); },
    gen: streamGen
  });

  // ── Dual counting ──────────────────────────────────────────────────────
  def('dual-count', {
    group: 'control', engine: 'items', ask: 'att-count', unlock: un('digit-stream', 3),
    name: 'Count two things', desc: 'Keep two running counts at once without mixing them up', icon: '#2',
    how: 'Shapes flash by one after another. Keep a separate count for each kind you are asked about, then type both totals.',
    n: 4,
    time: 5,
    gen: function (L, r) {
      var K = L >= 12 ? 3 : 2, s = r.shuffle([0, 1, 2, 3, 4]);
      var kinds = s.slice(0, K), dis = L >= 3 ? s[K] : -1;
      var len = Math.min(30, 10 + 2 * L), pDouble = L >= 8 ? Math.min(0.4, 0.15 + 0.03 * (L - 8)) : 0;
      var ev = [], counts = [], i, k;
      for (k = 0; k < K; k++) counts.push(0);
      function one() { return dis >= 0 && r.chance(0.25) ? K : r.int(0, K - 1); }
      for (i = 0; i < len; i++) {
        var e = [one()];
        if (pDouble && r.chance(pDouble)) e.push(one());
        e.forEach(function (x) { if (x < K) counts[x]++; });
        ev.push(e);
      }
      // every counted kind shows up at least once
      for (k = 0; k < K; k++) if (!counts[k]) { ev.push([k]); counts[k] = 1; }
      return { kinds: kinds, dis: dis, ev: ev, counts: counts, rate: decay(L, 1000, 0.95, 600) };
    }
  });

  // ═══ SPEED ═════════════════════════════════════════════════════════════

  // ── Number grids: tap in order ─────────────────────────────────────────
  var GRID = [[3, 3], [3, 4], [4, 4], [4, 5], [5, 5], [5, 5], [5, 6], [5, 6], [6, 6], [6, 6]];
  A.gridSpec = function (L) {
    var cr = L <= 10 ? GRID[L - 1] : L <= 12 ? [6, 6] : [6, 7];
    return { cols: cr[0], rows: cr[1], n: cr[0] * cr[1], mark: L <= 5 || L === 7 || L === 9, gaps: L >= 11 };
  };
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // the labels in the order they must be tapped
  A.gridOrder = function (mode, n, values) {
    var out = [], i;
    if (mode === 'alt') {
      for (i = 0; i < n; i++) out.push(i % 2 === 0 ? String(i / 2 + 1) : LETTERS.charAt((i - 1) / 2));
      return out;
    }
    out = values.slice().sort(function (a, b) { return a - b; }).map(String);
    return mode === 'reverse' ? out.reverse() : out;
  };
  function gridGen(mode) {
    return function (L, r) {
      var sp = A.gridSpec(L), n = sp.n, values = [], i;
      if (mode !== 'alt') {
        if (sp.gaps) values = r.sample(Array.apply(null, { length: 99 }).map(function (_, j) { return j + 1; }), n);
        else for (i = 1; i <= n; i++) values.push(i);
      }
      var order = A.gridOrder(mode, n, values), cells = r.shuffle(Array.apply(null, { length: n }).map(function (_, j) { return j; }));
      var labels = [];
      for (i = 0; i < n; i++) labels[cells[i]] = order[i];
      return { mode: mode, cols: sp.cols, rows: sp.rows, labels: labels, seq: cells, mark: sp.mark ? 1 : 0 };
    };
  }
  function gridRounds(L) { var n = A.gridSpec(L).n; return n <= 9 ? 5 : n <= 12 ? 4 : n <= 16 ? 3 : n <= 30 ? 2 : 1; }
  // What a wrong tap costs, and how many end the grid. One slip in a round still
  // leaves three stars within reach; by the time a grid is cut short the score has gone anyway.
  A.gridPenalty = function (n) { return 1.7 / n; };
  A.gridLimit = function (n) { return Math.max(5, Math.ceil(0.31 * n / 1.7) + 1); };
  function gridPace(mult) {
    return function (L) {
      var sp = A.gridSpec(L);
      var base = (0.75 + 0.022 * sp.n + (sp.mark ? 0 : 0.15) + (sp.gaps ? 0.15 : 0)) * mult;
      return r2(base * Math.max(0.7, Math.pow(0.985, Math.max(0, L - 12))));
    };
  }
  def('tap-order', {
    group: 'speed', engine: 'items', ask: 'att-grid', lesson: 'grid-scan',
    name: 'Number hunt', desc: 'Tap 1, 2, 3 and so on across a shuffled grid, fast', icon: '123',
    how: 'Tap the numbers from the lowest to the highest. A wrong tap costs you, and too many end the grid.',
    n: gridRounds, time: gridPace(1), gen: gridGen('order')
  });
  def('tap-reverse', {
    group: 'speed', engine: 'items', ask: 'att-grid', lesson: 'grid-scan', unlock: un('tap-order', 3),
    name: 'Number hunt, backwards', desc: 'The same grid, from the highest number down', icon: '321',
    how: 'Tap the numbers from the highest down to the lowest.',
    n: gridRounds, time: gridPace(1.1), gen: gridGen('reverse')
  });
  def('tap-alt', {
    group: 'speed', engine: 'items', ask: 'att-grid', lesson: 'grid-scan', unlock: un('tap-reverse', 2),
    name: 'Numbers and letters', desc: 'Alternate 1, A, 2, B and onwards without losing your place', icon: '1A2',
    how: 'Switch between numbers and letters: 1, A, 2, B, 3, C and so on.',
    n: gridRounds, time: gridPace(1.35), gen: gridGen('alt')
  });

  // ── Visual search ──────────────────────────────────────────────────────
  var SEARCH_GRID = [[4, 4], [4, 5], [5, 5], [5, 6], [6, 6], [6, 7]];
  A.searchSpec = function (L) {
    var tier = Math.floor((L - 1) / 3), cr = SEARCH_GRID[Math.min(tier, 5)];
    return { fam: ['gap', 'tilt', 'lt'][(L - 1) % 3], tier: tier, cols: cr[0], rows: cr[1], n: cr[0] * cr[1] };
  };
  def('visual-search', {
    group: 'speed', engine: 'items', ask: 'att-search',
    name: 'Find the odd shape', desc: 'One shape differs from all its look-alikes. Find it fast', icon: 'TTL',
    how: 'Exactly one shape is different from the rest. Tap it.',
    n: 14,
    time: function (L) { return r2(1.5 + 0.07 * A.searchSpec(L).n); },
    gen: function (L, r) {
      var sp = A.searchSpec(L), n = sp.n, tier = sp.tier, target = r.int(0, n - 1);
      var rot = [], v = [], jx = [], jy = [], i, o = { fam: sp.fam, cols: sp.cols, rows: sp.rows, target: target, sub: 0, base: 0, d: 0 };
      for (i = 0; i < n; i++) { jx.push(r.int(-100, 100)); jy.push(r.int(-100, 100)); }
      if (sp.fam === 'tilt') {
        // bars: everything leans one way, the target leans `d` degrees further
        o.base = r.pick([0, 90]); o.d = Math.max(10, 40 - 6 * tier);
        var jit = tier >= 2 ? Math.min(2, tier - 1) : 0, sign = r.chance(0.5) ? 1 : -1;
        for (i = 0; i < n; i++) { rot.push(i === target ? o.base + sign * o.d : o.base + r.int(-jit, jit)); v.push(0); }
        o.jit = jit;
      } else if (sp.fam === 'lt') {
        // T shapes in any rotation; the target is an L. The T's stem slides toward the end as levels rise.
        o.d = Math.max(24, 50 - 4 * tier);
        for (i = 0; i < n; i++) { rot.push(r.int(0, 3) * 90); v.push(i === target ? 0 : o.d); }
      } else {
        // rings: v is the size of the gap in degrees (0 = closed)
        o.d = Math.max(16, 80 - 12 * tier);
        o.sub = tier >= 5 ? 2 : tier >= 3 ? 1 : 0;
        if (o.sub === 0) {
          for (i = 0; i < n; i++) { rot.push(r.int(0, 7) * 45); v.push(i === target ? o.d : 0); }
        } else {
          // every ring has a gap; the target's gap points a different way
          var dirs = r.shuffle([0, 90, 180, 270]), others = o.sub === 1 ? [dirs[1]] : dirs.slice(1), fill = [];
          for (i = 0; i < n - 1; i++) fill.push(others[i % others.length]);
          fill = r.shuffle(fill);
          for (i = 0; i < n; i++) { rot.push(i === target ? dirs[0] : fill.pop()); v.push(o.d); }
        }
      }
      o.rot = rot; o.v = v; o.jx = jx; o.jy = jy;
      return o;
    }
  });

  // ── Symbol–digit coding ────────────────────────────────────────────────
  // glyph ids 0..8 are easy to tell apart; 9..18 are rotations and mirrors of each other
  A.GLYPHS_EASY = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  A.GLYPHS_HARD = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  function codeCount(L) { return 30 + Math.min(14, 2 * Math.floor(L / 2)); }
  def('symbol-code', {
    group: 'speed', engine: 'att-code', unlock: un('visual-search', 2),
    name: 'Symbol code', desc: 'Translate symbols into digits with a key, quicker every time', icon: 'x=3',
    how: 'The key at the top pairs each symbol with a digit. Tap the digit that belongs to the symbol shown.',
    n: codeCount,
    time: function (L) { return r2(pace(L, 1.6, 0.975, 0.8) + (L >= 10 ? 0.15 : 0)); },
    gen: function (L, r) {
      var k = Math.min(9, 3 + L), n = codeCount(L), i;
      var hard = L >= 7 ? Math.min(k, 2 + Math.floor((L - 7) / 2) * 2) : 0;
      var seg = L >= 10 ? Math.max(8, 20 - (L - 10)) : 0, nKeys = seg ? Math.ceil(n / seg) : 1;
      var pool = r.shuffle(A.GLYPHS_HARD).slice(0, hard).concat(r.shuffle(A.GLYPHS_EASY).slice(0, k - hard));
      var keys = [];
      for (i = 0; i < nKeys; i++) keys.push(r.shuffle(pool));
      var trials = [], prev = -1;
      for (i = 0; i < n; i++) {
        var s = r.int(0, k - 1);
        if (s === prev) s = (s + 1 + r.int(0, k - 2)) % k;
        trials.push(s); prev = s;
      }
      return { k: k, keys: keys, seg: seg, trials: trials };
    }
  });

  // ── Divided attention at a glance ("useful field of view") ─────────────
  A.wideBase = function (L) { return decay(L, 500, 0.87, 40); };
  A.widePos = function (i) {                 // position index -> [x, y] in the unit square
    var ring = Math.floor(i / 8), ang = (i % 8) * Math.PI / 4, rad = ring === 0 ? 0.39 : 0.24;
    return [r2(0.5 + rad * Math.cos(ang)), r2(0.5 + rad * Math.sin(ang))];
  };
  def('wide-view', {
    group: 'speed', engine: 'items', ask: 'att-wide', lesson: 'soft-focus', unlock: un('reaction', 3),
    name: 'Wide view', desc: 'One glance: name the centre shape and where the dot flashed', icon: '(\u00B7)',
    how: 'A shape flashes in the centre while a dot flashes near the edge. Say which shape it was, then where the dot was. Both must be right.',
    n: 14, time: 6,
    gen: function (L, r) {
      var npos = L >= 8 ? 16 : 8, pos = r.int(0, npos - 1), at = A.widePos(pos);
      var want = L < 4 ? 0 : Math.min(40, 4 * (L - 3)), dis = [], tries = 0;
      while (dis.length < want * 2 && tries++ < 600) {
        var x = r.int(6, 94), y = r.int(6, 94), dx = x / 100 - 0.5, dy = y / 100 - 0.5, tx = x / 100 - at[0], ty = y / 100 - at[1];
        if (dx * dx + dy * dy < 0.028 || tx * tx + ty * ty < 0.012) continue;      // keep the centre and the target clear
        dis.push(x, y);
      }
      return { base: A.wideBase(L), c: r.int(0, 1), pair: Math.min(3, Math.floor((L - 1) / 5)), pos: pos, npos: npos, dis: dis };
    }
  });

  // ── Reaction time ──────────────────────────────────────────────────────
  A.reactAlts = function (L) { return L <= 2 ? 1 : L <= 4 ? 2 : L <= 6 ? 3 : 4; };
  def('reaction', {
    group: 'speed', engine: 'items', ask: 'att-react',
    name: 'Reaction time', desc: 'Wait for the signal, then hit it. No jumping the gun', icon: 'ms',
    how: 'Tap the pad the moment it lights up. A hollow ring means do NOT tap. From level 9, a diamond means tap the pad on the opposite side.',
    n: 18,
    time: function (L) {
      var alts = A.reactAlts(L);
      return alts === 1 ? pace(L, 0.42, 0.99, 0.3) : Math.max(0.5, r2((0.45 + 0.07 * alts) * Math.pow(0.99, L - 1)));
    },
    gen: function (L, r) {
      var alts = A.reactAlts(L);
      var pCatch = L >= 4 ? Math.min(0.25, 0.1 + 0.02 * (L - 4)) : L === 2 ? 0.15 : 0;
      var pAnti = L >= 9 ? Math.min(0.4, 0.2 + 0.02 * (L - 9)) : 0;
      var x = r.next(), kind = x < pCatch ? 'catch' : x < pCatch + pAnti ? 'anti' : 'go';
      var pos = r.int(0, alts - 1);
      return {
        alts: alts, pos: pos, kind: kind, a: kind === 'catch' ? -1 : kind === 'anti' ? alts - 1 - pos : pos,
        fore: r.int(900, 2800 + 100 * Math.min(L, 10)),
        deadline: alts === 1 ? decay(L, 700, 0.96, 450) : decay(L, 1100, 0.965, 650)
      };
    }
  });

  // ── Multiple-object tracking ───────────────────────────────────────────
  A.trackSpec = function (L) {
    var k = Math.min(6, 2 + Math.floor((L - 1) / 4));
    return { k: k, n: Math.min(12, 2 * k + 2), speed: r2(Math.min(0.7, 0.24 + 0.016 * (L - 1))), dur: r2(Math.min(10, 5 + 0.25 * L)) };
  };
  // The motion itself. Pure and fixed-step, so the same problem always ends in
  // the same place whether it runs on screen or in a test. Targets are dots 0..k-1.
  A.trackSim = function (p) {
    var n = p.n, rad = p.rad, x = p.x.slice(), y = p.y.slice(), vx = [], vy = [], r = MR.rng(p.seed), i;
    for (i = 0; i < n; i++) { vx.push(Math.cos(p.ang[i]) * p.speed); vy.push(Math.sin(p.ang[i]) * p.speed); }
    var DT = 1 / 60, done = 0, total = Math.round(p.dur * 60), lo = rad, hi = 1 - rad, min = 2 * rad * 1.1;
    function step() {
      var i, j, pass;
      for (i = 0; i < n; i++) {
        if (r.next() < 0.012) {                        // now and then a dot changes its mind
          var turn = (r.next() * 2 - 1) * 0.9, cs = Math.cos(turn), sn = Math.sin(turn), ox = vx[i];
          vx[i] = ox * cs - vy[i] * sn; vy[i] = ox * sn + vy[i] * cs;
        }
        x[i] += vx[i] * DT; y[i] += vy[i] * DT;
        if (x[i] < lo) { x[i] = lo; vx[i] = Math.abs(vx[i]); } else if (x[i] > hi) { x[i] = hi; vx[i] = -Math.abs(vx[i]); }
        if (y[i] < lo) { y[i] = lo; vy[i] = Math.abs(vy[i]); } else if (y[i] > hi) { y[i] = hi; vy[i] = -Math.abs(vy[i]); }
      }
      for (pass = 0; pass < 2; pass++) {
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
          var dx = x[i] - x[j], dy = y[i] - y[j], d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          var d = Math.sqrt(d2) || 0.0001, nx = dx / d, ny = dy / d;
          var rel = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
          if (rel < 0) { vx[i] -= rel * nx; vy[i] -= rel * ny; vx[j] += rel * nx; vy[j] += rel * ny; }
          var push = (min - d) / 2;
          x[i] = clamp(x[i] + nx * push, lo, hi); y[i] = clamp(y[i] + ny * push, lo, hi);
          x[j] = clamp(x[j] - nx * push, lo, hi); y[j] = clamp(y[j] - ny * push, lo, hi);
        }
      }
      for (i = 0; i < n; i++) {                        // everyone keeps the same speed
        var sp = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
        if (sp < 1e-6) { var a = r.next() * 6.2832; vx[i] = Math.cos(a) * p.speed; vy[i] = Math.sin(a) * p.speed; }
        else { vx[i] *= p.speed / sp; vy[i] *= p.speed / sp; }
      }
      done++;
    }
    return { x: x, y: y, step: step, total: total, steps: function () { return done; } };
  };
  def('dot-tracking', {
    group: 'speed', engine: 'items', ask: 'att-track', lesson: 'soft-focus', unlock: un('visual-search', 3),
    name: 'Track the dots', desc: 'Keep your eye on several moving dots at the same time', icon: '\u2022\u2022\u2022',
    how: 'A few dots light up, then every dot looks the same and starts moving. When they stop, tap the ones that were lit.',
    n: 5, time: 6,
    gen: function (L, r) {
      var sp = A.trackSpec(L), rad = 0.065, x = [], y = [], ang = [], tries = 0, i, j;
      while (x.length < sp.n && tries++ < 3000) {
        var px = r2(rad + r.next() * (1 - 2 * rad)), py = r2(rad + r.next() * (1 - 2 * rad)), clear = true;
        for (j = 0; j < x.length; j++) if ((px - x[j]) * (px - x[j]) + (py - y[j]) * (py - y[j]) < 2.8 * rad * 2.8 * rad) clear = false;
        if (clear) { x.push(px); y.push(py); }
      }
      if (x.length < sp.n) { x = []; y = []; for (i = 0; i < sp.n; i++) { x.push(0.14 + (i % 4) * 0.24); y.push(0.14 + Math.floor(i / 4) * 0.24); } }
      for (i = 0; i < sp.n; i++) ang.push(r2(r.next() * 6.28));
      return { n: sp.n, k: sp.k, x: x, y: y, ang: ang, speed: sp.speed, dur: sp.dur, rad: rad, seed: r.int(1, 2000000000) };
    }
  });

  // ═══ Lessons ═══════════════════════════════════════════════════════════
  MR.registerLesson({ id: 'grid-scan', group: 'Focus', title: 'Scanning a number grid', sub: 'Still eyes, wide attention', body: [
    'The slow way is to sweep your eyes over every square, hunting for one number at a time. The fast way is to keep your eyes still and let the whole grid in.',
    { h: 'How to do it' },
    'Rest your gaze on the middle of the grid and keep it there. Find each number with the edge of your vision and send your finger, not your eyes.',
    'Do not say the numbers in your head. Saying them is slower than seeing them.',
    'While your finger travels to one number, start looking for the next.',
    { tip: 'It feels worse at first. Give it a few rounds: this is the skill the exercise is training.' }
  ] });
  MR.registerLesson({ id: 'soft-focus', group: 'Focus', title: 'Seeing the centre and the edge', sub: 'One steady look instead of a chase', body: [
    'When several things matter at once, the instinct is to dart from one to the next. Every jump of the eyes costs a fraction of a second in which you see almost nothing.',
    { h: 'A flash in the centre and one at the edge' },
    'Keep your eyes on the centre. Do not glance toward where you expect the dot: it is gone before your eyes arrive. Let the edge register on its own.',
    { h: 'Several moving dots' },
    'Do not follow one dot and then hop to another. Look at the middle of the group you are tracking, as if the dots were the corners of one shape that stretches and turns.',
    { tip: 'Blinking and relaxing your face between trials helps more than trying harder.' }
  ] });
})(typeof window !== 'undefined' ? window : globalThis);
