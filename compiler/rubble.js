'use strict';
// Which rubble a broken cell leaves, from the destroy events of the original's objects: the number of its big piece in EFF_T (game-rare.fth), the small one
// is the next. 0 = none, 255 = the area's own wall. The game's tables and the reference of player/test/game.js come from here.
const PICTURES = ['sRubble', 'sRubbleSmall', 'sRubbleTan', 'sRubbleTanSmall', 'sRubbleLush', 'sRubbleLushSmall', 'sRubbleDark', 'sRubbleDarkSmall'];
const BROWN = 6, TAN = 8, LUSH = 10, DARK = 12;
const OF = {
  [BROWN]: ['tree'],
  [TAN]: ['arrowLeft', 'arrowRight', 'altarLeft', 'altarRight', 'shopSmooth', 'sign', 'grave', 'trapBlock', 'spearBottom', 'spearTop', 'graveWet', 'spearBottomWet', 'spearTopWet', 'stoneDoor', 'stoneDoorLow', 'ceilingTrap'],
  [LUSH]: ['block', 'pushBlock', 'shopBlock', 'brickWet', 'rubyBrick', 'xoc', 'xocDiamond', 'xocSapphire', 'xocEmerald', 'xocRuby'],
  255: ['brick', 'shopBrick'],
};
const kinds = KIND => { const t = Array(Math.max(...Object.values(KIND)) + 1).fill(0); for (const [n, names] of Object.entries(OF)) for (const k of names) { if (KIND[k] === undefined) throw Error('rubble: no kind ' + k); t[KIND[k]] = +n; } return t; };
const wall = [BROWN, LUSH, DARK, LUSH, LUSH];   // by AREA_NUMBER
const DX = [11, 4, 13, 3], DY = [6, 10, 3, 8];   // where the piece in each of the four places starts in the cell; the original rolls 8 + rand(0, 8) - rand(0, 8)
const FALLS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 7, 7, 8, 8, 9, 10, 10, 11, 11, 12, 13];   // 0.6 faster each step
module.exports = { PICTURES, rubbleOf: { kinds, wall }, DX, DY, FALLS };
