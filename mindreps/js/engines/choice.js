/* MindReps — choice engine: a prompt and 2–6 tappable options.
 * Used for estimation, comparisons, true/false, series, speeded reactions …
 *
 * problem: { q, note, options:[label…], a:index, steps }
 * skill extras (browser only):
 *   layout:    'list' (default) | 'grid' | 'row'
 *   deadline:  ms per item (optional; a timeout counts as wrong)
 *   quick:     true → no "Continue" pause after a miss (speeded tasks)
 *   renderQ(problem, el), renderOpt(problem, index, el)
 */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document;

  MR.ask.choice = function (ctx, p, o) {
    o = o || {};
    var sk = ctx.skill || {};
    var layout = o.layout || p.layout || sk.layout || 'list';
    var deadline = o.deadline || p.deadline || (typeof sk.deadline === 'function' ? sk.deadline(ctx.level) : sk.deadline) || 0;
    var quick = o.quick != null ? o.quick : !!sk.quick;
    var renderQ = o.renderQ || sk.renderQ, renderOpt = o.renderOpt || sk.renderOpt;
    var el = ui.clear(ctx.el);
    var qEl = h('div.q');
    if (renderQ) renderQ(p, qEl);
    else if (p.q != null) {
      qEl.appendChild(ui.math(p.q));
      var len = String(p.q).replace(/\{[^}]*\}/g, 'x').length;
      if (len > 34) qEl.classList.add('wordy'); else if (len > 16) qEl.classList.add('mid');
    }
    var top = h('div.ask-top', [qEl, p.note ? h('div.q-note', { text: MR.t(p.note) }) : null]);
    var opts = h('div.opts.' + layout + (p.options.length > 4 ? '.many' : ''));
    var timerBar = deadline ? h('div.deadline', [h('div.deadline-fill')]) : null;
    var t0 = ctx.now();

    return ctx.until(function (resolve) {
      var finished = false, timer = null;
      var btns = p.options.map(function (label, i) {
        var b = h('button.opt', { type: 'button', 'data-i': i });
        if (renderOpt) renderOpt(p, i, b); else b.appendChild(ui.math(String(label)));
        b.addEventListener('click', function () { pick(i); });
        opts.appendChild(b);
        return b;
      });
      function pick(i) {
        if (finished) return;
        finished = true; off();
        if (timer) clearTimeout(timer);
        var ms = ctx.now() - t0, ok = i === p.a;
        ctx.feedback(ok);
        if (timerBar) timerBar.classList.add('stop');
        btns.forEach(function (b, j) {
          b.disabled = true;
          if (j === p.a) b.classList.add('right');
          else if (j === i) b.classList.add('wrong');
        });
        var res = { ok: ok, ms: ms, pick: i, timeout: i < 0 };
        if (ok) ctx.wait(quick ? 160 : 320).then(function () { resolve(res); }, function () {});
        else if (quick || !(p.steps && p.steps.length)) {
          ctx.wait(quick ? 420 : 1100).then(function () { resolve(res); }, function () {});
        } else {
          MR.ask.correction(ctx, top, String(p.options[p.a]), p.steps).then(function () { resolve(res); }, function () {});
        }
      }
      var off = ctx.listen(doc, 'keydown', function (e) {
        var n = parseInt(e.key, 10);
        if (n >= 1 && n <= btns.length) pick(n - 1);
        else if (p.options.length === 2 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) pick(e.key === 'ArrowLeft' ? 0 : 1);
      });
      el.appendChild(h('div.ask.choice', [top, timerBar, opts]));
      if (deadline) {
        var real = deadline / (MR.debug.speed || 1);
        timerBar.firstChild.style.animationDuration = real + 'ms';
        timer = setTimeout(function () { pick(-1); }, real);
        ctx.cleanup(function () { clearTimeout(timer); });
      }
      ctx.auto(function (mode) {
        pick(mode === 'wrong' ? (p.a + 1) % p.options.length : p.a);
      });
    });
  };

  MR.registerEngine('choice', {
    run: async function (ctx) {
      var n = ctx.round.n, correct = 0, times = [];
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        var p = ctx.skill.gen(ctx.level, ctx.rng);
        var r = await MR.ask.choice(ctx, p);
        if (r.ok) correct++;
        times.push(r.ms);
      }
      ctx.progress(n, n);
      return { correct: correct, total: n, times: times };
    }
  });

  // ── Mixed rounds: each question comes from a different unlocked skill ───
  // skill.pool(state) -> [skill ids]; only per-question engines qualify.
  MR.registerEngine('mix', {
    run: async function (ctx) {
      var n = ctx.round.n, correct = 0, times = [];
      var plan = ctx.skill.gen(ctx.level, ctx.rng);        // [{id, lv}…]
      for (var i = 0; i < plan.length; i++) {
        ctx.progress(i, plan.length);
        var sub = MR.skills[plan[i].id];
        var p = sub.gen(plan[i].lv, ctx.rng);
        var fake = Object.create(ctx); fake.skill = sub;
        var r = sub.engine === 'choice' ? await MR.ask.choice(fake, p) : await MR.ask.numeric(fake, p);
        if (r.ok) correct++;
        // judge pace against each question's own target
        times.push(r.ms / (MR.roundOf(sub, plan[i].lv).target * 1000));
      }
      ctx.progress(n, n);
      var med = MR.m.median(times);
      return { correct: correct, total: plan.length, fast: med <= ctx.skill.pace(ctx.level), ms: 0 };
    }
  });
})(window);
