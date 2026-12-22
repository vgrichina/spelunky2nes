#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const createNes = require('../nes');
const {initializeRam}=require('./ram-init');
const { encodePng } = require('../../tools/png');
const root = path.resolve(__dirname, '../..');
const dir = path.join(root, 'build/engine/forth');
const font = fs.readFileSync(path.join(root, 'forth/chr/font.chr'));

function boot(name, fast) {
  let output = '';
  const keys = [...Buffer.from(': DOUBLE DUP + ;\r21 DOUBLE .\rDEPTH .\r')];
  const nes = createNes(fs.readFileSync(path.join(dir, name + '.nes')), {
    fast, onKeys: () => keys.shift() || 0,
    writes: [0x401e], onWrite: (a, b) => { output += String.fromCharCode(b); }
  });
  initializeRam(nes);
  for (let i = 0; i < 100; i++) nes.frame();
  assert.equal(nes.warnings.size, 0);
  assert.equal(Buffer.from(nes.vram.subarray(14 * 32 + 10, 14 * 32 + 21)).toString(), 'HELLO WORLD');
  if (name === 'repl') {
    assert.match(output, /NES Forth/);
    assert.match(output, /42 /);
    assert.equal(keys.length, 0);
    assert.match(output, /DEPTH \. 0 /);
  }
  if (!fast) {
    let pixels = 0;
    for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
      const tile = nes.vram[(y >> 3) * 32 + (x >> 3)];
      const off = tile * 16 + (y & 7);
      const color = ((font[off] | font[off + 8]) >> (7 - (x & 7))) & 1 ? 0x30 : 0x0f;
      assert.equal(nes.screen[y * 256 + x], color, name + ' pixel ' + x + ',' + y);
      pixels += color === 0x30;
    }
    assert(pixels > 50);
    const rgba = Buffer.alloc(256 * 240 * 4);
    nes.screen.forEach((v, i) => rgba.writeUInt32BE((createNes.PALETTE[v] * 256 + 255) >>> 0, i * 4));
    fs.writeFileSync(path.join(dir, name + '.png'), encodePng({w: 256, h: 240, data: rgba}));
  }
  return { nes, output };
}
for (const name of ['hello', 'repl']) {
  const full = boot(name, false), fast = boot(name, true);
  assert.deepEqual(full.nes.ram, fast.nes.ram);
  assert.deepEqual(full.nes.prgRam, fast.nes.prgRam);
  assert.equal(full.nes.cycles, fast.nes.cycles);
  assert.equal(full.output, fast.output);
  console.log(name + ': 61,440 pixels match; 100 frames, fast/full identical; ' + JSON.stringify(full.output));
}
