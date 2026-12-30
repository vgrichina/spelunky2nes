#!/usr/bin/env node
'use strict';
// node player/test/gen-areas.js [area = jungle] [seeds = 1000] [processes = 3] [first seed number = 0]
// The generator of levels 5-16 on the NES (forth/gen-areas.sh) against reference/gen.js, each seed on every
// level of the area. Compared: KIND, LOOK, things, both parts of the level head, state. Also the time.
const fs = require('fs'), path = require('path'), { fork } = require('child_process');
const createNes = require('../nes'), { generate, SHOPS } = require('../../reference/gen');
const stem = path.join(__dirname, '../../build/gen-areas/gen-areas');
const [AREA = 'jungle', RUNS = 1000, JOBS = 3, FIRST = 0] = process.argv.slice(2).map((v, i) => i ? Number(v) : v);
const LEVELS = { jungle: [5, 6, 7, 8], ice: [9, 10, 11, 12], temple: [13, 14, 15], olmec: [16] }[AREA];
const HEAD = 0x1AA0, HEAD2 = 0x1EE0, bits = (o, names) => names.reduce((n, f, i) => n | (f && o[f] ? 1 << i : 0), 0);
const FLAGS = ['dark', 'snakePit', 'idol', 'altar', 'damsel', 'giantSpider', 'lockedChest', 'key'];
const FLAGS2 = ['lake', 'cemetery', 'blackMarket', 'marketEntrance', 'moai', 'alienCraft', 'yetiLair', 'sacrificePit'], FLAGS3 = ['goldDoor', 'cityOfGold'];
const pack = s => bits({ ...s, thief: s.thiefLevel > 0 }, ['madeUdjatEye', 'hadDarkLevel', 'noDarkLevel', 'madeBlackMarket', 'murderer', 'thief']);
const pack2 = s => bits(s, ['madeMarketEntrance', 'genBlackMarket', 'madeMoai', 'cityOfGold']);
// Thieves, murderers, other heroes, darkness had or forbidden; every sixth level a black market, in every
// fifth its door was made before, in three of five the moai, every second level 15 and every sixth level 16 the City of Gold. The numbers have no common factor with the levels.
const stateFor = (i, level = 0) => ({ ...i % 3 ? {} : { thiefLevel: i % 2 * 2, hadDarkLevel: i % 4 === 0, murderer: i % 5 === 1, isDamsel: i % 7 === 0 },
  ...i % 11 === 1 ? { isTunnelMan: true, thiefLevel: 1, noDarkLevel: true } : {}, ...i % 13 === 4 ? { madeBlackMarket: true } : {},
  ...i % 6 === 5 ? { genBlackMarket: true, madeMarketEntrance: true } : i % 5 === 4 ? { madeMarketEntrance: true } : {},
  ...i % 30 === 7 ? { genBlackMarket: true, madeMarketEntrance: true, madeBlackMarket: true } : {}, ...i % 5 < 3 ? { madeMoai: true } : {}, ...level > 12 && i % 6 === 3 ? { cityOfGold: true } : {} });

