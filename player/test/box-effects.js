'use strict';
// Run after a development build. Pass an output directory to save the live opening frames.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Machine } = require('../../tools/live-machine');
const { source } = require('../../compiler/art-images');
const { createWorld, PAD } = require('../../reference/world');
const { THING } = require('../../compiler/things');

const live = new Machine('box-effects'), c = live.constants;
const original = source(path.join(__dirname, '../../build/orig'));
const read = (name, width = 1, slot = 0) => live.read(c[name] + slot, width);
const write = (name, value, width = 1, slot = 0) => live.write(c[name] + slot, value, width);
const pad = buttons => live.execute('pad ' + buttons + ' 1');
const spawn = (type, x, y) => Number(/^slot (\d+)/.exec(live.execute(`spawn ${type} ${x} ${y}`))[1]);
const hero = () => [read('H_X', 2), read('H_Y', 2)];
const coord = (name, i) => read(name + 'L', 1, i) + 256 * read(name + 'H', 1, i);
const effects = () => Array.from({ length: 4 }, (_, i) => ({
  kind: read('EFF_T', 1, i), age: read('EFF_A', 1, i), x: coord('EFF_X', i) - 8, y: coord('EFF_Y', i)
})).filter(e => e.kind);
const level = (seed = 5, n = 1) => {
  live.execute(`level ${seed} ${n}`);
  live.execute('run 30');
  const w = createWorld(n, seed);
  for (let i = 0; i < 30; i++) w.step();
  assert.deepEqual([w.hero.x, w.hero.y], hero());
  return w;
};
const kinds = { gear: 6, bombs: 7, ropes: 8 };

const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const shot = name => { if (out) live.execute('shot ' + path.resolve(out, name + '.png')); };

{
  const w = level(), [x, y] = hero();
  const crate = spawn('CRATE', x - 5, y);
  const ref = w.spawn('crate', x - 5, y);
  const notices = [];
  w.itemsGet = (kind, x, y) => notices.push({ kind: kinds[kind], age: 0, x, y });
  w.poof = (x, y) => notices.push({ kind: 1, age: 0, x, y });
  live.execute('run 8');
  for (let i = 0; i < 8; i++) w.step();
  shot('before');
  pad('UP+B');
  w.step(PAD.UP | PAD.B);
  const born = effects().reverse();
  assert(ref.dead && read('OTYPE', 1, crate) !== c.IT_CRATE);
  assert.deepEqual(born, notices);
  assert.equal(born[0].kind, 1);
  assert(born.some(e => e.kind === kinds.bombs || e.kind === kinds.ropes));
  shot('opening');
  for (let age = 1; age <= 40; age++) {
    pad('NONE');
    const fx = effects().find(e => e.kind === born[1].kind);
    assert.deepEqual(fx, age < 40 ? { ...born[1], age } : undefined, 'icon lifetime');
    assert.equal(effects().some(e => e.kind === 1), age < 15, 'puff lifetime');
    if ([2, 5, 10, 14, 24, 39, 40].includes(age)) shot('age-' + age);
  }
  console.log('PASS seed 5 crate, native and reference origins, 15-step puff and 40-step icon', born);
}

for (const [name, kind, buttons, bits] of [
  ['bombBag', 'bombs', 'NONE', 0], ['bombBox', 'bombs', 'NONE', 0], ['ropePile', 'ropes', 'NONE', 0],
  ...['udjatEye', 'ankh', 'crown', 'kapala', 'paste', 'paraPickup', 'spectacles', 'gloves', 'mitt',
    'compass', 'springShoes', 'spikeShoes', 'capePickup', 'jetpack'].map(name => [name, 'gear', 'DOWN+B', PAD.DOWN | PAD.B]),
  ['machete', null, 'DOWN+B', PAD.DOWN | PAD.B]
]) {
  const w = level(), [x, y] = hero();
  spawn(name, x + 4, y);
  w.spawn(name, x + 4, y);
  const notices = [];
  w.itemsGet = (kind, x, y) => notices.push({ kind: kinds[kind], age: 0, x, y });
  pad(buttons);
  w.step(bits);
  assert.deepEqual(effects(), notices, name);
  assert.equal(notices.length, Number(!!kind), name);
  if (kind) assert.equal(notices[0].kind, kinds[kind], name);
}
for (const [type, kind] of [['BOMBBAG', 'bombs'], ['BOMBBOX', 'bombs'], ['ROPEPILE', 'ropes'], ['COMPASS', 'gear'], ['MACHETE', null]]) {
  level();
  const [x, y] = hero(), i = spawn(type, x + 4, y);
  live.call('SHOP-TAKE', [i]);
  assert.deepEqual(effects(), kind ? [{ kind: kinds[kind], age: 0, x: x + 4, y: y - (kind === 'ropes' ? 15 : 14) }] : [], type);
}
console.log('PASS loose supplies, free gear, and shop acquisition branches');

