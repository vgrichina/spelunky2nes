#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Arrow traps and the creatures of levels 5-15 (types 85-DF): calls TTHING of bank 16 in the finished ROM, which asks bank 67 for the box, for every
// picture of every kind at many places, and compares with the boxes of the reference. A second or two: node player/test/trap-boxes.js [build/mines.nes]
const fs = require('fs'), assert = require('assert'), createNes = require('../nes'), { specs, firstPic } = require('../../compiler/area-mobs'), { THING } = require('../../compiler/things').romThings(true);
const lines = f => new Map(fs.readFileSync(f, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)])), game = lines('build/title/game.sym'), traps = lines('build/levels/game/mobs/mobs-big.sym');
const at = n => game.get(n) ?? traps.get(n) ?? assert.fail('no word ' + n), rom = fs.readFileSync(process.argv[2] ?? 'build/mines.nes'), CODE = 0x300, GO = 0x2F0, SLOT = 5, w = v => [v & 255, v >> 8];
rom.set(w(CODE), 16 + rom[4] * 0x4000 - 4);                                                                                  // reset: a small program in RAM
const nes = createNes(rom), prg = nes.prgRam, put = (n, v, i = 0) => { const a = at(n) + i; if (a < 0x2000) nes.ram[a] = v; else prg[a - 0x6000] = v; };
nes.ram.set([0x78, 0xA2, 0xFF, 0x9A, 0xA9, 3, 0x8D, 0, 0x51, 0xA9, 0x80, 0x8D, 0x14, 0x51, 0xA9, 0x81, 0x8D, 0x15, 0x51, 0xA9, 0x83, 0x8D, 0x17, 0x51, 0xA9, 0, 0x8D, 0x13, 0x51, 0xA9, 2, 0x8D, 2, 0x51, 0xA9, 1, 0x8D, 3, 0x51,   // sei; stack; PRG in 8 KB, 0 1 . 3; RAM bank 0, writable
  0xAD, ...w(GO), 0xF0, 0xFB, 0xA9, 0x90, 0x8D, 0x16, 0x51, 0x8D, ...w(at('MAPPER_BANK')), 0xA2, SLOT, 0x20, ...w(at('TTHING')), 0x8E, ...w(GO + 1), 0xA9, 0, 0x8D, ...w(GO), 0xF0, 0xE4], CODE);
let seed = 1, tests = 0, fires = 0; const rnd = n => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0, (seed >>> 8) % n);
for (const t of Object.keys(firstPic).filter(t => THING[t] >= 85 && THING[t] < 0xE0)) specs[t][6].forEach(([bx, by, bw, bh], i) => {
  for (let k = 0; k < 60; k++) {
    const col = 8 + rnd(24), row = 4 + rnd(24), right = rnd(2), width = 1 + rnd(96), x = col * 16 + (right ? 1 : -1) * rnd(130), y = row * 16 - 40 + rnd(64), beam = right ? col * 16 + 16 : col * 16 - width;
    for (const [n, v] of [['OTYPE', THING[t]], ['OEXTRA', firstPic[t] + i | 0x30], ['OFL', 3], ['OXL', x & 255], ['OXH', x >> 8], ['OYL', y & 255], ['OYH', y >> 8], ['OVXL', 1], ['OVXH', 0], ['OVYL', 0], ['OVYH', 0]]) put(n, v, SLOT);
    put('TCOUNT', 1); put('TCOL', col | (right ? 128 : 0)); put('TROW', row); put('TSTATE', width); put('TFROM', 0); put('TALL', 1); put('TMARK', 0);
    for (let r = 0; r < 17; r++) put('TROWS', [row - 1, row, row + 1].some(v => (v & 15) === (r & 15)) && (r & 15) !== (row & 15) ? 1 : 0, r);
    nes.ram[GO] = 1; nes.ram[GO + 1] = 99; for (let f = 0; f < 3 && nes.ram[GO]; f++) nes.frame();
    assert.equal(nes.ram[GO], 0, `${t} ${i}: does not come back`); assert.equal(nes.ram[GO + 1], SLOT, 'X');
    const hit = x + bx < beam + width && x + bx + bw > beam && y + by < row * 16 + 16 && y + by + bh > row * 16, got = nes.ram[at('TMARK')]; tests++; fires += +hit;
    assert.equal(got, +hit, `${t}, picture ${i}, at ${x},${y}, trap ${col},${row} ${right ? 'right' : 'left'} beam ${width}: fires ${got}`);
  }
});
console.log(`ok   ${tests} boxes before an arrow trap, ${fires} of them in its beam`);
