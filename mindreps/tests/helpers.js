/* Test helpers: load the app's non-DOM scripts into a sandbox, plus an
 * independent exact-arithmetic evaluator for checking generated prompts. */
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

// Loads core + skills + content (everything except ui/ and engines/) in index.html order.
function loadApp(opts) {
  opts = opts || {};
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(function (mm) { return mm[1]; })
    .filter(function (s) { return /^js\/(core|skills|content)\//.test(s); });
  const store = opts.storage || {};
  const sandbox = {
    console: console, setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Math: Math,
    btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[k] = String(v); },
      removeItem: function (k) { delete store[k]; }
    }
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  srcs.forEach(function (s) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), sandbox, { filename: s });
  });
  const MR = sandbox.MR;
  // engines live in the browser; stub them so the planner treats skills as playable
  MR.skillList.forEach(function (s) { if (!MR.engines[s.engine]) MR.engines[s.engine] = { stub: true }; });
  MR.store.load();
  MR._storage = store;
  MR._srcs = srcs;
  return MR;
}

// ── exact rational arithmetic ───────────────────────────────────────────
function gcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { const t = a % b; a = b; b = t; } return a; }
function rat(n, d) {
  if (d === undefined) d = 1n;
  if (d < 0n) { n = -n; d = -d; }
  const k = gcd(n, d) || 1n;
  return { n: n / k, d: d / k };
}
function ratFromString(s) {
  s = String(s).trim();
  const neg = s[0] === '-';
  if (neg) s = s.slice(1);
  const parts = s.split('.');
  const frac = parts[1] || '';
  const r = rat(BigInt(parts[0] + frac), 10n ** BigInt(frac.length));
  return neg ? rat(-r.n, r.d) : r;
}
function ratFromNumber(x) {
  if (Number.isInteger(x)) return rat(BigInt(x));
  return ratFromString(x.toFixed(8).replace(/0+$/, ''));
}
const R = {
  add: function (a, b) { return rat(a.n * b.d + b.n * a.d, a.d * b.d); },
  sub: function (a, b) { return rat(a.n * b.d - b.n * a.d, a.d * b.d); },
  mul: function (a, b) { return rat(a.n * b.n, a.d * b.d); },
  div: function (a, b) { if (b.n === 0n) throw new Error('division by zero'); return rat(a.n * b.d, a.d * b.n); },
  eq: function (a, b) { return a.n === b.n && a.d === b.d; },
  cmp: function (a, b) { const x = a.n * b.d - b.n * a.d; return x < 0n ? -1 : x > 0n ? 1 : 0; },
  num: function (a) { return Number(a.n) / Number(a.d); }
};

// Evaluate a displayed expression such as "(12 + 3) × 4 − 18 ÷ 6" exactly.
function evalExpr(src) {
  const s = String(src).replace(/[\u202F\u2009\u00A0 ]/g, '').replace(/\u2212/g, '-').replace(/\u00D7/g, '*').replace(/\u00F7/g, '/');
  let i = 0;
  function peek() { return s[i]; }
  function number() {
    const st = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (st === i) throw new Error('number expected at ' + i + ' in "' + src + '"');
    return ratFromString(s.slice(st, i));
  }
  function atom() {
    if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('missing ) in "' + src + '"'); i++; return v; }
    if (peek() === '-') { i++; const v = atom(); return rat(-v.n, v.d); }
    return number();
  }
  function term() {
    let v = atom();
    while (peek() === '*' || peek() === '/') { const op = s[i++]; const r = atom(); v = op === '*' ? R.mul(v, r) : R.div(v, r); }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === '+' || peek() === '-') { const op = s[i++]; const r = term(); v = op === '+' ? R.add(v, r) : R.sub(v, r); }
    return v;
  }
  const out = expr();
  if (i !== s.length) throw new Error('unexpected "' + s[i] + '" in "' + src + '"');
  return out;
}

const LEVELS = [];
for (let L = 1; L <= 60; L++) LEVELS.push(L);
LEVELS.push(75, 100, 150, 250, 500);

module.exports = { loadApp, evalExpr, rat, ratFromNumber, ratFromString, R, gcd, LEVELS, ROOT };
