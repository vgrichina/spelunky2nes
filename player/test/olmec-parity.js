#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial NES mod. Not for sale. Terms in COPYING.txt.
// node player/test/olmec-parity.js [seeds = 20] [first seed = 1] [step limit = 5000]
// ROUTE=1 LATER=0 selects the older seed 4 replay on an OLMEC_WORSHIPPERS=0 build.
// Use ROUTE=1 node player/test/game-progression.js for the replay with worshippers.
// FAUNA=1 checks a bounded sample on a ROM with worshippers enabled.
// FALL=1 with FAUNA=1 PICTURES=1: he falls 10 pixels a step beside Olmec, who moves in the picture.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const Module = require('node:module');
const createNes = require('../nes');
const skipLater = process.env.LATER === '0';
const fauna = process.env.FAUNA === '1';
const falling = process.env.FALL === '1';
const worldPath = require.resolve('../../build/levels/game/src/reference/world');
if (skipLater) {
  const templePath = require.resolve('../../reference/area-temple');
  const olmecPath = require.resolve('../../reference/area-olmec');
  const loadSource = Module._extensions['.js'];
  const strip = (source, old, replacement = '') => {
    assert.equal(source.split(old).length, 2, `reference later actor changed: ${old}`);
    return source.replace(old, replacement);
  };
  Module._extensions['.js'] = (module, file) => {
    if (file === templePath) {
      const source = fs.readFileSync(file, 'utf8');
      module._compile(strip(source, 'if(k===K.lavaSpurt){const time=100+w.roll(201);w.spurts.push({i,time,left:time});}'), file);
    } else if (file === olmecPath) {
      let source = fs.readFileSync(file, 'utf8');
      // Keep the props still when checking the opt-out build.
      source = strip(source, "for(const q of all('hawkmanWorship')){w.spawn('hawkman',q.x,q.y,{source:255,status:A.S.STUNNED,hp:1,vx:-768,vy:-1280,counter:300});w.remove(q);}");
      source = strip(source, "for(const q of all('cavemanWorship')){w.spawn('caveman',q.x,q.y,{source:255,facing:1,status:2});w.remove(q);}");
      source = strip(source, "['bat','spider','snake','frog','fireFrog']", "['bat','spider','snake','bat','spider']");
      module._compile(source, file);
    } else loadSource(module, file);
  };
}
const load = Module._load;
Module._load = function (name, parent, ...args) {
  if (name === './area-olmec' && parent.filename === worldPath) return require('../../reference/area-olmec');
  return load.call(this, name, parent, ...args);
};
const { createWorld, PAD } = require(worldPath);
const { KIND } = require('../../compiler/kinds');
const { THING } = require('../../compiler/things');

const route = process.env.ROUTE === '1' ? require('./olmec-route') : null;
const defaults = route ? [1, route.seed, route.pads.length + 60] : [20, 1, 5000];
const [count, first, limit] = defaults.map((fallback, i) => Number(process.argv[i + 2] ?? fallback));
assert([count, first, limit].every(n => Number.isInteger(n) && n > 0) &&
  first + count - 1 <= 0xffffffff, 'invalid seed range or step limit');
