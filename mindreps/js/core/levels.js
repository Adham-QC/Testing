/* MindReps — stars, level progression, unlocks, XP and the daily streak. */
(function (g) {
  'use strict';
  var MR = g.MR, m = MR.m;

  var TITLES = ['Rookie', 'Warming up', 'Regular', 'Sharp', 'Quick', 'Focused', 'Adept',
    'Strong', 'Expert', 'Elite', 'Master', 'Grandmaster', 'Legend'];

  MR.levels = {
    STAR1: 0.70, STAR2: 0.85, STAR3: 0.95,

    // result -> { score 0..1, fast bool, ms median }
    summarize: function (result, round) {
      var score = result.score != null ? result.score
        : (result.total ? result.correct / result.total : 0);
      var ms = result.ms != null ? result.ms : m.median(result.times || []);
      var fast = result.fast != null ? !!result.fast
        : (ms > 0 ? ms <= round.target * 1000 : true);
      return { score: m.clamp(score, 0, 1), fast: fast, ms: ms };
    },

    stars: function (result, round) {
      var s = MR.levels.summarize(result, round);
      if (s.score >= MR.levels.STAR3 && s.fast) return 3;
      if (s.score >= MR.levels.STAR2) return 2;
      if (s.score >= MR.levels.STAR1) return 1;
      return 0;
    },

    // Record a finished round. Mutates state, returns what happened.
    apply: function (skill, level, result) {
      var round = MR.roundOf(skill, level);
      var sum = MR.levels.summarize(result, round);
      var stars = MR.levels.stars(result, round);
      var st = MR.sk(skill.id);
      var day = MR.clock.day();
      var wasLocked = !MR.levels.unlocked(skill);
      var prevBest = st.st[level - 1] || 0;
      var firstTry = st.st[level - 1] == null;
      var out = {
        stars: stars, prevBest: prevBest, score: sum.score, ms: sum.ms, fast: sum.fast,
        level: level, leveledUp: false, newLevel: st.lv, steppedBack: false, unlockedNow: false, xp: 0
      };

      while (st.st.length < level) st.st.push(null);
      if (stars > prevBest || st.st[level - 1] == null) st.st[level - 1] = Math.max(stars, prevBest);

      if (level >= st.lv) {
        if (stars >= 2) {
          st.lv = level + (stars === 3 && firstTry ? 2 : 1);   // fast-track when it was easy
          st.fails = 0;
          out.leveledUp = true;
        } else if (stars === 0) {
          st.fails = (st.fails || 0) + 1;
          if (st.fails >= 2 && st.lv > 1) { st.lv -= 1; st.fails = 0; out.steppedBack = true; }
        } else {
          st.fails = 0;
        }
      }
      out.newLevel = st.lv;
      if (wasLocked && stars >= 2) { st.un = 1; out.unlockedNow = true; }

      st.n = (st.n || 0) + 1;
      st.last = day;
      st.h.push([day, level, Math.round(sum.score * 100), Math.round(sum.ms), stars]);
      if (st.h.length > 40) st.h.splice(0, st.h.length - 40);

      out.xp = 5 + stars * 10 + (out.leveledUp ? 10 : 0);
      MR.state.xp += out.xp;
      var d = MR.today();
      d.r += 1; d.s += sum.score; d.xp += out.xp; d.st += stars;
      d.ms += Math.round(result.elapsed || 0);
      return out;
    },

    unlocked: function (skill) {
      var u = skill.unlock;
      if (!u) return true;
      var own = MR.state.skills[skill.id];
      if (own && (own.un || own.n > 0 && own.lv > 1)) return true;
      if (u.skill) {
        var dep = MR.state.skills[u.skill];
        return !!dep && dep.lv >= (u.level || 2);
      }
      return true;
    },
    unlockText: function (skill) {
      var u = skill.unlock;
      if (!u || !u.skill || !MR.skills[u.skill]) return '';
      return MR.t('Reach level {n} in {skill}', { n: u.level || 2, skill: MR.t(MR.skills[u.skill].name) });
    },

    starsOf: function (id) {
      var st = MR.state.skills[id];
      return st ? m.sum(st.st.map(function (x) { return x || 0; })) : 0;
    },
    totalStars: function (domain) {
      var t = 0;
      for (var id in MR.state.skills) {
        if (domain && (!MR.skills[id] || MR.skills[id].domain !== domain)) continue;
        t += MR.levels.starsOf(id);
      }
      return t;
    },

    // Player level from XP. Level L needs 60·L^1.6 total XP.
    player: function (xp) {
      xp = xp == null ? MR.state.xp : xp;
      var L = 1;
      function need(l) { return Math.round(60 * Math.pow(l, 1.6)); }
      while (xp >= need(L)) L++;
      var lo = L === 1 ? 0 : need(L - 1), hi = need(L);
      return {
        level: L, into: xp - lo, span: hi - lo, frac: (xp - lo) / (hi - lo),
        title: TITLES[Math.min(TITLES.length - 1, Math.floor((L - 1) / 4))]
      };
    }
  };

  // ── Streak ─────────────────────────────────────────────────────────────
  // A day counts once the daily workout is finished. A missed day is covered
  // by a streak freeze (earned every 7 days in a row, at most 2 banked).
  MR.streak = {
    // what to show right now, without changing anything
    current: function () {
      var s = MR.state.streak, day = MR.clock.day();
      if (s.last == null) return 0;
      var gap = day - s.last - 1;            // full days missed
      if (gap <= 0) return s.cur;
      return gap <= s.freezes ? s.cur : 0;
    },
    doneToday: function () { return MR.state.streak.last === MR.clock.day(); },
    atRisk: function () { return !MR.streak.doneToday() && MR.streak.current() > 0; },
    complete: function () {
      var s = MR.state.streak, day = MR.clock.day();
      if (s.last === day) return { cur: s.cur, grew: false, frozen: 0, freezeEarned: false };
      var frozen = 0;
      if (s.last == null) s.cur = 1;
      else {
        var gap = day - s.last - 1;
        if (gap <= 0) s.cur += 1;
        else if (gap <= s.freezes) { s.freezes -= gap; frozen = gap; s.cur += 1; }
        else s.cur = 1;
      }
      s.last = day;
      if (s.cur > s.best) s.best = s.cur;
      var earned = false;
      if (s.cur % 7 === 0 && s.freezes < 2) { s.freezes += 1; earned = true; }
      MR.today().done = 1;
      return { cur: s.cur, grew: true, frozen: frozen, freezeEarned: earned };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
