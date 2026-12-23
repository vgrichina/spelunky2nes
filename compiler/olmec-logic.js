#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Olmec's logic, PRG bank 88: forth/forth/olmec.fth, build: forth/olmec.sh.
//   olmec-logic.js tables out.fth looks.json   tables as CODE words of .byte lines, and constants; looks.json: build/art/olmec
//   olmec-logic.js pack in.bank in.sym out     the 8 KB of the bank, with the only door at its end, DFFD
const fs = require('fs');
const { kinds, KIND, kindLiquid, flags } = require('./kinds'), { THING } = require('./things');
const COLS = 42, ROWS = 55, MAP = 0xA000;                     // PRG-RAM bank 2 as this code sees it
const [, , job, ...files] = process.argv;

function tables(file, looksFile) {
  const looks = JSON.parse(fs.readFileSync(looksFile)), out = ['HEX'];
  const look = name => { if (!looks[name]) throw Error('no look ' + name); return looks[name]; };
  const constant = (name, n) => out.push(`${n.toString(16).toUpperCase()} CONSTANT ${name}`);
  const table = (name, values) => {
    const v = Array.from(values, n => { if (!Number.isInteger(n) || n < -128 || n > 255) throw Error(`${name}: ${n}`); return n & 255; });
    out.push(`CODE ${name}`);
    for (let i = 0; i < v.length; i += 16) out.push('  .byte ' + v.slice(i, i + 16).join(' '));
    out.push('END-CODE');
  };
  constant('OLK_EXIT', KIND.exit); constant('OLK_BORDER', KIND.border); constant('OLK_SPIKES', KIND.spikes);
  constant('OLL_EXIT', look('sExit')); constant('OLL_BLOCK', look('sTemple')); constant('OLL_GOLD', look('sTempleGold')); constant('OLL_GOLDBIG', look('sTempleGoldBig'));

  // the map
  const rows = Array.from({ length: ROWS }, (_, r) => MAP + r * COLS);
  table('OLROWL', rows.map(a => a & 255)); table('OLROWH', rows.map(a => a >> 8));
  table('OLSOLID', kinds.map(k => k.flags & flags.solid ? 1 : 0)); table('OLBREAKS', kinds.map(k => k.flags & flags.breakable ? 1 : 0));
  table('OLLIQ', kinds.map((k, i) => kindLiquid[i] === 2 ? k.name === 'lava' ? 0x80 : 1 : 0));      // bit 7: from its first line on
  table('OLSIXTEEN', [0, 16, 32, 48]); table('OLBITS', [1, 2, 4, 8, 16, 32, 64, 128]);
  table('OLBEHIND', ['0_0', '1_0', '0_1', '1_1'].map(n => look('bgTemple_' + n)));                  // column, row: even or odd

  // whole pixels of a speed, as in compiler/mobs-tables.js
  const odds = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43], period = f => Math.round(256 / f);
  const periods = [...new Set(Array.from({ length: 255 }, (_, i) => period(i + 1)))].sort((a, b) => a - b);
  const factors = periods.map(p => {
    const two = p & -p, odd = p / two;
    if (odd === 1) return [two - 1, 255, 255];
    if (odds.includes(odd)) return [two - 1, odds.indexOf(odd), 255];
    const a = odds.find(q => odd % q === 0 && odds.includes(odd / q));
    if (!a || a === odd / a) throw Error('period ' + p);
    return [two - 1, odds.indexOf(a), odds.indexOf(odd / a)];
  });
  table('OLCLASS', [0, ...Array.from({ length: 255 }, (_, i) => periods.indexOf(period(i + 1)))]);
  table('OLCMASK', factors.map(f => f[0])); table('OLCODD', factors.map(f => f[1])); table('OLCODD2', factors.map(f => f[2]));
  table('OLODDM', odds.map(q => q - 1));

  // the hero's box by what he does: HERO in reference/area-jungle.js. 0 stands or looks up, 1 anything else, 2 ducks or lies stunned
  const HERO = [[-6, -8, 12, 16], [-7, -8, 14, 16], [-7, -1, 15, 9]];
  table('OLHBX', HERO.map(b => b[0] + b[2] - 1)); table('OLHBW', HERO.map(b => b[2] - 2)); table('OLHBY', HERO.map(b => b[1] + b[3] - 1)); table('OLHBH', HERO.map(b => b[3] - 2));
  table('OLKINDS', [THING.bat, 0xE0, THING.snake, THING.frog, THING.fireFrog]);                     // $E0: a spider that has come down, MT_SPIDER
  constant('OLT_HAWKW', THING.hawkmanWorship); constant('OLT_HAWK', THING.hawkman); constant('OLT_CAVEW', THING.cavemanWorship); constant('OLT_CAVE', THING.caveman);
  fs.writeFileSync(file, out.join('\n') + '\nDECIMAL\n');
}

function pack(bankFile, symFile, outFile) {
  const code = fs.readFileSync(bankFile), at = parseInt(/^([0-9A-F]{4}) OLDOOR$/m.exec(fs.readFileSync(symFile, 'latin1'))[1], 16);
  if (code.length > 0x1FFD) throw Error(`Olmec: ${code.length} bytes, over 8 KB`);
  if (at < 0xC000 || at >= 0xE000) throw Error('OLDOOR is not in the bank');
  const bank = Buffer.alloc(0x2000); code.copy(bank); bank.set([0x4C, at & 255, at >> 8], 0x1FFD);
  fs.writeFileSync(outFile, bank);
  console.log(`Olmec: ${code.length} of ${0x1FFD} bytes in bank 88`);
}
if (job === 'tables') tables(...files); else if (job === 'pack') pack(...files); else throw Error('tables or pack');
