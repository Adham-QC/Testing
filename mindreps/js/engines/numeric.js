/* MindReps — numeric engine: a prompt, a typed answer, the on-screen numpad.
 * MR.ask.numeric is the reusable single-question primitive; other engines
 * (fact review, study-then-test, mixed rounds) call it too. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document;

  var MAXLEN = 18;

  // Show why an answer was wrong and wait for the user to move on.
  MR.ask.correction = function (ctx, box, shown, steps) {
    return ctx.until(function (resolve) {
      var panel = h('div.fix', [
        h('div.fix-label', { text: MR.t('Answer') }),
        h('div.fix-answer', { dir: 'ltr' }, [typeof shown === 'string' ? ui.math(shown) : shown])
      ]);
      if (steps && steps.length) {
        panel.appendChild(h('div.fix-steps', { dir: 'ltr' }, steps.map(function (s) { return h('div', [ui.math(s)]); })));
      }
      var done = false;
      function go() { if (done) return; done = true; off(); resolve(); }
      var btn = h('button.btn.primary.big', { text: MR.t('Continue'), on: { click: go } });
      panel.appendChild(btn);
      box.appendChild(panel);
      var armed = false;
      setTimeout(function () { armed = true; }, 250);     // don't let the same keypress skip it
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (armed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); }
      });
      ctx.auto(go);
    });
  };

  // p: { q, a, fmt, note, pre, unit, steps, neg, dp }   o: { renderQ(p, el), plain, quick }
  MR.ask.numeric = function (ctx, p, o) {
    o = o || {};
    var el = ui.clear(ctx.el);
    var input = '';
    var qEl = h('div.q');
    var renderQ = o.renderQ || (ctx.skill && ctx.skill.renderQ);
    if (renderQ) renderQ(p, qEl); else qEl.appendChild(ui.math(p.q));
    var long = !renderQ && String(p.q).replace(/\{[^}]*\}/g, 'x').length;
    if (long > 34) qEl.classList.add('wordy'); else if (long > 16) qEl.classList.add('mid');
    var val = h('span.ans-val', { dir: 'ltr' });
    var ans = h('div.ans', { 'aria-live': 'polite' }, [
      p.pre ? h('span.ans-unit', { text: p.pre }) : null, val, p.unit ? h('span.ans-unit', { text: p.unit }) : null
    ]);
    var top = h('div.ask-top', [qEl, p.note ? h('div.q-note', { text: MR.t(p.note) }) : null]);
    var mid = h('div.ask-mid', [ans]);
    var extra = MR.num.keys(p);
    var t0 = ctx.now();

    function paint() {
      val.textContent = input.replace(/-/g, MR.MINUS).replace('R', ' r ');
      ans.classList.toggle('empty', !input);
    }

    return ctx.until(function (resolve) {
      var finished = false;
      function press(k) {
        if (finished) return;
        if (k === 'ok') return submit();
        if (k === 'del') { input = input.slice(0, -1); MR.audio.play('tap'); return paint(); }
        if (k === '-') { input = input[0] === '-' ? input.slice(1) : '-' + input; return paint(); }
        if (input.length >= MAXLEN) return;
        if ((k === '.' || k === '/' || k === ':' || k === 'R') && (input.indexOf(k) >= 0 || !/\d$/.test(input))) return;
        input += k; MR.audio.play('tap'); paint();
      }
      function submit() {
        if (finished || !input || input === '-') return;
        finished = true; off();
        var ms = ctx.now() - t0;
        var ok = ctx.skill && ctx.skill.check && !o.plain ? ctx.skill.check(p, input) : MR.num.check(p, input);
        ctx.feedback(ok);
        pad.classList.add('off');
        if (ok) {
          ans.classList.add('good');
          ctx.wait(260).then(function () { resolve({ ok: true, ms: ms, input: input }); }, function () {});
        } else if (o.quick) {
          // speeded tasks: flash red and move on, no explanation
          ans.classList.add('bad');
          ctx.wait(380).then(function () { resolve({ ok: false, ms: ms, input: input }); }, function () {});
        } else {
          ans.classList.add('bad');
          pad.remove();
          MR.ask.correction(ctx, mid, MR.num.show(p), p.steps).then(function () {
            resolve({ ok: false, ms: ms, input: input });
          }, function () {});
        }
      }
      var pad = ui.numpad(extra, press);
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var k = e.key;
        if (k >= '0' && k <= '9') press(k);
        else if (k === 'Enter') { e.preventDefault(); press('ok'); }
        else if (k === 'Backspace') { e.preventDefault(); press('del'); }
        else if (k === '-' && extra.indexOf('-') >= 0) press('-');
        else if ((k === '.' || k === ',') && extra.indexOf('.') >= 0) press('.');
        else if (k === '/' && extra.indexOf('/') >= 0) { e.preventDefault(); press('/'); }
        else if (k === ':' && extra.indexOf(':') >= 0) press(':');
        else if ((k === 'r' || k === 'R') && extra.indexOf('R') >= 0) press('R');
      });
      el.appendChild(h('div.ask', [top, mid, pad]));
      paint();
      ctx.auto(function (mode) {
        input = mode === 'wrong' ? MR.num.wrong(p) : MR.num.canon(p);
        paint(); submit();
      });
    });
  };

  MR.registerEngine('numeric', {
    run: async function (ctx) {
      var n = ctx.round.n, correct = 0, times = [];
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        var p = ctx.skill.gen(ctx.level, ctx.rng);
        var r = await MR.ask.numeric(ctx, p);
        if (r.ok) correct++;
        times.push(r.ms);
      }
      ctx.progress(n, n);
      return { correct: correct, total: n, times: times };
    }
  });
})(window);
