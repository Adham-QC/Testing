/* Rules every exercise must follow, whatever its domain. Runs over the whole
 * registry, so a new skill is covered the moment it is registered. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp, LEVELS, ROOT } = require('./helpers');

const MR = loadApp();
const DOMAINS = MR.DOMAINS.map(function (d) { return d.id; });

test('registry: ids, names and metadata', function () {
  const ids = new Set();
  MR.skillList.forEach(function (s) {
    assert.ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id), 'id is a lowercase slug: ' + s.id);
    assert.ok(!ids.has(s.id)); ids.add(s.id);
    assert.ok(DOMAINS.indexOf(s.domain) >= 0, s.id + ': domain ' + s.domain);
    assert.ok(MR.GROUPS[s.group] !== undefined, s.id + ': unknown group "' + s.group + '"');
    assert.ok(typeof s.name === 'string' && s.name.length >= 3 && s.name.length <= 34, s.id + ': name length (' + s.name + ')');
    assert.ok(typeof s.desc === 'string' && s.desc.length >= 8 && s.desc.length <= 110, s.id + ': desc length');
    assert.ok(typeof s.icon === 'string' && s.icon.length >= 1 && Array.from(s.icon).length <= 5, s.id + ': badge glyph "' + s.icon + '"');
    assert.ok(!/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/u.test(s.icon), s.id + ': badge glyph must not be an emoji');
    if (s.engine === 'items') assert.ok(typeof s.ask === 'string', s.id + ': items skills name their ask kind');
    if (s.lesson) assert.ok(MR.lessons[s.lesson], s.id + ': lesson ' + s.lesson + ' exists');
    if (s.unlock) {
      assert.ok(MR.skills[s.unlock.skill], s.id + ': unlocks after a real skill');
      assert.ok(s.unlock.skill !== s.id);
      assert.ok(Number.isInteger(s.unlock.level) && s.unlock.level >= 2 && s.unlock.level <= 12, s.id + ': unlock level is reachable');
    }
  });
});

test('registry: every domain has something to play from day one', function () {
  const empty = DOMAINS.filter(function (d) {
    return !MR.skillList.some(function (s) { return s.domain === d && !s.unlock && !s.special; });
  });
  // domains still under construction are allowed to be empty, but never half-locked
  empty.forEach(function (d) {
    const visible = MR.skillsIn(d).filter(function (s) { return !s.hidden; });
    assert.strictEqual(visible.length, 0, d + ' has skills but none are open at the start');
  });
});

test('registry: every generator runs at every level, deterministically, without touching the DOM', function () {
  MR.skillList.forEach(function (s) {
    LEVELS.forEach(function (L) {
      const round = MR.roundOf(s, L);
      assert.ok(Number.isInteger(round.n) && round.n >= 1 && round.n <= 80, s.id + ' L' + L + ': round size ' + round.n);
      assert.ok(Number.isFinite(round.target) && round.target > 0.2 && round.target < 900, s.id + ' L' + L + ': pace target ' + round.target);
      for (let seed = 1; seed <= 12; seed++) {
        let a, b;
        try {
          a = s.gen(L, MR.rng(seed * 104729 + L));
          b = s.gen(L, MR.rng(seed * 104729 + L));
        } catch (e) {
          e.message = s.id + ' L' + L + ' seed ' + seed + ': gen threw: ' + e.message; throw e;
        }
        assert.ok(a != null && typeof a === 'object', s.id + ' L' + L + ': gen returns a problem');
        let ja;
        try { ja = JSON.stringify(a); } catch (e) { assert.fail(s.id + ' L' + L + ': problem must be plain data (' + e.message + ')'); }
        assert.strictEqual(ja, JSON.stringify(b), s.id + ' L' + L + ': same seed, same problem');
        assert.ok(ja.length < 60000, s.id + ' L' + L + ': problem is unreasonably large (' + ja.length + ' chars)');
        assert.ok(ja.indexOf('NaN') < 0 && ja.indexOf('undefined') < 0 && ja.indexOf('null,null') < 0, s.id + ' L' + L + ': problem contains NaN/undefined: ' + ja.slice(0, 200));
      }
    });
  });
});

test('registry: problems vary from seed to seed', function () {
  MR.skillList.forEach(function (s) {
    if (s.engine === 'mix') return;
    const seen = new Set();
    for (let seed = 1; seed <= 40; seed++) seen.add(JSON.stringify(s.gen(3, MR.rng(seed * 31337))));
    assert.ok(seen.size >= (s.fewVariants ? 2 : 6), s.id + ': only ' + seen.size + ' distinct problems in 40 seeds at level 3');
  });
});

test('page: every script and stylesheet in index.html exists, core/skills/content before ui', function () {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(function (m) { return m[1]; });
  assert.ok(refs.length > 10);
  refs.forEach(function (r) {
    assert.ok(!/^(https?:)?\/\//.test(r), 'no network resources: ' + r);
    assert.ok(fs.existsSync(path.join(ROOT, r)), 'missing file ' + r);
  });
  const scripts = refs.filter(function (r) { return r.endsWith('.js'); });
  const firstUi = scripts.findIndex(function (r) { return /^js\/(ui|engines)\//.test(r); });
  scripts.forEach(function (r, i) {
    if (/^js\/(core|skills|content)\//.test(r)) assert.ok(i < firstUi, r + ' must load before the ui scripts');
  });
  assert.strictEqual(scripts[scripts.length - 1], 'js/ui/app.js', 'app.js boots last');
});

test('source: no ES-module syntax or network calls (must run from file:// and old WebViews)', function () {
  const bad = [/^\s*import\s/m, /^\s*export\s/m, /\bfetch\s*\(/, /XMLHttpRequest/, /\bnew\s+Worker\b/, /\?\?=/, /\?\./, /\.at\(/, /\.replaceAll\(/, /structuredClone/];
  function walk(dir) {
    fs.readdirSync(dir).forEach(function (f) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) return walk(p);
      if (!f.endsWith('.js')) return;
      const src = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      bad.forEach(function (re) { assert.ok(!re.test(src), path.relative(ROOT, p) + ' uses ' + re); });
    });
  }
  walk(path.join(ROOT, 'js'));
});
