/* MindReps — real-pointer smoke test.
 *
 * tests/e2e.js plays every exercise through its autoplay hook, which proves
 * the round logic but never touches the screen. This script does the opposite:
 * it opens each exercise and taps whatever is tappable with real mouse events,
 * at random, and fails if any handler throws. It does not try to answer well.
 *
 *   node tests/taps.js                 every exercise, 6 s each
 *   ONLY=anagram,grid-logic node tests/taps.js
 *   WINDOW=15000 node tests/taps.js    longer per exercise
 */
const { chromium } = require('playwright');
const path = require('path');

const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WINDOW = +process.env.WINDOW || 6000;

(async function () {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  let errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('console', function (m) { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(APP);
  await page.evaluate(function () {
    MR.state.flags.onboarded = 1; MR.state.settings.sound = false;
    MR.lessonList.forEach(function (l) { MR.state.lessons[l.id] = 1; });
    MR.store.save();
  });
  await page.reload();
  await page.waitForSelector('.tabbar');
  const ids = only || await page.evaluate(function () {
    return MR.skillList.filter(function (s) { return !s.hidden; }).map(function (s) { return s.id; });
  });

  // a fixed sequence, so a failure can be reproduced
  let seed = 12345;
  function rand() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

  const failed = [];
  let taps = 0;
  for (const id of ids) {
    errs = [];
    await page.evaluate(function (id) {
      MR.debug.auto = null; MR.debug.speed = 1; window.__done = false;
      MR.session.start([{ k: 'skill', s: id, lv: 1 }], { mode: 'practice' }).then(function () { window.__done = true; });
    }, id);
    await page.waitForSelector('.intro .btn.primary', { timeout: 5000 });
    await page.click('.intro .btn.primary');
    const t0 = Date.now();
    while (Date.now() - t0 < WINDOW) {
      const st = await page.evaluate(function () {
        var root = document.querySelector('.round') || document.body, out = [];
        Array.prototype.forEach.call(root.querySelectorAll('*'), function (el) {
          if (el.closest('.round-hd') || el.closest('.modal-wrap')) return;
          var cs = getComputedStyle(el);
          if (!(el.tagName === 'BUTTON' || cs.cursor === 'pointer') || el.disabled) return;
          if (cs.visibility === 'hidden' || cs.pointerEvents === 'none') return;
          if (el.tagName !== 'BUTTON' && el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer') return;
          var r = el.getBoundingClientRect();
          if (r.width >= 8 && r.height >= 8) out.push([r.left + r.width / 2, r.top + r.height / 2]);
        });
        return { done: window.__done || !!document.querySelector('.result'), targets: out };
      });
      if (st.done) break;
      if (st.targets.length) {
        const t = st.targets[Math.floor(rand() * st.targets.length)];
        await page.mouse.click(t[0], t[1]); taps++;
      }
      await page.waitForTimeout(100);
    }
    if (errs.length) failed.push(id + ': ' + errs[0]);
    await page.evaluate(function () { MR.session.quit(); });
    try { await page.waitForFunction(function () { return !MR.session.active; }, null, { timeout: 5000 }); }
    catch (e) { failed.push(id + ': quitting did not end the round'); await page.reload(); await page.waitForSelector('.tabbar'); }
  }
  await browser.close();
  console.log('exercises tapped: ' + ids.length + ', taps: ' + taps);
  if (failed.length) { console.log('FAILED:\n  ' + failed.join('\n  ')); process.exit(1); }
  console.log('ALL GOOD');
})().catch(function (e) { console.error(e); process.exit(2); });
