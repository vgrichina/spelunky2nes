'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Run after a development build. An arrow over lava that is still partly in its trap: it comes out of the trap and sinks in the same step.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createArea } = require('../../reference/area-oracle');
const { createWorld } = require('../../reference/world');
const { KIND } = require('../../compiler/kinds');

const SEED = 529168515, LEVEL = 14, X = 142, Y = 228;   // the trap is the cell 9, 14, the lava is left of it

// The original's own text, oItem.gml 3_0: 0.05 in every step, also in those in which the trap still touches it.
const classic = createArea({ live: ['oArrow'], quietRoll: () => 0 });
for (let c = 5; c < 9; c++) for (const r of [14, 15]) classic.cell('oLava', c * 16, r * 16);
classic.cell('oArrowTrapLeft', 144, 224); classic.cell('oBrick', 144, 240);
const original = classic.put('oArrow', X, Y);
for (let step = 1; step < 4; step++) {
  const y = original.y; classic.game.time++; classic.fire(original, '3_0');
  const up = step < 3 ? 1 : 0;                         // twice it stands on the trap's own cell and is lifted
  assert.equal(original.x, X - step);
  assert.equal(!!original.colBot, !!up);
  assert(Math.abs(original.y - (y - up + 0.05)) < 1e-9, 'the original sinks in step ' + step);
}

// The cartridge sinks a pixel in every 20th step instead: step 40 is one, step 41 only lifts the arrow.
const live = new Machine('arrow-lava'), c = live.constants, failures = [];
for (const [time, y] of [[39, Y], [40, Y - 1]]) {
  const world = createWorld(LEVEL, SEED); world.nes = true;
  live.execute(`level ${SEED} ${LEVEL}`);
  assert.deepEqual([world.kind[14 * 42 + 8], world.kind[14 * 42 + 9]], [KIND.lavaTop, KIND.arrowLeft]);
  world.hero.x = 200; world.hero.y = 168; live.execute('put 200 168');
  world.step(0); live.execute('pad NONE 1');
  const slot = Number(/^slot (\d+)/.exec(live.execute(`spawn ARROW ${X} ${Y}`))[1]), arrow = world.spawn('arrow', X, Y);
  live.write(c.OSTATUS + slot, 2);                     // as a new thing in the game: look at the map first
  world.time = time; live.write(c.H_TIME, time, 2);
  world.step(0); live.execute('pad NONE 1');
  const rom = [live.read(c.OXL + slot), live.read(c.OYL + slot)];
  for (const [name, got] of [['ROM', rom], ['reference', [arrow.x, arrow.y]]])
    if (got[0] !== X - 1 || got[1] !== y || arrow.dead) failures.push(`${name}, step ${time + 1}: ${got}, want ${[X - 1, y]}`);
}
assert.deepEqual(failures, []);
console.log('PASS an arrow that comes out of its trap sinks in the lava, in the original, the reference and the ROM');
