'use strict';
// Run with a development cartridge and the locally decoded Classic scripts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Machine } = require('../../tools/live-machine');
const { createArea } = require('../../reference/area-oracle');

const live = new Machine('damsel-spears'), c = live.constants;
const sym = Object.fromEntries(fs.readFileSync('build/live/areas/mobs/area-45.sym', 'utf8').trim().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const scene = createArea({ live: ['oSpearsLeft'], roll: () => 0, quietRoll: () => 0 });
const spear = scene.put('oSpearsLeft', 96, 160);
scene.wear(spear, 'sSpearsRight');
const classic = scene.put('oDamsel', 100, 166, { status: 0 });
const event = scene.lines('oDamsel', 172, 193);

live.execute('level 1 14');
live.execute('put 130 166');
live.write(c.LOGICX, 0, 2);
live.write(c.LOGICY, 80, 2);
live.write(0x7210, 100, 2);
live.write(0x7212, 166, 2);
const lady = live.call('CREATURE_MAKE', [], { a: c.T_DAMSEL }).x;
assert(lady < 64);
const snapshot = live.capture();
const velocity = axis => (live.read(c['OV' + axis + 'H'] + lady) << 24 >> 16)
  + live.read(c['OV' + axis + 'L'] + lady);

for (const [age, hits] of [[18, false], [19, true], [27, true], [28, false]]) {
  Object.assign(classic, { hp: 4, status: 0, xVel: 0, yVel: 0, held: false });
  spear.image_index = age;
  event(classic);
  assert.deepEqual([classic.hp, classic.status, classic.xVel], hits ? [2, 2, 4] : [4, 0, 0],
    `Classic at spear age ${age}`);
  live.restore(snapshot);
  live.write(c.OHP + lady, 4);
  live.write(c.OXF + lady, 0);
  live.write(c.OTIMERL + lady, 200);
  live.write(sym.TCOUNT, 1);
  live.write(sym.TCOL, 5);
  live.write(sym.TROW, 10);
  live.write(sym.TSTATE, 50 - age);
  live.write(sym.ASPEARS, 1);
  live.call('MOBS-STEP');
  assert.deepEqual([live.read(c.OHP + lady), live.read(c.OXF + lady), velocity('X')],
    [classic.hp, classic.status, classic.xVel * 256], `ROM at spear age ${age}`);
  if (hits) assert.equal(velocity('Y'), classic.yVel * 256);
}
console.log('PASS damsel spear contact and the two edges of the Classic animation window');

Object.assign(classic, { hp: 4, status: 0, xVel: 0, yVel: 0, held: true });
spear.image_index = 21;
event(classic);
assert.equal(classic.held, 0, 'Classic releases a carried damsel');
live.restore(snapshot);
live.write(c.H_X, 96, 2);
live.write(c.H_Y, 166, 2);
live.write(c.H_FACE, 1, 2);
live.write(c.H_STATE, 10, 2);
live.write(c.HELD, lady, 2);
live.write(c.OHP + lady, 4);
live.write(c.OXF + lady, 0);
live.write(sym.TCOUNT, 1);
live.write(sym.TCOL, 5);
live.write(sym.TROW, 10);
live.write(sym.TSTATE, 29);
live.write(sym.ASPEARS, 1);
live.call('MOBS-STEP');
assert.equal(live.read(c.HELD, 2), 0xffff, 'the spear releases the damsel');
assert.deepEqual([live.read(c.OHP + lady), live.read(c.OXF + lady), velocity('X'), velocity('Y')],
  [classic.hp, classic.status, classic.xVel * 256, classic.yVel * 256]);
console.log('PASS a spear knocks a carried damsel free');

// An already-thrown damsel only takes another spear hit when her feet touch floor.
const { KIND } = require('../../compiler/kinds');
for (const floor of [false, true]) {
  const ledge = floor ? scene.cell('oBrick', 96, 176) : null;
  Object.assign(classic, { x: 100, y: 168, hp: 4, status: 2, held: true, xVel: 0, yVel: 0 });
  event(classic);
  assert.equal(classic.hp, floor ? 2 : 4);
  live.restore(snapshot);
  live.write(c.H_X, 96, 2);
  live.write(c.H_Y, 168, 2);
  live.write(c.H_FACE, 1, 2);
  live.write(c.H_STATE, 10, 2);
  live.write(c.HELD, lady, 2);
  live.write(c.OHP + lady, 4);
  live.write(c.OXF + lady, 2);
  for (const [name, value] of Object.entries({ TCOUNT: 1, TCOL: 5, TROW: 10, TSTATE: 29, ASPEARS: 1 })) {
    live.write(sym[name], value);
  }
  live.write(0x6000 + 11 * 42 + 6, floor ? KIND.brick : KIND.empty);
  live.call('MOBS-STEP');
  assert.equal(live.read(c.OHP + lady), classic.hp);
  assert.equal(live.read(c.HELD, 2), floor ? 0xffff : lady);
  if (ledge) ledge.gone = true;
}
console.log('PASS a carried, already-thrown damsel is struck only with floor contact');
