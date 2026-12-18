/* MindReps — mixed review rounds for every area outside maths.
 * Loaded after all other skill files: each round shuffles questions from the
 * per-question exercises you have unlocked in that area, each at your own
 * level in it. Mixing kinds of problem is what makes practice stick. */
(function (g) {
  'use strict';
  var MR = g.MR;

  var AREAS = {
    memory: { name: 'Mixed memory', desc: 'A shuffle of the memory exercises you have unlocked.' },
    attention: { name: 'Mixed focus', desc: 'A shuffle of the attention exercises you have unlocked.' },
    reasoning: { name: 'Mixed logic', desc: 'A shuffle of the reasoning puzzles you have unlocked.' },
    spatial: { name: 'Mixed spatial', desc: 'A shuffle of the spatial exercises you have unlocked.' },
    verbal: { name: 'Mixed words', desc: 'A shuffle of the word exercises you have unlocked.' }
  };

  // exercises that answer one question at a time, and so can share a round
  function eligible(domain) {
    return MR.skillList.filter(function (s) {
      return s.domain === domain && MR.isPerItem(s) && !s.special && !s.hidden && !s.noMix;
    });
  }
  function count(L) { return 8 + Math.min(8, Math.floor(L / 3)); }

  Object.keys(AREAS).forEach(function (domain) {
    var all = eligible(domain);
    var open = all.filter(function (s) { return !s.unlock; });
    if (all.length < 3 || !open.length) return;
    MR.registerSkill({
      id: 'boss-' + domain, domain: domain, group: 'mixed', engine: 'mix', special: true,
      name: AREAS[domain].name, desc: AREAS[domain].desc, icon: 'mix',
      unlock: { skill: open[0].id, level: 3 },
      how: 'Each question comes from a different exercise, at your own level in it.',
      n: count, time: 10,
      pace: function (L) { return Math.max(0.7, 1.15 - 0.02 * L); },
      gen: function (L, r) {
        var pool = eligible(domain).filter(function (s) { return MR.levels.unlocked(s); });
        if (!pool.length) pool = open;
        var n = count(L), out = [], frac = Math.min(1, 0.5 + 0.05 * L);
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
  });
})(typeof window !== 'undefined' ? window : globalThis);
