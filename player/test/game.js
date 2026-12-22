#!/usr/bin/env node
'use strict';
// node player/test/game.js [seeds = 20] [processes = 3]
// node player/test/game.js expect: build/levels/game/expect.bin for game.lua, the same check in MesenCE
// build/mines.nes against pictures drawn here from reference/gen.js and the art files (build/levels/game/art, the state
// that the ROM was made of): every pixel of every frame, standing and scrolling. RAM starts with random bytes.
// Also: the level in RAM although NMI and sound ran, no late frame, a sound tick in every frame, the multiplier untouched by the NMI.
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), { fork } = require('child_process');
const createNes = require('../nes'), { initializeRam } = require('./ram-init'), { encodePng } = require('../../tools/png');
const { generate } = require('../../reference/gen'), { restLooks } = require('../../compiler/game-bank'), { THING } = require('../../compiler/things');
const { pack, compare: compareLevel } = require('./gen');
const root = path.join(__dirname, '../..'), dir = path.join(root, 'build/levels/game'), art = f => fs.readFileSync(path.join(dir, 'art', f));
const SEEDS = Number(process.argv[2] ?? 20), JOBS = Number(process.argv[3] ?? 3), COLS = 42;

const names = JSON.parse(art('looks.json')), rest = restLooks(names);
const looksFile = [art('looks.bin'), art('dark-looks.bin')], palFile = [art('pal.bin'), art('dark-pal.bin')];
const chr = art('chr.bin'), hud = art('hud.bin'), schr = art('schr.bin'), frames = art('frames.bin');
const bits = (tiles, at, x) => (tiles[at] >> (7 - x) & 1) | (tiles[at + 8] >> (7 - x) & 1) * 2;
const stand = JSON.parse(art('sprites.json')).sStandLeft.frames[0], standAt = frames.readUInt16LE(1 + 2 * stand);
const pieces = Array.from({ length: frames[standAt] }, (_, i) => [...frames.subarray(standAt + 1 + 4 * i, standAt + 5 + 4 * i)]);
const signed = v => v << 24 >> 24;

// The LOOK plane as it should be: the generator's, with what lies still in empty cells; the first thing of a cell shows.
function shownLook(g) {
  const look = g.look.slice(), taken = new Set();
  for (let i = 0; g.things[i]; i += 4) {
    const [type, col, row, extra] = g.things.subarray(i, i + 4), at = row * COLS + col;
    if (!rest[type] || g.kind[at] || taken.has(at)) continue;
    taken.add(at);
    look[at] = type === THING.dice ? names['sDice' + extra] : rest[type];
  }
  return look;
}
function drawLevel(g, look, seed, level, cx, cy, out) {
  const dark = +g.flags.dark, table = looksFile[dark], pal = palFile[dark];
  const text = ['', ' '.repeat(2) + `LEVEL ${level}  SEED ${seed.toString(16).toUpperCase().padStart(8, '0')}${dark ? '  DARK' : ''}`, '  START NEXT  SELECT NEW CAVE'];
  for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
    let c = pal[0];
    if (x >= 8 && y < 24) {
      const p = bits(hud, (text[y >> 3].charCodeAt(x >> 3) || 32) * 16 + (y & 7), x & 7);
      if (p) c = pal[8 + p];
    } else if (x >= 8 && y < 231) {
      const wx = x + cx, wy = y - 24 + cy, l = look[(wy >> 4) * COLS + (wx >> 4)], e = table[1024 + l];
      const p = bits(chr, (e & 63) * 4096 + table[((wy >> 3 & 1) * 2 + (wx >> 3 & 1)) * 256 + l] * 16 + (wy & 7), wx & 7);
      if (p) c = pal[(e >> 6) * 4 + p];
    }
    out[y * 256 + x] = c;
  }
  const hx = g.start.col * 16 + 8 - cx, hy = g.start.row * 16 + 8 - cy + 23;
  for (const [dy, tile, attr, dx] of pieces.slice().reverse()) {
    const top = hy + signed(dy), left = hx + signed(dx);
    if (top < 23 || top >= 215 || left < 0 || left > 255) continue;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const p = bits(schr, (tile & 1) * 4096 + (tile & 254) * 16 + (attr & 128 ? 15 - y : y) + ((attr & 128 ? 15 - y : y) & 8), attr & 64 ? 7 - x : x);
      if (p && left + x >= 8 && left + x < 256) out[(top + 1 + y) * 256 + left + x] = pal[16 + (attr & 3) * 4 + p];
    }
  }
}
function drawScreen(name, out) {
  const tiles = art(name + '.chr'), nam = art(name + '.nam'), ex = art(name + '.exram'), pal = palFile[0];
  for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
    const at = (y >> 3) * 32 + (x >> 3), p = bits(tiles, (ex[at] & 63) * 4096 + nam[at] * 16 + (y & 7), x & 7);
    out[y * 256 + x] = p ? pal[(ex[at] >> 6) * 4 + p] : pal[0];
  }
}

