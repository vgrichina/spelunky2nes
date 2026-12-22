#!/usr/bin/env node
'use strict';
// node compiler/mobs-tables.js out.fth: the tables of forth/forth/mobs.fth, as CODE words of .byte lines.
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
//
// A creature looks at 4x4 cells of the map: columns c-1 .. c+2 and rows r-1 .. r+2, where (c, r) holds its origin.
// MW0 = rows r-1 (high half) and r, MW1 = rows r+1 and r+2; in each half bit 3 is column c-1, bit 0 is c+2.
// All questions about walls are then an AND with a mask from these tables. They are indexed by place in the cell
// (0-15) + 16 * box, for x or for y.
const fs = require('fs');
const { kinds } = require('./kinds'), { THING } = require('./things');
const COLS = 42, ROWS = 55;
// [x offset, y offset, width, height] from reference/creatures.js; the number is the box's place here
const BOXES = [[2, 0, 12, 16], [2, 2, 12, 12], [1, 5, 14, 11]];
const TOUCH = [...BOXES, [4, 0, 8, 12]];   // the hanging spider does not move
const out = [], sizes = [];
const table = (name, values) => {
  const v = Array.from(values, n => { if (!Number.isInteger(n) || n < -128 || n > 255) throw Error(name + ': ' + n); return n & 255; });
  out.push(`CODE ${name}`);
  for (let i = 0; i < v.length; i += 16) out.push('  .byte ' + v.slice(i, i + 16).join(' '));
  out.push('END-CODE');
  sizes.push(v.length);
};
const col = k => k < -1 || k > 2 ? 0 : (8 >> k + 1) * 0x11;                       // in both halves
const row = k => k < -1 || k > 2 ? 0 : [0xF000, 0x0F00, 0x00F0, 0x000F][k + 1];   // MW0 is the high byte
const span = (f, a, n) => { let m = 0; for (let k = a >> 4; k <= a + n - 1 >> 4; k++) m |= f(k); return m; };
const each = f => BOXES.flatMap(b => Array.from({ length: 16 }, (_, i) => f(i, ...b)));
const both = (name, f) => { table(name + '0', each((...a) => f(...a) >> 8)); table(name + '1', each((...a) => f(...a) & 255)); };

table('MCM', each((i, x, y, w) => span(col, i + x, w)));                          // columns of the body
table('MLM', each((i, x) => col(i + x - 1 >> 4)));                                // column left of it, and the next
table('MLN', each((i, x) => col((i + x - 1 >> 4) - 1)));
table('MDL', each((i, x) => (i + x - 1 & 15) + 1));                               // free pixels before that next one
table('MRM', each((i, x, y, w) => col(i + x + w >> 4)));                          // the same to the right
table('MRN', each((i, x, y, w) => col((i + x + w >> 4) + 1)));
table('MDR', each((i, x, y, w) => 16 - (i + x + w & 15)));
both('MRB', (i, x, y, w, h) => span(row, i + y, h));                              // rows of the body
both('MRU', (i, x, y) => row(i + y - 1 >> 4));                                    // row above; the next is in MW0
table('MRV', each((i, x, y) => row((i + y - 1 >> 4) - 1) >> 8));
table('MDU', each((i, x, y) => (i + y - 1 & 15) + 1));
both('MRD', (i, x, y, w, h) => row(i + y + h >> 4));                              // row below; the next is in MW1
table('MRE', each((i, x, y, w, h) => row((i + y + h >> 4) + 1) & 255));
table('MDD', each((i, x, y, w, h) => 16 - (i + y + h & 15)));
each((i, x, y, w, h) => { if (row((i + y - 1 >> 4) - 1) & 255 || row((i + y + h >> 4) + 1) & 0xFF00) throw Error('a row in the wrong byte'); });

// the boxes themselves, for the slow way
['MBX', 'MBY', 'MBW', 'MBH'].forEach((n, k) => table(n, BOXES.map(b => b[k])));

