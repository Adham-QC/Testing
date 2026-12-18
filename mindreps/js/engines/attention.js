/* MindReps — attention & speed: the screens for js/skills/attention.js.
 *
 * Timing notes
 *   - Response clocks start when the stimulus is actually painted (onPaint).
 *   - Taps use pointerdown, not click: a click only fires when the finger lifts.
 *   - Every delay goes through ctx.wait or `later`, which honour the test
 *     speed-up and die with the round; animation loops stop in ctx.cleanup.
 *   - In the two continuous tasks (digit stream, go/no-go) the autoplayer
 *     answers in the same tick the item appears instead of through ctx.auto's
 *     timer: at 40x speed an item lasts ~15 ms and a late timer would land on
 *     the next one. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document, A = MR.att, t = MR.t;
  if (!A) return;

  function speed() { return MR.debug.speed || 1; }
  var raf = g.requestAnimationFrame ? function (f) { return g.requestAnimationFrame(f); } : function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
  var caf = g.cancelAnimationFrame ? function (id) { g.cancelAnimationFrame(id); } : function (id) { clearTimeout(id); };

  // a timer that honours the test speed-up and is cleared when the round ends
  function later(ctx, ms, fn) {
    var id = setTimeout(function () { if (!ctx.dead) fn(); }, Math.max(0, ms / speed()));
    ctx.cleanup(function () { clearTimeout(id); });
    return function () { clearTimeout(id); };
  }
  // run fn when the next frame is drawn
  function onPaint(ctx, fn) {
    var id = raf(function () { if (!ctx.dead) fn(); });
    ctx.cleanup(function () { caf(id); });
  }
  // pointerdown first (instant on touch), click as the fallback for keyboards and assistive tech
  function press(el, fn) {
    var fired = false;
    el.addEventListener('pointerdown', function (e) { if (el.disabled) return; e.preventDefault(); fired = true; fn(e); });
    el.addEventListener('click', function (e) { if (!fired) fn(e); fired = false; });
  }
  function defKey(k, n) {
    if (n === 2) { if (k === 'ArrowLeft') return 0; if (k === 'ArrowRight') return 1; }
    var d = parseInt(k, 10);
    return d >= 1 && d <= n ? d - 1 : -1;
  }
  // wait `ms` counted in display frames (for flashes too short to trust a timer with)
  function shown(ctx, ms) {
    var want = ms / speed();
    if (want < 2) return ctx.wait(ms);
    return ctx.until(function (resolve) {
      var start = 0, id = 0, fin = false;
      function end() { if (fin) return; fin = true; caf(id); clearTimeout(guard); resolve(); }
      function tick(now) {
        if (fin) return;
        if (!start) start = now;                       // first frame with the stimulus on screen
        else if (now - start >= want - 8) return end();
        id = raf(tick);
      }
      id = raf(tick);
      var guard = setTimeout(end, want + 400);         // frames can stall when the tab is hidden
      ctx.cleanup(function () { fin = true; caf(id); clearTimeout(guard); });
    });
  }
  // make `el` the biggest square that fits its parent
  function fitSquare(el, box, max) {
    var s = Math.floor(Math.min(box.clientWidth || 300, box.clientHeight || 300, max || 400));
    el.style.width = s + 'px'; el.style.height = s + 'px';
    return s;
  }

  // ── Drawing ────────────────────────────────────────────────────────────
  function star() {
    var pts = [], i;
    for (i = 0; i < 10; i++) {
      var rad = i % 2 ? 18 : 42, a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push((50 + rad * Math.cos(a)).toFixed(1) + ',' + (52 + rad * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }
  var POLY = { 2: '50,13 91,84 9,84', 3: '50,8 92,50 50,92 8,50', 4: star(), 5: '50,9 86,29.5 86,70.5 50,91 14,70.5 14,29.5' };
  function paint(el, filled, w) {
    el.setAttribute('fill', filled ? 'currentColor' : 'none');
    el.setAttribute('stroke', 'currentColor');
    el.setAttribute('stroke-width', filled ? 5 : (w || 9));
    el.setAttribute('stroke-linejoin', 'round');
    el.setAttribute('stroke-linecap', 'round');
    return el;
  }
  // shapes: 0 circle, 1 square, 2 triangle, 3 diamond, 4 star, 5 hexagon
  function shape(id, filled, cls) {
    var s = ui.svg('svg', { viewBox: '0 0 100 100', class: 'att-shape' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' });
    var el = id === 0 ? ui.svg('circle', { cx: 50, cy: 50, r: 37 })
      : id === 1 ? ui.svg('rect', { x: 16, y: 16, width: 68, height: 68, rx: 5 })
        : ui.svg('polygon', { points: POLY[id] });
    s.appendChild(paint(el, filled));
    return s;
  }
  A.shapeIcon = shape;
  function pathIcon(d, cls, w, box) {
    var s = ui.svg('svg', { viewBox: box || '0 0 100 100', class: cls, 'aria-hidden': 'true' });
    s.appendChild(paint(ui.svg('path', { d: d }), false, w || 11));
    return s;
  }
  function chevron(dir, cls) {            // 0 left, 1 right, 2 neutral bar
    return pathIcon(dir === 0 ? 'M64 16 32 50l32 34' : dir === 1 ? 'M36 16l32 34-32 34' : 'M26 50h48', 'att-arrow' + (cls ? ' ' + cls : ''), 14, '20 0 60 100');
  }
  // symbol-code glyphs: 0-8 unmistakable, 9-18 rotations and mirrors of one another
  var GLYPH = [
    'M50 14v72', 'M14 50h72', 'M20 80 80 20', 'M50 16v68M16 50h68', 'M22 22l56 56M78 22 22 78',
    'M50 16a34 34 0 1 0 .1 0z', 'M50 16 86 80H14z', 'M20 20h60v60H20z', 'M16 62q17-40 34 0t34 0',
    'M28 18v64h46', 'M72 18v64H26', 'M28 82V18h46', 'M72 82V18H26',
    'M18 78h64M50 78V20', 'M18 22h64M50 22v58', 'M22 18v64M22 50h58', 'M78 18v64M78 50H20',
    'M20 26l30 52 30-52', 'M20 74l30-52 30 52'
  ];
  function glyph(id, cls) { return pathIcon(GLYPH[id], 'att-glyph' + (cls ? ' ' + cls : ''), 10); }
  A.GLYPH_COUNT = GLYPH.length;

  // ── Rule card shown before rounds whose rule changes with the level ────
  function brief(ctx, o) {
    return ctx.until(function (resolve) {
      var done = false, armed = false;
      function go() { if (done) return; done = true; off(); MR.audio.unlock(); resolve(); }
      var box = h('div.att-brief', [h('div.att-brief-title', { text: o.title })]);
      o.lines.forEach(function (l) { if (l) box.appendChild(typeof l === 'string' ? h('p', { text: l }) : l); });
      var btn = h('button.btn.primary.big', { type: 'button', text: o.button || t('Go'), on: { click: go } });
      ui.clear(ctx.el).appendChild(h('div.frame', [h('div.stage', [box]), h('div.frame-foot', [btn])]));
      setTimeout(function () { armed = true; }, 250);
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (armed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); }
      });
      ctx.auto(go);
    });
  }

  // ── One speeded forced-choice trial ────────────────────────────────────
  //   o.q        text above the stimulus;  o.qcls extra class for it;  o.boxed: draw it boxed ("rule flipped")
  //   o.note     small standing reminder under it
  //   o.stim     function (stage): draws the stimulus; may return its own answer buttons
  //   o.buttons  [{ label | node }] answer keys under the stimulus (when stim returns none)
  //   o.a        index of the right answer;  o.deadline ms;  o.fore ms of fixation first
  //   o.late     true: the question and key labels appear together with the stimulus
  //   o.keymap   function (key) -> answer index or -1, for a desktop keyboard
  function speeded(ctx, o) {
    var f = ui.frame(ctx.el, { q: o.q, note: o.note });
    f.q.classList.add('att-q');
    if (o.qcls) f.q.classList.add(o.qcls);
    if (o.boxed) f.q.classList.add('att-boxed');
    f.stage.setAttribute('dir', 'ltr');
    f.stage.appendChild(h('div.att-fix', { text: '+' }));
    var bar = o.deadline ? h('div.deadline') : null, keys = null, btns = [];
    if (o.buttons) {
      keys = h('div.att-keys.n' + o.buttons.length, { dir: 'ltr' });
      btns = o.buttons.map(function (b) {
        var el = h('button.att-key', { type: 'button', disabled: true }, [b.node || b.label]);
        keys.appendChild(el);
        return el;
      });
    }
    if (bar) f.foot.appendChild(bar);
    if (keys) f.foot.appendChild(keys);
    if (o.late) { f.top.classList.add('att-veil'); if (keys) keys.classList.add('att-veil'); }
    return ctx.wait(o.fore || 0).then(function () {
      return ctx.until(function (resolve) {
        ui.clear(f.stage);
        var own = o.stim(f.stage);
        if (own) btns = own;
        f.top.classList.remove('att-veil');
        if (keys) keys.classList.remove('att-veil');
        var t0 = ctx.now(), done = false, cancel = null;
        onPaint(ctx, function () { if (!done) t0 = ctx.now(); });
        function finish(i) {
          if (done) return;
          done = true; off();
          if (cancel) cancel();
          var ms = ctx.now() - t0, ok = i === o.a;
          ctx.feedback(ok);
          if (bar) bar.classList.add('stop');
          btns.forEach(function (b, j) {
            b.disabled = true;
            if (j === o.a) b.classList.add(ok ? 'right' : 'shown'); else if (j === i) b.classList.add('wrong');
          });
          if (i < 0) f.note.textContent = t('Too slow');
          ctx.wait(ok ? 150 : 650).then(function () { resolve({ ok: ok, ms: ms, pick: i }); }, function () {});
        }
        btns.forEach(function (b, i) { b.disabled = false; press(b, function () { finish(i); }); });
        var off = ctx.listen(doc, 'keydown', function (e) {
          if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
          var i = o.keymap ? o.keymap(e.key) : defKey(e.key, btns.length);
          if (i >= 0 && i < btns.length) { e.preventDefault(); finish(i); }
        });
        if (o.deadline) {
          var fill = h('div.deadline-fill');
          fill.style.animationDuration = (o.deadline / speed()) + 'ms';
          bar.appendChild(fill);
          cancel = later(ctx, o.deadline, function () { finish(-1); });
        }
        ctx.auto(function (mode) { finish(mode === 'wrong' ? (o.a + 1) % btns.length : o.a); });
      });
    });
  }

  // ═══ CONTROL ═══════════════════════════════════════════════════════════

  MR.ask['att-stroop'] = function (ctx, p) {
    var names = A.COLOR_NAMES.map(function (n) { return t(n); });
    return speeded(ctx, {
      q: t('Ink colour?'), note: ctx.level >= 5 ? t('Boxed word: tap what it says') : null,
      a: p.a, deadline: p.deadline, fore: p.fore,
      buttons: names.map(function (n, i) { return { node: h('span.att-colkey', [h('i.att-sw.att-c-' + A.COLORS[i]), n]) }; }),
      stim: function (stage) {
        stage.appendChild(h('div.att-plate' + (p.read ? '.att-boxed' : ''), [
          h('span.att-word.att-c-' + A.COLORS[p.ink], { text: names[p.word].toUpperCase() })
        ]));
      }
    });
  };

  MR.ask['att-flanker'] = function (ctx, p) {
    return speeded(ctx, {
      q: t('Middle arrow?'), note: ctx.level >= 8 ? t('Boxed row: answer the opposite way') : null,
      a: p.a, deadline: p.deadline, fore: p.fore,
      buttons: [{ node: h('span.att-dirkey', [chevron(0), t('Left')]) }, { node: h('span.att-dirkey', [t('Right'), chevron(1)]) }],
      stim: function (stage) {
        var W = Math.min(stage.clientWidth || 300, 330), H = stage.clientHeight || 200;
        var units = (1 + 2 * p.side * p.big) * 0.62, base = Math.max(26, Math.min(66, Math.floor((W - 30) / units)));
        var row = h('div.att-flank' + (p.rev ? '.att-boxed' : '')), i;
        function add(dir, scale) {
          var c = chevron(dir);
          c.style.height = Math.round(base * scale) + 'px'; c.style.width = Math.round(base * scale * 0.62) + 'px';
          row.appendChild(c);
        }
        for (i = 0; i < p.side; i++) add(p.fl, p.big);
        add(p.dir, 1);
        for (i = 0; i < p.side; i++) add(p.fl, p.big);
        var roomX = Math.max(0, (W - base * units - 30) / 2), roomY = Math.max(0, (H - base * p.big - 50) / 2);
        row.style.transform = 'translate(' + Math.round(p.dx * roomX) + 'px,' + Math.round(p.dy * roomY) + 'px)';
        stage.appendChild(row);
      }
    });
  };

  MR.ask['att-size'] = function (ctx, p) {
    return speeded(ctx, {
      q: p.task ? t('Bigger print?') : t('Bigger number?'), boxed: !!p.task,
      a: p.a, deadline: p.deadline, fore: p.fore,
      keymap: function (k) { return k === 'ArrowLeft' || k === '1' ? 0 : k === 'ArrowRight' || k === '2' ? 1 : -1; },
      stim: function (stage) {
        var digits = String(Math.max(p.l, p.r)).length, px = digits === 1 ? 124 : digits === 2 ? 86 : 60;
        function side(v, sc) {
          return h('button.att-num', { type: 'button' }, [h('span', { text: MR.fmt(v), style: { 'font-size': Math.round(px * sc) + 'px' } })]);
        }
        var a = side(p.l, p.ls), b = side(p.r, p.rs);
        stage.appendChild(h('div.att-pair', [a, b]));
        return [a, b];
      }
    });
  };

  // ── Task switching ─────────────────────────────────────────────────────
  MR.registerEngine('att-switch', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng), n = p.trials.length, correct = 0, times = [];
      if (p.nt === 3) {
        await brief(ctx, { title: t('Three questions this round'), lines: [
          t('Odd or even?'), t('Low or high? (below or above 5)'), t('Multiple of 3? (3, 6 and 9 are)')
        ] });
      }
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        var r = await switchTrial(ctx, p, p.trials[i]);
        if (r.ok) correct++;
        times.push(r.ms);
      }
      ctx.progress(n, n);
      return { correct: correct, total: n, times: times };
    }
  });
  function switchTrial(ctx, p, tr) {
    var T = A.TASKS[tr.k];
    return speeded(ctx, {
      q: t(T.cue), qcls: 'att-task' + tr.k, late: p.lead === 0, fore: 260 + p.lead,
      a: tr.a, deadline: p.deadline,
      buttons: [{ label: t(T.l) }, { label: t(T.r) }],
      stim: function (stage) { stage.appendChild(h('div.big-show', { text: String(tr.d) })); }
    });
  }

  // ── Go / no-go ─────────────────────────────────────────────────────────
  function noGoIcons(rule) {
    var row = h('span.att-icons');
    if (rule.type === 'shape') rule.nogo.forEach(function (s) { row.appendChild(shape(s, true)); });
    else if (rule.type === 'combo') rule.combo.forEach(function (c) { row.appendChild(shape(c[0], !!c[1])); });
    return row;
  }
  MR.registerEngine('att-gonogo', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng), n = p.trials.length, rule = p.rule;
      var lines = [t('Tap as soon as a shape appears.')];
      if (rule.type === 'repeat') lines.push(t('Do NOT tap when a shape is the same as the one before it.'));
      else {
        lines.push(h('div.att-rule-row', [h('span', { text: t('Do NOT tap for:') }), noGoIcons(rule)]));
        if (rule.type === 'combo') lines.push(t('Solid or outline matters. Every other shape gets a tap.'));
      }
      await brief(ctx, { title: t('The rule'), lines: lines });

      var f = ui.frame(ctx.el, {});
      f.top.appendChild(rule.type === 'repeat' ? h('div.att-remind', { text: t('No tap: same shape twice') })
        : h('div.att-remind', [t('No tap:'), noGoIcons(rule)]));
      var holder = h('div.att-holder', { dir: 'ltr' }), msg = h('div.att-msg');
      f.stage.appendChild(holder); f.stage.appendChild(msg);
      var btn = h('button.btn.primary.big.att-tap', { type: 'button', text: t('Tap') });
      f.foot.appendChild(btn);
      var active = null;
      function tap() { if (active) active(); }
      press(btn, tap); press(holder, tap);
      ctx.listen(doc, 'keydown', function (e) { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); tap(); } });

      var hits = 0, held = 0, rts = [];
      function trial(tr) {
        return ctx.until(function (resolve) {
          ui.clear(holder).appendChild(shape(tr.s, !!tr.f));
          holder.className = 'att-holder';
          msg.textContent = '';
          var t0 = ctx.now(), done = false;
          onPaint(ctx, function () { if (!done) t0 = ctx.now(); });
          function next(ms) { ctx.wait(ms).then(resolve, function () {}); }
          var cancel = later(ctx, p.win, function () {
            if (done) return;
            done = true; active = null;
            ui.clear(holder);
            if (tr.go) { msg.textContent = t('Too slow'); next(320); } else { held++; next(40); }
          });
          active = function () {
            if (done) return;
            done = true; active = null; cancel();
            if (tr.go) { hits++; rts.push(ctx.now() - t0); holder.classList.add('good'); MR.audio.play('tap'); next(110); }
            else { ctx.feedback(false); holder.classList.add('bad'); msg.textContent = t('That one was a no-tap'); next(650); }
          };
          if (MR.debug.auto && (MR.debug.auto === 'wrong') !== !!tr.go) active();
        });
      }
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        ui.clear(holder);
        await ctx.wait(p.trials[i].gap);
        await trial(p.trials[i]);
      }
      ctx.progress(n, n);
      // balanced: tapping everything, or nothing, both score one half
      return { score: (hits / p.nGo + held / p.nNo) / 2, ms: MR.m.median(rts) };
    }
  });

  // ── Digit stream ───────────────────────────────────────────────────────
  MR.registerEngine('att-stream', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng), n = p.d.length, lines = A.streamRuleText(p);
      var or = ' ' + t('or') + ' ';
      await brief(ctx, { title: t('Tap when …'), lines: lines.map(function (l, i) { return (i ? t('or') + ' ' : '') + l; }) });

      var f = ui.frame(ctx.el, { q: t('Tap when') + ' ' + lines.join(or) });
      f.q.classList.add('att-q');
      var digit = h('div.big-show.att-digit', { dir: 'ltr' }), msg = h('div.att-msg');
      f.stage.appendChild(digit); f.stage.appendChild(msg);
      var btn = h('button.btn.primary.big.att-tap', { type: 'button', text: t('Tap') });
      f.foot.appendChild(btn);

      var cur = -1, onsets = [], resp = [], hits = 0, fa = 0, rts = [], msgTimer = null;
      function say(text, cls) {
        msg.textContent = text; msg.className = 'att-msg ' + cls;
        clearTimeout(msgTimer);
        msgTimer = setTimeout(function () { msg.textContent = ''; }, 700);
      }
      ctx.cleanup(function () { clearTimeout(msgTimer); });
      function tap() {
        if (cur < 0) return;
        var now = ctx.now(), i = cur;
        // a tap just after the next digit arrives still belongs to the one before
        if (!(p.tg[i] && !resp[i]) && i > 0 && p.tg[i - 1] && !resp[i - 1] && now - onsets[i] < p.grace / speed()) i = i - 1;
        if (resp[i]) return;
        resp[i] = 1;
        if (p.tg[i]) { hits++; rts.push(now - onsets[i]); say(t('Got it'), 'good'); MR.audio.play('good'); }
        else { fa++; say(t('Not that one'), 'bad'); MR.audio.play('bad'); MR.audio.buzz(30); }
      }
      press(btn, tap); press(f.stage, tap);
      ctx.listen(doc, 'keydown', function (e) { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); tap(); } });

      var gap = Math.min(120, Math.round(p.rate * 0.15));
      await ctx.wait(600);
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        if (i >= 2 && p.tg[i - 2] && !resp[i - 2]) say(t('Missed one'), 'bad');
        cur = i; onsets[i] = ctx.now();
        digit.textContent = String(p.d[i]);
        digit.classList.remove('att-off');
        if (MR.debug.auto && (MR.debug.auto === 'wrong') !== !!p.tg[i]) tap();
        await ctx.wait(p.rate - gap);
        digit.classList.add('att-off');
        await ctx.wait(gap);
      }
      await ctx.wait(p.grace);
      cur = -1;
      ctx.progress(n, n);
      // each false alarm cancels half a hit, so tapping at everything scores nothing
      return { score: Math.max(0, hits - 0.5 * fa) / Math.max(1, p.nt), ms: MR.m.median(rts) };
    }
  });

  // ── Dual counting ──────────────────────────────────────────────────────
  MR.ask['att-count'] = function (ctx, p) {
    var K = p.kinds.length;
    function legend(big) {
      var count = h('span.att-leg', [h('span', { text: t('Count') })]);
      p.kinds.forEach(function (s) { count.appendChild(shape(s, true)); });
      var row = h('div.att-legend' + (big ? '.big' : ''), [count]);
      if (p.dis >= 0) row.appendChild(h('span.att-leg.att-ignore', [h('span', { text: t('Ignore') }), shape(p.dis, true, 'att-faint')]));
      return row;
    }
    function ask(k) {
      return MR.ask.numeric(ctx, { q: '', a: p.counts[k], fmt: 'int' }, {
        plain: true,
        renderQ: function (pp, el) { el.classList.add('att-countq'); el.appendChild(h('span', { text: t('How many') })); el.appendChild(shape(p.kinds[k], true)); el.appendChild(h('span', { text: '?' })); }
      });
    }
    return (async function () {
      var f = ui.frame(ctx.el, {});
      f.stage.appendChild(legend(true));
      await ctx.wait(1500);
      ui.clear(f.stage);
      f.top.appendChild(legend(false));
      var holder = h('div.att-holder.att-two', { dir: 'ltr' });
      f.stage.appendChild(holder);
      await ctx.wait(400);
      for (var i = 0; i < p.ev.length; i++) {
        ui.clear(holder);
        p.ev[i].forEach(function (x) { holder.appendChild(shape(x < K ? p.kinds[x] : p.dis, true)); });
        await ctx.wait(Math.round(p.rate * 0.68));
        ui.clear(holder);
        await ctx.wait(Math.round(p.rate * 0.32));
      }
      var score = 0, ms = 0;
      for (var k = 0; k < K; k++) {
        var r = await ask(k);
        var off = Math.abs(parseInt(r.input, 10) - p.counts[k]);
        score += r.ok ? 1 : off === 1 ? 0.5 : 0;      // one out is half right
        ms += r.ms;
      }
      return { score: score / K, ms: ms / K };
    })();
  };

  // ═══ SPEED ═════════════════════════════════════════════════════════════

  // ── Number grids ───────────────────────────────────────────────────────
  MR.ask['att-grid'] = function (ctx, p) {
    var n = p.labels.length, next = 0, errors = 0, done = false, found = {}, limit = A.gridLimit(n);
    var q = p.mode === 'reverse' ? t('Highest to lowest') : p.mode === 'alt' ? t('1, A, 2, B and so on') : t('Lowest to highest');
    var f = ui.frame(ctx.el, { q: q, note: '0 / ' + n });
    f.q.classList.add('att-q');
    return ctx.until(function (resolve) {
      var board = ui.tiles({ cols: p.cols, n: n, cls: n > 16 ? 'tight' : null, label: function (i) { return p.labels[i]; }, onTap: tap });
      board.el.classList.add('att-grid');
      f.stage.appendChild(board.el);
      var t0 = ctx.now();
      onPaint(ctx, function () { if (!next && !errors) t0 = ctx.now(); });
      function finish(aborted) {
        if (done) return;
        done = true; board.lock();
        var ms = (ctx.now() - t0) / Math.max(1, next);
        ctx.feedback(!aborted && errors === 0);
        if (aborted) f.note.textContent = t('Too many wrong taps');
        ctx.wait(aborted ? 900 : 350).then(function () {
          resolve(aborted ? { score: 0 } : { score: Math.max(0, 1 - A.gridPenalty(n) * errors), ms: ms });
        }, function () {});
      }
      function tap(i, el) {
        if (done || found[i]) return;
        if (i === p.seq[next]) {
          found[i] = 1; next++;
          if (p.mark) el.classList.add('dim');
          else { el.classList.add('picked'); setTimeout(function () { el.classList.remove('picked'); }, 160); }
          MR.audio.play('tap');
          f.note.textContent = next + ' / ' + n;
          if (next === n) finish(false);
        } else {
          errors++;
          el.classList.add('wrong'); MR.audio.play('bad'); MR.audio.buzz(30);
          setTimeout(function () { el.classList.remove('wrong'); }, 260);
          if (errors >= limit) finish(true);
        }
      }
      ctx.auto(function (mode) {
        var k;
        if (mode === 'wrong') { var w = p.seq[n - 1]; for (k = 0; k < limit; k++) tap(w, board.cells[w]); }
        else for (k = 0; k < n; k++) tap(p.seq[k], board.cells[p.seq[k]]);
      });
    });
  };

  // ── Visual search ──────────────────────────────────────────────────────
  function searchGlyph(p, i) {
    var el, d;
    if (p.fam === 'tilt') d = 'M50 14v72';
    else if (p.fam === 'lt') {
      // a bar across the top with a stem hanging from it: v% along the bar (50 makes a T, 0 an L)
      d = 'M22 24h56M' + (22 + 56 * p.v[i] / 100).toFixed(1) + ' 24v56';
    } else if (!p.v[i]) d = 'M50 20a30 30 0 1 0 .1 0z';
    else {
      // a ring with a gap of v degrees, centred at the top before rotation
      var a0 = (-90 + p.v[i] / 2) * Math.PI / 180, a1 = (270 - p.v[i] / 2) * Math.PI / 180;
      d = 'M' + (50 + 30 * Math.cos(a0)).toFixed(1) + ' ' + (50 + 30 * Math.sin(a0)).toFixed(1) +
        'A30 30 0 1 1 ' + (50 + 30 * Math.cos(a1)).toFixed(1) + ' ' + (50 + 30 * Math.sin(a1)).toFixed(1);
    }
    var s = pathIcon(d, 'att-sg', 11);
    el = s.firstChild;
    if (p.fam === 'gap') el.setAttribute('stroke-linecap', 'butt');
    el.setAttribute('transform', 'rotate(' + p.rot[i] + ' 50 50)');
    s.style.transform = 'translate(' + (p.jx[i] * 0.16).toFixed(1) + '%,' + (p.jy[i] * 0.16).toFixed(1) + '%)';
    return s;
  }
  MR.ask['att-search'] = function (ctx, p) {
    var n = p.rot.length, f = ui.frame(ctx.el, { q: t('Tap the odd one out') });
    f.q.classList.add('att-q');
    return ctx.until(function (resolve) {
      var done = false;
      var board = ui.tiles({ cols: p.cols, n: n, cls: 'tight', onTap: pick });
      board.el.classList.add('att-search');
      board.cells.forEach(function (c, i) { c.appendChild(searchGlyph(p, i)); });
      f.stage.appendChild(board.el);
      var t0 = ctx.now();
      onPaint(ctx, function () { if (!done) t0 = ctx.now(); });
      function pick(i) {
        if (done) return;
        done = true; board.lock();
        var ms = ctx.now() - t0, ok = i === p.target;
        ctx.feedback(ok);
        board.cells[p.target].classList.add('right');
        if (!ok) board.cells[i].classList.add('wrong');
        ctx.wait(ok ? 220 : 900).then(function () { resolve({ ok: ok, ms: ms }); }, function () {});
      }
      ctx.auto(function (mode) { pick(mode === 'wrong' ? (p.target + 1) % n : p.target); });
    });
  };

  // ── Symbol code ────────────────────────────────────────────────────────
  MR.registerEngine('att-code', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng), n = p.trials.length, k = p.k, correct = 0, times = [];
      var f = ui.frame(ctx.el, {});
      var table = h('div.att-codekey', { dir: 'ltr' });
      f.top.appendChild(table);
      var holder = h('div.att-holder.att-codeshow', { dir: 'ltr' });
      f.stage.appendChild(holder);
      var pad = h('div.att-pad3', { dir: 'ltr' }), btns = [], active = null, m = -1, key = null;
      for (var d = 0; d < k; d++) {
        (function (d) {
          var b = h('button.att-key', { type: 'button', text: String(d + 1) });
          press(b, function () { if (active) active(d); });
          btns.push(b); pad.appendChild(b);
        })(d);
      }
      f.foot.appendChild(pad);
      ctx.listen(doc, 'keydown', function (e) {
        var i = defKey(e.key, k);
        if (!e.repeat && i >= 0 && active) { e.preventDefault(); active(i); }
      });
      function drawKey() {
        ui.clear(table);
        key.forEach(function (gid, i) { table.appendChild(h('div.att-codecell', [glyph(gid), h('b', { text: String(i + 1) })])); });
      }
      function trial(sym) {
        return ctx.until(function (resolve) {
          var a = key.indexOf(p.keys[0][sym]);
          ui.clear(holder).appendChild(glyph(p.keys[0][sym], 'big'));
          var t0 = ctx.now(), done = false;
          onPaint(ctx, function () { if (!done) t0 = ctx.now(); });
          active = function (i) {
            if (done) return;
            done = true; active = null;
            var ms = ctx.now() - t0, ok = i === a;
            ctx.feedback(ok);
            btns[a].classList.add(ok ? 'right' : 'shown');
            if (!ok) btns[i].classList.add('wrong');
            ctx.wait(ok ? 110 : 600).then(function () {
              btns[a].classList.remove('right', 'shown'); btns[i].classList.remove('wrong');
              resolve({ ok: ok, ms: ms });
            }, function () {});
          };
          ctx.auto(function (mode) { if (active) active(mode === 'wrong' ? (a + 1) % k : a); });
        });
      }
      for (var i = 0; i < n; i++) {
        ctx.progress(i, n);
        var want = p.seg ? Math.floor(i / p.seg) : 0;
        if (want !== m) {
          m = want; key = p.keys[m];
          drawKey();
          if (i > 0) {
            ui.clear(holder).appendChild(h('div.cue', { text: t('New key') }));
            table.classList.add('att-fresh');
            await ctx.wait(1300);
            table.classList.remove('att-fresh');
          }
        }
        var r = await trial(p.trials[i]);
        if (r.ok) correct++;
        times.push(r.ms);
      }
      ctx.progress(n, n);
      return { correct: correct, total: n, times: times };
    }
  });

  // ── Wide view: centre + edge at a glance ───────────────────────────────
  // centre pairs get harder to tell apart: circle/square, triangle up/down, plus/cross, ring gap left/right
  var CENTRE = [
    ['M50 16a34 34 0 1 0 .1 0z', 'M18 18h64v64H18z'],
    ['M50 16 88 82H12z', 'M50 84 88 18H12z'],
    ['M50 14v72M14 50h72', 'M24 24l52 52M76 24 24 76'],
    ['M38.5 22.3A30 30 0 1 1 38.5 77.7', 'M61.5 22.3A30 30 0 1 0 61.5 77.7']
  ];
  function centre(pair, which, cls) { return pathIcon(CENTRE[pair][which], 'att-centre' + (cls ? ' ' + cls : ''), 11); }
  function at(el, x, y) { el.style.left = (x * 100) + '%'; el.style.top = (y * 100) + '%'; return el; }

  MR.ask['att-wide'] = function (ctx, p) {
    var st = ctx.opt._wide || (ctx.opt._wide = { mult: 1, run: 0 });
    var flash = Math.round(p.base * st.mult);
    var f = ui.frame(ctx.el, { q: t('Keep your eyes on the centre') });
    f.q.classList.add('att-q');
    var foot = h('div.att-widefoot', { dir: 'ltr' });
    f.foot.appendChild(foot);
    var arena = h('div.att-arena', { dir: 'ltr' });
    f.stage.appendChild(arena);
    fitSquare(arena, f.stage, 380);
    arena.appendChild(at(h('div.att-fix.abs', { text: '+' }), 0.5, 0.5));

    function pickCentre() {
      return ctx.until(function (resolve) {
        var done = false, btns = [0, 1].map(function (i) {
          var b = h('button.att-key', { type: 'button' }, [centre(p.pair, i)]);
          press(b, function () { choose(i); });
          foot.appendChild(b);
          return b;
        });
        function choose(i) { if (done) return; done = true; off(); btns.forEach(function (b) { b.disabled = true; }); btns[i].classList.add('picked'); resolve(i); }
        var off = ctx.listen(doc, 'keydown', function (e) { var i = defKey(e.key, 2); if (i >= 0) { e.preventDefault(); choose(i); } });
        ctx.auto(function (mode) { choose(mode === 'wrong' ? 1 - p.c : p.c); });
      });
    }
    var spots = [];
    function pickSpot() {
      return ctx.until(function (resolve) {
        var done = false;
        for (var i = 0; i < p.npos; i++) {
          (function (i) {
            var xy = A.widePos(i), b = at(h('button.att-spot', { type: 'button', 'aria-label': t('Position {n}', { n: i + 1 }) }), xy[0], xy[1]);
            press(b, function () { choose(i); });
            arena.appendChild(b); spots.push(b);
          })(i);
        }
        function choose(i) { if (done) return; done = true; spots.forEach(function (b) { b.disabled = true; }); resolve(i); }
        ctx.auto(function (mode) { choose(mode === 'wrong' ? (p.pos + 1) % p.npos : p.pos); });
      });
    }
    return (async function () {
      await ctx.wait(750);
      // the flash
      ui.clear(arena);
      arena.appendChild(at(centre(p.pair, p.c, 'abs'), 0.5, 0.5));
      var xy = A.widePos(p.pos);
      arena.appendChild(at(h('div.att-target'), xy[0], xy[1]));
      for (var i = 0; i < p.dis.length; i += 2) arena.appendChild(at(h('div.att-clutter'), p.dis[i] / 100, p.dis[i + 1] / 100));
      await shown(ctx, flash);
      // the mask wipes the after-image
      ui.clear(arena);
      var mask = ui.svg('svg', { viewBox: '0 0 100 100', class: 'att-mask', 'aria-hidden': 'true' });
      for (var j = 0; j < 70; j++) {
        var mx = ctx.rng.int(2, 98), my = ctx.rng.int(2, 98), ma = ctx.rng.next() * Math.PI, ml = ctx.rng.int(3, 8);
        mask.appendChild(ui.svg('line', { x1: mx - ml * Math.cos(ma), y1: my - ml * Math.sin(ma), x2: mx + ml * Math.cos(ma), y2: my + ml * Math.sin(ma) }));
      }
      arena.appendChild(mask);
      await ctx.wait(260);
      ui.clear(arena);
      f.q.textContent = t('Which shape was in the centre?');
      var c = await pickCentre();
      f.q.textContent = t('Where was the dot?');
      var loc = await pickSpot();
      var ok = c === p.c && loc === p.pos;
      ctx.feedback(ok);
      spots[p.pos].classList.add('right');
      if (loc !== p.pos) spots[loc].classList.add('wrong');
      arena.appendChild(at(centre(p.pair, p.c, 'abs' + (c === p.c ? ' good' : ' bad')), 0.5, 0.5));
      // ease off after a miss, tighten back after two in a row
      if (!ok) { st.mult = Math.min(2.5, st.mult * 1.5); st.run = 0; }
      else if (++st.run >= 2 && st.mult > 1) { st.mult = Math.max(1, st.mult / 1.5); st.run = 0; }
      await ctx.wait(ok ? 350 : 1100);
      return { ok: ok };
    })();
  };

  // ── Reaction time ──────────────────────────────────────────────────────
  MR.ask['att-react'] = function (ctx, p) {
    var f = ui.frame(ctx.el, {
      q: p.alts === 1 ? t('Tap when it lights up') : t('Tap the pad that lights up'),
      note: ctx.level >= 9 ? t('Ring: no tap. Diamond: opposite side.') : (ctx.level >= 4 || ctx.level === 2) ? t('Hollow ring: do not tap') : null
    });
    f.q.classList.add('att-q');
    var row = h('div.att-pads.n' + p.alts, { dir: 'ltr' }), pads = [];
    for (var i = 0; i < p.alts; i++) { var b = h('button.att-pad', { type: 'button' }); pads.push(b); row.appendChild(b); }
    f.stage.appendChild(row);
    var info = h('div.att-rt', { dir: 'ltr' });
    f.foot.appendChild(info);
    return ctx.until(function (resolve) {
      var live = false, t0 = 0, done = false, stopFore = null, stopDead = null;
      function end(ok, ms, text) {
        if (done) return;
        done = true; off();
        if (stopFore) stopFore();
        if (stopDead) stopDead();
        ctx.feedback(ok);
        info.textContent = text; info.className = 'att-rt ' + (ok ? 'good' : 'bad');
        pads.forEach(function (b) { b.disabled = true; });
        ctx.wait(ok ? 600 : 950).then(function () { resolve(ok && ms != null ? { ok: true, ms: ms } : { ok: ok }); }, function () {});
      }
      function hit(i) {
        if (done) return;
        if (!live) return end(false, null, t('Too soon'));
        var ms = ctx.now() - t0;
        if (p.kind === 'catch') { pads[i].classList.add('wrong'); return end(false, null, t('That was a ring: no tap')); }
        if (i !== p.a) { pads[i].classList.add('wrong'); pads[p.a].classList.add('shown'); return end(false, null, t('Wrong pad')); }
        pads[i].classList.add('right');
        end(true, ms, Math.round(ms) + ' ms');
      }
      pads.forEach(function (b, i) { press(b, function () { hit(i); }); });
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.repeat) return;
        var i = p.alts === 1 ? (e.key === ' ' || e.key === 'Enter' ? 0 : -1) : defKey(e.key, p.alts);
        if (i >= 0) { e.preventDefault(); hit(i); }
      });
      stopFore = later(ctx, p.fore, function () {
        if (done) return;
        var pad = pads[p.pos];
        pad.classList.add('lit');
        pad.appendChild(p.kind === 'catch' ? shape(0, false) : p.kind === 'anti' ? shape(3, true) : shape(0, true));
        live = true; t0 = ctx.now();
        onPaint(ctx, function () { if (!done) t0 = ctx.now(); });
        stopDead = later(ctx, p.kind === 'catch' ? Math.max(750, p.deadline) : p.deadline, function () {
          if (p.kind === 'catch') return end(true, null, t('Good: no tap'));
          pads[p.a].classList.add('shown');
          end(false, null, t('Too slow'));
        });
        ctx.auto(function (mode) {
          if (mode === 'wrong') { if (p.kind === 'catch') hit(p.pos); else if (p.alts > 1) hit((p.a + 1) % p.alts); }
          else if (p.kind !== 'catch') hit(p.a);
        });
      });
    });
  };

  // ── Multiple-object tracking ───────────────────────────────────────────
  MR.ask['att-track'] = function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Remember the lit dots') });
    f.q.classList.add('att-q');
    var check = h('button.btn.primary.big.att-hide', { type: 'button', text: t('Check'), disabled: true });
    f.foot.appendChild(check);
    var arena = h('div.att-arena.att-field', { dir: 'ltr' });
    f.stage.appendChild(arena);
    var S = fitSquare(arena, f.stage, 400), sim = A.trackSim(p), dots = [], size = Math.round(2 * p.rad * S);
    for (var i = 0; i < p.n; i++) {
      var d = h('button.att-dot', { type: 'button', disabled: true });
      d.style.width = d.style.height = size + 'px'; d.style.margin = (-size / 2) + 'px';
      arena.appendChild(d); dots.push(d);
    }
    function place() {
      for (var i = 0; i < p.n; i++) dots[i].style.transform = 'translate(' + (sim.x[i] * S).toFixed(1) + 'px,' + (sim.y[i] * S).toFixed(1) + 'px)';
    }
    place();
    function move() {
      return ctx.until(function (resolve) {
        var start = 0, id = 0, fin = false;
        function tick(now) {
          if (fin) return;
          if (!start) start = now;
          var want = Math.min(sim.total, Math.floor((now - start) / 1000 * 60 * speed())), budget = 900;
          while (sim.steps() < want && budget-- > 0) sim.step();
          place();
          if (sim.steps() >= sim.total) { fin = true; return resolve(); }
          id = raf(tick);
        }
        id = raf(tick);
        ctx.cleanup(function () { fin = true; caf(id); });
      });
    }
    function choose() {
      return ctx.until(function (resolve) {
        var picked = {}, count = 0, done = false;
        function toggle(i) {
          if (done) return;
          if (picked[i]) { delete picked[i]; count--; dots[i].classList.remove('picked'); }
          else if (count < p.k) { picked[i] = 1; count++; dots[i].classList.add('picked'); MR.audio.play('tap'); }
          check.disabled = count !== p.k;
        }
        function submit() { if (done || count !== p.k) return; done = true; off(); check.disabled = true; resolve(picked); }
        dots.forEach(function (d, i) { d.disabled = false; press(d, function () { toggle(i); }); });
        check.classList.remove('att-hide');
        check.addEventListener('click', submit);
        var off = ctx.listen(doc, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        ctx.auto(function (mode) {
          for (var i = 0; i < p.k; i++) toggle(mode === 'wrong' ? p.k + i : i);
          submit();
        });
      });
    }
    return (async function () {
      var i, hits = 0;
      for (i = 0; i < p.k; i++) dots[i].classList.add('lit');
      await ctx.wait(1700);
      for (i = 0; i < p.k; i++) dots[i].classList.remove('lit');
      f.q.textContent = t('Keep following them');
      await ctx.wait(300);
      await move();
      f.q.textContent = t('Tap the {k} dots that were lit', { k: p.k });
      var picked = await choose();
      for (i = 0; i < p.n; i++) {
        dots[i].disabled = true;
        if (i < p.k) { dots[i].classList.add('lit'); if (picked[i]) hits++; }
        if (picked[i]) dots[i].classList.add(i < p.k ? 'right' : 'wrong');
      }
      ctx.feedback(hits === p.k);
      await ctx.wait(hits === p.k ? 600 : 1400);
      return { score: hits / p.k };
    })();
  };
})(window);
