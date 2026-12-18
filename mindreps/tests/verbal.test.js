/* The word pack and every word exercise: is each puzzle really solvable, is
 * each "right answer" the only right one, and is the content clean? */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadApp, LEVELS, ROOT } = require('./helpers');

const MR = loadApp();
const W = MR.words, V = MR.verbal;
const SEEDS = 20;

function each(id, fn) {
  const s = MR.skills[id];
  assert.ok(s, 'skill ' + id + ' is registered');
  LEVELS.forEach(function (L) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const p = s.gen(L, MR.rng(seed * 7919 + L * 13));
      try { fn(p, L); } catch (e) { e.message = id + ' L' + L + ' seed ' + seed + ': ' + e.message + '\n  ' + JSON.stringify(p).slice(0, 400); throw e; }
    }
  });
}
function sorted(w) { return w.split('').sort().join(''); }
function apart(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return a.length === b.length ? n : 99; }
function uniq(a) { return new Set(a).size === a.length; }
// arrays made inside the app's sandbox have another Array.prototype, so compare by value
function same(a, b, msg) { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg); }
const common = new Set([].concat(W.tier(0), W.tier(1), W.tier(2)));
const catItems = new Set();
Object.keys(W.categories).forEach(function (k) { W.categories[k].items.forEach(function (w) { catItems.add(w); }); });