function machine(rom = stem, image = fs.readFileSync(rom + '.nes')) {
  const sym = Object.fromEntries(fs.readFileSync(rom + '.sym', 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
  const at = sym['MAKE-AREA'], marks = [at, at + 11], clock = [0, 0];      // lda #, sta, sta, jsr
  const nes = createNes(image, { fast: true, watch: marks, onExec(pc) { clock[marks.indexOf(pc)] = nes.cycles; } });
  for (let i = 0; i < 6; i++) nes.frame();                                 // COLD ends in the third
  return function make(seed, level, state) {
    const m = nes.prgRam;
    m.fill(seed ^ 0x5A);                                                   // no help from what was there before
    const others = () => Buffer.concat([m.subarray(0x1AC2, HEAD2), m.subarray(HEAD2 + 14, 0x2900), m.subarray(0x3800), nes.ram.subarray(0x80, 0x90), nes.ram.subarray(0xCD, 0xF0), nes.ram.subarray(0x200, 0x320)]);
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), state.isDamsel ? 1 : state.isTunnelMan ? 2 : 0].forEach((v, i) => { m[HEAD + i] = v; });
    m[HEAD2 + 2] = pack2(state);
    const before = others();
    nes.ram[sym.TESTOP] = 1;
    for (let i = 0; nes.ram[sym.TESTOP]; i++) { if (i > 900) throw Error('it does not come back'); nes.frame(); }
    const after = others(), odd = before.findIndex((b, i) => b !== after[i]);
    if (odd >= 0) throw Error(`it wrote to RAM that is not its own: byte ${odd} of the list, ${before[odd]} became ${after[odd]}`);
    return { m, cycles: Math.round(clock[1] - clock[0]), ram: nes.ram };
  };
}
function compare(g, m) {
  const plane = (name, want, at) => { for (let i = 0; i < want.length; i++) if (m[at + i] !== want[i]) return `${name} at column ${i % 42}, row ${i / 42 | 0}: ${m[at + i]}, reference ${want[i]}`; };
  const e = plane('KIND', g.kind, 0) ?? plane('LOOK', g.look, 0x910);
  if (e) return e;
  for (let i = 0; i < g.things.length; i++) if (m[0x1220 + i] !== g.things[i]) return `thing ${i >> 2} of ${(g.things.length >> 2) - 1}: ${[...m.subarray(0x1220 + (i & ~3), 0x1224 + (i & ~3))]}, reference ${[...g.things.subarray(i & ~3, (i & ~3) + 4)]}`;
  const head = [g.start.col, g.start.row, ...g.start.room, g.end.col, g.end.row, ...g.end.room, ...g.path.slice(0, 4).flat(), bits(g.flags, FLAGS), Math.max(0, SHOPS.indexOf(g.flags.shop))];
  for (let i = 0; i < head.length; i++) if (m[HEAD + 8 + i] !== head[i]) return `level head +${i + 8}: ${m[HEAD + 8 + i]}, reference ${head[i]}`;
  const head2 = [bits(g.flags, FLAGS2), bits(g.flags, FLAGS3), pack2(g.state), g.rows, ...g.path[4] ?? [0, 0, 0, 0]];
  for (let i = 0; i < head2.length; i++) if (m[HEAD2 + i] !== head2[i]) return `second head +${i}: ${m[HEAD2 + i]}, reference ${head2[i]}`;
  if (m[HEAD + 5] !== pack(g.state)) return `state ${m[HEAD + 5]}, reference ${pack(g.state)}`;
}
if (require.main !== module) module.exports = { machine, compare, pack, pack2, stateFor };
else if (process.send) {
  const make = machine(), bad = [], seen = {};
  let levels = 0, sum = 0, max = 0, where = '';
  process.on('message', ([from, to]) => {
    for (let i = from; i < to; i++) for (const level of LEVELS) {
      const seed = Math.imul(i + 1, 0x9E3779B1) >>> 0, state = stateFor(i * LEVELS.length + level, level), g = generate(seed, level, state);
      let error, cycles = 0;
      try { const r = make(seed, level, state); cycles = r.cycles; error = compare(g, r.m); } catch (e) { error = e.message; }
      if (error) bad.push(`seed ${seed} level ${level} state ${JSON.stringify(state)}: ${error}`);
      for (const [f, v] of Object.entries(g.flags)) if (v) seen[f] = (seen[f] ?? 0) + 1;
      levels++; sum += cycles;
      if (cycles > max) { max = cycles; where = `${seed}:${level}`; }
    }
    process.send({ levels, sum, max, where, seen, bad: bad.slice(0, 5), failed: bad.length }, () => process.disconnect());
  });
} else {
  const t = Date.now(), all = { levels: 0, sum: 0, max: 0, where: '', failed: 0, bad: [], seen: {} };
  let open = JOBS;
  for (let j = 0; j < JOBS; j++) {
    const p = fork(__filename, process.argv.slice(2));
    let r = null;
    p.on('message', m => { r = m; });
    p.on('exit', code => {
      if (!r) { all.failed++; all.bad.push(`process ${j} ended with ${code} and no result`); } else {
        all.levels += r.levels; all.sum += r.sum; all.failed += r.failed; all.bad.push(...r.bad);
        for (const [f, n] of Object.entries(r.seen)) all.seen[f] = (all.seen[f] ?? 0) + n;
        if (r.max > all.max) { all.max = r.max; all.where = r.where; }
      }
      if (--open) return;
      const ms = c => (c / 1789.773).toFixed(0) + ' ms', want = RUNS * LEVELS.length, good = all.failed === 0 && all.levels === want;
      console.log(`${good ? 'ok  ' : 'FAIL'} ${AREA}, NES equals the reference: ${all.levels - all.failed}/${want} levels (${((Date.now() - t) / 1000).toFixed(0)} s)`);
      for (const b of all.bad.slice(0, 8)) console.log('     ' + b);
      console.log(`     time on the NES: average ${ms(all.sum / all.levels)}, longest ${ms(all.max)} (${all.where})`);
      console.log('     levels with ' + Object.entries(all.seen).map(([f, n]) => `${f} ${n}`).join(', '));
      process.exitCode = good ? 0 : 1;
    });
    p.send([FIRST + Math.floor(RUNS * j / JOBS), FIRST + Math.floor(RUNS * (j + 1) / JOBS)]);
  }
}
