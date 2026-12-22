#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node player/test/mobs.js [runs] [first seed]: the creatures of forth/forth/mobs.fth against reference/creatures.js.
// A run is a made level with its creatures, 900 steps (30 s). Before every step the hero, the view, the push blocks and the
// map are written into the console; everything about the creatures it must work out alone, from the first step to the last.
// After every step each creature (all fields, in order), the random numbers and what the hero suffered must be the same.
// To make things happen, the hero is now and then put near a creature, blocks are shoved and cells blown away.
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const H = require('../../reference/hero'), C = require('../../reference/creatures');
const { createMap } = require('../../reference/hero-map'), { generate } = require('../../reference/gen');
const { KIND, kindFlags } = require('../../compiler/kinds'), { things, THING } = require('../../compiler/things');
const args = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number);
const RUNS = args[0] || 20, FIRST = args[1] || 1, STEPS = Number(process.env.MOBS_STEPS || 900);
const dir = process.env.MOBS_DIR || path.join(__dirname, '../../build/mobs');
const rom = fs.readFileSync(path.join(dir, 'mobs.nes'));
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = symbols('mobs-test.sym'), bank = symbols('mobs.sym');
const hero = Object.fromEntries(fs.readFileSync(path.join(dir, 'hero-names.fth'), 'latin1').split('\n').filter(l => l.includes('CONSTANT')).map(l => [l.split(' ')[2], parseInt(l, 16)]));

// thing numbers and creature names
const NAMES = { [THING.snake]: 'snake', [THING.bat]: 'bat', [THING.spiderHang]: 'spiderHang', 0xE0: 'spider' };
const PLACED = new Set([THING.snake, THING.bat, THING.spiderHang]);

// --- cycles, taken at the calls inside MOBS_STEP ---
const code = fs.readFileSync(path.join(dir, 'mobs-15.bin'));
const calls = new Map(), returns = new Set();
for (const [word, name] of [['MSNAKE', 'snake'], ['MBAT', 'bat'], ['MHANG', 'spiderHang'], ['MSPIDER', 'spider']]) {
  calls.set(bank[word], name);
  let found = 0;
  for (let a = bank.MOBS_STEP - 0xC000; a < code.length - 6; a++) if (code[a] === 0x20 && (code[a + 1] | code[a + 2] << 8) === bank[word]) { returns.add(0xC000 + a + 3); found++; }
  if (found !== 1) throw Error('calls of ' + word + ': ' + found);
}
const costs = {};
const cost = (name, c) => { const p = costs[name] ??= { count: 0, sum: 0, max: 0 }; p.count++; p.sum += c; if (c > p.max) p.max = c; };
let who = '', began = 0, looked = false, slowly = false, stepBegan = 0, stepCost = 0;
const n = createNes(rom, { fast: true, watch: [...calls.keys(), ...returns, bank.MLOOK, bank.MSLOW, bank.MOBS_STEP, sym.MOBS_BANK], onExec(pc) {
  if (calls.has(pc)) { who = calls.get(pc); began = n.cycles; looked = slowly = false; }
  else if (pc === bank.MLOOK) looked = true;
  else if (pc === bank.MSLOW) slowly = true;
  else if (pc === bank.MOBS_STEP) stepBegan = n.cycles;
  else if (pc === sym.MOBS_BANK) { if (stepBegan) { stepCost = n.cycles - stepBegan; stepBegan = 0; } }
  else if (who) { cost(who + (slowly ? ', block off the grid' : looked ? ', new cell' : ', same cell'), n.cycles - began); cost(who + ', all', n.cycles - began); cost('creature, all', n.cycles - began); who = ''; }
} });
for (let i = 0; i < 10; i++) n.frame();

const read = a => a >= 0x6000 ? n.prgRam[a - 0x6000] : n.ram[a];
const write = (a, v) => { if (a >= 0x6000) n.prgRam[a - 0x6000] = v; else n.ram[a] = v; };
const word = a => read(a) | read(a + 1) << 8, signed = v => v << 16 >> 16;
const setWord = (a, v) => { write(a, v & 255); write(a + 1, v >> 8 & 255); };
function command(op) {
  const done = word(sym['MT-DONE']);
  write(sym['MT-COMMAND'], op);
  for (let guard = 0; word(sym['MT-DONE']) !== (done + 1 & 0xFFFF); guard++) {
    n.instruction();
    if (guard > 300000) throw Error('no answer ' + JSON.stringify(n.state));
  }
}

