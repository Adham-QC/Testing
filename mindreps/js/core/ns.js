/* MindReps — core namespace, registry, seeded RNG, helpers.
 *
 * Everything hangs off one global, MR. Files are classic scripts (no modules)
 * so the app runs straight from file:// and from the Android asset folder.
 *
 * ── Skill contract ───────────────────────────────────────────────────────
 *   MR.registerSkill({
 *     id:     'add-2d',            stable storage key — never rename
 *     domain: 'math',              one of MR.DOMAINS ids
 *     group:  'basics',            sub-section inside the domain (optional)
 *     engine: 'numeric',           which engine runs a round
 *     name, desc, how:             English text (translated through MR.t)
 *     icon:   '+',                 1–3 character glyph for the badge
 *     unlock: {skill:'add-1d', level:3} | null
 *     lesson: 'ltr-add' | null     lesson id shown before first play
 *     n:      10 | fn(level)       items per round
 *     time:   6  | fn(level)       target seconds per item (3-star pace)
 *     gen:    fn(level, rng)       PURE. No DOM, no Date, no Math.random.
 *                                  Must work for every level >= 1.
 *   })
 *   Per-item engines (numeric, choice) call gen once per question.
 *   Whole-round engines call gen once and get the round spec back.
 *   Anything that touches the DOM (renderQ, renderOpt …) lives in separate
 *   functions on the skill and is only ever called in the browser.
 *
 * ── Engine contract ──────────────────────────────────────────────────────
 *   MR.registerEngine('numeric', { run: async function (ctx) { … } })
 *   ctx: { el, skill, level, opt, rng, round:{n,target},
 *          wait(ms), until(fn), progress(i,n), feedback(ok), auto(fn), listen() }
 *   run resolves { correct, total, times:[ms…] } or { score:0..1, fast:bool }.
 *   Every delay goes through ctx.wait and every input wait through ctx.until,
 *   so quitting a round and the test autoplayer both work.
 */
