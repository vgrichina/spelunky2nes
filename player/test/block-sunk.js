'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Run after a development build. A push block that sank in lava beside a wall reaches into the wall's row: it must not fall on into it.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../reference/world');

const SEED = 529168515, LEVEL = 14;
const live = new Machine('block-sunk'), c = live.constants, failures = [];
live.execute(`level ${SEED} ${LEVEL}`);
const world = createWorld(LEVEL, SEED), cols = world.cols;
const solid = (x, y) => !!(world.map.flags(x, y) & 1);

// the first place for which `want` holds: the cells of two columns in the block's row, the next one and the one after
function place(want) {
  for (let y = 3; y < 28; y++) for (let x = 2; x < cols - 3; x++) {
    const cell = (dx, dy) => solid(x + dx, y + dy);
    if (!cell(0, 0) && !cell(1, 0) && want(cell)) return [x, y];
  }
  throw Error('no such place in this level');
}
const wall = place(s => s(0, 1) && !s(1, 1)), open = place(s => !s(0, 1) && !s(1, 1) && !s(0, 2) && !s(1, 2));

// [name, place, pixels right of the column, pixels into the next row, pixels it may fall]
const cases = [
  ['sunk beside a wall', wall, 10, 2, 0],
  ['sunk beside a wall, 15 deep', wall, 10, 15, 0],
  ['on the grid, on the wall', wall, 0, 0, 0],
  ['in the open, off the grid', open, 10, 2, 1],
  ['in the open, on the grid', open, 0, 0, 1],
];
for (const [name, [x, y], right, down, want] of cases) {
  const left = x * 16 + right, top = y * 16 + down;
  live.write(c.H_BLOCKCOUNT, 1);
  live.write(c.H_BLOCKS, left, 2); live.write(c.H_BLOCKS + 2, top, 2);
  live.write(c.BFALL, 0); live.write(c.GI, 0);
  live.call('BLOCK_FALL', [], { x: 0 });
  const got = live.read(c.GPX);
  if (got !== want) failures.push(`${name} at ${left},${top}: falls ${got}, want ${want}`);
}
assert.deepEqual(failures, []);
console.log(`PASS a push block that sank beside a wall stays there: ${cases.length} places`);
