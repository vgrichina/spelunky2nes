#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// The calls out of the creature banks that compiler/area-beasts.js leads to the game's code: in the test ROMs they go to forth/forth/mobs-test-touch.fth.
// calls(n, bank, sym, test): bank = 8 KB of PRG bank n, sym = its symbols, test = those of the ROM's fixed side.
const CALLS = { 15: { MCONTACT: 'MT_TOUCH' }, 16: { CCONTACT: 'MT_TOUCH' }, 17: { MGCONTACT: 'MT_TOUCH', CCONTACT: 'MT_TOUCH' },
  23: { MKCONTACT: 'MT_TOUCH', MCV_BLOW: 'MT_CAVE_BLOW', 0x1FE8: 'MT_KEEPER_SIDE' } };
const at = (sym, word) => { const m = new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym); return m && parseInt(m[1], 16); };
function calls(n, bank, sym, test) {
  for (const [from, to] of Object.entries(CALLS[n] ?? {})) {
    const place = /^\d+$/.test(from) ? Number(from) : at(sym, from) - 0xC000, target = at(test, to);
    if (!/^\d+$/.test(from) && at(sym, from) === null) { if (from === 'CCONTACT' && n === 17) continue; throw Error(`no ${from} in bank ${n}`); }
    if (target === null) throw Error(`the test ROM has no ${to}`);
    const was = bank.subarray(place, place + 3).toString('hex'); if (!['600000', '186000', '000000'].includes(was)) throw Error(`${from} is in use in bank ${n}: ${was}`);
    bank.set([0x4C, target & 255, target >> 8], place);
  }
}
module.exports = { calls };
