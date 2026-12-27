// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// What the game says: the texts of the original (global.message, global.message2) for bank 7, forth/forth/game-say.fth, and for player/test/game-says.js.
// Two lines of 30 letters stand where the status bar is. A line that is too long is broken in another place, or loses a word: `was` has the original's words.
// \x01 = next line, \x02 = a number, \x03 = the shopkeeper's name, \x04 = THE or, for the damsel, YOUR. time: steps, as global.messageTimer.
const { THING } = require('./things');
const { practiceMap } = require('./tutorial');
const N = '\x02', NAME = '\x03', WHOSE = '\x04', WHOSES = ['THE', 'YOUR'];
const list = [];
const say = (name, lines, time, was) => list.push({ name, lines: [].concat(lines), time, was: was ?? [].concat(lines) });
// 1-25 are the numbers of IG_SAY: SAY in reference/world.js
say('noMoney', "YOU HAVEN'T GOT ENOUGH MONEY!", 80);
say('bet', [`YOU BET $${N}!`, 'NOW ROLL THE DICE!'], 200);
say('oneBet', ['ONE BET AT A TIME!', 'PLEASE ROLL THE DICE!'], 200);
say('needBet', `YOU NEED $${N} TO BET!`, 200);
say('kiss', "NOW AIN'T SHE SWEET!", 200);
say('needKiss', [`YOU NEED $${N}!`, 'GET OUTTA HERE, DEADBEAT!'], 200);
say('seven', ['YOU ROLLED A SEVEN!', 'YOU WIN A PRIZE!'], 200);
say('won', [`YOU ROLLED A ${N}!`, 'CONGRATULATIONS! YOU WIN!'], 200);
say('lost', [`YOU ROLLED A ${N}!`, "I'M SORRY, BUT YOU LOSE!"], 200);
say('thief', 'COME BACK HERE, THIEF!', 80);
say('vandal', 'DIE, YOU VANDAL!', 80);
say('terrorist', 'TERRORIST!', 80);
say('noArrows', "I'M OUT OF ARROWS!", 80);
say('defiled', ['YOU DARE DEFILE MY ALTAR?', 'I WILL PUNISH YOU!'], 200);
const kali = `KALI ACCEPTS ${WHOSE} SACRIFICE!`;
say('veryAngry', [`KALI DEVOURS ${WHOSE} SACRIFICE!`, 'SHE SEEMS VERY ANGRY WITH YOU!'], 200);
say('angry', [kali, 'SHE SEEMS ANGRY WITH YOU.'], 200);
say('forgiven', [kali, 'SHE HAS FORGIVEN YOU!'], 200);
say('pleased', [kali, 'SHE SEEMS PLEASED WITH YOU.'], 200);
say('happy', [kali, 'SHE SEEMS HAPPY WITH YOU.'], 200);
say('gift', [kali, 'SHE BESTOWS A GIFT UPON YOU!'], 200);
say('veryHappy', [kali, 'SHE SEEMS VERY HAPPY WITH YOU!'], 200);
say('satchel', [kali, 'YOUR SATCHEL FEELS VERY FULL!'], 200, [kali, 'YOUR SATCHEL FEELS VERY FULL NOW!']);
say('invigorated', [kali, 'YOU FEEL INVIGORATED!'], 200);
say('ecstatic', [kali, 'SHE SEEMS ECSTATIC WITH YOU!'], 200);
say('idolSold', 'PLEASURE DOING BUSINESS!', 100);
say('crimes', "YOU'LL PAY FOR YOUR CRIMES!", 80);
// goods in his hands, in the order of their numbers; then the damsel
const GOODS = { paste: 'BOMB PASTE', bombBox: 'A BOX OF 12 BOMBS', bombBag: 'A BAG OF 3 BOMBS', webCannon: 'A WEB CANNON', shotgun: 'A SHOTGUN', pistol: 'A PISTOL', machete: 'A MACHETE', bow: 'BOW AND ARROWS', ropePile: 'EXTRA ROPE',
  springShoes: 'SPRINGY SHOES', spectacles: 'SPECTACLES', gloves: 'CLIMBING GLOVES', mitt: "PITCHER'S MITT", capePickup: 'A CAPE', spikeShoes: 'SPIKE SHOES', compass: 'A COMPASS', mattock: 'A MATTOCK', jetpack: 'JETPACK', teleporter: 'A TELEPORTER', paraPickup: 'A PARACHUTE' };