// sha256('mindreps:' + word), first 10 hex digits, of every word the build removed.
// Kept as hashes so that the words themselves stay out of the repository.
const REMOVED = (
  '00cff3cd01 00e05752ce 011cfaf357 01f93ccd60 027e8d7e43 03c23a1a98 03eef00bea 0588e3992d 058e754411 0625dd6a57 ' +
  '083ae95a04 08d1ca6471 09a49cfadb 0a7dd7bbb1 0b3c6b3923 0c1dca3c1d 0c4d39231e 0ce4f1cef0 0d3c503b26 0dd6501965 ' +
  '0de5fa718a 0df6dc9346 0e505d3ff7 0e94b7932a 0f03d8daa1 1048076ef3 153cd50d77 15db1bbd01 15ffbf46b3 161e273be2 ' +
  '16ed18642d 16f57502d6 16f58d9f11 17cb25a6e9 1907aac88c 1a358f1b76 1acaac4f86 1bc6b7fca3 1caeaeee03 1cce2bdbc0 ' +
  '1d782c6e59 1de1b44f96 1f2dd618c1 1f95763ebe 1f95c5e88b 20e0f43670 221faf2f42 22bc4a0f00 22d60888fe 2316eb75f6 ' +
  '25360dc9d3 254f426e55 257bcdc5f8 2638a050c1 26ea60408e 271bc276ed 27993ee65c 285598aaea 28ab5785b1 2a18da9e0c ' +
  '2a47ceb08e 2a85fd3cb7 2aeaafdb90 2af3efd930 2b5ea060fa 2c180b59e9 2d6986dbeb 2ed626dfcd 2f4d1a12c7 303c945bcf ' +
  '310c36f7ce 32999c5338 33e3e310b9 3484b55a5a 34edfcccfb 34fece9053 355bd62a12 3579bbd759 364c6c2637 3718d2e70c ' +
  '397048e1b6 3984332d40 39bef23368 3a04d5e68f 3ab5bb11fb 3b3dd07de4 3c7bbff829 3cccbdbf36 3d9eac2c7d 3ddd5da4ef ' +
  '3e7c33dcbd 40607f35c5 40fc715135 424fae28ad 4394e4e94e 44b1e18785 458f7e6efb 45e614d0ba 473ba22336 487ccd7649 ' +
  '493485dd6a 494e29bbbe 49edc114b0 4a717a7dab 4a77670755 4a947a2bbc 4aa505767c 4b11a9183c 4b1d384e52 4bc0d18ed8 ' +
  '4cc995bee9 4d42635b0d 4d71406727 4d91b2ec1d 51ac294390 51f0301699 52737e235a 53fe055336 5554f8c44b 564d54d5ec ' +
  '566f7a5e98 5670ba3b87 56de5c8ce3 58261ba8be 584fbf1b69 585f6487dd 5920c9ca71 59503c5379 59829ad054 598fd60daf ' +
  '5a3c935a6c 5b12ee370e 5cf618770a 5f4500b9e7 60b77a6308 63454e0613 63930784b4 648e4f02a9 64c6121a48 67ce0a17ea ' +
  '69197b57a6 6cbb350460 700cc937ff 7080add0c1 70bc7e32eb 70ec6f8364 71c24f89b1 72469b8302 7251d4ecc0 73c3fb6eee ' +
  '75e5f4ed33 765ceb8cc0 781bda249e 78b0025fd9 7a4664bbd5 7ae833da2e 7afc33a790 7b8a6d437c 7cb8b12a82 7fb85a8b1a ' +
  '807eb586ab 80a6ca7017 80cbe3fd9f 8158502ad4 82d19013d4 82e636859f 8450542723 84e8ba0f5b 858894357e 8745e76424 ' +
  '875fea60a1 87b3a0eac4 87e6fb44c8 8870cfd5aa 88ecd7de83 89a47731ef 8b1feffa06 8b4312a377 8ba0a7959d 8c9382bb2f ' +
  '8cc9f27b73 8cdf373165 8d3b815d92 8e2cbf1ca7 8e31db9a85 8ed2a8de7d 910d321b3d 914b0a6938 93a65106ec 94f028c619 ' +
  '9508168af5 96a18fcde8 9734a8d286 983cea5632 98e73a4b16 98f38e3876 99280f6a20 9940b44e55 9997745785 9a2ba9d72c ' +
  '9ac79bcd85 9b7d499979 9be16bd81a 9cb84b02e7 9f9528353d 9fd0e07389 a00c9da053 a0249d8c49 a1b1011037 a1d1341345 ' +
  'a297e49823 a3bdbb9b53 a414becb87 a53345d87c a5a908400a a8219a9ea6 a98181fdbc a9898d1bc2 aa480649cf aaf1ac4428 ' +
  'abe5d57276 ac29f54e59 ac59fa24e2 ada6b3d8ed af78617f09 afda748c85 b0443c58e5 b05cc1280d b07738f53e b11b6af8b5 ' +
  'b1460dea9b b607a0fed9 b7a7562570 b7ad0f6dc5 b9e0a3f6ef bac4a74701 bc64d6c677 bd55b79c5c be82caffd9 bef7d76c42 ' +
  'bf2f2a5572 bf3e4f2e62 c2bd610b5a c2c74535b4 c36a64bfd4 c3af2a2c08 c44f282f70 c565df4af4 c6c3aaed68 c76d204924 ' +
  'cad9059195 cb8b30a6be cc54e82257 cc8ed43600 cc8f4d8953 ccbe17a71e cd158713e6 cd8d819d28 cf7f3bab7b cfb07b97eb ' +
  'd06195b641 d2b94c56b6 d4bf008224 d7b10a29bc d99481c310 db2c8e8411 dbb0acebb2 dd09fce542 de16ac9030 de6ad9c1eb ' +
  'dec754c93e df18795198 df4a5a4964 df56719cc3 e0cc210e8e e0f09e62ce e10eebef2d e1c487d816 e2191060c7 e3a516646e ' +
  'e43489a64a e4b97aeb78 e5008f1711 e610dc694d e7c5601237 e80d50b250 e81ee19d71 e9a6860cd7 e9d284e111 eb2d6f3e45 ' +
  'eb6c6df136 ec00509887 ec0f6dd4d5 edaa90d806 eed1114b2e f0f21ae624 f2c90ac65b f3a7f544ab f4a03630cb f4e6a762fc ' +
  'f53ad225fd f6163e5f7a f6a109de21 f80d843a4a f8b5d5cbea f8bd7138a6 f917a8353f f96dd2b061 fc0802e120 fc5d549275 ' +
  'fc65b1cd58 fc6e839ae6 fc7b81be62 fd23795d02 fd65e9a9e0 fdc20db170 fdcc36f15a fe50cfa7c9 fee4a76281 ff662e0cba'
).split(' ');

