#!/usr/bin/env node
'use strict';
// node compiler/mobs-tables.js out.fth [15, 16, 17, 23 or 24, the bank]: the tables of forth/forth/mobs.fth, as CODE words of .byte lines.
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
//
// A creature looks at 4x4 cells of the map: columns c-1 .. c+2 and rows r-1 .. r+2, where (c, r) holds its origin.
// MW0 = rows r-1 (high half) and r, MW1 = rows r+1 and r+2; in each half bit 3 is column c-1, bit 0 is c+2.
// All questions about walls are then an AND with a mask from these tables. They are indexed by place in the cell
// (0-15) + 16 * box, for x or for y.
const fs = require('fs'), path = require('path');
const { kinds, KIND, kindFlags } = require('./kinds').romKinds(), { THING } = require('./things').romThings();
const COLS = 42, ROWS = 55;
// [x offset, y offset, width, height] from reference/creatures.js; the number is the box's place here
const BANK = Number(process.argv[3] || 15), BIG = BANK === 16;
const human = [2, 0, 12, 16], damsel = [-4, -4, 8, 12], webBall = [-4, -4, 8, 8], bullet = [-1, -1, 2, 2];
const BOXES = {
  15: [human, [2, 2, 12, 12], [1, 5, 14, 11]],      // snake, bat, spider
  16: [human, [0, 0, 16, 16], [0, 6, 4, 4]],        // caveman and skeleton, false bones, sight
  17: [[2, 0, 28, 16], damsel, webBall],            // giant spider, seen from 16 below its origin
  23: [human, bullet], 24: [human] }[BANK];                      // shopkeeper
