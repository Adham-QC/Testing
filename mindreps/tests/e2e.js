/* End-to-end check in a real browser at phone size.  Run:  node tests/e2e.js [screenshot-dir]
 *
 *  1. onboarding -> home
 *  2. one autoplayed round of EVERY registered exercise, answering everything
 *     right (expects stars) and everything wrong (expects none)
 *  3. a full daily workout through the real buttons, streak goes to 1
 *  4. reload: progress is still there
 *  5. jump a day ahead: new plan, streak waiting, cards due
 *  6. by hand: keypad taps, a wrong answer, quitting mid-round, a My Deck
 *     card, backup and restore, a first-time lesson, a 360x640 screen
 *  7. no console errors anywhere
 *
 * ONLY=id,id plays just those exercises and skips steps 3-6.
 * FLOW=1 plays two exercises and then all of steps 3-6 (a quick check).
 *
 * Needs Playwright with Chromium (pre-installed where this was developed). */
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const shots = process.argv[2] || null;
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
// FLOW=1 plays just two exercises and then the whole user-flow part (ONLY skips that part)
const flow = !!process.env.FLOW;
let failures = 0;
function ok(cond, msg) { if (!cond) { failures++; console.log('  FAIL ' + msg); } return cond; }

(async function () {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'dark', hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', function (m) { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', function (e) { errors.push('PAGE ERROR ' + e.message + '\n' + e.stack); });
  async function snap(name) {
    if (!shots) return;
    fs.mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: path.join(shots, name + '.png') });
  }

  // 1 ── onboarding
  await page.goto(URL);
  await snap('01-onboarding');
  await page.click('.onboard .btn.primary');
  await page.waitForSelector('.tabbar');
  await snap('02-home');
  ok(await page.evaluate(function () { return MR.state.flags.onboarded === true || MR.state.flags.onboarded === 1; }), 'onboarding flag saved');

  // 2 ── every exercise, right and wrong
  const skills = await page.evaluate(function () {
    return MR.skillList.map(function (s) { return { id: s.id, engine: s.engine, has: !!MR.engines[s.engine] }; });
  });
  console.log('exercises registered: ' + skills.length);
  const missing = skills.filter(function (s) { return !s.has; });
  ok(missing.length === 0, 'skills without an engine: ' + missing.map(function (s) { return s.id + '(' + s.engine + ')'; }).join(', '));
  let played = 0;
  for (const s of skills) {
    if (!s.has || (only && only.indexOf(s.id) < 0) || (flow && s.id !== 'add-1d' && s.id !== 'span-digits')) continue;
    for (const lv of [1, 6]) {
      const r = await page.evaluate(function (a) { return MR.debug.play(a[0], a[1], 'perfect'); }, [s.id, lv]);
      if (!ok(!r.error, s.id + ' L' + lv + ' perfect: ' + r.error)) continue;
      if (!r.unscored) ok(r.stars >= 2 && r.score >= 0.95, s.id + ' L' + lv + ' perfect play scored ' + JSON.stringify(r));
    }
    const w = await page.evaluate(function (a) { return MR.debug.play(a[0], a[1], 'wrong'); }, [s.id, 1]);
    if (ok(!w.error, s.id + ' wrong: ' + w.error) && !w.unscored) ok(w.stars === 0 && w.score <= 0.5, s.id + ' wrong play scored ' + JSON.stringify(w));
    ok(await page.evaluate(function () { return !MR.session.active && !document.querySelector('.round'); }), s.id + ' leaves the round screen');
    played++;
  }
  console.log('exercises played: ' + played);
  const facts = await page.evaluate(function () { return MR.debug.play('facts', 1, 'perfect'); });
  ok(!facts.error && facts.stars >= 2, 'fact review: ' + JSON.stringify(facts));
  ok(await page.evaluate(function () { return MR.srs.newLeftToday() === 0 && MR.srs.dueCount() === 0; }), 'new cards for today are used up and scheduled');

  if (!only) {
    // start clean for the user-flow part
    await page.evaluate(function () { MR.store.reset(); MR.state.flags.onboarded = 1; MR.store.save(); MR.app.go('#/'); MR.app.render(); });

    // 3 ── the daily workout through the real UI
    const planned = await page.evaluate(function () { return MR.planner.today().items.length; });
    await page.evaluate(function () { MR.debug.auto = 'perfect'; MR.debug.speed = 40; });
    await page.click('.hero .btn.primary');
    await page.waitForFunction(function () { return !MR.session.active; }, null, { timeout: 120000 });
    await page.evaluate(function () { MR.debug.auto = null; MR.debug.speed = 1; });
    const after = await page.evaluate(function () {
      return { done: MR.planner.isDone(), streak: MR.streak.current(), xp: MR.state.xp, rounds: MR.today().r, doneFlag: MR.today().done };
    });
    ok(after.done && after.streak === 1 && after.doneFlag === 1, 'workout finished and streak started: ' + JSON.stringify(after));
    ok(after.rounds === planned, 'played ' + after.rounds + ' of ' + planned + ' planned rounds');
    await page.waitForSelector('.tabbar');
    await snap('03-home-done');

    // 4 ── reload keeps everything
    await page.reload();
    await page.waitForSelector('.tabbar');
    const kept = await page.evaluate(function () { return { xp: MR.state.xp, streak: MR.streak.current(), done: MR.planner.isDone() }; });
    ok(kept.xp === after.xp && kept.streak === 1 && kept.done, 'progress survives a reload: ' + JSON.stringify(kept));

    // 5 ── tomorrow
    await page.evaluate(function () { localStorage.setItem('mindreps_clock_offset', String(86400000)); });
    await page.reload();
    await page.waitForSelector('.tabbar');
    const next = await page.evaluate(function () {
      return { done: MR.planner.isDone(), risk: MR.streak.atRisk(), streak: MR.streak.current(), due: MR.srs.dueCount(), items: MR.planner.today().items.length };
    });
    ok(!next.done && next.risk && next.streak === 1 && next.items >= 4, 'next day: fresh plan, streak waiting: ' + JSON.stringify(next));
    ok(await page.evaluate(function () { return MR.srs.build(14).length > 0; }), 'a fresh batch of cards is ready the next day');
    await snap('04-home-next-day');
    // cards answered quickly come back after three days
    await page.evaluate(function () { localStorage.setItem('mindreps_clock_offset', String(3 * 86400000)); });
    await page.reload();
    await page.waitForSelector('.tabbar');
    ok(await page.evaluate(function () { return MR.srs.dueCount() > 0 && MR.streak.current() === 0; }), 'three days on: cards are due and the unprotected streak is gone');
    await page.evaluate(function () { localStorage.removeItem('mindreps_clock_offset'); });

    // screens
    for (const hash of ['#/train', '#/progress', '#/more', '#/lessons', '#/decks', '#/deck/tables', '#/deck/mydeck', '#/settings', '#/about', '#/skill/add-1d', '#/skill/pct-of']) {
      await page.evaluate(function (h) { MR.app.go(h); }, hash);
      await page.waitForTimeout(80);
      ok(await page.evaluate(function () { return document.querySelector('#app').children.length > 0 && document.querySelector('#app').textContent.length > 20; }), hash + ' renders');
      await snap('10-' + hash.replace(/[^a-z0-9]+/gi, '_'));
    }
    // Android back button contract: false only on the home screen
    await page.evaluate(function () { MR.app.go('#/settings'); });
    ok(await page.evaluate(function () { return MR.app.back() === true; }), 'back from settings is handled');
    await page.evaluate(function () { MR.app.go('#/'); });
    ok(await page.evaluate(function () { return MR.app.back() === false; }), 'back on home lets the app close');

    // 6 ── by hand: real taps on the keypad, a wrong answer, quitting mid-round
    await page.evaluate(function () { MR.app.go('#/skill/add-1d'); });
    await page.waitForSelector('.btn.primary.big');
    await page.click('.btn.primary.big');
    await page.waitForSelector('.intro .btn.primary');
    await page.click('.intro .btn.primary');
    await page.waitForSelector('.numpad');
    async function typeAnswer(wrong) {
      const q = await page.textContent('.q');
      const parts = q.split('+').map(function (x) { return parseInt(x, 10); });
      const ans = String(parts[0] + parts[1] + (wrong ? 1 : 0));
      for (const ch of ans) await page.dispatchEvent('.numpad .key[data-k="' + ch + '"]', 'pointerdown');
      ok((await page.textContent('.ans-val')) === ans, 'typed digits show in the answer box');
      await page.dispatchEvent('.numpad .key[data-k="ok"]', 'pointerdown');
      return q;
    }
    const q1 = await typeAnswer(false);
    await page.waitForFunction(function (prev) { var q = document.querySelector('.q'); return q && q.textContent !== prev && !document.querySelector('.fix'); }, q1, { timeout: 5000 });
    await typeAnswer(true);
    await page.waitForSelector('.fix .btn.primary');
    ok((await page.textContent('.fix-answer')).length > 0, 'a wrong answer shows the right one');
    await snap('05-wrong-answer');
    await page.click('.fix .btn.primary');
    await page.waitForSelector('.numpad');
    await page.click('.round-hd .icon-btn');
    await page.waitForSelector('.modal');
    ok(await page.evaluate(function () { return MR.app.back() === true && !document.querySelector('.modal'); }), 'back closes the quit dialog and stays in the round');
    await page.click('.round-hd .icon-btn');
    await page.waitForSelector('.modal');
    await page.click('.modal-actions .btn:last-child');
    await page.waitForFunction(function () { return !MR.session.active; });
    ok(await page.evaluate(function () { return location.hash === '#/skill/add-1d' && !!document.querySelector('.tabbar:not(.hidden)'); }), 'quitting returns to the skill screen');

    // 7 ── My Deck: add a card through the form, review it, self-grade
    await page.evaluate(function () { MR.app.go('#/deck/mydeck'); });
    await page.waitForSelector('input, textarea');
    const fields = await page.$$('.screen input, .screen textarea');
    ok(fields.length >= 2, 'My Deck has question and answer fields');
    await fields[0].fill('شكرا');
    await fields[1].fill('thank you');
    await page.click('.screen form button[type=submit]');
    ok(await page.evaluate(function () { return MR.state.mydeck.length === 1 && MR.state.mydeck[0].a === 'thank you'; }), 'card saved to My Deck');
    await snap('06-mydeck');
    const deckRun = page.evaluate(function () { return MR.session.start([{ k: 'facts', deck: 'mydeck' }], { mode: 'practice' }); });
    await page.waitForSelector('.ask .btn.primary');
    await page.click('.ask .btn.primary');
    await page.waitForSelector('.self-grade .btn');
    ok((await page.textContent('.self-answer')) === 'thank you', 'reveals the answer');
    await page.click('.self-grade .btn:nth-child(3)');
    await page.waitForSelector('.result .btn.primary');
    await page.click('.result .btn.primary');
    await deckRun;
    ok(await page.evaluate(function () { var c = MR.state.cards.mydeck.c; var k = Object.keys(c); return k.length === 1 && c[k[0]][0] > MR.clock.day(); }), 'the card is scheduled for a later day');

    // 8 ── backup code: export, wipe, import
    const code = await page.evaluate(function () { return MR.store.exportCode(); });
    const before = await page.evaluate(function () { return JSON.stringify(MR.state); });
    await page.evaluate(function () { MR.store.reset(); });
    ok(await page.evaluate(function () { return MR.state.xp === 0 && MR.state.mydeck.length === 0; }), 'reset wipes progress');
    ok(await page.evaluate(function (c) { return MR.store.importCode(c); }, code), 'backup code is accepted');
    await page.reload();
    await page.waitForSelector('.tabbar');
    ok((await page.evaluate(function () { return JSON.stringify(MR.state); })) === before, 'restored state is identical after a reload');

    // 9 ── small phone: nothing on the round screen may need scrolling
    await page.setViewportSize({ width: 360, height: 640 });
    await page.evaluate(function () { MR.session.start([{ k: 'skill', s: 'frac-addsub', lv: 4 }], { mode: 'practice' }); });
    await page.waitForSelector('.intro .btn.primary');
    // first meeting with a technique: its lesson card opens over the intro
    await page.waitForSelector('.modal .lesson');
    await page.click('.modal-actions .btn.primary');
    ok(await page.evaluate(function () { return !document.querySelector('.modal') && MR.state.lessons['frac-add'] === 1; }), 'the lesson closes and is marked as read');
    await page.click('.intro .btn.primary');
    await page.waitForSelector('.numpad');
    ok(await page.evaluate(function () { var d = document.documentElement; return d.scrollHeight <= window.innerHeight + 1 && d.scrollWidth <= window.innerWidth + 1; }), 'a keypad round fits a 360x640 screen');
    await snap('07-small-phone');
    await page.evaluate(function () { MR.session.quit(); });
    await page.waitForFunction(function () { return !MR.session.active; });
    await page.setViewportSize({ width: 390, height: 844 });

    // light theme pass
    if (shots) {
      const light = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'light' });
      const p2 = await light.newPage();
      p2.on('pageerror', function (e) { errors.push('PAGE ERROR (light) ' + e.message); });
      await p2.goto(URL);
      await p2.click('.onboard .btn.primary');
      await p2.waitForSelector('.tabbar');
      await p2.screenshot({ path: path.join(shots, '20-home-light.png') });
      await p2.evaluate(function () { MR.app.go('#/train'); });
      await p2.waitForTimeout(80);
      await p2.screenshot({ path: path.join(shots, '21-train-light.png') });
      await light.close();
    }
  }

  ok(errors.length === 0, 'console errors:\n' + errors.join('\n'));
  await browser.close();
  console.log(failures ? failures + ' FAILURE(S)' : 'ALL GOOD');
  process.exit(failures ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