// For game.lua: a byte with the number of levels, the hero's pixels (count, then x, y from the place of the hero, piece's y, colour),
// notice and transition, then for each level 7 bytes for the level head, the hero's cell, the lines 0-23 and the whole cave, a byte a pixel.
function expectFile() {
  const picks = [[0x12345678, 1, {}], [3, 2, {}], [9, 3, {}], [3, 3, {}], [1, 2, {}], [0xCAFEBABE, 4, { thiefLevel: 1 }]], out = [], dots = [];
  for (const [dy, tile, attr, dx] of pieces.slice().reverse()) for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
    const v = attr & 128 ? 15 - y : y, p = bits(schr, (tile & 1) * 4096 + (tile & 254) * 16 + v + (v & 8), attr & 64 ? 7 - x : x);
    if (p) dots.push(signed(dx) + x + 128, signed(dy) + 1 + y + 128, signed(dy) + 128, signed(dx) + 128, palFile[0][16 + (attr & 3) * 4 + p]);
  }
  out.push(Buffer.from([picks.length, dots.length / 5 & 255, dots.length / 5 >> 8, ...dots]));
  for (const n of ['notice', 'transition']) { const b = new Uint8Array(61440); drawScreen(n, b); out.push(Buffer.from(b)); }
  for (const [seed, level, state] of picks) {
    const g = generate(seed, level, state), look = shownLook(g), world = Buffer.alloc(672 * 544), part = new Uint8Array(61440), away = { ...g, start: { col: 200, row: 200 } };
    for (let y = 0; y < 544; y += 200) for (let x = 0; x < 672; x += 240) {
      drawLevel(away, look, seed, level, x - 8, y, part);
      for (let j = 0; j < 200 && y + j < 544; j++) for (let i = 0; i < 240 && x + i < 672; i++) world[(y + j) * 672 + x + i] = part[(j + 24) * 256 + i + 8];
    }
    out.push(Buffer.from([seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), 0, g.start.col, g.start.row]), Buffer.from(part.slice(0, 6144)), world);
  }
  fs.writeFileSync(path.join(dir, 'expect.bin'), Buffer.concat(out));
}

