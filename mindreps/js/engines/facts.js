/* MindReps — fact review engine. Runs a spaced-repetition queue:
 * numeric cards are typed, text cards are multiple choice, "My Deck" cards
 * are self-graded. A missed card comes back later in the same round. */
(function (g) {
  'use strict';
  var MR = g.MR, ui = MR.ui, h = ui.h, doc = g.document;

  MR.factProblem = function (deck, card, rng) { return MR.srs.problem(deck, card, rng); };

  // self-graded card: show the question, reveal, grade yourself
  function askSelf(ctx, card) {
    var el = ui.clear(ctx.el);
    var t0 = ctx.now();
    return ctx.until(function (resolve) {
      var top = h('div.ask-top', [h('div.q.wordy', { text: card.q, dir: 'auto' })]);
      var mid = h('div.ask-mid');
      var show = h('button.btn.primary.big', { text: MR.t('Show answer') });
      mid.appendChild(show);
      function reveal() {
        var ms = ctx.now() - t0;
        ui.clear(mid);
        mid.appendChild(h('div.self-answer', { text: card.a, dir: 'auto' }));
        var row = h('div.self-grade');
        [['Forgot', false, 0], ['Hard', true, 9000], ['Good', true, 5000], ['Easy', true, 1000]].forEach(function (gr) {
          row.appendChild(h('button.btn' + (gr[1] ? '' : '.danger'), {
            text: MR.t(gr[0]), on: { click: function () { ctx.feedback(gr[1]); resolve({ ok: gr[1], ms: gr[1] ? gr[2] : ms }); } }
          }));
        });
        mid.appendChild(row);
      }
      show.addEventListener('click', reveal);
      el.appendChild(h('div.ask', [top, mid]));
      ctx.auto(function (mode) { resolve({ ok: mode !== 'wrong', ms: 1000 }); });
    });
  }

  MR.registerEngine('facts', {
    run: async function (ctx) {
      var queue = ctx.opt.queue.slice();
      var total = queue.length, first = {}, correct = 0, times = [], fresh = 0, guard = 0;
      var done = 0;
      while (queue.length && guard++ < total * 4) {
        var item = queue.shift();
        var deck = MR.decks[item.deck], card = item.card;
        var key = item.deck + ':' + card.id;
        ctx.progress(done, total);
        if (item.isNew && !first[key] && deck.type !== 'self') {
          // brief "new card" label so a first sighting isn't a blind guess
          ctx.status(MR.t('new'));
        }
        var r;
        if (deck.type === 'self') r = await askSelf(ctx, card);
        else {
          var p = MR.factProblem(deck, card, ctx.rng);
          var fake = Object.create(ctx); fake.skill = { layout: deck.layout || 'list' };
          r = deck.type === 'num' ? await MR.ask.numeric(fake, p, { plain: true }) : await MR.ask.choice(fake, p);
        }
        if (!first[key]) {
          first[key] = 1; done++;
          if (item.isNew) fresh++;
          if (r.ok) correct++;
          times.push(r.ms);
          MR.srs.grade(item.deck, card.id, r.ok, r.ms);
        }
        // missed: see it again a few cards later, until it is answered right
        if (!r.ok) queue.splice(Math.min(queue.length, 3), 0, item);
      }
      ctx.progress(total, total);
      return { correct: correct, total: total, times: times, fresh: fresh };
    }
  });
})(window);