const goods = Object.keys(GOODS).sort((a, b) => THING[a] - THING[b]);
goods.forEach((n, i) => { if (THING[n] !== THING.paste + i) throw Error('goods of compiler/things.js have changed: ' + n); say(n, [`${GOODS[n]} FOR $${N}.`, 'PRESS SELECT TO PURCHASE.'], 200); });
say('damsel', ["I'LL LET YOU HAVE HER FOR", `$${N}! PRESS SELECT.`], 200, [`I'LL LET YOU HAVE HER FOR $${N}!`, 'PRESS SELECT TO PURCHASE.']);
say('ankh', [`AN ANKH FOR $${N}.`, 'PRESS SELECT TO PURCHASE.'], 200);
// in the order of the generator's numbers of the shops; before them the one with the ankh, whose number is 0 in the game
say('welcomeAnkh', 'I HAVE SOMETHING SPECIAL...', 200);
for (const [n, line, was] of [['General', 'SUPPLY SHOP!'], ['Bomb', 'BOMB SHOP!'], ['Weapon', 'ARMORY!'], ['Rare', 'SPECIALTY SHOP!'], ['Clothing', 'CLOTHING SHOP!'],
  ['Craps', `DICE HOUSE! SELECT: BET $${N}`, ['DICE HOUSE!', `PRESS SELECT TO BET $${N}.`]], ['Kissing', `KISSING PARLOR! SELECT: $${N}`, ['KISSING PARLOR!', `$${N} A KISS. PRESS SELECT.`]]])
  say('welcome' + n, [`WELCOME TO ${NAME}'S`, line], 200, [`WELCOME TO ${NAME}'S ${was ? was[0] : line}`, ...(was ? was.slice(1) : [])]);
// what he has got: the bits of H_GEAR_LO and H_GEAR_HI, then what is no gear
const GEAR = { springShoes: ['YOU GOT SPRING SHOES!', 'YOU FEEL BOUNCY.'], gloves: 'YOU GOT CLIMBING GLOVES!', spikeShoes: 'YOU GOT SPIKE SHOES!', capePickup: 'YOU GOT A CAPE!', jetpack: 'YOU GOT A JETPACK!', paraPickup: ['YOU GOT A PARACHUTE!', 'IT WILL DEPLOY AUTOMATICALLY.'],
  mitt: "YOU GOT A PITCHER'S MITT!", paste: 'YOU GOT STICKY BOMBS!', compass: 'YOU GOT A COMPASS!', spectacles: ['YOU GOT SPECTACLES!', 'YOUR EYESIGHT SEEMS IMPROVED.'], kapala: ['YOU GOT THE KAPALA!', 'IT THIRSTS FOR BLOOD...'],
  udjatEye: ['YOU GOT THE UDJAT EYE!', 'YOU FEEL AWAKENED.'], ankh: ['YOU GOT THE ANKH!', 'YOU FEEL PROTECTED.'], crown: ['YOU GOT THE HEDJET!', 'IT GLOWS A BRILLIANT WHITE.'] };
for (const n in GEAR) say('got ' + n, GEAR[n], 120, n === 'spectacles' && [GEAR[n][0], 'YOUR EYESIGHT SEEMS IMPROVED...'] || undefined);
const MORE = { bombs3: 'YOU GOT 3 MORE BOMBS!', bombs12: 'YOU GOT 12 MORE BOMBS!', ropes3: 'YOU GOT 3 MORE ROPES!' };
for (const n in MORE) say('got ' + n, MORE[n], 120);
const ARMS = { webCannon: 'YOU GOT A WEB CANNON!', shotgun: 'YOU GOT A SHOTGUN!', pistol: 'YOU GOT A PISTOL!', machete: 'YOU GOT A MACHETE!', bow: 'YOU GOT THE BOW AND ARROWS!', mattock: ['YOU GOT A MATTOCK!', 'IT SEEMS A BIT RUSTY.'], teleporter: 'YOU GOT A TELEPORTER!', damsel: 'YOU MUST BE IN LOVE!' };
for (const n in ARMS) say('got ' + n, ARMS[n], 80);
const SUPPLIES = { bombBag: 'bombs3', bombBox: 'bombs12', ropePile: 'ropes3' };
// as a level begins
say('pit', ['I HEAR SNAKES...', 'I HATE SNAKES!'], 200, ['I HEAR SNAKES... I HATE SNAKES!']);
say('dark', ["I CAN'T SEE A THING!", "I'D BETTER USE THESE FLARES!"], 200);
say('altar', 'I CAN HEAR PRAYERS TO KALI!', 200);
say('city', ["IT'S THE LEGENDARY", 'CITY OF GOLD!'], 200, ["IT'S THE LEGENDARY CITY OF GOLD!"]);
say('shining', 'THE HEDJET SHINES BRIGHTLY.', 200);
say('shatters', ['THE ANKH SHATTERS!', 'YOU HAVE BEEN REVIVED!'], 150);
say('fits', ['THE SCEPTRE FITS...', 'BUT NOTHING IS HAPPENING!'], 100);
say('ghost', ['A CHILL RUNS UP YOUR SPINE...', "LET'S GET OUT OF HERE!"], 200);

