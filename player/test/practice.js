#!/usr/bin/env node
'use strict';
// Controller-only onboarding and both exits, plus blank and legacy SRAM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../nes');
const { createTitle, PAD } = require('../../reference/front');
const { createPractice } = require('../../reference/practice');
const { practiceMap } = require('../../compiler/tutorial');
const { record } = require('./save-record');
const { open, store } = require('./page-battery');
const { encodePng } = require('../../tools/png');

const dir = process.argv[2] ?? 'build/title';
const pictures = process.argv[3];
const rom = fs.readFileSync(path.join(dir, 'title.nes'));
const symbols = name => Object.fromEntries(fs.readFileSync(path.join(dir, name + '.sym'), 'latin1')
  .trim().split('\n').map(line => [line.slice(5), parseInt(line, 16)]));
const game = symbols('game'), title = symbols('title');
const { LEFT, RIGHT, UP, A, START } = PAD;
const TITLE_BANK = 0xd7;
const room = practiceMap();
const titleDoorPad = (x, col) => Math.abs(x - col) <= 3 ? UP : x < col ? RIGHT : LEFT;
const coursePad = x => x >= 621 ? UP : RIGHT | ((x >= 146 && x < 223 || x >= 482 && x < 527) ? A : 0);

function playReference(door, proceed) {
  const lobby = createTitle({ start: 2, roll: () => 0 });
  const col = door === 'start' ? 72 : 184;
  for (let step = 0; !lobby.event && step < 240; step++) {
    lobby.step(lobby.exit ? 0 : titleDoorPad(lobby.hero.x, col));
  }
  assert.equal(lobby.event, door);
  const practice = createPractice(), lessons = new Set();
  let event;
  for (let step = 0; !event && step < 260; step++) {
    const x = practice.world.hero.x;
    event = practice.step(proceed ? coursePad(x) : x > 27 ? LEFT : UP);
    lessons.add(practice.lesson()?.lines[0]);
  }
  assert.equal(event, proceed ? 'mines' : 'title');
  assert.equal(lessons.size, proceed ? room.prompts.length : 1);
  assert.equal(practice.world.bombs, proceed ? 3 : 0);
}

function machine(saved) {
  let frame = 0, inGame = false;
  const nes = createNes(rom, {
    audio: false, fast: true, powerOnSeed: 19,
    watch: [game['PLAY-STEP']],
    onExec() { inGame = true; }
  });
  const save = () => Buffer.from(nes.prgRam.subarray(0x3f00, 0x3f99));
  nes.prgRam.set(saved ?? Buffer.alloc(0x99), 0x3f00);
  function read(address, size = 1) {
    const ram = address < 0x800 ? nes.ram : nes.prgRam;
    const i = address < 0x800 ? address : address - 0x6000;
    return size === 2 ? ram[i] + 256 * ram[i + 1] : ram[i];
  }
  const get = (name, size) => read(game[name], size);
  const x = () => get('H_X', 2);
  const titleReady = () => get('MAPPER_BANK') === TITLE_BANK && read(title.TL_WHO) === 2;
  const playing = level => inGame && get('HLEVEL') === level && !get('LOADING') &&
    !get('WISH', 2) && get('LTIME', 2) > 0 && get('MODE') === 0;
  function tick(pad = 0) {
    frame++;
    nes.pad = pad;
    nes.frame();
  }
  function until(label, ready, pad, limit = 700) {
    for (let i = 0; !ready(); i++) {
      assert(i < limit, `${label} frame ${frame}: level ${get('HLEVEL')}, bank ${get('MAPPER_BANK')}, hero ${x()},${get('H_Y', 2)}, wish ${get('WISH', 2)}`);
      tick(pad(i));
    }
  }
  function boot() {
    until('title', titleReady, i => i % 32 >= 20 ? START : 0);
    tick();
    tick();
  }
  function enter(col, level) {
    inGame = false;
    until('door and playable room', () => playing(level), i => {
      const pad = titleReady() ? titleDoorPad(x(), col) : 0;
      return pad === UP && i % 16 < 8 ? 0 : pad;
    });
    assert.equal(get('H_HP', 2), 4);
  }
  function lesson() {
    const offset = game.PRACTICE_BUFFER - 0x6000;
    const bytes = nes.prgRam.subarray(offset, offset + 62);
    return Buffer.from(bytes.subarray(0, bytes.indexOf(0))).toString('ascii').split('\x01');
  }
  function picture(name) {
    if (!pictures) return;
    nes.fast = false;
    tick();
    tick();
    nes.fast = true;
    const data = Buffer.alloc(256 * 240 * 4);
    nes.screen.forEach((colour, i) => data.writeUInt32BE((createNes.PALETTE[colour] * 256 + 255) >>> 0, i * 4));
    fs.mkdirSync(pictures, { recursive: true });
    fs.writeFileSync(path.join(pictures, name + '.png'), encodePng({ w: 256, h: 240, data }));
  }
  return { nes, read, get, x, save, titleReady, playing, tick, until, boot, enter, lesson, picture, frames: () => frame };
}

