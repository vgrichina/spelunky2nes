'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial NES mod. Not for sale. Terms in COPYING.txt.
// Check the background of the unbroken room using the generator and source art.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { generate } = require('../../reference/gen');
const { KIND } = require('../../compiler/kinds');
const { floorMasks } = require('../../forth/tools/behind');

function checkRoomPicture({ screen, oam, seed, x, y, bossX, bossY }) {
  const art = name => fs.readFileSync(path.resolve(__dirname, '../../build/art/olmec', name));
  const { kind, look, things } = generate(seed, 16);
  const names = JSON.parse(art('looks.json'));
  const table = art('looks.bin'), chr = art('chr.bin'), palette = art('pal.bin');
  const behind = floorMasks(names, table, chr);
  const occupied = new Set();
  for (let i = 0; things[i]; i += 4) occupied.add(things[i + 2] * 42 + things[i + 1]);
  let floor = 0, wall = 0, differences = 0, first;
  for (let py = 24; py < 230; py += 2) {
    const wy = y + py - 24, row = wy >> 4;
    const covers = new Uint8Array(256);
    for (let i = 0; i < 256; i += 4) if (py > oam[i] && py <= oam[i] + 16) {
      covers.fill(1, oam[i + 3], oam[i + 3] + 8);
    }
    for (let px = 8; px < 256; px += 2) {
      const wx = x + px, col = wx >> 4, index = row * 42 + col;
      if (covers[px] || occupied.has(index) ||
          (wx >= bossX - 8 && wx < bossX + 72 && wy >= bossY - 8 && wy < bossY + 72)) continue;
      if (kind[index] === KIND.brick) floor++;
      else if (kind[index] === KIND.empty) wall++;
      else continue;
      const quadrant = (wy >> 3 & 1) * 2 + (wx >> 3 & 1);
      let cell = look[index];
      if (behind[cell] & (1 << quadrant)) cell = names[`bgCave_${col & 3}_${row & 3}`];
      const attribute = table[1024 + cell];
      const tile = (attribute & 63) * 4096 + table[quadrant * 256 + cell] * 16 + (wy & 7);
      const bit = 7 - (wx & 7);
      const pixel = (chr[tile] >> bit & 1) | (chr[tile + 8] >> bit & 1) << 1;
      const want = palette[pixel ? (attribute >> 6) * 4 + pixel : 0];
      const got = screen[py * 256 + px];
      if (got !== want) {
        differences++;
        first ??= { px, py, col, row, got, want };
      }
    }
  }
  assert(floor >= 400 && wall >= 2000, `Olmec background coverage: ${floor} floor, ${wall} wall`);
  assert.equal(differences, 0, `Olmec background differs at ${JSON.stringify(first)}`);
  return { floor, wall };
}

module.exports = { checkRoomPicture };
