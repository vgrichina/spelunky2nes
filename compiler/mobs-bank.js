#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node compiler/mobs-bank.js dir: the banks that cross.js --load made in dir/load get the names that the other scripts and tests know,
// dir/mobs-15.bin and dir/mobs.sym and so on. dir/mobs-data.bin is the data file of the test ROM: what WAKE-OBJECTS reads of bank 2, and the banks.
const fs = require('fs'), path = require('path'), dir = process.argv[2], K8 = 0x2000;
const { kindFlags } = require('./kinds').romKinds(), { things } = require('./things').romThings();
const NAMES = { 15: 'mobs', 16: 'mobs-big', 17: 'mobs-giant', 23: 'mobs-shop', 24: 'mobs-boulder' };
for (const [number, name] of Object.entries(NAMES)) {
  const from = path.join(dir, 'load', 'bank-' + number), bank = fs.readFileSync(from + '.bin'), sym = fs.readFileSync(from + '.sym', 'latin1');
  if (/ MTABLES$/m.test(sym) && !/^C002 MTABLES$/m.test(sym)) throw Error('MTABLES is not at C002, see mobs-tables.js');
  const place = word => { const at = parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)[1], 16); return [at & 255, at >> 8]; };
  if (number === '23' && !/^.{4} MCV_BLOW$/m.test(sym)) {   // in the test ROMs, where nothing is joined: what forks() of compiler/area-beasts.js puts there
    bank.set([0x20, ...place('MBOXES'), 0x4C, ...place('MFIND_LADY')], 0x1FB8);   // GB_BULLET: a keeper's bullet, there is no other
    bank.set([0x60], 0x1FE1);                                                     // FX_IMPACT: only a picture
  }
  fs.writeFileSync(path.join(dir, `mobs-${number}.bin`), bank);
  fs.copyFileSync(from + '.sym', path.join(dir, name + '.sym'));
  fs.copyFileSync(from + '.bank', path.join(dir, name + '.bank'));
}

const level = Buffer.alloc(K8);   // what WAKE-OBJECTS reads of bank 2, CONTRACTS.md
level.set(kindFlags, 0x540);
const category = { creature: 2 };
things.forEach((t, i) => { if (t.object) { level[0x1400 + i] = t.dx; level[0x1500 + i] = t.dy; level[0x1600 + i] = category[t.category] || 0; } });
fs.writeFileSync(path.join(dir, 'mobs-data.bin'), Buffer.concat([level, Buffer.alloc(11 * K8), ...[15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(n => path.join(dir, `mobs-${n}.bin`)).map(f => fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(K8))]));   // banks 2, 4 .. 14, 15 .. 24
