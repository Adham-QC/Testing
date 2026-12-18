/* MindReps — lesson cards. Short on purpose: one idea, a worked example, go.
 * body items: 'paragraph' | {ex:[lines]} | {tip:'…'} | {h:'heading'} */
(function (g) {
  'use strict';
  var MR = g.MR, L = MR.registerLesson;
  var G = 'Mental math';

  L({ id: 'ltr-add', group: G, title: 'Add from the left', sub: 'Tens first, then ones', body: [
    'On paper you start from the right. In your head, start from the left: the big part first, so the answer builds up in the order you say it.',
    { ex: ['47 + 38', '47 + 30 = 77', '77 + 8 = 85'] },
    'Keep one running total. You never hold more than one number in mind.',
    { tip: 'Bigger numbers work the same way: hundreds, then tens, then ones.' }
  ] });

  L({ id: 'ltr-sub', group: G, title: 'Subtract from the left', sub: 'Take the tens, then the ones', body: [
    'Same idea as addition: peel off the big part first.',
    { ex: ['82 \u2212 47', '82 \u2212 40 = 42', '42 \u2212 7 = 35'] },
    { tip: 'If the last step crosses a ten, go through it: 42 \u2212 2 = 40, then 5 more is 35.' }
  ] });

  L({ id: 'ltr-mul', group: G, title: 'Multiply the big part first', sub: 'Split, multiply, add', body: [
    'Break the longer number into tens and ones. Multiply each piece, biggest first, and add.',
    { ex: ['47 \u00D7 6', '40 \u00D7 6 = 240', '7 \u00D7 6 = 42', '240 + 42 = 282'] },
    'For two digits times two digits, split one of them the same way.',
    { ex: ['47 \u00D7 23', '47 \u00D7 20 = 940', '47 \u00D7 3 = 141', '940 + 141 = 1081'] }
  ] });

  L({ id: 'chunk-div', group: G, title: 'Divide in chunks', sub: 'Take out an easy multiple first', body: [
    'Do not hunt for the whole answer at once. Take out a chunk you know, then deal with what is left.',
    { ex: ['84 \u00F7 4', '80 \u00F7 4 = 20', '4 \u00F7 4 = 1', '20 + 1 = 21'] },
    { tip: 'Dividing by 4 is halving twice. Dividing by 8 is halving three times.' }
  ] });

  L({ id: 'order-ops', group: G, title: 'Order of operations', sub: 'Brackets, then \u00D7 \u00F7, then + \u2212', body: [
    'Brackets first. Then all multiplying and dividing. Adding and subtracting come last, left to right.',
    { ex: ['3 + 4 \u00D7 5 = 3 + 20 = 23', '(3 + 4) \u00D7 5 = 7 \u00D7 5 = 35'] }
  ] });

  L({ id: 'negatives', group: G, title: 'Negative numbers', sub: 'Think of a number line', body: [
    'Subtracting moves you left on the number line, adding moves you right. Going below zero is fine.',
    { ex: ['5 \u2212 12 = \u22127', '\u22127 + 3 = \u22124'] },
    'Subtracting a negative is adding. Two negatives multiplied or divided give a positive.',
    { ex: ['5 \u2212 (\u22123) = 8', '(\u22124) \u00D7 (\u22126) = 24', '(\u22124) \u00D7 6 = \u221224'] }
  ] });

  L({ id: 'dec-mul', group: G, title: 'Multiplying decimals', sub: 'Drop the point, put it back', body: [
    'Ignore the decimal points and multiply the whole numbers. Then count how many digits sat after the points in total, and put that many back.',
    { ex: ['0.4 \u00D7 0.6', '4 \u00D7 6 = 24', 'two digits after the points \u2192 0.24'] },
    { tip: 'Dividing by 0.5 is doubling. Dividing by 0.25 is times 4. Dividing by 0.1 is times 10.' }
  ] });

  L({ id: 'frac-basics', group: G, title: 'Simplifying fractions', sub: 'Divide top and bottom by the same thing', body: [
    'A fraction stays the same if you divide the top and the bottom by the same number. Keep going until nothing divides both.',
    { ex: ['{12/18}', 'both divide by 6', '{2/3}'] },
    { tip: 'Not sure of the biggest factor? Go in steps: halve both, then try 3, then 5.' }
  ] });

  L({ id: 'frac-add', group: G, title: 'Adding fractions', sub: 'Make the bottoms match', body: [
    'Same bottom number: just add the tops.',
    { ex: ['{2/7} + {3/7} = {5/7}'] },
    'Different bottoms: rewrite both with a shared bottom first. Multiplying the two bottoms always works.',
    { ex: ['{1/2} + {1/3}', '{3/6} + {2/6} = {5/6}'] }
  ] });

  L({ id: 'frac-mul', group: G, title: 'Multiplying and dividing fractions', sub: 'Tops together, bottoms together', body: [
    'To multiply: top times top, bottom times bottom. Simplify at the end.',
    { ex: ['{2/3} \u00D7 {3/4} = {6/12} = {1/2}'] },
    'To divide: flip the second fraction and multiply.',
    { ex: ['{2/3} \u00F7 {4/5} = {2/3} \u00D7 {5/4} = {10/12} = {5/6}'] }
  ] });

  L({ id: 'frac-compare', group: G, title: 'Comparing fractions', sub: 'Cross-multiply', body: [
    'Multiply each top by the other bottom. The side with the bigger product is the bigger fraction.',
    { ex: ['{3/4} or {5/7}?', '3 \u00D7 7 = 21, 5 \u00D7 4 = 20', '21 is bigger, so {3/4} wins'] },
    { tip: 'Quick checks first: is one above a half and the other below? Same top? Then the smaller bottom wins.' }
  ] });

  L({ id: 'round-adjust', group: G, title: 'Round and adjust', sub: '298 is 300 minus 2', body: [
    'When a number is just under a round one, use the round one and fix it afterwards.',
    { ex: ['467 + 298', '467 + 300 = 767', '767 \u2212 2 = 765'] },
    'Subtracting works the same, but the fix goes the other way: you took away too much, so give it back.',
    { ex: ['83 \u2212 29', '83 \u2212 30 = 53', '53 + 1 = 54'] }
  ] });

  L({ id: 'count-up', group: G, title: 'Subtract by counting up', sub: 'Measure the gap instead', body: [
    'When two numbers are close, or one is round, do not take away. Count up from the smaller to the bigger, in easy hops.',
    { ex: ['1000 \u2212 637', '637 \u2192 640: 3', '640 \u2192 700: 60', '700 \u2192 1000: 300', '3 + 60 + 300 = 363'] },
    { tip: 'This is exactly how you count out change.' }
  ] });

  L({ id: 'x5', group: G, title: 'Times 5, 25 and 50', sub: 'They are fractions of 10 and 100', body: [
    '5 is half of 10. So to multiply by 5, halve the number and multiply by 10.',
    { ex: ['68 \u00D7 5', '68 \u00F7 2 = 34', '34 \u00D7 10 = 340'] },
    '25 is a quarter of 100: multiply by 100, then halve twice. 50 is half of 100.',
    { ex: ['36 \u00D7 25', '36 \u00D7 100 = 3600', '3600 \u00F7 4 = 900'] },
    { tip: 'Dividing by 5 runs backwards: double it, then divide by 10.' }
  ] });

  L({ id: 'x9-x11', group: G, title: 'Times 9, 11, 99, 101', sub: 'Use the round neighbour', body: [
    '9 is 10 minus 1. Multiply by 10, then take the number away once.',
    { ex: ['47 \u00D7 9', '47 \u00D7 10 = 470', '470 \u2212 47 = 423'] },
    '11 is 10 plus 1, so add the number once instead. 99 and 101 work the same way around 100.',
    { ex: ['47 \u00D7 11 = 470 + 47 = 517', '47 \u00D7 99 = 4700 \u2212 47 = 4653'] },
    { tip: 'Two-digit shortcut for \u00D711: write the two digits with their sum in the middle. 43 \u00D7 11 \u2192 4, 4+3, 3 \u2192 473. Carry if the sum passes 9.' }
  ] });

  L({ id: 'split-mult', group: G, title: 'Split the multiplier', sub: '\u00D712 is \u00D710 plus \u00D72', body: [
    'Break an awkward multiplier into a round part and a small part.',
    { ex: ['23 \u00D7 12', '23 \u00D7 10 = 230', '23 \u00D7 2 = 46', '230 + 46 = 276'] },
    'Times 15 is times 10 plus half of that again.',
    { ex: ['24 \u00D7 15', '24 \u00D7 10 = 240', 'half of 240 = 120', '240 + 120 = 360'] },
    { tip: 'Just under a round number? Subtract instead: \u00D719 is \u00D720 minus one lot.' }
  ] });

  L({ id: 'double-halve', group: G, title: 'Doubling and halving', sub: 'The most useful trick there is', body: [
    'Times 4 is double, double. Times 8 is double three times. Dividing by 4 or 8 is halving two or three times.',
    { ex: ['23 \u00D7 4', '23 \u00D7 2 = 46', '46 \u00D7 2 = 92'] },
    'In any multiplication you can halve one number and double the other. Use it to make a round number appear.',
    { ex: ['16 \u00D7 35', '8 \u00D7 70 = 560'] }
  ] });

  L({ id: 'sq-5', group: G, title: 'Squares ending in 5', sub: 'One multiplication, then write 25', body: [
    'Take the digits in front of the 5. Multiply that number by the next one up. Then write 25 after it.',
    { ex: ['75\u00B2', '7 \u00D7 8 = 56', '56 | 25 \u2192 5625'] },
    { ex: ['115\u00B2', '11 \u00D7 12 = 132', '132 | 25 \u2192 13225'] }
  ] });

  L({ id: 'sq-near', group: G, title: 'Squares near 50 and 100', sub: 'Measure the gap', body: [
    'Near 100: see how far the number is from 100. Move that far again in the same direction, multiply by 100, then add the gap squared.',
    { ex: ['96\u00B2 (gap is 4 below)', '96 \u2212 4 = 92', '92 \u00D7 100 = 9200', '4 \u00D7 4 = 16', '9200 + 16 = 9216'] },
    'Near 50 it is the same idea with 50 as the base.',
    { ex: ['47\u00B2 (gap is 3 below)', '50 \u00D7 44 = 2200', '3 \u00D7 3 = 9', '2200 + 9 = 2209'] }
  ] });

  L({ id: 'sq-any', group: G, title: 'Squaring any number', sub: 'Slide to a round number', body: [
    'Pick the nearest round number. Slide your number onto it, and slide a copy the same distance the other way. Multiply those two, then add the square of the distance.',
    { ex: ['23\u00B2 (3 above 20)', '20 \u00D7 26 = 520', '3 \u00D7 3 = 9', '520 + 9 = 529'] },
    { ex: ['48\u00B2 (2 below 50)', '50 \u00D7 46 = 2300', '2 \u00D7 2 = 4', '2300 + 4 = 2304'] }
  ] });

  L({ id: 'near-100', group: G, title: 'Multiplying near 100', sub: 'Cross-add, then multiply the gaps', body: [
    'Write down how far each number is from 100. Add one number\u2019s gap to the other number: that is the front part. Multiply the two gaps: that is the back part.',
    { ex: ['97 \u00D7 96 (gaps \u22123 and \u22124)', '97 \u2212 4 = 93', '93 \u00D7 100 = 9300', '(\u22123) \u00D7 (\u22124) = 12', '9300 + 12 = 9312'] },
    'Above 100 the gaps are positive. One above and one below: the gap product is negative, so subtract it.',
    { ex: ['103 \u00D7 96', '103 \u2212 4 = 99, so 9900', '3 \u00D7 (\u22124) = \u221212', '9900 \u2212 12 = 9888'] }
  ] });

  L({ id: 'teens', group: G, title: 'Teens times teens', sub: 'Add the ones across', body: [
    'Add the ones digit of one number to the whole of the other. Multiply by 10. Then add the product of the two ones digits.',
    { ex: ['17 \u00D7 14', '17 + 4 = 21', '21 \u00D7 10 = 210', '7 \u00D7 4 = 28', '210 + 28 = 238'] },
    'It works for any two numbers in the same ten: use that ten in place of 10.',
    { ex: ['23 \u00D7 27', '23 + 7 = 30', '30 \u00D7 20 = 600', '3 \u00D7 7 = 21', '600 + 21 = 621'] }
  ] });

  L({ id: 'diff-squares', group: G, title: 'Either side of a round number', sub: 'Square the middle, subtract the gap squared', body: [
    'When two numbers sit the same distance either side of a round one, square the round one and subtract the square of the distance.',
    { ex: ['23 \u00D7 17 (3 either side of 20)', '20 \u00D7 20 = 400', '3 \u00D7 3 = 9', '400 \u2212 9 = 391'] },
    { ex: ['48 \u00D7 52', '50 \u00D7 50 = 2500', '2500 \u2212 4 = 2496'] }
  ] });

  L({ id: 'divisibility', group: G, title: 'Divisibility rules', sub: 'Spot it without dividing', body: [
    { h: 'Look at the end' },
    '2: last digit is even. 5: ends in 0 or 5. 10: ends in 0. 4: last two digits divide by 4. 8: last three digits divide by 8.',
    { h: 'Add the digits' },
    '3: the digit sum divides by 3. 9: the digit sum divides by 9.',
    { ex: ['4518 \u2192 4 + 5 + 1 + 8 = 18', '18 divides by 3 and by 9, so 4518 does too'] },
    { h: 'Combine' },
    '6: passes both 2 and 3. 12: passes 3 and 4. 15: passes 3 and 5.',
    { h: '11 and 7' },
    '11: add and subtract the digits alternately; the result must divide by 11 (0 counts). 7: double the last digit and subtract it from the rest; repeat until you recognise the number.',
    { ex: ['11: 2728 \u2192 2 \u2212 7 + 2 \u2212 8 = \u221211 \u2713', '7: 343 \u2192 34 \u2212 6 = 28 \u2713'] }
  ] });

  L({ id: 'digit-root', group: G, title: 'Digit sums and digital roots', sub: 'A free way to check your work', body: [
    'Add the digits of a number. If the result has more than one digit, add again. The single digit you end on is the digital root.',
    { ex: ['4786 \u2192 4 + 7 + 8 + 6 = 25', '25 \u2192 2 + 5 = 7'] },
    'Digital roots survive arithmetic: the root of a product equals the product of the roots (reduced again). So you can check a multiplication without redoing it.',
    { ex: ['347 \u00D7 28: roots 5 and 1', '5 \u00D7 1 = 5', 'so the answer must have root 5'] },
    { tip: 'Shortcut: cross out any 9s and any digits that add to 9 before you start.' }
  ] });

  L({ id: 'roots', group: G, title: 'Roots', sub: 'Bracket it, then read the last digit', body: [
    'For the root of a perfect square, find which tens it falls between, then use the last digit to decide.',
    { ex: ['\u221A2209', '40\u00B2 = 1600 and 50\u00B2 = 2500, so forty-something', 'ends in 9, so the root ends in 3 or 7', 'closer to 2500 \u2192 47'] },
    'For a number that is not a perfect square, find the nearest squares either side and see which it is closer to.',
    { ex: ['\u221A70: 8\u00B2 = 64, 9\u00B2 = 81', '70 is nearer 64 \u2192 about 8'] }
  ] });

  L({ id: 'percent', group: G, title: 'Percentages from 10% and 1%', sub: 'Build what you need', body: [
    '10% is the number with the decimal point moved one place left. 1% is two places. Everything else is built from those.',
    { ex: ['15% of 80', '10% = 8', '5% = 4 (half of that)', '8 + 4 = 12'] },
    '50% is half, 25% is a quarter, 20% is double the 10%.',
    { tip: 'Percentages flip: 4% of 75 is the same as 75% of 4. Pick whichever is easier.' }
  ] });

  L({ id: 'percent-change', group: G, title: 'Percent up, down and backwards', sub: 'Turn it into one multiplication', body: [
    '20% off means you pay 80%. A 20% rise means you pay 120%. Work out that one percentage instead of doing two steps.',
    { ex: ['30% off 80 \u2192 70% of 80 = 56'] },
    'To go backwards, ask what percentage the number in front of you is.',
    { ex: ['After 20% off the price is 64', '64 is 80%', '1% is 0.8', '100% is 80'] },
    { tip: 'Up 10% then down 10% does not get you back: the second 10% is taken from a bigger number.' }
  ] });

  L({ id: 'time-calc', group: G, title: 'Clock arithmetic', sub: 'Go through the hour', body: [
    'Add the hours first, then the minutes. If the minutes pass 60, carry an hour.',
    { ex: ['14:45 + 2 h 30 min', '14:45 + 2 h = 16:45', '16:45 + 15 min = 17:00', '17:00 + 15 min = 17:15'] },
    'For the time between two clock times, hop to the next full hour, count the hours, then add the leftover minutes.',
    { ex: ['9:40 to 11:15', '9:40 \u2192 10:00 is 20', '10:00 \u2192 11:00 is 60', '11:00 \u2192 11:15 is 15', '95 minutes'] }
  ] });

  L({ id: 'units', group: G, title: 'Unit conversions', sub: 'A few numbers worth knowing', body: [
    'Metric steps are powers of ten: 1 km = 1000 m, 1 m = 100 cm, 1 kg = 1000 g. Going to the smaller unit multiplies; going to the bigger unit divides.',
    { h: 'Temperature' },
    'Celsius to Fahrenheit: double it, take off a tenth, add 32.',
    { ex: ['20 \u00B0C', '40 \u2212 4 = 36', '36 + 32 = 68 \u00B0F'] },
    { h: 'Speed' },
    'km/h to m/s: divide by 3.6. The other way: multiply by 3.6. Handy anchor: 36 km/h is 10 m/s.'
  ] });

  L({ id: 'estimate', group: G, title: 'Estimating', sub: 'Round, compute, sanity-check', body: [
    'Round each number to one or two leading digits, do the easy sum, and count the zeros carefully.',
    { ex: ['489 \u00D7 21', '\u2248 500 \u00D7 20', '= 10 000'] },
    'If you round one number up, round the other down so the errors cancel.',
    { tip: 'Most everyday math only needs this. It is also how you catch a calculator typo.' }
  ] });

  L({ id: 'unit-price', group: G, title: 'Which is the better deal?', sub: 'Compare price per item', body: [
    'Either work out the price of one in each offer, or scale one offer to match the other.',
    { ex: ['3 for 4.20 or 5 for 6.50?', '4.20 \u00F7 3 = 1.40 each', '6.50 \u00F7 5 = 1.30 each', 'the pack of 5 is cheaper'] },
    { tip: 'No division needed: cross-multiply. 4.20 \u00D7 5 = 21 and 6.50 \u00D7 3 = 19.50, so the second is cheaper.' }
  ] });

  L({ id: 'average', group: G, title: 'Averages', sub: 'Balance around a guess', body: [
    'Adding everything up works, but there is a lighter way: guess a middle value, then add up how far each number is above or below it.',
    { ex: ['72, 75, 81, 68', 'guess 75', 'differences: \u22123, 0, +6, \u22127 \u2192 total \u22124', '\u22124 \u00F7 4 = \u22121, so the average is 74'] }
  ] });

  L({ id: 'ratio', group: G, title: 'Ratios and scaling', sub: 'Find one, then scale', body: [
    'Find what one unit is worth, then multiply.',
    { ex: ['For 4 people: 300 g. For 6?', 'one person: 75 g', '6 \u00D7 75 = 450 g'] },
    'To split in a ratio, add the parts, find the size of one part, then multiply.',
    { ex: ['60 in the ratio 2 : 3', '5 parts, each 12', 'shares are 24 and 36'] }
  ] });

  L({ id: 'rate', group: G, title: 'Speed, distance, time', sub: 'One formula, three ways', body: [
    'Distance = speed \u00D7 time. Cover the one you want and the other two tell you what to do.',
    { ex: ['90 km at 60 km/h', '90 \u00F7 60 = 1.5 hours', '= 90 minutes'] },
    { tip: 'At 60 km/h you cover 1 km a minute. At 120 km/h, 2 km a minute. Scale from there.' }
  ] });

  L({ id: 'interest', group: G, title: 'Interest and growth', sub: 'Simple, compound, and the rule of 72', body: [
    'Simple interest is the same amount every year: the percentage of the starting sum, times the number of years.',
    { ex: ['2000 at 5% for 3 years', '5% of 2000 = 100', '100 \u00D7 3 = 300'] },
    'Compound growth takes the percentage of the new total each year, so it snowballs.',
    { ex: ['1000 at 10%, two years', '1000 \u2192 1100 \u2192 1210'] },
    { tip: 'Rule of 72: divide 72 by the yearly percentage to get roughly how many years it takes to double. At 6%, about 12 years.' }
  ] });

  L({ id: 'weekday', group: G, title: 'Day of the week', sub: 'Everything is remainders of 7', body: [
    'Weekdays repeat every 7 days, so throw away whole weeks and count what is left.',
    { ex: ['Wednesday + 45 days', '45 = 6 weeks + 3 days', 'Wednesday + 3 = Saturday'] },
    { h: 'Any date: the Doomsday method' },
    'Every year, these dates all fall on the same weekday, called the doomsday: 4/4, 6/6, 8/8, 10/10, 12/12, 9 May, 5 September, 11 July, 7 November, and the last day of February. In January use the 3rd (the 4th in a leap year).',
    'For 2000 the doomsday is Tuesday; for 1900, Wednesday. For a year in between, take its last two digits: add the number of twelves, the remainder, and the number of fours in that remainder, then count that many days on from the century\u2019s day.',
    { ex: ['14 March 2026', '26 = 2 twelves, remainder 2, no fours \u2192 4', 'Tuesday + 4 = Saturday is the 2026 doomsday', 'March: the 14th is a doomsday (same as 0 March + 14)', 'so 14 March 2026 is a Saturday'] }
  ] });
})(typeof window !== 'undefined' ? window : globalThis);
