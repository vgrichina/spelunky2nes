#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node compiler/mobs-bank.js dir: dir/mobs.bank from cross.js becomes the 8 KB of PRG bank 15, dir/mobs-15.bin, with jumps
// to MOBS_INIT at DFFA and MOBS_STEP at DFFD. dir/mobs-data.bin is the data file of the test ROM.
const fs = require('fs'), path = require('path'), dir = process.argv[2], K8 = 0x2000;
const { kindFlags } = require('./kinds'), { things } = require('./things');
const code = fs.readFileSync(path.join(dir, 'mobs.bank')), sym = fs.readFileSync(path.join(dir, 'mobs.sym'), 'latin1');
const JUMPS = [['MOBS_INIT', 0x1FFA], ['MOBS_STEP', 0x1FFD]];
if (code.length > JUMPS[0][1]) throw Error(`mobs: ${code.length} bytes, over 8 KB`);
const bank = Buffer.alloc(K8);
code.copy(bank);
for (const [word, where] of JUMPS) {
  const at = parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)[1], 16);
  if (at < 0xC000 || at >= 0xE000) throw Error(word + ' is not in the bank');
  bank.set([0x4C, at & 255, at >> 8], where);
}
fs.writeFileSync(path.join(dir, 'mobs-15.bin'), bank);

const level = Buffer.alloc(K8);   // what WAKE-OBJECTS reads of bank 2, CONTRACTS.md
level.set(kindFlags, 0x540);
const category = { creature: 2 };
things.forEach((t, i) => { if (t.object) { level[0x1400 + i] = t.dx; level[0x1500 + i] = t.dy; level[0x1600 + i] = category[t.category] || 0; } });
fs.writeFileSync(path.join(dir, 'mobs-data.bin'), Buffer.concat([level, Buffer.alloc(11 * K8), bank]));   // banks 2, 4 .. 14, 15
console.log(`mobs: ${code.length} of ${JUMPS[0][1]} bytes in bank 15`);
