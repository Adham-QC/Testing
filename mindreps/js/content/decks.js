/* MindReps — fact decks for spaced repetition, plus tips and the "how this works" text.
 *
 * Deck: { id, name, desc, icon, type:'num'|'mc'|'self', defaultOn, fast(ms), prompt, layout,
 *         options:[…] (fixed answer list, optional), cards: fn -> [{id, q, a, …}] }
 *   num cards:  a = number (or [n, d] with fmt:'frac'); optional fmt, dp, unit, note
 *   mc cards:   a = string; distractors come from other cards (same `g` group first)
 * Card ids are storage keys: never change them once shipped. */
(function (g) {
  'use strict';
  var MR = g.MR, T = MR.TIMES;
  var SUP = { '0': '\u2070', '1': '\u00B9', '2': '\u00B2', '3': '\u00B3', '4': '\u2074', '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079' };
  function sup(n) { return String(n).split('').map(function (c) { return SUP[c]; }).join(''); }

  // ── Arithmetic facts ───────────────────────────────────────────────────
  function tableCards(rows, lo, hi) {
    var out = [];
    rows.forEach(function (a) {
      for (var b = lo; b <= hi; b++) {
        if (rows.indexOf(b) >= 0 && rows.indexOf(b) < rows.indexOf(a)) continue;   // each pair once
        var flip = (a + b) % 2 === 1;
        out.push({ id: Math.min(a, b) + 'x' + Math.max(a, b), q: (flip ? b : a) + ' ' + T + ' ' + (flip ? a : b), a: a * b });
      }
    });
    return out;
  }

  MR.registerDeck({
    id: 'tables', name: 'Times tables', desc: 'Every product up to 12 \u00D7 12, until each one is instant.', icon: T,
    type: 'num', defaultOn: true, fast: 2500,
    cards: function () { return tableCards([2, 10, 5, 11, 3, 4, 9, 6, 8, 7, 12], 2, 12); }
  });

  MR.registerDeck({
    id: 'tables-20', name: 'Tables 13 to 20', desc: 'The next layer: 13 to 20, times 2 to 9.', icon: '13' + T,
    type: 'num', fast: 4000,
    cards: function () {
      var out = [];
      [15, 20, 13, 14, 16, 18, 17, 19].forEach(function (a) {
        for (var b = 2; b <= 9; b++) out.push({ id: a + 'x' + b, q: a + ' ' + T + ' ' + b, a: a * b });
      });
      return out;
    }
  });

  MR.registerDeck({
    id: 'squares', name: 'Squares to 32', desc: '11\u00B2 up to 32\u00B2. They turn up everywhere in mental math.', icon: 'n\u00B2',
    type: 'num', defaultOn: true, fast: 3000,
    cards: function () {
      var out = [];
      for (var n = 11; n <= 32; n++) out.push({ id: 'sq' + n, q: n + '\u00B2', a: n * n });
      return out;
    }
  });

  MR.registerDeck({
    id: 'cubes', name: 'Cubes', desc: '2\u00B3 up to 12\u00B3.', icon: 'n\u00B3', type: 'num', fast: 3500,
    cards: function () {
      var out = [];
      for (var n = 2; n <= 12; n++) out.push({ id: 'cu' + n, q: n + '\u00B3', a: n * n * n });
      return out;
    }
  });

  MR.registerDeck({
    id: 'pow2', name: 'Powers of 2', desc: '2\u00B9 up to 2\u00B2\u2070.', icon: '2\u207F', type: 'num', fast: 3500,
    cards: function () {
      var out = [];
      for (var e = 1; e <= 20; e++) out.push({ id: 'p2-' + e, q: '2' + sup(e), a: Math.pow(2, e) });
      return out;
    }
  });

  MR.registerDeck({
    id: 'fdp', name: 'Fractions and percents', desc: 'Know 1/8 = 12.5% on sight, both ways round.', icon: '\u00BD%',
    type: 'num', defaultOn: true, fast: 3500,
    cards: function () {
      var F = [[1, 2, 50], [1, 4, 25], [3, 4, 75], [1, 5, 20], [1, 10, 10], [2, 5, 40], [3, 5, 60], [4, 5, 80],
        [1, 3, 33.3], [2, 3, 66.7], [1, 8, 12.5], [3, 8, 37.5], [5, 8, 62.5], [7, 8, 87.5],
        [1, 20, 5], [1, 25, 4], [1, 50, 2], [1, 6, 16.7], [5, 6, 83.3], [1, 9, 11.1], [1, 12, 8.3], [1, 40, 2.5]];
      var out = [];
      F.forEach(function (f) {
        out.push({ id: f[0] + '_' + f[1] + '-p', q: '{' + f[0] + '/' + f[1] + '}', note: 'as a percent', a: f[2], fmt: 'dec', dp: 1, unit: '%' });
      });
      // and back again, for the ones that are exact
      F.forEach(function (f) {
        if (f[2] * f[1] !== f[0] * 100) return;
        out.push({ id: f[0] + '_' + f[1] + '-f', q: MR.fmt(f[2]) + '%', note: 'as a fraction', a: [f[0], f[1]], fmt: 'frac' });
      });
      return out;
    }
  });

  MR.registerDeck({
    id: 'primes', name: 'Prime or not', desc: 'Recognise the primes below 200, and the impostors like 91.', icon: 'P?',
    type: 'mc', layout: 'row', options: ['Prime', 'Not prime'], prompt: 'prime?', fast: 2500,
    cards: function () {
      var out = [], hard = [], rest = [];
      for (var n = 11; n < 200; n += 2) {
        if (n % 5 === 0) continue;
        var f = 0;
        for (var d = 3; d * d <= n; d += 2) if (n % d === 0) { f = d; break; }
        var card = { id: 'n' + n, q: String(n), a: f ? 'Not prime' : 'Prime' };
        if (f) card.why = n + ' = ' + f + ' ' + T + ' ' + (n / f);
        (n < 100 ? hard : rest).push(card);
      }
      return out.concat(hard, rest);
    }
  });

  // ── Memory systems ─────────────────────────────────────────────────────
  MR.registerDeck({
    id: 'alpha', name: 'Alphabet positions', desc: 'M is 13, T is 20. Handy for codes, filing and puzzles.', icon: 'A1',
    type: 'num', prompt: 'position in the alphabet', fast: 3000,
    cards: function () {
      // anchors first (every fifth letter), then the rest
      var L = 'AEJOTYZ' + 'BCDFGHIKLMNPQRSUVWX', out = [];
      L.split('').forEach(function (c) { out.push({ id: c, q: c, a: c.charCodeAt(0) - 64 }); });
      return out;
    }
  });

  MR.registerDeck({
    id: 'major', name: 'Major system sounds', desc: 'One consonant sound per digit: the code that turns numbers into words you can picture.', icon: '0s',
    type: 'mc', prompt: 'which sound?', fast: 3000,
    cards: function () {
      var S = ['s, z', 't, d', 'n', 'm', 'r', 'l', 'j, sh, ch', 'k, hard g', 'f, v', 'p, b'];
      var W = ['z is the first letter of zero', 't has one downstroke', 'n has two downstrokes', 'm has three downstrokes', 'four ends in r',
        'L is the Roman numeral for 50', 'a flipped 6 looks like a J', 'K is made of two 7s', 'a handwritten f looks like an 8', 'p is a mirrored 9'];
      return S.map(function (s, i) { return { id: 'd' + i, q: String(i), a: s, why: W[i] }; });
    }
  });

  // ── General knowledge ──────────────────────────────────────────────────
  var CAPITALS = [
    // well known first; g = region for close distractors
    ['France', 'Paris', 'eu'], ['Germany', 'Berlin', 'eu'], ['Italy', 'Rome', 'eu'], ['Spain', 'Madrid', 'eu'], ['United Kingdom', 'London', 'eu'],
    ['Japan', 'Tokyo', 'as'], ['China', 'Beijing', 'as'], ['Egypt', 'Cairo', 'af'], ['Russia', 'Moscow', 'eu'], ['United States', 'Washington, D.C.', 'na'],
    ['Canada', 'Ottawa', 'na'], ['Australia', 'Canberra', 'oc'], ['Brazil', 'Bras\u00EDlia', 'sa'], ['India', 'New Delhi', 'as'], ['Turkey', 'Ankara', 'as'],
    ['Greece', 'Athens', 'eu'], ['Portugal', 'Lisbon', 'eu'], ['Netherlands', 'Amsterdam', 'eu'], ['Belgium', 'Brussels', 'eu'], ['Austria', 'Vienna', 'eu'],
    ['Switzerland', 'Bern', 'eu'], ['Ireland', 'Dublin', 'eu'], ['Sweden', 'Stockholm', 'eu'], ['Norway', 'Oslo', 'eu'], ['Denmark', 'Copenhagen', 'eu'],
    ['Finland', 'Helsinki', 'eu'], ['Poland', 'Warsaw', 'eu'], ['Ukraine', 'Kyiv', 'eu'], ['Saudi Arabia', 'Riyadh', 'as'], ['United Arab Emirates', 'Abu Dhabi', 'as'],
    ['Iran', 'Tehran', 'as'], ['Iraq', 'Baghdad', 'as'], ['South Korea', 'Seoul', 'as'], ['Thailand', 'Bangkok', 'as'], ['Vietnam', 'Hanoi', 'as'],
    ['Indonesia', 'Jakarta', 'as'], ['Philippines', 'Manila', 'as'], ['Pakistan', 'Islamabad', 'as'], ['New Zealand', 'Wellington', 'oc'], 
    ['Cuba', 'Havana', 'na'], ['Argentina', 'Buenos Aires', 'sa'], ['Chile', 'Santiago', 'sa'], ['Peru', 'Lima', 'sa'], ['Colombia', 'Bogot\u00E1', 'sa'],
    ['Venezuela', 'Caracas', 'sa'], ['Nigeria', 'Abuja', 'af'], ['Kenya', 'Nairobi', 'af'], ['Ethiopia', 'Addis Ababa', 'af'], ['Morocco', 'Rabat', 'af'],
    ['Algeria', 'Algiers', 'af'], ['Tunisia', 'Tunis', 'af'], ['Ghana', 'Accra', 'af'],
    // second tier
    ['Czechia', 'Prague', 'eu'], ['Hungary', 'Budapest', 'eu'], ['Romania', 'Bucharest', 'eu'], ['Bulgaria', 'Sofia', 'eu'], ['Serbia', 'Belgrade', 'eu'],
    ['Croatia', 'Zagreb', 'eu'], ['Slovakia', 'Bratislava', 'eu'], ['Slovenia', 'Ljubljana', 'eu'], ['Iceland', 'Reykjavik', 'eu'], ['Estonia', 'Tallinn', 'eu'],
    ['Latvia', 'Riga', 'eu'], ['Lithuania', 'Vilnius', 'eu'], ['Belarus', 'Minsk', 'eu'], ['Malta', 'Valletta', 'eu'], ['Cyprus', 'Nicosia', 'eu'],
    ['Albania', 'Tirana', 'eu'], ['Bosnia and Herzegovina', 'Sarajevo', 'eu'], ['North Macedonia', 'Skopje', 'eu'], ['Montenegro', 'Podgorica', 'eu'], ['Moldova', 'Chi\u0219in\u0103u', 'eu'],
    ['Georgia', 'Tbilisi', 'as'], ['Armenia', 'Yerevan', 'as'], ['Azerbaijan', 'Baku', 'as'], ['Kazakhstan', 'Astana', 'as'], ['Uzbekistan', 'Tashkent', 'as'],
    ['Afghanistan', 'Kabul', 'as'], ['Bangladesh', 'Dhaka', 'as'], ['Nepal', 'Kathmandu', 'as'], ['Malaysia', 'Kuala Lumpur', 'as'], ['Cambodia', 'Phnom Penh', 'as'],
    ['Laos', 'Vientiane', 'as'], ['Myanmar', 'Naypyidaw', 'as'], ['Mongolia', 'Ulaanbaatar', 'as'], ['North Korea', 'Pyongyang', 'as'], ['Jordan', 'Amman', 'as'],
    ['Lebanon', 'Beirut', 'as'], ['Syria', 'Damascus', 'as'], ['Qatar', 'Doha', 'as'], ['Bahrain', 'Manama', 'as'],
    ['Oman', 'Muscat', 'as'], ['Yemen', 'Sanaa', 'as'], ['Libya', 'Tripoli', 'af'], ['Sudan', 'Khartoum', 'af'], ['Senegal', 'Dakar', 'af'],
    ['Tanzania', 'Dodoma', 'af'], ['Uganda', 'Kampala', 'af'], ['Rwanda', 'Kigali', 'af'], ['Angola', 'Luanda', 'af'], ['Zimbabwe', 'Harare', 'af'],
    ['Zambia', 'Lusaka', 'af'], ['Mozambique', 'Maputo', 'af'], ['Madagascar', 'Antananarivo', 'af'], ['Cameroon', 'Yaound\u00E9', 'af'], ['Ivory Coast', 'Yamoussoukro', 'af'],
    ['DR Congo', 'Kinshasa', 'af'], ['Somalia', 'Mogadishu', 'af'], ['Mali', 'Bamako', 'af'], ['Ecuador', 'Quito', 'sa'], ['Uruguay', 'Montevideo', 'sa'],
    ['Paraguay', 'Asunci\u00F3n', 'sa'], ['Costa Rica', 'San Jos\u00E9', 'na'], ['Jamaica', 'Kingston', 'na'],
    ['Dominican Republic', 'Santo Domingo', 'na'], ['Haiti', 'Port-au-Prince', 'na'], ['Fiji', 'Suva', 'oc'], ['Papua New Guinea', 'Port Moresby', 'oc'],
    // deep cuts
    ['Kyrgyzstan', 'Bishkek', 'as'], ['Tajikistan', 'Dushanbe', 'as'], ['Turkmenistan', 'Ashgabat', 'as'], ['Bhutan', 'Thimphu', 'as'], ['Maldives', 'Mal\u00E9', 'as'],
    ['Brunei', 'Bandar Seri Begawan', 'as'], ['Timor-Leste', 'Dili', 'as'], ['Namibia', 'Windhoek', 'af'], ['Botswana', 'Gaborone', 'af'], ['Malawi', 'Lilongwe', 'af'],
    ['Niger', 'Niamey', 'af'], ['Chad', 'N\u2019Djamena', 'af'], ['Burkina Faso', 'Ouagadougou', 'af'], ['Guinea', 'Conakry', 'af'], ['Sierra Leone', 'Freetown', 'af'],
    ['Liberia', 'Monrovia', 'af'], ['Togo', 'Lom\u00E9', 'af'], ['Benin', 'Porto-Novo', 'af'], ['Gabon', 'Libreville', 'af'], ['Republic of the Congo', 'Brazzaville', 'af'],
    ['Central African Republic', 'Bangui', 'af'], ['South Sudan', 'Juba', 'af'], ['Eritrea', 'Asmara', 'af'], ['Mauritania', 'Nouakchott', 'af'], ['Gambia', 'Banjul', 'af'],
    ['Cape Verde', 'Praia', 'af'], ['Mauritius', 'Port Louis', 'af'], ['Lesotho', 'Maseru', 'af'], ['Honduras', 'Tegucigalpa', 'na'], ['El Salvador', 'San Salvador', 'na'],
    ['Nicaragua', 'Managua', 'na'], ['Belize', 'Belmopan', 'na'], ['Bahamas', 'Nassau', 'na'], ['Trinidad and Tobago', 'Port of Spain', 'na'], ['Barbados', 'Bridgetown', 'na'],
    ['Guyana', 'Georgetown', 'sa'], ['Suriname', 'Paramaribo', 'sa'], ['Samoa', 'Apia', 'oc'], ['Tonga', 'Nuku\u02BBalofa', 'oc'], ['Vanuatu', 'Port Vila', 'oc'],
    ['Solomon Islands', 'Honiara', 'oc'], ['Liechtenstein', 'Vaduz', 'eu']
  ];
  MR.registerDeck({
    id: 'capitals', name: 'World capitals', desc: 'From the famous ones to the deep cuts. A few new ones each day.', icon: 'Cap',
    type: 'mc', prompt: 'capital city?', fast: 3500,
    cards: function () {
      return CAPITALS.map(function (c) {
        return { id: c[0].toLowerCase().replace(/[^a-z]+/g, '-'), q: c[0], a: c[1], g: c[2] };
      });
    }
  });

  var ELEMENTS = ['H Hydrogen', 'He Helium', 'Li Lithium', 'Be Beryllium', 'B Boron', 'C Carbon', 'N Nitrogen', 'O Oxygen', 'F Fluorine', 'Ne Neon',
    'Na Sodium', 'Mg Magnesium', 'Al Aluminium', 'Si Silicon', 'P Phosphorus', 'S Sulfur', 'Cl Chlorine', 'Ar Argon', 'K Potassium', 'Ca Calcium',
    'Sc Scandium', 'Ti Titanium', 'V Vanadium', 'Cr Chromium', 'Mn Manganese', 'Fe Iron', 'Co Cobalt', 'Ni Nickel', 'Cu Copper', 'Zn Zinc',
    'Ga Gallium', 'Ge Germanium', 'As Arsenic', 'Se Selenium', 'Br Bromine', 'Kr Krypton',
    'Ag Silver', 'Sn Tin', 'I Iodine', 'Pt Platinum', 'Au Gold', 'Hg Mercury', 'Pb Lead', 'W Tungsten', 'U Uranium'];
  MR.registerDeck({
    id: 'elements', name: 'Chemical elements', desc: 'The first 36 symbols, plus the ones that do not match their names.', icon: 'Fe',
    type: 'mc', prompt: 'which element?', fast: 3000,
    cards: function () {
      return ELEMENTS.map(function (e) { var p = e.split(' '); return { id: p[0], q: p[0], a: p[1] }; });
    }
  });

  // The user's own cards (stored in state; see MR.srs.cardsOf).
  MR.registerDeck({
    id: 'mydeck', name: 'My Deck', desc: 'Your own cards: names, vocabulary, numbers, anything. Any language works.', icon: 'My',
    type: 'self', defaultOn: true, cards: function () { return []; }
  });

  // ── Tip of the day ─────────────────────────────────────────────────────
  MR.tips = [
    { t: 'Sleep is when memories are saved', b: 'What you practise today is filed away tonight. A short night can undo a good session.' },
    { t: 'One thing at a time', b: 'People who juggle screens all day remember less, even when the screens are off. Put the phone face down for the task that matters.' },
    { t: 'Testing beats re-reading', b: 'Trying to recall something strengthens it far more than looking at it again. That is why this app keeps asking instead of showing.' },
    { t: 'Say the name back', b: 'When you meet someone, use their name once in the first minute, and link it to something you can picture.' },
    { t: 'Little and often', b: 'Ten minutes every day beats an hour on Sunday. Spacing practice out is the single biggest lever on memory.' },
    { t: 'Struggle is the point', b: 'Getting about one in six wrong is the sweet spot for learning. If everything feels easy, move up a level.' },
    { t: 'Walk it off', b: 'A brisk walk raises attention and mood for the next hour or two. A good warm-up before anything hard.' },
    { t: 'Make it a picture', b: 'Brains hold on to images and places far better than to words and numbers. Turn what you want to keep into a strange little scene.' },
    { t: 'Write it down, then let go', b: 'A list on paper frees up working memory. Forgetting things you never wrote down is not a memory problem.' },
    { t: 'Estimate first', b: 'Before you reach for a calculator, guess the size of the answer. It trains number sense and catches typos.' },
    { t: 'Mix it up', b: 'Switching between kinds of problem feels harder than doing one kind in a row, and it sticks about twice as well.' },
    { t: 'Stress shrinks working memory', b: 'When your head feels full, it often is: worry uses the same mental space as thinking. Three slow breaths genuinely help.' },
    { t: 'Teach it', b: 'Explaining a trick to someone else, or just out loud to yourself, is one of the fastest ways to make it stick.' },
    { t: 'Same place, same time', b: 'Tie your practice to something you already do every day, like the first coffee. Habits need a hook.' }
  ];

  MR.aboutText = [
    { h: 'What this is' },
    { p: 'A daily gym for the skills you actually use: quick arithmetic, holding things in mind, remembering facts, staying focused, and reasoning. Every exercise has endless levels that get harder as you get better.' },
    { h: 'What the research says' },
    { p: 'Brain games mostly make you better at the game. So the heart of this app is the real thing: real arithmetic with the shortcuts human calculators use, and real memory techniques. The abstract attention and memory games are here as honest exercise for those skills, not as a promise to raise your IQ.' },
    { p: 'Four ideas from learning research run through everything. Recall beats re-reading, so the app asks instead of showing. Spacing beats cramming, so facts come back after longer and longer gaps. Mixing beats repeating, so the daily workout shuffles different skills. And learning is fastest when you get most, but not all, of the answers right, so levels adapt to keep you there.' },
    { h: 'Stars and levels' },
    { p: 'One star for 70% correct. Two stars for 85%, which unlocks the next level. Three stars for 95% at a quick pace. Three stars on your first try skips a level ahead. There is no last level.' },
    { h: 'Streaks' },
    { p: 'Finish the daily workout to keep your streak. A day runs until 3 in the morning. Every seven days in a row earns a freeze, which covers one missed day automatically.' },
    { h: 'Your data' },
    { p: 'Everything stays on this device. Nothing is sent anywhere. Use the backup code in Settings to move your progress to another phone or browser.' },
    { h: 'If you are worried about your memory' },
    { p: 'Slower sums and everyday forgetfulness in your twenties and thirties usually come from lack of practice, short sleep, stress, or doing three things at once. If it is getting worse quickly or getting in the way of work and daily life, that is worth a conversation with a doctor, not an app.' },
    { h: 'Credits' },
    { p: 'The English dictionary behind the word exercises is derived from SCOWL (Spell Checker Oriented Word Lists), copyright 2000\u20132016 Kevin Atkinson, used under its permissive licence. The full notice ships with the app as THIRD-PARTY.md.' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