// ── The pack ────────────────────────────────────────────────────────────
test('words: the shipped file is within its size budget', function () {
  const size = fs.statSync(path.join(ROOT, 'js/content/words.js')).size;
  assert.ok(size < 700 * 1024, 'words.js is ' + size + ' bytes');
  assert.ok(size > 200 * 1024, 'words.js looks truncated: ' + size + ' bytes');
});

test('words: dictionary is lowercase a-z, 2-15 letters, sorted, without repeats', function () {
  const all = W.all();
  assert.ok(all.length > 60000 && all.length < 120000, 'dictionary has ' + all.length + ' words');
  for (let i = 0; i < all.length; i++) {
    assert.ok(/^[a-z]{2,15}$/.test(all[i]), 'bad entry "' + all[i] + '"');
    if (i) assert.ok(all[i - 1] < all[i], 'order broken at ' + all[i]);
  }
});

test('words: ordinary words are in, both spellings where they differ', function () {
  ('the and cat dog house water because friend beautiful necessary rhythm queue zebra jazz quiz onyx yacht ' +
    'running jumped cities happiest children mice went colour color centre center realise realize travelled traveled ' +
    'grey gray theatre theater organisation organization kitchen elephant umbrella yesterday tomorrow').split(' ')
    .forEach(function (w) { assert.ok(W.has(w), '"' + w + '" should be a word'); });
  ['zzz', 'qwertz', 'teh', 'xq', 'a', 'recieve', 'definately', '', 'Cat', 'cat '].forEach(function (w) {
    assert.ok(!W.has(w), '"' + w + '" should not be a word');
  });
});

test('words: nothing from the blocklist is shipped', function () {
  assert.ok(REMOVED.length > 250);
  const bad = new Set(REMOVED);
  function hash(w) { return crypto.createHash('sha256').update('mindreps:' + w).digest('hex').slice(0, 10); }
  const hits = W.all().filter(function (w) { return bad.has(hash(w)); });
  same(hits, []);
  // and the curated material is clean too
  const curated = [];
  Object.keys(W.categories).forEach(function (k) { curated.push.apply(curated, W.categories[k].items.concat(W.categories[k].also)); });
  W.sentences.forEach(function (s) { curated.push.apply(curated, s.toLowerCase().split(/[^a-z]+/)); });
  same(curated.filter(function (w) { return w && bad.has(hash(w)); }), []);
});

test('words: the three puzzle tiers are common dictionary words and do not overlap', function () {
  const seen = new Set();
  [0, 1, 2].forEach(function (i) {
    const tier = W.tier(i);
    assert.ok(tier.length >= 1500, 'tier ' + i + ' has ' + tier.length + ' words');
    tier.forEach(function (w) {
      assert.ok(W.has(w), 'tier word "' + w + '" is in the dictionary');
      assert.ok(!seen.has(w), '"' + w + '" is in two tiers'); seen.add(w);
      assert.ok(w.length >= 3 && w.length <= 11);
    });
  });
  assert.ok(seen.size >= 3000 && seen.size <= 20000, 'a few thousand common words: ' + seen.size);
});

test('words: stem() spots simple inflections', function () {
  [['cats', 'cat'], ['boxes', 'box'], ['cities', 'city'], ['jumped', 'jump'], ['running', 'run'], ['making', 'make'],
    ['stopped', 'stop'], ['tried', 'try'], ['cat', 'cat'], ['bus', 'bus'], ['glass', 'glass'], ['sing', 'sing'], ['red', 'red']]
    .forEach(function (c) { assert.strictEqual(W.stem(c[0]), c[1], 'stem of ' + c[0]); });
});

