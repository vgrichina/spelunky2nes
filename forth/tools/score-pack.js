#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The picture for forth/forth/scores.fth, made of the original's room rHighscores and its sprites. Our room is 256 wide, not 320: the wall between the
// ledges and the table is one brick wide, the table one brick narrower, and there is no wall outside.
//   score-pack.js OUT   OUT/scores-data.fth, OUT/scores.rec (2 KB of cells, colours), OUT/scores-tiles.bin (4 KB), OUT/scores-block.bin (sprites)
'use strict';
const fs = require('fs'), path = require('path');
const { image, blit, crop, source } = require('../../compiler/art-images'), { SCORES } = require('../../reference/front');
const root = path.join(__dirname, '../..'), BANK = 85, CHR = 164, RECORD = 8;       // PRG bank of the code, 4 KB bank of the tiles, number of the picture
const PALETTES = [[15, 7, 23, 39], [15, 23, 39, 56], [15, 7, 0, 55], [15, 12, 45, 48], [15, 7, 39, 55], [15, 1, 17, 42], [15, 7, 0, 55], [15, 6, 22, 55]];   // stone in two of them: the block is a sprite
// Which colour of a palette stands for which of the original's: bricks and bronze, gold, stone, rock with silver and frame
const LOOKS = [
  { '000000': 0, '261410': 0, '150704': 0, '180c0a': 0, '461c0e': 0, '632f1d': 1, '8e5925': 2, 'c87a2c': 3, '7e5c3a': 1, 'dd6931': 2, 'ffffff': 3 },
  { '000000': 0, '261410': 0, '7e5c3a': 1, 'ff9519': 2, 'fff568': 3, 'ffff00': 3, 'ffffff': 3 },
  { '000000': 0, '272018': 0, '493c2f': 1, '70674e': 2, 'ad9b68': 3, '796c24': 1, 'cab74a': 3, 'e4dba3': 3 },
  { '000000': 0, '070c10': 0, '0e141b': 0, '10171f': 0, '131b24': 1, '151e28': 0, '1b2634': 1, '34465b': 1, '47617e': 2, '202020': 0, '404040': 1, '808080': 2, 'c0c0c0': 2, 'ffffff': 3 },
];
const at = (im, x, y) => { const i = (y * im.w + x) * 4; return im.data[i + 3] < 128 ? '000000' : im.data.subarray(i, i + 3).toString('hex'); };
function tile(im, x, y, look) {
  const out = Buffer.alloc(16);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = LOOKS[look][at(im, x + i, y + j)] ?? 0; out[j] |= (v & 1) << 7 - i; out[j + 8] |= (v >> 1) << 7 - i; }
  return out;
}
function look(im, x, y) { // the palette that knows most of what is not black
  const n = LOOKS.map(m => { let k = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const c = at(im, x + i, y + j); k += m[c] === undefined ? -1 : m[c] ? 1 : 0.01; } return k; });
  const best = Math.max(...n); return [3, 0, 1, 2].find(i => n[i] === best);
}
function room() {
  const src = source(path.join(root, 'build/orig')), im = image(256, 240), put = (n, x, y) => blit(im, src.sprite(n), x, y), back = src.background('bgCave');
  for (let y = 0; y < 240; y += 64) for (let x = 0; x < 256; x += 64) blit(im, back, x, y);
  const inst = src.index.rooms.find(r => r.name === 'rHighscores').inst, there = (c, r) => (c = c < 12 ? c + 1 : c + 3, inst.find(i => i[0] === c * 16 && i[1] === r * 16 && /^(oBrick|oBrickSmooth|oHardBlock)$/.test(i[2]))), solid = (c, r) => r < 0 || r > 14 || !!there(c, r);
  put('sExit', SCORES.door.x, SCORES.door.y);
  // Closed doors to the bonus rooms and the locked changing room
  SCORES.prizes.forEach(([, x, y], i) => blit(im, crop(src.background('bgTitle'), 16 * (i + 1), 0, 16, 16), x, y + 16));
  for (let r = 0; r < 15; r++) for (let c = 0; c < 16; c++) { const b = there(c, r); if (b && b[2] === 'oBrickSmooth') put('sCaveSmooth', c * 16, r * 16); else if (b && b[2] === 'oBrick') put(solid(c, r - 1) ? solid(c, r + 1) ? 'sBrick' : 'sBrickDown' : solid(c, r + 1) ? 'sCaveUp' : 'sCaveUp2', c * 16, r * 16); }
  put('sResetSign', SCORES.sign.x, SCORES.sign.y);
  // the table: its frame lies on the edges of the tiles, two lines further in than the original's, as white and bricks do not go together in a tile
  for (let y = 24; y < 176; y++) for (let x = 80; x < 256; x++) im.data.writeUInt32BE(x < 82 || x > 253 || y < 26 || y > 173 ? 0xFFFFFFFF : 0x000000FF, (y * 256 + x) * 4);
  const plain = image(256, 240); blit(plain, im, 0, 0); put('sButton', SCORES.button.x, SCORES.button.y);
  blit(plain, src.sprite('sButtonPushed'), SCORES.button.x, SCORES.button.y);
  return { im, plain, src };
}
function build() {
  const { im, plain, src } = room(), tiles = [], nt = Buffer.alloc(960), ex = Buffer.alloc(960), number = t => { let n = tiles.findIndex(o => o.equals(t)); return n < 0 ? tiles.push(t) - 1 : n; };
  const cell = (im, x, y, p = look(im, x, y)) => [tile(im, x, y, p), p << 6 | CHR - 128];
  for (let r = 0; r < 30; r++) for (let c = 0; c < 32; c++) { const [t, e] = cell(im, c * 8, r * 8); nt[r * 32 + c] = number(t); ex[r * 32 + c] = e; }
  // what comes and goes, four cells each: cups of bronze, silver, gold, the button when it is down; then NEW, two cells
  const things = tiles.length, attrs = [], alone = n => blit(image(16, 16), src.sprite(n), 0, 0);
  for (const [picture, x, y] of [[alone('sBronzeTrophy'), 0, 0], [alone('sSilverTrophy'), 0, 0], [alone('sGoldTrophy'), 0, 0], [plain, SCORES.button.x, SCORES.button.y], [alone('sNew'), 0, 0], [alone('sExit'), 0, 0]])
    for (const [dx, dy] of [[0, 0], [8, 0], [0, 8], [8, 8]]) { const [t, e] = cell(picture, x + dx, y + dy, picture === plain ? undefined : attrs.length < 4 ? 0 : attrs.length < 8 || attrs.length >= 20 ? 3 : 1); tiles.push(t); attrs.push(e); }
  if (tiles.length > 256) throw Error(tiles.length + ' tiles for the scores');
  const stone = alone('sBlock'), block = Buffer.concat([[0, 0], [0, 8], [8, 0], [8, 8]].map(([x, y]) => tile(stone, x, y, 2)));
  const record = Buffer.alloc(0x900), chr = Buffer.alloc(4096); nt.copy(record); ex.copy(record, 0x400); Buffer.from(PALETTES.flat()).copy(record, 0x800);
  record[0x3C0] = ex[1] >> 6 | ex[2] >> 6 << 2;                          // line 0 starts before the MMC5 looks into ExRAM
  tiles.forEach((t, i) => t.copy(chr, i * 16));
  return { record, chr, block, things, attrs, count: tiles.length };
}
// line, column, text, colour, when: bits 0-4 the sections of front.js, 5 with a time, 6 with the warning
const W = 0xFF, Y = 0x7F, TEXTS = [[4, 16, 'TOP DEFILERS', Y, 1], [6, 12, 'MONEY:', W, 1], [8, 12, 'KILLS:', W, 1], [10, 12, 'SAVES:', W, 1], [12, 12, 'TIME:', W, 32], [14, 17, 'STATISTICS', Y, 1], [16, 12, 'PLAYS:', W, 1], [18, 12, 'DEATHS:', W, 1], [20, 12, 'WINS:', W, 1],
  [27, 3, 'THIS WILL CLEAR EVERYTHING!', Y, 64], [4, 14, 'SECRET CHALLENGES', Y, 158], [6, 12, 'SUN:   0', W, 158], [8, 12, 'MOON:  0', W, 158], [10, 12, 'STARS: 0', W, 158], [12, 17, 'SUN ROOM', Y, 2], [12, 17, 'MOON ROOM', Y, 4], [12, 17, 'STARS ROOM', Y, 8], [12, 16, 'CHANGING ROOM', Y, 144], [14, 12, 'LOCKED.', W, 30], [14, 12, 'LADY IN RED...', W, 128]];
