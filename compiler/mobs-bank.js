#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node compiler/mobs-bank.js dir [16]: dir/mobs.bank from cross.js becomes the 8 KB of PRG bank 15, dir/mobs-15.bin, or
// mobs-big.bank that of bank 16, with jumps at the end, see forth/forth/mobs-call.fth. Then dir/mobs-data.bin is the data
// file of the test ROM: what WAKE-OBJECTS reads of bank 2, and the banks 15 and, if it is there, 16.
const fs = require('fs'), path = require('path'), dir = process.argv[2], K8 = 0x2000;
const { kindFlags } = require('./kinds').romKinds(), { things } = require('./things').romThings();
const number = Number(process.argv[3] || 15), name = { 15: 'mobs', 16: 'mobs-big', 17: 'mobs-giant', 23: 'mobs-shop', 24: 'mobs-boulder' }[number];
const code = fs.readFileSync(path.join(dir, name + '.bank')), sym = fs.readFileSync(path.join(dir, name + '.sym'), 'latin1');
const JUMPS = {
  15: [['MCHANGED', 0x1FEB], ['MSTOMP', 0x1FEE], ['MHURT', 0x1FF1], ['MOBS_NEW', 0x1FF4], ['MOBS_STEP', 0x1FF7, 3], ['MOBS_INIT', 0x1FFA], ['MOBS_STEP', 0x1FFD]],
  16: [['TRAPS_INIT', 0x1FF7], ['TRAPS_STEP', 0x1FFA], ['MOBS_ONE', 0x1FFD]],
  17: [...(/^.{4} MGIANT_MEETS$/m.test(sym) ? [['MGIANT_MEETS', 0x1FF4]] : []), ...(/^.{4} MGHOST_MEETS$/m.test(sym) ? [['MGHOST_MEETS', 0x1FF7]] : []), ['MOBS_MAKE', 0x1FFA], ['MOBS_ONE', 0x1FFD]],
  23: [['MKTOUCH', 0x1FB5], ['MANGER', 0x1FF1], ['MBODIES', 0x1FF4], ['MOBS_HIT', 0x1FF7], ['MOBS_FIND', 0x1FFA], ['MOBS_ONE', 0x1FFD]],
  24: [...(/^.{4} MANGER$/m.test(sym) ? [['MANGER', 0x1FEE]] : []), ['MGHOST_HIT', 0x1FF1], ['MKCONTACT_LOAD', 0x1FF4], ['BOULDER_MOVE', 0x1FF7], ['BOULDER_BIRTH', 0x1FFA], ['MOBS_ONE', 0x1FFD]] }[number];
const shopPayout = /^.{4} MCV_BLOW$/m.test(sym);   // the production bank also gets the cold keeper payout stub
const STUBS = { 16: 0x1FF0, 23: shopPayout ? 0x1FAC : 0x1FB5 }, room = STUBS[number] ?? JUMPS[0][1];   // forks() of compiler/area-beasts.js writes from here on when the game is joined
if (code.length > room) throw Error(`${name}: ${code.length} bytes, ${code.length - room} more than the ${room} before the ${STUBS[number] ? 'stubs of compiler/area-beasts.js' : 'doors'} in bank ${number}`);
if (/ MTABLES$/m.test(sym) && !/^C002 MTABLES$/m.test(sym)) throw Error('MTABLES is not at C002, see mobs-tables.js');
const bank = Buffer.alloc(K8);
code.copy(bank);
for (const [word, where, more = 0] of JUMPS) {
  const at = more + parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)[1], 16);
  if (at < 0xC000 || at >= 0xE000) throw Error(word + ' is not in the bank');
  bank.set([0x4C, at & 255, at >> 8], where);
}
if (number === 23 && !shopPayout) {   // in the test ROMs, where nothing is joined: what forks() of compiler/area-beasts.js puts there
  const place = word => { const at = parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)[1], 16); return [at & 255, at >> 8]; };
  bank.set([0x20, ...place('MBOXES'), 0x4C, ...place('MFIND_LADY')], 0x1FB8);   // GB_BULLET: a keeper's bullet, there is no other
  bank.set([0x60], 0x1FE1);                                                     // FX_IMPACT: only a picture
}
fs.writeFileSync(path.join(dir, `mobs-${number}.bin`), bank);

const level = Buffer.alloc(K8);   // what WAKE-OBJECTS reads of bank 2, CONTRACTS.md
level.set(kindFlags, 0x540);
const category = { creature: 2 };
things.forEach((t, i) => { if (t.object) { level[0x1400 + i] = t.dx; level[0x1500 + i] = t.dy; level[0x1600 + i] = category[t.category] || 0; } });
fs.writeFileSync(path.join(dir, 'mobs-data.bin'), Buffer.concat([level, Buffer.alloc(11 * K8), ...[15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(n => path.join(dir, `mobs-${n}.bin`)).map(f => fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(K8))]));   // banks 2, 4 .. 14, 15 .. 24
console.log(`${name}: ${code.length} of ${room} bytes in bank ${number}`);
