#!/usr/bin/env node
'use strict';
// Prepare a frame-indexed cross-emulator recording of the real cartridge.
// node player/test/game-replay.js jungle|ice|temple|title|between|ending [power seed]
// ROOT=$PWD REPLAY=build/engine/replay-full-CASE-SEED $MESEN --testRunner player/test/game-replay.lua ROM ...
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const createNes = require('../nes');
const { pack } = require('./gen'), { pack2 } = require('./gen-areas');
const { KIND, kindFlags, flags } = require('../../compiler/kinds');
const root = path.join(__dirname, '../..');
const kind = process.argv[2], seed = Number(process.argv[3] || 1);
const areas = { jungle: [5, 8], ice: [9, 12], temple: [13, 15] };
assert(areas[kind] || ['title', 'between', 'ending'].includes(kind), 'unknown replay');
assert(Number.isInteger(seed) && seed > 0 && seed <= 0xffffffff, 'bad power seed');
const prefix = path.join(root, 'build/engine', `replay-full-${kind}-${seed}`);
const rom = fs.readFileSync(path.join(root, areas[kind] ? 'build/mines.nes' : 'build/title/title.nes'));
const readSym = file => Object.fromEntries(fs.readFileSync(path.join(root, file), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = readSym(areas[kind] ? 'build/levels/game/game.sym' : 'build/title/game.sym');
const rooms = Object.fromEntries(['title', 'scores', 'between', 'ending', 'credits'].map(n => [n, readSym(`build/title/${n}.sym`)]));
const address = (name, room = 'game') => {
  const a = typeof name === 'number' ? name : (rooms[room]?.[name] ?? sym[name]);
  assert(Number.isInteger(a) && (a < 0x800 || a >= 0x6000 && a < 0x8000), `bad RAM field ${room}.${name}: ${a}`);
  return a;
};
const PAD = { right: 1, left: 2, up: 8, start: 16, b: 64, a: 128 };
const banks = { title: 0xd7, scores: 0xd5, between: 0xd0, ending: 0xd6, credits: 0xbe };
const drawNames = { title: 'TL-DRAW', scores: 'SC-DRAW', between: 'BT-DRAW', ending: 'EN-DRAW', credits: 'CR-DRAW' };
const draws = Object.fromEntries(Object.keys(banks).map(n => [n, 0]));
const drawAddresses = Object.fromEntries(Object.entries(drawNames).map(([n, word]) => [n, rooms[n][word]]));
const titleTrace = process.env.REPLAY_TRACE_TITLE === '1';
const titleTraceFields = [['H_X',2],['H_Y',2],['H_VX',2],['H_VY',2],['H_STATE',1],['H_TIME',2],['IN',1],['ANIM',1],['ANIMAT',2],['ANIMSPEED',2],['PREV1',1],['PREV2',1],['FRAMENO',1],['WASFAST',1],['H_WHIPTIMER',1],['H_PUSH',2],['KINDROW',1],['KINDPTR',2],['TL_OAM',1],['TICKS',2]];
const hex = n => n.toString(16);
const bytes = (v, n) => Array.from({ length: n }, (_, i) => v >>> (8 * i) & 255);
const read = (m, a) => a < 0x800 ? m.ram[a] : m.prgRam[a - 0x6000];
const bank = () => read(nes, sym.MAPPER_BANK);
function val(name, n = 1, room = 'game') {
  const a = address(name, room);
  let v = 0;
  for (let i = 0; i < n; i++) v += read(nes, a + i) * 2 ** (8 * i);
  return v;
}
const waiting = () => val('LOADING', 2) !== 0 || val('WISH', 2) !== 0;
const plan = [], pictures = [], hardwareOam = [], history = [];
let notice = false, plays = 0, frame = 0, boundary, checkpoints = 0, ramBytes = 0;
const audit = { active: 0, forced: 0, irqPrep: 0, parallax: 0, hblank: 0, preRender: 0, renderingData: 0, samples: [], splits: {}, splitFrames: 0, movedFrames: 0, dotMin: 341, dotMax: 0 };
let mask = 0, splitLine, lastSplit;
const auditWrites = [0x2000, 0x2001, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x4014, 0x5104];
const nes = createNes(rom, { fast: false, powerOnSeed: Math.imul(seed, 0x9e3779b9) >>> 0, ppuPhase: (seed - 1) % 3,
  watch: [sym['WAIT-START'], sym['PLAY-STEP'], ...Object.values(drawAddresses), ...(titleTrace ? [rooms.title.TL_FIRE] : [])], writes: auditWrites,
  onExec(pc) {
    if (pc === sym['WAIT-START'] && bank() === 0x9b) notice = true;
    if (pc === sym['PLAY-STEP']) plays++;
    for (const [room, addr] of Object.entries(drawAddresses)) if (pc === addr && bank() === banks[room]) draws[room]++;
    if (titleTrace && bank() === banks.title && (pc === drawAddresses.title || pc === rooms.title.TL_FIRE)) {
      const phase = pc === drawAddresses.title ? 'draw' : 'fire';
      console.log(`TITLESTATE ${draws.title} ${phase} frame ${frame} ` + titleTraceFields.map(([name,n]) => `${name}=${val(name,n,'title').toString(16)}`).join(' '));
    }
  },
  onWrite(a, v) {
    const { line, dot, pc } = nes.state;
    const irq = pc >= sym.IRQ && pc < sym.SEND;
    const parallax = bank() === banks.credits && a === 0x2005 && pc >= rooms.credits.EN_SPLITS && pc < rooms.credits.EN_ANIMAL;
    if (a === 0x5104 && v === 1 && line >= 0 && line < 240 && irq) {
      splitLine = line; audit.splits[line] = (audit.splits[line] || 0) + 1;
      audit.dotMin = Math.min(audit.dotMin, dot); audit.dotMax = Math.max(audit.dotMax, dot);
    }
    const data = a === 0x2007 || a === 0x2004 || a === 0x4014;
    const rendering = !!(mask & 0x18);
    if (a !== 0x5104 && rendering && line >= 0 && line < 240 && dot >= 257) audit.hblank++;
    if (a !== 0x5104 && rendering && line === -1) audit.preRender++;
    if (data && rendering && line < 240) audit.renderingData++;
    if (a !== 0x5104 && line >= 0 && line < 240 && dot < 257) {
      const active = !!(mask & 0x18); audit[active ? 'active' : 'forced']++;
      if (active && irq) audit.irqPrep++;
      if (active && parallax) audit.parallax++;
      if (audit.samples.length < 12 && active && !irq && !parallax) audit.samples.push({ frame, line, dot, pc: hex(pc), addr: hex(a), value: v });
    }
    if (a === 0x2001) mask = v;
  },
  onFrame(n) {
    boundary = { ram: n.ram.slice(), prgRam: n.prgRam.slice(0, 0x2000), oam: n.oam.slice() };
    if (splitLine !== undefined) {
      audit.splitFrames++;
      if (lastSplit !== undefined && lastSplit !== splitLine) audit.movedFrames++;
      lastSplit = splitLine;
    }
    splitLine = undefined;
  }
});
function tick(pad = 0) { plan.push(`F ${pad}`); nes.pad = pad; nes.frame(); frame++; }
function dwell(n, pad = 0) { for (let i = 0; i < n; i++) tick(pad); }
function until(label, condition, limit, pad = () => 0) {
  for (let i = 0; !condition(); i++) { assert(i < limit, `${label}: timeout at frame ${frame}, bank ${hex(bank())}, PC ${hex(nes.state.pc)}, level ${val('HLEVEL')}, LOADING ${val('LOADING', 2)}, WISH ${val('WISH', 2)}`); tick(pad(i)); }
}
function poke(name, value, n = 1, room) {
  const a = address(name, room);
  bytes(value, n).forEach((b, i) => { const at = a + i; if (at < 0x800) nes.ram[at] = b; else nes.prgRam[at - 0x6000] = b; plan.push(`W ${hex(at)} ${hex(b)}`); });
}
function check(label, fields = [], room = 'game') {
  assert(!nes.fast, 'pixel checkpoint requires full rendering');
  const ranges = [['MAPPER_BANK', 1], ...fields].map(([name, n]) => {
    const a = address(name, room), data = Buffer.from(Array.from({ length: n }, (_, i) => read(boundary, a + i)));
    ramBytes += n;
    return `${hex(a)}:${data.toString('hex')}:${typeof name === 'number' ? hex(name) : name}`;
  });
  const offset = pictures.length * 122880;
  const pixels = Buffer.alloc(122880);
  nes.screen.forEach((c, i) => pixels.writeUInt16LE(c, i * 2));
  pictures.push(pixels);
  hardwareOam.push(Buffer.from(boundary.oam), Buffer.from(boundary.ram.subarray(0x200, 0x300)));
  plan.push(`C ${frame} ${label} ${offset} ${ranges.join(' ')}`);
  history.push(`${frame} ${label}`); checkpoints++;
}
const hero = [['H_X', 2], ['H_Y', 2], ['H_VX', 2], ['H_VY', 2], ['H_STATE', 1], ['H_HP', 2], ['H_DEAD', 1]];
const game = [...hero, ['FRAMENO', 1], ['CAMX', 2], ['CAMY', 2], ['MODE', 1], ['MRANDOM', 4], ['HEAD', 7], ['MONEY', 3], ['BOMBS', 1], ['LIFE', 1]];
const title = [ ['TL_STATE', 1], ['TL_EVENT', 1], ['TL_WHO', 1], ['TL_A0', 4], ['TL_FY', 2], ['TL_FVY', 2]];
const scores = [...hero, ['SC_EVENT', 1], ['SC_EXIT', 1], ['SC_COUNTER', 1], ['SC_SHAKE', 1], ['SC_SCROLL', 1], [0x7e50, 16]];
const between = [['BT_PHASE', 1], ['BT_EVENT', 1], ['BT_HURRY', 1], ['BT_COUNTED', 3], ['BT_X', 1], ['BT_IMAGE', 1], ['BT_DAMSEL', 1], ['MONEY', 3], ['LIFE', 1]];
const ending = [['EN_SCENE', 1], ['EN_NEXT', 1], ['EN_STATUS', 1], ['EN_COUNT', 3], ['EN_VIEW', 2], ['EN_VIEWY', 1], ['EN_SEED', 2], ['MONEY', 3]];
const credits = [['CR_PAGE', 1], ['CR_DARK', 1], ['CR_GROUND', 1], ['CR_HILLS', 2], ['CR_ON', 2], ['CR_X', 2], ['CR_XH', 2], ['CR_PART', 2], ['CR_IMAGE', 2], ['EN_SEED', 2]];
function gameCheck(label, map = false) {
  const fields = [...game, ['ROWS', 1], ['OTYPE', 64]];
  const objectFields = ['OXL', 'OXH', 'OYL', 'OYH', 'OVXL', 'OVXH', 'OVYL', 'OVYH', 'OFL', 'OSTATUS', 'OSOURCE'];
  for (let i = 0; i < 64; i++) if (read(boundary, sym.OTYPE + i)) for (const name of objectFields) fields.push([sym[name] + i, 1]);
  if (map) {
    const cells = read(boundary, sym.ROWS) * 42;
    assert(cells > 0 && cells <= 42 * 55, `bad map height: ${cells / 42}`);
    fields.push(['KIND', cells], ['LOOK', cells]);
  }
  check(label, fields);
}
function load(level, number, state = {}) {
  const before = plays;
  poke('HEAD', number, 4); poke('HLEVEL', level); // HEAD bytes 0-3 are the seed
  poke(sym.HEAD + 5, pack(state)); poke(sym.HEAD + 6, state.isDamsel ? 1 : state.isTunnelMan ? 2 : 0);
  poke('GEN_STATE', pack2(state)); poke('LIFE', 4); poke('WANTED', state.thiefLevel || 0);
  for (const n of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN']) poke(n, 0);
  poke('KALI_FAVOR', 0, 2); poke('WISH', 3, 2);
  until(`load level ${level}`, () => plays > before && !waiting() && val('HLEVEL') === level, 600);
  dwell(4); gameCheck(`level-${level}-loaded`, true);
}
function areaTour() {
  for (let level = areas[kind][0]; level <= areas[kind][1]; level++) {
    const i = level - 5 + 11 * (seed - 1), state = i % 8 === 3 || i % 8 === 4 ? { thiefLevel: 1 } : i % 8 === 2 ? { thiefLevel: 2 } : {};
    load(level, Math.imul(i + 1, 0x9e3779b1) >>> 0, state);
    for (let k = 0; k < 96; k++) {
      tick((k < 40 ? PAD.right : k < 75 ? PAD.left : 0) | (k % 30 < 9 ? PAD.a : 0));
      if (k % 24 === 23) { assert.equal(val('HLEVEL'), level, 'level changed during replay'); assert(!waiting(), 'level left during replay'); gameCheck(`level-${level}-play-${k + 1}`); }
    }
  }
}
function titleTour() {
  dwell(2, PAD.start); dwell(1);
  until('title room', () => bank() === banks.title && val('TL_STATE', 1, 'title') > 0, 300);
  let ready = false;
  for (let k = 0; !ready || bank() === banks.title; k++) {
    assert(k < 900, 'title did not leave');
    const state = bank() === banks.title ? val('TL_STATE', 1, 'title') : 0, x = val('H_X', 2);
    if (state && draws.title && k % 24 === 0) check(`title-${k}`, [...title, ...(val('TL_WHO', 1, 'title') === 2 ? hero : [['H_Y', 2]])], 'title');
    ready ||= state === 3;
    tick(k < 20 ? 0 : state !== 3 ? (k & 8 ? PAD.start : 0) : x > 0x4b ? PAD.left : x < 0x45 ? PAD.right : PAD.up);
  }
  until('first game', () => plays > 0 && !waiting() && val('HLEVEL') === 1, 600);
  dwell(4); gameCheck('first-level', true);
  dwell(40, PAD.right); dwell(12); gameCheck('before-death');
  // Use the same directed spike placement as the gameplay replay, leaving the
  // actual collision, damage, death countdown and score transitions to the ROM.
  const cells = nes.prgRam.subarray(0, val('ROWS') * 42);
  const spike = cells.findIndex((v, i) => v === KIND.spikes && i >= 126 && [1, 2, 3].every(r => !(kindFlags[cells[i - r * 42]] & (flags.solid | flags.lethal | flags.web))));
  assert(spike >= 0, 'directed death needs a spike with three free cells above it');
  poke('H_X', (spike % 42) * 16 + 8, 2); poke('H_Y', (Math.floor(spike / 42) - 3) * 16 + 8, 2);
  poke('H_VX', 0, 2); poke('H_VY', 0, 2);
  until('death mode', () => val('MODE') === 2, 100); dwell(10); gameCheck('dying');
  until('game-over screen', () => val('LOADING', 2) !== 0 && val('LOADMASK', 2) === 30, 600);
  dwell(8); check('game-over', [['MONEY', 3], [0x7e50, 16]]);
  dwell(2, PAD.start); dwell(1);
  until('scores room', () => draws.scores > 0, 600);
  dwell(20); check('scores', scores, 'scores');
  until('scores to title', () => bank() === banks.title && val('TL_STATE', 1, 'title') === 3, 900, i => i > 90 && i % 16 < 8 ? PAD.up : 0);
  dwell(12); check('back-to-title', [...title, ...hero], 'title');
}
function betweenTour() {
  load(4, 0x12345678);
  // As between.js: start at the between-room dispatch with known accumulated totals.
  poke('MONEY', 12345, 3); poke('GAINED', 2345, 3); poke('LTIME', 498, 2); poke('LIFE', 3);
  poke('WISH', 1, 2);
  until('between-room', () => draws.between > 0, 500);
  const before = plays;
  for (let k = 0; !(plays > before && !waiting()); k++) {
    assert(k < 2200, 'between room did not leave');
    if (bank() === banks.between && k % 60 === 30) check(`between-${k}`, between, 'between');
    tick(k > 500 && k % 20 >= 10 ? PAD.b : 0);
  }
  until('next level', () => val('HLEVEL') === 5 && !waiting(), 600);
  dwell(6); gameCheck('after-between-level-5', true);
}
function endingTour() {
  load(1, 0x04030201);
  // As ending.js: enter the game's ending dispatch with known totals, let it reach credits naturally.
  poke('MONEY', 123456, 3); poke('GMIN', 21, 2); poke(sym.GMIN + 2, 345, 2); poke('LTIME', 678, 2);
  poke('KILLSUM', 23, 2); poke('SAVESUM', 2, 2); poke('MRESCUED', 1); poke('KILLS', 3, 1); poke('WISH', 5, 2);
  until('ending room', () => draws.ending > 0, 900);
  let scenes = new Set(), pages = new Set();
  for (let k = 0; draws.credits === 0; k++) {
    assert(k < 4500, 'ending did not leave');
    if (bank() !== banks.ending) { tick(); continue; }
    const scene = val('EN_SCENE', 1, 'ending'), status = val('EN_STATUS', 1, 'ending');
    scenes.add(scene);
    if (k % 60 === 30) check(`ending-${scene}-${k}`, ending, 'ending');
    tick(scene === 2 && status >= 7 && k % 40 >= 38 ? PAD.b : 0);
  }
  assert.deepEqual([...scenes].filter(n => n !== 3), [0, 1, 2], 'ending scenes');
  until('credits room', () => draws.credits > 0, 900);
  for (let k = 0; draws.scores === 0; k++) {
    assert(k < 6500, 'credits did not leave');
    if (bank() !== banks.credits) { tick(); continue; }
    const page = val('CR_PAGE', 1, 'credits'); pages.add(page);
    if (k % 100 === 50) check(`credits-${page}-${k}`, credits, 'credits');
    tick();
  }
  assert(pages.size >= 4, 'credits pages missing');
  console.log('ending scenes', [...scenes], 'credits pages', [...pages]);
  until('after credits scores', () => draws.scores > 0, 900);
  dwell(20); check('after-credits-scores', scores, 'scores');
  until('after credits title', () => bank() === banks.title && val('TL_STATE', 1, 'title') === 3, 900, i => i > 90 && i % 16 < 8 ? PAD.up : 0);
  dwell(12); check('after-credits-title', [...title, ...hero], 'title');
}
// Each power-on starts with independent random RAM, registers and mapper state.
// Synchronize only once: first end-of-picture after WAIT-START (notice), then dwell.
// Time/seed are intentionally pinned after comparing the notice because they are input
// entropy (title/ending visuals also seed from TICKS). No subsequent resynchronization.
for (let i = 0; !notice; i++) { assert(i < 500, 'no notice at power-on'); nes.frame(); }
plan.push(`S ${hex(sym['WAIT-START'])} ${hex(sym.MAPPER_BANK)} ${hex(sym.IRQ)} ${hex(sym.SEND)} ${hex(rooms.credits.EN_SPLITS)} ${hex(rooms.credits.EN_ANIMAL)}`);
dwell(6); check('power-on-notice');
poke('HEAD', Math.imul(seed, 0x1234567) >>> 0, 4); poke('TICKS', val('TICKS', 2), 2);
if (areas[kind]) areaTour(); else if (kind === 'title') titleTour(); else if (kind === 'between') betweenTour(); else endingTour();
assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; '));
fs.mkdirSync(path.dirname(prefix), { recursive: true });
fs.mkdirSync(prefix + '-save', { recursive: true });
if (process.env.REPLAY_ROM) fs.writeFileSync(path.resolve(root, process.env.REPLAY_ROM), rom);
fs.writeFileSync(prefix + '.plan', plan.join('\n') + '\n');
const palette = Buffer.from(Array.from(createNes.PALETTE).flatMap(c => [c >> 16 & 255, c >> 8 & 255, c & 255]));
fs.writeFileSync(prefix + '.pixels', Buffer.concat([palette, ...pictures]));
fs.writeFileSync(prefix + '.oam', Buffer.concat(hardwareOam));
if (titleTrace) fs.writeFileSync(prefix + '.title.addr', `${hex(drawAddresses.title)} ${hex(rooms.title.TL_FIRE)}\n` + titleTraceFields.map(([name,n]) => `${name} ${hex(address(name,'title'))} ${n}`).join('\n')+'\n');
console.log(history.join('\n'));
console.log(`${kind} seed ${seed}: ${frame} replay frames, ${checkpoints} pictures, ${checkpoints * 61440} pixels, ${ramBytes} RAM bytes`);
console.log('JS raster audit', JSON.stringify(audit));
