#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The next level is made while the room between two levels runs in the interrupt (forth/forth/between.fth). Each level is made twice in OUT/title.nes:
// under the room, whose every step between.js compares with the reference, and with the room asleep. All that the generator writes must be the same.
//   node player/test/between-gen.js [mines | jungle | ice | temple | olmec | wrap] [RUNS = 6 of each level] [FIRST = 0]
'use strict';
const assert = require('assert/strict'), { machine, run, at } = require('./between'), { PAD } = require('../../reference/front');
const { generate } = require('../../reference/gen'), { compare, pack, pack2, stateFor } = require('./gen-areas');
const MADE = { mines: [2, 3, 4], jungle: [5, 6, 7, 8], ice: [9, 10, 11, 12], temple: [13, 14, 15], olmec: [16], wrap: [1] };   // wrap: what follows level 16
const [ONLY, RUNS = 6, FIRST = 0] = process.argv.slice(2).map((v, i) => i ? Number(v) : v);
const HEAD = 0x1AA0, HEAD2 = 0x1EE0, BANK = 0x2000, COLD = 27 | 128, SHADOW = 0x6CE;
const roller = s => n => (s = s * 1103515245 + 12345 & 0x7FFFFFFF, (s >> 12) % n);

// A game whose levels are made as `job` says: { seed, level, state, asleep }. job.done is what was there at the end
function world() {
  const w = { job: null, inside: 0, split: 0, depth: 255, places: new Set() };
  let bank = 0, making = false, room = false, old = null;
  w.m = machine({
    watch: ['NEW-MAP', 'NMI', 'BETWEEN-MAIN', 'VIEW'].map(at), writes: [0x5116, 0x5205, 0x5206, ...Array.from({ length: 256 }, (_, i) => 256 + i)],
    onWrite(a, v) {
      if (a > 0x5200) assert.notEqual(w.m.nes.ram[SHADOW], 0x50 | 128, 'the room has written to the multiplier');
      else if (a === 0x5116) bank = v; else if (making && a < 0x200) w.depth = Math.min(w.depth, a - 256);
    },
    onExec(pc, m) {
      const { nes } = m, job = w.job, { prgRam: ram } = nes; if (!job) return;
      if (pc === at('NMI') && making) {
        const { sp } = nes.state; w.inside++; if (nes.ram[SHADOW] !== bank) w.split++;
        w.places.add(nes.ram[SHADOW] << 16 | nes.ram[256 + sp + 3] << 8 | nes.ram[256 + sp + 2]);
      } else if (pc === at('NEW-MAP') && room && nes.ram[SHADOW] === COLD) {
        room = false;
        job.head = Buffer.from(ram.subarray(HEAD, HEAD + 4)).toString('hex'); old = Buffer.from(ram); job.began = nes.cycles; making = true;
        // The same everywhere before the start, but in the room's RAM and the game's
        ram.fill(job.seed ^ 0x5A, 0, HEAD); ram.fill(job.seed ^ 0xA5, BANK, 0x3F00); ram.fill(job.seed ^ 0xA5, 2 * BANK);
        ram.fill(0, HEAD, HEAD + 0x30); ram.fill(0, HEAD2, HEAD2 + 14); nes.ram.fill(0, 0x90, 0xCD);
        const { seed, state } = job;
        [seed, seed >>> 8, seed >>> 16, seed >>> 24, job.level, pack(state), job.hero].forEach((v, i) => { ram[HEAD + i] = v; }); ram[HEAD2 + 2] = pack2(state);
        if (job.asleep) m.poke('BT_BUSY', 1);
      } else if (pc === at('BETWEEN-MAIN') && nes.ram[SHADOW] === (0x50 | 128)) {
        if (nes.ram[nes.state.x] === 1) { room = true; return; }
        making = false; job.cycles = nes.cycles - job.began; job.early = m.byte('BT_EVENT') !== 0;
        job.done = Buffer.concat([ram.subarray(0, HEAD + 0x30), ram.subarray(HEAD2, HEAD2 + 14), ram.subarray(BANK), nes.ram.subarray(0x90, 0xCD)]);
        for (let i = BANK; i < ram.length; i++) if ((i < 0x3F00 || i >= 2 * BANK) && ram[i] === ((job.seed ^ 0xA5) & 255)) ram[i] = old[i];
        if (job.asleep) m.poke('BT_EVENT', 2);
      } else if (pc === at('VIEW') && job.done && !job.left && nes.ram[SHADOW] === COLD) {     // the room has gone: its place is empty, but the map is whole
        const end = { 34: 0x600, 36: 0x600, 55: 0x810 }[ram[HEAD2 + 3]] ?? 0x6E4, want = Buffer.from(job.done.subarray(0, HEAD)); want.fill(0, end, 0x810);
        job.left = 'ok'; for (let i = 0; i < HEAD; i++) if (ram[i] !== want[i]) { job.left = `behind the room byte ${(0x6000 + i).toString(16)} is ${ram[i]}, not ${want[i]}`; break; }
      }
    },
  });
  return w;
}
function asleep(w, job, g) {
  const { m } = w, { nes } = m; w.job = { ...job, asleep: true };
  const ready = () => !m.byte('LOADING') && !m.byte('WISH');
  for (let i = 0; !ready(); i++) { assert(i < 600, 'no level appears'); m.frame(); }
  m.room = { exec(pc, x) { if (pc === at('BETWEEN-MAIN') && nes.ram[x] === 1) { m.poke('HLEVEL', g.level); m.poke('HHERO', g.hero); m.poke('TUNNELS', 3); } } };
  if (m.byte('HLEVEL') === 16) { m.put('WISH', 3, 2); m.poke(0x7AA4, 1); for (let i = 0; i < 6 || !ready(); i++) m.frame(); }   // behind Olmec comes the ending
  m.put('WISH', 1, 2);
  for (let i = 0; !w.job.done; i++) { assert(i < 900, 'no level is made'); m.frame(); }
  m.room = null; return w.job;
}
function part(name) {
  const from = Date.now(), n = { levels: 0, wrong: 0, early: 0, men: 0, damsels: 0, tall: 0, markets: 0 }, bad = [], ms = c => Math.round(c / 1789.773), ratio = { sum: 0, alone: 0, max: 0, alonemax: 0 };
  let awake = world(), quiet = world();
  for (let i = FIRST; i < FIRST + RUNS; i++) for (const level of MADE[name]) {
    if (name === 'wrap' && n.levels) { awake = world(); quiet = world(); }                 // the time makes the seed of level 1: both games begin together
    const seed = Math.imul(i + 1, 0x9E3779B1) >>> 0, state = level < 5 ? {} : stateFor(i * MADE[name].length + level, level), hero = state.isDamsel ? 1 : state.isTunnelMan ? 2 : 0, rnd = roller(seed ^ level), found = bad.length;
    const last = level === 1 ? 16 : level - 1, stage = last % 4 || last > 12 ? 3 : last / 4 - 1;
    // From picture to picture the room takes another time, so the interrupts come at other places of the generator in every level
    const g = { level: last, hero, stage, given: stage === 3 ? 0 : 1 + rnd(3) * 100, xmoney: rnd(3) * 300, money: rnd(60000), steps: rnd(12000), before: rnd(9000), life: 1 + rnd(9), xdamsels: rnd(2), gold: rnd(4), bats: rnd(9), snakes: rnd(3), rubies: rnd(2) };
    const press = (i - FIRST) * 3 % 60, kind = i % 3, job = { seed, level, state, hero };
    const pads = (r, k) => k < press ? 0 : r.man && r.man.talk === 2 && k < press + 90 ? (k % 3 ? PAD.UP : 0) : kind && k < 200 ? (rnd(4) ? 0 : PAD.B) : k & 1 ? PAD.B : 0;
    awake.job = { ...job };
    const r = run(awake.m, g, pads), a = awake.job, b = asleep(quiet, job, g), where = `level ${level}, seed ${seed}, run ${i}`;
    for (let k = 0; !(a.left && b.left); k++) { assert(k < 60, 'the room does not end'); awake.m.frame(); quiet.m.frame(); }
    for (const j of [a, b]) if (j.left !== 'ok') bad.push(`${where}: ${j.left}`);
    const odd = a.done.findIndex((v, k) => v !== b.done[k]);
    if (odd >= 0) bad.push(`${where}: byte ${odd} is ${a.done[odd]}, without the room ${b.done[odd]}`);
    if (a.head !== b.head && name === 'wrap') bad.push(`${where}: the time gave the seed ${a.head}, without the room ${b.head}`);
    if (level > 4) {
      const want = generate(seed, level, state), got = Buffer.from(a.done.subarray(0, HEAD + 0x30)), all = Buffer.alloc(HEAD2 + 14); got.copy(all); a.done.copy(all, HEAD2, HEAD + 0x30, HEAD + 0x3E);
      if (level === 16) for (let k = 0x10DA; k < 0x10DE; k++) all[k] = want.look[k - 0x910];   // NEXT-RANDOM has been there; what is drawn is in bank 2
      const e = compare(want, all); if (e) bad.push(`${where}: ${e}`);
    }
    n.levels++; n.wrong += bad.length > found; n.early += a.early; n.men += !!r.man; n.damsels += g.xdamsels; if (level > 4) { const t = a.done[HEAD + 0x30 + 3]; n.tall += t > 36; n.markets += a.done[HEAD + 0x30] >> 2 & 1; }
    ratio.sum += a.cycles; ratio.alone += b.cycles; ratio.max = Math.max(ratio.max, a.cycles); ratio.alonemax = Math.max(ratio.alonemax, b.cycles);
  }
  assert(awake.depth >= 0x70, 'the return stack reaches the tables of the area: ' + awake.depth.toString(16));
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name}: ${n.levels - n.wrong}/${n.levels} levels under the room are those without it, ${n.early} times he pressed before the level was there, ${n.men} with the tunnel man, ${n.damsels} with a damsel, ${n.tall} high maps, ${n.markets} black markets`);
  console.log(`     made in ${ms(ratio.sum / n.levels)} ms, at most ${ms(ratio.max)}; without the room ${ms(ratio.alone / n.levels)}, at most ${ms(ratio.alonemax)}. Interrupts at ${awake.places.size} places of the generator${name === 'wrap' ? ' (last level)' : ''}, ${awake.split} of them between $06CE and $5116; return stack down to 01${awake.depth.toString(16).toUpperCase()}; ${((Date.now() - from) / 1000).toFixed(0)} s`);
  for (const b of bad.slice(0, 6)) console.log('     ' + b);
  if (bad.length) process.exitCode = 1;
}
for (const name of ONLY ? [ONLY] : Object.keys(MADE)) part(name);