// contact with the hero, see MTOUCH
table('MTX', TOUCH.map(b => b[0] + 1));
table('MTW', TOUCH.map(b => b[2] - 1));
table('MTY', TOUCH.map(b => 7 - b[1]));
table('MTH', TOUCH.map(b => b[3] + 7));

// Whole pixels of a speed (reference/hero.js clockPixels): the period of a fraction as a power of two times one or two of
// the odd numbers that hero.fth counts in H_PHASES. 255 = none.
const periods = [...new Set(Array.from({ length: 255 }, (_, i) => Math.round(256 / (i + 1))))].sort((a, b) => a - b);
const odds = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];                                // order of H_PERIOD, reference/hero-tables.js
const factors = periods.map(p => {
  const two = p & -p, odd = p / two;
  if (odd === 1) return [two - 1, 255, 255];
  if (odds.includes(odd)) return [two - 1, odds.indexOf(odd), 255];
  const a = odds.find(q => odd % q === 0 && odds.includes(odd / q));
  if (!a || a === odd / a) throw Error('period ' + p);
  return [two - 1, odds.indexOf(a), odds.indexOf(odd / a)];
});
table('MCLASS', [0, ...Array.from({ length: 255 }, (_, i) => periods.indexOf(Math.round(256 / (i + 1))))]);
table('MCMASK', factors.map(f => f[0]));
table('MCODD', factors.map(f => f[1]));
table('MCODD2', factors.map(f => f[2]));

// map
table('MROWLO', Array.from({ length: ROWS }, (_, r) => 0x6000 + r * COLS - COLS - 1 & 255));
table('MROWHI', Array.from({ length: ROWS }, (_, r) => 0x6000 + r * COLS - COLS - 1 >> 8));
for (let b = 0; b < 8; b++) table('MS' + b, kinds.map(k => k.flags & 1 ? 1 << b : 0));   // solid kinds, as bit b
table('MLETHAL', kinds.map(k => k.flags & 16));
table('MBIT', [1, 2, 4, 8, 16, 32, 64, 128]);

// direction() of reference/creatures.js: 17 steps to 45 degrees. MAL, MAH = 65536 / larger distance, rounded up. The step
// MOCT[(smaller * that) >> 8] is right or one too high; it is right if smaller * 256 >= MAT[step] * larger. Every pair is tried here.
const octant = Uint8Array.from({ length: 257 }, (_, i) => Math.round(Math.atan(i / 256) * 64 / Math.PI));
const recip = Array.from({ length: 160 }, (_, max) => max < 2 ? 0 : Math.ceil(65536 / max));
const least = Array.from({ length: 17 }, (_, i) => octant.indexOf(i));
for (let max = 1; max < 160; max++) for (let n = 0; n < max; n++) {
  let i = octant[n * recip[max] >> 8];
  if (n * 256 < least[i] * max) i--;
  if (i !== octant[Math.floor(n * 256 / max)]) throw Error('direction ' + n + '/' + max);
}
table('MAL', recip.map(r => r & 255));
table('MAH', recip.map(r => r >> 8));
table('MAT', least);
table('MOCT', octant.subarray(0, 256));
const unit = f => Array.from({ length: 17 }, (_, i) => Math.round(256 * f(i * Math.PI / 64)));
for (const [name, f] of [['MUX', Math.cos], ['MUY', Math.sin]]) { table(name + 'L', unit(f).map(v => v & 255)); table(name + 'H', unit(f).map(v => v >> 8)); }

const consts = { MT_SNAKE: THING.snake, MT_BAT: THING.bat, MT_HANG: THING.spiderHang };
fs.writeFileSync(process.argv[2], ['\\ made by compiler/mobs-tables.js', 'DECIMAL', ...Object.entries(consts).map(([n, v]) => `${v} CONSTANT ${n}`), ...out].join('\n') + '\n');
console.log(`mobs tables: ${sizes.length} tables, ${sizes.reduce((a, b) => a + b)} bytes`);