const O = Object.fromEntries('OTYPE OFL OXL OXH OYL OYH OVXL OVXH OVYL OVYH OSTATUS OHP OFACE OSOURCE MSTAT MTIME'.split(' ').map(k => [k, bank[k]]));
for (const [k, v] of Object.entries({ OTYPE: 0x74A0, OFL: 0x74E0, OXL: 0x7520, OXH: 0x7560, OYL: 0x75A0, OYH: 0x75E0, OVXL: 0x7620, OVXH: 0x7660, OVYL: 0x76A0,
  OVYH: 0x76E0, OHP: 0x77E0, OFACE: 0x7820, OSOURCE: 0x7A60, MSTAT: 0x7920, MTIME: 0x7760 })) O[k] ??= v;
const MORDER = 0x6830, MCOUNT = 0x68D8, MDIRTY = 0x68D9, MRANDOM = 0x68DA, LOGICX = 0xBD, LOGICY = 0xBF, THINGS = 0x7220;
const wide = (l, h, s) => signed(read(O[l] + s) | read(O[h] + s) << 8);
const creature = s => ({
  type: NAMES[read(O.OTYPE + s)], x: wide('OXL', 'OXH', s), y: wide('OYL', 'OYH', s), vx: wide('OVXL', 'OVXH', s), vy: wide('OVYL', 'OVYH', s),
  status: read(O.MSTAT + s), counter: read(O.MTIME + s), facing: read(O.OFACE + s) ? 1 : -1, hp: read(O.OHP + s), active: !!(read(O.OFL + s) & 1),
  source: read(O.OSOURCE + s) });
const plain = o => ({ type: o.type, x: o.x, y: o.y, vx: o.vx, vy: o.vy, status: o.status, counter: o.counter, facing: o.facing, hp: o.hp, active: o.active, source: o.source });

const HERO = { x: 'H_X', y: 'H_Y', vx: 'H_VX', vy: 'H_VY', state: 'H_STATE', half: 'H_HALF', top: 'H_TOP', time: 'H_TIME', hp: 'H_HP', stunTimer: 'H_STIMER',
  stunned: 'H_STUN', dead: 'H_DEAD', fallTimer: 'H_FALL', invincible: 'H_INVINCIBLE' };