for (const [name, sprite] of [['crate', 'sCrate'], ['chest', 'sChest'], ['flareCrate', 'sFlareCrate']]) {
  level();
  const [x, y] = hero(), slot = spawn(name, x, y);
  const { mask: [[left, right, bottom, top]], ox, oy } = original.sprites.get(sprite);
  for (let dy = top - oy - 1; dy <= bottom - oy + 1; dy++) {
    for (let dx = left - ox - 1; dx <= right - ox + 1; dx++) {
      write('H_X', x + dx, 2);
      write('H_Y', y + dy, 2);
      const hits = dx + ox >= left && dx + ox <= right && dy + oy >= top && dy + oy <= bottom;
      const actual = live.read(live.call('IG-FIND-OPEN').x, 2);
      assert.equal(actual, hits ? slot : 65535, `${sprite} hero offset ${dx},${dy}`);
    }
  }
  console.log(`PASS ${sprite} original mask x ${left - ox} through ${right - ox}, y ${top - oy} through ${bottom - oy}`);
}

for (const name of ['crate', 'chest']) {
  for (const right of [false, true]) {
    const w = level(), [x, y] = hero();
    if (right !== (w.hero.facing > 0)) {
      pad(right ? 'RIGHT' : 'LEFT');
      w.step(right ? PAD.RIGHT : PAD.LEFT);
      pad('NONE');
      w.step();
    }
    const [hx, hy] = hero(), slot = spawn(name, hx, hy);
    const item = w.spawn(name, hx, hy, name === 'crate' ? { extra: THING.bombBag } : {});
    if (name === 'crate') write('OANIM', c.IT_BOMBBAG, 1, slot);
    pad('DOWN+B');
    w.step(PAD.DOWN | PAD.B);
    assert.equal(read('IG_HELD', 2), slot, `pick up ${name}`);
    assert.equal(w.held, item, `reference holds ${name} at ${x},${y}`);
    pad('NONE');
    w.step();
    pad('UP+B');
    w.step(PAD.UP | PAD.B);
    if (name === 'chest') {
      assert.equal(read('OFRAME', 1, slot), 1);
      assert.equal(read('IG_HELD', 2), slot);
      assert(item.open && w.held === item);
    } else {
      assert.equal(read('IG_HELD', 2), 65535);
      assert(item.dead && w.held === null);
    }
  }
}
console.log('PASS held crates open and release; held chests open in hand, both facings');

const signed = n => n < 32768 ? n : n - 65536;
for (const trap of [false, true]) {
  level();
  const [x, y] = hero(), chest = spawn('CHEST', x, y);
  // Find a known initial roll without consuming the chest's RNG stream.
  let rng;
  for (let state = 1; rng === undefined; state++) {
    write('IG_RANDOM', state, 4);
    const roll = live.read(live.call('IG-ROLL', [12]).x, 2);
    if ((roll === 0) === trap) rng = state;
  }
  write('IG_RANDOM', rng, 4);
  write('IG_DEBRIS_BUDGET', 2);
  const before = Array.from({ length: 64 }, (_, i) => read('OTYPE', 1, i));
  live.call('IG-OPEN-CHEST', [chest]);
  assert.equal(read('OFRAME', 1, chest), 1);
  assert.equal(read('OLDNOISE'), trap ? 30 : 23);
  if (!trap) {
    write('IG_DEBRIS_BUDGET', 2);
    live.call('IG-FLUSH-DEBRIS');
  }
  const made = before.map((type, i) => [read('OTYPE', 1, i), i]).filter(([type, i]) => type && type !== before[i]);
  if (trap) {
    assert.equal(made.length, 1);
    assert.equal(made[0][0], c.IT_BOMB);
    assert.equal(coord('OTIMER', made[0][1]), 40);
  } else {
    const counts = made.reduce(([small, big], [type]) => {
      if ([c.IT_EMERALD, c.IT_SAPPHIRE, c.IT_RUBY].includes(type)) return [small + 1, big];
      assert([c.IT_EMERALDBIG, c.IT_SAPPHIREBIG, c.IT_RUBYBIG].includes(type));
      return [small, big + 1];
    }, [0, 0]);
    assert(counts[0] >= 3 && counts[0] <= 4 && counts[1] <= 1, JSON.stringify(counts));
  }
  for (const [, i] of made) {
    assert.equal(coord('OX', i), x);
    assert.equal(coord('OY', i), y);
    assert.equal(signed(coord('OVY', i)), -512);
    assert(Math.abs(signed(coord('OVX', i))) <= 768);
  }
}
console.log('PASS chest open pose, scattering, bomb fuse and both sounds');