say('graves', 'THE DEAD ARE RESTLESS!', 200);
say('lake', 'I CAN HEAR RUSHING WATER...', 200);
say('water', 'YOU HEAR RUSHING WATER...', 200);
say('market', 'WELCOME TO THE BLACK MARKET!', 200);
say('fur', ['IT SMELLS LIKE WET FUR', 'IN HERE!'], 200, ['IT SMELLS LIKE WET FUR IN HERE!']);
say('psychic', ["THERE'S A PSYCHIC", 'PRESENCE HERE!'], 200, ["THERE'S A PSYCHIC PRESENCE HERE!"]);

const NAMES = ['AHKMED', 'TERRY', 'SMITHY', 'LEON', 'ALI', 'ELBERT', 'KAO', 'DUKE', 'TONY', 'GUERT', 'PANCHO', 'EARL', 'IVAN', 'OLLIE', 'SPOONY', 'BOB', 'RUDY', 'JIMBO', 'TOR', 'WILLY', 'HAMISH', 'LAZLO', 'WANG', 'HERBIE', 'ANDY', 'DONG', 'LEMMY', 'BARNEY', 'LOU', 'TARN', 'SLASH', 'BROM'];
const WIDE = 30, ID = Object.fromEntries(list.map((t, i) => [t.name, i + 1]));
const long = Math.max(...NAMES.map(n => n.length));
for (const t of list) {
  if (t.lines.length > 2) throw Error('three lines: ' + t.name);
  // The purchase and shortfall messages can show a level-16 price. A kiss alone is at most 80000.
  const maxPrice = t.name === 'damsel' || t.name === 'needKiss' ? '240000' : '80000';
  for (const l of t.lines) if (l.replace(N, maxPrice).replace(NAME, 'N'.repeat(long)).replace(WHOSE, WHOSES[1]).length > WIDE) throw Error('too long: ' + l);
}
if (NAMES.length !== 32) throw Error('the names');
if (ID.idolSold !== 25) throw Error('the numbers of IG_SAY');
const PURCHASE_TEXT = Object.fromEntries([...goods, 'damsel'].map(name => [name, ID['got ' + (SUPPLIES[name] ?? name)] ?? 0]));
// the lines as they stand on the screen, 30 letters each
function lines(id, number, name) {
  return [0, 1].map(i => { const l = (list[id - 1].lines[i] ?? '').replace(N, number).replace(NAME, NAMES[name]).replace(WHOSE, WHOSES[number]), from = WIDE - l.length >> 1; return (' '.repeat(from) + l).padEnd(WIDE); });
}
// for the ROM: letters one after another, and where each text begins
function forth(table8) {
  const { back } = practiceMap();
  const bytes = [], at = [], put = s => { at.push(bytes.length); bytes.push(...Buffer.from(s, 'latin1'), 0); };
  list.forEach(t => put(t.lines.join('\x01'))); [...NAMES, ...WHOSES].forEach(put);
  const constant = (n, v) => `${v} CONSTANT ${n}`, bought = [...goods, 'damsel'].map(n => PURCHASE_TEXT[n]);
  return ['\\ Made by compiler/game-texts.js', 'DECIMAL', constant('SAY_CRIMES', ID.crimes), constant('SAY_GOODS', ID.paste), constant('SAY_DAMSEL', ID.damsel), constant('SAY_WELCOME', ID.welcomeAnkh), constant('SAY_GEAR', ID['got springShoes']),
    constant('SAY_BOMBS3', ID['got bombs3']), constant('SAY_BOMBS12', ID['got bombs12']), constant('SAY_ROPES3', ID['got ropes3']), constant('SAY_PIT', ID.pit), constant('SAY_DARK', ID.dark), constant('SAY_ALTAR', ID.altar), constant('SAY_GHOST', ID.ghost), constant('SAY_CITY', ID.city), constant('SAY_SHINING', ID.shining), constant('SAY_NAMES', list.length), constant('T_PASTE', THING.paste),
    ...['graves', 'lake', 'water', 'market', 'fur', 'psychic'].map(n => constant('SAY_' + n.toUpperCase(), ID[n])),
    constant('PRACTICE_BACK_COL', back.col), constant('PRACTICE_BACK_ROW', back.row), constant('PRACTICE_BACK_X', back.col * 16 + 8),
    ...table8('SAY_TIMES', [0, ...list.map(t => t.time)]), ...table8('SAY_LOW', at.map(a => a & 255)), ...table8('SAY_HIGH', at.map(a => a >> 8)), ...table8('SAY_BOUGHT', bought), ...table8('SAY_TEXT', bytes), ''].join('\n');
}
module.exports = { TEXTS: list, ID, NAMES, WIDE, GEAR: Object.keys(GEAR), PURCHASE_TEXT, WHOSES, lines, forth };
