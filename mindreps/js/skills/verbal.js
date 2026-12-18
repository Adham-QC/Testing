/* MindReps — words: puzzles, meaning, fluency and reading span.
 *
 * Everything language-specific comes from the word pack (MR.words, see
 * js/content/words.js); nothing in here knows English.
 * Every gen(level, rng) is pure and returns plain data. MR.verbal carries the
 * few rules the browser engine and the tests share (is this a valid answer?).
 */
(function (g) {
  'use strict';
  var MR = g.MR, W = MR.words, t = MR.t;

  MR.GROUPS.wordplay = 'Word puzzles';
  MR.GROUPS.meaning = 'Meaning';
  MR.GROUPS.fluency = 'Fluency and span';

  var V = MR.verbal = {};
  var memo = {};
  function lazy(key, build) { return memo[key] || (memo[key] = build()); }
  function def(id, o) { o.id = id; o.domain = 'verbal'; return MR.registerSkill(o); }
  function un(skill, level) { return { skill: skill, level: level }; }
  // value of the last row whose starting level has been reached
  function stage(L, table) {
    var v = table[0][1];
    for (var i = 1; i < table.length; i++) if (L >= table[i][0]) v = table[i][1];
    return v;
  }
  // 1 up to level `from`, then slowly down to `floor`: the endless tail gets
  // its difficulty from the clock once the word lists have nothing harder
  function squeeze(L, from, floor) { return L <= from ? 1 : Math.max(floor, 1 - (L - from) / 400); }
  function push(map, key, v) { (map[key] || (map[key] = [])).push(v); }
  function maxOf(a) { return Math.max.apply(null, a); }

  // puzzle words of one length from some tiers, e.g. pool(5, '01')
  function pool(len, tiers) {
    return lazy('pool' + len + ':' + tiers, function () {
      var out = [];
      for (var i = 0; i < tiers.length; i++) {
        W.tier(+tiers.charAt(i)).forEach(function (w) { if (w.length === len) out.push(w); });
      }
      return out;
    });
  }
  V.pool = pool;

  // ═══ Anagrams ═══════════════════════════════════════════════════════════
  function sortKey(w) { return w.split('').sort().join(''); }
  // every dictionary word made of exactly these letters
  V.anagramsOf = function (w) {
    var idx = lazy('ana', function () {
      var o = Object.create(null), a = W.all();
      for (var i = 0; i < a.length; i++) if (a[i].length >= 3) push(o, sortKey(a[i]), a[i]);
      return o;
    });
    return idx[sortKey(w)] || [w];
  };
  function differs(a, b) { var n = 0; for (var i = 0; i < a.length; i++) if (a.charAt(i) !== b.charAt(i)) n++; return n; }
  // an order of the letters that is not itself a word, and not nearly the answer
  function scramble(rng, word, answers) {
    var letters = word.split(''), s, best = null, want = Math.min(word.length - 1, 3);
    for (var i = 0; i < 30; i++) {
      s = rng.shuffle(letters).join('');
      if (answers.indexOf(s) >= 0) continue;
      if (differs(s, word) >= want) return s;
      best = best || s;
    }
    return best;
  }
  var ANA = [
    [1, { len: [4], tiers: '0' }], [3, { len: [4, 5], tiers: '0' }], [6, { len: [5], tiers: '0' }],
    [9, { len: [5, 6], tiers: '01' }], [13, { len: [6], tiers: '01' }], [17, { len: [6, 7], tiers: '01' }],
    [22, { len: [7], tiers: '01' }], [27, { len: [7, 8], tiers: '12' }], [33, { len: [8], tiers: '12' }],
    [40, { len: [8, 9], tiers: '12' }], [50, { len: [9, 10], tiers: '12' }], [70, { len: [9, 10, 11], tiers: '2' }]
  ];
  def('anagram', {
    group: 'wordplay', engine: 'items', ask: 'vrb-anagram', icon: 'tca',
    name: 'Anagrams', desc: 'Unscramble the letters into a word.',
    how: 'Tap the letters in order to build a word. Any real word that uses all of them counts.',
    lesson: 'words-anagram',
    n: function (L) { return L < 9 ? 8 : L < 27 ? 7 : 6; },
    time: function (L) { var len = maxOf(stage(L, ANA).len); return Math.round((2 + 0.26 * len * len) * squeeze(L, 80, 0.5)); },
    gen: function (L, rng) {
      var st = stage(L, ANA), w, answers, s = null, tries = 0;
      while (!s && tries++ < 40) {
        w = rng.pick(pool(rng.pick(st.len), st.tiers));
        answers = V.anagramsOf(w);
        s = scramble(rng, w, answers);
      }
      if (!s) s = w.split('').reverse().join('');
      return { letters: s, a: w, answers: answers, limit: Math.round((24 + 6 * w.length) * squeeze(L, 40, 0.4)) };
    }
  });

  // ═══ Missing vowels ═════════════════════════════════════════════════════
  var VOW = new RegExp('[' + W.vowels + ']', 'g');
  V.blanked = function (w) { return w.replace(VOW, '_'); };
  V.bare = function (w) { return w.replace(VOW, ''); };
  function skelIndex() {
    return lazy('skel', function () {
      var fill = Object.create(null), bare = Object.create(null), a = W.all(), k;
      for (var i = 0; i < a.length; i++) {
        if (a[i].length < 3) continue;
        k = V.blanked(a[i]);
        if (k === a[i]) continue;                       // no vowel in it
        push(fill, k, a[i]); push(bare, V.bare(a[i]), a[i]);
      }
      return { fill: fill, bare: bare };
    });
  }
  // every dictionary word a skeleton can stand for
  V.fits = function (mode, skel) {
    var ix = skelIndex();
    return (mode === 'type' ? ix.bare[skel] : ix.fill[skel]) || [];
  };
  // is this typed word a valid answer to the problem?
  V.fitsWord = function (p, w) {
    return W.has(w) && (p.mode === 'type' ? V.bare(w) : V.blanked(w)) === p.skel && V.bare(w) !== w;
  };
  // category words that are in the dictionary, for puzzles with a hint
  function hinted(lo, hi) {
    return lazy('hint' + lo + ':' + hi, function () {
      var out = [];
      Object.keys(W.categories).forEach(function (k) {
        var c = W.categories[k];
        if (c.proper) return;
        c.items.forEach(function (w) { if (w.length >= lo && w.length <= hi && W.has(w)) out.push({ w: w, cat: k }); });
      });
      return out;
    });
  }
  var MV = [
    [1, { len: [4], tiers: '0', type: 0, hint: 0.4 }], [3, { len: [4, 5], tiers: '0', type: 0, hint: 0.4 }],
    [6, { len: [5, 6], tiers: '0', type: 0, hint: 0.35 }], [9, { len: [5, 6], tiers: '01', type: 0.3, hint: 0.3 }],
    [13, { len: [6, 7], tiers: '01', type: 0.5, hint: 0.3 }], [18, { len: [6, 7], tiers: '01', type: 0.8, hint: 0.25 }],
    [24, { len: [7, 8], tiers: '01', type: 1, hint: 0.2 }], [31, { len: [7, 8, 9], tiers: '12', type: 1, hint: 0.15 }],
    [40, { len: [8, 9, 10], tiers: '12', type: 1, hint: 0.1 }], [55, { len: [9, 10, 11], tiers: '2', type: 1, hint: 0 }]
  ];
  def('missing-vowels', {
    group: 'wordplay', engine: 'items', ask: 'vrb-vowels', icon: 'b_g', unlock: un('anagram', 2),
    name: 'Missing vowels', desc: 'The vowels have been taken out. Put the word back together.',
    how: 'Fill the gaps with vowels. Later only the consonants are shown and you type the whole word.',
    n: function (L) { return L < 24 ? 8 : 7; },
    time: function (L) { return Math.round((L < 9 ? 6 : L < 24 ? 9 : 12) * squeeze(L, 80, 0.5)); },
    gen: function (L, rng) {
      var st = stage(L, MV), type = rng.chance(st.type), w = 'banana', hint = '', tries = 0, c, cand, nv, nc, hs;
      var lo = st.len[0] - 1, hi = maxOf(st.len) + 1;
      while (tries++ < 80) {
        c = null;
        if (rng.chance(st.hint)) { hs = hinted(lo, hi); if (hs.length) c = rng.pick(hs); }
        cand = c ? c.w : rng.pick(pool(rng.pick(st.len), type && L < 18 ? '0' : st.tiers));   // first consonant-only words are everyday ones
        nc = V.bare(cand).length; nv = cand.length - nc;
        if (nv < 1 || nc < 2 || (type && (nc < 3 || nv < 2))) continue;
        w = cand; hint = c ? W.categories[c.cat].name : '';
        break;
      }
      var mode = type ? 'type' : 'fill', skel = type ? V.bare(w) : V.blanked(w);
      var answers = V.fits(mode, skel).slice(0, 30);
      if (answers.indexOf(w) < 0) answers[answers.length - 1] = w;
      return { mode: mode, skel: skel, a: w, answers: answers, hint: hint, limit: Math.round((type ? 40 : 26 + 2 * w.length) * squeeze(L, 40, 0.4)) };
    }
  });

  // ═══ Word ladder ════════════════════════════════════════════════════════
  V.oneApart = function (a, b) { return a.length === b.length && differs(a, b) === 1; };
  function ladderGraph(len) {
    return lazy('lad' + len, function () {
      var words = pool(len, '01'), bucket = Object.create(null), adj = [], i, j, k, key, b;
      for (i = 0; i < words.length; i++) {
        adj.push([]);
        for (j = 0; j < len; j++) push(bucket, words[i].slice(0, j) + '*' + words[i].slice(j + 1), i);
      }
      for (key in bucket) {
        b = bucket[key];
        for (j = 0; j < b.length; j++) for (k = 0; k < b.length; k++) if (j !== k) adj[b[j]].push(b[k]);
      }
      return { words: words, adj: adj };
    });
  }
  // a start word and a shortest chain of exactly d changes, all through common words
  function ladder(rng, len, d) {
    var G = ladderGraph(len), n = G.words.length, tries, s, dist, prev, q, head, u, v, i, ends, e, path;
    for (tries = 0; tries < 40; tries++) {
      s = rng.int(0, n - 1);
      if (!G.adj[s].length) continue;
      dist = []; prev = [];
      for (i = 0; i < n; i++) { dist.push(-1); prev.push(-1); }
      dist[s] = 0; q = [s]; head = 0; ends = [];
      while (head < q.length) {
        u = q[head++];
        if (dist[u] === d) { ends.push(u); continue; }
        for (i = 0; i < G.adj[u].length; i++) {
          v = G.adj[u][i];
          if (dist[v] < 0) { dist[v] = dist[u] + 1; prev[v] = u; q.push(v); }
        }
      }
      if (!ends.length) continue;
      e = rng.pick(ends); path = [];
      while (e !== s) { path.unshift(G.words[e]); e = prev[e]; }
      return { from: G.words[s], sol: path };
    }
    return null;
  }
  var LAD = [
    [1, { len: [3], d: [2] }], [3, { len: [3, 4], d: [2, 3] }], [6, { len: [4], d: [3] }], [11, { len: [4], d: [3, 4] }],
    [18, { len: [4, 5], d: [4] }], [27, { len: [4, 5], d: [4, 5] }], [41, { len: [4, 5], d: [5, 6] }]
  ];
  def('word-ladder', {
    group: 'wordplay', engine: 'items', ask: 'vrb-ladder', icon: 'a\u203Az', unlock: un('anagram', 3),
    name: 'Word ladder', desc: 'Turn one word into another, one letter at a time.',
    how: 'Tap a letter, then pick its replacement. Every step has to be a real word.',
    n: function (L) { return L < 11 ? 5 : 4; },
    time: function (L) { return Math.round((6 * maxOf(stage(L, LAD).d) + 2) * squeeze(L, 80, 0.5)); },
    gen: function (L, rng) {
      var st = stage(L, LAD), len = rng.pick(st.len), d = rng.pick(st.d), r = null;
      for (; d >= 2 && !r; d--) r = ladder(rng, len, d);
      if (!r) r = ladder(rng, 3, 2) || { from: 'cat', sol: ['cot', 'dot'] };
      var steps = r.sol.length;
      return { from: r.from, to: r.sol[steps - 1], steps: steps, sol: r.sol, max: steps + 3,
        limit: Math.round((25 + 20 * steps) * squeeze(L, 50, 0.4)) };
    }
  });

  // ═══ Hidden word ════════════════════════════════════════════════════════
  function hideIndex() {
    return lazy('hide', function () {
      var suf = Object.create(null), pre = Object.create(null), len, words, i, k, w;
      for (len = 4; len <= 7; len++) {
        words = pool(len, '01');
        for (i = 0; i < words.length; i++) {
          w = words[i];
          for (k = 1; k <= 4 && k < w.length; k++) { push(suf, w.slice(-k), w); push(pre, w.slice(0, k), w); }
        }
      }
      return { suf: suf, pre: pre };
    });
  }
  var HID = [
    [1, { len: [4], mid: true, max: 5, near: 0 }], [5, { len: [4], mid: false, max: 6, near: 0 }],
    [10, { len: [4, 5], mid: false, max: 6, near: 0.3 }], [16, { len: [5], mid: false, max: 7, near: 0.5 }],
    [25, { len: [5, 6], mid: false, max: 7, near: 0.8 }], [40, { len: [5, 6], mid: false, max: 7, near: 1 }]
  ];
  def('hidden-word', {
    group: 'wordplay', engine: 'choice', layout: 'grid', icon: '[w]', unlock: un('missing-vowels', 3),
    name: 'Hidden word', desc: 'A word hides across the gap between two others. Spot it.',
    how: 'Read across the gap: the end of the first word and the start of the second spell a third.',
    n: 10,
    time: function (L) { return Math.max(4, 9 - L * 0.08); },
    deadline: function (L) { return L < 20 ? 0 : Math.max(5000, 16000 - (L - 20) * 70); },
    gen: function (L, rng) {
      var st = stage(L, HID), ix = hideIndex(), H = 'fast', A = 'sofa', B = 'step', i = 2, tries = 0, h, k, as, bs, a, b;
      while (tries++ < 300) {
        h = rng.pick(pool(rng.pick(st.len), '01'));
        k = st.mid ? h.length >> 1 : rng.int(1, h.length - 1);
        as = ix.suf[h.slice(0, k)]; bs = ix.pre[h.slice(k)];
        if (!as || !bs) continue;
        a = rng.pick(as); b = rng.pick(bs);
        if (a.length > st.max || b.length > st.max || a === b || a.indexOf(h) >= 0 || b.indexOf(h) >= 0) continue;
        H = h; A = a; B = b; i = k;
        break;
      }
      var joined = A + B, same = pool(H.length, '01'), opts = [H], G, n, x, guard = 0;
      function free(w) { return opts.indexOf(w) < 0 && joined.indexOf(w) < 0; }
      if (rng.chance(st.near)) {            // look-alikes: one letter away from the answer
        G = ladderGraph(H.length); n = G.words.indexOf(H);
        if (n >= 0) rng.shuffle(G.adj[n]).forEach(function (j) { if (opts.length < 4 && free(G.words[j])) opts.push(G.words[j]); });
      }
      while (opts.length < 4 && guard++ < 200) { x = rng.pick(same); if (free(x)) opts.push(x); }
      opts = rng.shuffle(opts);
      var up = W.upper(H);
      return { q: A + ' ' + B, big: true, note: 'Which word is hidden across the gap?', options: opts, a: opts.indexOf(H),
        hidden: H, steps: [A.slice(0, A.length - i) + up.slice(0, i) + ' ' + up.slice(i) + B.slice(H.length - i)] };
    }
  });

  // ═══ Synonyms and antonyms ══════════════════════════════════════════════
  // groups: { a:[words], b:[words] (antonyms only), tags, band }; of[word] = its groups
  function meaning(kind) {
    return lazy(kind, function () {
      var bands = [], of = Object.create(null);
      W[kind].forEach(function (band, bi) {
        bands.push(band.map(function (s) {
          var p = s.split('|'), sides = p[0].split(' / ');
          var grp = { a: sides[0].split(' '), b: sides[1] ? sides[1].split(' ') : null, tags: p[1] ? p[1].split(' ') : [], band: bi };
          grp.a.concat(grp.b || []).forEach(function (w) { push(of, w, grp); });
          return grp;
        }));
      });
      return { bands: bands, of: of };
    });
  }
  V.meaning = meaning;
  // which bands a level draws from: weights for easy / medium / hard
  var BAND = [[1, [1, 0, 0]], [5, [3, 1, 0]], [9, [1, 2, 0]], [13, [1, 3, 1]], [18, [0, 2, 2]], [24, [0, 1, 3]], [32, [1, 2, 6]]];
  // wrong options: same difficulty band, nothing that shares a topic with the question
  function distractors(rng, M, band, words, grp, count) {
    var blocked = {}, out = [], b, order = [band, band - 1, band + 1, band - 2, band + 2];
    words.forEach(function (w) { M.of[w].forEach(function (x) { x.tags.forEach(function (tg) { blocked[tg] = 1; }); }); });
    function clean(w) {
      if (out.indexOf(w) >= 0) return false;
      return M.of[w].every(function (x) { return x !== grp && !x.tags.some(function (tg) { return blocked[tg]; }); });
    }
    for (var i = 0; i < order.length && out.length < count; i++) {
      b = M.bands[order[i]];
      if (!b) continue;
      var cand = [];
      b.forEach(function (x) { if (x !== grp) x.a.concat(x.b || []).forEach(function (w) { cand.push(w); }); });
      cand = rng.shuffle(cand);
      for (var j = 0; j < cand.length && out.length < count; j++) if (clean(cand[j])) out.push(cand[j]);
    }
    return out;
  }
  function meaningGen(kind, note) {
    return function (L, rng) {
      var M = meaning(kind), band = rng.weighted([0, 1, 2], stage(L, BAND)), grp = rng.pick(M.bands[band]), w, c, flip;
      if (grp.b) { flip = rng.chance(0.5); w = rng.pick(flip ? grp.b : grp.a); c = rng.pick(flip ? grp.a : grp.b); }
      else { var two = rng.sample(grp.a, 2); w = two[0]; c = two[1]; }
      var opts = rng.shuffle([c].concat(distractors(rng, M, band, [w, c], grp, 3)));
      return { q: w, big: true, note: note, options: opts, a: opts.indexOf(c), band: band };
    };
  }
  function meaningDeadline(L) { return L < 15 ? 0 : Math.max(3500, 12000 - (L - 15) * 63); }
  def('synonyms', {
    group: 'meaning', engine: 'choice', layout: 'grid', icon: '\u2248',
    name: 'Synonyms', desc: 'Pick the word that means the same.',
    how: 'One of the four means the same as the word on top. Trust your first read.',
    n: 12, time: function (L) { return Math.max(2.6, 5 - L * 0.06); }, deadline: meaningDeadline,
    gen: meaningGen('synonyms', 'Which word means the same?')
  });
  def('antonyms', {
    group: 'meaning', engine: 'choice', layout: 'grid', icon: '\u2260', unlock: un('synonyms', 2),
    name: 'Opposites', desc: 'Pick the word that means the opposite.',
    how: 'One of the four is the opposite of the word on top.',
    n: 12, time: function (L) { return Math.max(2.6, 5 - L * 0.06); }, deadline: meaningDeadline,
    gen: meaningGen('antonyms', 'Which word means the opposite?')
  });

  // ═══ Odd word out ═══════════════════════════════════════════════════════
  function cats() {
    return lazy('cats', function () {
      var keys = Object.keys(W.categories), has = {}, near = {}, clash = {};
      keys.forEach(function (k) {
        var c = W.categories[k], set = Object.create(null);
        c.items.concat(c.also).forEach(function (w) { set[w] = 1; });
        has[k] = set; near[k] = []; clash[k] = {};
      });
      W.catNear.forEach(function (s) { var p = s.split(' '); near[p[0]].push(p[1]); near[p[1]].push(p[0]); });
      W.catClash.forEach(function (s) { var p = s.split(' '); clash[p[0]][p[1]] = 1; clash[p[1]][p[0]] = 1; });
      return { keys: keys, has: has, near: near, clash: clash };
    });
  }
  V.cats = cats;
  def('odd-word', {
    group: 'meaning', engine: 'choice', icon: 'aaB',
    name: 'Odd word out', desc: 'All but one belong together. Find the one that does not.',
    how: 'Work out what most of the words have in common, then tap the one that does not fit.',
    n: 10,
    time: function (L) { return Math.max(3, 6 - L * 0.05); },
    deadline: function (L) { return L < 20 ? 0 : Math.max(4000, 12000 - (L - 20) * 60); },
    gen: function (L, rng) {
      var C = cats(), count = L < 8 ? 4 : L < 25 ? 5 : 6, pNear = L < 6 ? 0 : L < 16 ? 0.3 : L < 31 ? 0.6 : 0.8;
      var A, B, mains, odds, tries = 0;
      do {
        A = rng.pick(C.keys);
        if (C.near[A].length && rng.chance(pNear)) B = rng.pick(C.near[A]);
        else B = rng.pick(C.keys);
        if (B === A || C.clash[A][B]) { mains = null; continue; }
        if (L < 6 && C.near[A].indexOf(B) >= 0) { mains = null; continue; }
        mains = W.categories[A].items.filter(function (w) { return !C.has[B][w]; });
        odds = W.categories[B].items.filter(function (w) { return !C.has[A][w]; });
      } while ((!mains || mains.length < count - 1 || !odds.length) && tries++ < 200);
      var odd = rng.pick(odds), opts = rng.shuffle(rng.sample(mains, count - 1).concat([odd])).map(W.title);
      return { q: t('Which one does not belong?'), options: opts, a: opts.indexOf(W.title(odd)), layout: count > 4 ? 'list' : 'grid',
        cats: [A, B],
        steps: [t('The others: {c}', { c: t(W.categories[A].name) }), t('{w}: {c}', { w: W.title(odd), c: t(W.categories[B].name) })] };
    }
  });

  // ═══ Spelling ═══════════════════════════════════════════════════════════
  function spellings() {
    return lazy('spell', function () {
      return W.spelling.map(function (band) {
        return band.map(function (s) { var p = s.split(' '); return { right: p[0], wrong: p.slice(1) }; });
      });
    });
  }
  def('spelling', {
    group: 'meaning', engine: 'choice', icon: 'ie?', unlock: un('odd-word', 2),
    name: 'Spelling', desc: 'Words people often get wrong. Pick the right spelling.',
    how: 'Only one spelling is right. Later you also judge a single spelling: right or wrong?',
    n: 10,
    time: function (L) { return Math.max(2.5, 5 - L * 0.05); },
    deadline: function (L) { return L < 15 ? 0 : Math.max(3000, 10000 - (L - 15) * 50); },
    gen: function (L, rng) {
      var S = spellings(), band = rng.weighted([0, 1, 2], stage(L, BAND)), e = rng.pick(S[band]);
      if (L >= 6 && rng.chance(0.35)) {
        var good = rng.chance(0.5), shown = good ? e.right : rng.pick(e.wrong);
        return { q: shown, big: true, note: 'Is this spelled correctly?', options: [t('Yes'), t('No')], a: good ? 0 : 1, layout: 'row',
          word: e.right, steps: good ? null : [t('Right spelling: {w}', { w: e.right })] };
      }
      var opts = rng.shuffle([e.right].concat(rng.sample(e.wrong, L < 10 ? 2 : 3)));
      return { q: t('Which spelling is right?'), options: opts, a: opts.indexOf(e.right), word: e.right };
    }
  });

  // ═══ Fluency ════════════════════════════════════════════════════════════
  // does a word obey the rule of a letter round? (the dictionary check is separate)
  V.fluent = function (p, w) {
    var s = p.letters;
    if (w.length < p.min) return false;
    if (p.mode === 'starts') return w.length > s.length && w.indexOf(s) === 0;
    if (p.mode === 'ends') return w.length > s.length && w.lastIndexOf(s) === w.length - s.length;
    if (p.mode === 'has') return w.indexOf(s) > 0;
    return false;
  };
  // the list entry a typed word stands for in a category round, or null
  V.catMatch = function (key, w) {
    var set = cats().has[key], c = W.variants(w);
    for (var i = 0; i < c.length; i++) if (set[c[i]]) return c[i];
    return null;
  };
  function fluSecs(L) { return Math.round(60 * squeeze(L, 40, 0.67) / 5) * 5; }
  function fluBase(L) { return Math.min(12, 4 + Math.floor((L - 1) / 2.5)); }
  def('letter-fluency', {
    group: 'fluency', engine: 'vrb-fluency', icon: 'S..',
    name: 'Letter fluency', desc: 'One letter, one minute: how many words can you find?',
    how: 'Type every word you can think of that fits the rule. No names, and no cat-then-cats.',
    lesson: 'words-fluency',
    n: 1, time: fluSecs,
    gen: function (L, rng) {
      var rank = W.startRank, n = L < 5 ? 8 : L < 11 ? 12 : L < 21 ? 16 : L < 30 ? 20 : L < 60 ? 22 : L < 80 ? 24 : rank.length;
      var mode = 'starts', letters, f, r = rng.next(), i;
      if (L >= 21 && r < 0.25) { letters = rng.pick(W.digraphs.slice(0, L < 40 ? 12 : W.digraphs.length)); f = 0.55; }
      else if (L >= 11 && r < 0.5) {
        mode = L >= 16 && rng.chance(0.4) ? 'ends' : 'has';
        letters = rank.charAt(rng.int(0, 15)); f = mode === 'ends' ? 0.55 : 0.8;
      } else {
        i = rng.int(0, Math.min(n, rank.length) - 1); letters = rank.charAt(i);
        f = i < 10 ? 1 : i < 16 ? 0.85 : i < 20 ? 0.7 : 0.45;
      }
      return { mode: mode, letters: letters, min: L < 30 || mode === 'ends' ? 3 : 4,
        target: Math.max(3, Math.round(fluBase(L) * f)), secs: fluSecs(L) };
    }
  });
  var CAT_ORDER = ('animals foods colours body clothes fruits countries jobs sports vegetables kitchen vehicles furniture drinks ' +
    'family weather school places house feelings cities birds instruments tools languages shapes flowers trees seacreatures insects ' +
    'space metals spices fabrics gems').split(' ');
  def('category-fluency', {
    group: 'fluency', engine: 'vrb-fluency', icon: '{a}', unlock: un('letter-fluency', 2),
    name: 'Category fluency', desc: 'One category, one minute: name as many as you can.',
    how: 'Type everything you can think of in the category. A word I do not know never counts against you.',
    lesson: 'words-fluency',
    n: 1, time: fluSecs,
    gen: function (L, rng) {
      var order = CAT_ORDER.filter(function (k) { return W.categories[k]; });
      Object.keys(W.categories).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
      var n = L < 4 ? 8 : L < 9 ? 14 : L < 16 ? 22 : order.length, key = order[rng.int(0, Math.min(n, order.length) - 1)];
      var c = W.categories[key], size = c.items.length + c.also.length;
      return { mode: 'category', cat: key, min: 2,
        target: Math.max(3, Math.min(fluBase(L) + 1, Math.round(size * 0.33), 14)), secs: fluSecs(L) };
    }
  });

  // ═══ Reading span ═══════════════════════════════════════════════════════
  function sentences() {
    return lazy('sent', function () {
      return W.sentences.map(function (s) { var p = s.split('|'); return { text: p[0], yes: p[1].split(' '), no: p[2].split(' ') }; });
    });
  }
  V.sentences = sentences;
  var SPAN = [[1, 2], [3, 3], [6, 4], [10, 5], [15, 6], [21, 7], [30, 8], [45, 9]];
  def('reading-span', {
    group: 'fluency', engine: 'items', ask: 'vrb-span', icon: '\u2026a', unlock: un('letter-fluency', 3),
    name: 'Reading span', desc: 'Judge each sentence, and remember its last word for later.',
    how: 'Does the sentence make sense? Answer, and keep its last word in mind. Then give the last words back in order.',
    lesson: 'words-span',
    n: function (L) { var k = stage(L, SPAN); return k <= 3 ? 4 : k <= 7 ? 3 : 2; },
    time: function (L) { return Math.round(stage(L, SPAN) * 5.2 + 3); },
    gen: function (L, rng) {
      var k = stage(L, SPAN), frames = rng.shuffle(sentences()), used = {}, sents = [], lures = [], i, f, sense, list, last;
      var flags = [];
      for (i = 0; i < k; i++) flags.push(i % 2 === 0);
      flags = rng.shuffle(flags);
      if (rng.chance(0.5)) flags = flags.map(function (x) { return !x; });
      for (i = 0; i < frames.length && sents.length < k; i++) {
        f = frames[i]; sense = flags[sents.length];
        list = (sense ? f.yes : f.no).filter(function (w) { return !used[w]; });
        if (!list.length) continue;
        last = rng.pick(list); used[last] = 1;
        sents.push({ text: f.text.replace(W.blank, last), last: last, sense: sense });
      }
      var want = Math.min(3, 1 + (k >> 1));
      for (; i < frames.length && lures.length < want; i++) {
        list = frames[i].yes.concat(frames[i].no).filter(function (w) { return !used[w]; });
        if (!list.length) continue;
        last = rng.pick(list); used[last] = 1; lures.push(last);
      }
      var tiles = rng.shuffle(sents.map(function (x) { return x.last; }).concat(lures));
      return { sents: sents, lures: lures, tiles: tiles, pace: Math.round(9000 * squeeze(L, 30, 0.4)) };
    }
  });

  // ═══ Lessons ════════════════════════════════════════════════════════════
  var G = 'Words';
  MR.registerLesson({ id: 'words-anagram', group: G, title: 'Cracking anagrams', sub: 'Look for chunks, not letters', body: [
    'Staring at the whole jumble rarely works. Pull out a chunk you know and see what is left over.',
    { h: 'Chunks worth hunting for' },
    { ex: ['endings: -ing  -ed  -er  -ly  -tion', 'starts: un-  re-  pre-  dis-', 'pairs: th  ch  sh  st  tr  qu'] },
    'Then spread the vowels out. Most words alternate: a consonant or two, a vowel, a consonant or two.',
    { tip: 'Stuck? Shuffle. A new order breaks the wrong word your eye has locked onto.' }
  ] });
  MR.registerLesson({ id: 'words-fluency', group: G, title: 'Finding words fast', sub: 'Mine one vein, then move on', body: [
    'Your memory hands words over in clusters. The trick is to empty one cluster quickly and jump to the next the moment it dries up.',
    { h: 'Clusters for a letter' },
    { ex: ['same start: st-  stop, stone, storm, story', 'same sound: sing, sink, single, sister', 'a place: what is in the kitchen that starts with S?'] },
    { h: 'Clusters for a category' },
    { ex: ['animals: farm, then zoo, then pets, then the sea', 'food: breakfast, then lunch, then dessert'] },
    { tip: 'Two seconds of nothing means the cluster is empty. Switch straight away.' }
  ] });
  MR.registerLesson({ id: 'words-span', group: G, title: 'Reading span', sub: 'Think and hold at the same time', body: [
    'This is working memory under load: you have to understand each sentence while keeping a growing list of words alive.',
    'It is the same skill you use when you read a long paragraph and still remember how it started.',
    { h: 'What helps' },
    'Chain the last words into one silly picture as you go: glass, key, sand becomes a glass key buried in sand.',
    { tip: 'Answer the sense question quickly. The longer you look at a sentence, the more the earlier words fade.' }
  ] });
})(typeof window !== 'undefined' ? window : globalThis);
