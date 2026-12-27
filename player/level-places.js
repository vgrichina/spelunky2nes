'use strict';

// [level, seed] choices verified against the release generator. State bits
// carry the already-found market entrance, market route, moai or gold door.
const MARKET = 3, MOAI_SEEN = 4, GOLD_DOOR = 8;
module.exports = [
  ['Mines', [
    { id: 'dark', name: 'Dark level', hint: 'Explore by lamplight.', caves: [[2, 3], [2, 13], [4, 24]] },
    { id: 'snake-pit', name: 'Snake pit', hint: 'Descend into a pit of snakes.', caves: [[4, 18], [4, 4], [1, 8]] },
    { id: 'shop', name: 'Shop', hint: 'Find a shopkeeper and supplies.', caves: [[2, 10], [4, 6], [3, 15]] },
    { id: 'dice-shop', name: 'Dice shop', hint: 'Roll dice for prizes.', caves: [[2, 22], [3, 2], [2, 36]] },
    { id: 'altar', name: 'Kali’s altar', hint: 'Find Kali’s shrine.', caves: [[4, 22], [4, 5], [3, 20]] },
    { id: 'giant-spider', name: 'Giant spider', hint: 'Look up before you pass.', caves: [[3, 46], [1, 16], [2, 32]] },
  ]],
  ['Jungle', [
    { id: 'black-market', name: 'Black market', hint: 'Browse the hidden shops.', state: MARKET, caves: [[7, 1], [7, 2], [7, 3]] },
    { id: 'graveyard', name: 'Graveyard', hint: 'Explore the graves by daylight.', caves: [[8, 3], [5, 22], [6, 21]] },
    { id: 'dark-graveyard', name: 'Dark graveyard', hint: 'Walk among graves in the dark.', caves: [[5, 86], [7, 83], [8, 71]] },
    { id: 'lake', name: 'Lake', hint: 'Find the underground lake.', caves: [[8, 16], [8, 48], [8, 50]] },
  ]],
  ['Ice Caves', [
    { id: 'yeti-king', name: 'Yeti King', hint: 'Enter the Yeti King’s lair.', state: MOAI_SEEN, caves: [[11, 10], [10, 23], [12, 1]] },
    { id: 'alien-ship', name: 'Alien ship', hint: 'Board a crashed spacecraft.', state: MOAI_SEEN, caves: [[10, 6], [10, 22], [11, 15]] },
    { id: 'alien-boss', name: 'Alien boss', hint: 'Find the boss inside the ship.', state: MOAI_SEEN, caves: [[10, 6], [10, 22], [9, 18]] },
    { id: 'moai', name: 'Moai', hint: 'Find the giant stone head.', caves: [[10, 6], [11, 6], [10, 16]] },
  ]],
  ['Temple', [
    { id: 'city-of-gold', name: 'City of Gold', hint: 'Explore the gilded temple.', state: GOLD_DOOR, caves: [[15, 1], [15, 2], [15, 12]] },
    { id: 'tomb-lord', name: 'Tomb Lord', hint: 'Face the keeper of the sceptre.', caves: [[13, 3], [15, 9], [14, 17]] },
    { id: 'sacrifice-pit', name: 'Sacrifice pit', hint: 'Find the shrine below the pit.', caves: [[15, 65], [14, 80], [13, 86]] },
  ]],
  ['Olmec and tutorial', [
    { id: 'olmec', name: 'Olmec', hint: 'Enter the final boss arena.', caves: [[16, 1], [16, 2], [16, 3]] },
    { id: 'tutorial', name: 'Tutorial', hint: 'Learn the controls on the practice course.', tutorial: true },
  ]],
];
