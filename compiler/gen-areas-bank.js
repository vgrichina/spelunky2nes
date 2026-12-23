#!/usr/bin/env node
'use strict';
// node compiler/gen-areas-bank.js dir BANK:build:ENTRY ...
// The builds of forth/gen-areas.sh become 8 KB banks, each entered through a jump at DFFD; bank 32 has the
// game's door at DFFA as well. gen-areas.bin holds banks 32-39 (a bank not made yet is zeros);
// gen-areas-data.bin is the data file for nes.js of the test ROM.
const fs = require('fs'), path = require('path'), [dir, ...parts] = process.argv.slice(2), K8 = 0x2000;
const out = Buffer.alloc(8 * K8);
for (const part of parts) {
  const [number, name, entry] = part.split(':'), stem = path.join(dir, name);
  const code = fs.readFileSync(stem + '.bank'), sym = fs.readFileSync(stem + '.sym', 'latin1'), bank = out.subarray((number - 32) * K8, (number - 31) * K8);
  if (code.length > K8 - 6) throw Error(`${name}: ${code.length} bytes, over 8 KB`);
  code.copy(bank);
  for (const [word, where] of [[entry, 0x1FFD], ...number === '32' ? [['DOOR', 0x1FFA]] : []]) {
    const at = parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)?.[1], 16);
    if (!(at >= 0xC000 && at < 0xE000)) throw Error(word + ' is not in the bank');
    bank.set([0x4C, at & 255, at >> 8], where);
  }
  console.log(`bank ${number}, ${name}: ${code.length} of ${K8 - 6} bytes`);
}
fs.writeFileSync(path.join(dir, 'gen-areas.bin'), out);
fs.writeFileSync(path.join(dir, 'gen-areas-data.bin'), Buffer.concat([Buffer.alloc(29 * K8), out]));   // bank n is at (n - 3) * 8 KB