// ── Curated lists ───────────────────────────────────────────────────────
test('words: categories are big enough, clean, and free of repeats', function () {
  const keys = Object.keys(W.categories);
  assert.ok(keys.length >= 25, keys.length + ' categories');
  keys.forEach(function (k) {
    const c = W.categories[k], all = c.items.concat(c.also);
    assert.ok(c.name && c.name.length <= 24, k + ' has a short name');
    assert.ok(c.items.length >= 15 && c.items.length <= 50, k + ' has ' + c.items.length + ' clear members');
    assert.ok(uniq(all), k + ' repeats a word: ' + all.filter(function (w, i) { return all.indexOf(w) !== i; }));
    all.forEach(function (w) { assert.ok(/^[a-z]+$/.test(w), k + ': "' + w + '" must be lowercase letters'); });
    if (!c.proper) c.items.forEach(function (w) { assert.ok(W.has(w), k + ': "' + w + '" is not in the dictionary'); });
  });
  W.catNear.concat(W.catClash).forEach(function (pair) {
    const p = pair.split(' ');
    assert.ok(p.length === 2 && W.categories[p[0]] && W.categories[p[1]], 'bad category pair "' + pair + '"');
  });
});

test('words: synonym and antonym lists are large, in the dictionary, and consistent', function () {
  let syn = 0, ant = 0;
  W.synonyms.forEach(function (band) {
    band.forEach(function (s) {
      const p = s.split('|'), ws = p[0].split(' ');
      assert.ok(ws.length >= 2 && uniq(ws), 'synonym group "' + s + '"');
      ws.forEach(function (w) { assert.ok(/^[a-z]+$/.test(w) && W.has(w), 'synonym "' + w + '"'); });
      assert.ok(p[1] && /^[a-z ]+$/.test(p[1]), 'synonym group needs topic tags: "' + s + '"');
      syn += ws.length - 1;
    });
  });
  W.antonyms.forEach(function (band) {
    band.forEach(function (s) {
      const p = s.split('|'), sides = p[0].split(' / ');
      assert.strictEqual(sides.length, 2, 'antonym group "' + s + '"');
      const a = sides[0].split(' '), b = sides[1].split(' ');
      assert.ok(uniq(a.concat(b)), 'antonym group repeats a word: "' + s + '"');
      a.concat(b).forEach(function (w) { assert.ok(/^[a-z]+$/.test(w) && W.has(w), 'antonym "' + w + '"'); });
      ant += a.length * b.length;
    });
  });
  assert.ok(syn >= 150, syn + ' synonym pairs');
  assert.ok(ant >= 120, ant + ' antonym pairs');
  assert.strictEqual(W.synonyms.length, 3); assert.strictEqual(W.antonyms.length, 3);
});

test('words: spelling list has real words and misspellings that are not words', function () {
  const seen = new Set(); let n = 0;
  W.spelling.forEach(function (band) {
    band.forEach(function (s) {
      const p = s.split(' ');
      assert.ok(p.length >= 2 && uniq(p), 'spelling entry "' + s + '"');
      assert.ok(W.has(p[0]), '"' + p[0] + '" should be the right spelling');
      assert.ok(!seen.has(p[0]), p[0] + ' is listed twice'); seen.add(p[0]);
      p.slice(1).forEach(function (w) {
        assert.ok(/^[a-z]+$/.test(w) && !W.has(w), 'misspelling "' + w + '" is itself a word');
        assert.ok(Math.abs(w.length - p[0].length) <= 2, '"' + w + '" is not a plausible slip for ' + p[0]);
      });
      n++;
    });
  });
  assert.ok(n >= 100, n + ' spelling words');
});

test('words: reading-span sentences have a gap, sensible endings and nonsense endings', function () {
  let total = 0;
  const texts = new Set();
  assert.ok(W.sentences.length >= 100, W.sentences.length + ' sentence frames');
  W.sentences.forEach(function (s) {
    const p = s.split('|');
    assert.strictEqual(p.length, 3, 'sentence "' + s + '"');
    assert.ok(p[0].indexOf(W.blank) === p[0].length - W.blank.length, 'the gap is the last word: "' + p[0] + '"');
    assert.ok(!texts.has(p[0]), 'frame repeated: ' + p[0]); texts.add(p[0]);
    const yes = p[1].split(' '), no = p[2].split(' ');
    assert.ok(yes.length >= 1 && no.length >= 2, 'endings for "' + p[0] + '"');
    assert.ok(uniq(yes.concat(no)), 'an ending is listed twice in "' + s + '"');
    yes.concat(no).forEach(function (w) { assert.ok(/^[a-z]+$/.test(w) && W.has(w), 'ending "' + w + '"'); });
    total += yes.length + no.length;
  });
  assert.ok(total >= 300, total + ' distinct sentences');
});

