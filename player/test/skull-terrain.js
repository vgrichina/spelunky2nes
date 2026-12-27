'use strict';
// Run after building the release ROM and the live prompt ROM.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../build/levels/game/src/reference/world');

const live = new Machine('skull-terrain'), c = live.constants;
const poses = {
  floor: { x: 104, y: 76, horizontal: false },
  left: { x: 100, y: 72, horizontal: true },
  right: { x: 124, y: 72, horizontal: true },
  ceiling: { x: 104, y: 116, horizontal: false },
};
const cases = [
  ['floor', 614, false], ['floor', 615, true], ['floor', 1024, true],
  ['left', -512, false], ['left', -513, true], ['right', 512, false], ['right', 513, true],
  ['ceiling', -154, false], ['ceiling', -256, true], ['ceiling', -1024, true],
];
const setSpeed = (name, slot, speed) => {
  live.write(c[name + 'L'] + slot, speed & 255);
  live.write(c[name + 'H'] + slot, speed >>> 8 & 255);
};

for (const [surface, speed, breaks] of cases) {
  live.execute('level 1 1');
  const world = createWorld(1, 1), { x, y, horizontal } = poses[surface];
  const label = `${surface}, incoming speed ${speed}/256`;
  const vx = horizontal ? speed : 0, vy = horizontal ? 0 : speed;
  const skull = world.spawn('skull', x, y, { vx, vy });
  const slot = Number(/^slot (\d+)/.exec(live.execute(`spawn SKULL ${x} ${y}`))[1]);
  setSpeed('OVX', slot, vx);
  setSpeed('OVY', slot, vy);
  const random = world.roll.state();
  random.forEach((v, i) => live.write(c.IG_RANDOM + 2 * i, v, 2));

  live.execute('pad NONE 1');
  world.step();
  assert.equal(skull.dead, breaks, `reference ${label}`);
  assert.equal(live.read(c.OTYPE + slot) !== c.IT_SKULL, breaks, `ROM ${label}`);
  assert.deepEqual(world.roll.state(), [0, 2].map(i => live.read(c.IG_RANDOM + i, 2)),
    `play random stream after ${label}`);
}
console.log(`PASS ${cases.length} floor, wall and ceiling contacts, including strict boundaries and equal RNG state`);
