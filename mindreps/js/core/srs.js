/* MindReps — spaced repetition for fact decks (SM-2 style).
 * A card's state is [due day, interval days, ease ×100, successes in a row, lapses].
 * Grading is automatic: right/wrong plus how fast the answer came. */
(function (g) {
  'use strict';
  var MR = g.MR;
  var NEW_PER_DAY = 8;
  var cache = {};

  MR.srs = {
    NEW_PER_DAY: NEW_PER_DAY,

    cardsOf: function (deckId) {
      if (deckId === 'mydeck') {
        return MR.state.mydeck.map(function (c) { return { id: c.id, q: c.q, a: c.a }; });
      }
      if (!cache[deckId]) cache[deckId] = MR.decks[deckId].cards();
      return cache[deckId];
    },

    deckState: function (deckId) {
      var all = MR.state.cards;
      if (!all[deckId]) all[deckId] = { on: MR.decks[deckId].defaultOn ? 1 : 0, c: {} };
      return all[deckId];
    },
    isOn: function (deckId) { return !!MR.srs.deckState(deckId).on; },
    setOn: function (deckId, on) { MR.srs.deckState(deckId).on = on ? 1 : 0; },

    // [{deck, card}] with due <= today, oldest first
    due: function (deckId) {
      var day = MR.clock.day(), out = [];
      MR.deckList.forEach(function (deck) {
        if (deckId && deck.id !== deckId) return;
        var ds = MR.srs.deckState(deck.id);
        if (!ds.on && !deckId) return;
        MR.srs.cardsOf(deck.id).forEach(function (card) {
          var cs = ds.c[card.id];
          if (cs && cs[0] <= day) out.push({ deck: deck.id, card: card, due: cs[0] });
        });
      });
      out.sort(function (a, b) { return a.due - b.due; });
      return out;
    },
    dueCount: function () { return MR.srs.due().length; },

    newLeftToday: function () {
      var n = MR.state.srsNew, day = MR.clock.day();
      if (n.d !== day) { n.d = day; n.n = 0; }
      return Math.max(0, NEW_PER_DAY - n.n);
    },
    // unseen cards, taken round-robin across the enabled decks so one deck can't hog the day
    unseen: function (limit, deckId) {
      var lists = [];
      MR.deckList.forEach(function (deck) {
        if (deckId && deck.id !== deckId) return;
        var ds = MR.srs.deckState(deck.id);
        if (!ds.on && !deckId) return;
        var l = MR.srs.cardsOf(deck.id).filter(function (c) { return !ds.c[c.id]; })
          .map(function (c) { return { deck: deck.id, card: c, isNew: true }; });
        if (l.length) lists.push(l);
      });
      var out = [], i = 0;
      while (out.length < limit && lists.length) {
        var l2 = lists[i % lists.length];
        out.push(l2.shift());
        if (!l2.length) lists.splice(i % lists.length, 1); else i++;
      }
      return out;
    },

    // queue for one review round: due cards first, then today's new cards
    build: function (max, deckId) {
      max = max || 14;
      var q = MR.srs.due(deckId).slice(0, max);
      var room = max - q.length;
      var fresh = deckId ? Math.min(room, 10) : Math.min(room, MR.srs.newLeftToday());
      if (fresh > 0) q = q.concat(MR.srs.unseen(fresh, deckId));
      return q;
    },

    // grade the first attempt at a card in a session
    grade: function (deckId, cardId, ok, ms) {
      var deck = MR.decks[deckId], ds = MR.srs.deckState(deckId), day = MR.clock.day();
      var cs = ds.c[cardId], isNew = !cs;
      if (isNew) {
        cs = ds.c[cardId] = [day, 0, 250, 0, 0];
        var n = MR.state.srsNew;
        if (n.d !== day) { n.d = day; n.n = 0; }
        n.n++;
      }
      var fast = deck.fast || 3000;
      if (!ok) {
        cs[4] += 1; cs[3] = 0; cs[1] = 0;
        cs[2] = Math.max(130, cs[2] - 20);
        cs[0] = day + 1;
        return cs;
      }
      var q = ms <= fast ? 2 : ms <= fast * 2.5 ? 1 : 0;      // easy / good / hard
      var ease = cs[2] / 100, ivl;
      if (cs[3] === 0) ivl = q === 2 ? 3 : 1;
      else if (cs[3] === 1) ivl = q === 2 ? 7 : q === 1 ? 4 : 2;
      else ivl = Math.round(cs[1] * (q === 2 ? ease * 1.15 : q === 1 ? ease : 1.2));
      ivl = Math.min(365, Math.max(cs[1] + 1, ivl));
      if (q === 2) cs[2] = Math.min(280, cs[2] + 10);
      if (q === 0) cs[2] = Math.max(130, cs[2] - 15);
      cs[3] += 1; cs[1] = ivl; cs[0] = day + ivl;
      return cs;
    },

    stats: function (deckId) {
      var ds = MR.srs.deckState(deckId), cards = MR.srs.cardsOf(deckId), day = MR.clock.day();
      var s = { total: cards.length, seen: 0, mature: 0, due: 0 };
      cards.forEach(function (c) {
        var cs = ds.c[c.id];
        if (!cs) return;
        s.seen++;
        if (cs[1] >= 21) s.mature++;
        if (cs[0] <= day) s.due++;
      });
      return s;
    },
    clearCache: function () { cache = {}; },

    // Turn a card into something an engine can ask. Pure: used by the tests too.
    //   num decks -> a numeric problem; mc decks -> a choice problem
    problem: function (deck, card, rng) {
      var note = card.note || deck.prompt || null;
      if (deck.type === 'num') {
        return { q: card.q, a: card.a, fmt: card.fmt || 'int', note: note, unit: card.unit, dp: card.dp };
      }
      var options;
      if (deck.options) options = deck.options.slice();          // fixed answer list, fixed order
      else {
        var opts = [], seen = {}; seen[card.a] = 1;
        if (card.opts) opts = card.opts.slice();
        else {
          var pool = rng.shuffle(MR.srs.cardsOf(deck.id));
          // prefer distractors from the same group (e.g. the same continent)
          var pass = [function (c) { return card.g != null && c.g === card.g; }, function () { return true; }];
          for (var s = 0; s < pass.length && opts.length < 3; s++) {
            for (var i = 0; i < pool.length && opts.length < 3; i++) {
              if (!seen[pool[i].a] && pass[s](pool[i])) { seen[pool[i].a] = 1; opts.push(pool[i].a); }
            }
          }
        }
        options = rng.shuffle(opts.concat([card.a]));
      }
      return { q: card.q, note: note, options: options, a: options.indexOf(card.a), steps: card.why ? [card.why] : null };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
