'use strict';
// Run after a development build. Select changes mode through controller input.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld, PAD } = require('../../reference/world');
const { THING } = require('../../compiler/things');

const seed = 1892787900, level = 2;
const boxes = [['crate', 7, 0], ['chest', 4, 0], ['flareCrate', 4, 3]];
const live = new Machine('box-controls'), c = live.constants;
const read = (name, width = 1, slot = 0) => live.read(c[name] + slot, width);
const pad = (buttons, steps = 1) => live.execute(`pad ${buttons} ${steps}`);
const flares = () => Array.from({ length: 64 }, (_, i) => i).filter(i =>
  read('OTYPE', 1, i) === c.IT_FLARE && !(read('OSTATUS', 1, i) & 128)).length;

for (let mode = 0; mode < 3; mode++) {
  for (const [box, bombs, expectedFlares] of [...boxes, [null, mode === 1 ? 3 : 4, 0]]) {
    const label = `${box ?? 'no box'}, mode ${mode}`;
    const ropes = !box && mode === 2 ? 3 : 4;
    live.execute(`level ${seed} ${level}`);
    const world = createWorld(level, seed);
    const press = (buttons, bits, steps = 1) => {
      pad(buttons, steps);
      for (let i = 0; i < steps; i++) world.step(bits);
    };
    press('NONE', 0, 3);
    for (let i = 0; i < mode; i++) {
      press('SELECT', PAD.SELECT);
      press('NONE', 0);
    }
    assert.equal(read('IG_MODE'), mode, label);
    assert.equal(world.mode, mode, label);

    let slot, item;
    if (box) {
      const x = read('H_X', 2) + 4, y = read('H_Y', 2);
      const type = box.toUpperCase();
      const result = live.execute(`spawn ${type} ${x} ${y}`);
      slot = Number(/^slot (\d+)/.exec(result)[1]);
      if (box === 'crate') live.write(c.OANIM + slot, c.IT_BOMBBAG);
      item = world.spawn(box, x, y, box === 'crate' ? { extra: THING.bombBag } : {});
    } else {
      // This patch of floor has room overhead to throw a rope.
      live.execute('put 472 72');
      Object.assign(world.hero, { x: 472, y: 72 });
    }
    press('NONE', 0, 5);
    press('UP+B', PAD.UP | PAD.B);
    if (box === 'chest') {
      assert.equal(read('OFRAME', 1, slot), 1, label);
      assert.equal(item.open, true, label);
    } else if (box) {
      assert.notEqual(read('OTYPE', 1, slot), c['IT_' + box.toUpperCase()], label);
      assert.equal(item.dead, true, label);
    }
    assert.deepEqual([read('IG_BOMBS', 2), read('IG_ROPES', 2), flares()],
      [bombs, ropes, expectedFlares], `ROM ${label}`);
    assert.deepEqual([world.bombs, world.ropes, world.objects.filter(o => o.type === 'flare').length],
      [bombs, ropes, expectedFlares], `reference ${label}`);
  }
}
console.log('PASS Up + B opens all three boxes in all three modes and uses the selected action away from a box');

// sCrate's sprite bounds relative to its origin are x -5 through 6, y -2 through 7.
for (const [dx, dy, opens] of [[-7, 0, false], [-6, 0, true], [5, 0, true], [6, 0, false],
  [0, -8, false], [0, -7, true], [0, 2, true], [0, 3, false]]) {
  live.execute(`level ${seed} ${level}`);
  const world = createWorld(level, seed);
  pad('NONE', 3);
  for (let i = 0; i < 3; i++) world.step();
  const x = read('H_X', 2) + dx, y = read('H_Y', 2) + dy;
  const slot = Number(/^slot (\d+)/.exec(live.execute(`spawn CRATE ${x} ${y}`))[1]);
  const item = world.spawn('crate', x, y);
  pad('UP+B');
  world.step(PAD.UP | PAD.B);
  assert.equal(read('OTYPE', 1, slot) !== c.IT_CRATE, opens, `ROM crate at ${dx},${dy}`);
  assert.equal(!!item.dead, opens, `reference crate at ${dx},${dy}`);
}

live.execute(`level ${seed} ${level}`);
pad('NONE', 3);
const world = createWorld(level, seed);
for (let i = 0; i < 3; i++) world.step();
const x = read('H_X', 2), y = read('H_Y', 2);
const [flare, crate, chest] = ['FLARECRATE', 'CRATE', 'CHEST'].map(type =>
  Number(/^slot (\d+)/.exec(live.execute(`spawn ${type} ${x} ${y}`))[1]));
const [refFlare, refCrate, refChest] = ['flareCrate', 'crate', 'chest'].map(type => world.spawn(type, x, y));
pad('UP+B');
world.step(PAD.UP | PAD.B);
assert.deepEqual([read('OFRAME', 1, chest), read('OTYPE', 1, crate), read('OTYPE', 1, flare)],
  [1, c.IT_CRATE, c.IT_FLARECRATE], 'ROM opens the chest first');
assert(refChest.open && !refCrate.dead && !refFlare.dead, 'reference opens the chest first');
pad('NONE');
world.step();
pad('UP+B');
world.step(PAD.UP | PAD.B);
assert.notEqual(read('OTYPE', 1, crate), c.IT_CRATE, 'ROM opens the crate second');
assert.equal(read('OTYPE', 1, flare), c.IT_FLARECRATE, 'ROM leaves the flare crate');
assert(refCrate.dead && !refFlare.dead, 'reference opens the crate second');
console.log('PASS sprite-mask edges and chest, crate, flare-crate priority');

// The upward rope snaps to the launch side of the cell boundary and stops on the block.
live.execute('level 2 1');
live.execute('put 217 216');
pad('NONE', 10);
assert.deepEqual([read('H_X', 2), read('H_Y', 2)], [217, 216]);
pad('SELECT+A');
pad('NONE', 50);
const rope = Array.from({ length: 64 }, (_, i) => i).find(i => read('OTYPE', 1, i) === c.IT_ROPE);
assert.notEqual(rope, undefined, 'the rope has finished extending');
const ropeX = read('OXL', 1, rope) + 256 * read('OXH', 1, rope);
const ropeY = read('OYL', 1, rope) + 256 * read('OYH', 1, rope);
assert.equal(ropeX, 216, 'climb line of the block at x 208');
assert(ropeY + 12 >= 224 && ropeY + 4 < 224, 'the rope stops above the block at y 224');
console.log('PASS upward rope lands in the launch column on a push block');