const TOUCH = [...BOXES, ...{ 15: [[4, 0, 8, 12]], 16: [], 17: [[0, 0, 32, 16], [4, 0, 8, 16]], 23: [], 24: [] }[BANK]];   // those that do not move by MMOVE: hanging spiders, ghost
const WIDE = BANK > 16;                             // wide or fast ones: they look further for blocks off the grid, and for the hero
const out = [], sizes = [], made = [];
const table = (name, values) => {
  const v = Array.from(values, n => { if (!Number.isInteger(n) || n < -128 || n > 255) throw Error(name + ': ' + n); return n & 255; });
  made.push([name, v]);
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

// the edges of the boxes against blocks off the grid, see MCLIPX
for (const [name, f] of Object.entries({
  MKB: (x, y, w, h) => y + h - 1, MKH: (x, y, w, h) => h + 15, MKR: (x, y, w) => x + w, MKL: x => x - 16,
  MKC: (x, y, w) => x + w - 1, MKW: (x, y, w) => w + 15, MKD: (x, y, w, h) => y + h, MKU: (x, y) => y - 16 })) table(name, BOXES.map(b => f(...b)));

// contact with the hero, see MTOUCH
table('MTX', TOUCH.map(b => b[0] + 1));
table('MTW', TOUCH.map(b => b[2] - 1));
table('MTY', TOUCH.map(b => 7 - b[1]));
table('MTH', TOUCH.map(b => b[3] + 7));
if (WIDE) {   // the gaps between the box and that of the hero, see MGAPS
  table('MGR', TOUCH.map(b => b[0] + b[2] - 1)); table('MGL', TOUCH.map(b => b[0] + 1));
  table('MGB', TOUCH.map(b => b[1] + b[3] - 1)); table('MGT', TOUCH.map(b => b[1] - 7));
}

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
table('MSOLID', kinds.map(k => k.flags & 1 ? 255 : 0));
table('MLETHAL', kinds.map(k => k.flags & 16));
table('MSIXTEEN', [0, 16, 32, 48]);
table('MBIT', [1, 2, 4, 8, 16, 32, 64, 128]);

if (BIG || BANK === 23) {   // boxes by type: 0-31, then E0-E7. For the traps, width - 1 = 0: does not count
  const specs = [
    [THING.snake, 2, 0, 12, 16], [THING.bat, 2, 2, 12, 12], [THING.spiderHang, 4, 0, 8, 12], [THING.giantSpiderHang, 0, 0, 32, 16],
    [THING.caveman, 2, 0, 12, 16], [THING.scarab, 4, 4, 8, 8], [THING.shopkeeper, 2, 0, 12, 16], [THING.fakeBones, 0, 0, 16, 16],
    [32, 1, 5, 14, 11], [33, 2, 16, 28, 16], [34, 2, 0, 12, 16], [35, 4, 0, 8, 16],
    [THING.damsel, -4, -4, 8, 12], [37, -4, -4, 8, 8], [38, -1, -1, 2, 2]];
  const by = Array.from({ length: 40 }, (_, i) => specs.find(s => s[0] === i) || [i, 0, 0, 1, 1]);
  if (BANK === 23) {
    table('FX', by.map(([, x]) => 4 - x)); table('FY', by.map(([, x, y]) => 16 - y));
    table('FW', by.map(([, x, y, w]) => w - 1)); table('FH', by.map(([, x, y, w, h]) => h - 1));
  } else {
  table('MBR', by.map(([, x, y, w]) => x + w - 1));
  table('MBW', by.map(([, x, y, w]) => w - 1));
  table('MBT', by.map(([, x, y]) => y + 4));   // from 4 above the origin
  table('MBH', by.map(([, x, y, w, h]) => h - 1));
  }
}

if (BANK === 15 || BANK === 17) {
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
if (BANK === 15) {
  table('MAL', recip.map(r => r & 255));
  table('MAH', recip.map(r => r >> 8));
  table('MAT', least);
}
table('MOCT', octant.subarray(0, 256));
const unit = f => Array.from({ length: 17 }, (_, i) => Math.round(256 * f(i * Math.PI / 64)));
for (const [name, f] of [['MUX', Math.cos], ['MUY', Math.sin]]) { table(name + 'L', unit(f).map(v => v & 255)); table(name + 'H', unit(f).map(v => v >> 8)); }
}

if (BANK === 24) {   // the boulder asks for single cells
  table('RKKIND', Array.from({ length: 256 }, (_, k) => kindFlags[k] || 0));
  table('RKROWL', Array.from({ length: ROWS }, (_, r) => 0x6000 + r * COLS & 255)); table('RKROWH', Array.from({ length: ROWS }, (_, r) => 0x6000 + r * COLS >> 8));
}
// MLEAST, MMOST: how far MMOVE goes to the left or up and to the right in one piece. The cells that a creature knows begin 16 before that of its place,
// a box in bank 17 begins 4 before it; and MNEAR lists blocks off the grid only MNXLO - 16 to the left and MNXW - MNXLO - 15 to the right
const consts = { MLEAST: BANK === 16 || BANK === 17 ? 244 : 241, MMOST: BANK === 16 ? 12 : 16, MNYHI: 27, MNXLO: WIDE ? 36 : BANK > 15 ? 28 : 25, MNXW: WIDE ? 82 : BANK > 15 ? 56 : 45,   // 16: a caveman that a bullet hit flies 10 a step
  M_BOXRIGHT: 5, MROUGH: WIDE ? 96 : 64, MT_GIANTHANG: THING.giantSpiderHang, MT_SHOPKEEPER: THING.shopkeeper, MT_DAMSEL: THING.damsel, MT_GOLDIDOL: THING.goldIdol,
  MT_EMERALD: THING.emeraldBig, MT_SAPPHIRE: THING.sapphireBig, MT_RUBY: THING.rubyBig, MT_EMERALD2: THING.emeraldBigCenter, MT_SAPPHIRE2: THING.sapphireBigCenter, MT_RUBY2: THING.rubyBigCenter,
  MT_DIAMOND: 0xF2, MT_PASTE: THING.paste, MT_NUGGET: THING.goldNugget, MT_SHOTGUN: THING.shotgun, K_WEB: KIND.web,
  MT_SNAKE: THING.snake, MT_BAT: THING.bat, MT_HANG: THING.spiderHang, MT_CAVEMAN: THING.caveman, MT_BONES: THING.fakeBones, MT_SKULL: THING.skull,
  K_ARROWLEFT: KIND.arrowLeft, K_ARROWRIGHT: KIND.arrowRight };
const FILES = !process.argv[3] ? null : { 15: ['', '-common', '-loop'], 16: ['', '-common', '-loop', '-big', '-traps'], 17: ['', '-common', '-loop', '-big', '-drop', '-giant'], 23: ['', '-common', '-loop', '-big', '-drop', '-shop'] }[BANK];   // -loop: names that only a rule of mobs.fth uses are found there
if (FILES) {   // These banks are nearly full: here the tables share bytes, one word MTABLES at the start of the bank, and the names are addresses in it
  const text = FILES.map(n => fs.readFileSync(path.join(__dirname, `../forth/forth/mobs${n}.fth`), 'latin1')).join('\n');
  const used = made.filter(([n]) => new RegExp(`\\b${n}\\b`).test(text));
  let parts = used.map(([, v]) => String.fromCharCode(...v)).sort((a, b) => b.length - a.length);
  parts = parts.filter((p, i) => !parts.slice(0, i).some(q => q.includes(p)));
  for (;;) {                                        // join the two with the longest common end and start
    let best = [0];
    parts.forEach((a, i) => parts.forEach((b, j) => { if (i !== j) for (let k = Math.min(a.length, b.length) - 1; k > best[0]; k--) if (a.endsWith(b.slice(0, k))) { best = [k, i, j]; break; } }));
    if (!best[0]) break;
    const [k, i, j] = best, both = parts[i] + parts[j].slice(k);
    parts = [...parts.filter((_, n) => n !== i && n !== j), both];
  }
  const all = parts.join(''), bytes = Array.from(all, c => c.charCodeAt(0)), was = sizes.reduce((a, b) => a + b, 0);
  if (BANK === 23) fs.writeFileSync(path.join(path.dirname(process.argv[2]), 'mobs-boxes.fth'), ['DECIMAL', ...out].join('\n') + '\n');   // as words of their own, for compiler/game-link.js
  out.length = 0;
  out.push('DECIMAL', 'CODE MTABLES');
  for (let i = 0; i < bytes.length; i += 16) out.push('  .byte ' + bytes.slice(i, i + 16).join(' '));
  out.push('END-CODE', ...used.map(([n, v]) => `${0xC002 + all.indexOf(String.fromCharCode(...v))} CONSTANT ${n}`));
  console.log(`bank ${BANK}: ${was} bytes of tables in ${bytes.length}`);
}
fs.writeFileSync(process.argv[2], ['\\ made by compiler/mobs-tables.js', 'DECIMAL', ...Object.entries(consts).map(([n, v]) => `${v} CONSTANT ${n}`), ...out].join('\n') + '\n');
console.log(`mobs tables: ${sizes.length} tables, ${sizes.reduce((a, b) => a + b)} bytes`);
