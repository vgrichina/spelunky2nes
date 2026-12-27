'use strict';
// Run on the built live prompt ROM.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../reference/world');
const { STATE } = require('../../reference/hero');

const live = new Machine('contact-overlap'), c = live.constants;
const hp = 4;
const bats = [
  ['skeleton', 0xE2, 32, 115, 0, 20, 1],
  ['bat', c.IT_BAT, 42, 114, 0, 0, 1],
];
const keeper = ['shopkeeper', c.IT_SHOPKEEPER, 204, 110, 2, 20, 20];
const fixtures = [
  // oBat 352 precedes oSkeleton 652, whose collision is inherited from oEnemy.
  ['bat before skeleton', 1, 40, 120, bats, [40, 120, hp - 1, -1536, 0, 30, 0]],
  // oBat 352 gives him invulnerability before oGhost 736 catches him.
  ['bat before ghost', 1, 40, 120, [['ghost', 0xE3, 32, 112, 1, 20, 1], ['bat', c.IT_BAT, 42, 114, 0, 0, 1]], [40, 120, hp - 1, -1536, 0, 30, 0]],
  // oShopkeeper 666 moves the hero before the runner tests either of these pairs.
  ['keeper before zombie', 5, 216, 120, [keeper, ['zombie', c.IT_ZOMBIE, 217, 112, 0, 20, 1]], [204, 110, hp, 1536, -1536, 0, 1]],
  ['keeper before fire frog', 5, 216, 120, [keeper, ['fireFrog', c.IT_FIREFROG, 217, 112, 0, 20, 1]], [204, 110, hp, 1536, -1536, 0, 1]],
  // Before the throw, this frog is in reach. After the throw, it still overlaps.
  ['keeper inside fire frog', 5, 216, 120, [keeper, ['fireFrog', c.IT_FIREFROG, 203, 112, 0, 20, 1]], [204, 110, hp - 1, 1536, -1536, 30, 1]],
];
const failures = [];
function check(label, actual, expected) {
  if (actual.some((value, i) => value !== expected[i])) failures.push({ label, actual, expected });
}

for (const [name, level, x, y, creatures, expected] of fixtures) for (const reverse of [false, true]) {
  const label = name + (reverse ? ', reversed' : ', forward');
  const world = createWorld(level, 1), h = world.hero;
  live.execute(`level 1 ${level}`);
  live.execute(`put ${x} ${y}`);
  live.write(c.H_HP, hp, 2);
  live.write(c.H_STATE, STATE.RUNNING, 2);
  Object.assign(h, { x, y, hp, state: STATE.RUNNING });
  for (const [type, id, a, b, status, counter, health] of reverse ? [...creatures].reverse() : creatures) {
    live.write(0x7210, a, 2);
    live.write(0x7212, b, 2);
    const slot = live.call('CREATURE_MAKE', [], { a: id }).x;
    assert(slot < 64, 'no slot for ' + type);
    live.write(c.OHP + slot, health);
    live.write(c.OXF + slot, status);
    live.write(c.OTIMERL + slot, counter);
    for (const n of ['OVXL', 'OVXH', 'OVYL', 'OVYH']) live.write(c[n] + slot, 0);
    world.spawn(type, a, b, { status, counter, hp: health, vx: 0, vy: 0 });
  }
  live.execute('pad NONE 1');
  world.step();
  const fields = ['H_X', 'H_Y', 'H_HP', 'H_VX', 'H_VY', 'H_INVINCIBLE', 'H_STUN'];
  check('ROM ' + label, fields.map(n => live.read(c[n], 2) << 16 >> 16), expected);
  check('reference ' + label, [h.x, h.y, h.hp, h.vx, h.vy, h.invincible, +h.stunned], expected);
}

assert.deepEqual(failures, []);
console.log(`PASS ${fixtures.length * 2} ordered contacts in the ROM and reference`);
