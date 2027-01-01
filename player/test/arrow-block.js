'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Run after a development build. A push block that falls past an arrow trap sets it off; one that lies there does not.
const assert = require('node:assert/strict');
const { Machine } = require('../../tools/live-machine');
const { createWorld } = require('../../reference/world');
const { KIND } = require('../../compiler/kinds');

const LEVEL = 2, ARROW = 0xEE, live = new Machine('arrow-block'), c = live.constants;

// a trap with three free cells above each other, two cells in front of it. He is in another row, but near: blocks only move near the view
function find() {
  for (let seed = 1; seed < 400; seed++) {
    const w = createWorld(LEVEL, seed), at = (x, y) => w.kind[y * w.cols + x];
    for (let y = 3; y < w.rows - 3; y++) for (let x = 4; x < w.cols - 4; x++) {
      const d = at(x, y) === KIND.arrowLeft ? -1 : at(x, y) === KIND.arrowRight ? 1 : 0;
      const up = Math.abs(w.hero.y - y * 16);
      if (!d || up < 40 || up > 90 || Math.abs(w.hero.x - x * 16) > 100) continue;
      if ([-2, -1, 0].every(r => at(x + 2 * d, y + r) === KIND.empty) && at(x + d, y) === KIND.empty) return { seed, x, y, d };
    }
  }
  throw Error('no such trap');
}
const trap = find(), failures = [];
const arrows = () => { let n = 0; for (let i = 0; i < 64; i++) if (live.read(c.OFL + i) & 1 && live.read(c.OTYPE + i) === ARROW) n++; return n; };
for (const [name, block, rows, want] of [['no block', false, 0, 0], ['a block falls past', true, -2, 1]]) {
  live.execute(`level ${trap.seed} ${LEVEL}`);
  live.execute('pad NONE 2');
  const before = arrows();
  if (block) {
    const n = live.read(c.H_BLOCKCOUNT), left = (trap.x + 2 * trap.d) * 16, top = (trap.y + rows) * 16;
    assert.equal(n, live.read(c.LOOSE), 'only push blocks in this level');
    live.write(c.H_BLOCKS + 4 * n, left, 2); live.write(c.H_BLOCKS + 4 * n + 2, top, 2);
    live.write(c.BSTAT + n, 1); live.write(c.BFALL + n, 1); live.write(c.BOLDX + n, left & 255);
    live.write(c.H_BLOCKCOUNT, n + 1); live.write(c.LOOSE, n + 1);
  }
  let fired = 0, fell = false;
  for (let step = 0; step < 14; step++) { live.execute('pad NONE 1'); fired = Math.max(fired, arrows() - before); if (block) fell ||= live.read(c.H_BLOCKS + 4 * live.read(c.H_BLOCKCOUNT) - 2, 2) >= trap.y * 16; }
  if (block && !fell) failures.push('the block did not reach the row of the trap');
  if ((fired > 0) !== (want > 0)) failures.push(`${name}: ${fired} arrows, want ${want}`);
}
assert.deepEqual(failures, [], JSON.stringify(trap));
console.log('PASS a push block that falls past an arrow trap sets it off');
