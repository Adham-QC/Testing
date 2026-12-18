/* MindReps — generic per-question engine and shared building blocks.
 *
 * Most exercises are "make a problem, ask it in some custom way, repeat".
 * Such a skill says   engine: 'items', ask: '<kind>'   and somebody registers
 *     MR.ask['<kind>'] = function (ctx, problem) -> Promise<{ ok, ms }>
 * `ok` may be replaced by `score` (0..1) for partial credit. `ms` is the
 * response time that counts toward the pace target (leave out study time).
 *
 * Every ask function must:
 *   - draw into ctx.el (clear it first), use ctx.wait for delays and
 *     ctx.until / ctx.listen for input, so quitting mid-round works
 *   - call ctx.feedback(ok) once
 *   - call ctx.auto(function (mode) { … }) to answer by itself in tests:
 *     mode 'perfect' must give a fully right answer, 'wrong' a wrong one
 */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h;

  function askFor(skill) {
    var fn = MR.ask[skill.ask || skill.engine];
    if (!fn) throw new Error('no MR.ask.' + (skill.ask || skill.engine) + ' for ' + skill.id);
    return fn;
  }
  MR.askFor = askFor;

  MR.registerEngine('items', {
    run: async function (ctx) {
      var n = ctx.round.n, got = 0, times = [], fn = askFor(ctx.skill);
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        var p = ctx.skill.gen(ctx.level, ctx.rng);
        var r = await fn(ctx, p);
        got += r.score != null ? Math.max(0, Math.min(1, r.score)) : (r.ok ? 1 : 0);
        if (r.ms != null) times.push(r.ms);
      }
      ctx.progress(n, n);
      return { correct: got, total: n, times: times };
    }
  });

  // ── Mixed rounds: each question comes from a different unlocked skill ───
  // skill.gen returns [{id, lv}…]; only per-question skills qualify.
  MR.registerEngine('mix', {
    run: async function (ctx) {
      var got = 0, times = [];
      var plan = ctx.skill.gen(ctx.level, ctx.rng);
      for (var i = 0; i < plan.length; i++) {
        ctx.progress(i, plan.length);
        var sub = MR.skills[plan[i].id];
        var p = sub.gen(plan[i].lv, ctx.rng);
        var fake = Object.create(ctx); fake.skill = sub; fake.level = plan[i].lv; fake.round = MR.roundOf(sub, plan[i].lv);
        var r = await askFor(sub)(fake, p);
        got += r.score != null ? Math.max(0, Math.min(1, r.score)) : (r.ok ? 1 : 0);
        // judge pace against each question's own target
        if (r.ms != null) times.push(r.ms / (fake.round.target * 1000));
      }
      ctx.progress(plan.length, plan.length);
      var pace = ctx.skill.pace ? ctx.skill.pace(ctx.level) : 1;
      return { correct: got, total: plan.length, fast: MR.m.median(times) <= pace, ms: 0 };
    }
  });

  // ── Shared pieces ──────────────────────────────────────────────────────
  // A short centred message between phases ("Remember these", "Now recall").
  MR.ask.say = function (ctx, text, ms) {
    ui.clear(ctx.el).appendChild(h('div.stage', [h('div.cue', { text: text })]));
    return ctx.wait(ms == null ? 900 : ms);
  };

  // Standard frame: prompt on top, free area in the middle, optional footer.
  //   var f = ui.frame(ctx.el, { q: 'Tap them in order', note: '…' });  f.stage.appendChild(…)
  ui.frame = function (root, o) {
    o = o || {};
    var q = h('div.q.wordy'), note = h('div.q-note');
    if (o.q != null) q.textContent = o.q;
    if (o.note != null) note.textContent = o.note;
    var top = h('div.frame-top', [q, note]);
    var stage = h('div.stage'), foot = h('div.frame-foot');
    ui.clear(root).appendChild(h('div.frame', [top, stage, foot]));
    return { top: top, q: q, note: note, stage: stage, foot: foot };
  };

  // A square board of tappable tiles.
  //   var b = ui.tiles({ cols: 4, n: 16, onTap: function (i, el) {…}, cls: 'big' });
  //   b.el, b.cells[i]; tile state classes: on, right, wrong, dim, picked
  ui.tiles = function (o) {
    var cells = [], el = h('div.tiles' + (o.cls ? '.' + o.cls : ''), { dir: 'ltr', style: { '--cols': String(o.cols) } });
    for (var i = 0; i < o.n; i++) {
      (function (i) {
        var c = h('button.tile', { type: 'button', 'data-i': i });
        if (o.label) { var l = o.label(i); if (l != null) c.textContent = l; }
        // blank squares still need a name for screen readers
        if (!c.textContent) c.setAttribute('aria-label', MR.t('Row {r}, column {c}', { r: Math.floor(i / o.cols) + 1, c: i % o.cols + 1 }));
        if (o.onTap) c.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!c.disabled) o.onTap(i, c); });
        cells.push(c); el.appendChild(c);
      })(i);
    }
    return { el: el, cells: cells, lock: function (on) { cells.forEach(function (c) { c.disabled = on !== false; }); } };
  };

  // Right/wrong banner with an optional explanation and a Continue button.
  // Resolves when the user moves on (immediately-ish when right).
  MR.ask.verdict = function (ctx, box, ok, o) {
    o = o || {};
    if (ok && !o.always) return ctx.wait(o.ms == null ? 350 : o.ms);
    return ctx.until(function (resolve) {
      var done = false;
      function go() { if (done) return; done = true; off(); resolve(); }
      var panel = h('div.fix', [
        o.label !== false ? h('div.fix-label', { text: MR.t(ok ? 'Correct' : (o.label || 'Answer')) }) : null,
        o.answer != null ? h('div.fix-answer', { dir: 'ltr' }, [typeof o.answer === 'string' ? ui.math(o.answer) : o.answer]) : null,
        o.steps && o.steps.length ? h('div.fix-steps', o.steps.map(function (s) { return h('div', [typeof s === 'string' ? ui.math(s) : s]); })) : null,
        h('button.btn.primary.big', { text: MR.t('Continue'), on: { click: go } })
      ]);
      box.appendChild(panel);
      var armed = false;
      setTimeout(function () { armed = true; }, 250);
      var off = ctx.listen(g.document, 'keydown', function (e) {
        if (armed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); }
      });
      ctx.auto(go);
    });
  };
})(window);
