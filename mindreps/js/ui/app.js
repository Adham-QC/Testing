/* MindReps — app shell: hash router, tab bar and the main screens. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document;
  var root, view, tabbar;

  var TABS = [
    { hash: '#/', icon: 'home', label: 'Today' },
    { hash: '#/train', icon: 'train', label: 'Train' },
    { hash: '#/progress', icon: 'chart', label: 'Progress' },
    { hash: '#/more', icon: 'more', label: 'More' }
  ];

  function domainOf(id) { return MR.DOMAINS.filter(function (d) { return d.id === id; })[0]; }
  function link(hash) { return function () { MR.app.go(hash); }; }

  function header(title, back) {
    return h('header.top', [
      back ? h('button.icon-btn', { 'aria-label': MR.t('Back'), on: { click: function () { MR.app.go(back); } } }, [ui.icon('back')]) : null,
      h('h1.top-title', { text: title })
    ]);
  }

  // ── Onboarding ─────────────────────────────────────────────────────────
  function onboarding() {
    var len = MR.state.settings.len;
    var seg = h('div.seg');
    [5, 10, 15, 20].forEach(function (n) {
      var b = h('button.seg-btn' + (n === len ? '.on' : ''), { text: n + ' ' + MR.t('min'), on: { click: function () {
        len = n; Array.prototype.forEach.call(seg.children, function (c) { c.classList.remove('on'); }); b.classList.add('on');
      } } });
      seg.appendChild(b);
    });
    return h('div.onboard', [
      h('div.logo', [h('span.logo-mark', { text: 'M' }), h('span.logo-word', { text: 'MindReps' })]),
      h('h1', { text: MR.t('Daily reps for your head.') }),
      h('ul.onboard-list', [
        h('li', [ui.icon('bolt'), h('span', { text: MR.t('Mental math, memory, focus, logic, spatial thinking and words — about 130 exercises with endless levels.') })]),
        h('li', [ui.icon('clock'), h('span', { text: MR.t('One short workout a day. It adapts to you and brings things back before you forget them.') })]),
        h('li', [ui.icon('chart'), h('span', { text: MR.t('You get better at what you practise, so you practise the real thing. Progress is measured, not made up.') })])
      ]),
      h('div.onboard-pick', [h('div.label', { text: MR.t('How long should a daily workout be?') }), seg]),
      h('button.btn.primary.big', { text: MR.t('Start'), on: { click: function () {
        MR.state.settings.len = len; MR.state.flags.onboarded = 1; MR.state.plan = null;
        MR.store.save(); MR.audio.unlock(); MR.app.go('#/');
        MR.app.render();
      } } })
    ]);
  }

  // ── Today ──────────────────────────────────────────────────────────────
  function planChip(it) {
    var sk = it.k === 'skill' ? MR.skills[it.s] : null;
    var chip = h('span.plan-chip' + (it.done ? '.done' : ''));
    if (sk) chip.appendChild(ui.badge(sk, 'sm'));
    else chip.appendChild(h('span.badge.sm.d-facts', [ui.icon('cards')]));
    if (it.done) chip.appendChild(h('span.plan-tick', [ui.icon('check')]));
    return chip;
  }

  function home() {
    var plan = MR.planner.today();
    var left = MR.planner.remaining();
    var done = MR.planner.isDone();
    var pl = MR.levels.player();
    var streak = MR.streak.current();
    var el = h('div.screen.home');

    el.appendChild(h('header.home-top', [
      h('div.logo.small', [h('span.logo-mark', { text: 'M' }), h('span.logo-word', { text: 'MindReps' })]),
      h('div.pills', [
        h('span.pill.streak' + (MR.streak.doneToday() ? '.lit' : ''), { title: MR.t('Day streak') }, [ui.icon('flame'), h('b', { text: String(streak), dir: 'ltr' })]),
        MR.state.streak.freezes ? h('span.pill', { title: MR.t('Streak freezes') }, [ui.icon('snow'), h('b', { text: String(MR.state.streak.freezes), dir: 'ltr' })]) : null
      ])
    ]));

    // level strip
    el.appendChild(h('div.levelbar', [
      h('div.levelbar-row', [
        h('span.levelbar-l', { text: MR.t('Level {n}', { n: pl.level }) + ' · ' + MR.t(pl.title) }),
        h('span.levelbar-x', { text: pl.into + ' / ' + pl.span + ' XP', dir: 'ltr' })
      ]),
      h('div.bar', [h('div.bar-fill', { style: { width: Math.round(pl.frac * 100) + '%' } })])
    ]));

    // workout card
    var total = plan.items.length, nDone = total - left.length;
    var hero = h('section.card.hero');
    hero.appendChild(h('div.hero-kicker', { text: done ? MR.t('Done for today') : MR.t("Today's workout") }));
    hero.appendChild(h('h2.hero-title', { text: done ? MR.t('Nice. See you tomorrow.')
      : nDone ? MR.t('{n} rounds to go', { n: left.length })
        : MR.t('{n} rounds · about {m} min', { n: total, m: MR.state.settings.len }) }));
    hero.appendChild(h('div.plan-chips', plan.items.map(planChip)));
    if (!done) {
      hero.appendChild(h('button.btn.primary.big', {
        text: nDone ? MR.t('Continue') : MR.t('Start workout'),
        on: { click: function () { MR.audio.unlock(); MR.session.start(left, { mode: 'workout' }); } }
      }));
      if (MR.streak.atRisk()) hero.appendChild(h('p.hero-note', { text: MR.t('Finish today to keep your {n}-day streak.', { n: streak }) }));
    } else {
      hero.appendChild(h('button.btn.big', {
        text: MR.t('Extra set'),
        on: { click: function () { MR.audio.unlock(); MR.session.start(MR.planner.extra(), { mode: 'workout' }); } }
      }));
    }
    el.appendChild(hero);

    // due facts
    var due = MR.srs.dueCount();
    if (due > 0 && (done || !plan.items.some(function (it) { return it.k === 'facts' && !it.done; }))) {
      el.appendChild(h('section.card.row-card', { on: { click: function () { MR.audio.unlock(); MR.session.start([{ k: 'facts' }], { mode: 'practice' }); } } }, [
        h('span.badge.d-facts', [ui.icon('cards')]),
        h('div.row-main', [h('div.row-title', { text: MR.t('{n} facts due for review', { n: due }) }), h('div.row-sub', { text: MR.t('A minute now keeps them from fading.') })]),
        ui.icon('next', 'chev')
      ]));
    }

    (MR.homeCards || []).forEach(function (fn) { var c = fn(); if (c) el.appendChild(c); });

    // tip of the day
    if (MR.tips && MR.tips.length) {
      var tip = MR.tips[MR.clock.day() % MR.tips.length];
      el.appendChild(h('section.card.tip', [ui.icon('bulb'), h('div', [h('div.tip-title', { text: MR.t(tip.t) }), h('p', { text: MR.t(tip.b) })])]));
    }
    if (MR.store.failed) el.appendChild(h('p.warn', { text: MR.t('Your browser is not letting this page save progress.') }));
    return el;
  }

  // ── Train ──────────────────────────────────────────────────────────────
  function skillRow(sk) {
    var st = MR.state.skills[sk.id], open = MR.levels.unlocked(sk);
    var stars = MR.levels.starsOf(sk.id);
    var right = open
      ? h('div.row-side', [h('span.lv', { text: MR.t('Lv {n}', { n: st ? st.lv : 1 }), dir: 'ltr' }),
        stars ? h('span.row-stars', [ui.icon('star', 'on'), h('span', { text: String(stars), dir: 'ltr' })]) : null])
      : h('div.row-side', [ui.icon('lock', 'muted')]);
    return h('button.row' + (open ? '' : '.locked'), { on: { click: link('#/skill/' + sk.id) } }, [
      ui.badge(sk),
      h('div.row-main', [h('div.row-title', { text: MR.t(sk.name) }), sk.desc ? h('div.row-sub', { text: MR.t(sk.desc) }) : null]),
      right
    ]);
  }

  function train(domainId) {
    var domains = MR.DOMAINS.filter(function (d) { return MR.skillsIn(d.id).length; });
    var cur = domainOf(domainId) && MR.skillsIn(domainId).length ? domainId : (MR.app.lastDomain || domains[0].id);
    MR.app.lastDomain = cur;
    var el = h('div.screen', [header(MR.t('Train'))]);
    var chips = h('div.chips', { role: 'tablist' });
    domains.forEach(function (d) {
      chips.appendChild(h('button.chip.t-' + d.id + (d.id === cur ? '.on' : ''), {
        role: 'tab', 'aria-selected': d.id === cur ? 'true' : 'false', text: MR.t(d.short), on: { click: function () { MR.app.go('#/train/' + d.id, true); } }
      }));
    });
    el.appendChild(chips);
    var d = domainOf(cur);
    el.appendChild(h('div.domain-head', [
      h('h2', { text: MR.t(d.name) }),
      h('span.domain-stars', [ui.icon('star', 'on'), h('span', { text: String(MR.levels.totalStars(cur)), dir: 'ltr' })])
    ]));
    var groups = {}, order = [];
    MR.skillsIn(cur).forEach(function (sk) {
      if (sk.hidden) return;
      if (!groups[sk.group]) { groups[sk.group] = []; order.push(sk.group); }
      groups[sk.group].push(sk);
    });
    order.forEach(function (gid) {
      var label = MR.GROUPS[gid];
      if (label) el.appendChild(h('h3.group', { text: MR.t(label) }));
      el.appendChild(h('div.rows', groups[gid].map(skillRow)));
    });
    return el;
  }

  // ── Skill detail ───────────────────────────────────────────────────────
  function skillScreen(id) {
    var sk = MR.skills[id];
    if (!sk) return train();
    var st = MR.sk(id), open = MR.levels.unlocked(sk);
    var el = h('div.screen', [header(MR.t(domainOf(sk.domain).name), '#/train/' + sk.domain)]);
    el.appendChild(h('div.skill-head', [
      ui.badge(sk, 'big'),
      h('div', [h('h2', { text: MR.t(sk.name) }), sk.desc ? h('p.muted', { text: MR.t(sk.desc) }) : null])
    ]));
    if (sk.lesson && MR.lessons[sk.lesson]) {
      el.appendChild(h('button.btn.ghost.wide', { on: { click: function () { MR.showLesson(sk.lesson); } } }, [ui.icon('book'), MR.t('How to do it')]));
    }

    var chosen = st.lv;
    var play = h('button.btn.primary.big');
    function setChosen(n) {
      chosen = n;
      play.textContent = open ? MR.t('Play level {n}', { n: n }) : MR.t('Try it anyway');
      Array.prototype.forEach.call(ladder.children, function (c) { c.classList.toggle('sel', +c.getAttribute('data-lv') === n); });
    }
    // level ladder: every level up to the current one, newest in view
    var ladder = h('div.ladder');
    var from = Math.max(1, st.lv - 60);
    for (var n = from; n <= st.lv + 1; n++) {
      var lockedLv = n > st.lv, stars = st.st[n - 1];
      var cell = h('button.lvl' + (lockedLv ? '.locked' : '') + (n === st.lv ? '.cur' : ''), { 'data-lv': n, disabled: lockedLv },
        [h('span.lvl-n', { text: String(n), dir: 'ltr' }), lockedLv ? ui.icon('lock', 'muted') : ui.stars(stars || 0, 'tiny')]);
      (function (lv) { cell.addEventListener('click', function () { setChosen(lv); }); })(n);
      ladder.appendChild(cell);
    }
    el.appendChild(h('h3.group', { text: MR.t('Levels') }));
    el.appendChild(ladder);
    if (!open) el.appendChild(h('p.lock-note', [ui.icon('lock'), h('span', { text: MR.levels.unlockText(sk) + '. ' + MR.t('Or earn two stars here to unlock it now.') })]));

    play.addEventListener('click', function () {
      MR.audio.unlock();
      MR.session.start([{ k: 'skill', s: id, lv: chosen }], { mode: 'practice' });
    });
    el.appendChild(play);
    setChosen(st.lv);
    setTimeout(function () { var c = ladder.querySelector('.cur'); if (c && c.scrollIntoView) ladder.scrollLeft = Math.max(0, c.offsetLeft - ladder.clientWidth / 2); }, 0);

    // history
    if (st.h.length) {
      var hist = st.h.slice(-12);
      var best = Math.max.apply(null, st.h.map(function (r) { return r[1]; }));
      el.appendChild(h('h3.group', { text: MR.t('Your record') }));
      var tiles = h('div.stats');
      tiles.appendChild(h('div.stat', [h('span.stat-v', { text: String(st.n), dir: 'ltr' }), h('span.stat-l', { text: MR.t('rounds') })]));
      tiles.appendChild(h('div.stat', [h('span.stat-v', { text: String(best), dir: 'ltr' }), h('span.stat-l', { text: MR.t('top level') })]));
      tiles.appendChild(h('div.stat', [h('span.stat-v', { text: hist[hist.length - 1][2] + '%', dir: 'ltr' }), h('span.stat-l', { text: MR.t('last accuracy') })]));
      el.appendChild(tiles);
      if (hist.length > 1) {
        el.appendChild(h('div.trend', [h('span.muted', { text: MR.t('Accuracy, last {n} rounds', { n: hist.length }) }),
          ui.spark(hist.map(function (r) { return r[2]; }), { w: 140, h: 32 })]));
      }
    }
    return el;
  }

  // ── Progress (first cut; charts are refined in progress.js) ────────────
  function progress() {
    if (MR.progressScreen) return MR.progressScreen(header);
    var el = h('div.screen', [header(MR.t('Progress'))]);
    return el;
  }

  // ── More ───────────────────────────────────────────────────────────────
  function more() {
    var el = h('div.screen', [header(MR.t('More'))]);
    function item(icon, title, sub, hash) {
      return h('button.row', { on: { click: link(hash) } }, [
        h('span.badge.plain', [ui.icon(icon)]),
        h('div.row-main', [h('div.row-title', { text: title }), h('div.row-sub', { text: sub })]),
        ui.icon('next', 'chev')
      ]);
    }
    var rows = h('div.rows');
    rows.appendChild(item('book', MR.t('Lessons'), MR.t('The techniques, explained in a minute each'), '#/lessons'));
    rows.appendChild(item('cards', MR.t('Fact decks'), MR.t('Spaced repetition: tables, squares, capitals, your own cards'), '#/decks'));
    (MR.moreRows || []).forEach(function (r) { rows.appendChild(item(r.icon, MR.t(r.title), MR.t(r.sub), r.hash)); });
    rows.appendChild(item('gear', MR.t('Settings'), MR.t('Workout length, sound, theme, backup'), '#/settings'));
    rows.appendChild(item('bulb', MR.t('How this works'), MR.t('What the research says, honestly'), '#/about'));
    el.appendChild(rows);
    return el;
  }

  function lessons() {
    var el = h('div.screen', [header(MR.t('Lessons'), '#/more')]);
    var groups = {}, order = [];
    MR.lessonList.forEach(function (L) {
      var gname = L.group || 'Mental math';
      if (!groups[gname]) { groups[gname] = []; order.push(gname); }
      groups[gname].push(L);
    });
    order.forEach(function (gname) {
      el.appendChild(h('h3.group', { text: MR.t(gname) }));
      el.appendChild(h('div.rows', groups[gname].map(function (L) {
        return h('button.row', { on: { click: function () { MR.showLesson(L.id).then(function () { MR.app.render(); }); } } }, [
          h('span.badge.plain' + (MR.state.lessons[L.id] ? '.read' : ''), [ui.icon(MR.state.lessons[L.id] ? 'check' : 'book')]),
          h('div.row-main', [h('div.row-title', { text: MR.t(L.title) }), L.sub ? h('div.row-sub', { text: MR.t(L.sub) }) : null]),
          ui.icon('next', 'chev')
        ]);
      })));
    });
    return el;
  }

  function decks() {
    var el = h('div.screen', [header(MR.t('Fact decks'), '#/more')]);
    el.appendChild(h('p.muted.pad', { text: MR.t('Switched-on decks feed a few new cards into each daily workout and bring old ones back just before you would forget them.') }));
    var rows = h('div.rows');
    MR.deckList.forEach(function (deck) {
      var s = MR.srs.stats(deck.id), on = MR.srs.isOn(deck.id);
      var toggle = h('button.switch' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': MR.t('In daily workout'),
        on: { click: function (e) { e.stopPropagation(); MR.srs.setOn(deck.id, !on); MR.store.save(); MR.app.render(); } } }, [h('span.knob')]);
      var sub = deck.id === 'mydeck' && !s.total ? MR.t('Add your own things to remember')
        : MR.t('{seen} of {total} learned', { seen: s.seen, total: s.total }) + (s.due ? ' · ' + MR.t('{n} due', { n: s.due }) : '');
      rows.appendChild(h('div.row.deck', [
        h('span.badge.d-facts', { text: deck.icon || '', dir: 'ltr' }),
        h('div.row-main', { on: { click: link('#/deck/' + deck.id) } }, [h('div.row-title', { text: MR.t(deck.name) }), h('div.row-sub', { text: sub })]),
        toggle
      ]));
    });
    el.appendChild(rows);
    return el;
  }

  function deckScreen(id) {
    var deck = MR.decks[id];
    if (!deck) return decks();
    var s = MR.srs.stats(id);
    var el = h('div.screen', [header(MR.t(deck.name), '#/decks')]);
    if (deck.desc) el.appendChild(h('p.muted.pad', { text: MR.t(deck.desc) }));
    var tiles = h('div.stats');
    [[s.total, 'cards'], [s.seen, 'learned'], [s.mature, 'solid'], [s.due, 'due']].forEach(function (x) {
      tiles.appendChild(h('div.stat', [h('span.stat-v', { text: String(x[0]), dir: 'ltr' }), h('span.stat-l', { text: MR.t(x[1]) })]));
    });
    el.appendChild(tiles);
    var canStudy = MR.srs.build(12, id).length > 0;
    el.appendChild(h('button.btn.primary.big', { text: canStudy ? MR.t('Study now') : MR.t('Nothing due'), disabled: !canStudy,
      on: { click: function () { MR.audio.unlock(); MR.session.start([{ k: 'facts', deck: id, max: 12 }], { mode: 'practice' }); } } }));

    if (id === 'mydeck') {
      var q = h('input.field', { type: 'text', placeholder: MR.t('Front — what you want to be asked'), dir: 'auto', maxlength: 200 });
      var a = h('input.field', { type: 'text', placeholder: MR.t('Back — the answer'), dir: 'auto', maxlength: 200 });
      el.appendChild(h('h3.group', { text: MR.t('Add a card') }));
      el.appendChild(h('form.form', { on: { submit: function (e) {
        e.preventDefault();
        var qv = q.value.trim(), av = a.value.trim();
        if (!qv || !av) { ui.toast(MR.t('Fill in both sides.')); return; }
        MR.state.mydeck.push({ id: 'c' + MR.clock.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), q: qv, a: av });
        MR.srs.setOn('mydeck', true);
        MR.store.save(); MR.app.render();
        ui.toast(MR.t('Card added.'));
      } } }, [q, a, h('button.btn.wide', { type: 'submit' }, [ui.icon('plus'), MR.t('Add card')])]));
      if (MR.state.mydeck.length) {
        el.appendChild(h('h3.group', { text: MR.t('Your cards') }));
        el.appendChild(h('div.rows', MR.state.mydeck.map(function (c) {
          return h('div.row.static', [
            h('div.row-main', [h('div.row-title', { text: c.q, dir: 'auto' }), h('div.row-sub', { text: c.a, dir: 'auto' })]),
            h('button.icon-btn', { 'aria-label': MR.t('Delete card'), on: { click: function () {
              ui.modal({ title: MR.t('Delete this card?'), text: c.q, actions: [{ label: MR.t('Cancel'), value: false }, { label: MR.t('Delete'), value: true, danger: true }] })
                .then(function (yes) {
                  if (!yes) return;
                  MR.state.mydeck = MR.state.mydeck.filter(function (x) { return x.id !== c.id; });
                  delete MR.srs.deckState('mydeck').c[c.id];
                  MR.store.save(); MR.app.render();
                });
            } } }, [ui.icon('trash')])
          ]);
        })));
      }
    }
    return el;
  }

  function settings() {
    var st = MR.state.settings;
    var el = h('div.screen', [header(MR.t('Settings'), '#/more')]);
    function seg(values, cur, labelOf, onPick) {
      var s = h('div.seg');
      values.forEach(function (v) {
        s.appendChild(h('button.seg-btn' + (v === cur ? '.on' : ''), { text: labelOf(v), on: { click: function () { onPick(v); MR.store.save(); MR.app.render(); } } }));
      });
      return s;
    }
    function toggleRow(label, key) {
      var on = !!st[key];
      return h('div.set-row', [h('span', { text: label }),
        h('button.switch' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label,
          on: { click: function () { st[key] = !on; MR.store.save(); MR.app.render(); } } }, [h('span.knob')])]);
    }
    el.appendChild(h('h3.group', { text: MR.t('Daily workout') }));
    el.appendChild(h('div.set-block', [seg([5, 10, 15, 20], st.len, function (v) { return v + ' ' + MR.t('min'); }, function (v) {
      st.len = v;
      var p = MR.state.plan;                          // rebuild today's plan if it hasn't been started
      if (p && !p.items.some(function (it) { return it.done; })) MR.state.plan = null;
    })]));
    el.appendChild(h('h3.group', { text: MR.t('Feel') }));
    el.appendChild(h('div.set-block', [toggleRow(MR.t('Sound'), 'sound'), toggleRow(MR.t('Vibration'), 'haptic'),
      h('div.set-row.col', [h('span', { text: MR.t('Theme') }),
        seg(['auto', 'light', 'dark'], st.theme, function (v) { return MR.t(v === 'auto' ? 'Auto' : v === 'light' ? 'Light' : 'Dark'); }, function (v) { st.theme = v; MR.app.applyTheme(); })])]));

    el.appendChild(h('h3.group', { text: MR.t('Backup') }));
    var area = h('textarea.field.code', { rows: 4, placeholder: MR.t('Paste a backup code here to restore'), spellcheck: 'false', dir: 'ltr' });
    el.appendChild(h('div.set-block', [
      h('p.muted', { text: MR.t('Progress lives on this device only. Copy a backup code somewhere safe before you reinstall or switch phones.') }),
      h('div.btn-row', [
        h('button.btn', { text: MR.t('Make backup code'), on: { click: function () {
          area.value = MR.store.exportCode(); area.select();
          var done = function () { ui.toast(MR.t('Backup code copied.')); };
          try {
            if (g.navigator.clipboard && g.navigator.clipboard.writeText) g.navigator.clipboard.writeText(area.value).then(done, function () { ui.toast(MR.t('Code is in the box — copy it from there.')); });
            else if (doc.execCommand && doc.execCommand('copy')) done();
          } catch (e) { ui.toast(MR.t('Code is in the box — copy it from there.')); }
        } } }),
        h('button.btn', { text: MR.t('Restore'), on: { click: function () {
          if (!area.value.trim()) { ui.toast(MR.t('Paste a backup code first.')); return; }
          ui.modal({ title: MR.t('Replace current progress?'), text: MR.t('Everything on this device will be replaced by the backup.'),
            actions: [{ label: MR.t('Cancel'), value: false }, { label: MR.t('Restore'), value: true, primary: true }] }).then(function (yes) {
            if (!yes) return;
            if (MR.store.importCode(area.value)) { MR.app.applyTheme(); ui.toast(MR.t('Progress restored.')); MR.app.go('#/'); MR.app.render(); }
            else ui.toast(MR.t('That code is not valid.'));
          });
        } } })
      ]),
      area
    ]));

    el.appendChild(h('h3.group', { text: MR.t('Danger zone') }));
    el.appendChild(h('div.set-block', [h('button.btn.danger', { text: MR.t('Erase all progress'), on: { click: function () {
      ui.modal({ title: MR.t('Erase everything?'), text: MR.t('Levels, stars, streak and cards will be gone for good.'),
        actions: [{ label: MR.t('Cancel'), value: false, primary: true }, { label: MR.t('Erase'), value: true, danger: true }] }).then(function (yes) {
        if (yes) { MR.store.reset(); MR.app.applyTheme(); MR.app.go('#/'); MR.app.render(); }
      });
    } } })]));
    el.appendChild(h('p.muted.pad.center', { text: 'MindReps ' + MR.version }));
    return el;
  }

  function about() {
    var el = h('div.screen', [header(MR.t('How this works'), '#/more')]);
    (MR.aboutText || []).forEach(function (b) {
      if (b.h) el.appendChild(h('h3.group', { text: MR.t(b.h) }));
      else el.appendChild(h('p.pad', { text: MR.t(b.p) }));
    });
    return el;
  }

  // ── Router ─────────────────────────────────────────────────────────────
  function route() {
    var hash = g.location.hash || '#/';
    var parts = hash.replace(/^#\/?/, '').split('/');
    if (!MR.state.flags.onboarded) return { el: onboarding(), tab: null };
    switch (parts[0]) {
      case '': return { el: home(), tab: '#/' };
      case 'train': return { el: train(parts[1]), tab: '#/train' };
      case 'skill': return { el: skillScreen(parts[1]), tab: '#/train' };
      case 'progress': return { el: progress(), tab: '#/progress' };
      case 'more': return { el: more(), tab: '#/more' };
      case 'lessons': return { el: lessons(), tab: '#/more' };
      case 'decks': return { el: decks(), tab: '#/more' };
      case 'deck': return { el: deckScreen(parts[1]), tab: '#/more' };
      case 'settings': return { el: settings(), tab: '#/more' };
      case 'about': return { el: about(), tab: '#/more' };
      default:
        if (MR.routes && MR.routes[parts[0]]) return { el: MR.routes[parts[0]](parts, header), tab: '#/more' };
        return { el: home(), tab: '#/' };
    }
  }

  MR.app = {
    lastDomain: null,
    header: header,

    init: function () {
      MR.store.load();
      MR.lang = MR.state.settings.lang || 'en';
      doc.documentElement.lang = MR.lang;
      doc.documentElement.dir = MR.dict[MR.lang] && MR.dict[MR.lang].__rtl ? 'rtl' : 'ltr';
      MR.app.applyTheme();
      root = doc.getElementById('app');
      view = h('main.view');
      tabbar = h('nav.tabbar', { 'aria-label': MR.t('Sections') });
      TABS.forEach(function (t) {
        tabbar.appendChild(h('button.tab', { 'data-hash': t.hash, on: { click: link(t.hash) } }, [ui.icon(t.icon), h('span', { text: MR.t(t.label) })]));
      });
      ui.clear(root); root.appendChild(view); root.appendChild(tabbar);
      g.addEventListener('hashchange', MR.app.onHash);
      g.addEventListener('unhandledrejection', function (e) { if (e.reason === MR.ABORT) e.preventDefault(); });
      // a new day can start while the app sits open
      doc.addEventListener('visibilitychange', function () {
        if (!doc.hidden && !MR.session.active && MR.state.plan && MR.state.plan.day !== MR.clock.day()) MR.app.render();
      });
      g.addEventListener('pagehide', function () { MR.store.save(); });
      MR.app.render();
    },

    applyTheme: function () {
      var t = MR.state.settings.theme, nat = g.MRNative;
      // inside the Android app the system setting comes from the wrapper (a WebView does not reliably report it)
      if (t !== 'light' && t !== 'dark' && nat && nat.isNight) { try { t = nat.isNight() ? 'dark' : 'light'; } catch (e) { /* browser */ } }
      if (t === 'light' || t === 'dark') doc.documentElement.setAttribute('data-theme', t);
      else doc.documentElement.removeAttribute('data-theme');
      var dark = t === 'dark' || (t !== 'light' && !!g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches);
      var meta = doc.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#0d1016' : '#f4f3ee');
      if (nat && nat.setBars) { try { nat.setBars(dark); } catch (e) { /* browser */ } }
    },

    go: function (hash, replace) {
      if (g.location.hash === hash || (hash === '#/' && !g.location.hash)) { MR.app.render(); return; }
      if (replace) { g.history.replaceState(null, '', hash); MR.app.render(); }
      else g.location.hash = hash;
    },

    onHash: function () {
      // leaving the page mid-round (browser back) quits the round; finished rounds are already saved
      if (MR.session.active) { MR.session.quit(); return; }
      MR.app.render();
    },

    // Android back button. Returns false when the app should close.
    back: function () {
      if (doc.querySelector('.modal-wrap')) { if (ui._modalDismiss) ui._modalDismiss(); return true; }
      if (MR.session.active) { MR.session.askQuit(); return true; }
      var parts = (g.location.hash || '#/').replace(/^#\/?/, '').split('/');
      var up = { skill: '#/train', train: '#/', progress: '#/', more: '#/', lessons: '#/more', decks: '#/more',
        deck: '#/decks', settings: '#/more', about: '#/more' }[parts[0]];
      if (parts[0] === 'skill' && MR.skills[parts[1]]) up = '#/train/' + MR.skills[parts[1]].domain;
      if (!up && parts[0] && MR.routes && MR.routes[parts[0]]) up = '#/more';
      if (!up) return false;
      MR.app.go(up);
      return true;
    },

    render: function () {
      if (MR.session.active) return;
      var r = route();
      ui.clear(view);
      view.appendChild(r.el);
      view.scrollTop = 0; g.scrollTo(0, 0);
      tabbar.classList.toggle('hidden', !r.tab);
      Array.prototype.forEach.call(tabbar.children, function (b) {
        var on = b.getAttribute('data-hash') === r.tab;
        b.classList.toggle('on', on);
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      });
    },

    // a session borrows the whole screen
    takeOver: function (el) {
      ui.clear(view); view.appendChild(el);
      tabbar.classList.add('hidden');
      doc.body.classList.add('playing');
      g.scrollTo(0, 0);
    },
    release: function () {
      doc.body.classList.remove('playing');
      MR.app.render();
    }
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', MR.app.init);
  else MR.app.init();
})(window);