// ── Exercises ───────────────────────────────────────────────────────────
test('verbal: enough exercises, several open from the start, unlocks stay inside the domain', function () {
  const mine = MR.skillsIn('verbal');
  assert.ok(mine.length >= 10, mine.length + ' word exercises');
  assert.ok(mine.filter(function (s) { return !s.unlock; }).length >= 4, 'at least four are open on day one');
  mine.forEach(function (s) {
    if (s.unlock) assert.strictEqual(MR.skills[s.unlock.skill].domain, 'verbal', s.id + ' unlocks inside the domain');
    assert.ok(MR.GROUPS[s.group], s.id + ' has a labelled group');
  });
});

test('anagram: the letters are the answer rearranged, never a word as given, and every solution is listed', function () {
  const index = new Map();
  W.all().forEach(function (w) { const k = sorted(w); if (!index.has(k)) index.set(k, []); index.get(k).push(w); });
  let longest = 0;
  each('anagram', function (p, L) {
    assert.ok(W.has(p.a) && common.has(p.a), 'answer is a common word');
    assert.strictEqual(sorted(p.letters), sorted(p.a), 'letters are a permutation of the answer');
    same(p.answers.slice().sort(), index.get(sorted(p.a)).slice().sort(), 'answers = every dictionary anagram');
    assert.ok(p.answers.indexOf(p.letters) < 0 && !W.has(p.letters), 'the scramble is not a word itself');
    assert.ok(p.a.length >= 4 && p.a.length <= 11);
    assert.ok(p.limit >= 15 && p.limit <= 120, 'time limit ' + p.limit);
    if (L >= 50) longest = Math.max(longest, p.a.length);
    if (L === 1) assert.strictEqual(p.a.length, 4);
  });
  assert.ok(longest >= 9, 'high levels reach long words');
});

test('missing vowels: the skeleton matches the answer and every listed answer fits', function () {
  const hints = {};
  Object.keys(W.categories).forEach(function (k) { hints[W.categories[k].name] = W.categories[k]; });
  let typed = 0, filled = 0;
  each('missing-vowels', function (p, L) {
    assert.ok(W.has(p.a) && (common.has(p.a) || catItems.has(p.a)), 'answer is a common word');
    assert.ok(p.mode === 'fill' || p.mode === 'type');
    const vowels = new RegExp('[' + W.vowels + ']', 'g');
    if (p.mode === 'fill') {
      filled++;
      assert.strictEqual(p.skel, p.a.replace(vowels, '_'));
      assert.ok(p.skel.indexOf('_') >= 0 && /[a-z]/.test(p.skel));
      p.answers.forEach(function (w) { assert.ok(W.has(w) && w.replace(vowels, '_') === p.skel, w + ' fits'); });
    } else {
      typed++;
      assert.strictEqual(p.skel, p.a.replace(vowels, ''));
      assert.ok(p.skel.length >= 3 && p.a.length - p.skel.length >= 2);
      p.answers.forEach(function (w) { assert.ok(W.has(w) && w.replace(vowels, '') === p.skel, w + ' fits'); });
    }
    assert.ok(uniq(p.answers) && p.answers.indexOf(p.a) >= 0, 'the answer is among the answers');
    assert.ok(V.fitsWord(p, p.a) && !V.fitsWord(p, p.a + 'x') && !V.fitsWord(p, 'zzzz'));
    if (p.hint) assert.ok(hints[p.hint] && hints[p.hint].items.indexOf(p.a) >= 0, 'the hint is the word\'s category');
    if (L <= 5) assert.strictEqual(p.mode, 'fill');
    if (L >= 30) assert.strictEqual(p.mode, 'type');
  });
  assert.ok(typed > 100 && filled > 100);
});

