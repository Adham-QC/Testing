/* MindReps — weekly check-up. Three fixed, unlevelled measurements so that
 * progress can be seen in plain numbers over the weeks:
 *   sums solved in 60 seconds · longest digit span · reaction time.
 * They are hidden from the Train list and never picked by the daily planner;
 * the engines live in ui/progress.js. Difficulty never changes, on purpose. */
(function (g) {
  'use strict';
  var MR = g.MR, T = MR.TIMES, M = MR.MINUS;

  MR.registerSkill({
    id: 'bench-sprint', domain: 'math', group: 'main', engine: 'bench-sprint', hidden: true, special: true,
    name: '60-second sums', desc: 'As many simple sums as you can in one minute.', icon: '60s',
    how: 'One minute of quick sums. Type the answer and press OK. Wrong answers are not explained here: just keep going.',
    n: 1, time: 60,
    // always the same mix, so this week's score compares with last month's
    gen: function (level, r) {
      var k = r.int(1, 5), a, b;
      if (k === 1) { a = r.int(2, 9); b = r.int(2, 9); return { q: a + ' ' + T + ' ' + b, a: a * b }; }
      if (k === 2) { a = r.int(11, 89); b = r.int(2, 9); return { q: a + ' + ' + b, a: a + b }; }
      if (k === 3) { a = r.int(21, 99); b = r.int(2, 9); return { q: a + ' ' + M + ' ' + b, a: a - b }; }
      if (k === 4) { a = r.int(12, 59); b = r.int(11, 39); return { q: a + ' + ' + b, a: a + b }; }
      a = r.int(3, 9); b = r.int(11, 19); return { q: b + ' ' + T + ' ' + a, a: a * b };
    }
  });

  MR.registerSkill({
    id: 'bench-span', domain: 'memory', group: 'main', engine: 'bench-span', hidden: true, special: true,
    name: 'Digit span check', desc: 'How many digits can you hold after one look?', icon: '7\u00B12',
    how: 'Digits appear one at a time. Then type them in the same order. It gets longer until you miss twice at the same length.',
    n: 1, time: 60,
    // `level` is the sequence length here; no digit repeats back to back
    gen: function (level, r) {
      var len = MR.m.clamp(Math.floor(level), 2, 16), s = '', prev = -1, d;
      for (var i = 0; i < len; i++) { do { d = r.int(0, 9); } while (d === prev); s += d; prev = d; }
      return { digits: s };
    }
  });

  MR.registerSkill({
    id: 'bench-rt', domain: 'attention', group: 'main', engine: 'bench-rt', hidden: true, special: true,
    name: 'Reaction check', desc: 'Tap the moment the circle lights up.', icon: 'ms',
    how: 'Wait for the circle to light up, then tap it as fast as you can. Six goes; the first is a warm-up.',
    n: 1, time: 60,
    gen: function (level, r) {
      var waits = [];
      for (var i = 0; i < 6; i++) waits.push(r.int(1100, 3200));
      return { waits: waits };
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