assert(!route || (skipLater && count === 1 && first === route.seed), 'victory route requires LATER=0 and its recorded seed');
const bombs = Number(process.env.START_BOMBS ?? route?.bombs ?? 4);
const ropes = route?.ropes ?? 4;
assert(Number.isInteger(bombs) && bombs >= 0 && bombs <= 99, 'invalid starting bomb count');
const traceTiming = Number(process.env.TRACE_TIMING);
const traceProgress = Number(process.env.TRACE_PROGRESS);
const symbols = file => Object.fromEntries(fs.readFileSync(file, 'latin1').trim().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const game = symbols('build/title/game.sym');
const room = symbols('build/olmec-game/olmec-game.sym');
assert(!fauna || !skipLater && room.L_RISER, 'FAUNA=1 needs worshippers enabled in the ROM and the full reference');
assert(!skipLater || !room.L_RISER, 'LATER=0 needs a ROM built with OLMEC_WORSHIPPERS=0');
const actor = symbols('build/olmec-game/olmec.sym');
const rom = fs.readFileSync('build/title/title.nes');
if (skipLater) {
  // Patch only the emulator's copy. Keep both rolls and every ball trajectory.
  const kinds = 16 + 88 * 0x2000 + actor.OLKINDS - 0xc000;
  assert.deepEqual([...rom.subarray(kinds, kinds + 5)], [THING.bat, 0xe0, THING.snake, THING.frog, THING.fireFrog]);
  rom.set([THING.bat, 0xe0], kinds + 3);
}
const rasters = process.env.PICTURES === '1' ? [0, 1, 2, 3].map(i =>
  fs.readFileSync(`build/olmec-game/pack/overlay-ref-${i}.bin`)) : null;
if (process.env.FAULT === 'actor') rom[16 + 88 * 0x2000 + actor.OLSTEP - 0xc000] = 0x60;
if (process.env.FAULT === 'mirror') rom[16 + 88 * 0x2000 + actor.OL_ENABLE_MIRROR - 0xc000] = 0x60;
if (process.env.FAULT === 'camera-margin') {
  const bank = 16 + 21 * 0x2000 - 0xc000;
  assert.equal(rom[bank + game.CAM_LOW + 4], 64);
  assert.equal(rom[bank + game.CAM_HIGH + 4], 176);
  rom[bank + game.CAM_LOW + 4] = 96;
  rom[bank + game.CAM_HIGH + 4] = 144;
}
if (process.env.SLOW_ITEMS === '1' || process.env.FAULT === 'item-body') {
  const entry = game.OL_ITEM_BODY;
  assert(entry >= 0xc000 && entry < 0xdfd3, 'missing item collision helper');
  const body = 16 + 26 * 0x2000 + entry - 0xc000;
  if (process.env.FAULT === 'item-body') {
    rom.set([0xa9, 0, 0x85, game.IG_TMP, 0x18, 0x60], body); // Drop dynamic collision for the probe.
  } else {
    rom.set([0x18, 0x60], body); // Scan all 16 records.
  }
  const door = 16 + 19 * 0x2000 + 0x1ff4;
  assert.equal(rom[door], 0x4c, 'missing stationary-item door');
  rom.set([0x18, 0x60], door); // Decline the stationary shortcut.
}

const bossFields = [
  ['OLX', 'x', 2], ['OLY', 'y', 2], ['OLVX', 'vx', 2], ['OLVY', 'vy', 2],
  ['OLSTATE', 'status'], ['OLCOUNT', 'counter'], ['OLWAIT', 'wait'], ['OLNEXT', 'next'],
  ['OLPULL', 'pull'], ['OLTOGGLE', 'toggle'], ['OLSLAMMED', 'slammed'],
  ['OLCARRIES', 'carries'], ['OLPIC', 'pic']
];
const heroFields = [
  ['H_X', 'x', 2], ['H_Y', 'y', 2], ['H_VX', 'vx', 2], ['H_VY', 'vy', 2],
  ['H_STATE', 'state'], ['H_HP', 'hp'], ['H_DEAD', 'dead']
];
const fromBall = { bat: THING.bat, spider: 0xe0, snake: THING.snake, frog: THING.frog, fireFrog: THING.fireFrog };

function play(seed) {
  const world = createWorld(16, seed, { state: { bombs, ropes } });
  if (fauna) world.nes = true;
  const faunaSeen = { timers: 0, caveman: 0, hawkman: 0, magma: 0, magmaMan: 0 };
  const actualBirths = [], expectedBirths = [];
  const spawn = world.spawn;
  world.spawn = (type, x, y, props) => {
    if (Object.hasOwn(fromBall, type)) expectedBirths.push([fromBall[type], x, y]);
    return spawn(type, x, y, props);
  };
  let frames = 0, steps = 0, started = false, lastCommit = 0, began = 0;
  let worst = 0, planned = 0, failed = false, finished = false;
  let endWish = 0;
  let freeBefore = 0, objectsBefore = 0, usedAtBalls = 0;
  // Use the same slot accounting as game.js. Most of the generated treasure is
  // still in the room's unallocated thing list when the first blast reaches it.
  world.hasSlot = () => world.objects.slice(objectsBefore).filter(o => o.type !== 'rope' && o.type !== 'ropeTop').length < freeBefore;
  world.olmecSlots = () => usedAtBalls + expectedBirths.length + world.objects.filter(o => o.type === 'yellowBall' && !o.dead).length;
  let pendingBody, displayedBody, pendingNativeBody, displayedNativeBody, sent = false;
  let marks = [], worstParts = [], moving = [];
  const traceLoot = Number(process.env.TRACE_LOOT);
  const traceCreatures = Number(process.env.TRACE_CREATURES);
  if (process.env.TRACE_ROLL) {
    const step = Number(process.env.TRACE_ROLL), roll = world.roll;
    world.roll = Object.assign(n => {
      if (steps === step) {
        const at = new Error().stack.split('\n')[2].trim().replace(process.cwd() + '/', '');
        console.log(JSON.stringify({ step, size: n, state: roll.state(), at }));
      }
      return roll(n);
    }, { state: roll.state });
  }
  const phases = new Map([
    [game.SEND_STAGE, ['stage', 0xdb]], [game['MOVE-BLOCKS'], ['blocks', 0x95]],
    [game['ITEM-GAME-MOTION'], ['items', 0x95]], [game['MOBS-STEP'], ['creatures', null]],
    [room['L-BOSS-STEP'], ['boss', 0xdb]], [room['L-BODY'], ['overlay', 0xdb]],
    [game['DRAW-SPRITES'], ['sprites', null]]
  ]);
  if (process.env.PROFILE_ITEM === '1') {
    const banks = [null, null, null, 21, 18, 19, 20, 25, 26, 27, 5, 28, 29, 7];
    for (const line of fs.readFileSync('build/levels/game/game.parts', 'latin1').trim().split('\n')) {
      const [part, address, name] = line.split(' ');
      if (!['IG_MOTION_PHASE', 'IG_LOOP', 'IG-BLAST', 'IG-BLAST-TERRAIN', 'IG-BLAST-BOX',
        'IG-BLAST-OTHER', 'OW_MOVE', 'IG-MOTION', 'IG-FLUSH-DEBRIS', 'BLAST_WAKE', 'HIT_BEFORE', 'HIT_AFTER',
        'IG-REST', 'IG-COLLECT', 'IG-GOLD-BRICK', 'IG_ROPE_CELL', 'IG_KNOW_BLOCKS'].includes(name)) continue;
      const bank = banks[part];
      phases.set(parseInt(address, 16), [name, bank === null ? null : bank | 128]);
    }
  }
  const result = { seed, later: !skipLater, steps: 0, frames: 0, worst: 0, opened: false, exited: false, first: {},
    late: { calm: 0, slam: 0, fuse: 0, blast: 0 }, timingSteps: { calm: 0, slam: 0, fuse: 0, blast: 0 },
    lateSteps: { calm: 0, slam: 0, fuse: 0, blast: 0 },
    longest: 0, bombs: 0, gold: 0, wounds: 0, deaths: 0,
    bodyPictures: 0, bodyPixels: 0, nativeBodyPictures: 0, nativeBodyPixels: 0 };
  let hadBombs = world.bombs, hadHp = world.hero.hp, wasDead = false;
  const freeSlots = () => nes.prgRam.subarray(game.OTYPE - 0x6000, game.OTYPE - 0x6000 + 64)
    .reduce((n, type) => n + (type === 0), 0);
  const nes = createNes(rom, {
    fast: !rasters, powerOnSeed: seed,
    watch: [room['L-STEP'], game.VIEW, game.SAY_CHANGES, game.SEND_COMMIT, game.BG_NMI, game['ITEM-GAME-ACTIONS'], actor.OLBALLSTEP,
      game.CREATURE_MAKE, ...phases.keys()],
    onFrame: rasters ? compareBody : undefined,
    writes: [game.WISH, game.H_HP, ...(traceLoot ? [game.IG_DEBRIS_BUDGET] : [])],
    onWrite(addr, value) {
      if (addr === game.IG_DEBRIS_BUDGET && steps + 1 >= traceLoot - 2 && steps + 1 <= traceLoot + 2) {
        console.log(JSON.stringify({ step: steps + 1, budget: value, bank: val(game.MAPPER_BANK), pc: nes.state.pc.toString(16) }));
      }
      if (started && addr === game.WISH && (value === 4 || value === 5)) {
        finished = true;
        endWish = value;
      }
      if (process.env.T6C_TRACE && started && addr === game.H_HP) {
        const x = val(game.H_X, 2), y = val(game.H_Y, 2);
        console.log(JSON.stringify({ step: steps + 1, hp: value, x, y, kind: nes.prgRam[(y >> 4) * 42 + (x >> 4)],
          bank: val(game.MAPPER_BANK), pc: nes.state.pc.toString(16) }));
      }
    },
    onExec(pc) {
      // Like the area tests, a direct request starts with new-game
      // inventory and no carried state from a previous level.
      if (pc === game.VIEW && val(game.HLEVEL) === 16) {
        set(game.LIFE, 4);
        set(game.BOMBS, bombs);
        set(game.ROPES, ropes);
        for (const name of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN', 'WANTED']) set(game[name], 0);
        set(game.KALI_FAVOR, 0, 2);
      }
      if (val(game.HLEVEL) !== 16 || val(game.LOADING)) return;
      if (pc === game['ITEM-GAME-ACTIONS'] && val(game.MAPPER_BANK) === 0x95) {
        freeBefore = freeSlots();
      }
      if (pc === actor.OLBALLSTEP && val(game.MAPPER_BANK) === 0xd8) usedAtBalls = 64 - freeSlots();
      if (pc === room['L-STEP'] && val(game.MAPPER_BANK) === 0xdb) {
        if (!started) lastCommit = val(game.LATE);
        started = true;
        began = nes.cycles;
        marks = [];
        moving = [];
        nes.pad = planned = input();
      }
      const phase = phases.get(pc);
      if (began && phase && (phase[1] === null || phase[1] === val(game.MAPPER_BANK))) {
        marks.push([phase[0], Math.round(nes.cycles - began)]);
        if (phase[0] === 'HIT_BEFORE') {
          const slot = val(game.IG_SLOT);
          const x = val(game.OXL + slot) | val(game.OXH + slot) << 8;
          const y = val(game.OYL + slot) | val(game.OYH + slot) << 8;
          const vx = val(game.OVXL + slot) | val(game.OVXH + slot) << 8;
          const vy = val(game.OVYL + slot) | val(game.OVYH + slot) << 8;
          moving.push({ slot, type: val(game.OTYPE + slot), status: val(game.OSTATUS + slot),
            extra: val(game.OEXTRA + slot), x, y, vx: vx << 16 >> 16, vy: vy << 16 >> 16,
            bossX: val(actor.OLX, 2), bossY: val(actor.OLY, 2) });
        }
      }
      // Every commit shows a new view and shake. BG_STATE is 2 only if his body has changed: standing still
      // it stays 0, and also if BG_ARM has refused him, which then shows as wrong pixels.
      if (pc === game.BG_NMI && sent && val(room.BG_STATE) !== 1 && val(game.READY) === 0) {
        sent = false;
        displayedBody = pendingBody;
        displayedNativeBody = pendingNativeBody;
      }
      if (pc === game.CREATURE_MAKE && val(game.MAPPER_BANK) === 0xd8) {
        actualBirths.push([nes.state.a, val(0x7210, 2), val(0x7212, 2)]);
      }
      if (!started || val(game.MAPPER_BANK) !== (pc === game.SAY_CHANGES ? 0x95 : 0xdb)) return;
      if (pc === game.SAY_CHANGES && steps < limit) compare();
      if (pc === game.SEND_COMMIT && began) {
        sent = true;
        const boss = world.olmec;
        const shake = val(game.SHAKE_DELTA) << 24 >> 24;
        pendingBody = boss && !boss.dead ? { x: boss.x & ~1, y: boss.y, pic: boss.pic, state: boss.status,
          shake } : undefined;
        pendingNativeBody = val(actor.OLFLAGS) & 4 ? { x: val(actor.OLX, 2) & ~1, y: val(actor.OLY, 2),
          pic: val(actor.OLPIC), state: val(actor.OLSTATE), shake } : undefined;
        if (nes.cycles - began > worst) {
          worst = nes.cycles - began;
          worstParts = [steps, frames, ...marks, moving];
        }
        const now = val(game.LATE), missed = (now - lastCommit) & 255;
        const slots = nes.prgRam.subarray(game.OTYPE - 0x6000, game.OTYPE - 0x6000 + 64);
        const group = slots.includes(0xe9) ? 'blast' : val(actor.OLSTATE) === 6 ? 'slam' :
          slots.includes(0xe8) ? 'fuse' : 'calm';
        result.timingSteps[group]++;
        result.late[group] += missed;
        if (missed) result.lateSteps[group]++;
        result.longest = Math.max(result.longest, missed);
        if (falling) countFall(missed, nes.cycles - began);
        if (steps === traceTiming) {
          console.log(JSON.stringify({ seed, steps, frames, cycles: nes.cycles - began, missed, marks, moving }));
        }
        if (traceProgress && steps % traceProgress === 0) {
          console.log(JSON.stringify({ seed, steps, frames, worst, longest: result.longest, first: result.first }));
        }
        lastCommit = now;
      }
    }
  });

  function val(addr, size = 1) {
    assert(Number.isInteger(addr), 'missing symbol');
    const [memory, offset] = addr < 0x800 ? [nes.ram, addr] : [nes.prgRam, addr - 0x6000];
    let value = 0;
    for (let i = 0; i < size; i++) value += memory[offset + i] * 256 ** i;
    return value;
  }
  function set(addr, value, size = 1) {
    const [memory, offset] = addr < 0x800 ? [nes.ram, addr] : [nes.prgRam, addr - 0x6000];
    for (let i = 0; i < size; i++) memory[offset + i] = value >>> (8 * i);
  }
  function mismatch(group, field, got, want) {
    if (got === want) return;
    result.first[group] ??= { step: steps, frame: frames, field, got, want };
  }
  function compareBody() {
    if (finished || val(game.LOADING)) return;
    bodyPixels(displayedBody, false);
    bodyPixels(displayedNativeBody, true);
  }
  function bodyPixels(boss, native) {
    if (!boss) return;
    const originX = val(game.DISPX, 2), originY = val(game.DISPY, 2) + boss.shake;
    const left = Math.max(8, boss.x - originX), right = Math.min(256, boss.x + 64 - originX);
    const upper = Math.max(24, boss.y - originY + 24);
    const rows = boss.state === 4 && boss.y + 64 > 768 ? (96 - (boss.y >> 3)) * 8 : 64;
    const lower = Math.min(231, boss.y - originY + 24 + rows);
    if (right <= left || lower <= upper) return;
    const pixels = rasters[boss.pic];
    result[native ? 'nativeBodyPictures' : 'bodyPictures']++;
    for (let y = upper; y < lower; y++) {
      const blocked = new Uint8Array(256);
      for (let i = 0; i < 256; i += 4) {
        if (y > nes.oam[i] && y <= nes.oam[i] + 16) blocked.fill(1, nes.oam[i + 3], nes.oam[i + 3] + 8);
      }
      for (let x = left; x < right; x++) {
        if (blocked[x]) continue;
        const wanted = pixels[(y + originY - 24 - boss.y) * 64 + x + originX - boss.x];
        const actual = nes.screen[y * 256 + x];
        result[native ? 'nativeBodyPixels' : 'bodyPixels']++;
        mismatch(native ? 'native body raster' : 'body raster', `${x},${y}`, actual, wanted);
      }
    }
  }
  // He is held high beside Olmec, on both sides in turn, until the picture has come to him and Olmec moves. Then he falls,
  // straight, to the right or to the left. ROM and reference are set alike, before the step.
  const fall = falling ? { falls: 0, fast: 0, fastBodyMoves: 0, fastBodySideways: 0, fastBothSideways: 0, refused: 0, longest: 0, worst: 0, late: 0, outside: 0 } : null;
  const hold = { time: 0, drop: 0, bossY: 0 };
  let seenView;
  function dropHim() {
    const h = world.hero, boss = world.olmec;
    if (!world.awaited || world.asleep || h.dead || !boss || boss.dead) return 0;
    const moves = boss.y !== hold.bossY;
    hold.bossY = boss.y;
    if (hold.drop) { hold.drop--; return [0, PAD.RIGHT, PAD.LEFT][fall.falls % 3]; }
    if (hold.time++ > 25 && moves) { hold.time = 0; hold.drop = 34; fall.falls++; return 0; }
    h.x = fall.falls & 1 ? Math.max(24, boss.x - 14) : Math.min(640, boss.x + 78);
    h.y = Math.max(40, boss.y - 190);
    h.vx = h.vy = 0; h.hp = 9;
    set(game.H_X, h.x, 2); set(game.H_Y, h.y, 2); set(game.H_VX, 0, 2); set(game.H_VY, 0, 2); set(game.H_HP, 9);
    return 0;
  }
  function countFall(missed, cycles) {
    const view = { x: val(game.CAMX, 2), y: val(game.CAMY, 2), bx: val(actor.OLX, 2), by: val(actor.OLY, 2) }, old = seenView;
    seenView = view;
    const visible = view.bx + 64 > view.x && view.bx < view.x + 256 && view.by + 64 > view.y && view.by < view.y + 207;
    if (!old || !world.awaited || world.asleep || world.hero.dead || !visible) return;
    if (val(room.BG_STATE) !== 1 && !val(room.BG_SAME)) fall.refused++;
    if (Math.abs(view.y - old.y) < 9) return;
    const y = val(game.H_Y, 2) - view.y, sideways = view.bx >> 1 !== old.bx >> 1;
    fall.fast++; fall.late += missed > 0;
    if (hold.drop && (y < 0 || y > 207)) fall.outside++;
    if (sideways || view.by !== old.by) fall.fastBodyMoves++;
    if (sideways) fall.fastBodySideways++;
    if (sideways && view.x !== old.x) fall.fastBothSideways++;
    fall.longest = Math.max(fall.longest, missed); fall.worst = Math.max(fall.worst, Math.round(cycles));
  }
  function input() {
    if (falling) return dropHim();
    if (!world.awaited || world.asleep || world.hero.dead || world.exited) return 0;
    if (route) return route.pads[steps] ?? 0;
    const h = world.hero, boss = world.olmec, end = world.exit;
    if (end && Math.abs(h.x - end.x) < 7 && Math.abs(h.y - end.y) < 8) return PAD.UP;
    const target = end ? end.x : boss.x + (steps % 160 < 100 ? 82 : -18);
    let pad = h.x < target - 3 ? PAD.RIGHT : h.x > target + 3 ? PAD.LEFT : 0;
    if (steps % 48 < 18) pad |= PAD.A;
    if (world.bombs && steps % 147 === 1) pad = PAD.SELECT | PAD.B;
    return pad;
  }
  function compareFauna() {
    // Bank 3 at A000 exposes its timer list from B000 on.
    const lava = nes.prgRam.subarray(0x7000, 0x7180);
    const spurts = world.spurts ?? [];
    mismatch('lava', 'count', lava[0x140], spurts.length);
    for (let i = 0; i < spurts.length; i++) {
      const { i: cell, time, left } = spurts[i];
      mismatch('lava', 'cell ' + i, lava[i] + 42 * lava[0x40 + i], cell);
      mismatch('lava', 'period ' + i, lava[0x80 + i] + 100, time);
      mismatch('lava', 'timer ' + i, lava[0xc0 + i] | lava[0x100 + i] << 8, left);
    }
    faunaSeen.timers += spurts.length;
    for (const [name, type] of [['caveman', THING.caveman], ['hawkman', THING.hawkman], ['magma', 0xc5], ['magmaMan', 0xc6]]) {
      const size = name === 'magma' ? 8 : 0;
      const expected = world.objects.filter(o => o.type === name && !o.dead)
        .map(o => [o.x, o.y, o.hp & 255].join(',')).sort();
      const actual = [];
      for (let i = 0; i < 64; i++) {
        if (val(game.OTYPE + i) !== type) continue;
        const x = val(game.OXL + i) | val(game.OXH + i) << 8;
        const y = val(game.OYL + i) | val(game.OYH + i) << 8;
        const hp = val(game.OHP + i);
        actual.push([x + size, y + size, hp].join(','));
      }
      faunaSeen[name] += expected.length;
      mismatch('fauna', name, actual.sort().join(' '), expected.join(' '));
    }
  }
  function compare() {
    const pad = val(game.IN);
    steps++;
    mismatch('input', 'pad', pad, planned);
    objectsBefore = world.objects.length;
    world.step(pad);
    const h = world.hero, boss = world.olmec;
    const flags = val(actor.OLFLAGS);
    if (traceCreatures && Math.abs(steps - traceCreatures) <= 2) {
      const creatures = [];
      for (let i = 0; i < 64; i++) {
        const type = val(game.OTYPE + i);
        if (!Object.values(fromBall).includes(type)) continue;
        creatures.push([i, type, val(game.OFL + i), val(game.OXL + i) | val(game.OXH + i) << 8,
          val(game.OYL + i) | val(game.OYH + i) << 8]);
      }
      console.log(JSON.stringify({ step: steps, view: [world.viewX, world.viewY], logic: [val(game.LOGICX, 2), val(game.LOGICY, 2)],
        reference: world.objects.filter(o => Object.hasOwn(fromBall, o.type)).map(o => [o.type, o.x, o.y, o.active, o.status]), creatures }));
    }
    if (traceLoot && Math.abs(steps - traceLoot) <= 2) {
      console.log(JSON.stringify({ step: steps, nativeBudget: val(game.IG_DEBRIS_BUDGET),
        referenceChunks: world.objects.filter(o => o.type === 'goldChunk').map(o => [o.x, o.y, o.age]),
        objects: world.objects.reduce((n, o) => (n[o.type] = (n[o.type] ?? 0) + 1, n), {}),
        waiting: world.waitingLoot }));
    }
    if (process.env.ITEM_TRACE === '1') {
      const slots = [];
      for (let i = 0; i < 64; i++) {
        if (!val(game.OTYPE + i)) continue;
        slots.push([i, ...['OTYPE', 'OSTATUS', 'OHP', 'OEXTRA', 'OXL', 'OXH', 'OYL', 'OYH',
          'OVXL', 'OVXH', 'OVYL', 'OVYH'].map(name => val(game[name] + i))]);
      }
      console.log(JSON.stringify({ seed, step: steps, slots }));
    }
    const [randomX, randomW] = world.roll.state();
    mismatch('rng', 'x,w', `${val(game.MRANDOM, 2)},${val(game.MRANDOM + 2, 2)}`, `${randomX},${randomW}`);
    mismatch('boss', 'alive', Boolean(flags & 4), Boolean(boss && !boss.dead));
    if (boss && !boss.dead) {
      for (const [field, key, n = 1] of bossFields) mismatch('boss', field, val(actor[field], n),
        Number(boss[key]) & (n === 2 ? 0xffff : 0xff));
      for (let i = 0; i < 16; i++) {
        const x = game.H_BLOCKS + 4 * (val(game.LOOSE) + i);
        mismatch('blocks', 'x' + i, val(x, 2), boss.x + (i % 4) * 16);
        mismatch('blocks', 'y' + i, val(x + 2, 2), boss.y + (i >> 2) * 16);
      }
    }
    for (const [field, key, n = 1] of heroFields) mismatch('hero', field, val(game[field], n),
      Number(h[key]) & (n === 2 ? 0xffff : 0xff));
    for (let i = 0; i < world.kind.length; i++) mismatch('terrain', String(i),
      nes.prgRam[i], world.kind[i]);
    const balls = world.objects.filter(o => o.type === 'yellowBall');
    mismatch('balls', 'count', val(actor.OLBALLS), balls.length);
    for (let i = 0; i < Math.min(val(actor.OLBALLS), balls.length); i++) {
      const o = balls[i];
      for (const [name, actual, expected] of [
        ['x', val(actor.OLBXL + i) | val(actor.OLBXH + i) << 8, o.x],
        ['y', val(actor.OLBYL + i) | val(actor.OLBYH + i) << 8, o.y],
        ['fx', val(actor.OLBXF + i), o.fx], ['fy', val(actor.OLBYF + i), o.fy],
        ['vx', val(actor.OLBVXL + i) | val(actor.OLBVXH + i) << 8, o.vx & 0xffff],
        ['vy', val(actor.OLBVYL + i) | val(actor.OLBVYH + i) << 8, o.vy & 0xffff]
      ]) mismatch('balls', name + i, actual, expected);
    }
    mismatch('births', 'type and position', JSON.stringify(actualBirths), JSON.stringify(expectedBirths));
    if (fauna) compareFauna();
    actualBirths.length = expectedBirths.length = 0;
    mismatch('door', 'kind', nes.prgRam[34 * 42 + 40], world.exit ? KIND.exit : KIND.lastDoor);
    mismatch('exit', 'used door', val(game.MODE) === 1, world.exited);
    mismatch('gold', 'level money', val(game.GAINED, 3), world.xmoney);
    const gold = [];
    for (let i = 0; i < 64; i++) {
      if (val(game.OTYPE + i) !== 0xe7) continue;
      gold.push((val(game.OXL + i) | val(game.OXH + i) << 8) + ',' +
        (val(game.OYL + i) | val(game.OYH + i) << 8));
    }
    mismatch('gold', 'moving chunks', gold.sort().join(' '), world.objects.filter(o => o.type === 'goldChunk')
      .map(o => o.x + ',' + o.y).sort().join(' '));
    result.opened ||= Boolean(world.exit);
    result.exited ||= world.exited;
    result.bombs += Math.max(0, hadBombs - world.bombs);
    result.gold += world.objects.filter(o => o.type === 'goldChunk' && o.age === 0).length;
    result.wounds += h.hp < hadHp && !h.dead;
    result.deaths += !wasDead && h.dead;
    hadBombs = world.bombs; hadHp = h.hp; wasDead = Boolean(h.dead);
    failed = Object.keys(result.first).length > 0;
  }
  const frame = () => { frames++; nes.frame(); };
  for (let i = 0; i < 40; i++) frame();
  set(game.HEAD, seed, 4);
  set(game.HLEVEL, 16);
  for (const name of ['GEN_STATE', 'HSTATE', 'HHERO']) set(game[name], 0);
  set(game.WISH, 3, 2);
  for (let i = 0; !started && i < 400; i++) frame();
  assert(started, 'production ROM never entered level 16');
  for (let i = 0; steps < limit && i < 6 * limit && !finished && val(game.HLEVEL) === 16; i++) {
    frame();
    if (failed && process.env.FIRST_MISMATCH === '1') break;
  }
  return { ...result, steps, frames, endWish, worst, worstParts, warnings: [...nes.warnings], ...(falling ? { fall } : {}), ...(fauna ? { faunaSeen } : {}) };
}

let failures = 0;
for (let i = 0; i < count; i++) {
  const result = play(first + i);
  console.log(JSON.stringify(result));
  const finished = fauna ? result.steps === limit && result.faunaSeen.hawkman && result.faunaSeen.caveman && result.faunaSeen.timers : result.exited;
  if (!finished || (route && result.endWish !== 5) || result.longest > 3 ||
      falling && (!result.fall.fastBodySideways || !result.fall.fastBothSideways || result.fall.refused || result.fall.outside) || result.warnings.length ||
      Object.keys(result.first).length) failures++;
}
process.exitCode = failures > 0 ? 1 : 0;