function machine() {
  const sym = Object.fromEntries(fs.readFileSync(path.join(dir, 'game.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
  const rom = fs.readFileSync(path.join(root, 'build/mines.nes'));
  // the NMI's rti: the first one behind its call of SOUND_TICK
  const at = a => 16 + a - 0x8000;
  let end = sym.NMI;
  while (!(rom[at(end)] === 0x20 && rom.readUInt16LE(at(end + 1)) === sym.SOUND_TICK)) end++;
  while (rom[at(end)] !== 0x40) end++;
  const s = { sym, ticks: 0, inNmi: false, stolen: 0, begin: 0, spent: 0, vblank: 0, busy: 0, music: 0 };
  const nes = s.nes = createNes(rom, { watch: [sym.SOUND_TICK, sym.NMI, end, sym['MAKE-LEVEL'], sym.VIEW, sym.SEND], writes: [0x5205, 0x5206], onApu(a, v) { if ((a & 0xFF00) === 0x5000 && v & 15) s.music++; },
    onWrite() { if (s.inNmi) s.stolen++; },
    onExec(pc) {
      if (pc === sym.SOUND_TICK) s.ticks++;
      else if (pc === sym.NMI) { s.inNmi = true; s.vblank = nes.cycles; }
      else if (pc === sym.SEND) { if (!s.word('LOADING')) s.busy = Math.max(s.busy, nes.cycles - s.vblank); }
      else if (pc === end) s.inNmi = false;
      else if (pc === sym.VIEW) s.spent = nes.cycles - s.begin;
      else s.begin = nes.cycles;
    } });
  initializeRam(nes, 'random');
  s.word = n => nes.ram[sym[n]] | nes.ram[sym[n] + 1] << 8;
  s.set = (n, v) => { nes.ram[sym[n]] = v; nes.ram[sym[n] + 1] = v >> 8; };
  s.lost = 0; s.frames = 0;
  s.frame = () => { const t = s.ticks; nes.frame(); s.frames++; if (s.ticks === t) s.lost++; };
  return s;
}
const result = { levels: 0, dark: 0, shops: 0, pictures: 0, moving: 0, places: 0, late: 0, lost: 0, stolen: 0, screens: 0, wait: 0, spent: 0, busy: 0, checks: [] };
const want = new Uint8Array(61440);
function same(nes, what) {
  for (let i = 0; i < 61440; i++) if (want[i] !== nes.screen[i]) {
    for (const [n, px] of [['want', want], ['got', nes.screen]]) {
      const d = Buffer.alloc(61440 * 4);
      px.forEach((v, k) => d.writeUInt32BE((createNes.PALETTE[v] * 256 + 255) >>> 0, k * 4));
      fs.writeFileSync(path.join(dir, `fail-${n}.png`), encodePng({ w: 256, h: 240, data: d }));
    }
    let n = 0;
    for (let k = 0; k < 61440; k++) n += want[k] !== nes.screen[k];
    throw Error(`${what}: ${n} pixels differ, first at ${i % 256},${i >> 8}: ${nes.screen[i]}, wanted ${want[i]} (fail-got.png, fail-want.png)`);
  }
  result.pictures++;
}
function untilShown(s) {
  for (let i = 0; s.word('LOADING') || s.word('WISH'); i++) { assert(i < 400, 'no level appears'); s.frame(); if (s.word('MASK') === 10 && s.word('LOADING')) s.sawScreen = (s.sawScreen ?? 0) + 1; }
  s.frame();
}
function checkLevel(s, seed, level, g, what) {
  const { nes } = s, look = shownLook(g), m = nes.prgRam.slice(0, 0x2000);
  for (let i = 0; i < 1428; i++) assert.equal(m[0x910 + i], look[i], `${what}: LOOK at ${i % COLS},${i / COLS | 0}`);
  m.set(g.look, 0x910);
  assert.equal(compareLevel(g, m), undefined, what);
  const now = () => { drawLevel(g, look, seed, level, s.word('DISPX'), s.word('DISPY'), want); same(nes, `${what} camera ${s.word('DISPX')},${s.word('DISPY')}`); };
  now();
  result.levels++; result.dark += g.flags.dark; result.shops += !!g.flags.shop; result.spent = Math.max(result.spent, s.spent);
  return now;
}
function tour(s, now, rnd) { // with the pad through the cave, then to two places at once in x and y
  const { nes } = s;
  let x = s.word('DISPX'), y = s.word('DISPY');
  const step = () => {
    s.frame(); now();
    const nx = s.word('DISPX'), ny = s.word('DISPY');
    assert(Math.abs(nx - x) <= 8 && Math.abs(ny - y) <= 8, 'the camera jumps');
    result.moving += nx !== x || ny !== y; x = nx; y = ny;
  };
  for (let k = 0; k < 4; k++) { nes.pad = [1, 2, 4, 8, 5, 6, 9, 10][rnd(8)] | [0, 0x40, 0x80][rnd(3)]; for (let i = 0; i < 22; i++) step(); }
  nes.pad = 0;
  for (let k = 0; k < 2; k++) {
    const to = [[0, 416, rnd(417)][rnd(3)], [0, 336, rnd(337)][rnd(3)]];
    s.set('TARGETX', to[0]); s.set('TARGETY', to[1]);
    for (let i = 0; x !== to[0] || y !== to[1]; i++) { assert(i < 60, 'the camera does not arrive'); step(); }
    step(); result.places++;
  }
}
function job(from, to) {
  const s = machine(), { nes } = s;
  let seedOfPlaces = 77 + from;
  const rnd = n => ((seedOfPlaces = (Math.imul(seedOfPlaces, 1664525) + 1013904223) >>> 0) >>> 8) % n;
  for (let i = 0; i < 20; i++) s.frame();
  drawScreen('notice', want); same(nes, 'notice'); result.screens++;
  s.lost = 0;
  const ask = (seed, level, state) => {
    const h = 0x1AA0;
    [seed, seed >>> 8, seed >>> 16, seed >>> 24, level, pack(state), state.isDamsel ? 1 : state.isTunnelMan ? 2 : 0].forEach((v, i) => { nes.prgRam[h + i] = v; });
    s.set('WISH', 3); s.frames = 0;
    untilShown(s); result.wait = Math.max(result.wait, s.frames);
  };
  for (let i = from; i < to; i++) {
    // any seed; every fifth place takes the next dark level, every fourth a cave with a thief
    let seed = Math.imul(i + 1, 0x9E3779B1) >>> 0;
    const level = 1 + i % 4, state = i % 4 === 3 ? { thiefLevel: 1 } : i % 8 === 1 ? { murderer: true, isDamsel: true } : {};
    if (i % 5 === 1 && level > 1) while (!generate(seed, level, state).flags.dark) seed = (seed + 1) >>> 0;
    const g = generate(seed, level, state);
    ask(seed, level, state);
    tour(s, checkLevel(s, seed, level, g, `seed ${seed} level ${level}`), rnd);
    result.late += nes.ram[s.sym.LATE];
    if (i % 5 === 0) { // the buttons: START to the next level, over the picture between levels; SELECT to a new cave
      s.sawScreen = 0; nes.pad = 0x10; s.frame(); s.frame(); nes.pad = 0;
      if (level < 4) {
        for (let k = 0; k < 20 && s.word('MASK') !== 10; k++) s.frame();
        s.frame(); s.frame();
        drawScreen('transition', want); if (nes.palette[14] === palFile[0][14]) { same(nes, 'transition'); result.screens++; } else throw Error('wrong palette between levels');
        untilShown(s);
        checkLevel(s, seed, level + 1, generate(seed, level + 1, g.state), `START after seed ${seed} level ${level}`);
      }
      nes.pad = 0x20; s.frame(); s.frame(); nes.pad = 0; untilShown(s);
      const n = nes.prgRam.readUInt32LE?.(0x1AA0) ?? (nes.prgRam[0x1AA0] | nes.prgRam[0x1AA1] << 8 | nes.prgRam[0x1AA2] << 16 | nes.prgRam[0x1AA3] << 24) >>> 0;
      assert.notEqual(n, seed); assert.equal(nes.prgRam[0x1AA4], 1);
      checkLevel(s, n, 1, generate(n, 1, {}), 'SELECT after seed ' + seed);
      result.late += nes.ram[s.sym.LATE];
    }
  }
  assert(s.music > 100, 'no music');
  result.busy = Math.round(s.busy); result.lost = s.lost; result.stolen = s.stolen;
  assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; '));
}
if (process.argv[2] === 'expect') expectFile();
else if (process.send) {
  process.on('message', ([from, to]) => {
    try { job(from, to); } catch (e) { result.checks.push(e.message); }
    process.send(result, () => process.disconnect());
  });
} else {
  const t = Date.now(), all = { ...result, checks: [] };
  let open = JOBS;
  for (let j = 0; j < JOBS; j++) {
    const p = fork(__filename);
    let r = null;
    p.on('message', m => { r = m; });
    p.on('exit', code => {
      if (!r) all.checks.push(`process ${j} ended with ${code} and no result`);
      else for (const k in all) if (k === 'checks') all.checks.push(...r.checks); else all[k] = k === 'wait' || k === 'spent' || k === 'busy' ? Math.max(all[k], r[k]) : all[k] + r[k];
      if (--open) return;
      const good = !all.checks.length && !all.late && !all.stolen && all.levels >= SEEDS;
      console.log(`${good ? 'ok  ' : 'FAIL'} ${all.levels} levels (${all.dark} dark, ${all.shops} with a shop), ${all.pictures} pictures equal, ${all.moving} of them while scrolling, ${all.places} places, ${all.screens} still screens (${((Date.now() - t) / 1000).toFixed(0)} s)`);
      console.log(`     late frames ${all.late}; frames without a sound tick ${all.lost}; multiplier used inside the NMI ${all.stolen}; longest generation ${(all.spent / 1789.773).toFixed(0)} ms, longest wait for a level ${all.wait} frames`);
      console.log(`     fullest frame: ${all.busy} of 29,780 cycles, NMI and sound in it`);
      for (const c of all.checks) console.log('     ' + c);
      process.exitCode = good ? 0 : 1;
    });
    p.send([Math.floor(SEEDS * j / JOBS), Math.floor(SEEDS * (j + 1) / JOBS)]);
  }
}
