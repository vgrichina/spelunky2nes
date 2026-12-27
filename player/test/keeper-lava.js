'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Machine } = require('../../tools/live-machine');
const { KIND } = require('../../compiler/kinds');
const { createArea } = require('../../reference/area-oracle');

function classic(status, wet) {
  const game = createArea({
    live: ['oShopkeeper', 'oGoldNugget'],
    globals: { kills: 0, shopkeepers: 0, currLevel: 14, levelType: 3 },
    roll: () => 0, quietRoll: () => 0,
  });
  Object.assign(game.hero, { x: 145, y: 128, hp: 4 });
  const keeper = game.put('oShopkeeper', 96, 147, { hp: 20, status, xVel: 0, yVel: 0 });
  if (wet) game.cell('oLava', 96, 160);
  game.fire(keeper, '3_0');
  return { hp: keeper.hp, kills: game.R.glob.kills, gold: game.every('oGoldNugget').length > 0 };
}

function run(status, wet) {
  const live = new Machine('keeper-lava'), c = live.constants;
  const symbols = fs.readFileSync('build/live/areas/beasts/beasts.sym', 'utf8');
  const address = Number.parseInt(symbols.match(/^([0-9A-F]+) GB_BURNS$/m)[1], 16);
  live.words.TEST_BURNS = { address, bank: 67 };
  live.execute('level 1 14');
  live.write(c.LOGICX, 0, 2);
  live.write(c.LOGICY, 80, 2);
  live.write(0x7210, 96, 2);
  live.write(0x7212, 147, 2);
  const keeper = live.call('CREATURE_MAKE', [], { a: c.T_SHOPKEEPER }).x;
  assert(keeper < 64);
  live.write(c.OHP + keeper, 20);
  live.write(c.OXF + keeper, status);
  const col = 6, row = 10;
  live.write(0x6000 + row * 42 + col, wet ? KIND.lava : KIND.empty);
  const count = () => Array.from({ length: 64 }, (_, i) => live.read(c.OTYPE + i))
    .filter(type => type === c.T_NUGGET).length;
  const goldBefore = count();
  live.call('TEST_BURNS', [], { a: 9, x: keeper });
  return { hp: live.read(c.OHP + keeper), status: live.read(c.OXF + keeper),
    kills: live.read(c.KILLS + 7), gold: count() - goldBefore };
}

for (const [status, wet, expected] of [[0, true, 1], [98, true, 0], [0, false, 0]]) {
  const original = classic(status, wet);
  assert.equal(original.kills, expected);
  const { hp, kills, gold } = run(status, wet);
  assert.deepEqual({ hp, kills, gold: gold > 0 }, original, `keeper state ${status}, lava ${wet}`);
}
console.log('PASS shallow lava kill and gold agree with Classic for standing, stunned and dry keepers');
