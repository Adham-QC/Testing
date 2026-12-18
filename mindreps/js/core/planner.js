/* MindReps — builds the daily workout.
 * Picks rounds across domains from what is due, weak, or new, and keeps the
 * same plan all day so it can be resumed. */
(function (g) {
  'use strict';
  var MR = g.MR;

  // slot templates by session length (minutes). 'wild' rotates logic/spatial/words.
  var TEMPLATES = {
    5: ['facts', 'math', 'memory', 'attention'],
    10: ['facts', 'math', 'memory', 'math', 'attention', 'wild'],
    15: ['facts', 'math', 'memory', 'math', 'attention', 'wild', 'math', 'memory'],
    20: ['facts', 'math', 'memory', 'math', 'attention', 'wild', 'math', 'memory', 'attention', 'wild']
  };
  var WILD = ['reasoning', 'spatial', 'verbal'];
  // how long a skill rests after good rounds (days), Leitner-style
  var REST = [1, 2, 3, 5, 8, 13];

  function recent(st) {
    // mean accuracy and good-round run over the last few plays
    var h = st.h || [], n = Math.min(4, h.length), acc = 0, run = 0, i;
    for (i = h.length - n; i < h.length; i++) acc += h[i][2];
    for (i = h.length - 1; i >= 0 && h[i][4] >= 2; i--) run++;
    return { acc: n ? acc / n / 100 : 0.75, run: run };
  }

  function weightOf(skill, day, yesterday) {
    var st = MR.state.skills[skill.id];
    if (!st || !st.n) return 3;                       // never played: worth meeting
    var rc = recent(st);
    var since = Math.max(0, day - (st.last == null ? day - 30 : st.last));
    var rest = REST[Math.min(REST.length - 1, rc.run)];
    var w = 1 + Math.min(3, since / rest) + (1 - rc.acc) * 2;
    if (yesterday[skill.id]) w *= 0.5;
    return w;
  }

  function candidates(domain) {
    return MR.skillList.filter(function (s) {
      return s.domain === domain && !s.special && !s.planned && MR.engines[s.engine] !== undefined && MR.levels.unlocked(s);
    });
  }

  MR.planner = {
    TEMPLATES: TEMPLATES,
    addons: [],     // fn(items, day, rng) — may insert special items (e.g. delayed recall)

    pickSkill: function (domain, rng, used, day, yesterday, preferGroup) {
      var pool = candidates(domain).filter(function (s) { return !used[s.id]; });
      if (!pool.length && domain !== 'math') pool = candidates('math').filter(function (s) { return !used[s.id]; });
      if (!pool.length) pool = candidates('math');
      if (!pool.length) return null;
      var weights = pool.map(function (s) {
        var w = weightOf(s, day, yesterday);
        if (preferGroup && s.group === preferGroup) w *= 1.6;
        return w;
      });
      return rng.weighted(pool, weights);
    },

    build: function (day, setIndex) {
      var len = MR.state.settings.len;
      var slots = TEMPLATES[len] || TEMPLATES[10];
      var rng = MR.rng(MR.hash('plan:' + day + ':' + (setIndex || 0) + ':' + MR.state.created));
      var used = {}, yesterday = {}, items = [];
      var id;
      for (id in MR.state.skills) if (MR.state.skills[id].last === day - 1) yesterday[id] = 1;
      var mathGroups = rng.shuffle(['basics', 'tricks', 'life']), mg = 0, wild = (day + (setIndex || 0)) % WILD.length;

      slots.forEach(function (slot) {
        if (slot === 'facts') {
          if (!setIndex && (MR.srs.dueCount() > 0 || MR.srs.newLeftToday() > 0) && MR.srs.build(1).length) {
            items.push({ k: 'facts' });
            return;
          }
          slot = 'math';
        }
        var domain = slot, group = null;
        if (slot === 'wild') { domain = WILD[wild % WILD.length]; wild++; }
        if (domain === 'math') { group = mathGroups[mg % mathGroups.length]; mg++; }
        var s = MR.planner.pickSkill(domain, rng, used, day, yesterday, group);
        if (!s) return;
        used[s.id] = 1;
        items.push({ k: 'skill', s: s.id, lv: MR.sk(s.id).lv });
      });

      // every few days one round becomes a mixed review of its whole area
      var mixes = MR.skillList.filter(function (s) {
        return s.engine === 'mix' && MR.engines.mix !== undefined && MR.levels.unlocked(s);
      });
      if (mixes.length && (day + (setIndex || 0)) % 3 === 0) {
        var mix = rng.pick(mixes);
        for (var i = items.length - 1; i >= 0; i--) {
          if (items[i].k === 'skill' && MR.skills[items[i].s].domain === mix.domain) {
            items[i] = { k: 'skill', s: mix.id, lv: MR.sk(mix.id).lv };
            break;
          }
        }
      }

      MR.planner.addons.forEach(function (fn) { fn(items, day, rng, setIndex || 0); });
      return items;
    },

    // today's plan, created on first call each day
    today: function () {
      var day = MR.clock.day(), p = MR.state.plan;
      if (!p || p.day !== day) {
        p = MR.state.plan = { day: day, items: MR.planner.build(day, 0), sets: 1 };
        MR.store.saveSoon();
      } else {
        // drop items whose skill no longer exists (app update removed it)
        p.items = p.items.filter(function (it) { return it.k !== 'skill' || MR.skills[it.s]; });
      }
      return p;
    },
    remaining: function () {
      return MR.planner.today().items.filter(function (it) { return !it.done; });
    },
    isDone: function () {
      var p = MR.planner.today();
      return p.items.length > 0 && p.items.every(function (it) { return it.done; });
    },
    // an extra set after the first one is finished
    extra: function () {
      var p = MR.planner.today();
      var more = MR.planner.build(p.day, p.sets);
      p.sets += 1;
      p.items = p.items.concat(more);
      MR.store.saveSoon();
      return more;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
