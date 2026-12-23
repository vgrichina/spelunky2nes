#!/usr/bin/env node
'use strict';
// node player/test/gen-areas-sound.js [seeds = 12] [level ... = 5 6 7 8]
// The generator of levels 5-16 with music and effects on, under the engine's interrupt. The level must be the
// reference's, and the sound that of a run in which no level is made: every write to its registers, picture for
// picture, and all of its RAM at the end. Counted too: interrupts between the write to $06CE and the one to $5116.
const fs = require('fs'), path = require('path');
const createNes = require('../nes'), { generate } = require('../../reference/gen'), { compare, pack, pack2, stateFor } = require('./gen-areas');
const stem = path.join(__dirname, '../../build/gen-areas/gen-sound'), rom = fs.readFileSync(stem + '.nes');
const sym = Object.fromEntries(fs.readFileSync(stem + '.sym', 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const [RUNS = 12, ...rest] = process.argv.slice(2).map(Number), LEVELS = rest.length ? rest : [5, 6, 7, 8];
const songs = JSON.parse(fs.readFileSync(path.join(path.dirname(stem), 'sound-banks.json'), 'utf8')).map(s => s.bank);
const SHADOW = 0x6CE;

function run(job) {                                              // job: { seed, level, state } or none; song
  const writes = [];
  let bank = 0, inside = 0, between = 0, frame = [];
  const nes = createNes(rom, { fast: true, watch: [sym.SOUND_TICK, sym.NMI], onApu(a, v) { frame.push(a, v); },
    writes: [0x5116], onWrite(a, v) { bank = v; },
    onExec(pc) { if (pc === sym.NMI && nes.ram[sym.TESTOP]) { inside++; if (nes.ram[SHADOW] !== bank) between++; } } });
  const step = () => { frame = []; nes.frame(); writes.push(frame.join(' ')); };
  for (let i = 0; i < 6; i++) step();
  nes.ram[sym.SONG] = job.song;
  for (let i = 0; i < 20; i++) step();
  const m = nes.prgRam;
  if (job.level) {
    m.fill(0x33);
    [job.seed, job.seed >>> 8, job.seed >>> 16, job.seed >>> 24, job.level, pack(job.state), job.state.isDamsel ? 1 : job.state.isTunnelMan ? 2 : 0].forEach((v, i) => { m[0x1AA0 + i] = v; });
    m[0x1EE2] = pack2(job.state);
    nes.ram[sym.TESTOP] = 1;
  }
  let back = 0;
  for (let i = 0; i < 180; i++) {
    if (i % 23 === 7) nes.ram[sym.SREQ ?? 0x6CF] = 1 + (i / 23 | 0) * 5;   // effects in between
    step();
    if (job.level && !back && !nes.ram[sym.TESTOP]) back = i + 1;
  }
  // The variables of sound and music: zero page 8C-8F and 06CF-06FF
  return { m, writes, back, inside, between, ram: Buffer.concat([nes.ram.subarray(0x8C, 0x90), nes.ram.subarray(0x6CF, 0x700)]) };
}
let levels = 0, inside = 0, between = 0, notes = 0;
const bad = [], quiet = new Map();
for (let i = 0; i < RUNS; i++) for (const level of LEVELS) {
  const seed = Math.imul(i + 7001, 0x9E3779B1) >>> 0, state = stateFor(i * (level === 16 ? 1 : 4) + level, level), song = songs[(i + level) % songs.length] ;
  if (!quiet.has(song)) quiet.set(song, run({ song }));
  const alone = quiet.get(song), r = run({ seed, level, state, song }), g = generate(seed, level, state);
  const at = r.writes.findIndex((w, k) => w !== alone.writes[k]);
  const error = !r.back ? 'the level was not made in 180 pictures' : compare(g, r.m) ?? (at >= 0 ? `other sound in picture ${at}` : r.ram.equals(alone.ram) ? undefined : 'other sound RAM');
  if (error) bad.push(`seed ${seed} level ${level} song ${song}: ${error}`);
  levels++; inside += r.inside; between += r.between; notes += r.writes.join(' ').length;
}
if (notes < levels * 2000) bad.push('hardly any sound was written: the test tests nothing');
console.log(`${bad.length ? 'FAIL' : 'ok  '} generator under music, songs ${songs.join(' ')}: ${levels - bad.length}/${levels} levels and their sound as they should be; ${inside} interrupts while a level was made, ${between} of them between $06CE and $5116`);
for (const b of bad.slice(0, 6)) console.log('     ' + b);
process.exitCode = bad.length ? 1 : 0;
