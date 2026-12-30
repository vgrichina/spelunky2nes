#!/usr/bin/env node
'use strict';
// node player/test/gen.js [runs = 1000] [processes = 3] [first seed number = 0]
// The generator on the NES (forth/gen.sh) against reference/gen.js: runs of four levels, each handing
// its state to the next. Compared: KIND, LOOK, things, level head, state. Also the time in CPU cycles.
const fs = require('fs'), path = require('path'), { fork } = require('child_process');
const createNes = require('../nes'), { generate, SHOPS } = require('../../reference/gen');
const root = path.join(__dirname, '../..'), stem = path.join(root, 'build/levels/forth/gen');
const RUNS = Number(process.argv[2] ?? 1000), JOBS = Number(process.argv[3] ?? 3), FIRST = Number(process.argv[4] ?? 0);
const HEAD = 0x1AA0, FLAGS = ['dark', 'snakePit', 'idol', 'altar', 'damsel', 'giantSpider', 'lockedChest', 'key'];
const pack = s => (s.madeUdjatEye ? 1 : 0) | (s.hadDarkLevel ? 2 : 0) | (s.noDarkLevel ? 4 : 0) | (s.madeBlackMarket ? 8 : 0) | (s.murderer ? 16 : 0) | (s.thiefLevel > 0 ? 32 : 0);
// Most runs start clean; some with a thief, a murderer, the other heroes, a black market or no dark levels.
const STATES = [{}, {}, {}, {}, { thiefLevel: 2 }, { murderer: true, isDamsel: true }, { madeBlackMarket: true }, { noDarkLevel: true, thiefLevel: 1, isTunnelMan: true }];

function machine() {
  const sym = Object.fromEntries(fs.readFileSync(stem + '.sym', 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
  // MAKE-LEVEL is three times lda #, sta, sta, jsr: 11 bytes for each phase
  const at = sym['MAKE-LEVEL'], marks = [0, 11, 22, 33].map(n => at + n), clock = [0, 0, 0, 0];
  const nes = createNes(fs.readFileSync(stem + '.nes'), { fast: true, watch: marks,
    onExec(pc) { clock[marks.indexOf(pc)] = nes.cycles; } });
  for (let i = 0; i < 6; i++) nes.frame();                       // COLD ends in the third
  return function make(seed, level, state, hero) {
    const m = nes.prgRam;
    m.fill(seed ^ 0x5A);                                          // no help from what was there before
    const others = () => Buffer.concat([m.subarray(0x1AC2, 0x2000), nes.ram.subarray(0x80, 0x90), nes.ram.subarray(0xCD, 0xF0), nes.ram.subarray(0x200, 0x320)]);
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, state, hero].forEach((v, i) => { m[HEAD + i] = v; });
    const before = others();
    nes.ram[sym.TESTOP] = 1;
    for (let i = 0; nes.ram[sym.TESTOP]; i++) { if (i > 600) throw Error('it does not come back'); nes.frame(); }
    const after = others(), odd = before.findIndex((b, i) => b !== after[i]);
    if (odd >= 0) throw Error(`it wrote to RAM that is not its own: byte ${odd} of the list, ${before[odd]} became ${after[odd]}`);
    return { m, phases: [1, 2, 3].map(i => clock[i] - clock[i - 1]), cycles: Math.round(clock[3] - clock[0]), ram: nes.ram };
  };
}
function compare(g, m) {
  const plane = (name, want, at) => { for (let i = 0; i < 1428; i++) if (m[at + i] !== want[i]) return `${name} at column ${i % 42}, row ${i / 42 | 0}: ${m[at + i]}, reference ${want[i]}`; };
  const e = plane('KIND', g.kind, 0) ?? plane('LOOK', g.look, 0x910);
  if (e) return e;
  for (let i = 0; i < g.things.length; i++) if (m[0x1220 + i] !== g.things[i]) return `thing ${i >> 2}: ${[...m.subarray(0x1220 + (i & ~3), 0x1224 + (i & ~3))]}, reference ${[...g.things.subarray(i & ~3, (i & ~3) + 4)]}`;
  const head = [g.start.col, g.start.row, ...g.start.room, g.end.col, g.end.row, ...g.end.room, ...g.path.flat(),
    FLAGS.reduce((n, f, i) => n | (g.flags[f] ? 1 << i : 0), 0), Math.max(0, SHOPS.indexOf(g.flags.shop))];
  for (let i = 0; i < head.length; i++) if (m[HEAD + 8 + i] !== head[i]) return `level head +${i + 8}: ${m[HEAD + 8 + i]}, reference ${head[i]}`;
  if (m[HEAD + 5] !== pack(g.state)) return `state ${m[HEAD + 5]}, reference ${pack(g.state)}`;
}
if (require.main !== module) module.exports = { machine, compare, pack };
else if (process.send) {
  const make = machine(), bad = [];
  const phases = [0, 0, 0];
  let levels = 0, sum = 0, max = 0, where = '';
  process.on('message', ([from, to]) => {
    for (let i = from; i < to; i++) {
      const seed = Math.imul(i + 1, 0x9E3779B1) >>> 0;
      let state = STATES[i % STATES.length];
      for (let level = 1; level <= 4; level++) {
        const before = pack(state), hero = state.isDamsel ? 1 : state.isTunnelMan ? 2 : 0, g = generate(seed, level, state);
        let error, cycles = 0;
        try { const r = make(seed, level, before, hero); cycles = r.cycles; r.phases.forEach((n, i) => { phases[i] += n; }); error = compare(g, r.m); } catch (e) { error = e.message; }
        if (error) bad.push(`seed ${seed} level ${level} state ${before}: ${error}`);
        levels++; sum += cycles;
        if (cycles > max) { max = cycles; where = `${seed}:${level}`; }
        state = g.state;
      }
    }
    process.send({ levels, sum, phases, max, where, bad: bad.slice(0, 5), failed: bad.length }, () => process.disconnect());
  });
} else {
  const t = Date.now(), all = { levels: 0, sum: 0, phases: [0, 0, 0], max: 0, where: '', failed: 0, bad: [] };
  let open = JOBS;
  for (let j = 0; j < JOBS; j++) {
    const p = fork(__filename);
    let r = null;
    p.on('message', m => { r = m; });
    p.on('exit', code => {
      if (!r) { all.failed++; all.bad.push(`process ${j} ended with ${code} and no result`); } else {
        all.levels += r.levels; all.sum += r.sum; r.phases.forEach((n, i) => { all.phases[i] += n; }); all.failed += r.failed; all.bad.push(...r.bad);
        if (r.max > all.max) { all.max = r.max; all.where = r.where; }
      }
      if (--open) return;
      const ms = c => (c / 1789.773).toFixed(0) + ' ms', good = all.failed === 0 && all.levels === RUNS * 4;
      console.log(`${good ? 'ok  ' : 'FAIL'} NES equals the reference: ${all.levels - all.failed}/${RUNS * 4} levels (${((Date.now() - t) / 1000).toFixed(0)} s)`);
      for (const b of all.bad.slice(0, 8)) console.log('     ' + b);
      console.log(`     time on the NES: average ${Math.round(all.sum / all.levels)} cycles = ${ms(all.sum / all.levels)}, longest ${all.max} = ${ms(all.max)} (${all.where})`);
      console.log(`     average of the way and border, the rooms, the rest: ${all.phases.map(n => ms(n / all.levels)).join(', ')}`);
      process.exitCode = good ? 0 : 1;
    });
    p.send([FIRST + Math.floor(RUNS * j / JOBS), FIRST + Math.floor(RUNS * (j + 1) / JOBS)]);
  }
}
