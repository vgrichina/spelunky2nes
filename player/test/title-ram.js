#!/usr/bin/env node
'use strict';
// Verify that the title room's initialized state and every rendered pixel are
// independent of power-on memory, using a fixed alignment and a recorded pad tour.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const createNes = require('../nes');
const out = process.env.OUT || 'build/title';
const symbols = file => Object.fromEntries(fs.readFileSync(path.join(out, file), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = { ...symbols('game.sym'), ...symbols('title.sym') }, rom = fs.readFileSync(path.join(out, 'title.nes'));
const seeds = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [2, 1, 3, 4, 5, 7, 11, 19];
assert(seeds.length >= 2 && seeds.every(Number.isSafeInteger), 'give at least two integer power seeds');
const fields = { IG_SHOP: 0xff, HEADS_F: 0, 'HEADS_F+1': 0, EFF_T: 0, 'EFF_T+1': 0, 'EFF_T+2': 0, 'EFF_T+3': 0, BL_ON: 0 };
const addresses = Object.fromEntries(Object.keys(fields).map(n => { const [name, offset = 0] = n.split('+'); assert(Number.isInteger(sym[name]), name); return [n, sym[name] + Number(offset)]; }));
function machine(seed) {
  let notice = false, initial;
  const nes = createNes(rom, { fast: false, powerOnSeed: Math.imul(seed, 0x9e3779b9) >>> 0, ppuPhase: 1,
    watch: [sym['WAIT-START'], sym['TL-DRAW']], onExec(pc) {
      if (pc === sym['WAIT-START'] && bank() === 0x9b) notice = true;
      if (pc === sym['TL-DRAW'] && bank() === 0xd7 && !initial) initial = Object.fromEntries(Object.entries(addresses).map(([name, a]) => [name, byte(a)]));
    }
  });
  const byte = a => a < 0x800 ? nes.ram[a] : nes.prgRam[a - 0x6000];
  const bank = () => byte(sym.MAPPER_BANK);
  const word = a => byte(a) | byte(a+1) << 8;
  const put = (a, v, n) => { for (let i = 0; i < n; i++) { if (a+i < 0x800) nes.ram[a+i] = v >>> (8*i) & 255; else nes.prgRam[a+i-0x6000] = v >>> (8*i) & 255; } };
  const tick = pad => { nes.pad = pad; nes.frame(); };
  for (let i = 0; !notice; i++) { assert(i < 500, `seed ${seed}: no notice`); tick(0); }
  for (let i = 0; i < 6; i++) tick(0);
  // The clock and cave seed deliberately take entropy from power-on timing.
  // Make these test inputs the same, while leaving all other RAM randomized.
  put(sym.HEAD, 0x12345678, 4); put(sym.TICKS, 0x1000, 2);
  return { nes, bank, word, byte, tick, get initial() { return initial; } };
}
const reference = [], pads = [];
let totalPictures = 0, totalPixels = 0, totalDifferences = 0, badSeeds = 0;
for (const [index, seed] of seeds.entries()) {
  const m = machine(seed); let differences = 0, changed = 0, first;
  function check(frame) {
    const got = m.nes.screen;
    if (!index) { reference.push(got.slice()); return; }
    const want = reference[frame]; assert(want, `no reference picture ${frame}`);
    let bad = 0;
    for (let i = 0; i < got.length; i++) if (got[i] !== want[i]) {
      bad++; first ??= `frame ${frame}, pixel ${i % 256},${i >> 8}, ${got[i]} vs ${want[i]}`;
    }
    if (bad) changed++;
    differences += bad; totalPictures++; totalPixels += got.length;
  }
  check(0);
  if (!index) {
    let entered = -1, walking = false;
    for (let f = 0; f < 900; f++) {
      const state = m.bank() === 0xd7 ? m.byte(sym.TL_STATE) : 0, x = m.word(sym.H_X);
      if (entered < 0 && state > 0) entered = f;
      walking ||= state === 3 && m.byte(sym.TL_WHO) === 2;
      if (walking && x < 90) break; // pass the moving-sprite regression, stay in the title
      const pad = f < 2 ? 16 : entered < 0 || f-entered < 20 ? 0 : state !== 3 ? ((f-entered)&8 ? 16 : 0) : 2;
      pads.push(pad); m.tick(pad); check(f+1);
    }
    assert(walking && m.word(sym.H_X) < 90 && m.bank() === 0xd7, 'title tour did not complete');
  } else for (const [i, pad] of pads.entries()) { m.tick(pad); check(i+1); }
  assert.equal(m.nes.warnings.size, 0, [...m.nes.warnings].join('; '));
  assert(m.initial, `seed ${seed}: no title draw`);
  const unset = Object.keys(fields).filter(n => m.initial[n] !== fields[n]).map(n => `${n}=${m.initial[n]}`);
  const failed = differences > 0 || unset.length > 0;
  badSeeds += Number(failed); totalDifferences += differences;
  console.log(`seed ${seed}: ${reference.length} pictures, ${changed} different, ${differences} pixels differ${first ? ` (${first})` : ''}${unset.length ? `; first draw not initialized ${unset.join(', ')}` : ''}`);
}
console.log(`${seeds.length} random starts, ${totalPictures} compared pictures, ${totalPixels} compared pixels, ${totalDifferences} pixels differ, ${badSeeds} failing starts`);
process.exitCode = badSeeds ? 1 : 0;
