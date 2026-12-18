/* MindReps — runs rounds: intro card → engine → result card → summary. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document;
  var ABORT = { abort: true };
  MR.ABORT = ABORT;

  function now() { return g.performance && g.performance.now ? g.performance.now() : Date.now(); }

  // ── Round context handed to engines ────────────────────────────────────
  function makeCtx(S, el, skill, level, opt) {
    var ctx = {
      el: el, skill: skill, level: level, opt: opt || {},
      rng: MR.rng((MR.hash(skill ? skill.id : 'facts') ^ (Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 1e9)) >>> 0),
      round: skill ? MR.roundOf(skill, level) : { n: 10, target: 5 },
      dead: false, _timers: [], _rejects: [], _cleanup: []
    };
    ctx.wait = function (ms) {
      return new Promise(function (res, rej) {
        if (ctx.dead) return rej(ABORT);
        ctx._rejects.push(rej);
        ctx._timers.push(setTimeout(function () { if (!ctx.dead) res(); }, Math.max(0, ms / (MR.debug.speed || 1))));
      });
    };
    // like wait but not sped up by the test harness (for real animation frames)
    ctx.until = function (fn) {
      return new Promise(function (res, rej) {
        if (ctx.dead) return rej(ABORT);
        ctx._rejects.push(rej);
        fn(function (v) { if (!ctx.dead) res(v); });
      });
    };
    ctx.listen = function (target, type, fn, o) {
      target.addEventListener(type, fn, o);
      var off = function () { target.removeEventListener(type, fn, o); };
      ctx._cleanup.push(off);
      return off;
    };
    ctx.cleanup = function (fn) { ctx._cleanup.push(fn); };
    ctx.progress = function (i, n) {
      S.bar.style.width = (n ? Math.min(100, 100 * i / n) : 0) + '%';
      S.count.textContent = n ? Math.min(i + 1, n) + '/' + n : '';
    };
    ctx.status = function (text) { S.count.textContent = text; };
    ctx.feedback = function (ok) {
      MR.audio.play(ok ? 'good' : 'bad');
      if (!ok) MR.audio.buzz([30, 40, 30]);
    };
    // test hook: when autoplay is on, run fn(mode) on the next tick
    ctx.auto = function (fn) {
      if (!MR.debug.auto) return;
      ctx._timers.push(setTimeout(function () { if (!ctx.dead) fn(MR.debug.auto); }, 0));
    };
    ctx.now = now;
    ctx.end = function () {
      ctx.dead = true;
      ctx._timers.forEach(clearTimeout);
      ctx._cleanup.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } });
      ctx._rejects.forEach(function (rej) { rej(ABORT); });
      ctx._timers = []; ctx._cleanup = []; ctx._rejects = [];
    };
    return ctx;
  }

  // a button press as a promise that also rejects when the session is quit
  function press(S, build) {
    return new Promise(function (res, rej) {
      S.pending = rej;
      build(function (v) { S.pending = null; res(v); });
    });
  }

  // ── Views ──────────────────────────────────────────────────────────────
  function showLesson(id) {
    var L = MR.lessons[id];
    if (!L) return Promise.resolve();
    MR.state.lessons[id] = 1; MR.store.saveSoon();
    return ui.modal({ title: MR.t(L.title), body: MR.lessonBody(L), actions: [{ label: MR.t('Got it'), value: true, primary: true }] });
  }
  MR.showLesson = showLesson;

  MR.lessonBody = function (L) {
    var body = h('div.lesson');
    (L.body || []).forEach(function (b) {
      if (typeof b === 'string') body.appendChild(h('p', { text: MR.t(b) }));
      else if (b.ex) body.appendChild(h('div.lesson-ex', { dir: 'ltr' }, b.ex.map(function (line) { return h('div', [ui.math(line)]); })));
      else if (b.tip) body.appendChild(h('p.lesson-tip', { text: MR.t(b.tip) }));
      else if (b.h) body.appendChild(h('h3', { text: MR.t(b.h) }));
    });
    return body;
  };

  function intro(S, it, skill, level) {
    ui.clear(S.body);
    S.bar.style.width = '0%'; S.count.textContent = '';
    var firstTime = skill.lesson && !MR.state.lessons[skill.lesson];
    return press(S, function (done) {
      var card = h('div.intro', [
        ui.badge(skill, 'big'),
        h('div.intro-domain.t-' + skill.domain, { text: MR.t((MR.DOMAINS.filter(function (d) { return d.id === skill.domain; })[0] || {}).name || '') }),
        h('h1.intro-name', { text: MR.t(skill.name) }),
        h('div.intro-level', { text: it.label ? MR.t(it.label) : MR.t('Level {n}', { n: level }) }),
        skill.how ? h('p.intro-how', { text: MR.t(skill.how) }) : (skill.desc ? h('p.intro-how', { text: MR.t(skill.desc) }) : null)
      ]);
      var actions = h('div.intro-actions');
      if (skill.lesson && MR.lessons[skill.lesson]) {
        actions.appendChild(h('button.btn.ghost', { on: { click: function () { showLesson(skill.lesson); } } },
          [ui.icon('book'), MR.t('How to do it')]));
      }
      var start = h('button.btn.primary.big', { text: MR.t('Start'), on: { click: function () { MR.audio.unlock(); done(); } } });
      actions.appendChild(start);
      card.appendChild(actions);
      S.body.appendChild(card);
      if (MR.debug.auto) { setTimeout(done, 0); return; }
      if (firstTime) showLesson(skill.lesson).then(function () { start.focus(); });
      else start.focus();
    });
  }

  function statRow(label, value) {
    return h('div.stat', [h('span.stat-v', { text: value, dir: 'ltr' }), h('span.stat-l', { text: label })]);
  }

  function resultView(S, it, skill, out, isLast) {
    ui.clear(S.body);
    S.bar.style.width = '100%'; S.count.textContent = '';
    return press(S, function (done) {
      var head;
      if (out.unlockedNow) head = MR.t('Unlocked!');
      else if (out.leveledUp) head = MR.t('Level up!');
      else if (out.stars >= 2) head = MR.t('Nice work');
      else if (out.stars === 1) head = MR.t('Almost there');
      else head = MR.t('Tough one — that is how it sticks');
      var card = h('div.result', [
        ui.stars(out.stars, 'huge'),
        h('h1.result-head', { text: head }),
        skill ? h('div.result-sub', { text: MR.t(skill.name) + ' · ' + MR.t('Level {n}', { n: out.level }) })
          : h('div.result-sub', { text: MR.t('Fact review') })
      ]);
      var stats = h('div.stats');
      stats.appendChild(statRow(MR.t('accuracy'), Math.round(out.score * 100) + '%'));
      if (out.ms > 0) stats.appendChild(statRow(MR.t('per answer'), ui.secs(out.ms)));
      stats.appendChild(statRow(MR.t('XP'), '+' + out.xp));
      card.appendChild(stats);

      var note = null;
      if (skill) {
        if (out.leveledUp) note = MR.t('Next up: level {n}', { n: out.newLevel });
        else if (out.steppedBack) note = MR.t('Stepping back to level {n} to rebuild speed.', { n: out.newLevel });
        else if (out.stars === 2 && !out.fast && out.level < out.newLevel) note = MR.t('Third star: 95% correct at the target pace.');
        else if (out.stars < 2 && out.level >= out.newLevel) note = MR.t('Two stars (85%) unlocks the next level.');
      } else if (out.reviewed != null) {
        note = MR.t('{n} cards reviewed, {k} new', { n: out.reviewed, k: out.fresh });
      }
      if (note) card.appendChild(h('p.result-note', { text: note }));

      var actions = h('div.result-actions');
      if (S.mode === 'practice' && skill) {
        actions.appendChild(h('button.btn.ghost', { text: MR.t('Done'), on: { click: function () { done('exit'); } } }));
        if (out.newLevel > out.level) {
          actions.appendChild(h('button.btn.ghost', { text: MR.t('Again'), on: { click: function () { done('again'); } } }));
          actions.appendChild(h('button.btn.primary', { text: MR.t('Level {n}', { n: out.newLevel }), on: { click: function () { done('next'); } } }));
        } else {
          actions.appendChild(h('button.btn.primary', { text: MR.t('Try again'), on: { click: function () { done('again'); } } }));
        }
      } else {
        actions.appendChild(h('button.btn.primary.big', {
          text: isLast ? MR.t('Finish') : MR.t('Next'), on: { click: function () { done('continue'); } }
        }));
      }
      card.appendChild(actions);
      S.body.appendChild(card);
      MR.audio.play(out.leveledUp ? 'level' : out.stars ? 'star' : 'tap');
      if (MR.debug.auto) { setTimeout(function () { done(S.mode === 'practice' ? 'exit' : 'continue'); }, 0); return; }
      var p = actions.querySelector('.primary'); if (p) p.focus();
    });
  }

  function summaryView(S, streakInfo) {
    ui.clear(S.body);
    S.head.classList.add('hidden');
    var stars = 0, xp = 0;
    S.results.forEach(function (r) { stars += r.stars || 0; xp += r.xp || 0; });
    return press(S, function (done) {
      var card = h('div.summary', [
        h('div.summary-flame', [ui.icon('flame'), h('span', { text: String(MR.streak.current()), dir: 'ltr' })]),
        h('h1', { text: streakInfo && streakInfo.grew ? MR.t('Workout done') : MR.t('Extra set done') }),
        h('p.summary-sub', { text: MR.streak.current() === 1 ? MR.t('Day 1. Come back tomorrow to start a streak.') : MR.t('{n}-day streak', { n: MR.streak.current() }) })
      ]);
      var stats = h('div.stats');
      stats.appendChild(statRow(MR.t('rounds'), String(S.results.length)));
      stats.appendChild(statRow(MR.t('stars'), String(stars)));
      stats.appendChild(statRow(MR.t('XP'), '+' + xp));
      card.appendChild(stats);
      if (streakInfo && streakInfo.freezeEarned) card.appendChild(h('p.result-note', { text: MR.t('7 days in a row: you earned a streak freeze. It covers one missed day.') }));
      if (streakInfo && streakInfo.frozen) card.appendChild(h('p.result-note', { text: MR.t('A streak freeze covered the day you missed.') }));
      card.appendChild(h('div.result-actions', [
        h('button.btn.primary.big', { text: MR.t('Done'), on: { click: function () { done(); } } })
      ]));
      S.body.appendChild(card);
      MR.audio.play('level');
      if (MR.debug.auto) setTimeout(done, 0);
    });
  }

  // ── Running one item ───────────────────────────────────────────────────
  async function runSkill(S, it) {
    var skill = MR.skills[it.s], level = it.lv || MR.sk(skill.id).lv;
    var engine = MR.engines[skill.engine];
    if (!engine) throw new Error('no engine "' + skill.engine + '" for ' + skill.id);
    if (!it.quiet) await intro(S, it, skill, level);
    ui.clear(S.body);
    var ctx = S.ctx = makeCtx(S, S.body, skill, level, it.opt);
    var t0 = MR.clock.now(), result;
    try { result = await engine.run(ctx); }
    finally { ctx.end(); S.ctx = null; }
    result.elapsed = MR.clock.now() - t0;
    S.lastResult = result;
    if (result.unscored) return { unscored: true, stars: 0, xp: 0, score: 1, ms: 0, level: level };
    var out = MR.levels.apply(skill, level, result);
    out.result = result;
    return out;
  }

  async function runFacts(S, it) {
    var queue = MR.srs.build(it.max || 14, it.deck);
    if (!queue.length) return { skipped: true, stars: 0, xp: 0 };
    ui.clear(S.body);
    var ctx = S.ctx = makeCtx(S, S.body, null, 1, { queue: queue });
    var t0 = MR.clock.now(), result;
    try { result = await MR.engines.facts.run(ctx); }
    finally { ctx.end(); S.ctx = null; }
    var round = { n: queue.length, target: 4 };
    var sum = MR.levels.summarize(result, round);
    var stars = MR.levels.stars(result, round);
    var xp = 5 + stars * 10;
    MR.state.xp += xp;
    var d = MR.today();
    d.r += 1; d.s += sum.score; d.xp += xp; d.st += stars; d.ms += MR.clock.now() - t0;
    return { stars: stars, score: sum.score, ms: sum.ms, fast: sum.fast, xp: xp, level: 0, newLevel: 0,
      reviewed: result.total, fresh: result.fresh || 0, facts: true };
  }

  // ── Public API ─────────────────────────────────────────────────────────
  MR.session = {
    active: null,

    // items: [{k:'skill', s, lv, opt} | {k:'facts', deck}]   opts: {mode:'workout'|'practice'}
    start: function (items, opts) {
      opts = opts || {};
      if (MR.session.active) return Promise.resolve(null);
      var S = {
        mode: opts.mode || 'practice', items: items, results: [], ctx: null, pending: null, quit: false
      };
      S.bar = h('div.bar-fill');
      S.count = h('span.round-count', { dir: 'ltr' });
      S.head = h('header.round-hd', [
        h('button.icon-btn', { 'aria-label': MR.t('Quit'), on: { click: function () { MR.session.askQuit(); } } }, [ui.icon('x')]),
        h('div.bar', [S.bar]),
        S.count
      ]);
      S.body = h('div.round-body');
      S.root = h('div.round', [S.head, S.body]);
      MR.session.active = S;
      MR.app.takeOver(S.root);

      var runner = (async function () {
        var streakInfo = null;
        try {
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.done) continue;
            var again = true;
            while (again) {
              again = false;
              var out = it.k === 'facts' ? await runFacts(S, it) : await runSkill(S, it);
              if (out.skipped) { it.done = 1; break; }
              it.done = 1; it.stars = out.stars;
              S.results.push(out);
              var wasDone = MR.streak.doneToday();
              if (S.mode === 'workout' && MR.planner.isDone() && !wasDone) streakInfo = MR.streak.complete();
              MR.store.save();
              if (out.unscored) break;
              var isLast = !items.slice(i + 1).some(function (x) { return !x.done; });
              var choice = await resultView(S, it, it.k === 'facts' ? null : MR.skills[it.s], out, isLast);
              if (choice === 'again') { again = true; it.quiet = true; }
              else if (choice === 'next') { again = true; it.lv = out.newLevel; it.quiet = true; }
            }
          }
          if (S.mode === 'workout' && S.results.length) await summaryView(S, streakInfo);
        } catch (e) {
          if (e !== ABORT) {
            if (g.console) g.console.error(e);
            MR.session.lastError = e;
            ui.toast(MR.t('Something went wrong in that round.'));
          }
        } finally {
          if (S.ctx) S.ctx.end();
          MR.session.active = null;
          MR.store.save();
          MR.app.release();
        }
        return S.results;
      })();
      S.promise = runner;
      return runner;
    },

    quit: function () {
      var S = MR.session.active;
      if (!S) return;
      S.quit = true;
      if (ui._modalClose) { try { ui._modalClose(false); } catch (e) { /* none open */ } }
      if (S.ctx) S.ctx.end();
      if (S.pending) { var rej = S.pending; S.pending = null; rej(ABORT); }
    },

    askQuit: function () {
      var S = MR.session.active;
      if (!S || S.asking) return;
      S.asking = true;
      ui.modal({
        title: MR.t('Stop here?'),
        text: S.mode === 'workout' ? MR.t('Finished rounds are saved. You can pick the workout up again later today.')
          : MR.t('This round will not be counted.'),
        actions: [
          { label: MR.t('Keep going'), value: false, primary: true },
          { label: MR.t('Stop'), value: true }
        ],
        dismiss: false
      }).then(function (yes) { S.asking = false; if (yes) MR.session.quit(); });
    }
  };

  // ── Test hooks ─────────────────────────────────────────────────────────
  // Play one round of a skill with the autoplayer; resolves with the outcome.
  MR.debug.play = function (id, level, mode) {
    var prev = { auto: MR.debug.auto, speed: MR.debug.speed };
    MR.debug.auto = mode || 'perfect';
    MR.debug.speed = MR.debug.speed > 1 ? MR.debug.speed : 40;
    MR.session.lastError = null;
    var item = id === 'facts' ? { k: 'facts' } : { k: 'skill', s: id, lv: level || 1 };
    return MR.session.start([item], { mode: 'practice' }).then(function (results) {
      MR.debug.auto = prev.auto; MR.debug.speed = prev.speed;
      var r = results && results[0];
      if (MR.session.lastError) return { error: String(MR.session.lastError && MR.session.lastError.stack || MR.session.lastError) };
      if (!r) return { error: 'no result' };
      return { stars: r.stars, score: r.score, ms: r.ms, unscored: !!r.unscored, level: r.level, newLevel: r.newLevel };
    });
  };
})(window);
