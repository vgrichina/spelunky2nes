'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Machine } = require('../../tools/live-machine');

function fixture(name) {
  const live = new Machine(name), c = live.constants;
  const symbols = Object.fromEntries(fs.readFileSync('build/live/areas/mobs/area-45.sym', 'utf8').trim().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  live.words.TEST_SPEAR = { address: symbols.AREA_STRUCK, bank: 45 };
  live.execute('level 1 14');
  live.execute('put 130 166');
  live.write(0x7210, 94, 2);
  live.write(0x7212, 166, 2);
  const slot = live.call('CREATURE_MAKE', [], { a: c.T_CAVEMAN }).x;
  assert(slot < 64);
  live.write(c.OHP + slot, 3);
  live.write(c.OFL + slot, live.read(c.OFL + slot) | 1);
  for (const [key, value] of Object.entries({ TCOUNT: 1, TCOL: 5, TROW: 10, TSTATE: 29, ADEADLY: 1 })) {
    live.write(symbols[key], value);
  }
  live.call('TEST_SPEAR', [], { x: slot });
  assert.equal(live.read(c.OHP + slot), 1, 'the caveman survives the spear');
  assert.equal(live.read(c.OXF + slot), 98);
  live.write(symbols.TCOUNT, 0);
  live.write(0x7210, 130, 2);
  return {
    hit(damage, source) {
      live.write(0x7212, damage);
      live.write(0x7213, source);
      live.call('CREATURE_HIT', [], { x: slot });
      live.call('SHOW-CREATURES');
      return live.read(c.KILLS + 4);
    },
    recover() { live.write(c.OXF + slot, 1); },
  };
}

const afterSpear = fixture('spear-credit');
assert.equal(afterSpear.hit(1, 0), 0, 'a whip during stun does not kill');
assert.equal(afterSpear.hit(30, 6), 0, 'a bomb after the spear earns no credit (oEnemy.gml:148)');
const afterWhip = fixture('spear-whip');
afterWhip.recover();
assert.equal(afterWhip.hit(1, 0), 1, 'a whip after recovery restores credit (oCaveman.gml:258)');
console.log('side spear, bomb and whip credit agree');
