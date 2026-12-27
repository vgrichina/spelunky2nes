'use strict';
// Run after building the live prompt ROM.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../reference/world');
const { STATE } = require('../../reference/hero');

const live = new Machine('creature-order'), c = live.constants;
const types = { snake: c.IT_SNAKE, bat: c.IT_BAT, caveman: c.IT_CAVEMAN,
  spider: 0xE0, frog: c.IT_FROG, zombie: c.IT_ZOMBIE, shopkeeper: c.IT_SHOPKEEPER };
const here = [40, 120];
const trials = [
  // Bat 352 precedes snake 552. Caveman 325 precedes spider 366.
  ['snake and bat', 1, here, false, [['snake', 42, 115, 0, 15], ['bat', 32, 114, 0, 0]]],
  ['caveman and spider', 1, here, false, [['spider', 42, 115, 2, 20], ['caveman', 32, 115, 2, 20]]],
  ['caveman and spider stomp', 1, [40, 112], true, [['spider', 36, 115, 2, 20], ['caveman', 32, 115, 2, 20]]],
  // Frog 554 precedes zombie 744.
  ['frog and zombie', 5, [216, 120], false, [['zombie', 218, 112, 0, 20], ['frog', 208, 112, 0, 20]]],
  ['bat and keeper', 3, [104, 504], false, [['shopkeeper', 92, 495, 2, 20], ['bat', 105, 489, 0, 0]]],
  ['two bats', 1, here, false, [['bat', 32, 114, 0, 0], ['bat', 42, 114, 0, 0]], true],
];
const failures = [];
function check(actual, expected, label) {
  try { assert.deepEqual(actual, expected); }
  catch { failures.push({ label, actual, expected }); }
}

function checkOrder([name, level, [x, y], airborne, creatures, sameType], reverse) {
  const label = name + (reverse ? ', reverse creation' : ', listed creation');
  const seed = name === 'bat and keeper' ? 2973488219 : 1;
  const world = createWorld(level, seed), h = world.hero;
  const state = airborne ? STATE.FALLING : STATE.RUNNING;
  const vy = airborne ? 512 : 0, fallTimer = airborne ? 32 : 0;
  live.execute(`level ${seed} ${level}`);
  live.execute(`put ${x} ${y}`);
  live.write(c.H_STATE, state, 2);
  live.write(c.H_VY, vy, 2);
  live.write(c.H_FALL, fallTimer, 2);
  Object.assign(h, { x, y, state, vy, fallTimer });

  const placed = new Map();
  for (const [type, a, b, status, counter] of reverse ? [...creatures].reverse() : creatures) {
    live.write(0x7210, a, 2);
    live.write(0x7212, b, 2);
    const slot = live.call('CREATURE_MAKE', [], { a: types[type] }).x;
    assert(slot < 64, 'no slot for ' + type);
    const hp = type === 'caveman' ? 3 : 1;
    live.write(c.OHP + slot, hp);
    live.write(c.OXF + slot, status);
    live.write(c.OTIMERL + slot, counter);
    for (const n of ['OVXL', 'OVXH', 'OVYL', 'OVYH']) live.write(c[n] + slot, 0);
    placed.set(type, { slot, creature: world.spawn(type, a, b, { status, counter, hp, vx: 0, vy: 0 }) });
  }

  live.execute('pad NONE 1');
  world.step();
  const knockback = name === 'bat and keeper' || sameType && reverse ? -1536 : 1536;
  if (name === 'bat and keeper') {
    const keeper = placed.get('shopkeeper');
    check([live.read(c.H_X, 2), live.read(c.H_Y, 2), live.read(c.OXF + keeper.slot)], [x, y, 2], 'ROM position, ' + label);
    check([h.x, h.y, keeper.creature.status], [x, y, 2], 'reference position, ' + label);
  }
  const expected = airborne ? [4, 0, -1198, 0, 0] : [3, knockback, 0, 0, 30];
  check(['H_HP', 'H_VX', 'H_VY', 'H_STUN', 'H_INVINCIBLE'].map(n => live.read(c[n], 2) << 16 >> 16), expected, 'ROM ' + label);
  check([h.hp, h.vx, h.vy, +h.stunned, h.invincible], expected, 'reference ' + label);
  if (airborne) {
    const caveman = placed.get('caveman'), spider = placed.get('spider');
    check([live.read(c.OHP + caveman.slot), live.read(c.OXF + caveman.slot), live.read(c.OTYPE + spider.slot)],
      [0, 99, 0], 'ROM stomp victims, ' + label);
    check([caveman.creature.hp, caveman.creature.status, spider.creature.dead],
      [0, 99, true], 'reference stomp victims, ' + label);
  }
}

for (const trial of trials) for (const reverse of [false, true]) checkOrder(trial, reverse);
assert.deepEqual(failures, []);
console.log(`PASS ${2 * trials.length} simultaneous contacts in the ROM and the reference`);

// oEnemy 4_271 starts both timers even when no heart can be taken.
live.execute('level 1755154826 4');
live.execute('put 349 24');
live.write(c.H_STATE, STATE.RUNNING, 2);
live.write(c.H_HP, 0, 2);
live.write(c.H_DEAD, 0);
live.write(c.H_INVINCIBLE, 0, 2);
live.write(c.BLINK, 0);
live.write(c.CONTACT_HEAD, 0);
live.write(0x7210, 342, 2);
live.write(0x7212, 24, 2);
const bat = live.call('CREATURE_MAKE', [], { a: c.IT_BAT }).x;
assert(bat < 64, 'no bat slot for the zero-life contact');
live.call('CONTACT_QUEUE', [], { x: bat });
live.call('CONTACT_FLUSH');
assert.deepEqual([live.read(c.H_HP, 2), live.read(c.H_INVINCIBLE, 2), live.read(c.BLINK)],
  [0, 30, 30], 'zero-life contact must start the blink without taking a heart');
console.log('PASS zero-life contact starts the blink');
