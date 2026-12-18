/* Storage, levels, streaks, spaced repetition, the daily planner and the fact decks. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers');

const DAY = 86400000;
function fresh(storage) {
  const MR = loadApp({ storage: storage });
  MR.clock.offset = 0;
  return MR;
}
function travel(MR, days) { MR.clock.offset += days * DAY; }
function perfect(n) { return { correct: n, total: n, times: Array(n).fill(500) }; }
function scored(n, right, ms) { return { correct: right, total: n, times: Array(n).fill(ms || 500) }; }

// ── storage ─────────────────────────────────────────────────────────────
test('store: save and reload round-trips the state', function () {
  const disk = {};
  let MR = fresh(disk);
  MR.state.xp = 321; MR.sk('add-1d').lv = 7; MR.state.mydeck.push({ id: 'c1', q: 'مرحبا', a: 'hello' });
  assert.ok(MR.store.save());
  MR = fresh(disk);
  assert.strictEqual(MR.state.xp, 321);
  assert.strictEqual(MR.state.skills['add-1d'].lv, 7);
  assert.strictEqual(MR.state.mydeck[0].q, 'مرحبا');
});

test('store: a corrupt main copy falls back to the last good backup', function () {
  const disk = {};
  let MR = fresh(disk);
  MR.state.xp = 50; MR.store.save();
  MR = fresh(disk);                                  // a good load refreshes the backup
  disk.mindreps_state = '{"v":1,"xp":5';             // truncated write
  MR = fresh(disk);
  assert.strictEqual(MR.state.xp, 50);
  assert.strictEqual(MR.store.recovered, true);
});

test('store: garbage with no backup starts clean instead of crashing', function () {
  const MR = fresh({ mindreps_state: 'not json at all' });
  assert.strictEqual(MR.state.xp, 0);
  assert.strictEqual(MR.state.v, MR.store.VERSION);
});

test('store: state from a newer version is not loaded', function () {
  const MR = fresh({ mindreps_state: JSON.stringify({ v: 99, xp: 7 }) });
  assert.strictEqual(MR.state.xp, 0);
});

test('store: missing fields are filled in (older saves keep working)', function () {
  const MR = fresh({ mindreps_state: JSON.stringify({ v: 1, xp: 12, settings: { len: 5 }, streak: { cur: 3 } }) });
  assert.strictEqual(MR.state.xp, 12);
  assert.strictEqual(MR.state.settings.len, 5);
  assert.strictEqual(MR.state.settings.theme, 'auto');
  assert.strictEqual(MR.state.streak.freezes, 0);
  assert.deepStrictEqual(Object.keys(MR.state.skills), []);
  assert.ok(Array.isArray(MR.state.mydeck));
});

test('store: backup code survives export and import, including non-Latin text', function () {
  let MR = fresh({});
  MR.state.xp = 777; MR.state.mydeck.push({ id: 'x', q: 'قطة', a: 'cat — Katze' });
  MR.sk('mul-tables').st = [3, 2, null, 1];
  const code = MR.store.exportCode();
  assert.ok(/^MR1\.[A-Za-z0-9+/=]+$/.test(code));
  MR = fresh({});
  assert.strictEqual(MR.store.importCode('  ' + code.slice(0, 20) + '\n' + code.slice(20) + ' '), true);
  assert.strictEqual(MR.state.xp, 777);
  assert.strictEqual(MR.state.mydeck[0].q, 'قطة');
  assert.strictEqual(MR.state.mydeck[0].a, 'cat — Katze');
  assert.deepStrictEqual(Array.from(MR.state.skills['mul-tables'].st), [3, 2, null, 1]);
});

test('store: a bad backup code is refused and changes nothing', function () {
  const MR = fresh({});
  MR.state.xp = 5;
  ['', 'hello', 'MR1.', 'MR1.!!!!', 'MR1.' + Buffer.from('{"nope":1}').toString('base64'), 'MR2.abcd'].forEach(function (c) {
    assert.strictEqual(MR.store.importCode(c), false, JSON.stringify(c));
  });
  assert.strictEqual(MR.state.xp, 5);
});

// ── stars and levels ────────────────────────────────────────────────────
test('levels: star thresholds', function () {
  const MR = fresh({});
  const round = { n: 20, target: 5 };
  assert.strictEqual(MR.levels.stars(scored(20, 13), round), 0);
  assert.strictEqual(MR.levels.stars(scored(20, 14), round), 1);
  assert.strictEqual(MR.levels.stars(scored(20, 17), round), 2);
  assert.strictEqual(MR.levels.stars(scored(20, 19, 4000), round), 3);
  assert.strictEqual(MR.levels.stars(scored(20, 20, 9000), round), 2, 'perfect but slow is two stars');
  assert.strictEqual(MR.levels.stars({ score: 0.96, fast: true }, round), 3);
  assert.strictEqual(MR.levels.stars({ score: 0.96, fast: false }, round), 2);
});

test('levels: two stars move up one, three stars on a first try skip ahead', function () {
  const MR = fresh({});
  const s = MR.skills['add-1d'];
  let out = MR.levels.apply(s, 1, scored(10, 9, 60000));
  assert.strictEqual(out.stars, 2); assert.strictEqual(out.newLevel, 2); assert.ok(out.leveledUp);
  out = MR.levels.apply(s, 2, perfect(10));
  assert.strictEqual(out.stars, 3); assert.strictEqual(out.newLevel, 4);
  // replaying an old level never moves you down or up
  out = MR.levels.apply(s, 1, perfect(10));
  assert.strictEqual(out.newLevel, 4); assert.strictEqual(out.leveledUp, false);
  assert.strictEqual(MR.state.skills['add-1d'].st[0], 3, 'best stars are kept');
  assert.ok(MR.state.xp > 0);
});

test('levels: two failed rounds in a row step back, never below level 1', function () {
  const MR = fresh({});
  const s = MR.skills['add-1d'];
  MR.sk('add-1d').lv = 5;
  let out = MR.levels.apply(s, 5, scored(10, 2));
  assert.strictEqual(out.newLevel, 5);
  out = MR.levels.apply(s, 5, scored(10, 3));
  assert.strictEqual(out.newLevel, 4); assert.ok(out.steppedBack);
  MR.sk('add-1d').lv = 1;
  MR.levels.apply(s, 1, scored(10, 0)); out = MR.levels.apply(s, 1, scored(10, 0));
  assert.strictEqual(out.newLevel, 1);
  // a one-star round in between resets the count
  MR.sk('add-1d').lv = 3; MR.sk('add-1d').fails = 0;
  MR.levels.apply(s, 3, scored(10, 0)); MR.levels.apply(s, 3, scored(10, 7)); out = MR.levels.apply(s, 3, scored(10, 0));
  assert.strictEqual(out.newLevel, 3);
});

test('levels: unlock chain opens when the prerequisite reaches its level', function () {
  const MR = fresh({});
  const dep = MR.skillList.find(function (s) { return s.unlock && s.unlock.skill; });
  assert.ok(dep, 'some skill has a prerequisite');
  assert.strictEqual(MR.levels.unlocked(dep), false);
  assert.ok(MR.levels.unlockText(dep).length > 0);
  MR.sk(dep.unlock.skill).lv = dep.unlock.level || 2;
  assert.strictEqual(MR.levels.unlocked(dep), true);
  // "try it anyway": two stars on a locked skill opens it for good
  const MR2 = fresh({});
  const out = MR2.levels.apply(MR2.skills[dep.id], 1, perfect(10));
  assert.ok(out.unlockedNow);
  assert.strictEqual(MR2.levels.unlocked(MR2.skills[dep.id]), true);
});

test('levels: every skill is reachable from the start through the unlock chain', function () {
  const MR = fresh({});
  const open = {};
  let grew = true;
  while (grew) {
    grew = false;
    MR.skillList.forEach(function (s) {
      if (open[s.id]) return;
      if (!s.unlock || !s.unlock.skill || open[s.unlock.skill]) { open[s.id] = 1; grew = true; }
    });
  }
  MR.skillList.forEach(function (s) { assert.ok(open[s.id], s.id + ' can never be unlocked'); });
});

test('levels: player level grows with xp and never divides by zero', function () {
  const MR = fresh({});
  let prev = 0;
  [0, 59, 60, 500, 5000, 100000, 5000000].forEach(function (xp) {
    const p = MR.levels.player(xp);
    assert.ok(p.level >= prev && p.frac >= 0 && p.frac < 1 && p.title);
    prev = p.level;
  });
  assert.strictEqual(MR.levels.player(0).level, 1);
});

// ── streak ──────────────────────────────────────────────────────────────
test('streak: consecutive days count, a gap resets', function () {
  const MR = fresh({});
  assert.strictEqual(MR.streak.current(), 0);
  assert.strictEqual(MR.streak.complete().cur, 1);
  assert.strictEqual(MR.streak.complete().grew, false, 'second finish on the same day changes nothing');
  travel(MR, 1);
  assert.ok(MR.streak.atRisk());
  assert.strictEqual(MR.streak.complete().cur, 2);
  travel(MR, 2);                                       // missed a whole day, no freeze banked
  assert.strictEqual(MR.streak.current(), 0);
  assert.strictEqual(MR.streak.complete().cur, 1);
  assert.strictEqual(MR.state.streak.best, 2);
});

test('streak: a freeze is earned every 7 days, capped at 2, and covers a missed day', function () {
  const MR = fresh({});
  for (let i = 0; i < 7; i++) { if (i) travel(MR, 1); MR.streak.complete(); }
  assert.strictEqual(MR.state.streak.cur, 7);
  assert.strictEqual(MR.state.streak.freezes, 1);
  travel(MR, 2);                                       // skip one day
  assert.strictEqual(MR.streak.current(), 7, 'still shown while a freeze can cover it');
  const out = MR.streak.complete();
  assert.strictEqual(out.cur, 8); assert.strictEqual(out.frozen, 1);
  assert.strictEqual(MR.state.streak.freezes, 0);
  for (let i = 0; i < 30; i++) { travel(MR, 1); MR.streak.complete(); }
  assert.strictEqual(MR.state.streak.cur, 38);
  assert.strictEqual(MR.state.streak.freezes, 2);
  travel(MR, 4);                                       // three missed days: more than two freezes
  assert.strictEqual(MR.streak.current(), 0);
  assert.strictEqual(MR.streak.complete().cur, 1);
  assert.strictEqual(MR.state.streak.best, 38);
});

test('clock: the day rolls over at 3 am local time, not midnight', function () {
  const MR = fresh({});
  const base = new Date(2026, 4, 10, 12, 0, 0).getTime();
  const d = MR.clock.day(base);
  assert.strictEqual(MR.clock.day(new Date(2026, 4, 11, 2, 59, 0).getTime()), d);
  assert.strictEqual(MR.clock.day(new Date(2026, 4, 11, 3, 1, 0).getTime()), d + 1);
  assert.strictEqual(MR.clock.day(new Date(2026, 4, 10, 3, 1, 0).getTime()), d);
  assert.strictEqual(MR.clock.day(new Date(2026, 4, 10, 2, 59, 0).getTime()), d - 1);
  const back = MR.clock.date(d);
  assert.deepStrictEqual([back.getFullYear(), back.getMonth(), back.getDate()], [2026, 4, 10]);
});

// ── fact decks ──────────────────────────────────────────────────────────
test('decks: every card is well formed and askable', function () {
  const MR = fresh({});
  assert.ok(MR.deckList.length >= 8, 'several decks');
  assert.ok(MR.decks.mydeck && MR.decks.mydeck.type === 'self');
  MR.deckList.forEach(function (deck) {
    assert.ok(deck.name && deck.desc && ['num', 'mc', 'self'].indexOf(deck.type) >= 0, deck.id);
    if (deck.type === 'self') return;
    const cards = MR.srs.cardsOf(deck.id), ids = new Set(), qs = new Set();
    assert.ok(cards.length >= 8, deck.id + ' has cards');
    cards.forEach(function (card) {
      assert.ok(typeof card.id === 'string' && card.id.length > 0 && !ids.has(card.id), deck.id + ': unique id ' + card.id);
      ids.add(card.id);
      assert.ok(!qs.has(card.q), deck.id + ': duplicate question ' + card.q);
      qs.add(card.q);
      for (let seed = 1; seed <= 6; seed++) {
        const p = MR.srs.problem(deck, card, MR.rng(seed));
        if (deck.type === 'num') {
          const canon = MR.num.canon(p);
          assert.ok(MR.num.check(p, canon), deck.id + ' ' + card.id + ': accepts ' + canon);
          assert.ok(!MR.num.check(p, MR.num.wrong(p)), deck.id + ' ' + card.id + ': rejects a wrong answer');
          const keys = new Set('0123456789'.split('').concat(MR.num.keys(p)));
          for (const ch of canon) assert.ok(keys.has(ch), deck.id + ' ' + card.id + ': can type ' + canon);
        } else {
          assert.ok(p.options.length >= 2 && p.options.length <= 4, deck.id + ' ' + card.id + ': option count');
          assert.strictEqual(new Set(p.options).size, p.options.length, deck.id + ' ' + card.id + ': distinct options');
          assert.strictEqual(p.options[p.a], card.a, deck.id + ' ' + card.id + ': right answer is offered');
        }
      }
    });
  });
});

test('decks: arithmetic facts are true', function () {
  const MR = fresh({});
  MR.srs.cardsOf('tables').concat(MR.srs.cardsOf('tables-20')).forEach(function (c) {
    const f = c.q.split(' \u00D7 ').map(Number);
    assert.strictEqual(f[0] * f[1], c.a, c.q);
  });
  assert.strictEqual(MR.srs.cardsOf('tables').length, 66);
  MR.srs.cardsOf('squares').forEach(function (c) { const n = parseInt(c.q, 10); assert.strictEqual(n * n, c.a); });
  MR.srs.cardsOf('cubes').forEach(function (c) { const n = parseInt(c.q, 10); assert.strictEqual(n * n * n, c.a); });
  MR.srs.cardsOf('pow2').forEach(function (c, i) { assert.strictEqual(c.a, 2 ** (i + 1)); });
  MR.srs.cardsOf('fdp').forEach(function (c) {
    if (c.fmt === 'frac') assert.strictEqual(parseFloat(c.q), c.a[0] / c.a[1] * 100, c.q);
    else { const f = /\{(\d+)\/(\d+)\}/.exec(c.q); assert.ok(Math.abs(f[1] / f[2] * 100 - c.a) < 0.05, c.q); }
  });
  MR.srs.cardsOf('primes').forEach(function (c) {
    const n = Number(c.q);
    let prime = n > 1;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    assert.strictEqual(c.a, prime ? 'Prime' : 'Not prime', c.q);
    if (c.why) { const f = c.why.split(' = ')[1].split(' \u00D7 ').map(Number); assert.strictEqual(f[0] * f[1], n); }
  });
  MR.srs.cardsOf('alpha').forEach(function (c) { assert.strictEqual('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(c.q) + 1, c.a); });
  assert.strictEqual(MR.srs.cardsOf('alpha').length, 26);
});

// ── spaced repetition ───────────────────────────────────────────────────
test('srs: new cards are rationed per day and shared across decks', function () {
  const MR = fresh({});
  const q = MR.srs.build(14);
  assert.strictEqual(q.length, MR.srs.NEW_PER_DAY);
  const decks = new Set(q.map(function (it) { return it.deck; }));
  assert.ok(decks.size >= 2, 'round-robin across enabled decks');
  q.forEach(function (it) { assert.ok(it.isNew); MR.srs.grade(it.deck, it.card.id, true, 1000); });
  assert.strictEqual(MR.srs.newLeftToday(), 0);
  assert.strictEqual(MR.srs.build(14).length, 0, 'nothing more today');
  travel(MR, 1);
  assert.strictEqual(MR.srs.newLeftToday(), MR.srs.NEW_PER_DAY);
});

test('srs: intervals grow when you keep getting a card right, and reset when you miss', function () {
  const MR = fresh({});
  const deck = 'tables', card = MR.srs.cardsOf(deck)[0].id;
  const seen = [];
  for (let i = 0; i < 7; i++) {
    const cs = MR.srs.grade(deck, card, true, 1500);
    seen.push(cs[1]);
    assert.strictEqual(cs[0], MR.clock.day() + cs[1], 'due = today + interval');
    travel(MR, cs[1]);
    assert.ok(MR.srs.due(deck).some(function (it) { return it.card.id === card; }), 'due again after the interval');
  }
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1] || seen[i] === 365, 'intervals grow up to the one-year cap: ' + seen.join(', '));
  assert.ok(seen[2] >= 14 && seen[2] <= 30, 'third interval is two to four weeks: ' + seen.join(', '));
  assert.ok(seen[seen.length - 1] <= 365);
  const before = MR.state.cards[deck].c[card][2];
  const cs = MR.srs.grade(deck, card, false, 4000);
  assert.strictEqual(cs[1], 0); assert.strictEqual(cs[0], MR.clock.day() + 1); assert.strictEqual(cs[4], 1);
  assert.ok(cs[2] < before && cs[2] >= 130, 'ease drops but has a floor');
});

test('srs: slow correct answers earn shorter intervals than fast ones', function () {
  const MR = fresh({});
  const cards = MR.srs.cardsOf('tables');
  let fast, slow;
  for (let i = 0; i < 4; i++) {
    fast = MR.srs.grade('tables', cards[0].id, true, 800).slice();
    slow = MR.srs.grade('tables', cards[1].id, true, 20000).slice();
  }
  assert.ok(fast[1] > slow[1], fast[1] + ' vs ' + slow[1]);
});

test('srs: only enabled decks feed the daily queue; due cards come before new ones', function () {
  const MR = fresh({});
  assert.ok(!MR.srs.isOn('capitals'));
  MR.srs.build(40).forEach(function (it) { assert.notStrictEqual(it.deck, 'capitals'); });
  MR.srs.setOn('capitals', true);
  assert.ok(MR.srs.unseen(60).some(function (it) { return it.deck === 'capitals'; }));
  // a card studied today and due tomorrow is first in tomorrow's queue
  const c = MR.srs.cardsOf('squares')[3];
  MR.srs.grade('squares', c.id, false, 1000);
  travel(MR, 1);
  const q = MR.srs.build(14);
  assert.strictEqual(q[0].card.id, c.id);
  assert.ok(!q[0].isNew);
  // studying one deck on purpose ignores the on/off switch
  assert.ok(MR.srs.build(10, 'elements').length > 0);
});

test('srs: your own cards are scheduled like any other', function () {
  const MR = fresh({});
  MR.state.mydeck.push({ id: 'a1', q: 'Door code', a: '4471' }, { id: 'a2', q: 'شكرا', a: 'thank you' });
  assert.strictEqual(MR.srs.stats('mydeck').total, 2);
  const q = MR.srs.build(10, 'mydeck');
  assert.strictEqual(q.length, 2);
  MR.srs.grade('mydeck', 'a1', true, 5000);
  assert.strictEqual(MR.srs.stats('mydeck').seen, 1);
  // deleting a card must not break the queue
  MR.state.mydeck = MR.state.mydeck.filter(function (c) { return c.id !== 'a1'; });
  travel(MR, 30);
  assert.strictEqual(MR.srs.due('mydeck').length, 0);
  assert.strictEqual(MR.srs.build(10, 'mydeck').length, 1);
});

// ── planner ─────────────────────────────────────────────────────────────
test('planner: same plan all day, a different one tomorrow, only playable skills', function () {
  const MR = fresh({});
  const day = MR.clock.day();
  const a = JSON.stringify(MR.planner.build(day, 0)), b = JSON.stringify(MR.planner.build(day, 0));
  assert.strictEqual(a, b, 'deterministic for a given day');
  const p = MR.planner.today();
  assert.strictEqual(JSON.stringify(MR.planner.today().items), JSON.stringify(p.items));
  assert.ok(p.items.length >= 4 && p.items.length <= 8, 'a 10-minute plan has a handful of rounds: ' + p.items.length);
  const ids = p.items.filter(function (it) { return it.k === 'skill'; }).map(function (it) { return it.s; });
  assert.strictEqual(new Set(ids).size, ids.length, 'no skill twice in one plan');
  ids.forEach(function (id) {
    const s = MR.skills[id];
    assert.ok(s && (!s.special || s.engine === 'mix') && !s.hidden && MR.levels.unlocked(s), id + ' is unlocked and playable');
  });
  assert.strictEqual(p.items[0].k, 'facts', 'starts with fact review when cards are waiting');
  let differs = false;
  for (let d = 1; d <= 5; d++) if (JSON.stringify(MR.planner.build(day + d, 0)) !== a) differs = true;
  assert.ok(differs, 'plans vary from day to day');
});

test('planner: session length changes the number of rounds', function () {
  const MR = fresh({});
  const sizes = [5, 10, 15, 20].map(function (len) {
    MR.state.settings.len = len;
    return MR.planner.build(MR.clock.day(), 0).length;
  });
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] > sizes[i - 1], sizes.join(' < '));
});

test('planner: finishing the plan, extra sets and the next day', function () {
  const MR = fresh({});
  const p = MR.planner.today();
  assert.strictEqual(MR.planner.isDone(), false);
  p.items.forEach(function (it) { it.done = 1; });
  assert.strictEqual(MR.planner.isDone(), true);
  assert.strictEqual(MR.planner.remaining().length, 0);
  const more = MR.planner.extra();
  assert.ok(more.length >= 3);
  assert.ok(more.every(function (it) { return it.k === 'skill'; }), 'extra sets do not repeat the fact review');
  assert.strictEqual(MR.planner.isDone(), false);
  travel(MR, 1);
  const next = MR.planner.today();
  assert.strictEqual(next.day, MR.clock.day());
  assert.ok(next.items.every(function (it) { return !it.done; }));
});

test('planner: weak and neglected skills are favoured over fresh strong ones', function () {
  const MR = fresh({});
  const day = MR.clock.day();
  const math = MR.skillList.filter(function (s) { return s.domain === 'math' && !s.special && MR.levels.unlocked(s); });
  assert.ok(math.length >= 3);
  // every unlocked math skill aced today, except one that was failed long ago
  math.forEach(function (s) {
    const st = MR.sk(s.id); st.n = 5; st.last = day; st.h = [[day, 1, 100, 900, 3], [day, 1, 100, 900, 3], [day, 1, 100, 900, 3]];
  });
  const weak = math[1], w = MR.sk(weak.id);
  w.last = day - 20; w.h = [[day - 20, 1, 40, 9000, 0], [day - 20, 1, 45, 9000, 0]];
  let hits = 0;
  const trials = 400;
  for (let i = 0; i < trials; i++) {
    const s = MR.planner.pickSkill('math', MR.rng(i + 1), {}, day, {}, null);
    if (s.id === weak.id) hits++;
  }
  assert.ok(hits / trials > 2.5 / math.length, 'weak skill picked ' + hits + ' of ' + trials + ' with ' + math.length + ' candidates');
});

test('planner: a mixed review round turns up every third day once it is unlocked', function () {
  const MR = fresh({});
  const day = MR.clock.day();
  const boss = MR.skills['boss-math'];
  assert.strictEqual(MR.planner.build(day, 0).filter(function (it) { return it.k === 'skill' && MR.skills[it.s].engine === 'mix'; }).length, 0, 'not before it is unlocked');
  MR.sk(boss.unlock.skill).lv = boss.unlock.level;
  assert.ok(MR.levels.unlocked(boss));
  let withMix = 0;
  for (let d = 0; d < 9; d++) {
    const items = MR.planner.build(day + d, 0);
    const mixes = items.filter(function (it) { return it.k === 'skill' && MR.skills[it.s].engine === 'mix'; });
    assert.ok(mixes.length <= 1, 'never more than one mixed round in a set');
    if (mixes.length) { withMix++; assert.strictEqual((day + d) % 3, 0); }
    const ids = items.filter(function (it) { return it.k === 'skill'; }).map(function (it) { return it.s; });
    assert.strictEqual(new Set(ids).size, ids.length);
  }
  assert.strictEqual(withMix, 3);
});
