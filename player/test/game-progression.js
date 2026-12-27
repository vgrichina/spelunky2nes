#!/usr/bin/env node
'use strict';
// Play the production ROM from power-on back to the title with exit placements.
// node player/test/game-progression.js [ROM and symbols directory] [power seed] [screenshots directory]
// ROUTE=1 plays the seed 4 fight. ROUTE=rescue also supplies a damsel at the end of the fight.
// FULL_CREDITS=1 plays every credits page on a recorded route.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../nes');
const { assertPortPage, PORT_PAGE } = require('./credits-text');

const dir = process.argv[2] ?? 'build/title';
const powerSeed = Number(process.argv[3] ?? 1);
const screenshots = process.argv[4];
let awakePicture = false;
let checkedRoom = false;
assert(Number.isInteger(powerSeed) && powerSeed >= 1 && powerSeed <= 0xffffffff, 'invalid power seed');

function symbols(name) {
  return Object.fromEntries(fs.readFileSync(path.join(dir, name + '.sym'), 'latin1')
    .trim().split('\n').map(line => [line.slice(5), parseInt(line, 16)]));
}

const game = symbols('game');
const title = symbols('title');
const ending = symbols('ending');
const credits = symbols('credits');
const scores = symbols('scores');
const olmecDir = path.join(dir, '..', 'olmec-game');
const bossFile = path.join(olmecDir, 'olmec.sym');
const boss = fs.existsSync(bossFile) ? Object.fromEntries(fs.readFileSync(bossFile, 'latin1')
  .trim().split('\n').map(line => [line.slice(5), parseInt(line, 16)])) : null;
const roomFile = path.join(olmecDir, 'olmec-game.sym');
const room = fs.existsSync(roomFile) ? Object.fromEntries(fs.readFileSync(roomFile, 'latin1')
  .trim().split('\n').map(line => [line.slice(5), parseInt(line, 16)])) : {};
const roomStep = room['L-STEP'] ?? 0;
// WHOLE=spelunker|damsel|tunnel uses the real title and cave doors, with
// placed exits in 1-15 and the recorded pads in 16. The fixture supplies the
// seed, qualifying trophy records, and the fight's usual test inventory.
// FRONT=1 visits each title entrance, dies from pause, and enters again.
const whole = process.env.WHOLE;
const front = process.env.FRONT === '1';
const hero = ['spelunker', 'damsel', 'tunnel'].indexOf(whole);
if (whole) assert(hero >= 0, 'WHOLE must be spelunker, damsel or tunnel');
const rescue = process.env.ROUTE === 'rescue';
const route = whole || rescue || process.env.ROUTE === '1' ?
  (room.L_RISER ? require('./olmec-worship-route') : require('./olmec-route')) : null;
const fullCredits = whole || !route || process.env.FULL_CREDITS === '1';
const roomPictures = new Map([[150, 'room-start'], [route?.pitStep ?? 2180, 'pit']]);
if (route) roomPictures.set(route.pads.length - 12, 'door');
const BANK = { notice: 0x9b, title: 0xd7, scores: 0xd5, ending: 0xd6, credits: 0xbe };
const PAD = { right: 1, left: 2, up: 8, start: 16, select: 32, b: 64, a: 128 };
const wishes = [], scenes = new Set(), pages = new Set();
let frame = 0, notice = false, gameplay = false, endingFrame, creditsFrame, returnFrame, arrival;
let steps = 0, stepStart = 0, doorFrame, doorStep, doorHp, routePad = 0, lastLate = 0;
let damsel, rescuedAt, setSeed = false, deathCheck = false;
let worst = 0, worstStep = 0, longest = 0, longestStep = 0;
const timing = { calm: [0, 0], slam: [0, 0], fuse: [0, 0], blast: [0, 0] };
const rom = fs.readFileSync(path.join(dir, 'title.nes'));
if (route) assert(boss && roomStep, 'build the release ROM with Olmec');
if (route && !room.L_RISER) {
  const { THING } = require('../../compiler/things');
  // The opt-out route was recorded with the LATER=0 creature substitutions.
  const at = 16 + 88 * 0x2000 + boss.OLKINDS - 0xc000;
  assert.deepEqual([...rom.subarray(at + 3, at + 5)], [THING.frog, THING.fireFrog]);
  rom.set([THING.bat, 0xe0], at + 3);
}