test('word ladder: every puzzle is solvable in exactly the stated number of steps', function () {
  const graphs = {};
  function shortest(from, to) {
    const len = from.length;
    if (!graphs[len]) graphs[len] = W.tier(0).concat(W.tier(1)).filter(function (w) { return w.length === len; });
    const words = graphs[len], dist = new Map([[from, 0]]), queue = [from];
    while (queue.length) {
      const u = queue.shift();
      if (u === to) return dist.get(u);
      words.forEach(function (w) { if (!dist.has(w) && apart(u, w) === 1) { dist.set(w, dist.get(u) + 1); queue.push(w); } });
    }
    return -1;
  }
  let checked = 0;
  each('word-ladder', function (p, L) {
    const chain = [p.from].concat(p.sol);
    assert.strictEqual(p.sol.length, p.steps); assert.strictEqual(p.sol[p.steps - 1], p.to);
    assert.ok(uniq(chain), 'no word twice');
    chain.forEach(function (w, i) {
      assert.ok(W.has(w) && common.has(w), w + ' is a common word');
      if (i) { assert.strictEqual(apart(chain[i - 1], w), 1, chain[i - 1] + ' -> ' + w); assert.ok(V.oneApart(chain[i - 1], w)); }
    });
    assert.ok(p.steps >= 2 && p.steps <= 6 && p.max >= p.steps + 2);
    if (L <= 2) assert.ok(p.from.length === 3 && p.steps === 2);
    if (checked++ % 9 === 0) assert.strictEqual(shortest(p.from, p.to), p.steps, 'no shorter way through common words');
  });
});

test('hidden word: the answer spans the gap and no other option is hiding anywhere', function () {
  each('hidden-word', function (p) {
    const parts = p.q.split(' '), joined = parts.join(''), H = p.options[p.a];
    assert.strictEqual(parts.length, 2); assert.strictEqual(H, p.hidden);
    parts.forEach(function (w) { assert.ok(W.has(w) && common.has(w), w + ' is a common word'); });
    assert.ok(p.options.length === 4 && uniq(p.options));
    const at = joined.indexOf(H);
    assert.ok(at >= 0 && at < parts[0].length && at + H.length > parts[0].length, 'the word crosses the gap');
    assert.strictEqual(joined.indexOf(H, at + 1), -1);
    p.options.forEach(function (w, i) {
      assert.ok(W.has(w), w + ' is a word');
      if (i !== p.a) assert.ok(joined.indexOf(w) < 0, w + ' is hidden as well');
    });
    assert.strictEqual(p.steps[0].toLowerCase(), p.q);
  });
});

function partners(list, word) {
  const out = new Set();
  list.forEach(function (band) {
    band.forEach(function (s) {
      const sides = s.split('|')[0].split(' / ').map(function (x) { return x.split(' '); });
      if (sides.length === 1) { if (sides[0].indexOf(word) >= 0) sides[0].forEach(function (w) { if (w !== word) out.add(w); }); }
      else {
        if (sides[0].indexOf(word) >= 0) sides[1].forEach(function (w) { out.add(w); });
        if (sides[1].indexOf(word) >= 0) sides[0].forEach(function (w) { out.add(w); });
      }
    });
  });
  return out;
}
test('synonyms: exactly one option is a listed synonym', function () {
  const bands = new Set();
  each('synonyms', function (p, L) {
    const right = partners(W.synonyms, p.q);
    assert.ok(p.options.length === 4 && uniq(p.options) && p.options.indexOf(p.q) < 0);
    same(p.options.filter(function (w) { return right.has(w); }), [p.options[p.a]]);
    // nor may a wrong option be a listed opposite's synonym of the answer, or a synonym of a synonym
    p.options.forEach(function (w, i) { if (i !== p.a) assert.ok(!partners(W.synonyms, p.options[p.a]).has(w), w + ' is a synonym of the answer'); });
    if (L <= 4) assert.strictEqual(p.band, 0);
    bands.add(p.band);
  });
  assert.strictEqual(bands.size, 3);
});