(function (g) {
  'use strict';

  var MR = g.MR = {
    version: '1.0.0',
    skills: {}, skillList: [],
    engines: {},
    lessons: {}, lessonList: [],
    decks: {}, deckList: [],
    dict: {}, lang: 'en',
    ask: {},
    debug: { auto: null, speed: 1 }
  };

  MR.DOMAINS = [
    { id: 'math', name: 'Mental math', short: 'Math' },
    { id: 'memory', name: 'Memory', short: 'Memory' },
    { id: 'attention', name: 'Attention & speed', short: 'Focus' },
    { id: 'reasoning', name: 'Reasoning', short: 'Logic' },
    { id: 'spatial', name: 'Spatial', short: 'Spatial' },
    { id: 'verbal', name: 'Words', short: 'Words' }
  ];
  MR.GROUPS = {
    basics: 'Basics', tricks: 'Techniques', life: 'Real life', mixed: 'Mixed',
    span: 'Short-term', working: 'Working memory', longterm: 'Long-term',
    control: 'Control', speed: 'Speed', main: ''
  };

  // ── i18n: gettext-style. The English string is the key. ────────────────
  MR.t = function (s, vars) {
    var d = MR.dict[MR.lang];
    var out = (d && d[s]) || s;
    if (vars) {
      out = out.replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
    }
    return out;
  };

  // ── Seeded RNG (mulberry32) ────────────────────────────────────────────
  MR.rng = function (seed) {
    var a = (seed >>> 0) || 0x9E3779B9;
    function next() {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var r = {
      next: next,
      // inclusive integer range
      int: function (lo, hi) { if (hi < lo) { var s = lo; lo = hi; hi = s; } return lo + Math.floor(next() * (hi - lo + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      chance: function (p) { return next() < p; },
      shuffle: function (arr) {
        var out = arr.slice();
        for (var i = out.length - 1; i > 0; i--) {
          var j = Math.floor(next() * (i + 1)); var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
        }
        return out;
      },
      sample: function (arr, k) { return r.shuffle(arr).slice(0, Math.min(k, arr.length)); },
      weighted: function (items, weights) {
        var total = 0, i;
        for (i = 0; i < weights.length; i++) total += Math.max(0, weights[i]);
        if (total <= 0) return items[Math.floor(next() * items.length)];
        var x = next() * total;
        for (i = 0; i < items.length; i++) { x -= Math.max(0, weights[i]); if (x < 0) return items[i]; }
        return items[items.length - 1];
      }
    };
    return r;
  };

  MR.hash = function (str) {
    var h = 2166136261;
    str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  // ── Math helpers ───────────────────────────────────────────────────────
  var m = MR.m = {
    clamp: function (x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; },
    gcd: function (a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; },
    lcm: function (a, b) { return a / m.gcd(a, b) * b; },
    sum: function (arr) { var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i]; return s; },
    median: function (arr) {
      if (!arr || !arr.length) return 0;
      var s = arr.slice().sort(function (a, b) { return a - b; });
      var k = s.length >> 1;
      return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
    },
    pow10: function (n) { return Math.pow(10, n); },
    // random integer with exactly d digits (d is clamped to 1..14)
    nd: function (r, d) {
      d = m.clamp(Math.floor(d), 1, 14);
      if (d === 1) return r.int(1, 9);
      var lo = Math.pow(10, d - 1);
      return lo + Math.floor(r.next() * lo * 9);
    },
    isPrime: function (n) {
      if (n < 2) return false;
      if (n % 2 === 0) return n === 2;
      for (var i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
      return true;
    },
    digits: function (n) { return String(Math.abs(n)).length; },
    digitSum: function (n) { var s = 0; n = Math.abs(n); while (n) { s += n % 10; n = Math.floor(n / 10); } return s; },
    // round to dp decimals without float dust
    round: function (x, dp) {
      if (Number.isInteger(x)) return x;                       // big integers would lose digits below
      var p = Math.pow(10, dp || 0); return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * p) / p;
    },
    // staged difficulty: table for the first levels, then the last entry is reused
    // and `beyond` reports how far past the table we are (for open-ended growth).
    stage: function (level, table) {
      var i = Math.max(1, Math.floor(level)) - 1;
      if (i < table.length) return { p: table[i], beyond: 0 };
      return { p: table[table.length - 1], beyond: i - table.length + 1 };
    }
  };

  // Display helpers. NNBSP groups thousands (locale-neutral: no comma/point clash).
  var NNBSP = '\u202F', MINUS = '\u2212';
  MR.MINUS = MINUS; MR.TIMES = '\u00D7'; MR.DIV = '\u00F7';
  MR.fmt = function (n, dp) {
    if (typeof n !== 'number') return String(n);
    var neg = n < 0; n = Math.abs(n);
    var s = dp != null ? n.toFixed(dp) : String(m.round(n, 6));
    var parts = s.split('.');
    if (parts[0].length > 4) parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
    return (neg ? MINUS : '') + parts.join('.');
  };
  // operand in a prompt: negatives get brackets when they follow an operator
  MR.opnd = function (n) { return n < 0 ? '(' + MR.fmt(n) + ')' : MR.fmt(n); };

  // ── Numeric answer formats (shared by engines and tests) ───────────────
  //   int  : a = integer            dec : a = number, p.dp decimals (default 2)
  //   frac : a = [num, den]         time: a = minutes since midnight
  //   qr   : a = [quotient, rem]    str : a = digit string (exact, keeps zeros)
  MR.num = {
    keys: function (p) {
      var k = [];
      var f = p.fmt || 'int';
      if (p.neg) k.push('-');
      if (f === 'dec') k.push('.');
      if (f === 'frac') k.push('/');
      if (f === 'time') k.push(':');
      if (f === 'qr') k.push('R');
      return k;
    },
    // the exact string a user would type for a correct answer
    canon: function (p) {
      var f = p.fmt || 'int', a = p.a;
      if (f === 'int') return String(a);
      if (f === 'dec') return String(m.round(a, p.dp == null ? 2 : p.dp));
      if (f === 'frac') return a[1] === 1 ? String(a[0]) : a[0] + '/' + a[1];
      if (f === 'time') return Math.floor(a / 60) + ':' + ('0' + (a % 60)).slice(-2);
      if (f === 'qr') return a[1] === 0 ? String(a[0]) : a[0] + 'R' + a[1];
      return String(a);
    },
    // pretty version for showing the right answer
    show: function (p) {
      var f = p.fmt || 'int', a = p.a, s;
      if (f === 'int') s = MR.fmt(a);
      else if (f === 'dec') s = MR.fmt(a, p.fix ? (p.dp == null ? 2 : p.dp) : undefined);
      else if (f === 'frac') s = a[1] === 1 ? MR.fmt(a[0]) : (a[0] < 0 ? MINUS : '') + Math.abs(a[0]) + '/' + a[1];
      else if (f === 'qr') s = a[1] === 0 ? String(a[0]) : a[0] + ' r ' + a[1];
      else s = MR.num.canon(p);
      return (p.pre || '') + s + (p.unit || '');
    },
    check: function (p, input) {
      var f = p.fmt || 'int', a = p.a;
      input = String(input == null ? '' : input).trim();
      if (!input || input === '-') return false;
      var x, parts;
      if (f === 'int') {
        if (!/^-?\d+$/.test(input)) return false;
        return parseInt(input, 10) === a;
      }
      if (f === 'dec') {
        if (!/^-?(\d+\.?\d*|\.\d+)$/.test(input)) return false;
        x = parseFloat(input);
        var dp = p.dp == null ? 2 : p.dp;
        return Math.abs(x - a) < 0.5 * Math.pow(10, -dp) - 1e-12;
      }
      if (f === 'frac') {
        var mm = /^(-?)(\d+)(?:\/(\d+))?$/.exec(input);
        if (!mm) return false;
        var num = parseInt(mm[2], 10) * (mm[1] ? -1 : 1), den = mm[3] ? parseInt(mm[3], 10) : 1;
        if (!den) return false;
        if (num * a[1] !== a[0] * den) return false;
        if (p.simplest && m.gcd(num, den) !== 1) return false;
        return true;
      }
      if (f === 'time') {
        parts = /^(\d{1,2}):(\d{2})$/.exec(input);
        if (!parts) return false;
        var hh = parseInt(parts[1], 10), mi = parseInt(parts[2], 10);
        if (hh > 23 || mi > 59) return false;
        return hh * 60 + mi === a;
      }
      if (f === 'qr') {
        parts = /^(\d+)(?:R(\d+))?$/.exec(input.toUpperCase());
        if (!parts) return false;
        return parseInt(parts[1], 10) === a[0] && (parts[2] ? parseInt(parts[2], 10) : 0) === a[1];
      }
      return input === String(a);
    },
    // a plausible wrong input (used by the autoplayer to prove errors are caught)
    wrong: function (p) {
      var f = p.fmt || 'int', a = p.a;
      if (f === 'int') return String(Math.abs(a) + 1);
      if (f === 'dec') return String(m.round(Math.abs(a) + 1, p.dp == null ? 2 : p.dp));
      if (f === 'frac') return (Math.abs(a[0]) + 1) + '/' + a[1];
      if (f === 'time') return Math.floor(((a + 61) % 1440) / 60) + ':' + ('0' + ((a + 61) % 60)).slice(-2);
      if (f === 'qr') return (a[0] + 1) + 'R' + a[1];
      return String(a) + '1';
    }
  };

  // ── Registry ───────────────────────────────────────────────────────────
  MR.registerSkill = function (def) {
    if (!def || !def.id) throw new Error('skill needs an id');
    if (MR.skills[def.id]) throw new Error('duplicate skill id: ' + def.id);
    if (!def.engine) throw new Error('skill ' + def.id + ' needs an engine');
    if (typeof def.gen !== 'function') throw new Error('skill ' + def.id + ' needs gen(level, rng)');
    def.group = def.group || 'main';
    def.order = MR.skillList.length;
    MR.skills[def.id] = def;
    MR.skillList.push(def);
    return def;
  };
  MR.registerEngine = function (name, engine) {
    if (MR.engines[name]) throw new Error('duplicate engine: ' + name);
    MR.engines[name] = engine;
  };
  MR.registerLesson = function (def) {
    if (MR.lessons[def.id]) throw new Error('duplicate lesson: ' + def.id);
    MR.lessons[def.id] = def; MR.lessonList.push(def);
  };
  MR.registerDeck = function (def) {
    if (MR.decks[def.id]) throw new Error('duplicate deck: ' + def.id);
    MR.decks[def.id] = def; MR.deckList.push(def);
  };

  MR.roundOf = function (skill, level) {
    var n = typeof skill.n === 'function' ? skill.n(level) : (skill.n || 10);
    var target = typeof skill.time === 'function' ? skill.time(level) : (skill.time || 6);
    return { n: n, target: target };
  };
  // exercises that ask one question at a time (these can share a mixed round)
  MR.isPerItem = function (s) { return s.engine === 'numeric' || s.engine === 'choice' || s.engine === 'items'; };
  MR.skillsIn = function (domain) {
    return MR.skillList.filter(function (s) { return s.domain === domain; });
  };

  // ── Clock: injectable for tests; a "day" rolls over at 03:00 local ─────
  MR.clock = {
    offset: 0,
    now: function () { return Date.now() + MR.clock.offset; },
    day: function (ts) {
      var d = new Date((ts == null ? MR.clock.now() : ts) - 3 * 3600000);
      return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
    },
    // local-midnight Date for a day number
    date: function (day) {
      var utc = new Date(day * 86400000);
      return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