const nes = createNes(rom, {
  fast: true, audio: false, debug: rescue || !!whole || front,
  powerOnSeed: Math.imul(powerSeed, 0x9e3779b9) >>> 0,
  ppuPhase: (powerSeed - 1) % 3,
  watch: [game['WAIT-START'], game['PLAY-STEP'], title['TL-DRAW'], ending['EN-DRAW'], credits['CR-DRAW'], roomStep,
    ...(route ? [game.VIEW, game.SEND_COMMIT] : []), ...(whole ? [game['NEW-MAP']] : [])],
  writes: [game.WISH, ...(route && process.env.TRACE_ROUTE ? [game.H_HP, game.H_DEAD] : [])],
  onWrite(addr, value) {
    if (addr === game.WISH && value) wishes.push({ level: read(game.HLEVEL), value, frame });
    if (addr !== game.WISH && steps) console.log({ steps, frame, addr, value, pc: nes.state.pc.toString(16), bank: read(game.MAPPER_BANK) });
  },
  onExec(pc) {
    const bank = read(game.MAPPER_BANK);
    if (bank === BANK.notice && pc === game['WAIT-START']) notice = true;
    if (whole && !setSeed && bank === BANK.notice && pc === game['NEW-MAP']) {
      assert.equal(read(game.HLEVEL), 1, 'the title selected level 1');
      place(game.HEAD, route.seed, 4);
      setSeed = true;
    }
    if (route && !deathCheck && read(game.HLEVEL) === 16) {
      if (bank === BANK.notice && pc === game.VIEW && !steps) {
        // This direct entrance has a new game's inventory and no carry from earlier caves.
        place(game.LIFE, 4, 1);
        place(game.BOMBS, route.bombs, 1);
        place(game.ROPES, route.ropes, 1);
        for (const name of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN', 'WANTED']) place(game[name], 0, 1);
        place(game.KALI_FAVOR, 0);
      }
      if (bank === 0xDB && pc === roomStep) {
        assert.equal(nes.state.x, 0x80, `Forth stack at entry to fight step ${steps + 1}`);
        if (!steps) lastLate = read(game.LATE);
        if (rescue && steps === route.pads.length - 3) damsel = carryDamsel();
        stepStart = nes.cycles;
        nes.pad = routePad = route.pads[steps++] ?? 0;
      }
      if (bank === 0xDB && pc === game.SEND_COMMIT && steps && doorFrame === undefined) {
        const elapsed = Math.round(nes.cycles - stepStart), late = read(game.LATE);
        if (elapsed > worst) { worst = elapsed; worstStep = steps; }
        const missed = (late - lastLate) & 255;
        if (missed > longest) { longest = missed; longestStep = steps; }
        lastLate = late;
        const slots = nes.prgRam.subarray(game.OTYPE - 0x6000, game.OTYPE - 0x6000 + 64);
        const group = slots.includes(0xe9) ? 'blast' : read(boss.OLSTATE) === 6 ? 'slam' : slots.includes(0xe8) ? 'fuse' : 'calm';
        timing[group][0]++;
        timing[group][1] += Number(missed > 0);
        if (steps % 1000 === 0) console.log(`seed ${route.seed} step ${steps}, frame ${frame}, ${longest} late pictures at most`);
        if (process.env.TRACE_ROUTE && [1, 47, 48, 420, 437, 438, 454, 460, 480, 500].includes(steps)) {
          console.log({ steps, frame, pad: routePad, input: read(game.IN), x: read(game.H_X, 2), y: read(game.H_Y, 2),
            hp: read(game.H_HP, 2), hx: read(boss.OLX, 2), hy: read(boss.OLY, 2), flags: read(boss.OLFLAGS) });
        }
        if (damsel !== undefined && read(game.MRESCUED) === 1 && rescuedAt === undefined) {
          assert.equal(read(game.HELD, 2), 0xffff, 'the rescue releases her from his hands');
          assert.equal(read(game.OXF + damsel), 4, 'she plays the exit pose');
          assert(nes.ram.subarray(0, read(game.SHOWN)).some(i => (i & 63) === damsel),
            'the rescued damsel is in the draw list');
          assert.equal(read(game.OXL + damsel) + 256 * read(game.OXH + damsel), 648);
          assert.equal(read(game.OYL + damsel) + 256 * read(game.OYH + damsel), 552);
          rescuedAt = steps;
          if (screenshots) roomPictures.set(steps, 'damsel-rescue');
          console.log(`seed ${route.seed} rescued a damsel at step ${steps}`);
        }
        if (read(game.MODE) === 1) {
          if (rescue) assert(rescuedAt && read(game.MRESCUED) === 1, 'one rescue at the final door');
          assert.equal(read(game.HEND), 40, 'Olmec opened the final door');
          assert.equal(read(game.KILLSUM, 2), 1, 'the replay counted Olmec once');
          doorStep = steps;
          doorFrame = frame;
          doorHp = read(game.H_HP, 2);
          console.log(`seed ${route.seed} door step ${doorStep}, frame ${doorFrame}, HP ${doorHp}, worst step ${worstStep} ${worst} cycles, ${longest} late pictures at step ${longestStep}`);
          for (const [name, [total, lateSteps]] of Object.entries(timing)) console.log(`${name}: ${lateSteps} late steps out of ${total}`);
        }
      }
    }
    if (pc === game['PLAY-STEP'] || bank === 0xDB && pc === roomStep) {
      gameplay = true;
      if (arrival) {
        placeHero(...arrival);
        arrival = undefined;
      }
    }
    if (bank === BANK.ending && pc === ending['EN-DRAW']) {
      if (whole) assert.equal(read(game.HHERO), hero, 'the ending has the selected hero');
      if (rescue && endingFrame === undefined) {
        assert.equal(read(game.SAVESUM, 2), 1, 'the ending adds the level 16 rescue once');
        assert.equal(read(ending.EN_HER), 1, 'the credits inherit the rescue');
      }
      endingFrame ??= frame;
      scenes.add(read(ending.EN_SCENE));
    }
    if (bank === BANK.credits && pc === credits['CR-DRAW']) {
      if (whole) assert.equal(read(game.HHERO), hero, 'the credits have the selected hero');
      if (rescue && creditsFrame === undefined) assert.equal(read(credits.EN_HER), 1, 'the day credits keep the rescue');
      creditsFrame ??= frame;
      pages.add(read(credits.CR_PAGE));
    }
    if (creditsFrame !== undefined && pc === title['TL-DRAW'] && bank === BANK.title) returnFrame ??= frame;
  }
});

function carryDamsel() {
  // The original room starts without a damsel. Supply a living one just
  // before the exit of the existing route, using the game's own grab code.
  assert.equal(read(game.HEND), 40, 'Olmec is already beaten');
  assert.equal(read(game.MRESCUED), 0);
  const invoke = (address, bank, registers) => {
    const stop = 0x0200, prior = nes.debug.enter(address, bank, stop, registers);
    try {
      for (let i = 0; nes.debug.pc !== stop; i++) {
        assert(i < 20000, 'the rescue fixture call returned');
        nes.instruction();
      }
      return nes.state.x;
    } finally { nes.debug.leave(prior); }
  };
  const { THING } = require('../../compiler/things');
  place(0x7210, read(game.H_X, 2));
  place(0x7212, read(game.H_Y, 2));
  const slot = invoke(game.CREATURE_MAKE, undefined, { a: THING.damsel, x: 0x80 });
  assert(slot < 64 && read(game.OHP + slot) > 0, 'a living damsel was created');
  place(0x7e, slot);
  invoke(game.GRASP, BANK.notice & 127, { x: 0x7e });
  assert.equal(read(game.HELD, 2), slot);
  return slot;
}

function location(addr) {
  assert(Number.isInteger(addr) && (addr >= 0 && addr < 0x800 || addr >= 0x6000 && addr < 0x8000 ||
    addr >= 0xA000 && addr < 0xC000),
    `invalid RAM address ${addr}`);
  if (addr >= 0xA000) return [nes.prgRam, 0x4000 + addr - 0xA000];
  return addr < 0x800 ? [nes.ram, addr] : [nes.prgRam, addr - 0x6000];
}

function read(addr, size = 1) {
  const [ram, at] = location(addr);
  let value = 0;
  for (let i = 0; i < size; i++) value += ram[at + i] * 256 ** i;
  return value;
}

function place(addr, value, size = 2) {
  const [ram, at] = location(addr);
  for (let i = 0; i < size; i++) ram[at + i] = value >>> (8 * i);
}

function placeHero(col, row, offset) {
  position(col * 16 + 8 + offset, row * 16 + 8);
}

function position(x, y) {
  place(game.H_X, x);
  place(game.H_Y, y);
  place(game.H_VX, 0);
  place(game.H_VY, 0);
  for (const name of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) {
    const [ram, at] = location(game[name]);
    ram[at] = 1;
  }
  const [cache, at] = location(game.H_WIN_SAFE);
  cache[at] = 0;
}

function tick(pad = routePad) {
  const step = steps;
  const check = route && !deathCheck && !checkedRoom && step === 150;
  let name = screenshots && route && roomPictures.get(step);
  if (screenshots && route && step > 0 && !awakePicture && (read(boss.OLFLAGS) & 5) === 4) {
    const x = read(boss.OLX, 2) - read(game.DISPX, 2);
    const y = read(boss.OLY, 2) - read(game.DISPY, 2) + 24;
    if (x >= 8 && x <= 192 && y >= 24 && y <= 176) {
      awakePicture = true;
      name = 'olmec-awake';
    }
  }
  const fast = nes.fast;
  if (check || name) nes.fast = false;
  nes.pad = pad;
  frame++;
  try { nes.frame(); } finally { nes.fast = fast; }
  if (check) {
    const { checkRoomPicture } = require('./olmec-room-picture');
    const { floor, wall } = checkRoomPicture({ screen: nes.screen, oam: nes.oam, seed: route.seed,
      x: read(game.DISPX, 2), y: read(game.DISPY, 2), bossX: read(boss.OLX, 2), bossY: read(boss.OLY, 2) });
    checkedRoom = true;
    console.log(`room picture matched ${floor} floor and ${wall} wall pixels at frame ${frame}`);
  }
  if (name) {
    roomPictures.delete(step);
    savePicture(name);
  }
}

function picture(name) {
  if (!screenshots) return;
  nes.fast = false;
  tick();
  nes.fast = true;
  savePicture(name);
}

function savePicture(name) {
  const { encodePng } = require('../../tools/png');
  fs.mkdirSync(screenshots, { recursive: true });
  const data = Buffer.alloc(256 * 240 * 4);
  nes.screen.forEach((colour, i) => {
    const rgb = createNes.PALETTE[colour];
    data[i * 4] = rgb >> 16;
    data[i * 4 + 1] = rgb >> 8;
    data[i * 4 + 2] = rgb;
    data[i * 4 + 3] = 255;
  });
  fs.writeFileSync(path.join(screenshots, name + '.png'), encodePng({ w: 256, h: 240, data }));
  console.log(`picture ${name} seed ${read(game.HEAD, 4)} step ${read(game.H_TIME, 2)} frame ${frame}`);
}

function until(label, ready, limit, pad = () => routePad) {
  for (let i = 0; !ready(); i++) {
    assert(i < limit, `${label} timed out at frame ${frame} (level ${read(game.HLEVEL)}, hero ${read(game.H_X, 2)},${read(game.H_Y, 2)}, exit ${read(game.HEND)},${read(game.HEND + 1)}, state ${read(game.H_STATE)}, dead ${read(game.H_DEAD)}, input ${read(game.IN)}, mode ${read(game.MODE)}, wish ${read(game.WISH, 2)})`);
    tick(pad(i));
  }
}

if (front || !route || whole) nes.prgRam.set(require('./save-record').record(), 0x3F00);
until('notice', () => notice, 500);
for (let i = 0; i < 6; i++) tick();
let playsBefore, winsBefore;
if (front) { shortcutsAndDeaths(); return; }
if (route && !whole) {
  playsBefore = read(game.BESTS + 9, 2);
  winsBefore = read(game.BESTS + 13, 2);
  place(game.HEAD, route.seed, 4);
  place(game.HLEVEL, 16, 1);
  for (const name of ['GEN_STATE', 'HSTATE', 'HHERO']) place(game[name], 0, 1);
  place(game.WISH, 3);
  until('recorded route to the final door', () => doorFrame !== undefined || (steps && read(game.H_DEAD)), 3 * route.pads.length + 400);
  assert(doorFrame !== undefined, `the replay died at step ${steps}`);
  assert.equal(doorStep, route.pads.length, 'the last recorded pad enters the door');
  assert(doorHp > 0 && doorHp < 0x8000, 'hero alive at the door');
  assert(checkedRoom, 'the replay checked the room background');
  routePad = 0;
} else playAllLevels();

function playAllLevels() {
  if (whole) {
    // Qualify at the lowest original target for each trophy.
    if (hero === 1) place(game.BESTS + 7, 8);
    if (hero === 2) {
      place(game.BESTS, 200000, 3);
      place(game.BESTS + 3, 600);
      place(game.BESTS + 5, 120);
      place(game.BESTS + 7, 8);
    }
  }
  tick(PAD.start);
  tick(PAD.start);
  tick();
  const inTitle = () => read(game.MAPPER_BANK) === BANK.title;
  until('title', () => inTitle() && read(title.TL_STATE) > 0, 350);
  playsBefore = read(game.BESTS + 9, 2);
  winsBefore = read(game.BESTS + 13, 2);
  if (whole && hero === 1) {
    waitForTitleHero();
    until('scores door', () => read(game.MAPPER_BANK) === BANK.scores &&
      read(scores.SC_PRIZES + 3) === 3, 700, () => walkTo(152));
    changeHero(1, scoresAlcove);
    until('title from scores', () => inTitle() && read(title.TL_WHO) === 2, 700, () => walkTo(24));
  } else if (whole && hero === 2) {
    waitForTitleHero();
    changeHero(2, i => upperDoor(72, i));
    until('down from the Shortcut House', () => read(game.H_Y, 2) >= 176, 280, () => PAD.right);
  }
  let titleReady = false;
  until('start door', () => titleReady && !inTitle(), 900, i => {
    const x = read(game.H_X, 2);
    titleReady ||= read(title.TL_STATE) === 3;
    if (i < 20) return 0;
    if (!titleReady) return i & 8 ? PAD.start : 0;
    return x > 75 ? PAD.left : x < 69 ? PAD.right : PAD.up;
  });

  let caveSeed;
  for (let level = 1; level <= 16; level++) {
    until(`play level ${level}`, () => gameplay && read(game.HLEVEL) === level && !read(game.LOADING, 2) &&
      !read(game.WISH, 2) && read(game.H_TIME, 2) > 0, 2200,
    i => i > 500 && i % 20 >= 10 ? PAD.b : 0);
    const seed = read(game.HEAD, 4);
    caveSeed ??= seed;
    assert.equal(seed, caveSeed, `seed carried to level ${level}`);
    assert.equal(read(game.MODE), 0, `level ${level} is playable`);
    assert.equal(read(game.H_DEAD), 0, `hero alive on level ${level}`);
    assert.equal(read(game.COLS), 42, `level ${level} width`);
    assert(read(game.ROWS) >= 34, `level ${level} height`);
    if (level === 16) assert.equal(read(game.ROWS), 55, 'last room height');

    if (whole) {
      assert.equal(read(game.HHERO), hero, `selected hero at level ${level}`);
      assert.equal(seed, route.seed);
      if (level === 1) {
        assert.deepEqual(['LIFE', 'BOMBS', 'ROPES'].map(name => read(game[name])),
          hero === 2 ? [2, 0, 0] : [4, 4, 4], 'the selected hero’s starting supplies');
      }
      if (level === 16) {
        if (hero === 0) checkRoomDeath();
        until('recorded route to the final door',
          () => doorFrame !== undefined || read(game.H_DEAD), 3 * route.pads.length + 400);
        assert(doorFrame !== undefined, `the replay died at step ${steps}`);
        assert.equal(doorStep, route.pads.length, 'the last recorded pad enters the door');
        assert(doorHp > 0 && doorHp < 0x8000 && checkedRoom, 'the hero and the room passed the fight');
        routePad = 0;
        break;
      }
    }
    for (let i = 0; i < 8; i++) tick();
    if (level === 16) {
      if (boss && read(game.HEND) === 255) {
        until('Olmec wakes', () => (read(boss.OLFLAGS) & 5) === 4, 1200);
        picture('olmec');
        // Set up the existing lava contact so the actor opens the door during gameplay.
        place(boss.OLY, 770);
        until('victory door opens', () => read(game.HEND) === 40 && !(read(boss.OLFLAGS) & 4), 90);
      }
      picture('level-16');
    }
    const col = read(game.HEND), row = read(game.HEND + 1);
    assert(col > 0 && col < read(game.COLS) - 1 && row > 0 && row < read(game.ROWS) - 1,
      `level ${level} exit lies in the room`);
    console.log(`level ${level} seed ${seed} step ${read(game.H_TIME, 2)} frame ${frame}`);
    const up = process.env.PROGRESSION_FAULT === 'last-up' && level === 16 ? 0 : PAD.up;
    for (const offset of [0, -4, 4]) {
      arrival = [col, row, offset];
      for (let i = 0; i < 24 && read(game.MODE) !== 1; i++) tick(up);
      if (read(game.MODE) === 1) break;
    }
    until(`level ${level} exit animation`, () => read(game.MODE) === 1, 30, () => up);
    tick();
  }
}

function walkTo(x) {
  const here = read(game.H_X, 2);
  if (Math.abs(here - x) > 5) return here > x ? PAD.left : PAD.right;
  return read(game.H_VX, 2) ? 0 : PAD.up;
}

function waitForTitleHero() {
  until('hero in title', () => read(title.TL_WHO) === 2, 400, i => i % 16 < 8 ? PAD.start : 0);
}

function upperDoor(x, i) {
  const here = read(game.H_X, 2);
  const y = read(game.H_Y, 2);
  const state = read(game.H_STATE, 2);
  const catching = PAD.up | (state !== 14 && i % 20 < 10 ? PAD.a : 0);
  if (y > 136) return state === 14 || Math.abs(here - 216) <= 6
    ? catching : here < 216 ? PAD.right : PAD.left;
  if (state === 14) return y > 112 ? PAD.up : PAD.left | (i & 1 ? PAD.a : 0);
  if (Math.abs(here - x) > 5) return here > x ? PAD.left : PAD.right;
  return read(game.H_VX, 2) ? 0 : i % 12 < 6 ? PAD.up : 0;
}

function scoresAlcove(i) {
  const x = read(game.H_X, 2);
  const y = read(game.H_Y, 2);
  const state = read(game.H_STATE, 2);
  if (state === 23) return i % 4 ? 0 : PAD.a;
  if (y === 152 && state >= 10 && state <= 13) {
    if (x < 52) return PAD.right;
    if (x > 60) return PAD.left;
    return read(game.H_VX, 2) ? 0 : i % 12 < 6 ? PAD.up : 0;
  }
  return x < 28 ? PAD.right : PAD.right | (i % 40 < 36 ? PAD.a : 0);
}

function changeHero(wanted, pads) {
  until('changing door', () => read(game.HHERO) === wanted, 650, pads);
  for (let i = 0; i < 8; i++) tick(0);
  console.log(`selected hero ${wanted} at frame ${frame}`);
}

function shortcutsAndDeaths() {
  place(game.TUNNELS, 3, 1); // All tunnels paid for on this profile.
  const paid = nes.debug.snapshot();
  const atTitle = () => read(game.MAPPER_BANK) === BANK.title && read(title.TL_WHO) === 2;
  const atLevel = level => gameplay && read(game.HLEVEL) === level && read(game.MODE) === 0 &&
    !read(game.LOADING, 2) && !read(game.WISH, 2) && read(game.H_TIME, 2) > 0;
  for (const [level, x] of [[1, 72], [5, 40], [9, 104], [13, 168]]) {
    nes.debug.restore(paid);
    gameplay = false;
    for (let i = 0; i < 4; i++) tick(PAD.start);
    waitForTitleHero();
    const door = level === 1 ? () => walkTo(x) : i => upperDoor(x, i);
    until(`door to level ${level}`, () => atLevel(level), 1200, door);
    assert.equal(read(game.SHORTCUT), Number(level > 1));
    const seed = read(game.HEAD, 4);
    tick(0);
    until('pause page', () => read(game.MAPPER_BANK) === game.PAUSE_BANK, 180, i => i % 16 < 8 ? PAD.start : 0);
    for (let i = 0; i < 20; i++) tick(0);
    until('death from pause', () => read(game.H_DEAD) !== 0, 170, () => PAD.select | PAD.b);
    finishDeath(level, atTitle);
    gameplay = false;
    until(`restart level ${level}`, () => atLevel(level), 1200, door);
    assert.notEqual(read(game.HEAD, 4), seed, 'restart generated a new cave');
    assert.deepEqual(['LIFE', 'BOMBS', 'ROPES'].map(name => read(game[name])), [4, 4, 4]);
    console.log(`level ${level} opened at seed ${seed}, died, returned to scores and title, restarted at seed ${read(game.HEAD, 4)}`);
  }
  assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; '));
}

function finishDeath(level, atTitle) {
  const before = read(game.BESTS + 11, 2);
  const since = wishes.length;
  until('game over', () => wishes.slice(since).some(wish => wish.value === 4 && wish.level === level), 400, () => 0);
  until('death recorded', () => read(game.BESTS + 11, 2) === before + 1, 400, () => 0);
  for (let i = 0; i < 120; i++) tick(0);
  until('title after death', atTitle, 1100, i => read(game.MAPPER_BANK) === BANK.scores
    ? walkTo(24) : i % 24 < 12 ? PAD.start : 0);
}

function checkRoomDeath() {
  // Branch from normal level 16 arrival, fall into the lava, then resume
  // the winning run from the exact pre-death checkpoint.
  const checkpoint = nes.debug.snapshot();
  const start = frame;
  const priorWishes = wishes.length;
  deathCheck = true;
  position(320, 774);
  until('Olmec room lava death', () => read(game.H_DEAD), 130, () => 0);
  finishDeath(16, () => read(game.MAPPER_BANK) === BANK.title && read(title.TL_WHO) === 2);
  gameplay = false;
  until('new game after Olmec death', () => gameplay && read(game.HLEVEL) === 1 &&
    read(game.MODE) === 0 && !read(game.LOADING, 2), 1200, () => walkTo(72));
  console.log('level 16 lava death returned to scores and title, restarted at level 1');
  nes.debug.restore(checkpoint);
  deathCheck = false;
  frame = start;
  wishes.length = priorWishes;
}

until('ending', () => endingFrame !== undefined, 900);
assert(wishes.some(wish => wish.level === 16 && wish.value === 5 && wish.frame <= endingFrame),
  'the final exit must request the ending');
assert(!wishes.some(wish => wish.value === 4), 'a death interrupted the run');
if (route) console.log(`ending started at frame ${endingFrame}`);
for (let i = 0; i < 8; i++) tick();
picture('ending');
until('credits', () => creditsFrame !== undefined, 4500, i =>
  read(game.MAPPER_BANK) === BANK.ending && read(ending.EN_SCENE) === 2 &&
  read(ending.EN_STATUS) >= 7 && i % 40 >= 38 ? PAD.b : 0);
assert.deepEqual([...scenes].filter(scene => scene !== 3), [0, 1, 2], 'ending scenes in order');
until('credits text', () => fullCredits ? pages.size >= 4 : pages.has(1), 5000);
if (route) console.log(`credits started at frame ${creditsFrame}, first credit shown at frame ${frame}`);
for (let i = 0; i < 8; i++) tick();
picture('credits');
if (fullCredits) {
  until('port credits text', () => read(game.MAPPER_BANK) === BANK.credits &&
    read(credits.CR_PAGE) === PORT_PAGE && !read(credits.CR_ROWS) && !read(credits.TL_ROWGO), 2500);
  assertPortPage(nes, rom, false);
  picture('port-credits');
}
let scoreFrames = 0;
until('title after the credits', () => returnFrame !== undefined, 6500, () => {
  if (!fullCredits && read(game.MAPPER_BANK) === BANK.credits) return PAD.b;
  if (read(game.MAPPER_BANK) !== BANK.scores) return 0;
  scoreFrames++;
  return scoreFrames > 90 && scoreFrames % 16 < 8 ? PAD.up : 0;
});
if (whole) {
  assert.deepEqual(wishes.filter(wish => wish.value === 1 && wish.level < 16).map(wish => wish.level),
    Array.from({ length: 15 }, (_, i) => i + 1), 'all cave doors requested the next level in order');
  assert(scoreFrames > 90, 'saw the scores room after the credits');
}
if (fullCredits) assert.deepEqual([...pages], [0, 1, 2, 3, 4, 5, 6, PORT_PAGE], 'all credits pages played in order');
assert.equal(read(game.BESTS + 9, 2), playsBefore + 1, 'one completed game is saved');
assert.equal(read(game.BESTS + 13, 2), winsBefore + 1, 'one win is saved');
if (rescue) assert.equal(read(game.BESTS + 7, 2), 1, 'the rescue is saved exactly once');
const saved = Buffer.from(nes.prgRam.subarray(game.BESTS - 0x6000, game.BESTS - 0x6000 + 15));
assert([0x3F00, 0x3F80].some(offset => nes.prgRam[offset] === 0xA5 &&
  nes.prgRam[offset + 1] === 2 && saved.equals(nes.prgRam.subarray(offset + 8, offset + 23))),
'the battery record contains the saved scores');
if (whole) {
  const restart = createNes(rom, { fast: true, audio: false, powerOnSeed: powerSeed + 1 });
  restart.prgRam.set(nes.prgRam.subarray(0x3F00, 0x3F99), 0x3F00);
  for (let i = 0; i < 170; i++) restart.frame();
  const bests = game.BESTS - 0x6000;
  assert(saved.equals(restart.prgRam.subarray(bests, bests + 15)), 'a cold boot loaded the exact saved scores');
  console.log(`power cycle recovered serial record with ${playsBefore + 1} plays and ${winsBefore + 1} wins`);
}
assert.equal(nes.warnings.size, 0, [...nes.warnings].join('; '));
console.log(`ending at frame ${endingFrame}, credits at frame ${creditsFrame}, pages ${[...pages].join(', ')}, title at frame ${returnFrame}, saved plays ${playsBefore + 1}, wins ${winsBefore + 1}`);
if (route) {
  if (screenshots) assert(awakePicture, 'captured the active boss in view');
  assert(longest <= 3, `a fight step delayed more than three pictures at step ${longestStep}`);
}
