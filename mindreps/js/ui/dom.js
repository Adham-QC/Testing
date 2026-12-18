/* MindReps — DOM helper, icons and small shared components. */
(function (g) {
  'use strict';
  var MR = g.MR, doc = g.document;
  var ui = MR.ui = {};

  // h('div.card.big#id', {text:'…', on:{click:fn}}, [children])
  function h(spec, attrs, kids) {
    var parts = spec.split(/(?=[.#])/), el = doc.createElement(parts[0] || 'div');
    for (var i = 1; i < parts.length; i++) {
      if (parts[i][0] === '.') el.classList.add(parts[i].slice(1));
      else el.id = parts[i].slice(1);
    }
    if (attrs != null && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids = attrs; attrs = null; }
    if (attrs) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'on') { for (var ev in v) el.addEventListener(ev, v[ev]); }
        else if (k === 'style' && typeof v === 'object') { for (var s in v) el.style.setProperty(s, v[s]); }
        else if (k === 'class') { String(v).split(/\s+/).forEach(function (c) { if (c) el.classList.add(c); }); }
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    if (kids == null || kids === false) return el;
    if (Array.isArray(kids)) { kids.forEach(function (k) { add(el, k); }); return el; }
    el.appendChild(kids.nodeType ? kids : doc.createTextNode(String(kids)));
    return el;
  }
  ui.h = h; ui.add = add;
  ui.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  ui.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  // ── Icons (24px stroke icons) ──────────────────────────────────────────
  var ICONS = {
    home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
    train: 'M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11',
    chart: 'M4 20V10M10 20V4M16 20v-7M2 20h20',
    more: 'M4 6h16M4 12h16M4 18h16',
    flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.6 1 2.4 2 2.8C11 9 10.5 6 12 3z',
    star: 'M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1L3.2 9.6l6.1-.8z',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13z',
    x: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    back: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    book: 'M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10',
    cards: 'M4 7.5h12v12H4zM8 7.5V4.5h12v12h-4',
    gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z',
    play: 'M8 5.5v13l10.5-6.5z',
    bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6z',
    snow: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9',
    clock: 'M12 7v5l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
    plus: 'M12 5v14M5 12h14',
    trash: 'M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13',
    del: 'M9 5.5h11v13H9L3 12zM12 9.5l5 5M17 9.5l-5 5',
    gauge: 'M4 16a8 8 0 1 1 16 0M12 16l4-6'
  };
  ui.icon = function (name, cls) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    var p = doc.createElementNS(NS, 'path');
    p.setAttribute('d', ICONS[name] || '');
    svg.appendChild(p);
    return svg;
  };
  ui.svg = function (tag, attrs, kids) {
    var el = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in (attrs || {})) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  };

  // ── Small components ───────────────────────────────────────────────────
  ui.stars = function (n, cls) {
    var row = h('span.stars' + (cls ? '.' + cls : ''), { 'aria-label': MR.t('{n} of 3 stars', { n: n }) });
    for (var i = 0; i < 3; i++) row.appendChild(ui.icon('star', i < n ? 'on' : 'off'));
    return row;
  };

  ui.badge = function (skill, cls) {
    return h('span.badge.d-' + skill.domain + (cls ? '.' + cls : ''), { text: skill.icon || '?', dir: 'ltr' });
  };

  // "{3/4}" becomes a stacked fraction; newlines become line breaks
  ui.math = function (str, tag) {
    var el = h(tag || 'span', { dir: 'ltr' });
    String(str).split('\n').forEach(function (line, li) {
      if (li) el.appendChild(h('br'));
      line.split(/(\{-?\d+\/\d+\})/).forEach(function (tok) {
        var f = /^\{(-?\d+)\/(\d+)\}$/.exec(tok);
        if (f) el.appendChild(h('span.frac', [h('span.fn', { text: f[1].replace('-', MR.MINUS) }), h('span.fd', { text: f[2] })]));
        else if (tok) el.appendChild(doc.createTextNode(tok));
      });
    });
    return el;
  };

  var toastTimer = null;
  ui.toast = function (msg) {
    var old = doc.querySelector('.toast');
    if (old) old.remove();
    var t = h('div.toast', { role: 'status', text: msg });
    doc.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, 2400);
  };

  // modal({title, text, body, actions:[{label, value, primary, danger}]}) -> Promise(value)
  ui.modal = function (o) {
    return new Promise(function (resolve) {
      var wrap = h('div.modal-wrap', { role: 'dialog', 'aria-modal': 'true' });
      var box = h('div.modal');
      if (o.title) box.appendChild(h('h2.modal-title', { text: o.title }));
      if (o.text) box.appendChild(h('p.modal-text', { text: o.text }));
      if (o.body) box.appendChild(o.body);
      var row = h('div.modal-actions');
      function close(v) { doc.removeEventListener('keydown', onKey, true); wrap.remove(); resolve(v); }
      function onKey(e) {
        if (e.key === 'Escape') { e.stopPropagation(); close(o.dismiss); }
      }
      (o.actions || [{ label: MR.t('OK'), value: true, primary: true }]).forEach(function (a) {
        row.appendChild(h('button.btn' + (a.primary ? '.primary' : '') + (a.danger ? '.danger' : ''), {
          text: a.label, on: { click: function () { close(a.value); } }
        }));
      });
      box.appendChild(row);
      wrap.appendChild(box);
      wrap.addEventListener('click', function (e) { if (e.target === wrap && o.dismissable !== false) close(o.dismiss); });
      doc.addEventListener('keydown', onKey, true);
      doc.body.appendChild(wrap);
      var first = row.querySelector('.primary') || row.querySelector('button');
      if (first) first.focus();
      ui._modalClose = close;
      ui._modalDismiss = function () { close(o.dismiss); };
    });
  };

  // On-screen number pad. extra: array of extra keys ('-', '.', '/', ':', 'R').
  ui.numpad = function (extra, onKey) {
    extra = extra || [];
    var pad = h('div.numpad', { dir: 'ltr' });
    function key(k, label, cls) {
      var b = h('button.key' + (cls ? '.' + cls : ''), { type: 'button', 'data-k': k, 'aria-label': label || k });
      if (k === 'del') b.appendChild(ui.icon('del'));
      else b.textContent = label || k;
      // pointerdown feels instant on touch screens; click is the fallback
      var fired = false;
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); fired = true; b.classList.add('down'); onKey(k); });
      b.addEventListener('pointerup', function () { b.classList.remove('down'); });
      b.addEventListener('pointerleave', function () { b.classList.remove('down'); });
      b.addEventListener('click', function () { if (!fired) onKey(k); fired = false; });
      return b;
    }
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (d) { pad.appendChild(key(d)); });
    var LAB = { '-': MR.MINUS, '.': '.', '/': '/', ':': ':', 'R': 'r' };
    if (extra.length <= 1) {
      pad.appendChild(extra[0] ? key(extra[0], LAB[extra[0]], 'alt.b') : h('span.key.blank.b'));
      pad.appendChild(key('0', null, 'b'));
      pad.appendChild(key('del', MR.t('Delete'), 'alt.b'));
    } else {
      // two extra keys: the bottom row holds four narrower keys
      pad.classList.add('four');
      pad.appendChild(key(extra[0], LAB[extra[0]], 'alt.b'));
      pad.appendChild(key('0', null, 'b'));
      pad.appendChild(key(extra[1], LAB[extra[1]], 'alt.b'));
      pad.appendChild(key('del', MR.t('Delete'), 'alt.b'));
    }
    pad.appendChild(key('ok', MR.t('OK'), 'ok'));
    return pad;
  };

  // simple inline sparkline (values oldest → newest)
  ui.spark = function (values, o) {
    o = o || {};
    var w = o.w || 96, hgt = o.h || 28, n = values.length;
    var svg = ui.svg('svg', { viewBox: '0 0 ' + w + ' ' + hgt, class: 'spark', 'aria-hidden': 'true' });
    if (n < 2) return svg;
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    if (hi === lo) { hi += 1; lo -= 1; }
    var pts = values.map(function (v, i) {
      var x = 3 + (w - 6) * i / (n - 1), y = 3 + (hgt - 6) * (1 - (v - lo) / (hi - lo));
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    svg.appendChild(ui.svg('polyline', { points: pts.join(' '), class: 'spark-line' }));
    var last = pts[n - 1].split(',');
    svg.appendChild(ui.svg('circle', { cx: last[0], cy: last[1], r: 2.6, class: 'spark-dot' }));
    return svg;
  };

  ui.secs = function (ms) {
    var s = ms / 1000;
    return (s < 10 ? s.toFixed(1) : Math.round(s)) + ' s';
  };
})(window);