playReference('start', false);
playReference('practice', true);
const fresh = machine();
fresh.boot();
fresh.picture('title-door');
fresh.enter(72, 0);
assert.deepEqual([fresh.get('COLS'), fresh.get('ROWS'), fresh.get('BOMBS'), fresh.get('ROPES')], [42, room.rows, 0, 2]);
fresh.until('first prompt', () => fresh.lesson()[0] === room.prompts[0].lines[0], () => 0, 30);
assert.deepEqual(fresh.lesson(), room.prompts[0].lines);
for (let i = 0; i < 14; i++) fresh.tick();
fresh.picture('practice-entrance');
fresh.until('return door to title', fresh.titleReady, () => fresh.playing(0) ? fresh.x() > 27 ? LEFT : UP : 0);
assert.equal(fresh.x(), 184);
const visited = fresh.save(), blank = Buffer.alloc(19);
assert.deepEqual(visited.subarray(0, 25), record(1, blank));

fresh.enter(184, 0);
const shown = new Set();
let raised = false, ladderPicture = false, lastBombs = 0;
fresh.until('practice exit to Mines', () => fresh.playing(1), () => {
  if (!fresh.playing(0)) return 0;
  const lines = fresh.lesson();
  if (fresh.get('TALKNOW') === 255 && lines[0]) shown.add(lines.join('\n'));
  raised ||= fresh.get('H_Y', 2) <= 152;
  lastBombs = fresh.get('BOMBS');
  if (pictures && !ladderPicture && fresh.x() >= 331) {
    fresh.picture('practice-ladder');
    ladderPicture = true;
  }
  return coursePad(fresh.x());
}, 850);
assert(raised, 'the hero jumped onto the first step');
assert.equal(lastBombs, 3, 'the bomb bag was collected');
assert.deepEqual([...shown], room.prompts.map(({ lines }) => lines.join('\n')));
assert.deepEqual([fresh.get('BOMBS'), fresh.get('ROPES')], [4, 4]);
assert.equal(fresh.get('MONEY', 2), 0);
assert.deepEqual(fresh.save(), visited);

const reboot = machine(visited);
reboot.boot();
reboot.enter(72, 1);
assert.deepEqual(reboot.save(), visited);
const old = Buffer.alloc(0x99), payload = Buffer.from([2, 65, 0, 0, 25, 33, 1, 17, 2, 80, 0, 2, 0, 5, 0, 4, 0, 1, 0]);
old.set(record(7, blank), 0);
old.set(record(8, payload), 0x80);
const legacy = machine(old);
legacy.boot();
assert.equal(legacy.get('TUNNELS'), 2);
assert.equal(legacy.get('BESTS', 2), payload[4] + (payload[5] << 8));
legacy.enter(184, 0);
legacy.until('legacy practice retreat', legacy.titleReady, () => legacy.playing(0) ? legacy.x() > 27 ? LEFT : UP : 0);
assert.deepEqual(legacy.save(), old);
legacy.enter(72, 1);
assert.deepEqual(legacy.save(), old);
for (const m of [fresh, reboot, legacy]) assert.equal(m.nes.warnings.size, 0, [...m.nes.warnings].join());
const browser = store(), oldSlot = 'battery predecessor';
browser.m.set(oldSlot, old.toString('base64'));
const upgraded = open(rom, browser, oldSlot);
assert.deepEqual(Buffer.from(upgraded.ram()), old);
assert.equal(browser.sets, 1);
upgraded.reset();
assert.equal(browser.sets, 1, 'migration only runs once');
const corrupt = store(), damaged = Buffer.from(old);
damaged[23] ^= 1;
damaged[0x80 + 23] ^= 1;
corrupt.m.set(oldSlot, damaged.toString('base64'));
assert.notDeepEqual(Buffer.from(open(rom, corrupt, oldSlot).ram()), damaged);
assert.equal(corrupt.sets, 0);
console.log(`practice: ${shown.size} prompts, both room exits, first Start and explicit door, fresh reboot, two legacy slots and browser migration verified in ${fresh.frames() + reboot.frames() + legacy.frames()} frames`);