test('antonyms: exactly one option is a listed opposite', function () {
  each('antonyms', function (p, L) {
    const right = partners(W.antonyms, p.q);
    assert.ok(p.options.length === 4 && uniq(p.options) && p.options.indexOf(p.q) < 0);
    same(p.options.filter(function (w) { return right.has(w); }), [p.options[p.a]]);
    if (L <= 4) assert.strictEqual(p.band, 0);
  });
});

test('odd word out: one outsider, and no word could belong to both groups', function () {
  const C = V.cats();
  each('odd-word', function (p, L) {
    const A = p.cats[0], B = p.cats[1], words = p.options.map(function (w) { return w.toLowerCase(); });
    assert.ok(A !== B && W.categories[A] && W.categories[B]);
    assert.ok(uniq(words) && words.length >= 4 && words.length <= 6);
    const outside = words.filter(function (w) { return !C.has[A][w]; });
    same(outside, [words[p.a]], 'exactly one word is not in the main group');
    assert.ok(W.categories[B].items.indexOf(words[p.a]) >= 0, 'the outsider is a clear member of the other group');
    words.forEach(function (w, i) {
      if (i !== p.a) { assert.ok(W.categories[A].items.indexOf(w) >= 0); assert.ok(!C.has[B][w], w + ' belongs to both groups'); }
    });
    assert.ok(W.catClash.indexOf(A + ' ' + B) < 0 && W.catClash.indexOf(B + ' ' + A) < 0, 'overlapping groups are never paired');
    if (L < 6) assert.ok(W.catNear.indexOf(A + ' ' + B) < 0 && W.catNear.indexOf(B + ' ' + A) < 0, 'early levels use unrelated groups');
    assert.strictEqual(p.steps.length, 2);
  });
});

test('spelling: one right spelling among the options; right/wrong judgments are true', function () {
  let judged = 0;
  each('spelling', function (p) {
    if (p.note) {
      judged++;
      assert.strictEqual(p.options.length, 2);
      assert.strictEqual(p.a, W.has(p.q) ? 0 : 1);
      if (p.a === 1) assert.ok(p.steps[0].indexOf(p.word) >= 0, 'a miss shows the right spelling');
    } else {
      assert.ok(p.options.length >= 2 && p.options.length <= 4 && uniq(p.options));
      same(p.options.filter(function (w) { return W.has(w); }), [p.options[p.a]]);
    }
    assert.ok(W.has(p.word));
  });
  assert.ok(judged > 50);
});

test('letter fluency: the rule always leaves plenty of words to find', function () {
  const everyday = W.tier(0).concat(W.tier(1), W.tier(2));      // base forms only: plurals and -ing forms come on top
  const modes = new Set();
  each('letter-fluency', function (p, L) {
    modes.add(p.mode);
    assert.ok(['starts', 'ends', 'has'].indexOf(p.mode) >= 0 && /^[a-z]{1,2}$/.test(p.letters));
    assert.ok(p.target >= 3 && p.target <= 14 && p.secs >= 30 && p.secs <= 60 && p.min >= 3 && p.min <= 4);
    const easy = everyday.filter(function (w) { return V.fluent(p, w); }).length;
    const any = W.all().filter(function (w) { return V.fluent(p, w); }).length;
    assert.ok(easy >= p.target * 2.5, 'only ' + easy + ' everyday words for a target of ' + p.target);
    assert.ok(any >= p.target * 8, 'only ' + any + ' words for a target of ' + p.target);
    if (L <= 10) assert.ok(p.mode === 'starts' && p.letters.length === 1);
  });
  assert.strictEqual(modes.size, 3);
  const p = { mode: 'starts', letters: 's', min: 3 };
  assert.ok(V.fluent(p, 'sun') && !V.fluent(p, 'so') && !V.fluent(p, 'bus'));
  assert.ok(V.fluent({ mode: 'has', letters: 't', min: 3 }, 'water') && !V.fluent({ mode: 'has', letters: 't', min: 3 }, 'tea'));
  assert.ok(V.fluent({ mode: 'ends', letters: 'd', min: 3 }, 'bird') && !V.fluent({ mode: 'ends', letters: 'd', min: 3 }, 'door'));
});

