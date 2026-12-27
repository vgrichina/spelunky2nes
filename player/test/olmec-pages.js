#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
//   node player/test/olmec-pages.js
// Level 16's two pages of sprites (compiler/olmec-pages.js) have the numbers of the mines' pages. Each picture must show the same pixels at the same
// places as the mines' picture of that number, except those that never come to Olmec: they are empty. The double piece
// of rope has tiles of its own: game-areas.js sees it.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), G = require('../../compiler/game-bank');
const root = path.join(__dirname, '../..'), at = dir => f => fs.readFileSync(path.join(root, dir, /^(schr|frame|rope-double)/.test(f) ? 'window' : '', f)), json = f => JSON.parse(f);
const mine = at('build/art/mines'), own = at('build/art/olmec'), sprites = json(mine('sprites.json'));
const windows = dir => fs.readdirSync(path.join(root, dir, 'window')).filter(f => /^schr(-\d+)?\.bin$/.test(f)).sort((x, y) => (+/\d+/.exec(x) || 0) - (+/\d+/.exec(y) || 0)), tiles = (file, dir) => Buffer.concat(windows(dir).map(file));
const old = [undefined, G.GUESTS2].map(g => G.withGuests(mine, sprites, g)), first = tiles(own, 'build/art/olmec').length / 1024;
const made = require('../../compiler/olmec-pages').pages({ file: mine, sprites }, { file: own, sprites: json(own('sprites.json')) }, old, first);
const chr = [tiles(mine, 'build/art/mines'), Buffer.concat([tiles(own, 'build/art/olmec'), made.chr])];
function picture(p, f, chr) {
  const a = p.frames.readUInt16LE(1 + 2 * f), n = p.frames[a], bank = p.windows.banks[f], out = [];
  for (let k = 0; k < n; k++) { const [dy, tile, attr, dx] = p.frames.subarray(a + 1 + 4 * k), w = (bank === 255 ? (tile & 1) * 4 + (tile >> 6) : bank) * 1024 + (tile & 62) * 16; out.push([dy, attr, dx, chr.toString('hex', w, w + 32)].join()); }
  return out;
}
let equal = 0, empty = 0;
made.pages.forEach((p, i) => {
  assert.equal(p.frames[0], old[i].frames[0], 'number of pictures');
  for (let f = 0; f < p.frames[0]; f++) { if (f === old[i].at.rope2) continue; const got = picture(p, f, chr[1]), want = picture(old[i], f, chr[0]); if (!got.length && want.length) { empty++; continue; } assert.deepEqual(got, want, `page ${i}, picture ${f}`); equal++; }
});
console.log(`${equal} pictures equal to the mines', ${empty} empty: ${made.empty.join(', ')}; ${made.used.join('+')} tiles of the damsel in new windows`);
