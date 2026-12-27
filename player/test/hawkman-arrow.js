'use strict';
// Run after a development build.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { THING } = require('../../compiler/area-beasts');

const live = new Machine('hawkman-arrow'), c = live.constants;
const read = (name, slot) => live.read(c[name] + slot);
const write = (name, slot, value) => live.write(c[name] + slot, value);
const word = (name, slot) => (read(name + 'H', slot) << 24 >> 16) + read(name + 'L', slot);
const setWord = (name, slot, value) => {
  write(name + 'L', slot, value & 255);
  write(name + 'H', slot, value >>> 8 & 255);
};

function shoot(y) {
  const slot = Number(/^slot (\d+)/.exec(live.execute(`spawn ARROW 490 ${y}`))[1]);
  setWord('OVX', slot, 2048);
  setWord('OVY', slot, 770);
  live.execute('pad NONE 1');
  return slot;
}

live.execute('level 455969722 13');
live.execute('put 295 291');
live.execute('pad NONE 8');
const hawkman = Array.from({ length: 64 }, (_, i) => i).find(i =>
  read('OTYPE', i) === THING.hawkman && read('OSOURCE', i) === 30);
assert.notEqual(hawkman, undefined);

// Put both objects at their positions just before the rebound beside the temple wall.
setWord('OX', hawkman, 482);
setWord('OY', hawkman, 362);
setWord('OVX', hawkman, 358);
setWord('OVY', hawkman, -1382);
write('OXF', hawkman, 1);
write('OSTATUS', hawkman, 2);
live.write(c.H_TIME, 335, 2);
const arrow = shoot(362);

assert.equal(read('OHP', hawkman), 3);
assert.equal(read('OXF', hawkman), 98);
assert.equal(word('OVX', hawkman), -281, 'the rebound throws the hawkman away from the wall');
assert.notEqual(read('OTYPE', arrow), c.IT_ARROW, 'the hit consumes the arrow');

// Once the hawkman has fallen away, an arrow still sticks at this wall.
setWord('OY', hawkman, 337);
write('OSTATUS', hawkman, 2);
const stuck = shoot(362);
assert.deepEqual([read('OTYPE', stuck), read('OFRAME', stuck), word('OVX', stuck), word('OVY', stuck)],
  [c.IT_ARROW, 1, 0, 0]);
console.log('PASS a rebounding arrow stuns and pushes the hawkman, and an arrow without a target sticks');
