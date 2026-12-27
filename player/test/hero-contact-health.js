'use strict';
// Run after building the development ROM.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { STATE } = require('../../reference/hero');
const { createWorld } = require('../../reference/world');
const { KIND } = require('../../compiler/kinds');

const live = new Machine('contact-health'), c = live.constants;
const flush = live.words.CONTACT_FLUSH;
const failures = [];
const read = name => live.read(c[name], 2) << 16 >> 16;

function check(actual, expected, label) {
  try { assert.deepEqual(actual, expected); }
  catch { failures.push({ label, actual, expected }); }
}

function place(type, x, y, status, timer) {
  live.write(0x7210, x, 2);
  live.write(0x7212, y, 2);
  const slot = live.call('CREATURE_MAKE', [], { a: c['IT_' + type] }).x;
  assert(slot < 64, type + ' did not get a slot');
  live.write(c.OXF + slot, status);
  live.write(c.OTIMERL + slot, timer);
  for (const name of ['OVXL', 'OVXH', 'OVYL', 'OVYH']) live.write(c[name] + slot, 0);
  return slot;
}

function ready(hp) {
  live.execute('level 1 5');
  live.execute('put 216 120');
  live.write(c.H_STATE, STATE.RUNNING, 2);
  live.write(c.H_HP, hp, 2);
}

function stepToFlush() {
  live.nes.instruction();
  live.until(flush.address, 500000, flush.bank);
  const queue = [];
  for (let link = live.read(c.CONTACT_HEAD); link; link = live.read(c.REST_COL + link - 1)) {
    assert(queue.length < 64, 'queue loops');
    queue.push(link - 1);
  }
  return queue;
}

function finish() {
  live.until(live.meta.boundary, 500000);
  return ['H_HP', 'H_DEAD', 'H_INVINCIBLE', 'H_VX'].map(read);
}

// Creature contact can precede the hero's dead flag at zero life.
for (const [type, status] of [['FROG', 0], ['CAVEMAN', 1]]) {
  ready(0);
  const slot = place(type, 208, 112, status, 20);
  check(stepToFlush(), [slot], type + ' queued at zero life');
  check(['H_HP', 'H_DEAD', 'H_INVINCIBLE'].map(read), [0, 0, 0], type + ' state at flush');
  const expected = [0, 0, 30, 1536];
  check(finish(), expected, type + ' knockback at zero life');
  const world = createWorld(5, 1), hero = world.hero;
  Object.assign(hero, { hp: 0, state: STATE.RUNNING, x: 216, y: 120 });
  world.spawn(type.toLowerCase(), 208, 112, { status, counter: 20 });
  world.step();
  check([hero.hp, +hero.dead, hero.invincible, hero.vx], expected, type + ' reference at zero life');
}

for (const hp of [1, 2]) {
  ready(hp);
  const zombie = place('ZOMBIE', 218, 112, 0, 20);
  const frog = place('FROG', 208, 112, 0, 20);
  check(stepToFlush(), [frog, zombie], `${hp} HP, frog then zombie queued`);
  check(finish(), [hp - 1, +(hp === 1), 30, 1536], `${hp} HP, queued + queued`);

  ready(hp);
  // Frog 554 runs before vampire 915, whose event checks invulnerability.
  const next = place('FROG', 218, 112, 0, 20);
  const vampire = place('VAMPIRE', 210, 112, 0, 20);
  check(stepToFlush(), [next, vampire], `${hp} HP, frog then vampire queued`);
  check(['H_HP', 'H_INVINCIBLE'].map(read), [hp, 0], `${hp} HP, before either hit`);
  check(finish(), [hp - 1, +(hp === 1), 30, -1536], `${hp} HP, frog wins against vampire`);

  ready(hp);
  const trapFrog = place('FROG', 216, 112, 0, 20);
  // One right-facing spear on its damage frame. These are the cell-bank records.
  live.write(c.KIND + 7 * 42 + 12, KIND.spearTop);
  live.write(0x67A8, 1); // TCOUNT
  live.write(0x66E8, 12); // TCOL
  live.write(0x6700, 7); // TROW
  live.write(0x6718, 29); // TSTATE
  live.write(0x67BB, 1); // ASPEARS
  check(stepToFlush(), [trapFrog], `${hp} HP, frog queued with spear`);
  check(['H_HP', 'H_DEAD'].map(read), [hp - 4, 1], `${hp} HP, spear hit before flush`);
  check(finish(), [hp - 4, 1, 30, 1536], `${hp} HP, queued + trap`);

  ready(hp);
  const rockFrog = place('FROG', 218, 112, 0, 20);
  const rock = Number(/^slot (\d+)/.exec(live.execute('spawn ROCK 201 120'))[1]);
  live.write(c.OVXH + rock, 8);
  check(stepToFlush(), [rockFrog], `${hp} HP, frog queued with rock`);
  check(['H_HP', 'H_DEAD', 'H_INVINCIBLE'].map(read), [hp - 2, 1, 30], `${hp} HP, thrown rock hit before flush`);
  check(finish(), [hp - 2, 1, 30, 2048], `${hp} HP, queued + thrown thing`);
}
assert.deepEqual(failures, []);
console.log('PASS frog and caveman at zero life and eight paired contacts at one or two hearts');