function write(out) {
  const b = build(), table = (n, a) => [`CODE ${n}`, ...Array.from({ length: Math.ceil(a.length / 16) }, (_, i) => '  .byte ' + a.slice(16 * i, 16 * i + 16).join(' ')), 'END-CODE'];
  fs.writeFileSync(path.join(out, 'scores-data.fth'), ['\\ Made by forth/tools/score-pack.js', 'DECIMAL', `${BANK | 128} CONSTANT SCORES_BANK`, `${BANK | 128} CONSTANT LN_BANK`, `${25 | 128} CONSTANT HERO_BANK`, `${RECORD} CONSTANT SC_RECORD`, `${CHR * 4 - 512} CONSTANT SC_TILES4`, `${178 * 4 - 512} CONSTANT TL_SPRITES`,
    `${require('../../compiler/kinds').romKinds().KIND.brick} CONSTANT K_WALL`, `${require('../../compiler/kinds').romKinds().KIND.pushBlock} CONSTANT K_PUSHBLOCK`, `${b.things} CONSTANT SC_THINGS`,
    ...table('SC_ATTRS', b.attrs), ...table('SC_TEXTS', [...TEXTS.flatMap(([r, c, s, a, w]) => [r, c, s.length, a, w, ...Buffer.from(s)]), 255]), ''].join('\n'));
  fs.writeFileSync(path.join(out, 'scores.rec'), b.record); fs.writeFileSync(path.join(out, 'scores-tiles.bin'), b.chr); fs.writeFileSync(path.join(out, 'scores-block.bin'), b.block);
  console.log(`scores: ${b.count} of 256 tiles`);
}
if (require.main === module) write(process.argv[2]);
module.exports = { BANK, CHR, RECORD, PALETTES, TEXTS, build };
