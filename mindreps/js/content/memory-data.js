/* MindReps — raw material for the memory exercises (English pack).
 * Plain data only: no DOM, safe to load in Node. A translation would replace
 * nouns/names/loci/stories here and leave the generators untouched. */
(function (g) {
  'use strict';
  var MR = g.MR;

  function words(s) { return s.trim().split(/\s+/); }

  var D = MR.memdata = {};

  // Concrete, picturable nouns (the easiest kind of word to remember, and the
  // kind memory techniques are built on).
  D.nouns = words(
    'cat dog horse cow sheep goat pig rabbit mouse tiger lion bear wolf fox deer monkey camel eagle owl duck ' +
    'goose swan parrot shark whale dolphin frog snake turtle spider ant bee butterfly crab snail zebra giraffe donkey pigeon lizard ' +
    'apple banana orange lemon grape cherry peach pear melon mango carrot potato tomato onion garlic pepper bread cheese butter egg ' +
    'rice pasta soup salad honey sugar salt cake cookie pizza olive corn bean nut milk tea coffee juice ' +
    'chair table bed sofa lamp mirror clock door window carpet curtain pillow blanket towel soap brush comb bottle cup plate ' +
    'bowl spoon fork knife kettle oven fridge bucket broom candle key lock shelf drawer basket vase ladder hammer nail rope ' +
    'shirt jacket coat hat scarf glove sock shoe boot belt dress skirt ring watch glasses pocket button zipper ' +
    'tree flower leaf grass rock river lake ocean beach island mountain hill forest desert cave cloud rain snow storm moon ' +
    'star sun bridge tower castle market garden farm road tunnel harbor station airport school library museum hospital hotel bank park ' +
    'car bus train plane boat ship bicycle truck rocket wheel engine ticket map compass tent backpack camera phone radio guitar ' +
    'piano drum violin trumpet ball kite puzzle book pencil paper letter stamp coin wallet umbrella suitcase helmet anchor flag bell'
  );

  // First names. Faces only get a beard or moustache with a name from `m`.
  D.namesF = words('Anna Lena Sofia Mia Layla Nora Amira Zara Maya Elena Sara Yuki Hana Nadia Ingrid Clara Olga Aisha Priya Rosa ' +
    'Tessa Leila Dalia Fatima Helga Julia Lucia Nina Petra Selma Uma Vera Yara');
  D.namesM = words('Omar Marco Jamal Chen Diego Felix Hugo Ivan Tariq Kofi Mateo Leo Pablo Ravi Samir Luca Jonas Emil Karim Viktor ' +
    'Bruno Erik Gabriel Ismail Kenji Malik Oscar Rashid Tomas Walid Zane');

  D.jobs = words('baker pilot nurse farmer dentist painter lawyer chef teacher driver plumber singer tailor judge sailor florist ' +
    'barber carpenter coach vet miner guard clerk waiter');
  D.cities = words('Lisbon Oslo Cairo Lima Kyoto Vienna Nairobi Toronto Sydney Prague Athens Dublin Seoul Havana Tunis Riga Geneva Porto Milan Delhi');
  D.days = words('Monday Tuesday Wednesday Thursday Friday Saturday Sunday');
  D.colors = words('red blue green yellow black white pink purple brown grey');
  D.transport = words('train bus ferry tram taxi');
  D.hobbies = words('chess tennis pottery sailing karate baking fishing dancing hiking knitting boxing surfing');
  D.foods = words('soup pizza rice pasta salad noodles curry pancakes sandwiches dumplings');
  // countable things with a regular plural
  D.things = words('book map coin key pencil ticket candle apple lemon stamp bottle spoon button ribbon postcard');

  D.consonants = words('B C D F G H J K L M N P Q R S T V W X Z');
  D.nbackLetters = words('C H K L Q R S T');

  // A fixed walk through a house and down the street: the "memory palace".
  D.loci = ['front door', 'hallway', 'coat rack', 'stairs', 'sofa', 'television', 'bookshelf', 'dining table', 'kitchen sink', 'fridge',
    'oven', 'kitchen window', 'back door', 'garden bench', 'garden shed', 'garage', 'driveway', 'mailbox', 'street lamp', 'bus stop',
    'bakery', 'pharmacy', 'fountain', 'park gate', 'playground', 'bridge', 'library steps', 'market stall', 'train station', 'clock tower'];

  // Flat shapes on a 24 × 24 grid, drawn filled. Index = shape id (stable).
  D.shapes = [
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z',                                  // 0 circle
    'M4 4h16v16H4z',                                                         // 1 square
    'M12 3l10 18H2z',                                                        // 2 triangle
    'M12 2l9 10-9 10-9-10z',                                                 // 3 diamond
    'M12 2l3 7 7.5.6-5.7 5 1.8 7.4L12 18l-6.6 4 1.8-7.4-5.7-5L9 9z',         // 4 star
    'M12 21C5 15 2 11.5 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 3.5-3 7-10 13z', // 5 heart
    'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',                                         // 6 plus
    'M20 14.5A9 9 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',                         // 7 moon
    'M7 3h10l5 9-5 9H7l-5-9z',                                               // 8 hexagon
    'M12 2c4 5.5 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7.5 7-13z',                   // 9 drop
    'M13 2L4 14h6l-1 8 10-13h-6z',                                           // 10 bolt
    'M12 2l9 10h-6v10H9V12H3z',                                              // 11 arrow
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zm0 5a4 4 0 1 1 0 8a4 4 0 1 1 0-8z', // 12 ring
    'M12 2l10 7.5-3.8 12H5.8L2 9.5z',                                        // 13 pentagon
    'M12 2l10 9h-3v11H5V11H2z',                                              // 14 house
    'M5 2h2v2h12l-3 5 3 5H7v8H5z',                                           // 15 flag
    'M4 4h16l-3 17H7z',                                                      // 16 cup
    'M3 7l5 5 4-8 4 8 5-5-2 13H5z',                                          // 17 crown
    'M4 20C4 10 10 4 20 4c0 10-6 16-16 16z',                                 // 18 leaf
    'M2 16a10 10 0 0 1 20 0z',                                               // 19 dome
    'M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z',                     // 20 cross
    'M4 3h16l-6 9 6 9H4l6-9z',                                               // 21 hourglass
    'M4 3h7v11h9v7H4z',                                                      // 22 corner
    'M2 9h20v6H2z'                                                           // 23 bar
  ];
  D.shapeNames = ['circle', 'square', 'triangle', 'diamond', 'star', 'heart', 'plus', 'moon', 'hexagon', 'drop', 'bolt', 'arrow',
    'ring', 'pentagon', 'house', 'flag', 'cup', 'crown', 'leaf', 'dome', 'cross', 'hourglass', 'corner', 'bar'];
  D.nColors = 6;      // symbol code = shape * nColors + colour

  // ── Mini-stories ───────────────────────────────────────────────────────
  // Sentences are templates over a shared set of slots; each slot that a
  // sentence introduces can be asked about with the question beside it.
  D.stories = [
    { id: 'trip', lines: [
      { t: 'On {day}, {name} took the {time} {transport} to {city}.',
        q: { day: 'On which day did the journey start?', name: 'Who made the journey?', time: 'What time did the journey start?', transport: 'How did the traveller set off?', city: 'Where was the traveller going?' } },
      { t: '{name} carried a {color} bag with {n} {thing}s inside.',
        q: { color: 'What colour was the bag?', n: 'How many things were in the bag?', thing: 'What was in the bag?' } },
      { t: 'At the station {name2}, a {job} from {city2}, was waiting.',
        q: { name2: 'Who was waiting at the station?', job: 'What was the job of the person waiting?', city2: 'Where was the person waiting from?' } },
      { t: 'They ate {food} for lunch and paid {price} in total.',
        q: { food: 'What did they eat for lunch?', price: 'How much was lunch?' } },
      { t: 'The way back left from platform {plat} at {time2}.',
        q: { plat: 'Which platform did the way back leave from?', time2: 'What time did the way back leave?' } },
      { t: 'That evening {name} went to a {hobby} class in room {room}.',
        q: { hobby: 'What kind of class was it that evening?', room: 'Which room was the evening class in?' } }
    ] },
    { id: 'parcel', lines: [
      { t: 'A parcel came for {name}, who works as a {job} in {city}.',
        q: { name: 'Who got the parcel?', job: 'What is the job of the person who got the parcel?', city: 'In which city does the person who got the parcel work?' } },
      { t: 'It arrived on {day} morning at {time}, sent by {name2}.',
        q: { day: 'On which day did the parcel arrive?', time: 'What time did the parcel arrive?', name2: 'Who sent the parcel?' } },
      { t: 'Inside were {n} {color} {thing}s and a note.',
        q: { n: 'How many things were in the parcel?', color: 'What colour were the things in the parcel?', thing: 'What was in the parcel?' } },
      { t: 'The note said to bring them to {city2} by {transport}.',
        q: { city2: 'Where did the note say to take the things?', transport: 'How did the note say to travel?' } },
      { t: 'The ticket cost {price} and the seat number was {plat}.',
        q: { price: 'How much was the ticket?', plat: 'What was the seat number?' } },
      { t: '{name} arrived at {time2}, just in time for the {hobby} lesson in room {room}.',
        q: { time2: 'What time was the arrival for the lesson?', hobby: 'What kind of lesson was about to start?', room: 'Which room was the lesson in?' } }
    ] },
    { id: 'party', lines: [
      { t: '{name2} planned a surprise party for {name} on {day}.',
        q: { name2: 'Who planned the party?', name: 'Who was the party for?', day: 'On which day was the party?' } },
      { t: '{n} guests were invited, and each brought a {color} {thing}.',
        q: { n: 'How many guests were invited?', color: 'What colour were the gifts?', thing: 'What did each guest bring?' } },
      { t: 'The party was held in {city}, in room {room} of an old hotel.',
        q: { city: 'In which city was the party?', room: 'Which hotel room was the party in?' } },
      { t: 'A {job} from {city2} served {food} at {time}.',
        q: { job: 'What was the job of the person serving food?', city2: 'Where was the person serving food from?', food: 'What food was served?', time: 'What time was the food served?' } },
      { t: 'The cake cost {price} and had {plat} candles on it.',
        q: { price: 'How much was the cake?', plat: 'How many candles were on the cake?' } },
      { t: 'At {time2} everyone left by {transport} to watch a {hobby} show.',
        q: { time2: 'What time did everyone leave?', transport: 'How did everyone leave?', hobby: 'What kind of show did they watch?' } }
    ] }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
