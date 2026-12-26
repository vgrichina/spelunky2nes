#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial NES mod, not for sale. Terms in COPYING.txt.
// node player/test/olmec-game.js [cave seed]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const createNes = require('../nes');

const seed = Number(process.argv[2] ?? 2654436361);
assert(Number.isInteger(seed) && seed > 0 && seed <= 0xffffffff, 'invalid cave seed');
const symbols = name => Object.fromEntries(fs.readFileSync(name, 'latin1').trim().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const game = symbols('build/title/game.sym');
const room = symbols('build/olmec-game/olmec-game.sym');
const actor = symbols('build/olmec-game/olmec.sym');
const rom = fs.readFileSync('build/title/title.nes');
if (process.env.FAULT === 'actor') rom[16 + 88 * 0x2000 + actor.OLSTEP - 0xc000] = 0x60;

let frames = 0, steps = 0, last = 0, worst = 0, births = 0, gold = 0;
let placeActor;
const states = new Set();
const nes = createNes(rom, {
  fast: true, powerOnSeed: 219,
  watch: [room['L-STEP'], game.CREATURE_MAKE, game.OLMEC_GOLD_DROP],
  onExec(pc) {
    if (pc === game.CREATURE_MAKE && read(game.MAPPER_BANK) === 0xd8) births++;
    if (pc === game.OLMEC_GOLD_DROP && read(game.MAPPER_BANK) === 0xd8) gold++;
    if (pc !== room['L-STEP'] || read(game.MAPPER_BANK) !== 0xdb) return;
    steps++;
    if (last) worst = Math.max(worst, nes.cycles - last);
    last = nes.cycles;
    states.add(read(actor.OLSTATE));
    if (placeActor) {
      for (const [name, value] of Object.entries(placeActor)) {
        write(actor[name], value, ['OLX', 'OLY', 'OLVX', 'OLVY'].includes(name) ? 2 : 1);
      }
      placeActor = undefined;
    }
  }
});

function memory(address) {
  // The actor symbols use the A000 alias of PRG-RAM bank 2.
  if (address >= 0x6000) return [nes.prgRam, address - 0x6000];
  return [nes.ram, address];
}
function read(address) {
  const [buffer, offset] = memory(address);
  return buffer[offset];
}
function write(address, value, bytes = 1) {
  const [buffer, offset] = memory(address);
  for (let i = 0; i < bytes; i++) buffer[offset + i] = value >>> (i * 8);
}
function tick() {
  frames++;
  nes.frame();
}
function until(label, ready, limit) {
  for (let i = 0; !ready(); i++) {
    assert(i < limit, `${label} timed out at frame ${frames}, step ${steps}, actor state ${read(actor.OLSTATE)}`);
    tick();
  }
}

for (let i = 0; i < 40; i++) tick();
write(game.HEAD, seed, 4);
write(game.HLEVEL, 16);
write(game.LIFE, 4);
write(game.WISH, 3, 2);
until('room begins', () => steps >= 4, 350);
assert.equal(read(game.ROWS), 55);
assert.equal(read(game.HEND), 255, 'victory door starts locked');
assert.equal(read(game.H_BLOCKCOUNT) - read(game.LOOSE), 16, 'boss owns sixteen collision blocks');
until('body is published', () => read(room.BG_OLD_W) > 0, 240);
until('actor wakes', () => (read(actor.OLFLAGS) & 5) === 4, 1000);
until('actor jumps', () => states.has(2), 500);
console.log(`seed ${seed} woke and jumped by step ${steps}, frame ${frames}`);

// Stage the attack windup and let the actor perform the slam against generated terrain.
const terrain = nes.prgRam.slice(0, 42 * 55);
const { KIND } = require('../../compiler/kinds');
const { sTempleGold } = JSON.parse(fs.readFileSync('build/art/olmec/looks.json'));
const x = read(actor.OLX) | read(actor.OLX + 1) << 8;
let veins = 0;
for (let col = (x >> 4) + 1; col <= (x >> 4) + 2; col++) {
  for (let row = 34; row <= 36; row++) {
    const cell = row * 42 + col;
    if (terrain[cell] !== KIND.brick) continue;
    nes.prgRam[0x0910 + cell] = sTempleGold;
    nes.prgRam[0x4910 + cell] = sTempleGold;
    veins++;
  }
}
assert(veins > 0, 'the slam fixture needs generated rock under the boss');
placeActor = { OLSTATE: 5, OLCOUNT: 0 };
until('slam edits the walkable map', () => nes.prgRam.subarray(0, terrain.length)
  .some((kind, i) => terrain[i] !== kind), 450);
assert(states.has(6), 'the actor entered the slam state');
until('slam releases gold', () => gold > 0, 100);
assert(nes.prgRam.subarray(game.OTYPE - 0x6000, game.OTYPE - 0x6000 + 64).includes(0xe7),
  'the released gold occupies an item slot');
console.log(`slam changed terrain by step ${steps}, frame ${frames}`);

placeActor = { OLSTATE: 7 };
until('balls thrown', () => read(actor.OLBALLS) > 0, 30);
until('ball calls creature creation', () => births > 0, 360);
console.log(`balls reached creature creation by step ${steps}, frame ${frames}`);

placeActor = { OLY: 770, OLVY: 0 };
until('lava opens the door', () => !(read(actor.OLFLAGS) & 4) && read(game.HEND) === 40, 90);
until('victory door reaches the walkable map', () => read(game.HEND + 1) === 34 &&
  nes.prgRam[34 * 42 + 40] === nes.prgRam[0x4000 + 34 * 42 + 40], 90);
assert.equal(read(game.H_BLOCKCOUNT), read(game.LOOSE), 'boss collision blocks retired');
assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; '));
console.log(`${steps} steps, ${frames} pictures, ${births} creature creation calls, ${gold} loot calls, worst step interval ${worst} cycles`);
