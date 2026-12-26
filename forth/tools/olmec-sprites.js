// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
'use strict';
const fs = require('fs');

function olmecSprites() {
  const art = JSON.parse(fs.readFileSync('build/art/olmec/window/sprites.json'));
  const jewel = art.sOlmecJewel, ball = art.sYellowBall;
  if (jewel.page !== ball.page || ball.frames.length !== 2 || ball.frames[1] !== ball.frames[0] + 1)
    throw Error("Olmec's jewel and the two consecutive ball frames must share a page");
  const drawing = fs.readFileSync('forth/forth/olmec-sprites.fth', 'latin1');
  const source = 'HEX\n' + jewel.frames[0].toString(16) + ' CONSTANT OLF_JEWEL\n'
    + ball.frames[0].toString(16) + ' CONSTANT OLF_BALL\n' + drawing;
  return { page: jewel.page, source };
}
module.exports = { olmecSprites };
