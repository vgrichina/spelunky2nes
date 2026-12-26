'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { machine, compare } = require('./gen-areas');
const { createGenerator, loadData } = require('../../reference/gen');

const root = path.join(__dirname, '../..');
const dir = path.join(root, 'build/gen-areas');
const stem = path.join(dir, 'gen-areas');
const looks = require('../../build/art/olmec/looks.json');
const data = loadData(path.join(root, 'build/orig'), looks);
const seed = 1;
const level = 16;
const limit = 86;

function check(generator, make) {
  const g = generator(seed, level);
  const { m } = make(seed, level, {});
  assert.equal(compare(g, m), undefined);
  return g;
}

const ordinary = check(createGenerator(data), machine());
assert(ordinary.things.length < (limit + 1) * 4);

// Increase the buried sapphire chance to 1 in 2 in both test inputs.
// The cartridge's generator code and its roll sequence still run normally.
data.odds.oTemple[14][0] = [1, 2, '==', 1];
const image = fs.readFileSync(stem + '.nes');
const symbols = Object.fromEntries(fs.readFileSync(path.join(dir, 'olmec.sym'), 'utf8').trim().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const bank38 = 16 + 38 * 8192;
image[bank38 + symbols.ODDS_LOW - 0xc000 + symbols.O_gem0] = 0;
image[bank38 + symbols.ODDS_HIGH - 0xc000 + symbols.O_gem0] = 0x80;
const forced = check(createGenerator(data), machine(stem, image));

const roomPrizes = new Set(['oChest', 'oGoldBars', 'oEmeraldBig', 'oSapphireBig', 'oRubyBig', 'oCrate']);
const important = forced.objects.filter(o => !o.olmecBuried && (roomPrizes.has(o.o) || /Olmec$|Worship$/.test(o.o)));
const buried = forced.objects.filter(o => o.olmecBuried);
const candidates = [...important, ...buried].sort((a, b) => a.n - b.n);
assert(candidates.length > limit && important.some(o => candidates.indexOf(o) >= limit),
  'force both discarded buried loot and room prizes arriving after the list fills');
const kept = [...important, ...buried.slice(0, limit - important.length)].sort((a, b) => a.n - b.n);
assert.equal(forced.things.length, (limit + 1) * 4);
assert.deepEqual([...forced.things.slice(-4)], [0, 0, 0, 0]);
for (const [i, o] of kept.entries()) {
  assert.deepEqual([...forced.things.subarray(i * 4 + 1, i * 4 + 4)], [o.x >> 4, o.y >> 4, o.extra],
    'survivor position, order and extra byte for ' + o.o);
}
console.log('Level 16 things: ' + (ordinary.things.length / 4 - 1) + ' ordinary, ' +
  candidates.length + ' forced, ' + kept.length + ' retained including all ' + important.length + ' actors and room prizes');
