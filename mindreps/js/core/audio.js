/* MindReps — tiny synthesized sound effects and haptics. No audio files. */
(function (g) {
  'use strict';
  var MR = g.MR;
  var actx = null;

  function ctx() {
    if (actx) return actx;
    var AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch (e) { actx = null; }
    return actx;
  }

  function tone(freq, start, dur, type, vol) {
    var c = ctx();
    if (!c) return;
    var o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    var t = c.currentTime + start;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  var SOUNDS = {
    good: function () { tone(660, 0, 0.09, 'sine'); tone(990, 0.07, 0.12, 'sine'); },
    bad: function () { tone(196, 0, 0.18, 'triangle', 0.14); },
    tap: function () { tone(420, 0, 0.03, 'sine', 0.05); },
    star: function () { tone(784, 0, 0.1); tone(1047, 0.09, 0.1); tone(1319, 0.18, 0.2); },
    level: function () { tone(523, 0, 0.1); tone(659, 0.1, 0.1); tone(784, 0.2, 0.1); tone(1047, 0.3, 0.25); },
    tick: function () { tone(880, 0, 0.03, 'square', 0.04); }
  };

  MR.audio = {
    // call from a user gesture so the browser lets audio start
    unlock: function () {
      var c = ctx();
      if (c && c.state === 'suspended' && c.resume) { try { c.resume(); } catch (e) { /* ignore */ } }
    },
    play: function (name) {
      if (!MR.state || !MR.state.settings.sound || MR.debug.auto) return;
      try { if (SOUNDS[name]) SOUNDS[name](); } catch (e) { /* audio is optional */ }
    },
    buzz: function (pattern) {
      if (!MR.state || !MR.state.settings.haptic || MR.debug.auto) return;
      try { if (g.navigator && g.navigator.vibrate) g.navigator.vibrate(pattern || 12); } catch (e) { /* optional */ }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
