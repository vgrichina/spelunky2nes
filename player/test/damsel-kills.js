'use strict';
// Run after a development build.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');

const live = new Machine('damsel-kills'), c = live.constants;
const read = (name, slot = 0) => live.read(c[name] + slot);
const setWord = (name, slot, value) => {
  live.write(c[name + 'L'] + slot, value & 255);
  live.write(c[name + 'H'] + slot, value >>> 8 & 255);
};
const tally = () => read('KILLS', 6);

live.execute('level 929819838 4');
live.execute('put 122 465');
live.tick(2);
const damsel = Array.from({ length: 64 }, (_, i) => i).find(i => read('OTYPE', i) === c.T_DAMSEL);
assert.notEqual(damsel, undefined, 'the cave damsel has been loaded');

function arrangeLanding() {
  setWord('OX', damsel, 154);
  setWord('OY', damsel, 500);
  setWord('OVX', damsel, 845);
  setWord('OVY', damsel, 1106);
  live.write(c.OXF + damsel, 2);
  live.write(c.H_TIME, 125, 2);
}
function nextPellet() {
  live.write(0x7210, 149, 2);
  live.write(0x7212, 502, 2);
  const bullet = live.call('CREATURE_MAKE', [], { a: c.T_BULLET }).x;
  assert(bullet < 64, 'the pellet has a slot');
  setWord('OVX', bullet, 2304);
  setWord('OVY', bullet, 0);
  live.write(c.OEXTRA + bullet, 0x80);
  return bullet;
}

// The damsel lands before the final pellet of the keeper's volley hits her.
arrangeLanding();
live.write(c.OHP + damsel, 0xfc);
const beforeLanding = live.capture();
const pellet = nextPellet();
assert.equal(tally(), 0, 'lethal damage alone has not counted the kill yet');
live.tick(1);
assert.equal(read('OTYPE', pellet), 0, 'the pellet was consumed');
assert.equal(read('OHP', damsel), 0xf8, 'the pellet hit after the landing');
assert.equal(read('OXF', damsel), 2, 'the pellet leaves the damsel in her thrown pose');
assert.equal(tally(), 1, 'the lethal landing counts before the next hit');

// A second landing can put the corpse back in the death pose, without another kill.
arrangeLanding();
live.tick(1);
assert.equal(read('OXF', damsel), 99, 'the body reaches its death pose');
assert.equal(tally(), 1, 'the second landing does not count again');
live.restore(beforeLanding);
live.tick(1);
assert.equal(read('OXF', damsel), 99, 'ordinary lethal landing reaches the death pose');
assert.equal(tally(), 1, 'the sprite pass does not duplicate the landing tally');

live.restore(beforeLanding);
live.write(c.OTIMERH + damsel, 0x80); // Already marked as a spike or lava death.
live.tick(1);
assert.equal(tally(), 0, 'an environmental corpse still does not count on landing');

live.restore(beforeLanding);
live.write(c.KILLS + 6, 255);
live.tick(1);
assert.equal(tally(), 255, 'the per-level tally saturates');

console.log('PASS damsel landing, same-turn pellet, repeated landing, environmental corpse and saturation');
