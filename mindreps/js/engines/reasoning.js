/* MindReps — reasoning: drawings and the puzzle boards.
 *
 * The generators and solvers are in skills/reasoning.js (MR.rsn). This file
 * only draws what they hand over and collects the answer:
 *   MR.ask.rsnMatrix   pattern grid, six pieces to choose from
 *   MR.ask.rsnBalance  scales, choose a shape or a count
 *   MR.ask.rsnTarget   combine numbers to reach a target
 *   MR.ask.rsnCode     find the hidden code from scored guesses
 *   MR.ask.rsnLatin    fill a digit grid
 *   MR.rsn.drawEquations  question renderer for the shape sums
 */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, svg = ui.svg, t = MR.t, R = MR.rsn, doc = g.document;

  function pts(list, cx, cy, r) {
    return list.map(function (p) { return (cx + p[0] * r).toFixed(1) + ',' + (cy + p[1] * r).toFixed(1); }).join(' ');
  }
  function frame(ctx, o) {
    var fr = ui.frame(ctx.el, o);
    fr.top.parentNode.classList.add('rsn-frame');
    return fr;
  }
  function shake(el) {
    el.classList.remove('rsn-shake');
    void el.offsetWidth;                      // restart the animation
    el.classList.add('rsn-shake');
  }

  // ── Pattern figures ────────────────────────────────────────────────────
  var CROSS = [[-0.36, -1], [0.36, -1], [0.36, -0.36], [1, -0.36], [1, 0.36], [0.36, 0.36], [0.36, 1], [-0.36, 1], [-0.36, 0.36], [-1, 0.36], [-1, -0.36], [-0.36, -0.36]];
  var ARROW = [[0, -1.1], [0.95, 0.05], [0.38, 0.05], [0.38, 1.05], [-0.38, 1.05], [-0.38, 0.05], [-0.95, 0.05]];
  function figure(shape, cx, cy, r, fill, turn) {
    var el;
    if (shape === 0) el = svg('circle', { cx: cx, cy: cy, r: r });
    else if (shape === 1) el = svg('rect', { x: cx - r * 0.88, y: cy - r * 0.88, width: r * 1.76, height: r * 1.76, rx: r * 0.1 });
    else if (shape === 2) el = svg('polygon', { points: pts([[0, -1.05], [1.05, 0.85], [-1.05, 0.85]], cx, cy, r) });
    else if (shape === 3) el = svg('polygon', { points: pts([[0, -1.15], [0.85, 0], [0, 1.15], [-0.85, 0]], cx, cy, r) });
    else if (shape === 4) el = svg('polygon', { points: pts(CROSS, cx, cy, r) });
    else if (shape === 5) {
      el = svg('path', { d: 'M' + (cx - r) + ' ' + (cy + r * 0.5) + 'A' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + (cy + r * 0.5) + 'Z' });
    } else el = svg('polygon', { points: pts(ARROW, cx, cy, r) });
    el.setAttribute('class', 'rsn-fig f' + fill);
    if (turn) el.setAttribute('transform', 'rotate(' + 90 * turn + ' ' + cx + ' ' + cy + ')');
    return el;
  }
  var SPOTS = { 1: [[50, 50]], 2: [[29, 50], [71, 50]], 3: [[50, 29], [27, 71], [73, 71]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]] };
  var RADII = { 1: [17, 25, 33], 2: [11, 15, 19], 3: [10, 14, 18], 4: [10, 14, 18] };
  var CORNERS = [[10, 10], [90, 10], [10, 90], [90, 90]];
  // cell: [shape, count, fill, size, turn, dots]; inset leaves room for corner dots
  R.drawCell = function (c, inset) {
    var box = svg('svg', { viewBox: '0 0 100 100', class: 'rsn-cell-svg', 'aria-hidden': 'true' });
    var grp = svg('g', inset ? { transform: 'translate(50 50) scale(.72) translate(-50 -50)' } : {});
    SPOTS[c[1]].forEach(function (p) { grp.appendChild(figure(c[0], p[0], p[1], RADII[c[1]][c[3]], c[2], c[4])); });
    box.appendChild(grp);
    CORNERS.forEach(function (p, i) { if (c[5] >> i & 1) box.appendChild(svg('circle', { cx: p[0], cy: p[1], r: 6.5, class: 'rsn-dot' })); });
    return box;
  };

  // ── Coloured shapes for scales and shape sums ──────────────────────────
  // kind: 0 circle, 1 square, 2 triangle, 3 diamond
  function shapeAt(kind, cx, cy, r) {
    var el = kind === 0 ? svg('circle', { cx: cx, cy: cy, r: r })
      : kind === 1 ? svg('rect', { x: cx - r * 0.9, y: cy - r * 0.9, width: r * 1.8, height: r * 1.8, rx: r * 0.15 })
        : kind === 2 ? svg('polygon', { points: pts([[0, -1], [1.08, 0.9], [-1.08, 0.9]], cx, cy, r) })
          : svg('polygon', { points: pts([[0, -1.1], [0.95, 0], [0, 1.1], [-0.95, 0]], cx, cy, r) });
    el.setAttribute('class', 'rsn-sh k' + kind);
    return el;
  }
  function shapeIcon(kind, cls) {
    return svg('svg', { viewBox: '0 0 24 24', class: 'rsn-icon' + (cls ? ' ' + cls : ''), role: 'img', 'aria-label': t(R.BAL[kind]) }, [shapeAt(kind, 12, 12, 10)]);
  }
  var LOOK2KIND = [2, 0, 1, 3];                // shape sums number their shapes triangle, circle, square, diamond

  // ── A drawing on top, tappable options below ───────────────────────────
  // o: { q, note, stage, options:[node|string], a, cols, steps, answer(): node|string, reveal(ok) }
  function pick(ctx, o) {
    var fr = frame(ctx, { q: o.q, note: o.note }), t0 = ctx.now();
    fr.stage.appendChild(o.stage);
    var opts = h('div.opts.rsn-opts', { dir: 'ltr', style: { '--cols': String(o.cols || o.options.length) } });
    fr.foot.appendChild(opts);
    return ctx.until(function (resolve) {
      var done = false;
      var btns = o.options.map(function (node, i) {
        var b = h('button.opt', { type: 'button', 'data-i': i }, [node]);
        b.addEventListener('click', function () { choose(i); });
        opts.appendChild(b);
        return b;
      });
      function choose(i) {
        if (done) return;
        done = true; off();
        var ms = ctx.now() - t0, ok = i === o.a;
        ctx.feedback(ok);
        btns.forEach(function (b, j) {
          b.disabled = true;
          if (j === o.a) b.classList.add('right'); else if (j === i) b.classList.add('wrong');
        });
        if (o.reveal) o.reveal(ok);
        var next = ok ? ctx.wait(380) : ctx.wait(700).then(function () {
          ui.clear(fr.foot);
          fr.stage.classList.add('rsn-after');
          return MR.ask.verdict(ctx, fr.foot, false, { label: o.answer ? 'Answer' : false, answer: o.answer ? o.answer() : null, steps: o.steps });
        });
        next.then(function () { resolve({ ok: ok, ms: ms }); }, function () {});
      }
      var off = ctx.listen(doc, 'keydown', function (e) {
        var k = parseInt(e.key, 10);
        if (k >= 1 && k <= btns.length) choose(k - 1);
      });
      ctx.auto(function (mode) { choose(mode === 'wrong' ? (o.a + 1) % o.options.length : o.a); });
    });
  }

  // ── Pattern grids ──────────────────────────────────────────────────────
  MR.ask.rsnMatrix = function (ctx, p) {
    var inset = p.cells.concat(p.options).some(function (c) { return c[5] !== 0; });
    var board = h('div.rsn-mx', { dir: 'ltr' });
    p.cells.forEach(function (c) { board.appendChild(h('div.rsn-mx-cell', [R.drawCell(c, inset)])); });
    var hole = h('div.rsn-mx-cell.ask', { text: '?' });
    board.appendChild(hole);
    return pick(ctx, {
      q: t('Which piece completes the pattern?'), stage: board, cols: 3, a: p.a, steps: p.steps,
      options: p.options.map(function (c) { return R.drawCell(c, inset); }),
      reveal: function (ok) {
        ui.clear(hole); hole.classList.remove('ask'); hole.classList.add(ok ? 'good' : 'shown');
        hole.appendChild(R.drawCell(p.options[p.a], inset));
      }
    });
  };

  // ── Balance scales ─────────────────────────────────────────────────────
  // left/right: lists of shape kinds. sign 1: left side heavier. ask: shape kind for "how many of these?"
  function scale(left, right, sign, ask) {
    var W = 160, px = 80, py = 16, half = 50, rad = sign * 10 * Math.PI / 180;
    var lx = px - half * Math.cos(rad), ly = py + half * Math.sin(rad), rx = px + half * Math.cos(rad), ry = py - half * Math.sin(rad);
    var box = svg('svg', { viewBox: '0 0 ' + W + ' 78', class: 'rsn-scale' + (ask != null ? ' ask' : ''), 'aria-hidden': 'true' });
    function line(x1, y1, x2, y2, cls) { return svg('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), class: cls || 'rsn-beam' }); }
    box.appendChild(line(px, py, px, 70, 'rsn-post'));
    box.appendChild(line(px - 20, 71, px + 20, 71, 'rsn-post'));
    box.appendChild(line(lx, ly, rx, ry));
    box.appendChild(svg('circle', { cx: px, cy: py, r: 3.5, class: 'rsn-pivot' }));
    function pan(x, y, items, isAsk) {
      var panY = y + 30, n = items.length, r = n <= 2 ? 9 : n === 3 ? 7.4 : 6, step = r * 2 + 2, x0 = x - step * (n - 1) / 2;
      box.appendChild(line(x, y, x - 22, panY, 'rsn-cord'));
      box.appendChild(line(x, y, x + 22, panY, 'rsn-cord'));
      box.appendChild(line(x - 25, panY, x + 25, panY, 'rsn-pan'));
      if (isAsk) {
        box.appendChild(shapeAt(ask, x - 12, panY - 11, 8));
        var tx = svg('text', { x: x + 9, y: panY - 5, class: 'rsn-qmark' });
        tx.textContent = MR.TIMES + '?';
        box.appendChild(tx);
        return;
      }
      items.forEach(function (k, i) { box.appendChild(shapeAt(k, x0 + step * i, panY - r - 1.5, r)); });
    }
    pan(lx, ly, left, false);
    pan(rx, ry, right || [], ask != null);
    return box;
  }
  R.drawScale = scale;

  MR.ask.rsnBalance = function (ctx, p) {
    var count = p.weighs.length + (p.kind === 'count' ? 1 : 0);
    var wrap = h('div.rsn-scales' + (count >= 3 ? '.two' : ''), { dir: 'ltr' });
    p.weighs.forEach(function (wg) { wrap.appendChild(h('div.rsn-scale-box', [scale(wg[0], wg[1], wg[2])])); });
    if (p.kind === 'count') wrap.appendChild(h('div.rsn-scale-box.ask', [scale(p.target, null, 0, p.unit)]));
    var shapes = p.kind !== 'count';
    return pick(ctx, {
      q: p.q, stage: wrap, a: p.a, steps: p.steps, cols: p.options.length,
      options: p.options.map(function (o) { return shapes ? shapeIcon(o, 'big') : String(o); }),
      answer: function () { return shapes ? shapeIcon(p.options[p.a], 'big') : String(p.options[p.a]); }
    });
  };

  // ── Shape sums (question renderer for the numeric engine) ──────────────
  R.drawEquations = function (p, el) {
    el.classList.add('rsn-eqs');
    if (p.eqs.length >= 4) el.classList.add('many');
    el.setAttribute('dir', 'ltr');
    function row(tokens, cls) {
      var r = h('div.rsn-eq' + (cls ? '.' + cls : ''));
      tokens.forEach(function (x) {
        if (typeof x === 'number') r.appendChild(h('span.rsn-num', { text: MR.fmt(x) }));
        else if (/^[A-D]$/.test(x)) r.appendChild(shapeIcon(LOOK2KIND[p.look[x.charCodeAt(0) - 65]]));
        else r.appendChild(h('span.rsn-op', { text: x === '*' ? MR.TIMES : x === '-' ? MR.MINUS : x }));
      });
      return r;
    }
    p.eqs.forEach(function (e) { el.appendChild(row(e)); });
    el.appendChild(row(p.ask.concat(['=', '?']), 'ask'));
  };

  // ── Make the target ────────────────────────────────────────────────────
  var OP_LABEL = { '+': '+', '-': MR.MINUS, '*': MR.TIMES, '/': MR.DIV };
  function stepText(s) { return MR.fmt(s[0]) + ' ' + OP_LABEL[s[1]] + ' ' + MR.fmt(s[2]) + ' = ' + MR.fmt(s[3]); }

  MR.ask.rsnTarget = function (ctx, p) {
    var fr = frame(ctx, { q: t('Make {n}', { n: MR.fmt(p.target) }), note: t('Use every number once') });
    fr.q.classList.remove('wordy'); fr.q.classList.add('rsn-goal');
    var items = p.nums.map(function (v, i) { return { v: v, id: i }; }), nextId = p.nums.length;
    var history = [], selA = null, selOp = null, misses = 0, done = false, t0 = ctx.now();
    var numsEl = h('div.rsn-nums', { dir: 'ltr' }), opsEl = h('div.rsn-ops', { dir: 'ltr' }), logEl = h('div.rsn-log', { dir: 'ltr' });
    var msg = h('div.rsn-msg', { 'aria-live': 'polite' });
    var undoBtn = h('button.btn', { type: 'button', text: t('Undo') }), giveBtn = h('button.btn.ghost', { type: 'button', text: t('Show me') });
    ui.add(fr.stage, [logEl, numsEl, opsEl, msg]);
    fr.foot.appendChild(h('div.btn-row', [undoBtn, giveBtn]));

    return ctx.until(function (resolve) {
      function say(text, bad) { msg.textContent = text || ''; msg.classList.toggle('bad', !!bad); }
      function find(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
      function paint() {
        ui.clear(numsEl);
        items.forEach(function (it) {
          var b = h('button.rsn-n' + (it.id === selA ? '.on' : '') + (it.made ? '.made' : ''), { type: 'button', text: MR.fmt(it.v) });
          if (items.length === 1) b.classList.add(it.v === p.target ? 'good' : 'bad');
          b.addEventListener('click', function () { tapNum(it.id); });
          numsEl.appendChild(b);
        });
        Array.prototype.forEach.call(opsEl.children, function (b) { b.classList.toggle('on', b.getAttribute('data-op') === selOp); });
        ui.clear(logEl);
        history.forEach(function (hh) { logEl.appendChild(h('div', { text: stepText(hh.line) })); });
        undoBtn.disabled = !history.length;
      }
      function tapNum(id) {
        if (done) return;
        say('');
        if (selA === null || selOp === null) { selA = selA === id ? null : id; MR.audio.play('tap'); return paint(); }
        if (id === selA) { selOp = null; return paint(); }
        combine(selA, selOp, id);
      }
      function tapOp(op) {
        if (done) return;
        if (selA === null) { say(t('Tap a number first')); return; }
        say(''); selOp = selOp === op ? null : op; MR.audio.play('tap'); paint();
      }
      function combine(idA, op, idB) {
        var A = find(idA), B = find(idB), hi = Math.max(A.v, B.v), lo = Math.min(A.v, B.v);
        var x = op === '-' || op === '/' ? hi : A.v, y = op === '-' || op === '/' ? lo : B.v, v = R.targetApply(x, op, y);
        if (!v) {
          say(op === '/' ? t('{a} does not divide evenly by {b}', { a: MR.fmt(x), b: MR.fmt(y) }) : t('That would leave nothing'), true);
          selOp = null; paint(); shake(numsEl);
          return;
        }
        history.push({ items: items.slice(), line: [x, op, y, v] });
        var at = items.indexOf(B), made = { v: v, id: nextId++, made: true };
        items = items.map(function (it, i) { return i === at ? made : it; }).filter(function (it) { return it !== A; });
        selA = items.length > 1 ? made.id : null; selOp = null;
        if (items.length === 1) {
          if (v === p.target) return finish(true);
          misses++;
          if (misses >= 3) return finish(false);
          ctx.feedback(false);
          paint(); shake(numsEl);
          say(t('That makes {x}, not {n}. Undo and try another way.', { x: MR.fmt(v), n: MR.fmt(p.target) }), true);
          return;
        }
        MR.audio.play('tap'); paint();
      }
      function undo() {
        if (done || !history.length) return;
        items = history.pop().items; selA = null; selOp = null; say(''); paint();
      }
      function finish(ok) {
        if (done) return;
        done = true; off();
        var ms = ctx.now() - t0, score = ok ? (misses ? 0.5 : 1) : 0;
        ctx.feedback(ok); paint(); say('');
        undoBtn.disabled = true; giveBtn.disabled = true;
        var next = ok ? ctx.wait(500) : ctx.wait(250).then(function () {
          ui.clear(fr.foot); ui.clear(logEl); opsEl.classList.add('hidden'); numsEl.classList.add('hidden');
          return MR.ask.verdict(ctx, fr.foot, false, { label: 'One way to do it', steps: p.sol.map(stepText) });
        });
        next.then(function () { resolve({ score: score, ms: ms }); }, function () {});
      }
      ['+', '-', '*', '/'].forEach(function (op) {
        var b = h('button.rsn-op-btn', { type: 'button', 'data-op': op, text: OP_LABEL[op], 'aria-label': op });
        b.addEventListener('click', function () { tapOp(op); });
        opsEl.appendChild(b);
      });
      undoBtn.addEventListener('click', undo);
      giveBtn.addEventListener('click', function () { finish(false); });
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.key === 'Backspace') { e.preventDefault(); undo(); }
        else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') { e.preventDefault(); tapOp(e.key); }
      });
      paint();
      ctx.auto(function (mode) {
        if (mode === 'wrong') return finish(false);
        p.sol.forEach(function (s) {
          var a = null, b = null;
          items.forEach(function (it) {
            if (a === null && it.v === s[0]) a = it.id;
            else if (b === null && it.v === s[2]) b = it.id;
          });
          combine(a, s[1], b);
        });
      });
    });
  };

  // ── Crack the code ─────────────────────────────────────────────────────
  MR.ask.rsnCode = function (ctx, p) {
    var fr = frame(ctx, {
      q: t('Find the {n}-digit code', { n: p.n }),
      note: p.rep ? t('Digits 1 to {d}. A digit may appear twice.', { d: p.d }) : t('Digits 1 to {d}. No digit appears twice.', { d: p.d })
    });
    var input = '', tries = 0, done = false, t0 = ctx.now();
    var board = h('div.rsn-code' + (p.clues.length > 5 ? '.tight' : ''), { dir: 'ltr' });
    board.appendChild(h('div.rsn-legend', [
      h('span.rsn-score.hit', { text: '1' }), h('span', { text: t('right digit, right place') }),
      h('span.rsn-score.near', { text: '1' }), h('span', { text: t('right digit, wrong place') })
    ]));
    p.clues.forEach(function (c) {
      var row = h('div.rsn-clue');
      String(c[0]).split('').forEach(function (d) { row.appendChild(h('span.rsn-digit', { text: d })); });
      row.appendChild(h('span.rsn-score.hit' + (c[1] ? '' : '.zero'), { text: String(c[1]) }));
      row.appendChild(h('span.rsn-score.near' + (c[2] ? '' : '.zero'), { text: String(c[2]) }));
      board.appendChild(row);
    });
    var slots = [], guess = h('div.rsn-clue.guess'), msg = h('div.rsn-msg', { 'aria-live': 'polite' });
    for (var i = 0; i < p.n; i++) { slots.push(h('span.rsn-digit.slot')); guess.appendChild(slots[i]); }
    board.appendChild(guess);
    ui.add(fr.stage, [board, msg]);
    var nKeys = p.d + 1, keys = {};
    var pad = h('div.rsn-pad', { dir: 'ltr', style: { '--keys': String(nKeys <= 6 ? nKeys : Math.ceil(nKeys / 2)) } });
    var okBtn = h('button.btn.primary.big', { type: 'button', text: t('Check') });
    ui.add(fr.foot, [pad, okBtn]);

    return ctx.until(function (resolve) {
      function paint() {
        slots.forEach(function (s, j) { s.textContent = input.charAt(j); s.classList.toggle('next', j === input.length); });
        for (var d = 1; d <= p.d; d++) keys[d].disabled = !p.rep && input.indexOf(String(d)) >= 0;
        okBtn.disabled = input.length < p.n;
      }
      function press(k) {
        if (done) return;
        if (k === 'del') input = input.slice(0, -1);
        else if (input.length < p.n && (p.rep || input.indexOf(k) < 0)) input += k;
        else return;
        msg.textContent = ''; MR.audio.play('tap'); paint();
      }
      function submit() {
        if (done || input.length < p.n) return;
        if (input === p.a) return finish(true);
        tries++;
        if (tries >= 2) return finish(false);
        ctx.feedback(false);
        msg.textContent = t('{code} does not fit every clue. One more try.', { code: input });
        msg.classList.add('bad');
        input = ''; paint(); shake(guess);
      }
      function finish(ok) {
        done = true; off();
        var ms = ctx.now() - t0, score = ok ? (tries ? 0.5 : 1) : 0;
        ctx.feedback(ok);
        guess.classList.add(ok ? 'good' : 'bad');
        okBtn.disabled = true;
        var next = ok ? ctx.wait(450) : ctx.wait(300).then(function () {
          ui.clear(fr.foot); msg.textContent = '';
          return MR.ask.verdict(ctx, fr.foot, false, { answer: p.a.split('').join(' '), steps: p.steps });
        });
        next.then(function () { resolve({ score: score, ms: ms }); }, function () {});
      }
      function key(k, label) {
        var b = h('button.rsn-key', { type: 'button', 'data-k': k, 'aria-label': label || k });
        if (k === 'del') b.appendChild(ui.icon('del')); else b.textContent = k;
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!b.disabled) press(k); });
        pad.appendChild(b);
        return b;
      }
      for (var d = 1; d <= p.d; d++) keys[d] = key(String(d));
      key('del', t('Delete'));
      okBtn.addEventListener('click', submit);
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.key >= '1' && e.key <= String(p.d)) press(e.key);
        else if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
        else if (e.key === 'Enter') { e.preventDefault(); submit(); }
      });
      paint();
      ctx.auto(function (mode) {
        if (mode !== 'wrong') { input = p.a; paint(); return submit(); }
        input = p.a.slice(1) + p.a.charAt(0); submit();          // a rotation is always a different code
        input = p.a.slice(1) + p.a.charAt(0); submit();
      });
    });
  };

  // ── Grid logic ─────────────────────────────────────────────────────────
  MR.ask.rsnLatin = function (ctx, p) {
    var n = p.n, N = n * n, vals = p.givens.slice(), sel = -1, checks = 0, done = false, t0 = ctx.now(), flagged = {};
    var fr = frame(ctx, {
      q: t('Every row and column: 1 to {n}, once each', { n: n }),
      note: p.gt.length ? t('The open side of each sign faces the bigger number') : ''
    });
    var tracks = [], i;
    for (i = 0; i < n; i++) { if (i) tracks.push('var(--gap)'); tracks.push('minmax(0, 1fr)'); }
    var board = h('div.rsn-grid' + (p.gt.length ? '.signs' : '') + '.n' + n, { dir: 'ltr' });
    board.style.gridTemplateColumns = tracks.join(' ');
    board.style.gridTemplateRows = tracks.join(' ');
    var cells = [], repaint = function () {};   // set once the board's painter exists
    for (i = 0; i < N; i++) {
      (function (i) {
        var c = h('button.rsn-gc' + (p.givens[i] ? '.given' : ''), { type: 'button', 'data-i': i });
        c.style.gridRow = String(2 * Math.floor(i / n) + 1);
        c.style.gridColumn = String(2 * (i % n) + 1);
        if (p.givens[i]) c.disabled = true;
        else c.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!done) { sel = i; repaint(); } });
        cells.push(c); board.appendChild(c);
      })(i);
    }
    p.gt.forEach(function (pr) {
      var a = Math.min(pr[0], pr[1]), across = Math.abs(pr[0] - pr[1]) === 1, firstBig = pr[0] === a;
      var s = h('span.rsn-sign' + (across ? '' : '.down'), { text: firstBig ? '>' : '<' });
      s.style.gridRow = String(2 * Math.floor(a / n) + (across ? 1 : 2));
      s.style.gridColumn = String(2 * (a % n) + (across ? 2 : 1));
      board.appendChild(s);
    });
    var msg = h('div.rsn-msg', { 'aria-live': 'polite' });
    ui.add(fr.stage, [board, msg]);
    var pad = h('div.rsn-pad', { dir: 'ltr', style: { '--keys': String(n + 1) } });
    var okBtn = h('button.btn.primary.big', { type: 'button', text: t('Check') });
    ui.add(fr.foot, [pad, okBtn]);

    return ctx.until(function (resolve) {
      function clash(i) {
        var r = Math.floor(i / n), c = i % n, k;
        for (k = 0; k < n; k++) {
          if (k !== c && vals[r * n + k] === vals[i]) return true;
          if (k !== r && vals[k * n + c] === vals[i]) return true;
        }
        return false;
      }
      repaint = paint;
      function paint() {
        var full = true;
        cells.forEach(function (c, i) {
          c.textContent = vals[i] ? String(vals[i]) : '';
          c.classList.toggle('on', i === sel);
          c.classList.toggle('dup', !!vals[i] && !done && clash(i));
          c.classList.toggle('bad', !!flagged[i]);
          if (!vals[i]) full = false;
        });
        okBtn.disabled = !full || done;
      }
      function put(v) {
        if (done || sel < 0) { if (!done) msg.textContent = t('Tap a cell first'); return; }
        vals[sel] = vals[sel] === v ? 0 : v;
        delete flagged[sel];
        msg.textContent = ''; msg.classList.remove('bad'); MR.audio.play('tap'); paint();
      }
      function check() {
        if (done) return;
        var wrong = [], i2;
        for (i2 = 0; i2 < N; i2++) { if (!vals[i2]) return; if (vals[i2] !== p.sol[i2]) wrong.push(i2); }
        if (!wrong.length) return finish(true, wrong);
        checks++;
        if (checks >= 2) return finish(false, wrong);
        ctx.feedback(false);
        flagged = {}; wrong.forEach(function (w) { flagged[w] = 1; });
        msg.textContent = wrong.length === 1 ? t('One cell is not right yet. Fix it and check again.') : t('{k} cells are not right yet. Fix them and check again.', { k: wrong.length });
        msg.classList.add('bad');
        paint(); shake(board);
      }
      function finish(ok, wrong) {
        done = true; off();
        var ms = ctx.now() - t0, score = ok ? (checks ? 0.6 : 1) : 0;
        ctx.feedback(ok);
        sel = -1; flagged = {};
        if (!ok) { vals = p.sol.slice(); }
        paint();
        board.classList.add(ok ? 'good' : 'shown');
        wrong.forEach(function (w) { cells[w].classList.add('fixed'); });
        msg.textContent = ''; msg.classList.remove('bad');
        var next = ok ? ctx.wait(550) : ctx.wait(300).then(function () {
          ui.clear(fr.foot);
          return MR.ask.verdict(ctx, fr.foot, false, { label: 'Solution', steps: [t('The cells that were off are marked.')] });
        });
        next.then(function () { resolve({ score: score, ms: ms }); }, function () {});
      }
      function key(v, label) {
        var b = h('button.rsn-key', { type: 'button', 'aria-label': label || String(v) });
        if (v) b.textContent = String(v); else b.appendChild(ui.icon('del'));
        b.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          if (v) put(v); else if (sel >= 0 && !done) { vals[sel] = 0; delete flagged[sel]; paint(); }
        });
        pad.appendChild(b);
      }
      for (var v = 1; v <= n; v++) key(v);
      key(0, t('Delete'));
      okBtn.addEventListener('click', check);
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.key >= '1' && e.key <= String(n)) put(parseInt(e.key, 10));
        else if (e.key === 'Enter') { e.preventDefault(); check(); }
      });
      // start on the first empty cell so the digit keys work straight away
      for (i = 0; i < N; i++) if (!vals[i]) { sel = i; break; }
      paint();
      ctx.auto(function (mode) {
        vals = p.sol.slice();
        if (mode !== 'wrong') { paint(); return check(); }
        p.givens.forEach(function (gv, i2) { if (!gv) vals[i2] = p.sol[i2] % n + 1; });
        paint(); check(); check();
      });
    });
  };
})(window);
