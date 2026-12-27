'use strict';
// Run after building the development ROM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../reference/world');
const creatures = require('../../reference/creatures');

const live = new Machine('spear-creatures'), c = live.constants;
const symbols = fs.readFileSync(path.join(__dirname, '../../build/live/areas/mobs/area-45.sym'), 'latin1').trim().split('\n');
const sym = Object.fromEntries(symbols.map(line => [line.slice(5), parseInt(line, 16)]));
live.words.AREA_STRUCK = { address: sym.AREA_STRUCK, bank: 45 };
const failures = [];

function check(actual, expected, label) {
  try { assert.deepEqual(actual, expected); }
  catch { failures.push({ label, actual, expected }); }
}

for (const level of [5, 13]) for (const type of ['caveman', 'shopkeeper']) {
  for (const age of [19, 21, 24]) {
    live.execute(`level 1 ${level}`);
    live.execute('put 248 120');
    const x = 210, y = 112;
    live.write(0x7210, x, 2);
    live.write(0x7212, y, 2);
    const slot = live.call('CREATURE_MAKE', [], { a: c['IT_' + type.toUpperCase()] }).x;
    assert(slot < 64, 'no slot for ' + type);
    live.write(c.OHP + slot, 3);
    live.write(sym.TCOUNT, 1);
    live.write(sym.TCOL, 12);
    live.write(sym.TROW, 7);
    live.write(sym.TSTATE, 50 - age);
    live.write(sym.ADEADLY, +(age >= 20 && age < 24));
    live.call('AREA_STRUCK', [], { x: slot });
    const expected = age === 21 ? 1 : 3;
    check(live.read(c.OHP + slot), expected, `ROM level ${level}, ${type}, spear age ${age}`);
    if (expected === 1) check(live.read(c.OXF + slot), 98, `ROM stun, level ${level}, ${type}`);

    const world = createWorld(level, 1);
    world.nes = true;
    world.viewX = 120;
    world.viewY = 32;
    world.spears = [{ x: 208, y: 112, facing: 1, born: world.time - age }];
    const actor = world.spawn(type, x, y, { hp: 3 });
    creatures.step(actor, world);
    check(actor.hp, expected, `reference level ${level}, ${type}, spear age ${age}`);
  }
}
assert.deepEqual(failures, []);
console.log('PASS active and inactive spear frames against cavemen and shopkeepers in both areas');
