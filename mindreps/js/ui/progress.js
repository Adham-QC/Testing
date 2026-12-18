/* MindReps — Progress screen and the weekly check-up.
 *
 * Charts follow a few fixed rules: one hue, thin marks, values in text ink,
 * a tap readout instead of hover (this is a phone app), and every figure is
 * also available as plain text for screen readers. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, svg = ui.svg, doc = g.document;
  var DAYMS = 86400000;

  function fmtDate(day, long) {
    var d = MR.clock.date(day);
    try {
      return d.toLocaleDateString(MR.lang, long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });
    } catch (e) { return d.getDate() + '/' + (d.getMonth() + 1); }
  }
  function monthName(day) {
    try { return MR.clock.date(day).toLocaleDateString(MR.lang, { month: 'short' }); } catch (e) { return ''; }
  }
  function mins(ms) {
    var m = Math.round(ms / 60000);
    if (m < 60) return MR.t('{n} min', { n: m });
    return MR.t('{h}h {m}m', { h: Math.floor(m / 60), m: m % 60 });
  }
  function accOf(rec) { return rec && rec.r ? Math.round(100 * rec.s / rec.r) : null; }
  function tile(value, label, extra) {
    return h('div.stat', [h('span.stat-v', { text: value, dir: 'ltr' }), h('span.stat-l', { text: label }), extra || null]);
  }
  function card(title, sub, kids) {
    return h('section.card.prg-card', [h('div.prg-hd', [h('h3.prg-title', { text: title }), sub ? h('div.prg-sub', { text: sub }) : null])].concat(kids || []));
  }

  // ── Practice calendar: last 12 weeks, one cell a day ───────────────────
  function calendar() {
    var today = MR.clock.day(), days = MR.state.days;
    // weekday of today, Monday = 0
    var wd = (MR.clock.date(today).getDay() + 6) % 7;
    var WEEKS = 12, start = today - wd - (WEEKS - 1) * 7;
    var readout = h('div.prg-readout', { 'aria-live': 'polite' });
    function describe(day) {
      var rec = days[day];
      if (!rec || !rec.r) return fmtDate(day, true) + ' \u00B7 ' + MR.t('no practice');
      var parts = [fmtDate(day, true), MR.t(rec.r === 1 ? '{n} round' : '{n} rounds', { n: rec.r }), accOf(rec) + '%'];
      if (rec.done) parts.push(MR.t('workout done'));
      return parts.join(' \u00B7 ');
    }
    var grid = h('div.prg-cal', { dir: 'ltr', role: 'group', 'aria-label': MR.t('Practice in the last 12 weeks') });
    var months = h('div.prg-cal-months', { dir: 'ltr', 'aria-hidden': 'true' });
    var selected = null, lastMonth = -1;
    for (var w = 0; w < WEEKS; w++) {
      var col = h('div.prg-cal-col');
      var first = start + w * 7, mo = MR.clock.date(first).getMonth();
      // name a month where it starts; the first column only if that month runs on into the next column
      var named = w === 0 ? MR.clock.date(first + 7).getMonth() === mo : mo !== lastMonth && w < WEEKS - 1;
      months.appendChild(h('span', { text: named ? monthName(first) : '' }));
      lastMonth = mo;
      for (var d = 0; d < 7; d++) {
        (function (day) {
          var rec = days[day], lvl = day > today ? 'future' : !rec || !rec.r ? 'l0' : rec.done ? 'l2' : 'l1';
          var cell = h('button.prg-cell.' + lvl + (day === today ? '.today' : ''), { type: 'button', 'aria-label': describe(day), disabled: day > today });
          cell.addEventListener('click', function () {
            if (selected) selected.classList.remove('sel');
            selected = cell; cell.classList.add('sel');
            readout.textContent = describe(day);
          });
          col.appendChild(cell);
        })(first + d);
      }
      grid.appendChild(col);
    }
    readout.textContent = describe(today);
    var legend = h('div.prg-legend', [
      h('span', [h('i.prg-key.l0'), MR.t('none')]), h('span', [h('i.prg-key.l1'), MR.t('some practice')]), h('span', [h('i.prg-key.l2'), MR.t('workout done')])
    ]);
    var labels = h('div.prg-cal-days', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var name = '';
      if (i % 2 === 0) { try { name = new Date(2024, 0, 1 + i).toLocaleDateString(MR.lang, { weekday: 'narrow' }); } catch (e) { name = 'MTWTFSS'[i]; } }
      return h('span', { text: name });
    }));
    return card(MR.t('Practice calendar'), MR.t('Last 12 weeks. Tap a day.'), [
      h('div.prg-cal-wrap', { dir: 'ltr' }, [h('div.prg-cal-side', [h('span.prg-cal-gap'), labels]), h('div.prg-cal-main', [months, grid])]),
      readout, legend
    ]);
  }

  // ── Accuracy over the last 30 days (line, one series) ──────────────────
  function accuracyChart() {
    var today = MR.clock.day(), SPAN = 30, pts = [];
    for (var d = today - SPAN + 1; d <= today; d++) {
      var a = accOf(MR.state.days[d]);
      if (a != null) pts.push({ day: d, v: a, r: MR.state.days[d].r });
    }
    if (pts.length < 2) {
      return card(MR.t('Accuracy'), MR.t('Last 30 days'), [h('p.muted', { text: MR.t('Train on two different days and your trend line shows up here.') })]);
    }
    var W = 320, H = 150, L = 30, R = 12, T = 12, B = 22;
    var lo = Math.min(60, Math.floor(Math.min.apply(null, pts.map(function (p) { return p.v; })) / 10) * 10), hi = 100;
    function x(day) { return L + (W - L - R) * (day - (today - SPAN + 1)) / (SPAN - 1); }
    function y(v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); }
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'prg-chart', role: 'img',
      'aria-label': MR.t('Accuracy per day over the last 30 days. Latest: {v}%.', { v: pts[pts.length - 1].v }) });
    // recessive grid + clean ticks
    var step = hi - lo > 40 ? 20 : 10;
    for (var t = lo; t <= hi; t += step) {
      root.appendChild(svg('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: 'prg-grid' }));
      var tx = svg('text', { x: L - 6, y: y(t) + 3.5, class: 'prg-tick', 'text-anchor': 'end' }); tx.textContent = t + '%'; root.appendChild(tx);
    }
    [today - SPAN + 1, today - 15, today].forEach(function (day, i) {
      var tx = svg('text', { x: x(day), y: H - 5, class: 'prg-tick', 'text-anchor': i === 0 ? 'start' : i === 2 ? 'end' : 'middle' });
      tx.textContent = i === 2 ? MR.t('today') : fmtDate(day); root.appendChild(tx);
    });
    // the level-up line: a named reference, dashed, in text ink
    // (its name sits in a key under the chart: inside the plot it would collide with the data)
    if (85 > lo) root.appendChild(svg('line', { x1: L, x2: W - R, y1: y(85), y2: y(85), class: 'prg-ref' }));
    root.appendChild(svg('polyline', { class: 'prg-line', points: pts.map(function (p) { return x(p.day).toFixed(1) + ',' + y(p.v).toFixed(1); }).join(' ') }));
    var cross = svg('line', { y1: T, y2: H - B, class: 'prg-cross', visibility: 'hidden' });
    root.appendChild(cross);
    var dots = pts.map(function (p, i) {
      var c = svg('circle', { cx: x(p.day), cy: y(p.v), r: i === pts.length - 1 ? 4.5 : 3, class: 'prg-dot' });
      root.appendChild(c); return c;
    });
    var readout = h('div.prg-readout', { 'aria-live': 'polite' });
    function show(i) {
      var p = pts[i];
      dots.forEach(function (c, j) { c.setAttribute('r', j === i ? 5 : j === pts.length - 1 ? 4.5 : 3); });
      cross.setAttribute('x1', x(p.day)); cross.setAttribute('x2', x(p.day)); cross.setAttribute('visibility', 'visible');
      ui.clear(readout);
      readout.appendChild(h('strong', { text: p.v + '%', dir: 'ltr' }));
      readout.appendChild(doc.createTextNode(' \u00B7 ' + fmtDate(p.day, true) + ' \u00B7 ' + MR.t(p.r === 1 ? '{n} round' : '{n} rounds', { n: p.r })));
    }
    // the pointer only has to be closest in x, never on the line itself
    function pick(e) {
      var box = root.getBoundingClientRect();
      var px = (e.clientX - box.left) / box.width * W, best = 0;
      pts.forEach(function (p, i) { if (Math.abs(x(p.day) - px) < Math.abs(x(pts[best].day) - px)) best = i; });
      show(best);
    }
    root.addEventListener('pointerdown', pick);
    root.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) pick(e); });
    show(pts.length - 1);
    // same numbers as text, for screen readers
    var table = h('table.sr-only', [h('caption', { text: MR.t('Accuracy per day') })].concat(pts.map(function (p) {
      return h('tr', [h('th', { text: fmtDate(p.day, true) }), h('td', { text: p.v + '%' })]);
    })));
    var key = h('div.prg-legend', [h('span', [h('i.prg-key-dash'), MR.t('85%: the mark that moves you up a level')])]);
    return card(MR.t('Accuracy'), MR.t('Share of answers right, per day, last 30 days'), [root, readout, key, table]);
  }

  // ── Stars by area: ranked bars, one hue, value at the tip ──────────────
  function areas() {
    var rows = MR.DOMAINS.map(function (d) {
      var skills = MR.skillsIn(d.id).filter(function (s) { return !s.hidden; });
      var levels = 0;
      skills.forEach(function (s) { var st = MR.state.skills[s.id]; if (st) levels += Math.max(0, st.lv - 1); });
      return { d: d, n: skills.length, stars: MR.levels.totalStars(d.id), levels: levels };
    }).filter(function (r) { return r.n > 0; });
    var max = Math.max.apply(null, rows.map(function (r) { return r.stars; }).concat([1]));
    rows.sort(function (a, b) { return b.stars - a.stars; });
    var list = h('div.prg-bars', { role: 'list' });
    rows.forEach(function (r) {
      list.appendChild(h('button.prg-bar-row', { type: 'button', role: 'listitem',
        'aria-label': MR.t('{area}: {n} stars, {k} levels cleared', { area: MR.t(r.d.name), n: r.stars, k: r.levels }),
        on: { click: function () { MR.app.go('#/train/' + r.d.id); } } }, [
        h('span.prg-bar-name', { text: MR.t(r.d.name) }),
        h('span.prg-bar-track', { dir: 'ltr' }, [h('span.prg-bar-fill', { style: { width: (r.stars ? Math.max(2, 100 * r.stars / max) : 0) + '%' } })]),
        h('span.prg-bar-val', { text: String(r.stars), dir: 'ltr' })
      ]));
    });
    return card(MR.t('Stars by area'), MR.t('Tap an area to train it'), [list]);
  }

  // ── Weekly check-up tiles ──────────────────────────────────────────────
  function benchCard() {
    var hist = MR.state.bench, last = hist[hist.length - 1], prev = hist[hist.length - 2];
    var DEF = [
      { i: 1, label: 'sums in 60 s', up: true, fmt: function (v) { return String(v); } },
      { i: 2, label: 'digit span', up: true, fmt: function (v) { return String(v); } },
      { i: 3, label: 'reaction', up: false, fmt: function (v) { return v + ' ms'; } }
    ];
    var kids = [];
    if (last) {
      var tiles = h('div.stats.prg-bench');
      DEF.forEach(function (def) {
        var extra = [];
        if (prev) {
          var diff = last[def.i] - prev[def.i];
          if (diff !== 0) {
            var good = (diff > 0) === def.up;
            extra.push(h('span.prg-delta.' + (good ? 'good' : 'bad'), { dir: 'ltr',
              'aria-label': MR.t(good ? 'better than last time by {n}' : 'worse than last time by {n}', { n: Math.abs(diff) }),
              text: (diff > 0 ? '\u25B2 ' : '\u25BC ') + Math.abs(diff) }));
          } else extra.push(h('span.prg-delta', { text: MR.t('same') }));
        }
        if (hist.length > 2) extra.push(ui.spark(hist.slice(-12).map(function (r) { return r[def.i]; }), { w: 72, h: 22 }));
        tiles.appendChild(tile(def.fmt(last[def.i]), MR.t(def.label), extra.length ? h('span.prg-tile-extra', extra) : null));
      });
      kids.push(tiles);
      kids.push(h('p.muted.prg-note', { text: MR.t('Measured {date}.', { date: fmtDate(last[0], true) }) + ' ' +
        (prev ? MR.t('Arrows compare with the time before.') : MR.t('Next time you will see the change.')) }));
    } else {
      kids.push(h('p.muted', { text: MR.t('Three quick measurements, about three minutes: sums in a minute, digit span, reaction time. Repeat it weekly and watch the numbers move.') }));
    }
    var due = MR.bench.due();
    kids.push(h('button.btn' + (due ? '.primary' : ''), { text: last ? (due ? MR.t('Take this week\u2019s check-up') : MR.t('Take it again now')) : MR.t('Take the first check-up'),
      on: { click: function () { MR.audio.unlock(); MR.bench.start(); } } }));
    return card(MR.t('Weekly check-up'), last && !due ? MR.t('Next one in {n} days', { n: Math.max(1, 7 - (MR.clock.day() - last[0])) }) : MR.t('Same test every time, so the numbers compare'), kids);
  }

  // ── Skills worth a look ────────────────────────────────────────────────
  function skillLists() {
    var played = MR.skillList.filter(function (s) { var st = MR.state.skills[s.id]; return !s.hidden && st && st.n > 0; });
    if (!played.length) return null;
    function recent(s) {
      var hh = MR.state.skills[s.id].h.slice(-4), t = 0;
      hh.forEach(function (r) { t += r[2]; });
      return hh.length ? Math.round(t / hh.length) : 0;
    }
    function row(s, right) {
      return h('button.row', { on: { click: function () { MR.app.go('#/skill/' + s.id); } } }, [
        ui.badge(s, 'sm'),
        h('div.row-main', [h('div.row-title', { text: MR.t(s.name) }), h('div.row-sub', { text: MR.t('Level {n}', { n: MR.state.skills[s.id].lv }) })]),
        h('span.prg-row-val', { text: right, dir: 'ltr' })
      ]);
    }
    var out = [];
    var weak = played.filter(function (s) { return MR.state.skills[s.id].n >= 2 && recent(s) < 85; })
      .sort(function (a, b) { return recent(a) - recent(b); }).slice(0, 3);
    if (weak.length) {
      out.push(h('h3.group', { text: MR.t('Worth another go') }));
      out.push(h('div.rows', weak.map(function (s) { return row(s, recent(s) + '%'); })));
    }
    var top = played.slice().sort(function (a, b) { return MR.state.skills[b.id].lv - MR.state.skills[a.id].lv; }).slice(0, 5);
    out.push(h('h3.group', { text: MR.t('Your highest levels') }));
    out.push(h('div.rows', top.map(function (s) { return row(s, MR.t('Lv {n}', { n: MR.state.skills[s.id].lv })); })));
    return out;
  }

  MR.progressScreen = function (header) {
    var el = h('div.screen', [header(MR.t('Progress'))]);
    var days = MR.state.days, trained = 0, ms = 0, rounds = 0, k;
    for (k in days) if (days[k].r) { trained++; ms += days[k].ms || 0; rounds += days[k].r; }
    var s = MR.state.streak;
    el.appendChild(h('div.stats', [
      tile(String(MR.streak.current()), MR.t('day streak'), s.freezes ? h('span.prg-delta', { text: MR.t(s.freezes === 1 ? '{n} freeze saved' : '{n} freezes saved', { n: s.freezes }) }) : null),
      tile(String(s.best), MR.t('best streak')),
      tile(String(trained), MR.t('days trained'))
    ]));
    el.appendChild(h('div.stats', [
      tile(String(rounds), MR.t('rounds')),
      tile(String(MR.levels.totalStars()), MR.t('stars')),
      tile(mins(ms), MR.t('time trained'))
    ]));
    el.appendChild(calendar());
    el.appendChild(accuracyChart());
    el.appendChild(benchCard());
    el.appendChild(areas());
    ui.add(el, skillLists());
    return el;
  };

  // ── Weekly check-up: flow and engines ──────────────────────────────────
  MR.bench = {
    pending: null,
    due: function () {
      var hist = MR.state.bench, last = hist[hist.length - 1];
      return !last || MR.clock.day() - last[0] >= 7;
    },
    start: function () {
      MR.bench.pending = {};
      var items = ['bench-sprint', 'bench-span', 'bench-rt'].map(function (id, i) {
        return { k: 'skill', s: id, lv: 1, label: MR.t('Check-up {i} of 3', { i: i + 1 }) };
      });
      return MR.session.start(items, { mode: 'practice' }).then(function () {
        var p = MR.bench.pending; MR.bench.pending = null;
        if (!p || p.sprint == null || p.span == null || p.rt == null) return false;
        MR.state.bench.push([MR.clock.day(), p.sprint, p.span, p.rt]);
        if (MR.state.bench.length > 120) MR.state.bench.splice(0, MR.state.bench.length - 120);
        MR.store.save();
        MR.app.go('#/progress'); MR.app.render();
        ui.toast(MR.t('Check-up saved.'));
        return true;
      });
    }
  };
  function record(key, value) { if (MR.bench.pending) MR.bench.pending[key] = value; }

  MR.registerEngine('bench-sprint', {
    run: async function (ctx) {
      var TOTAL = 60000, right = 0, over = false;
      var bar = h('div.deadline', [h('div.deadline-fill')]);
      bar.firstChild.style.animationDuration = (TOTAL / (MR.debug.speed || 1)) + 'ms';
      var inner = h('div.prg-run');
      ui.clear(ctx.el); ctx.el.appendChild(bar); ctx.el.appendChild(inner);
      var fake = Object.create(ctx); fake.el = inner; fake.skill = null;
      var stop = ctx.wait(TOTAL).then(function () { over = true; return null; });
      while (!over) {
        ctx.status(String(right));
        var p = ctx.skill.gen(1, ctx.rng);
        var r = await Promise.race([MR.ask.numeric(fake, p, { quick: true, plain: true }), stop]);
        if (!r) break;
        if (r.ok) right++;
      }
      record('sprint', right);
      await MR.ask.say(ctx, MR.t('{n} right in a minute', { n: right }), 1500);
      return { unscored: true };
    }
  });

  MR.registerEngine('bench-span', {
    run: async function (ctx) {
      var len = 3, best = 0;
      while (len <= 16) {
        var ok = false;
        for (var attempt = 0; attempt < 2 && !ok; attempt++) {
          ctx.status(String(len));
          var p = ctx.skill.gen(len, ctx.rng);
          await MR.ask.say(ctx, MR.t('{n} digits', { n: len }), 800);
          var big = h('div.big-show', { dir: 'ltr' });
          ui.clear(ctx.el).appendChild(h('div.stage', [big]));
          for (var i = 0; i < p.digits.length; i++) {
            big.textContent = p.digits[i];
            await ctx.wait(800);
            big.textContent = '';
            await ctx.wait(200);
          }
          var r = await MR.ask.numeric(ctx, { q: MR.t('Type them in order'), a: p.digits, fmt: 'str' }, { plain: true });
          ok = r.ok;
        }
        if (!ok) break;
        best = len; len++;
      }
      record('span', best);
      await MR.ask.say(ctx, MR.t('Digit span: {n}', { n: best }), 1500);
      return { unscored: true };
    }
  });

  MR.registerEngine('bench-rt', {
    run: async function (ctx) {
      var p = ctx.skill.gen(1, ctx.rng), times = [], tries = 0;
      var f = ui.frame(ctx.el, { q: MR.t('Tap when it lights up') });
      var pad = h('button.prg-rt', { type: 'button', 'aria-label': MR.t('Tap when it lights up') });
      var msg = h('div.cue');
      f.stage.appendChild(pad); f.stage.appendChild(msg);
      for (var i = 0; i < p.waits.length && tries < 14; i++) {
        tries++;
        ctx.status(Math.min(i + 1, p.waits.length) + '/' + p.waits.length);
        pad.className = 'prg-rt'; msg.textContent = MR.t('Wait\u2026');
        var early = false, armed = true;
        var offEarly = ctx.listen(pad, 'pointerdown', function () { if (armed) early = true; });
        await ctx.wait(p.waits[i]);
        armed = false; offEarly();
        if (early) { msg.textContent = MR.t('Too soon. Wait for the light.'); await ctx.wait(1100); i--; continue; }
        var ms = await ctx.until(function (resolve) {
          var t0 = 0, done = false;
          function hit(e) { if (done || !t0) return; if (e && e.preventDefault) e.preventDefault(); done = true; off1(); off2(); resolve(ctx.now() - t0); }
          var off1 = ctx.listen(pad, 'pointerdown', hit);
          var off2 = ctx.listen(doc, 'keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') hit(e); });
          pad.classList.add('go'); msg.textContent = MR.t('Tap!');
          // start the clock when the lit frame is actually on screen
          g.requestAnimationFrame(function () { t0 = ctx.now(); ctx.auto(function () { hit(); }); });
        });
        ms = Math.round(ms);
        ctx.feedback(true);
        msg.textContent = ms + ' ms';
        if (i > 0) times.push(ms);                 // first go is a warm-up
        await ctx.wait(700);
      }
      var med = Math.round(MR.m.median(times));
      record('rt', med);
      await MR.ask.say(ctx, MR.t('Reaction time: {n} ms', { n: med }), 1500);
      return { unscored: true };
    }
  });

  // invite on the home screen once a week (after the first finished workout)
  MR.homeCards = MR.homeCards || [];
  MR.homeCards.push(function () {
    if (!MR.bench.due() || MR.state.streak.best < 1) return null;
    return h('section.card.row-card', { on: { click: function () { MR.audio.unlock(); MR.bench.start(); } } }, [
      h('span.badge.plain', [ui.icon('gauge')]),
      h('div.row-main', [h('div.row-title', { text: MR.t('Weekly check-up') }), h('div.row-sub', { text: MR.t('Three minutes. See your speed, span and reactions in numbers.') })]),
      ui.icon('next', 'chev')
    ]);
  });
})(window);
