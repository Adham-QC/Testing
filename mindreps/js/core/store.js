/* MindReps — persistent state. One versioned JSON blob in localStorage,
 * a migration chain, a last-good backup, and copy-paste export/import. */
(function (g) {
  'use strict';
  var MR = g.MR;
  var KEY = 'mindreps_state', BAK = 'mindreps_state_bak', VERSION = 1;

  function ls() { try { return g.localStorage || null; } catch (e) { return null; } }
  function get(k) { try { var s = ls(); return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function set(k, v) { try { var s = ls(); if (!s) return false; s.setItem(k, v); return true; } catch (e) { return false; } }

  function blank() {
    return {
      v: VERSION,
      created: MR.clock.day(),
      settings: { len: 10, sound: true, haptic: true, theme: 'auto', lang: 'en' },
      xp: 0,
      streak: { cur: 0, best: 0, last: null, freezes: 0 },
      days: {},        // day -> { r: rounds, s: score sum, ms: time, xp, st: stars, done: 0|1 }
      skills: {},      // id  -> { lv, st:[stars per level], n, last, fails, h:[[day,lv,acc,ms,stars]], un }
      cards: {},       // deck -> { on, c: { cardId: [due, ivl, ease, reps, lapses] } }
      srsNew: { d: 0, n: 0 },
      mydeck: [],      // [{ id, q, a }]
      plan: null,      // { day, items:[{k,s,lv,done,stars}], sets }
      recall: null,
      bench: [],       // [[day, sprint, span, rt]]
      lessons: {},     // id -> 1 once read
      flags: {}
    };
  }

  // migrations[n] upgrades a state at version n to n+1
  var migrations = {};

  function normalize(s) {
    var b = blank(), k;
    for (k in b) if (s[k] === undefined || (s[k] === null && b[k] !== null)) s[k] = b[k];
    for (k in b.settings) if (!(k in s.settings)) s.settings[k] = b.settings[k];
    for (k in b.streak) if (!(k in s.streak)) s.streak[k] = b.streak[k];
    return s;
  }

  function parse(raw) {
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object' || typeof s.v !== 'number') return null;
      if (s.v > VERSION) return null;            // written by a newer app: don't touch
      while (s.v < VERSION) {
        if (!migrations[s.v]) return null;
        migrations[s.v](s); s.v++;
      }
      return normalize(s);
    } catch (e) { return null; }
  }

  function b64e(str) {
    var bin = unescape(encodeURIComponent(str));
    return g.btoa ? g.btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
  }
  function b64d(b) {
    var bin = g.atob ? g.atob(b) : Buffer.from(b, 'base64').toString('binary');
    return decodeURIComponent(escape(bin));
  }

  var saveTimer = null;

  MR.store = {
    KEY: KEY, VERSION: VERSION,
    blank: blank,
    migrations: migrations,
    recovered: false,   // true when the main copy was unreadable and the backup was used
    failed: false,      // true when the browser refused to save

    load: function () {
      var raw = get(KEY);
      var s = parse(raw);
      if (s) {
        set(BAK, raw);                           // main copy is good: refresh the backup
      } else if (raw != null) {
        s = parse(get(BAK));                     // main copy is corrupt: fall back
        MR.store.recovered = !!s;
      }
      MR.state = s || blank();
      // debug clock offset survives reloads so tests can "travel" a day forward
      var off = parseInt(get('mindreps_clock_offset'), 10);
      if (off) MR.clock.offset = off;
      return MR.state;
    },

    save: function () {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      MR.store.failed = !set(KEY, JSON.stringify(MR.state));
      return !MR.store.failed;
    },
    saveSoon: function () {
      if (saveTimer) return;
      saveTimer = setTimeout(function () { saveTimer = null; MR.store.save(); }, 400);
    },

    exportCode: function () { return 'MR1.' + b64e(JSON.stringify(MR.state)); },
    importCode: function (code) {
      code = String(code || '').replace(/\s+/g, '');
      if (code.indexOf('MR1.') !== 0) return false;
      var s;
      try { s = parse(b64d(code.slice(4))); } catch (e) { s = null; }
      if (!s) return false;
      MR.state = s;
      return MR.store.save();
    },
    reset: function () { MR.state = blank(); MR.store.save(); }
  };

  // skill progress record, created on first touch
  MR.sk = function (id) {
    var all = MR.state.skills;
    if (!all[id]) all[id] = { lv: 1, st: [], n: 0, last: null, fails: 0, h: [] };
    return all[id];
  };
  // today's history record
  MR.today = function () {
    var d = MR.clock.day(), days = MR.state.days;
    if (!days[d]) days[d] = { r: 0, s: 0, ms: 0, xp: 0, st: 0, done: 0 };
    return days[d];
  };
})(typeof window !== 'undefined' ? window : globalThis);
