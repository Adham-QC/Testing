/* MindReps — memory screens: how each memory exercise is shown and answered.
 * Problems come from js/skills/memory.js (pure generators); the scoring rules
 * live there too, on MR.mem, so they can be tested without a browser.
 *
 * Every screen follows the same shape: show something, take it away, ask for
 * it back, then show what was right. All delays go through ctx.wait so the
 * test harness can fast-forward, and every input has an autoplay hook. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, t = MR.t, doc = g.document;
  var D = MR.memdata, M = MR.mem;

  function nop() {}
  function chunked(s, k) { var out = []; for (var i = 0; i < s.length; i += k) out.push(s.slice(i, i + k)); return out; }
  // a round of one long item shows its own steps in the progress bar
  function step(ctx, i, n) { if (ctx.round.n === 1) ctx.progress(i, n); }

  // instant on touch, still works with a keyboard or a screen reader
  function onPress(el, fn) {
    var fired = false;
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); fired = true; if (!el.disabled) fn(); });
    el.addEventListener('click', function () { if (!fired && !el.disabled) fn(); fired = false; });
  }

  // ── Drawing ────────────────────────────────────────────────────────────
  var COLOUR_NAMES = ['red', 'blue', 'green', 'yellow', 'purple', 'plain'];
  // a coloured shape; code = shape * nColors + colour
  function sym(code) {
    var s = Math.floor(code / D.nColors), c = code % D.nColors;
    return ui.svg('svg', { viewBox: '0 0 24 24', 'class': 'mem-sym mem-c' + c, role: 'img', 'aria-label': t(COLOUR_NAMES[c]) + ' ' + t(D.shapeNames[s]) },
      [ui.svg('path', { d: D.shapes[s], 'fill-rule': 'evenodd' })]);
  }

  var SKIN = ['#f7dcc4', '#ecbf98', '#cf9668', '#a06a3f', '#6f4528'];
  var HAIR = ['#1f1b18', '#6a4423', '#dcb85e', '#b9532a', '#a9aab0'];
  var TOPS = ['#3b6fd4', '#d1503f', '#2f9e6b', '#e0a11b', '#8a55d6', '#4a5568'];
  var INK = '#2a1d16';
  var HAIR_FRONT = {
    1: 'M26 60c-3-29 12-44 34-44s37 15 34 44c-3-13-9-22-16-25-10 4-26 4-36 0-7 3-13 12-16 25z',
    2: 'M26 60c-3-29 12-44 34-44s37 15 34 44c-2-10-6-17-11-21-16 3-34-1-44-9-7 6-11 16-13 30z',
    3: 'M26 62c-3-30 12-46 34-46s37 16 34 46c-4-14-14-24-34-28-20 4-30 14-34 28z',
    5: 'M26 60c-3-29 12-44 34-44s37 15 34 44c-3-13-9-22-16-25-10 4-26 4-36 0-7 3-13 12-16 25z',
    6: 'M27 54c0-24 13-38 33-38s33 14 33 38c-20-8-46-8-66 0z'
  };
  var CURLS = [[30, 46, 11], [37, 31, 12], [49, 22, 12], [62, 19, 12], [75, 23, 12], [85, 33, 12], [91, 47, 11], [27, 58, 8], [94, 59, 8]];
  var MOUTHS = ['M50 84q10 8 20 0', null, 'M52 86h16', 'M52 87q9 2 16-4'];
  var BROWS = [['M40 51h12', 'M68 51h12'], ['M40 53q6-6 12 0', 'M68 53q6-6 12 0'], ['M40 49l12 4', 'M80 49l-12 4']];

  // A face from a bundle of small numbers (see makeFace in the skills file).
  function face(fc) {
    var S = ui.svg, skin = SKIN[fc.skin], hair = HAIR[fc.hairCol], kids = [];
    function add(tag, a) { kids.push(S(tag, a)); }
    function line(d, w, op) {
      add('path', { d: d, fill: 'none', stroke: INK, 'stroke-width': w || 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    }
    // hair that falls behind the head
    if (fc.hair === 3) add('path', { d: 'M21 112V58c0-27 16-42 39-42s39 15 39 42v54z', fill: hair });
    if (fc.hair === 6) add('path', { d: 'M22 90V58c0-27 16-42 38-42s38 15 38 42v32z', fill: hair });
    // shoulders, neck, ears
    add('path', { d: 'M12 140c0-21 20-31 48-31s48 10 48 31z', fill: TOPS[fc.top] });
    add('path', { d: 'M49 92h22v20c-6 6-16 6-22 0z', fill: skin });
    add('path', { d: 'M49 102c7 5 15 5 22 0V92H49z', fill: '#000', opacity: 0.13 });
    add('circle', { cx: 25.5, cy: 66, r: 7, fill: skin });
    add('circle', { cx: 94.5, cy: 66, r: 7, fill: skin });
    if (fc.extra === 1) {
      add('circle', { cx: 24, cy: 77, r: 3.4, fill: '#e2b53c' });
      add('circle', { cx: 96, cy: 77, r: 3.4, fill: '#e2b53c' });
    }
    // head
    if (fc.shape === 0) add('ellipse', { cx: 60, cy: 62, rx: 33, ry: 40, fill: skin });
    else if (fc.shape === 1) add('ellipse', { cx: 60, cy: 64, rx: 36.5, ry: 37.5, fill: skin });
    else add('rect', { x: 27.5, y: 23, width: 65, height: 79, rx: 27, fill: skin });
    // beard goes under the mouth, moustache above it
    if (fc.beard === 1) {
      add('path', { d: 'M27 64c1 28 14 42 33 42s32-14 33-42c-4 9-9 13-15 13-5-4-31-4-36 0-6 0-11-4-15-13z', fill: hair });
      add('ellipse', { cx: 60, cy: 86, rx: 11, ry: 6, fill: skin });
    }
    if (fc.beard === 2) add('path', { d: 'M45 80c4-6 11-6 15-2 4-4 11-4 15 2-5 3-11 3-15 0-4 3-10 3-15 0z', fill: hair });
    if (fc.extra === 3) {
      [[37, 73], [41, 76.5], [34, 77], [79, 73], [83, 76.5], [86, 77]].forEach(function (d) {
        add('circle', { cx: d[0], cy: d[1], r: 1.3, fill: INK, opacity: 0.45 });
      });
    }
    // eyes, brows, nose, mouth
    [46, 74].forEach(function (x) {
      if (fc.eyes === 0) add('circle', { cx: x, cy: 62, r: 3.2, fill: INK });
      else if (fc.eyes === 1) { add('ellipse', { cx: x, cy: 62, rx: 6, ry: 5, fill: '#fff' }); add('circle', { cx: x, cy: 62, r: 2.9, fill: INK }); }
      else line('M' + (x - 5) + ' 63q5-5 10 0');
    });
    BROWS[fc.brow].forEach(function (d) { line(d, 2.6); });
    line('M60 64v9h-4', 2, 0.5);
    if (fc.mouth === 1) add('path', { d: 'M49 83q11 13 22 0z', fill: '#7a2c2c', stroke: INK, 'stroke-width': 1.6, 'stroke-linejoin': 'round' });
    else line(MOUTHS[fc.mouth]);
    // hair on top
    if (fc.hair === 4) CURLS.forEach(function (c) { add('circle', { cx: c[0], cy: c[1], r: c[2], fill: hair }); });
    else if (HAIR_FRONT[fc.hair]) add('path', { d: HAIR_FRONT[fc.hair], fill: hair });
    if (fc.hair === 5) add('circle', { cx: 60, cy: 12, r: 11, fill: hair });
    if (fc.glasses) {
      [46, 74].forEach(function (x) {
        if (fc.glasses === 1) add('circle', { cx: x, cy: 62, r: 9.5, fill: 'rgba(255,255,255,.2)', stroke: INK, 'stroke-width': 2.2 });
        else add('rect', { x: x - 10, y: 54, width: 20, height: 15, rx: 3, fill: 'rgba(255,255,255,.2)', stroke: INK, 'stroke-width': 2.2 });
      });
      line(fc.glasses === 1 ? 'M55.5 62h9' : 'M56 61h8', 2.2);
    }
    if (fc.extra === 2) {
      var hat = TOPS[(fc.top + 2) % TOPS.length];
      add('path', { d: 'M24 44c0-19 15-31 36-31s36 12 36 31z', fill: hat });
      add('path', { d: 'M21 39h78v10H21z', fill: hat });
      add('path', { d: 'M21 39h78v10H21z', fill: '#000', opacity: 0.22 });
    }
    return S('svg', { viewBox: '0 0 120 140', 'class': 'mem-face', role: 'img', 'aria-label': t('A face') }, kids);
  }
  M.drawFace = face;
  M.drawSymbol = sym;

  // ── Shared pieces ──────────────────────────────────────────────────────
  // Show things one after another in a stage.
  async function series(ctx, stage, items, render, showMs, gapMs, each) {
    for (var i = 0; i < items.length; i++) {
      if (each) each(i);
      ui.clear(stage).appendChild(render(items[i], i));
      await ctx.wait(showMs);
      ui.clear(stage);
      await ctx.wait(gapMs == null ? 200 : gapMs);
    }
  }

  // digits in groups, with the ones that did not match marked
  function digitRow(el, digits, got, chunk) {
    for (var i = 0; i < digits.length; i += chunk) {
      var grp = h('span.mem-chunk');
      for (var j = i; j < Math.min(i + chunk, digits.length); j++) grp.appendChild(h('span.mem-a' + (got && !got[j] ? '.miss' : ''), { text: String(digits[j]) }));
      el.appendChild(grp);
    }
    return el;
  }
  // The right answer, with whatever was missed marked.
  function answerRow(mode, target, got, chunk) {
    var row = h('div.mem-answer.' + mode + (target.length > 36 ? '.huge' : ''), { dir: mode === 'words' ? null : 'ltr' });
    if (mode === 'digits') return digitRow(row, target, got, chunk || 3);
    target.forEach(function (x, i) {
      row.appendChild(h('span.mem-a' + (got && !got[i] ? '.miss' : ''), [mode === 'shapes' ? sym(x) : String(x)]));
    });
    return row;
  }

  // A digit that cannot be part of the answer, repeated (autoplay "wrong").
  function wrongDigits(target) {
    var count = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], best = 0, i;
    for (i = 0; i < target.length; i++) count[+target.charAt(i)]++;
    for (i = 1; i < 10; i++) if (count[i] < count[best]) best = i;
    return new Array(target.length + 1).join(String(best));
  }
  function wrongPicks(pool, target) {
    var spare = pool.filter(function (v) { return target.indexOf(v) < 0; });
    return spare.length ? spare.slice(0, target.length) : target.slice().reverse();
  }

  // A digit display plus the number pad. Resolves { input, ms, box, pad } on OK.
  function digitEntry(ctx, f, o) {
    var input = '', box = h('div.mem-entry.empty', { dir: 'ltr', 'aria-live': 'polite' }), t0 = ctx.now();
    function paint() {
      ui.clear(box);
      box.classList.toggle('empty', !input);
      box.classList.toggle('long', input.length > 12);
      box.classList.toggle('huge', input.length > 36);
      chunked(input, o.chunk).forEach(function (c) { box.appendChild(h('span.mem-chunk', { text: c })); });
      box.appendChild(h('span.mem-caret'));
    }
    f.stage.appendChild(box);
    return ctx.until(function (resolve) {
      var done = false;
      function press(k) {
        if (done) return;
        if (k === 'ok') {
          if (!input) return;
          done = true; off(); pad.classList.add('off');
          return resolve({ input: input, ms: ctx.now() - t0, box: box, pad: pad });
        }
        if (k === 'del') input = input.slice(0, -1);
        else if (input.length < o.max) input += k;
        MR.audio.play('tap'); paint();
      }
      var pad = ui.numpad([], press);
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key.length === 1 && e.key >= '0' && e.key <= '9') press(e.key);
        else if (e.key === 'Enter') { e.preventDefault(); press('ok'); }
        else if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
      });
      f.foot.appendChild(pad);
      paint();
      ctx.auto(function (mode) { input = o.auto(mode); paint(); press('ok'); });
    });
  }
  // after scoring: every typed digit, the wrong ones marked
  function markEntry(box, input, got, chunk) {
    box.classList.remove('empty');
    digitRow(ui.clear(box), input.split(''), got, chunk);
  }

  // Tap things from a pool in the order they came. Resolves { picks, ms, slots }.
  //   o: { mode, pool:[values], len, render(value) -> node or string, auto(mode) -> [values] }
  function picker(ctx, f, o) {
    var picks = [], t0 = ctx.now(), ltr = o.mode === 'words' ? null : 'ltr';
    var slots = h('div.mem-slots.' + o.mode, { dir: ltr }), pool = h('div.mem-pool.' + o.mode, { dir: ltr });
    var undo = h('button.btn.ghost', { type: 'button', text: t('Undo') });
    var ok = h('button.btn.primary', { type: 'button', text: t('Done') });
    f.stage.appendChild(slots); f.stage.appendChild(pool);
    f.foot.appendChild(h('div.btn-row', [undo, ok]));
    return ctx.until(function (resolve) {
      var done = false;
      var btns = o.pool.map(function (v, i) {
        var b = h('button.mem-pick', { type: 'button' }, [o.render(v)]);
        onPress(b, function () { add(i); });
        pool.appendChild(b);
        return b;
      });
      function paint() {
        ui.clear(slots);
        var show = o.mode === 'words' ? picks.length : o.len;
        for (var k = 0; k < show; k++) {
          slots.appendChild(h('span.mem-slot' + (k < picks.length ? '.full' : ''), k < picks.length ? [o.render(o.pool[picks[k]])] : null));
        }
        btns.forEach(function (b, i) { var used = picks.indexOf(i) >= 0; b.disabled = used || done; b.classList.toggle('used', used); });
        undo.disabled = !picks.length || done; ok.disabled = !picks.length || done;
        f.note.textContent = picks.length + ' / ' + o.len;
      }
      function add(i) {
        if (done || picks.length >= o.len || picks.indexOf(i) >= 0) return;
        picks.push(i); MR.audio.play('tap'); paint();
      }
      function finish() {
        if (done || !picks.length) return;
        done = true; paint();
        resolve({ picks: picks.map(function (i) { return o.pool[i]; }), ms: ctx.now() - t0, slots: slots });
      }
      onPress(undo, function () { if (!done) { picks.pop(); paint(); } });
      onPress(ok, finish);
      paint();
      ctx.auto(function (mode) {
        o.auto(mode).forEach(function (v) {
          for (var i = 0; i < o.pool.length; i++) if (o.pool[i] === v && picks.indexOf(i) < 0) { add(i); break; }
        });
        finish();
      });
    });
  }
  function markSlots(slots, got) {
    for (var i = 0; i < slots.children.length; i++) {
      if (slots.children[i].classList.contains('full')) slots.children[i].classList.add(got[i] ? 'right' : 'wrong');
    }
  }

  // "Was it on the list?" for a run of words. Resolves the tallies.
  async function recognise(ctx, tests, o) {
    var hits = 0, fa = 0, olds = 0, news = 0, right = 0, times = [];
    for (var i = 0; i < tests.length; i++) {
      if (o.progress) step(ctx, i, tests.length);
      var x = tests[i];
      var r = await MR.ask.choice(ctx, { q: x.w, note: o.note || 'Was it on the list?', options: [t('Yes'), t('No')], a: x.old ? 0 : 1 },
        { layout: 'row', quick: true });
      if (x.old) { olds++; if (r.ok) hits++; } else { news++; if (!r.ok) fa++; }
      if (r.ok) right++;
      times.push(r.ms);
    }
    return { score: M.detect(hits, olds, fa, news), right: right, total: tests.length, times: times, ms: MR.m.median(times) };
  }

  // Words one at a time, with a running count.
  async function studyWords(ctx, words, showMs, q) {
    var f = ui.frame(ctx.el, { q: q || t('Read and remember') });
    await series(ctx, f.stage, words, function (w) { return h('div.mem-show.word', { text: w }); }, showMs, 200, function (i) {
      f.note.textContent = (i + 1) + ' / ' + words.length;
      step(ctx, i, words.length);
    });
  }

  // A whole list on one screen with a button to move on.
  function listScreen(ctx, words, o) {
    var f = ui.frame(ctx.el, { q: o.q, note: o.note });
    f.stage.appendChild(h('div.mem-list' + (words.length > 10 ? '.two' : ''), words.map(function (w) { return h('span', { text: w }); })));
    return ctx.until(function (resolve) {
      var done = false;
      function go() { if (done) return; done = true; resolve(); }
      f.foot.appendChild(h('button.btn.primary.big', { type: 'button', text: o.btn, on: { click: go } }));
      ctx.auto(go);
    });
  }

  // ── Span: digits, letters, words, shapes ───────────────────────────────
  var SPAN_Q = {
    digits: { fwd: 'Type the digits in the same order', back: 'Type the digits backwards', sort: 'Type the digits from smallest to largest' },
    letters: { fwd: 'Tap the letters in the same order' },
    words: { fwd: 'Tap the words in the order they came' },
    shapes: { fwd: 'Tap the shapes in the order they came' }
  };
  var SPAN_HINT = { back: 'You will give them back in reverse', sort: 'You will give them back sorted' };

  function spanItem(mode, x) {
    if (mode === 'shapes') return h('div.mem-show.shape', [sym(x)]);
    if (mode === 'words') return h('div.mem-show.word', { text: x });
    return h('div.big-show', { dir: 'ltr', text: String(x) });
  }

  MR.ask['mem-span'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Remember'), note: SPAN_HINT[p.order] ? t(SPAN_HINT[p.order]) : '' });
    await ctx.wait(450);
    await series(ctx, f.stage, p.items, function (x) { return spanItem(p.mode, x); }, p.showMs, p.gapMs);
    f.q.textContent = t(SPAN_Q[p.mode][p.order]);
    f.note.textContent = '';
    var r, given;
    if (p.mode === 'digits') {
      var want = p.target.join('');
      r = await digitEntry(ctx, f, { max: want.length + 3, chunk: 3, auto: function (mode) { return mode === 'wrong' ? wrongDigits(want) : want; } });
      given = r.input.split('');
    } else {
      r = await picker(ctx, f, {
        mode: p.mode, pool: p.pool, len: p.target.length,
        render: function (v) { return p.mode === 'shapes' ? sym(v) : String(v); },
        auto: function (mode) { return mode === 'wrong' ? wrongPicks(p.pool, p.target) : p.target; }
      });
      given = r.picks;
    }
    var m = M.match(given, p.target), ok = m.score === 1;
    ctx.feedback(ok);
    if (r.box) { r.box.classList.add(ok ? 'good' : 'bad'); if (!ok) markEntry(r.box, r.input, m.inInput, 3); }
    if (r.slots) markSlots(r.slots, m.inInput);
    if (ok) await ctx.wait(350);
    else {
      ui.clear(f.foot);
      if (p.mode !== 'digits') f.stage.removeChild(f.stage.lastChild);     // the pool makes room for the answer
      await MR.ask.verdict(ctx, f.foot, false, { answer: answerRow(p.mode, p.target, m.inTarget, 3) });
    }
    return { score: m.score, ms: r.ms };
  };

  // ── Block tapping ──────────────────────────────────────────────────────
  MR.ask['mem-corsi'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Watch'), note: t(p.back ? 'Then tap them in reverse order' : 'Then tap them in the same order') });
    var tapFn = null, n = p.target.length;
    var board = ui.tiles({ cols: p.cols, n: p.cells, cls: p.cols >= 5 ? 'tight' : '', onTap: function (i) { if (tapFn) tapFn(i); } });
    board.lock(true);
    f.stage.appendChild(board.el);
    await ctx.wait(500);
    for (var i = 0; i < p.seq.length; i++) {
      board.cells[p.seq[i]].classList.add('on');
      await ctx.wait(p.showMs);
      board.cells[p.seq[i]].classList.remove('on');
      await ctx.wait(p.gapMs);
    }
    f.q.textContent = t(p.back ? 'Tap them in reverse order' : 'Tap them in the same order');
    f.note.textContent = '0 / ' + n;
    board.lock(false);
    var t0 = ctx.now(), taps = [];
    var ms = await ctx.until(function (resolve) {
      tapFn = function (i) {
        if (taps.length >= n) return;
        taps.push(i);
        MR.audio.play('tap');
        var c = board.cells[i];
        c.classList.add('picked');
        ctx.wait(160).then(function () { c.classList.remove('picked'); }, nop);
        f.note.textContent = taps.length + ' / ' + n;
        if (taps.length === n) resolve(ctx.now() - t0);
      };
      ctx.auto(function (mode) { (mode === 'wrong' ? p.target.slice().reverse() : p.target).forEach(function (i) { tapFn(i); }); });
    });
    tapFn = null;
    board.lock(true);
    var m = M.match(taps, p.target), ok = m.score === 1;
    ctx.feedback(ok);
    board.cells.forEach(function (c) { c.classList.remove('picked'); });
    p.target.forEach(function (cell, k) {
      var c = board.cells[cell];
      c.classList.add(m.inTarget[k] ? 'right' : 'wrong');
      if (!ok) c.textContent = String(k + 1);
    });
    if (ok) await ctx.wait(350);
    else await MR.ask.verdict(ctx, f.foot, false, { label: 'The right order' });
    return { score: m.score, ms: ms };
  };

  // ── Pattern grid ───────────────────────────────────────────────────────
  MR.ask['mem-pattern'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Remember the pattern') });
    var total = p.cols * p.rows, k = p.cells.length, want = {}, tapFn = null;
    p.cells.forEach(function (c) { want[c] = 1; });
    var board = ui.tiles({ cols: p.cols, n: total, cls: p.cols >= 5 ? 'tight' : '', onTap: function (i) { if (tapFn) tapFn(i); } });
    board.lock(true);
    f.stage.appendChild(board.el);
    await ctx.wait(400);
    p.cells.forEach(function (c) { board.cells[c].classList.add('on'); });
    await ctx.wait(p.showMs);
    p.cells.forEach(function (c) { board.cells[c].classList.remove('on'); });
    await ctx.wait(350);
    f.q.textContent = t('Tap the squares that were lit');
    f.note.textContent = '0 / ' + k;
    board.lock(false);
    var t0 = ctx.now(), picked = {}, count = 0, good = 0;
    var ms = await ctx.until(function (resolve) {
      tapFn = function (i) {
        if (picked[i] || count >= k) return;
        picked[i] = 1; count++;
        if (want[i]) { good++; MR.audio.play('tap'); }
        board.cells[i].classList.add(want[i] ? 'right' : 'wrong');
        board.cells[i].disabled = true;
        f.note.textContent = count + ' / ' + k;
        if (count === k) resolve(ctx.now() - t0);
      };
      ctx.auto(function (mode) {
        var list = p.cells;
        if (mode === 'wrong') { list = []; for (var i = 0; i < total && list.length < k; i++) if (!want[i]) list.push(i); }
        list.forEach(function (i) { tapFn(i); });
      });
    });
    tapFn = null;
    board.lock(true);
    var ok = good === k;
    ctx.feedback(ok);
    if (ok) await ctx.wait(350);
    else {
      p.cells.forEach(function (c) { if (!picked[c]) board.cells[c].classList.add('on'); });
      await MR.ask.verdict(ctx, f.foot, false, { label: 'The squares you missed are lit' });
    }
    return { score: good / k, ms: ms };
  };

  // ── N-back: a whole round is one stream ────────────────────────────────
  var NB_NOTE = {
    pos: ['Match: the square is where it was one step ago', 'Match: the square is where it was {n} steps ago'],
    letter: ['Match: the same letter as one step ago', 'Match: the same letter as {n} steps ago'],
    dual: ['Compare each one with one step ago', 'Compare each one with {n} steps ago']
  };
  MR.registerEngine('mem-nback', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng), T = p.N + p.S, dual = p.kind === 'dual';
      var f = ui.frame(ctx.el, { q: t('{n}-back', { n: p.N }), note: t(NB_NOTE[p.kind][p.N === 1 ? 0 : 1], { n: p.N }) });
      f.q.classList.remove('wordy');
      f.q.classList.add('mid');

      var cells = [], letterEl;
      if (p.pos) {
        var grid = h('div.mem-nb', { dir: 'ltr' });
        for (var c = 0; c < 9; c++) { cells.push(h('div.mem-nb-cell' + (c === 4 ? '.mid' : ''))); grid.appendChild(cells[c]); }
        letterEl = cells[4];
        f.stage.appendChild(grid);
      } else {
        letterEl = h('div.mem-nb-one', { dir: 'ltr' });
        f.stage.appendChild(letterEl);
      }

      var chans = [], cur = -1, t0 = 0, rts = [], over = false;
      function channel(id, flags, label, keys) {
        var ch = { id: id, flags: flags, pressed: false, hits: 0, fa: 0, targets: 0, keys: keys };
        flags.forEach(function (x) { ch.targets += x; });
        ch.btn = h('button.btn.big.mem-nb-btn', { type: 'button', text: t(label), disabled: true });
        onPress(ch.btn, function () { press(ch); });
        chans.push(ch);
      }
      if (p.pos) channel('pos', p.tp, dual ? 'Position' : 'Match', dual ? ['a', 'A', 'ArrowLeft'] : [' ', 'Enter', 'ArrowLeft', 'ArrowRight']);
      if (p.ltr) channel('ltr', p.tl, dual ? 'Letter' : 'Match', dual ? ['l', 'L', 'ArrowRight'] : [' ', 'Enter', 'ArrowLeft', 'ArrowRight']);
      f.foot.appendChild(h('div.btn-row.mem-nb-btns', chans.map(function (ch) { return ch.btn; })));

      function flash(btn, cls) {
        btn.classList.add(cls);
        ctx.wait(260).then(function () { btn.classList.remove(cls); }, nop);
      }
      function press(ch) {
        if (over || cur < p.N || ch.pressed) return;           // the first items have nothing to be compared with
        ch.pressed = true;
        var hit = ch.flags[cur] === 1;
        if (hit) { ch.hits++; rts.push(ctx.now() - t0); } else ch.fa++;
        ctx.feedback(hit);
        flash(ch.btn, hit ? 'right' : 'wrong');
      }
      ctx.listen(doc, 'keydown', function (e) {
        chans.forEach(function (ch) { if (ch.keys.indexOf(e.key) >= 0) { e.preventDefault(); press(ch); } });
      });

      await ctx.wait(900);
      for (cur = 0; cur < T; cur++) {
        ctx.progress(cur, T);
        chans.forEach(function (ch) { ch.pressed = false; ch.btn.disabled = cur < p.N; });
        if (p.pos) cells[p.pos[cur]].classList.add('on');
        if (p.ltr) letterEl.textContent = p.ltr[cur];
        t0 = ctx.now();
        ctx.auto(function (mode) {
          chans.forEach(function (ch) { if ((ch.flags[cur] === 1) === (mode !== 'wrong')) press(ch); });
        });
        await ctx.wait(p.show);
        if (p.pos) cells[p.pos[cur]].classList.remove('on');
        if (p.ltr) letterEl.textContent = '';
        await ctx.wait(p.isi - p.show);
        chans.forEach(function (ch) { if (ch.flags[cur] === 1 && !ch.pressed) flash(ch.btn, 'miss'); });
      }
      over = true;
      ctx.progress(T, T);

      var score = 0, hits = 0, targets = 0, fa = 0;
      chans.forEach(function (ch) {
        score += M.detect(ch.hits, ch.targets, ch.fa, p.S - ch.targets) / chans.length;
        hits += ch.hits; targets += ch.targets; fa += ch.fa;
      });
      ui.clear(ctx.el).appendChild(h('div.stage', [
        h('div.cue', { text: t('{k} of {n} matches caught', { k: hits, n: targets }) }),
        h('div.q-note', { text: fa === 1 ? t('1 false alarm') : t('{n} false alarms', { n: fa }) })
      ]));
      await ctx.wait(1500);
      var ms = MR.m.median(rts);
      return { score: score, ms: ms, fast: rts.length > 0 && ms <= ctx.round.target * 1000 };
    }
  });

  // ── Operation span ─────────────────────────────────────────────────────
  MR.ask['mem-ospan'] = async function (ctx, p) {
    var mathOk = 0, k = p.steps.length;
    for (var i = 0; i < k; i++) {
      var s = p.steps[i];
      var r = await MR.ask.choice(ctx, { q: s.eq, note: 'Is this right?', options: [t('Right'), t('Wrong')], a: s.ok ? 0 : 1 }, { layout: 'row', quick: true });
      if (r.ok) mathOk++;
      ui.clear(ctx.el).appendChild(h('div.stage', [h('div.q-note', { text: t('Remember') }), h('div.big-show', { dir: 'ltr', text: s.letter })]));
      await ctx.wait(p.showMs);
    }
    var f = ui.frame(ctx.el, { q: t('Tap the letters in the same order') });
    var res = await picker(ctx, f, {
      mode: 'letters', pool: p.pool, len: k,
      render: function (v) { return String(v); },
      auto: function (mode) { return mode === 'wrong' ? wrongPicks(p.pool, p.target) : p.target; }
    });
    var m = M.match(res.picks, p.target), ok = m.score === 1;
    ctx.feedback(ok);
    markSlots(res.slots, m.inInput);
    if (ok) await ctx.wait(350);
    else {
      ui.clear(f.foot);
      f.stage.removeChild(f.stage.lastChild);
      await MR.ask.verdict(ctx, f.foot, false, { answer: answerRow('letters', p.target, m.inTarget) });
    }
    return { score: 0.7 * m.score + 0.3 * mathOk / k, ms: res.ms };
  };

  // ── Keep count ─────────────────────────────────────────────────────────
  MR.ask['mem-counters'] = async function (ctx, p) {
    var m = p.names.length, zero = p.start.every(function (v) { return v === 0; });
    var f = ui.frame(ctx.el, { q: t('Keep count'), note: t(zero ? 'Every box starts at 0' : 'Each box starts at the number shown') });
    var boxes = p.names.map(function (nm, i) {
      var val = h('div.mem-box-v', { dir: 'ltr', text: String(p.start[i]) });
      return { val: val, el: h('div.mem-box', [h('div.mem-box-n', { text: nm }), val]) };
    });
    f.stage.appendChild(h('div.mem-boxes', { dir: 'ltr' }, boxes.map(function (b) { return b.el; })));
    await ctx.wait(zero ? 1200 : 1000 + 600 * m);
    boxes.forEach(function (b) { b.val.textContent = ''; });
    f.note.textContent = t('Add each change in your head');
    await ctx.wait(450);
    for (var i = 0; i < p.events.length; i++) {
      var e = p.events[i], b = boxes[e.i];
      b.el.classList.add('on');
      b.val.textContent = (e.d > 0 ? '+' : MR.MINUS) + Math.abs(e.d);
      await ctx.wait(p.showMs);
      b.el.classList.remove('on');
      b.val.textContent = '';
      await ctx.wait(250);
    }
    f.q.textContent = t('What is in each box now?');
    f.note.textContent = '';
    var inputs = p.names.map(function () { return ''; }), cur = 0, t0 = ctx.now(), pad;
    var ms = await ctx.until(function (resolve) {
      function paint() {
        boxes.forEach(function (bx, j) {
          bx.el.classList.toggle('active', j === cur);
          bx.val.textContent = inputs[j];
        });
      }
      function finish() { off(); pad.classList.add('off'); resolve(ctx.now() - t0); }
      function press(k) {
        if (cur >= m) return;
        if (k === 'ok') {
          if (!inputs[cur]) return;
          cur++; paint();
          if (cur === m) finish();
          return;
        }
        if (k === 'del') inputs[cur] = inputs[cur].slice(0, -1);
        else if (inputs[cur].length < 3) inputs[cur] += k;
        MR.audio.play('tap'); paint();
      }
      pad = ui.numpad([], press);
      var off = ctx.listen(doc, 'keydown', function (ev) {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (ev.key.length === 1 && ev.key >= '0' && ev.key <= '9') press(ev.key);
        else if (ev.key === 'Enter') { ev.preventDefault(); press('ok'); }
        else if (ev.key === 'Backspace') { ev.preventDefault(); press('del'); }
      });
      f.foot.appendChild(pad);
      paint();
      ctx.auto(function (mode) {
        p.final.forEach(function (v, j) { inputs[j] = String(mode === 'wrong' ? v + 1 : v); });
        cur = m; paint(); finish();
      });
    });
    var right = 0;
    boxes.forEach(function (bx, j) {
      var good = +inputs[j] === p.final[j];
      if (good) right++;
      bx.el.classList.remove('active');
      bx.el.classList.add(good ? 'right' : 'wrong');
      if (!good) { ui.clear(bx.val); bx.val.appendChild(h('s', { text: inputs[j] })); bx.val.appendChild(h('b', { text: String(p.final[j]) })); }
    });
    ctx.feedback(right === m);
    if (right === m) await ctx.wait(450);
    else { ui.clear(f.foot); await MR.ask.verdict(ctx, f.foot, false, { label: 'The right totals are in bold' }); }
    return { score: right / m, ms: ms / m };
  };

  // ── Matching pairs ─────────────────────────────────────────────────────
  MR.ask['mem-pairs'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Find the pairs') });
    var n = p.deck.length, state = [], cards = [], open = [], waiting = null, moves = 0, matched = 0, over = false, t0 = ctx.now();
    var grid = h('div.mem-cards', { dir: 'ltr', style: { '--cols': String(p.cols), '--rows': String(p.rows) } });
    function status() { f.note.textContent = t('Turns: {n} · target {k}', { n: moves, k: p.par }); }
    function show(i) { state[i] = 1; cards[i].classList.add('up'); cards[i].appendChild(sym(p.deck[i])); }
    function hide(i) { state[i] = 0; cards[i].classList.remove('up'); ui.clear(cards[i]); }
    function hideWaiting() { if (waiting) { waiting.forEach(hide); waiting = null; } }
    status();
    f.stage.appendChild(grid);

    var out = await ctx.until(function (resolve) {
      function end() { over = true; resolve({ moves: moves, ms: ctx.now() - t0 }); }
      function tap(i) {
        if (over || state[i] === 2) return;
        hideWaiting();                       // a new turn turns the last mismatch back over at once
        if (state[i]) return;                // already face up in this turn
        show(i); open.push(i);
        MR.audio.play('tap');
        if (open.length < 2) return;
        var a = open[0], b = open[1];
        open = []; moves++; status();
        if (p.deck[a] === p.deck[b]) {
          state[a] = state[b] = 2; matched++;
          cards[a].classList.add('done'); cards[b].classList.add('done');
          if (matched === p.k) return end();
        } else {
          var pair = waiting = [a, b];
          ctx.wait(p.flipMs).then(function () { if (waiting === pair) hideWaiting(); }, nop);
        }
        if (moves >= p.cap) return end();
        ctx.auto(robot);
      }
      // the test player: 'perfect' knows every card, 'wrong' never makes a pair
      function robot(mode) {
        var a = -1, b = -1, i;
        for (i = 0; i < n && a < 0; i++) if (state[i] !== 2) a = i;
        for (i = 0; i < n && b < 0; i++) if (i !== a && state[i] !== 2 && (p.deck[i] === p.deck[a]) === (mode !== 'wrong')) b = i;
        tap(a); tap(b);
      }
      for (var i = 0; i < n; i++) {
        (function (i) {
          state.push(0);
          var c = h('button.mem-card', { type: 'button', 'aria-label': t('Card {n}', { n: i + 1 }) });
          onPress(c, function () { tap(i); });
          cards.push(c); grid.appendChild(c);
        })(i);
      }
      ctx.auto(robot);
    });

    var score = M.pairsScore(out.moves, p.par, p.cap), cleared = matched === p.k;
    ctx.feedback(score === 1);
    cards.forEach(function (c) { c.disabled = true; });
    if (score === 1) {
      f.q.textContent = t('Cleared in {n} turns', { n: out.moves });
      await ctx.wait(700);
    } else {
      hideWaiting();
      for (var i = 0; i < n; i++) if (!state[i]) show(i);
      f.q.textContent = cleared ? t('Cleared in {n} turns', { n: out.moves }) : t('Out of turns');
      f.note.textContent = t('The target was {k} turns', { k: p.par });
      await MR.ask.verdict(ctx, f.foot, false, { label: false });
    }
    return { score: score, ms: out.ms / Math.max(1, out.moves) };
  };

  // ── What changed? ──────────────────────────────────────────────────────
  MR.ask['mem-change'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Study the board') });
    var n = p.cols * p.rows, tapFn = null;
    var board = ui.tiles({ cols: p.cols, n: n, cls: 'mem-symtiles', onTap: function (i) { if (tapFn) tapFn(i); } });
    function fill(codes) { board.cells.forEach(function (c, i) { ui.clear(c); if (codes) c.appendChild(sym(codes[i])); }); }
    if (p.cols === 2) board.el.classList.add('small');
    board.lock(true);
    fill(p.before);
    f.stage.appendChild(board.el);
    await ctx.wait(p.showMs);
    fill(null);
    board.el.classList.add('blank');
    await ctx.wait(p.blankMs);
    board.el.classList.remove('blank');
    fill(p.after);
    f.q.textContent = t('Which square changed?');
    board.lock(false);
    var t0 = ctx.now();
    var pick = await ctx.until(function (resolve) {
      tapFn = function (i) { tapFn = null; resolve(i); };
      ctx.auto(function (mode) { if (tapFn) tapFn(mode === 'wrong' ? (p.changed + 1) % n : p.changed); });
    });
    var ms = ctx.now() - t0, ok = pick === p.changed;
    board.lock(true);
    ctx.feedback(ok);
    board.cells[p.changed].classList.add('right');
    if (ok) await ctx.wait(350);
    else {
      board.cells[pick].classList.add('wrong');
      await MR.ask.verdict(ctx, f.foot, false, {
        label: 'It changed from',
        answer: h('span.mem-was', { dir: 'ltr' }, [sym(p.before[p.changed]), h('span', { text: '\u2192' }), sym(p.after[p.changed])])
      });
    }
    return { ok: ok, ms: ms };
  };

  // ── Word list recognition ──────────────────────────────────────────────
  MR.ask['mem-recog'] = async function (ctx, p) {
    await studyWords(ctx, p.study, p.showMs);
    await MR.ask.say(ctx, t('Which words were on the list?'), 1000);
    var r = await recognise(ctx, p.test, { progress: true });
    return { score: r.score, ms: r.ms };
  };

  // ── Word pairs ─────────────────────────────────────────────────────────
  // a run of multiple-choice questions; resolves { score, ms }
  async function quiz(ctx, tests, make, o) {
    var right = 0, times = [];
    for (var i = 0; i < tests.length; i++) {
      step(ctx, i, tests.length);
      var r = await MR.ask.choice(ctx, make(tests[i], i), o);
      if (r.ok) right++;
      times.push(r.ms);
    }
    return { score: right / tests.length, ms: MR.m.median(times) };
  }

  MR.ask['mem-pairs-recall'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Learn the pairs') });
    await series(ctx, f.stage, p.pairs, function (pr) {
      return h('div.mem-pair', [h('div', { text: pr[0] }), h('div.mem-link'), h('div', { text: pr[1] })]);
    }, p.showMs, 250, function (i) { f.note.textContent = (i + 1) + ' / ' + p.pairs.length; step(ctx, i, p.pairs.length); });
    await MR.ask.say(ctx, t('Which word was its partner?'), 1000);
    return quiz(ctx, p.tests, function (x) { return { q: x.cue, note: 'goes with', options: x.options, a: x.a }; }, { layout: 'grid' });
  };

  // ── Names and faces ────────────────────────────────────────────────────
  MR.ask['mem-faces'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Meet these people') });
    await series(ctx, f.stage, p.people, function (who) {
      return h('div.mem-person', [face(who.face), h('div.mem-name', { text: who.name }), who.job ? h('div.mem-job', { text: who.job }) : null]);
    }, p.showMs, 250, function (i) { f.note.textContent = (i + 1) + ' / ' + p.people.length; step(ctx, i, p.people.length); });
    await MR.ask.say(ctx, t('Who is who?'), 900);
    return quiz(ctx, p.tests, function (x) { return { face: p.people[x.i].face, kind: x.kind, options: x.options, a: x.a }; }, {
      layout: 'grid',
      renderQ: function (q, el) {
        el.classList.add('mem-faceq');
        el.appendChild(face(q.face));
        el.appendChild(h('div.q-note', { text: t(q.kind === 'job' ? 'What does this person do?' : 'What is this person\u2019s name?') }));
      }
    });
  };

  // ── Long numbers ───────────────────────────────────────────────────────
  MR.ask['mem-number'] = async function (ctx, p) {
    var len = p.digits.length;
    var f = ui.frame(ctx.el, { q: t('Memorise this number'), note: t('{n} digits', { n: len }) });
    var size = len <= 12 ? '' : len <= 24 ? '.mid' : len <= 48 ? '.long' : '.huge';
    f.stage.appendChild(h('div.mem-number' + size, { dir: 'ltr' }, chunked(p.digits, p.chunk).map(function (c) { return h('span.mem-chunk', { text: c }); })));
    await ctx.until(function (resolve) {
      var done = false;
      function go() { if (done) return; done = true; resolve(); }
      var bar = h('div.deadline', [h('div.deadline-fill')]);
      bar.firstChild.style.animationDuration = (p.studyMs / (MR.debug.speed || 1)) + 'ms';
      f.foot.appendChild(bar);
      f.foot.appendChild(h('button.btn.primary.big', { type: 'button', text: t('I have it'), on: { click: go } }));
      ctx.wait(p.studyMs).then(go, nop);
      ctx.auto(go);
    });
    ui.clear(f.stage); ui.clear(f.foot);
    f.q.textContent = t('Type the number');
    var r = await digitEntry(ctx, f, { max: len + 4, chunk: p.chunk, auto: function (mode) { return mode === 'wrong' ? wrongDigits(p.digits) : p.digits; } });
    var m = M.match(r.input.split(''), p.digits.split('')), ok = m.score === 1;
    ctx.feedback(ok);
    r.box.classList.add(ok ? 'good' : 'bad');
    if (ok) await ctx.wait(350);
    else {
      markEntry(r.box, r.input, m.inInput, p.chunk);
      ui.clear(f.foot);
      await MR.ask.verdict(ctx, f.foot, false, { answer: answerRow('digits', p.digits.split(''), m.inTarget, p.chunk) });
    }
    return { score: m.score, ms: r.ms };
  };

  // ── Story details ──────────────────────────────────────────────────────
  var STORY_PAGE = 5;
  MR.ask['mem-story'] = async function (ctx, p) {
    var pages = [], i;
    for (i = 0; i < p.text.length; i += STORY_PAGE) pages.push(p.text.slice(i, i + STORY_PAGE));
    for (i = 0; i < pages.length; i++) {
      await (function (page, last) {
        var f = ui.frame(ctx.el, { q: t('Read this carefully'), note: pages.length > 1 ? t('Part {i} of {n}', { i: i + 1, n: pages.length }) : '' });
        f.stage.appendChild(h('div.mem-story', page.map(function (line) { return h('p', { text: line }); })));
        return ctx.until(function (resolve) {
          var done = false;
          function go() { if (done) return; done = true; resolve(); }
          f.foot.appendChild(h('button.btn.primary.big', { type: 'button', text: t(last ? 'I have read it' : 'Next part'), on: { click: go } }));
          ctx.auto(go);
        });
      })(pages[i], i === pages.length - 1);
    }
    await MR.ask.say(ctx, t('Now the questions'), 800);
    return quiz(ctx, p.qs, function (x) { return { q: t(x.q), options: x.options, a: x.a }; }, { layout: 'grid' });
  };

  // ── Memory palace ──────────────────────────────────────────────────────
  MR.ask['mem-palace'] = async function (ctx, p) {
    var f = ui.frame(ctx.el, { q: t('Walk the route'), note: t('Picture each thing at its stop') });
    var k = p.items.length;
    await series(ctx, f.stage, p.items, function (w, i) {
      return h('div.mem-stop', [
        h('div.mem-stop-n', { text: t('Stop {i} of {n}', { i: i + 1, n: k }) }),
        h('div.mem-stop-place', { text: p.places[i] }),
        h('div.mem-stop-item', { text: w })
      ]);
    }, p.showMs, 250, function (i) { step(ctx, i, k); });
    await MR.ask.say(ctx, t('Walk it again in your head'), 1000);
    return quiz(ctx, p.tests, function (x) {
      return { q: t('What was at the {place}?', { place: p.places[x.i] }), options: x.options, a: x.a };
    }, { layout: 'grid' });
  };

  // ── Delayed recall ─────────────────────────────────────────────────────
  // Study at the start of the workout. The list is stored so the two tests
  // (end of this workout, next day's workout) can find it.
  MR.registerEngine('mem-recall-study', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng);
      M.recall.store(MR.clock.day(), p);
      MR.store.saveSoon();
      await MR.ask.say(ctx, t('A list to keep for later'), 1100);
      await studyWords(ctx, p.words, p.showMs);
      await listScreen(ctx, p.words, { q: t('One more look'), note: t('Link the words into a little story'), btn: t('Got it') });
      await MR.ask.say(ctx, t('Quick check'), 800);
      var r = await recognise(ctx, p.check, {});
      await MR.ask.say(ctx, t('Hold on to the list. It comes back later.'), 1400);
      return { correct: r.right, total: r.total, times: r.times };
    }
  });

  var RECALL_SAY = ['', 'The list from the start of this workout', 'The list from last time'];
  MR.registerEngine('mem-recall-test', {
    run: async function (ctx) {
      var phase = ctx.skill.phase, list = M.recall.pending(phase, MR.clock.day()), words, lures;
      if (list) { words = list.w; lures = phase === 1 ? list.l1 : list.l2; }
      else {
        // played on its own with nothing waiting: learn a list now and test it straight away
        var p = ctx.skill.gen(ctx.level, ctx.rng);
        await MR.ask.say(ctx, t('No list is waiting. Here is a new one.'), 1300);
        await studyWords(ctx, p.words, p.showMs);
        words = p.words; lures = phase === 1 ? p.l1 : p.l2;
      }
      var T = Math.min(words.length, lures.length, 10);
      var tests = ctx.rng.shuffle(ctx.rng.sample(words, T).map(function (w) { return { w: w, old: 1 }; })
        .concat(ctx.rng.sample(lures, T).map(function (w) { return { w: w, old: 0 }; })));
      await MR.ask.say(ctx, t(list ? RECALL_SAY[phase] : 'Which words were on the list?'), 1300);
      var r = await recognise(ctx, tests, { progress: true });
      if (list) {
        if (phase === 1) list.t1 = 1; else list.t2 = 1;
        MR.store.saveSoon();
      }
      if (r.right < r.total) await listScreen(ctx, words, { q: t('This was the list'), btn: t('Continue') });
      return { score: r.score, ms: r.ms };
    }
  });
})(window);
