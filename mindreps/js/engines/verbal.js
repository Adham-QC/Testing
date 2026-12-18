/* MindReps — word exercises in the browser.
 *
 *   MR.ask['vrb-anagram']   letter tiles: tap to place, tap to take back
 *   MR.ask['vrb-vowels']    fill the gaps, or type the word from its consonants
 *   MR.ask['vrb-ladder']    change one letter at a time
 *   MR.ask['vrb-span']      judge sentences, then recall their last words
 *   engine 'vrb-fluency'    a timed round of typing words (letter or category)
 *
 * The on-screen keyboard takes its layout from the word pack and also listens
 * to a real keyboard. Text direction comes from the pack as well.
 */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document, W = MR.words, V = MR.verbal, t = MR.t;

  function dir() { return W.dir || 'auto'; }
  function speed() { return MR.debug.speed || 1; }

  // ── Small shared pieces ────────────────────────────────────────────────
  // a draining bar; fires onOut when the time is up
  function deadline(ctx, secs, onOut) {
    var bar = h('div.deadline', [h('div.deadline-fill')]);
    if (!secs) { bar.classList.add('vrb-hide'); return { el: bar, stop: function () {} }; }
    var real = secs * 1000 / speed(), timer = setTimeout(onOut, real);
    bar.firstChild.style.animationDuration = real + 'ms';
    ctx.cleanup(function () { clearTimeout(timer); });
    return { el: bar, stop: function () { clearTimeout(timer); bar.classList.add('stop'); } };
  }
  // one line of feedback under the puzzle ("Not a word")
  function message() {
    var el = h('div.vrb-msg', { role: 'status' });
    return {
      el: el,
      say: function (text, kind) {
        el.textContent = text || '';
        el.className = 'vrb-msg' + (kind ? ' ' + kind : '');
        if (text) { el.classList.remove('vrb-pop'); void el.offsetWidth; el.classList.add('vrb-pop'); }
      }
    };
  }
  function shake(el) {
    el.classList.remove('vrb-shake'); void el.offsetWidth; el.classList.add('vrb-shake');
  }
  function wordEl(text, cls) { return h('span.vrb-w' + (cls ? '.' + cls : ''), { dir: dir(), text: text }); }
  function backIcon() {
    return ui.svg('svg', { viewBox: '0 0 24 24', 'class': 'ic', 'aria-hidden': 'true' },
      [ui.svg('path', { d: 'M9 5h11v14H9l-6-7zM12.5 9.5l4 5M16.5 9.5l-4 5' })]);
  }
  function button(label, cls, fn) {
    return h('button.btn.ghost' + (cls ? '.' + cls : ''), { type: 'button', text: label, on: { click: fn } });
  }

  // On-screen keyboard.
  //   o.rows      rows of letters (default: the pack's layout)
  //   o.onKey(letter), o.onBack(), o.onEnter()   leave onEnter out for no Enter key
  //   o.enterLabel, o.cls, o.bare (no gap where Enter would be)
  // returns { el, lock(on), off() }
  function keyboard(ctx, o) {
    var rows = o.rows || W.keyboard, el = h('div.vrb-kb' + (o.cls ? '.' + o.cls : ''), { dir: dir() });
    var keys = {}, locked = false;
    function key(label, cls, fn, aria) {
      var b = h('button.vrb-key' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': aria || null });
      if (typeof label === 'string') b.textContent = label; else b.appendChild(label);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!locked) fn(); });
      b.addEventListener('click', function (e) { if (e.detail === 0 && !locked) fn(); });   // keyboard / switch access
      return b;
    }
    rows.forEach(function (row, ri) {
      var r = h('div.vrb-kb-row.r' + (ri + 1)), last = ri === rows.length - 1;
      if (last && o.onEnter) r.appendChild(key(o.enterLabel || t('OK'), 'wide.go', o.onEnter));
      else if (last && !o.bare) r.appendChild(h('span.vrb-key-gap'));
      row.split('').forEach(function (ch) {
        keys[ch] = key(ch, '', function () { o.onKey(ch); });
        r.appendChild(keys[ch]);
      });
      if (last) r.appendChild(key(backIcon(), 'wide', o.onBack, t('Delete')));
      el.appendChild(r);
    });
    var off = ctx.listen(doc, 'keydown', function (e) {
      if (locked || e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key;
      if (k === 'Backspace') { e.preventDefault(); o.onBack(); }
      else if (k === 'Enter') { if (o.onEnter) { e.preventDefault(); o.onEnter(); } }
      else if (k && k.length === 1) { k = k.toLowerCase(); if (keys[k]) { e.preventDefault(); o.onKey(k); } }
    });
    return {
      el: el, off: off,
      lock: function (on) { locked = on !== false; el.classList.toggle('off', locked); }
    };
  }
  // the line that shows what is being typed
  function typedLine() {
    var txt = h('span.vrb-typed-text', { dir: dir() }), el = h('div.vrb-typed', [txt, h('span.vrb-caret')]);
    return { el: el, set: function (s) { txt.textContent = s; } };
  }

  // ═══ Anagram ════════════════════════════════════════════════════════════
  MR.ask['vrb-anagram'] = function (ctx, p) {
    var n = p.letters.length, per = n <= 6 ? n : Math.ceil(n / 2);
    return ctx.until(function (resolve) {
      var f = ui.frame(ctx.el, { q: t('Make a word'), note: t('Use every letter') });
      var slots = h('div.vrb-slots', { dir: dir(), style: { '--n': String(n) } });
      var tray = h('div.vrb-tray', { dir: dir(), style: { '--per': String(per) } });
      var msg = message(), placed = [], slotEls = [], trayEls = [], done = false, busy = false, t0 = ctx.now(), i;

      function render() {
        for (var j = 0; j < n; j++) {
          var k = placed[j];
          slotEls[j].textContent = k == null ? '' : p.letters.charAt(k);
          slotEls[j].classList.toggle('full', k != null);
        }
        trayEls.forEach(function (b, k) { b.classList.toggle('used', placed.indexOf(k) >= 0); });
      }
      function place(k) {
        if (done || busy || placed.indexOf(k) >= 0) return;
        placed.push(k); msg.say('');
        render();
        if (placed.length === n) check();
      }
      function take(j) {
        if (done || busy || j >= placed.length) return;
        placed.splice(j, 1);
        render();
      }
      function check() {
        var word = placed.map(function (k) { return p.letters.charAt(k); }).join('');
        if (p.answers.indexOf(word) >= 0 || W.has(word)) return finish(true, word);
        msg.say(t('Not a word. Try again.'), 'bad'); shake(slots);
        busy = true;
        setTimeout(function () { busy = false; if (!done) { placed = []; render(); } }, 450 / speed());
      }
      function finish(ok, word, why) {
        if (done) return;
        done = true; dl.stop(); off();
        var ms = ctx.now() - t0, show = ok ? word : p.a;
        ctx.feedback(ok);
        for (var j = 0; j < n; j++) {
          slotEls[j].textContent = show.charAt(j);
          slotEls[j].classList.add('full', ok ? 'right' : 'shown');
        }
        tray.classList.add('off');
        msg.say(ok ? '' : (why || t('Here is the word')), 'note');
        ui.clear(f.foot);
        var also = p.answers.filter(function (w) { return w !== show; }).slice(0, 4);
        MR.ask.verdict(ctx, f.foot, ok, { label: false, steps: also.length ? [t('Also: {w}', { w: also.join(', ') })] : null })
          .then(function () { resolve({ ok: ok, ms: ms }); }, function () {});
      }

      for (i = 0; i < n; i++) {
        (function (i) {
          var s = h('button.vrb-slot', { type: 'button', on: { click: function () { take(i); } } });
          var b = h('button.vrb-let', { type: 'button', text: p.letters.charAt(i) });
          b.addEventListener('pointerdown', function (e) { e.preventDefault(); place(i); });
          b.addEventListener('click', function (e) { if (e.detail === 0) place(i); });
          slotEls.push(s); slots.appendChild(s);
          trayEls.push(b); tray.appendChild(b);
        })(i);
      }
      var dl = deadline(ctx, p.limit, function () { finish(false, null, t('Time is up')); });
      f.stage.appendChild(slots); f.stage.appendChild(msg.el); f.stage.appendChild(tray);
      f.foot.appendChild(dl.el);
      f.foot.appendChild(h('div.vrb-actions', [
        button(t('Shuffle'), '', function () {
          if (done) return;
          var kids = trayEls.slice(), a, b, x;
          for (a = kids.length - 1; a > 0; a--) { b = Math.floor(Math.random() * (a + 1)); x = kids[a]; kids[a] = kids[b]; kids[b] = x; }
          kids.forEach(function (el) { tray.appendChild(el); });
        }),
        button(t('Clear'), '', function () { if (!done && !busy) { placed = []; render(); } }),
        button(t('Give up'), '', function () { finish(false); })
      ]));
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (done || e.ctrlKey || e.metaKey || e.altKey) return;
        var k = e.key;
        if (k === 'Backspace') { e.preventDefault(); take(placed.length - 1); return; }
        if (!k || k.length !== 1) return;
        k = k.toLowerCase();
        for (var j = 0; j < n; j++) if (p.letters.charAt(j) === k && placed.indexOf(j) < 0) { place(j); break; }
      });
      ctx.auto(function (mode) {
        if (mode === 'wrong') return finish(false);
        p.a.split('').forEach(function (ch) {
          for (var j = 0; j < n; j++) if (p.letters.charAt(j) === ch && placed.indexOf(j) < 0) { place(j); break; }
        });
      });
    });
  };

  // ═══ Missing vowels ═════════════════════════════════════════════════════
  MR.ask['vrb-vowels'] = function (ctx, p) {
    var type = p.mode === 'type';
    return ctx.until(function (resolve) {
      var f = ui.frame(ctx.el, {
        q: type ? t('Which word lost its vowels?') : t('Fill in the vowels'),
        note: p.hint ? t('Hint: {c}', { c: t(p.hint) }) : (type ? t('Type the whole word') : '')
      });
      var msg = message(), done = false, busy = false, t0 = ctx.now(), kb, row, line, typed = '', cells = [], blanks = [], filled = [];

      function current() {
        if (type) return typed;
        var out = p.skel.split('');
        blanks.forEach(function (pos, i) { out[pos] = filled[i] || '_'; });
        return out.join('');
      }
      function render() {
        if (type) { line.set(typed); return; }
        blanks.forEach(function (pos, i) {
          cells[pos].textContent = filled[i] || '';
          cells[pos].classList.toggle('cur', i === filled.length);
          cells[pos].classList.toggle('full', i < filled.length);
        });
      }
      function check() {
        var word = current();
        if (V.fitsWord(p, word)) return finish(true, word);
        shake(row);
        if (type) { msg.say(W.has(word) ? t('The consonants have to stay as they are') : t('Not in my word list'), 'bad'); return; }
        msg.say(t('Not a word. Try again.'), 'bad');
        busy = true;
        setTimeout(function () { busy = false; if (!done) { filled = []; render(); } }, 450 / speed());
      }
      function onKey(ch) {
        if (done || busy) return;
        msg.say('');
        if (type) { if (typed.length < 15) typed += ch; render(); return; }
        if (filled.length >= blanks.length) return;
        filled.push(ch); render();
        if (filled.length === blanks.length) check();
      }
      function onBack() {
        if (done || busy) return;
        if (type) typed = typed.slice(0, -1); else filled.pop();
        render();
      }
      function finish(ok, word, why) {
        if (done) return;
        done = true; dl.stop(); kb.off(); kb.lock();
        var ms = ctx.now() - t0;
        ctx.feedback(ok);
        row.classList.add(ok ? 'right' : 'missed');
        msg.say(ok ? '' : (why || ''), 'note');
        ui.clear(f.foot);
        var also = p.answers.filter(function (w) { return w !== p.a; }).slice(0, 4);
        MR.ask.verdict(ctx, f.foot, ok, { answer: wordEl(p.a), steps: also.length ? [t('Also: {w}', { w: also.join(', ') })] : null })
          .then(function () { resolve({ ok: ok, ms: ms }); }, function () {});
      }

      if (type) {
        row = h('div.vrb-stack', [h('div.vrb-skel', { dir: dir(), text: p.skel }), (line = typedLine()).el]);
        kb = keyboard(ctx, { onKey: onKey, onBack: onBack, onEnter: function () { if (!done && typed) check(); } });
      } else {
        row = h('div.vrb-word', { dir: dir(), style: { '--n': String(p.skel.length) } });
        p.skel.split('').forEach(function (ch, i) {
          var blank = ch === '_', c = h('span.vrb-cell' + (blank ? '.blank' : ''), { text: blank ? '' : ch });
          if (blank) blanks.push(i);
          cells.push(c); row.appendChild(c);
        });
        kb = keyboard(ctx, { rows: [W.vowels], cls: 'vowels', bare: true, onKey: onKey, onBack: onBack });
      }
      var dl = deadline(ctx, p.limit, function () { finish(false, null, t('Time is up')); });
      f.stage.appendChild(row); f.stage.appendChild(msg.el);
      f.foot.appendChild(dl.el); f.foot.appendChild(kb.el);
      f.foot.appendChild(h('div.vrb-actions', [button(t('Give up'), '', function () { finish(false); })]));
      render();
      ctx.auto(function (mode) {
        if (mode === 'wrong') return finish(false);
        if (type) { typed = p.a; render(); check(); return; }
        blanks.forEach(function (pos) { onKey(p.a.charAt(pos)); });
      });
    });
  };

  // ═══ Word ladder ════════════════════════════════════════════════════════
  MR.ask['vrb-ladder'] = function (ctx, p) {
    var n = p.from.length;
    return ctx.until(function (resolve) {
      var f = ui.frame(ctx.el, { q: t('Turn {a} into {b}', { a: W.upper(p.from), b: W.upper(p.to) }) });
      var trail = h('div.vrb-trail', { dir: dir() }), row = h('div.vrb-word.pick', { dir: dir(), style: { '--n': String(n) } });
      var goal = h('div.vrb-word.goal', { dir: dir(), style: { '--n': String(n) } });
      var msg = message(), cur = p.from, rungs = [p.from], sel = 0, done = false, t0 = ctx.now(), cells = [], goals = [], i;

      function nextDiff(from) {
        for (var k = 0; k < n; k++) { var j = (from + k) % n; if (cur.charAt(j) !== p.to.charAt(j)) return j; }
        return from % n;
      }
      function render() {
        f.note.textContent = t('Moves left: {k}', { k: p.max - (rungs.length - 1) });
        for (var j = 0; j < n; j++) {
          cells[j].textContent = cur.charAt(j);
          cells[j].classList.toggle('sel', j === sel && !done);
          cells[j].classList.toggle('ok', cur.charAt(j) === p.to.charAt(j));
          goals[j].classList.toggle('ok', cur.charAt(j) === p.to.charAt(j));
        }
        trail.textContent = rungs.slice(0, -1).join(' \u203A ');
      }
      function change(ch) {
        if (done || cur.charAt(sel) === ch) return;
        var next = cur.slice(0, sel) + ch + cur.slice(sel + 1);
        if (!W.has(next)) { msg.say(t('{w} is not a word', { w: W.upper(next) }), 'bad'); shake(row); return; }
        if (rungs.indexOf(next) >= 0) { msg.say(t('You have already been there'), 'bad'); shake(row); return; }
        cur = next; rungs.push(next); msg.say('');
        if (cur === p.to) return finish(true);
        if (rungs.length - 1 >= p.max) return finish(false, t('Out of moves'));
        if (cur.charAt(sel) === p.to.charAt(sel)) sel = nextDiff(sel);
        render();
      }
      function undo() {
        if (done || rungs.length < 2) return;
        rungs.pop(); cur = rungs[rungs.length - 1]; msg.say('');
        render();
      }
      function finish(ok, why) {
        if (done) return;
        done = true; dl.stop(); kb.off(); kb.lock(); offKeys();
        var ms = ctx.now() - t0;
        ctx.feedback(ok);
        render();
        row.classList.add(ok ? 'right' : 'missed');
        msg.say(ok ? '' : (why || ''), 'note');
        ui.clear(f.foot);
        MR.ask.verdict(ctx, f.foot, ok, { label: 'One way', answer: wordEl([p.from].concat(p.sol).join(' \u203A '), 'chain') })
          .then(function () { resolve({ ok: ok, ms: ms }); }, function () {});
      }

      for (i = 0; i < n; i++) {
        (function (i) {
          var c = h('button.vrb-cell', { type: 'button', on: { click: function () { if (!done) { sel = i; render(); } } } });
          cells.push(c); row.appendChild(c);
          goals.push(h('span.vrb-cell', { text: p.to.charAt(i) })); goal.appendChild(goals[i]);
        })(i);
      }
      sel = nextDiff(0);
      var kb = keyboard(ctx, { onKey: change, onBack: undo });
      var offKeys = ctx.listen(doc, 'keydown', function (e) {
        if (done) return;
        if (e.key === 'ArrowLeft') { sel = (sel + n - 1) % n; render(); }
        else if (e.key === 'ArrowRight') { sel = (sel + 1) % n; render(); }
      });
      var dl = deadline(ctx, p.limit, function () { finish(false, t('Time is up')); });
      f.stage.appendChild(trail); f.stage.appendChild(row);
      f.stage.appendChild(h('div.vrb-arrow', { text: '\u2193' }));
      f.stage.appendChild(goal); f.stage.appendChild(msg.el);
      f.foot.appendChild(dl.el); f.foot.appendChild(kb.el);
      f.foot.appendChild(h('div.vrb-actions', [
        button(t('Undo'), '', undo),
        button(t('Give up'), '', function () { finish(false); })
      ]));
      render();
      ctx.auto(function (mode) {
        if (mode === 'wrong') return finish(false);
        var at = p.from;
        p.sol.forEach(function (w) {
          for (var j = 0; j < n; j++) if (w.charAt(j) !== at.charAt(j)) { sel = j; change(w.charAt(j)); break; }
          at = w;
        });
      });
    });
  };

  // ═══ Reading span ═══════════════════════════════════════════════════════
  // one sentence: does it make sense?
  function judge(ctx, s, i, k, pace) {
    return ctx.until(function (resolve) {
      var f = ui.frame(ctx.el, { q: t('Does it make sense?'), note: t('Sentence {i} of {k}', { i: i + 1, k: k }) });
      var done = false, t0 = ctx.now();
      var yes = h('button.opt', { type: 'button', text: t('Makes sense'), on: { click: function () { pick(true); } } });
      var no = h('button.opt', { type: 'button', text: t('Nonsense'), on: { click: function () { pick(false); } } });
      function pick(v) {
        if (done) return;
        done = true; dl.stop(); off();
        var ok = v === s.sense, ms = ctx.now() - t0;
        yes.disabled = no.disabled = true;
        if (v != null) (v ? yes : no).classList.add(ok ? 'right' : 'wrong');
        else (s.sense ? yes : no).classList.add('right');
        ctx.wait(ok ? 220 : 650).then(function () { resolve({ ok: ok, ms: ms }); }, function () {});
      }
      var dl = deadline(ctx, pace / 1000, function () { pick(null); });
      var off = ctx.listen(doc, 'keydown', function (e) {
        if (e.key === 'ArrowLeft' || e.key === '1') pick(true);
        else if (e.key === 'ArrowRight' || e.key === '2') pick(false);
      });
      f.stage.appendChild(h('div.vrb-sentence', { dir: dir(), text: s.text }));
      f.foot.appendChild(dl.el);
      f.foot.appendChild(h('div.opts.row.vrb-judge', [yes, no]));
      ctx.auto(function (mode) { pick(mode === 'wrong' ? !s.sense : s.sense); });
    });
  }
  // the last words, in order
  function recall(ctx, p) {
    var k = p.sents.length, want = p.sents.map(function (s) { return s.last; });
    return ctx.until(function (resolve) {
      var f = ui.frame(ctx.el, { q: t('Tap the last words in order'), note: t('{k} words', { k: k }) });
      var seq = h('ol.vrb-seq', { dir: dir() }), pills = h('div.pill-row.vrb-pills', { dir: dir() });
      var picked = [], slots = [], btns = {}, done = false, t0 = ctx.now(), i;
      function render() {
        for (var j = 0; j < k; j++) {
          slots[j].textContent = picked[j] || '';
          slots[j].classList.toggle('full', !!picked[j]);
        }
        p.tiles.forEach(function (w) { btns[w].disabled = picked.indexOf(w) >= 0; });
      }
      function tap(w) {
        if (done || picked.indexOf(w) >= 0 || picked.length >= k) return;
        picked.push(w); render();
        if (picked.length === k) finish();
      }
      function undo() { if (!done && picked.length) { picked.pop(); render(); } }
      function finish() {
        done = true;
        var right = 0, ms = ctx.now() - t0;
        for (var j = 0; j < k; j++) {
          var ok = picked[j] === want[j];
          if (ok) right++;
          slots[j].classList.add(ok ? 'right' : 'wrong');
        }
        resolve({ right: right, ms: ms, foot: f.foot });
      }
      for (i = 0; i < k; i++) { slots.push(h('li.vrb-seq-slot')); seq.appendChild(slots[i]); }
      p.tiles.forEach(function (w) {
        btns[w] = h('button.pill', { type: 'button', text: w, on: { click: function () { tap(w); } } });
        pills.appendChild(btns[w]);
      });
      f.stage.appendChild(seq); f.stage.appendChild(pills);
      f.foot.appendChild(h('div.vrb-actions', [button(t('Undo'), '', undo)]));
      ctx.auto(function (mode) {
        // wrong: the same words, each one place too early
        (mode === 'wrong' ? want.slice(1).concat(p.lures.slice(0, 1)) : want).forEach(tap);
      });
    });
  }
  MR.ask['vrb-span'] = async function (ctx, p) {
    var k = p.sents.length, sensed = 0, spent = 0, i, r;
    for (i = 0; i < k; i++) {
      r = await judge(ctx, p.sents[i], i, k, p.pace);
      if (r.ok) sensed++;
      spent += r.ms;
    }
    var rec = await recall(ctx, p);
    var need = k - Math.max(1, Math.floor(k / 4));          // sentences that must be judged right
    var careless = sensed < need, score = rec.right / k * (careless ? 0.5 : 1);
    var ok = rec.right === k && !careless;
    ctx.feedback(ok);
    ui.clear(rec.foot);
    var steps = [];
    if (rec.right < k) steps.push(p.sents.map(function (s) { return s.last; }).join(' \u203A '));
    if (careless) steps.push(t('Sentences judged right: {a} of {k}. Too many slips halve the score.', { a: sensed, k: k }));
    await MR.ask.verdict(ctx, rec.foot, ok, { label: rec.right < k ? 'The order was' : 'Careful', steps: steps });
    return { score: score, ms: spent + rec.ms };
  };

  // ═══ Fluency: a timed round of typing words ═════════════════════════════
  function clock(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }
  function fluencyPrompt(p) {
    if (p.mode === 'category') return t(W.categories[p.cat].name);
    var l = W.upper(p.letters);
    if (p.mode === 'ends') return t('Words that end with {l}', { l: l });
    if (p.mode === 'has') return t('Words with {l} inside, not first', { l: l });
    return t('Words that start with {l}', { l: l });
  }
  MR.registerEngine('vrb-fluency', {
    run: async function (ctx) {
      var p = ctx.skill.gen(ctx.level, ctx.rng), cat = p.mode === 'category' ? W.categories[p.cat] : null;
      var total = p.secs * 1000, t0 = ctx.now(), over = false, found = [], stems = {}, finish;
      var f = ui.frame(ctx.el, {
        q: fluencyPrompt(p),
        note: cat ? t('Name as many as you can') : t('{n} letters or more. No names.', { n: p.min })
      });
      var count = h('b.vrb-count', { dir: 'ltr' }), time = h('span.vrb-clock', { dir: 'ltr' });
      var list = h('div.vrb-found', { dir: dir() }), line = typedLine(), msg = message(), typed = '';
      var show = function (w) { return cat && cat.proper ? W.title(w) : w; };

      function update() {
        var left = total - (ctx.now() - t0) * speed();
        ctx.progress(Math.min(total, total - left), total);
        ctx.status(clock(left));
        time.textContent = clock(left);
        time.classList.toggle('low', left <= 10000);
        return left;
      }
      function tally() {
        count.textContent = found.length + ' / ' + p.target;
        count.classList.toggle('met', found.length >= p.target);
      }
      // returns true when the word was accepted
      function submit(w) {
        var key, stem;
        if (over || !w) return false;
        if (cat) {
          key = V.catMatch(p.cat, w);
          if (!key) { msg.say(t('Not on my list. No harm done.'), 'note'); return false; }
          if (stems[key]) { msg.say(t('Already used'), 'note'); return false; }
        } else {
          if (w.length < p.min) { msg.say(t('Too short'), 'bad'); return false; }
          if (!V.fluent(p, w)) { msg.say(t('Does not fit the rule'), 'bad'); ctx.feedback(false); return false; }
          if (!W.has(w)) { msg.say(t('Not in my word list'), 'bad'); ctx.feedback(false); return false; }
          key = W.stem(w);
          if (stems[key] || stems[w]) { msg.say(t('Too close to one you have'), 'note'); return false; }
          stems[w] = 1;
        }
        stems[key] = 1; found.push(w);
        list.insertBefore(h('span.vrb-chip', { text: show(cat ? key : w) }), list.firstChild);
        msg.say(''); tally(); MR.audio.play('good');
        return true;
      }
      var kb = keyboard(ctx, {
        onKey: function (ch) { if (!over && typed.length < 15) { typed += ch; line.set(typed); msg.say(''); } },
        onBack: function () { if (!over) { typed = typed.slice(0, -1); line.set(typed); } },
        onEnter: function () { if (over || !typed) return; submit(typed); typed = ''; line.set(''); }
      });
      f.stage.appendChild(h('div.vrb-flu-top', [h('span.vrb-flu-count', [count]), time,
        h('button.btn.ghost.vrb-done', { type: 'button', text: t('Done'), on: { click: function () { finish(); } } })]));
      f.stage.appendChild(list);
      f.stage.appendChild(line.el); f.stage.appendChild(msg.el);
      f.foot.appendChild(kb.el);
      tally(); update();

      var ended = ctx.until(function (resolve) { finish = function () { if (!over) { over = true; resolve(); } }; });
      (async function () {
        try { while (!over) { await ctx.wait(200); if (update() <= 0) finish(); } } catch (e) { /* round was quit */ }
      })();
      ctx.auto(function (mode) {
        if (mode === 'wrong') { submit('zzzz'); return finish(); }
        var need = Math.ceil(p.target * 1.2), src = cat ? cat.items.concat(cat.also) : W.tier(0).concat(W.tier(1), W.all());
        for (var i = 0; i < src.length && found.length < need; i++) {
          if (cat || (V.fluent(p, src[i]) && src[i].length >= p.min)) submit(src[i]);
        }
        finish();
      });
      await ended;

      kb.off(); kb.lock();
      var n = found.length, used = (ctx.now() - t0) * speed();
      ctx.feedback(n >= p.target);
      // a few they could have used
      var more = [], pool = cat ? cat.items : W.tier(0).concat(W.tier(1)), start = Math.floor(Math.random() * pool.length);
      for (var j = 0; j < pool.length && more.length < 6; j++) {
        var w = pool[(start + j * 7) % pool.length];
        if (more.indexOf(w) >= 0) continue;
        if (cat ? !stems[w] : (V.fluent(p, w) && !stems[w] && !stems[W.stem(w)])) more.push(w);
      }
      ui.clear(f.foot);
      line.el.classList.add('vrb-hide'); msg.say('');
      f.note.textContent = t('{n} found. Target: {k}.', { n: n, k: p.target });
      await MR.ask.verdict(ctx, f.foot, false, { always: true, label: more.length ? 'A few more' : false,
        answer: more.length ? wordEl(more.map(show).join(', '), 'more') : null });
      return { score: Math.min(1, n / p.target), fast: n >= Math.ceil(p.target * 1.2), ms: n ? Math.min(used, total) / n : 0 };
    }
  });

  // ═══ Multiple-choice word skills: draw text with the pack's direction ═══
  MR.skillsIn('verbal').forEach(function (s) {
    if (s.engine !== 'choice') return;
    s.renderQ = function (p, el) {
      el.textContent = p.q;
      el.setAttribute('dir', dir());
      el.classList.add(p.big ? 'mid' : 'wordy');
      if (p.big) el.classList.add('vrb-q');
    };
    s.renderOpt = function (p, i, el) { el.textContent = p.options[i]; el.setAttribute('dir', 'auto'); el.classList.add('vrb-opt'); };
  });
})(window);