const ODDS = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];
const seen = {}, note = k => { seen[k] = (seen[k] || 0) + 1; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const full = Object.keys(hero).length;
if (full < 20) throw Error('hero names: ' + full);

let creatureSteps = 0, compared = 0, steps = 0, mostActive = 0;
function run(seed) {
  let s = seed * 0x9E3779B1 >>> 0 || 1;
  const rand = m => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % m; };   // the test's own chances
  const level = 1 + seed % 4, data = generate(seed, level), { cols, rows } = data;
  const kind = data.kind.slice(), map = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]));
  // random numbers of play, CONTRACTS.md, in the open
  let x = (seed ^ level * 0x9E37) & 65535 || 1, w = seed >>> 16 & 65535;
  const roll = m => { x = (x ^ x << 7) & 65535; x ^= x >>> 9; x = (x ^ x << 8) & 65535; w = w + 0x6487 & 65535; return Math.floor((x + w & 65535) * m / 65536); };
  for (let i = 0; i < (data.rolls || 0); i++) roll(1);

  const objects = [], h = H.createHero(data.start.col * 16 + 8, data.start.row * 16 + 8);
  const world = { map, hero: h, objects, roll, level, time: 0, viewX: 0, viewY: 0, equipment: {}, stats: { kills: 0 }, KIND, blood() {}, drop() {},
    remove(o) { o.dead = true; },
    spawn(type, px, py, props = {}) {
      const o = { id: objects.length, type, x: px, y: py, vx: 0, vy: 0, dead: false, age: 0, source: 255, ...C.init(type, roll, props), ...props };
      objects.push(o);
      return o;
    } };
  const camera = () => {
    world.viewX = clamp(h.x < world.viewX + 128 ? h.x - 128 : h.x > world.viewX + 192 ? h.x - 192 : world.viewX, 0, Math.max(0, cols * 16 - 320));
    world.viewY = clamp(h.y < world.viewY + 96 ? h.y - 96 : h.y > world.viewY + 144 ? h.y - 144 : world.viewY, 0, Math.max(0, rows * 16 - 240));
  };
  for (let i = 0; i < kind.length; i++) if (kind[i] === KIND.pushBlock) {
    kind[i] = KIND.empty; map.cellFlags[i] = 0;
    map.blocks.push({ x: i % cols * 16, y: (i / cols | 0) * 16, w: 16, h: 16, vy: 0, movable: true });
  }
  const list = [];
  for (let i = 0; i < data.things.length && data.things[i]; i += 4) if (PLACED.has(data.things[i])) {
    const t = things[data.things[i]], source = list.length / 4;
    world.spawn(NAMES[data.things[i]], data.things[i + 1] * 16 + t.dx, data.things[i + 2] * 16 + t.dy, { extra: data.things[i + 3], category: t.category, source });
    list.push(...data.things.slice(i, i + 4));
  }
  const sleeping = new Map(objects.map(o => [o.source, JSON.stringify(plain(o))]));

  // the console's side
  n.prgRam.fill(0);
  n.prgRam.set(kind, 0);
  n.prgRam.set(list, THINGS - 0x6000);
  write(0xA3, cols); write(0xA4, rows);
  setWord(MRANDOM, x); setWord(MRANDOM + 2, w);
  const putBlocks = () => { write(hero.H_BLOCKCOUNT, map.blocks.length); map.blocks.forEach((b, i) => { setWord(hero.H_BLOCKS + 4 * i, b.x); setWord(hero.H_BLOCKS + 4 * i + 2, b.y); }); };
  putBlocks();
  command(1);
  if (read(MDIRTY) !== 1) throw Error('MOBS-INIT');
  const empty = (c, r) => { const i = r * cols + c; if (kind[i] === KIND.empty) return; kind[i] = KIND.empty; map.cellFlags[i] = 0; write(0x6000 + i, 0); write(MDIRTY, 1); };

  let pad = 0, hold = 0, shove = 0, shoved = null, shoveBy = 1, deadFor = 0;
  for (let t = 0; t < STEPS; t++) {
    // --- hero, view, blocks, map: both sides get them ---
    if (!hold--) {
      hold = rand(22) + 1; pad = [0, H.PAD.LEFT, H.PAD.RIGHT, H.PAD.UP, H.PAD.DOWN][rand(5)];
      if (rand(4) === 0) pad |= H.PAD.A;
      if (rand(3) === 0) pad |= H.PAD.B;
    }
    world.time++;
    const before = JSON.stringify(map.blocks);   // the hero pushes them too
    H.step(h, map, pad);
    if (h.time !== world.time) throw Error('the clocks differ');
    if (h.dead && ++deadFor > 60) { h.dead = false; h.hp = 4; deadFor = 0; }
    if (rand(90) === 0) {
      const near = objects[rand(Math.max(1, objects.length))];
      for (let k = 0; near && k < 20; k++) {
        const under = near.type === 'spiderHang' && k < 15;   // at the edges of where it drops
        const hx = clamp(near.x + 8 + (under ? rand(20) - 10 : rand(140) - 70), 24, cols * 16 - 24), hy = clamp(near.y + (under ? 100 + rand(20) : rand(140) - 60), 24, rows * 16 - 24);
        if (map.hit(hx - 5, hy - 8, 10, 16)) continue;
        h.x = hx; h.y = hy; h.vx = 0; h.vy = rand(1500) - 500; h.state = H.STATE.FALLING; h.fallTimer = rand(40); h.invincible = rand(3) ? 0 : 10;
        note('hero put near a creature'); break;
      }
    }
    camera();
    if (!shove && map.blocks.length && rand(40) === 0) { shoved = map.blocks[rand(map.blocks.length)]; shove = rand(40) + 1; shoveBy = rand(2) ? 1 : -1; }
    if (shove) { shove--; map.push(shoved, shoveBy); }
    let still = null;
    if (rand(150) === 0 && map.blocks.length && objects.length) {   // a block over a creature, on the grid or not
      const b = map.blocks[rand(map.blocks.length)], at = objects[rand(objects.length)], grid = rand(2) ? -16 : -1;
      const bx = at.x + rand(24) - 12 & grid, by = at.y + rand(24) - 12 & grid;
      if (!map.hit(bx, by, 16, 16, 1, b)) { b.x = bx; b.y = by; b.vy = 0; if (grid === -16) still = b; note('block put over a creature'); }
    }
    for (const b of map.blocks) if (b !== still) {   // one on the grid stays there for this step
      const fall = H.gap(map, b.x, b.y, 16, 16, 'y', Math.max(1, Math.round(b.vy / 256)), 1, b).distance;
      b.y += fall; b.vy = fall ? Math.min(2048, b.vy + 154) : 0;
    }
    if (JSON.stringify(map.blocks) !== before) { putBlocks(); write(MDIRTY, 1); note('steps with a block moving'); }
    if (rand(120) === 0 && objects.length) {
      const at = objects[rand(objects.length)], c0 = (at.x >> 4) + rand(5) - 2, r0 = (at.y >> 4) + rand(5) - 2;
      for (let r = r0; r < r0 + 2; r++) for (let c = c0; c < c0 + 2; c++) if (c > 0 && r > 0 && c < cols - 1 && r < rows - 1 && map.flags(c, r) & 2) {
        empty(c, r);
        if (kind[(r - 1) * cols + c] === KIND.spikes) empty(c, r - 1);
      }
      note('blasts');
    }
    for (const [key, name] of Object.entries(HERO)) setWord(hero[name], Number(h[key]));
    ODDS.forEach((p, i) => write(hero.H_PHASES + i, h.time % p));
    setWord(LOGICX, world.viewX); setWord(LOGICY, world.viewY);

    // --- one step on both sides ---
    const old = objects.map(plain), oldHero = { ...h };
    for (const o of objects.slice()) if (!o.dead) {
      const was = plain(o);
      C.step(o, world);
      if (o.active) creatureSteps++;
      if (o.dead) note(o.type + (h.vy <= -1024 && h.fallTimer === 0 && was.y > h.y - 8 ? ' gone, stomp likely' : o.type === 'spiderHang' && objects.at(-1).type === 'spider' ? ' drops' : ' gone, crushed or spiked'));
      else if (o.status !== was.status) note(`${o.type} ${was.status} to ${o.status}`);
      if (o.type === 'spider' && o.vy < -400 && was.vy >= -400) note('spider hops');
    }
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    if (h.hp < oldHero.hp) note('hero hurt');
    command(2);
    steps++;
    const active = objects.filter(o => o.active).length;
    mostActive = Math.max(mostActive, active);
    cost('a step, all', stepCost);
    if (!active) cost('a step, none awake', stepCost);

    // --- the same? ---
    const got = Array.from({ length: read(MCOUNT) }, (_, i) => creature(read(MORDER + i)));
    const known = new Set(got.map(o => o.source)), want = [];
    for (const o of objects) {
      if (o.source === 255 || known.has(o.source)) want.push(plain(o));
      else if (JSON.stringify(plain(o)) !== sleeping.get(o.source)) fail('not made in the console', plain(o));
    }
    function fail(what, more) {
      console.log(JSON.stringify({ seed, step: t, what, more, before: old, hero: oldHero, blocks: map.blocks.filter(b => got.some(o => Math.abs(o.x - b.x) < 48 && Math.abs(o.y - b.y) < 48)), got, want }, null, 1));
      throw Error(`seed ${seed} step ${t}: ${what}`);
    }
    if (got.length !== want.length) fail('number of creatures', [got.length, want.length]);
    for (let i = 0; i < got.length; i++) for (const k of Object.keys(want[i])) { compared++; if (got[i][k] !== want[i][k]) fail(`${want[i].type} ${i} ${k}`, [got[i][k], want[i][k]]); }
    if (word(MRANDOM) !== x || word(MRANDOM + 2) !== w) fail('random numbers', [word(MRANDOM), x, word(MRANDOM + 2), w]);
    for (const [key, name] of Object.entries(HERO)) { compared++; if (signed(word(hero[name])) !== Number(h[key])) fail('hero ' + key, [signed(word(hero[name])), Number(h[key])]); }
  }
}
const start = Date.now();
for (let i = 0; i < RUNS; i++) run(FIRST + i);
console.log(`seeds ${FIRST} to ${FIRST + RUNS - 1}: ${RUNS} runs, ${steps} steps, ${creatureSteps} steps of awake creatures, at most ${mostActive} awake; ${compared} values the same; ${Math.round((Date.now() - start) / 1000)} s`);
console.log('cycles: mean, max, count');
for (const k of Object.keys(costs).sort()) console.log(`  ${k.padEnd(34)} ${String(Math.round(costs[k].sum / costs[k].count)).padStart(6)} ${String(Math.round(costs[k].max)).padStart(6)} ${String(costs[k].count).padStart(8)}`);
console.log('seen: ' + Object.keys(seen).sort().map(k => `${k} ${seen[k]}`).join('; '));
