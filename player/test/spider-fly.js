'use strict';
// Run after a development build. A tomb lord's fly hits a spider between turns.
const assert = require('node:assert/strict');
const { THING } = require('../../compiler/area-beasts');
const { Machine } = require('../../tools/live-machine');

const game = new Machine('spider-fly');
const c = game.constants;
const read = (name, slot = 0) => game.read(c[name] + slot);
const listed = slot => Array.from({ length: read('IG_CREATURES') }, (_, i) =>
  read('IG_CORDER', i)).includes(slot);
const coord = (axis, slot) => read('O' + axis + 'L', slot) + 256 * read('O' + axis + 'H', slot);

for (const hp of [1, 2, 3]) {
  game.execute('level 10153433 15');
  game.execute('put 441 487');
  game.execute('run 10');
  const spider = Number(/^slot (\d+)/.exec(game.execute('spawn SPIDER 312 447'))[1]);
  game.execute('run 1');
  assert(listed(spider), 'the spider entered the creature list');
  game.write(c.OHP + spider, hp);

  // CREATURE_MAKE takes the spawn point in 7210 and 7212 and appends the fly behind the spider.
  game.write(0x7210, coord('X', spider) + 6, 2);
  game.write(0x7212, coord('Y', spider) + 11, 2);
  const fly = game.call('CREATURE_MAKE', [], { a: THING.fly }).x;
  assert.equal(read('OTYPE', fly), THING.fly);
  game.write(c.OVXH + fly, 4);

  const kills = read('KILLS', 2);
  game.execute('run 1');
  assert.equal(read('OHP', spider) << 24 >> 24, hp - 2, 'the fly does two damage');
  assert(!listed(fly), 'the fly is spent');
  assert(listed(spider), 'the hit came after the spider’s turn');

  game.execute('run 1');
  assert.equal(listed(spider), hp > 2, `spider list entry after its next turn, starting HP ${hp}`);
  assert.equal(read('KILLS', 2) - kills, hp <= 2 ? 1 : 0, 'a fatal hit counts one spider kill');
}
console.log('PASS fly-hit spiders leave the list on the next turn at −1 and 0 HP, with one kill each');
