'use strict';
// Run after a development build.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');

const live = new Machine('keeper-kills'), c = live.constants;
const read = (name, slot) => live.read(c[name] + slot);
const tally = () => read('KILLS', 7);
const signed = (name, slot) => (read(name + 'H', slot) << 24 >> 16) + read(name + 'L', slot);
const setWord = (name, slot, value) => {
  live.write(c[name + 'L'] + slot, value & 255);
  live.write(c[name + 'H'] + slot, value >>> 8 & 255);
};

function keeperInShop() {
  live.execute('level 878555451 3');
  live.execute('put 262 120');
  live.execute('pad NONE 5');
  const keeper = Array.from({ length: 64 }, (_, i) => i).find(i => read('OTYPE', i) === c.T_SHOPKEEPER);
  assert.notEqual(keeper, undefined);
  live.write(c.OHP + keeper, 2);
  return keeper;
}

for (const [weapon, source, damage] of [['blast', 6, 16], ['machete', 1, 2]]) {
  const keeper = keeperInShop();
  const hit = (kind, amount) => {
    // Native hit parameters used by the blast and melee dispatchers.
    live.write(0x7210, 262, 2);
    live.write(0x7212, amount);
    live.write(0x7213, kind);
    live.call('CREATURE_HIT', [], { x: keeper });
  };
  assert.equal(tally(), 0, `${weapon}: living shopkeeper`);
  hit(source, damage);
  assert.equal(read('OFL', keeper) & 0x40, 0x40, `${weapon}: death paid out`);
  assert.equal(tally(), 1, `${weapon}: the kill counts when the gold drops`);

  // Another blow before the next creature turn puts the corpse into stun again.
  hit(6, 16);
  assert.equal(read('OXF', keeper), 98, `${weapon}: corpse was stunned again`);
  live.execute('pad NONE 60');
  assert.equal(tally(), 1, `${weapon}: the corpse never counts twice`);
}
console.log('PASS blast and machete kills count at the gold drop, once each');

// The four pellets and wounded keeper from seed 878555451, step 742.
const keeper = keeperInShop();
setWord('OX', keeper, 213);
setWord('OY', keeper, 112);
setWord('OVX', keeper, -538);
setWord('OVY', keeper, -348);
live.write(c.OXF + keeper, 98);
live.write(c.OSTATUS + keeper, 2);
live.write(0x7204, 0); // The keeper has already dropped his shotgun.
live.write(c.H_TIME, 742, 2);

for (const y of [115, 117, 116, 116]) {
  live.write(0x7210, 230, 2);
  live.write(0x7212, y, 2);
  const bullet = live.call('CREATURE_MAKE', [], { a: c.T_BULLET }).x;
  assert(bullet < 64);
  setWord('OVX', bullet, -1536);
}
live.execute('pad NONE 1');

assert.deepEqual(
  [...['OX', 'OY', 'OVX', 'OVY'].map(name => signed(name, keeper)),
    read('OHP', keeper) << 24 >> 24, read('OXF', keeper)],
  [211, 112, -1536, -1024, -14, 98], 'shopkeeper state at step 743');
assert.equal(tally(), 1, 'the four pellets count as one kill on step 743');
console.log('PASS the four pellets leave the shopkeeper stunned at step 743 and count one kill');
