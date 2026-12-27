'use strict';
// Run after building the development ROM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { KIND } = require('../../compiler/kinds');
const { STATE } = require('../../reference/hero');
const { Machine } = require('../../tools/live-machine');

const rom = new Machine('spring-riders'), c = rom.constants;
const bank = 45;
const symbols = fs.readFileSync(path.join(__dirname, '../../build/live/areas/mobs/area-45.sym'), 'latin1').trim().split('\n');
const sym = Object.fromEntries(symbols.map(line => [line.slice(5), parseInt(line, 16)]));
for (const name of ['ACOLDS', 'ACOLD', 'ASPRINGS']) rom.words[name] = { bank, address: sym[name] };
const cols = 42, row = 12, col = 14, x = 16 * col, y = 16 * row;
const look = require('../../build/art/ice/looks.json');
const checks = [];

function cell(a, b, kind) {
  rom.write(0x6000 + b * cols + a, kind);
  rom.write(0x6910 + b * cols + a, kind === KIND.springTrap ? look.sSpringTrap : 0);
}

function setup(count) {
  rom.execute('level 1 9');
  for (let i = 0; i < rom.read(c.ROWS) * cols; i++) {
    if (rom.read(0x6000 + i) === KIND.springTrap) rom.write(0x6000 + i, KIND.empty);
  }
  for (let i = 0; i < 64; i++) rom.write(c.OTYPE + i, 0);
  rom.write(sym.MCOUNT, 0);
  rom.write(sym.SPN, 0);
  rom.write(sym.EMR, 0);
  rom.write(c.H_BLOCKCOUNT, 0);
  rom.write(c.LOGICX, 152, 2);
  rom.write(c.LOGICX + 2, 96, 2);
  rom.execute('put 80 120');
  rom.write(c.H_STATE, STATE.FALLING, 2);
  for (let i = 0; i < count - 1; i++) {
    cell(1 + i, 3, KIND.springTrap);
    cell(1 + i, 4, KIND.brick);
  }
  cell(col, row, KIND.springTrap);
  cell(col, row + 1, KIND.brick);
  rom.call('ACOLDS');
}

function placeRock() {
  return Number(rom.execute(`spawn ROCK ${x + 8} ${y + 12}`).match(/^slot (\d+)/)[1]);
}

function placeYeti() {
  rom.write(0x7210, x, 2);
  rom.write(0x7212, y, 2);
  return rom.call('CREATURE_MAKE', [], { a: c.IT_YETI }).x;
}

function heroOnSpring() {
  rom.execute(`put ${x + 8} ${y + 8}`);
  rom.write(c.H_STATE, STATE.RUNNING, 2);
}

function velocity(slot) {
  return (rom.read(c.OVYL + slot) | rom.read(c.OVYH + slot) << 8) << 16 >> 16;
}

function check(name, expected, actual) {
  console.log(name, JSON.stringify(actual));
  if (JSON.stringify(actual) !== JSON.stringify(expected)) checks.push({ name, expected, actual });
}

for (const count of [10, 20]) {
  setup(count);
  heroOnSpring();
  rom.call('ASPRINGS');
  check(`spring number ${count}`, [0xF000], [rom.read(c.H_VY, 2)]);
}

for (const reverse of [false, true]) {
  setup(1);
  let rock, yeti;
  if (reverse) { rock = placeRock(); yeti = placeYeti(); }
  else { yeti = placeYeti(); rock = placeRock(); }
  rom.call('ASPRINGS');
  check('rock before yeti, reverse ' + reverse, [-2048, 0], [velocity(rock), velocity(yeti)]);
}

setup(1);
const rock = placeRock();
heroOnSpring();
rom.call('ASPRINGS');
check('hero before rock', [0xF000, 0], [rom.read(c.H_VY, 2), velocity(rock)]);
setup(1);
const firstRock = placeRock();
const secondRock = placeRock();
rom.call('ASPRINGS');
check('equal types follow creation order', [-2048, 0], [velocity(firstRock), velocity(secondRock)]);

assert.deepEqual(checks, []);
console.log('PASS six spring cases');
