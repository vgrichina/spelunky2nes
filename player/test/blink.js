#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../nes');
const { Machine } = require('../../tools/live-machine');
const { ACTOR, BACKGROUND, blinkOrder } = require('./blink-order');

const dir = path.join(__dirname, '../../build/title');
const file = n => fs.readFileSync(path.join(dir, n));
const sym = Object.fromEntries(file('game.sym').toString('latin1').trim().split('\n')
  .map(row => [row.slice(5), parseInt(row, 16)]));
const nes = createNes(file('title.nes'), { audio: false, fast: true, powerOnSeed: 1,
  debug: { promptBank: 30, promptRam: 0xdc00 } });
const live = Object.assign(Object.create(Machine.prototype), { nes, debug: nes.debug });
live.until(sym['WAIT-START'], 12000000, sym.START_BANK & 127);
const checkpoint = nes.debug.snapshot();
function native(name, registers = {}, bank) {
  assert(Number.isInteger(sym[name]), name);
  const end = 0x4fff;
  const saved = live.debug.enter(sym[name], bank, end, registers);
  try {
    live.until(end, 200000);
    return nes.state;
  } finally {
    live.debug.leave(saved);
  }
}
// The final impact pass can run before any visible sprite has claimed OAM.
for (const [area, name, dark] of [[1, 'Jungle', 0], [2, 'Ice', 0], [3, 'Temple', 0], [0, 'Dark Mines', 1]]) {
  nes.debug.restore(checkpoint);
  live.write(sym.AREA_NUMBER, area);
  live.write(sym.L_ENABLED, dark);
  live.write(sym.EFF_SEEN, 3);
  for (let slot = 0; slot < 8; slot++) live.write(sym.EFF_T + slot, 0);
  live.write(sym.OAMNEXT, 0);
  const { p } = native('DRAW_COLD_EFFECTS', { a: 8 }, 5);
  assert.equal(p & 1, 0, name + ' empty OAM still needs its tail hidden');
  assert.equal(live.read(sym.OAMNEXT), 0);
}

const whole = (count, at) => Array(count).fill(at);
const offer = (priority, ...tops) => ({ priority, tops });

const fixtures = [
  { name: 'one free actor place', base: whole(7, 80),
    fixes: [offer(ACTOR, 80), offer(ACTOR, 80), offer(BACKGROUND, 80)] },
  { name: 'one free background place', base: whole(7, 80),
    fixes: [offer(BACKGROUND, 80), offer(BACKGROUND, 80)] },
  { name: 'different lines compete independently', base: [...whole(7, 80), ...whole(7, 140)],
    fixes: [offer(ACTOR, 80), offer(BACKGROUND, 140), offer(ACTOR, 80), offer(BACKGROUND, 140)] },
  { name: 'a multi-piece fix-up is atomic', base: [...whole(6, 60), ...whole(7, 110)],
    fixes: [offer(ACTOR, 60, 60, 110), offer(ACTOR, 60), offer(BACKGROUND, 110), offer(BACKGROUND, 110)] },
  { name: 'touching intervals do not overlap', base: [...whole(7, 0), ...whole(7, 16), ...whole(7, 223)],
    fixes: [offer(BACKGROUND, 0), offer(ACTOR, 16), offer(ACTOR, 223), offer(BACKGROUND, 238)] },
  { name: 'crowd elsewhere leaves the fix-up alone', base: [...whole(9, 20), ...whole(2, 175)],
    fixes: [offer(ACTOR, 175), offer(BACKGROUND, 175)] },
  { name: 'whole crowd takes precedence', base: whole(10, 80),
    fixes: [offer(BACKGROUND, 80), offer(ACTOR, 80)] },
  { name: 'full OAM and end wraps to zero', base: [...whole(4, 80), ...whole(53, 0)],
    fixes: [offer(ACTOR, 80), offer(ACTOR, 80), offer(ACTOR, 80), offer(ACTOR, 80),
      offer(BACKGROUND, 81), offer(BACKGROUND, 81, 81)] },
];
let random = 31;
function next(n) {
  random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
  return (random >>> 10) % n;
}
for (let i = 0; i < 45; i++) {
  const top = 20 + next(180), base = Array.from({ length: 5 + next(23) }, () => top + next(28));
  const fixes = Array.from({ length: 1 + next(8) }, () =>
    offer(next(2) ? ACTOR : BACKGROUND, ...Array.from({ length: 1 + next(3) }, () => top + next(30))));
  assert(base.length + fixes.reduce((n, part) => n + part.tops.length, 0) <= 64);
  fixtures.push({ name: 'mixed geometry ' + i, base, fixes });
}

let tests = 0;
for (const { name, base, fixes } of fixtures) for (const phase of [0, 1, 2, 3, 4, 5, 127, 255, 256, 257, 997, 65535]) {
  nes.debug.restore(checkpoint);
  live.write(sym.H_TIME, phase, 2);
  const expected = blinkOrder(base, fixes, phase), positions = new Map();
  let at = 0;
  function emit(tops) {
    const start = at;
    for (const top of tops) {
      nes.ram.set([top, 0, 0xc2, at], sym.OAM + at);
      at += 4;
    }
    return start;
  }
  native('BLINK_BEGIN');
  const bodies = [];
  // Mix marked and ordinary spans instead of relying on a suffix of OAM.
  for (const fix of fixes) {
    if (base[bodies.length] !== undefined) bodies.push(emit([base[bodies.length]]));
    const start = emit(fix.tops), end = at & 255;
    positions.set(fix, start);
    const { x, y } = native('BLINK_MARK', { a: fix.priority, x: start, y: end });
    assert.deepEqual([x, y], [start, end], 'mark preserves OAM offsets');
  }
  const placed = bodies.length;
  for (let i = placed; i < base.length; i++) bodies.push(emit([base[i]]));
  live.write(sym.OAMNEXT, at & 255);
  native('BLINK_END');
  assert.equal(live.read(sym.OAMNEXT), at & 255);
  assert.deepEqual(bodies.map(offset => nes.ram[sym.OAM + offset]), base, name + ' whole pieces');
  for (const fix of fixes) {
    const start = positions.get(fix);
    const tops = fix.tops.map((_, i) => nes.ram[sym.OAM + start + i * 4]);
    assert.deepEqual(tops, expected.has(fix) ? fix.tops : fix.tops.map(() => 248), name + ', step ' + phase);
    for (const i of fix.tops.keys()) {
      const a = sym.OAM + start + i * 4;
      assert.deepEqual([nes.ram[a + 1], nes.ram[a + 2] & 0xe3, nes.ram[a + 3]], [0, 0xc2, start + i * 4]);
    }
  }
  tests++;
}
assert.equal(nes.warnings.size, 0);
console.log(tests + ' native turn, capacity and OAM-order cases');
