'use strict';
// Run after building the release ROM and the live prompt ROM.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../build/levels/game/src/reference/world');
const { KIND } = require('../../compiler/kinds');

const live = new Machine('bullet-order'), c = live.constants;
const bulletType = 0xE6, cell = 3 * 42 + 4;
const cases = [
  // The bullet ends at the lip of the wall, inside both contact boxes.
  ['brick', [56, 54, 8, 0], [60, 54], false, false],
  ['brick', [88, 54, -8, 0], [84, 54], false, false],
  ['brick', [72, 40, 0, 8], [72, 44], false, false],
  ['shopSmooth', [56, 54, 8, 0], [60, 54], true, false],
  ['brick', [56, 54, 8, 0], [60, 54], true, false, true],
  ['empty', [56, 54, 8, 0], [60, 54], true, true],
  // At this speed the bullet can hit the item, with the wall still ahead.
  ['brick', [56, 54, 6, 0], [60, 54], true, true],
];

const failures = [];
function check(a, b, message) {
  if (a !== b) failures.push(message + ': got ' + a + ', want ' + b);
}

function run(type, wall, [x, y, vx, vy], [itemX, itemY], breaks, carriesOn, ship) {
  const label = type + ', ' + wall + ', step ' + vx + ',' + vy + (ship ? ', ship alias' : '');
  const world = createWorld(1, 1);
  live.execute('level 1 1');
  if (ship) {
    world.flags.alienCraft = true;
    live.write(c.IG_LEVEL, 9);
    live.write(0x7EE0, 0x20);
  }
  world.setKind(4, 3, KIND[wall]);
  if (wall !== 'brick') live.write(c.KIND + cell, KIND[wall]);

  const item = world.spawn(type, itemX, itemY);
  const bullet = world.spawn('bullet', x, y, { vx: vx * 256, vy: vy * 256 });
  const itemSlot = Number(/^slot (\d+)/.exec(live.execute(`spawn ${type} ${itemX} ${itemY}`))[1]);
  live.write(0x7210, x, 2);
  live.write(0x7212, y, 2);
  const bulletSlot = live.call('CREATURE_MAKE', [], { a: bulletType }).x;
  assert(bulletSlot < 64, 'a slot for the bullet');
  live.write(c.OVXL + bulletSlot, 0);
  live.write(c.OVXH + bulletSlot, vx);
  live.write(c.OVYL + bulletSlot, 0);
  live.write(c.OVYH + bulletSlot, vy);

  live.execute('pad NONE 1');
  world.step();
  check(item.dead, breaks, 'reference item ' + label);
  check(bullet.dead, !carriesOn, 'reference bullet ' + label);
  check(live.read(c.OTYPE + itemSlot) !== c['IT_' + type.toUpperCase()], breaks, 'ROM item ' + label);
  check(live.read(c.OTYPE + bulletSlot) !== bulletType, !carriesOn, 'ROM bullet ' + label);
}
for (const type of ['jar', 'skull']) for (const scenario of cases) run(type, ...scenario);
assert.deepEqual(failures, []);
console.log(`PASS ${2 * cases.length} bullet contacts in the reference and the ROM`);