test('category fluency: targets are reachable and plurals are understood', function () {
  each('category-fluency', function (p) {
    const c = W.categories[p.cat];
    assert.ok(c, 'category ' + p.cat);
    assert.ok(p.target >= 3 && p.target <= 14 && p.target * 1.2 <= (c.items.length + c.also.length) * 0.45, 'target ' + p.target + ' for ' + p.cat);
    assert.ok(p.secs >= 30 && p.secs <= 60);
  });
  assert.strictEqual(V.catMatch('animals', 'cats'), 'cat');
  assert.strictEqual(V.catMatch('animals', 'foxes'), 'fox');
  assert.strictEqual(V.catMatch('kitchen', 'chopstick'), 'chopsticks');
  assert.strictEqual(V.catMatch('fruits', 'cherries'), 'cherry');
  assert.strictEqual(V.catMatch('countries', 'egypt'), 'egypt');
  assert.strictEqual(V.catMatch('animals', 'table'), null);
});

test('reading span: sets grow with level, senses are as listed, recall tiles hold every last word once', function () {
  const frames = {};
  V.sentences().forEach(function (f) { frames[f.text] = f; });
  const sizes = {};
  each('reading-span', function (p, L) {
    const lasts = p.sents.map(function (s) { return s.last; });
    sizes[L] = p.sents.length;
    assert.ok(uniq(lasts) && uniq(p.tiles) && uniq(p.lures));
    same(p.tiles.slice().sort(), lasts.concat(p.lures).sort());
    assert.ok(p.lures.length >= 1);
    p.sents.forEach(function (s) {
      assert.ok(s.text.slice(-s.last.length) === s.last && s.text.indexOf(W.blank) < 0);
      const f = frames[s.text.slice(0, -s.last.length) + W.blank];
      assert.ok(f, 'sentence comes from a frame: ' + s.text);
      assert.ok((s.sense ? f.yes : f.no).indexOf(s.last) >= 0, 'sense flag is true to the list: ' + s.text);
    });
    const senses = new Set(p.sents.map(function (s) { return s.sense; }));
    assert.strictEqual(senses.size, 2, 'a set mixes sense and nonsense');
    assert.ok(p.pace >= 3000 && p.pace <= 9000);
  });
  assert.strictEqual(sizes[1], 2);
  assert.ok(sizes[10] >= 5 && sizes[60] >= 8 && sizes[500] <= 9);
  for (let i = 1; i < LEVELS.length; i++) assert.ok(sizes[LEVELS[i]] >= sizes[LEVELS[i - 1]], 'set size never shrinks');
});

test('verbal: the endless tail turns up the clock instead of repeating itself', function () {
  function avg(id, L, key) {
    let s = 0; for (let seed = 1; seed <= 30; seed++) s += MR.skills[id].gen(L, MR.rng(seed * 101 + L))[key];
    return s / 30;
  }
  assert.ok(avg('anagram', 500, 'limit') < avg('anagram', 80, 'limit'));
  assert.ok(avg('word-ladder', 500, 'limit') < avg('word-ladder', 45, 'limit'));
  assert.ok(avg('reading-span', 500, 'pace') < avg('reading-span', 30, 'pace'));
  assert.ok(avg('letter-fluency', 500, 'secs') < avg('letter-fluency', 40, 'secs'));
  ['synonyms', 'antonyms', 'odd-word', 'spelling', 'hidden-word'].forEach(function (id) {
    const d = MR.skills[id].deadline;
    assert.ok(d(1) === 0 && d(500) > 0 && d(500) < d(40) && d(500) >= 3000, id + ' deadline');
  });
});
