#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node player/test/mobs-rows.js: a push block low in a high level (34 to 55 rows) with arrow traps, on build/mobs/mobs.nes (MOBS_DIR: another place).
// The creatures note for each row which blocks may be near. Wherever the block lies, the traps' and creatures' memory has to be
// what it is without any block, and the note must be there for its rows. After forth/mobs.sh.
const fs = require('fs'), path = require('path'), createNes = require('../nes');
const { KIND } = require('../../compiler/kinds').romKinds(), { THING } = require('../../compiler/things').romThings();
const dir = process.env.MOBS_DIR || path.join(__dirname, '../../build/mobs'), COLS = 42, STEPS = 40;
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const text = f => fs.readFileSync(path.join(__dirname, '../../forth/forth', f), 'latin1');
const place = (f, n) => { const m = new RegExp(`^([0-9A-F]+) CONSTANT ${n}\\b`, 'm').exec(text(f)); if (!m) throw Error('no ' + n); return parseInt(m[1], 16); };
const sym = symbols('mobs-test.sym'), hero = Object.fromEntries(fs.readFileSync(path.join(dir, 'hero-names.fth'), 'latin1').split('\n').filter(l => l.includes('CONSTANT')).map(l => [l.split(' ')[2], parseInt(l, 16)]));
const [TPAIRS, TPT, TPS, TSTATE] = ['TPAIRS', 'TPT', 'TPS', 'TSTATE'].map(n => place('mobs-traps.fth', n)), [MDIRTY, MCOUNT, MBLKROW] = ['MDIRTY', 'MCOUNT', 'MBLKROW'].map(n => place('mobs.fth', n));

function run(rows, blockRow) {
  const n = createNes(fs.readFileSync(path.join(dir, 'mobs.nes')), { fast: true });
  for (let i = 0; i < 10; i++) n.frame();
  const read = a => a >= 0x6000 ? n.prgRam[a - 0x6000] : n.ram[a], write = (a, v) => { if (a >= 0x6000) n.prgRam[a - 0x6000] = v & 255; else n.ram[a] = v & 255; }, put = (a, v) => { write(a, v); write(a + 1, v >> 8); };
  const command = op => { const before = read(sym['MT-DONE']); write(sym['MT-COMMAND'], op); for (let i = 0; read(sym['MT-DONE']) === before; i++) { n.instruction(); if (i > 300000) throw Error('no answer'); } };
  n.prgRam.fill(0);
  const cell = (c, r, k) => write(0x6000 + r * COLS + c, k), things = [];
  for (let c = 0; c < COLS; c++) cell(c, rows - 1, KIND.brick);
  for (let k = 0; k < 8; k++) {                                            // a trap, a wall and a snake, eight times
    const r = 3 + 3 * k; cell(20, r, k & 1 ? KIND.arrowLeft : KIND.arrowRight); cell(k & 1 ? 19 : 21, r, KIND.brick);
    for (let c = 10; c < 32; c++) cell(c, r + 1, KIND.brick);
    things.push(THING.snake, k & 1 ? 17 - (k >> 1) : 23 + (k >> 1), r, 0);
  }
  things.forEach((b, i) => write(0x7220 + i, b));
  write(0xA3, COLS); write(0xA4, rows);
  put(0xBD, 352); put(0xBF, rows * 16 - 240);                               // the view is far from them
  put(hero.H_X, 600); put(hero.H_Y, (rows - 2) * 16 - 8); write(hero.H_HP, 4);
  if (blockRow !== undefined) { write(hero.H_BLOCKCOUNT, 1); put(hero.H_BLOCKS, 640); put(hero.H_BLOCKS + 2, blockRow * 16); }
  command(1);
  if (read(TPAIRS) !== 8) throw Error(`${read(TPAIRS)} pairs of trap and snake`);
  const states = [];
  for (let i = 0; i < STEPS; i++) {
    if (i % 4 === 0) write(MDIRTY, 1);
    if (i === 20) for (let k = 0; k < 8; k++) cell(k & 1 ? 19 : 21, 3 + 3 * k, 0);  // the walls go: now all eight shoot, at snakes that are not made yet
    command(2);
    states.push([read(MCOUNT), ...Array.from({ length: 8 }, (_, k) => read(TPT + k) << 8 | read(TPS + k)), ...Array.from({ length: 12 }, (_, k) => read(TSTATE + k))].join(' '));
  }
  return { states, noted: r => read(MBLKROW + r) & 1 };
}
let bad = 0, checks = 0;
for (const rows of [34, 38, 42, 55]) {
  const free = run(rows), wrong = [];
  if (process.env.SHOW) free.states.forEach((s, i) => console.log(i, s));
  if (new Set(free.states.map(s => s.split(' ').slice(9).join())).size < 2) throw Error('no trap fires: the test shows nothing');
  for (let r = 25; r < rows - 1; r++) {
    const b = run(rows, r), step = b.states.findIndex((s, i) => s !== free.states[i]);
    checks++;
    if (step >= 0 || !b.noted(r)) { wrong.push(r); if (wrong.length === 1) console.log(`  block in row ${r}, step ${step}\n    without block ${free.states[step]}\n    with it       ${b.states[step]}`); }
  }
  console.log(`${rows} rows: ${wrong.length ? 'WRONG with the block in rows ' + wrong.join(' ') : 'the traps and snakes do not depend on the block'}`);
  bad += wrong.length;
}
console.log(`${checks} places of the block, ${bad} wrong`);
process.exit(bad ? 1 : 0);
