#!/usr/bin/env node
'use strict';
// node compiler/gen-bank.js dir: the two builds of forth/gen.sh become 8 KB banks with jumps to their entries at the end:
//   gen-a.bank: ROM bank 9, DFFA phase 1 and DFFD phase 3.   gen-b.bank: ROM bank 10, DFFD phase 2.
// gen-banks.bin holds both; gen-data.bin is the data file for nes.js of the test ROM.
const fs = require('fs'), path = require('path'), dir = process.argv[2], K8 = 0x2000;
const banks = [['gen-a', [['PHASE1', 0x1FFA], ['PHASE3', 0x1FFD]]], ['gen-b', [['PHASE2', 0x1FFD]]]].map(([name, entries]) => {
  const stem = path.join(dir, name), code = fs.readFileSync(stem + '.bank'), sym = fs.readFileSync(stem + '.sym', 'latin1');
  if (code.length > K8 - 6) throw Error(`${name}: ${code.length} bytes, over 8 KB`);
  const bank = Buffer.alloc(K8);
  code.copy(bank);
  for (const [word, where] of entries) {
    const at = parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)[1], 16);
    if (at < 0xC000 || at >= 0xE000) throw Error(word + ' is not in the bank');
    bank.set([0x4C, at & 255, at >> 8], where);
  }
  console.log(`${name}: ${code.length} of ${K8 - 6} bytes`);
  return bank;
});
fs.writeFileSync(path.join(dir, 'gen-banks.bin'), Buffer.concat(banks));
fs.writeFileSync(path.join(dir, 'gen-data.bin'), Buffer.concat([Buffer.alloc(6 * K8), ...banks]));   // banks 2, 4 .. 8 empty
