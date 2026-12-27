#!/usr/bin/env node
'use strict';
// Capture the README scenes from a built release cartridge.
//   node tools/shots.js ROM OUTDIR [name ...]
// The matching game.sym and title.sym are found next to ROM or in its title/
// build directory. Names can include the .png extension.
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../player/nes');
const { Machine } = require('./live-machine');
const { KEYS } = require('./readme-shots');

// Filename, level, seed, generation byte, hero placement, camera target,
// and actions. Coordinates are world pixels. Null uses the game's start or
// camera. Numbers wait in NES frames; strings hold buttons for N frames.
// Arrays reposition the hero at a step boundary, and objects set game counters.
// Some close-ups use temporary invincibility while the actors take their pose.
const SCENES = [
  ['title',               0, 0, 0, null,       null,       ['title', 'LEFT:64', 12]],
  ['tutorial',            0, 0, 0, null,       null,       ['practice', [264,168], 66, 'B:16']],
  ['play',                1, 5, 0, null,       null,       ['LEFT:30', 'LEFT+B:8']],
  ['dice',                2, 22, 0, [360,120], [264,16],   [60]],
  ['altar',               4, 22, 0, [536,120], [376,16],   [60]],
  ['giant-spider',        3, 46, 0, [344,120], [212,16],   ['LEFT:26', 72]],
  ['damsel',              4, 3, 0, [200,424],  [104,304],  [50]],
  ['boulder',             1, 13, 0, [584,120], [384,16],   [20, 'DOWN:10', 'DOWN+B:6', 'LEFT:14', 178, 'LEFT:52']],
  ['explosion',           1, 5, 0, [328,248],  [168,128],  [20, 'LEFT:3', 'SELECT+B:4', 244]],
  ['ghost',               4, 14, 0, [488,504], [328,337],  [20, { LTIME: [4490,2] }, 200]],
  ['dark',                2, 3, 0, [536,120],  [408,16],   [60]],
  ['jungle',              8, 1, 0, [488,472],  [384,337],  [40]],
  ['monkey',              6, 4, 0, [392,520],  [264,337],  [170]],
  ['mantrap',             6, 1, 0, [216,472],  [112,337],  [24, 'RIGHT+A:16'], { guard: true }],
  ['spears',              8, 1, 0, [360,216],  [264,96],   [62], { life: 16 }],
  ['kali',                6, 5, 0, [520,488],  [380,337],  [60]],
  ['lake',                8, 16, 0, [216,616], [56,465],   [65], { guard: true }],
  ['idol',                5, 4, 0, [408,40],   [248,0],    [20, 'DOWN:12', 'DOWN+B:8', 'LEFT+B:12']],
  ['graveyard',           8, 3, 0, [280,344],  [127,224],  [40]],
  ['skull',               5, 22, 0, [232,440], [79,337],   [75]],
  ['dark-graveyard',      5, 86, 0, [232,104], [104,0],    [58]],
  ['market',              7, 1, 3, [424,248],  [264,128],  [60], { life: 16, money: 60000 }],
  ['tunnel-man',          4, 0x12345678, 0, null, null,    ['between', 350]],
  ['shop',                6, 3, 0, [120,248],  [0,128],    [60], { guard: true }],
  ['pause',               6, 1, 0, [504,472],  [351,337],  [40, 'START:4', 20], { money: 1250 }],
  ['ice-yeti-king',       11, 10, 4, [440,248], [286,128], [62], { guard: true }],
  ['ice-alien-ship',      10, 6, 4, [424,232],  [328,112], [56], { guard: true }],
  ['ice-alien-boss',      10, 6, 4, [568,216],  [416,96],  [56], { guard: true }],
  ['ice-moai',            10, 6, 0, [216,200],  [120,80],  [55], { guard: true }],
  ['ice-frozen-caveman',   9, 19, 0, [136,72],  [24,0],    [48], { guard: true }],
  ['ice-springs',         10, 1, 0, [408,104],  [280,0],   [42, [376,104], 43], { guard: true }],
  ['ice-spikes',          11, 10, 4, [360,376], [264,256], [40], { guard: true }],
  ['ice-shop',            10, 11, 0, [104,248], [0,128],   [70], { guard: true }],
  ['ice-ufo',              9, 19, 0, [472,72],  [376,0],   [54], { guard: true }],
  ['ice-damsel',          12, 19, 4, [488,392], [328,272], [30], { guard: true }],
  ['temple-play',         14, 2, 0, [232,296],  [136,160], [34], { guard: true }],
  ['temple-hawkman',      13, 2, 0, [168,248],  [72,128],  [76, [168,248], 12], { guard: true }],
  ['temple-tomb-lord',    13, 3, 0, [248,120],  [152,16],  [134], { guard: true }],
  ['temple-smash-trap',   13, 3, 0, [312,72],   [216,0],   [134], { guard: true }],
  ['temple-spear-trap',   13, 1, 0, [536,72],   [376,0],   [134], { guard: true }],
  ['temple-idol',         13, 3, 0, [232,248],  [136,128], [134], { guard: true }],
  ['temple-altar',        13, 2, 0, [248,344],  [104,224], [134], { guard: true }],
  ['temple-lava',         15, 15, 0, [168,488], [72,337],  [134], { guard: true }],
  ['temple-shop',         13, 32, 0, [408,248], [248,128], [134], { guard: true }],
  ['temple-city-of-gold', 15, 1, 8, [136,360],  [24,236],  [10], { guard: true }],
];

function symbols(romFile) {
  const folder = path.dirname(romFile);
  const candidates = [folder, path.join(folder, 'title'), path.join(folder, 'levels/game')];
  const game = [romFile.replace(/\.nes$/i, '.sym'), ...candidates.map(dir => path.join(dir, 'game.sym'))]
    .find(file => file !== romFile && fs.existsSync(file));
  if (!game) throw Error('cannot find game.sym for the ROM; use the ROM in its build directory');
  const title = [path.dirname(game), ...candidates].map(dir => path.join(dir, 'title.sym')).find(file => fs.existsSync(file));
  if (!title) throw Error('cannot find title.sym for the ROM; use the ROM in its build directory');
  const read = file => Object.fromEntries(fs.readFileSync(file, 'latin1').trim().split('\n')
    .map(line => [line.slice(5), parseInt(line, 16)]));
  // Both builds publish shared RAM symbols. Game code addresses come from game.sym.
  const names = { ...read(title), ...read(game) };
  for (const name of ['WAIT-START', 'PLAY-STEP', 'VIEW', 'CAMERA', 'TL_WHO', 'TITLE_BANK']) {
    if (!Number.isInteger(names[name])) throw Error(`symbol files are missing ${name}`);
  }
  return names;
}

function onCartridge(rom, constants) {
  // Reuse the live machine's RAM, controller placement, and PNG capture on
  // the release cartridge. Its normal constructor boots the development ROM.
  const machine = Object.assign(Object.create(Machine.prototype), { constants, words: {}, pendingPad: null });
  const nes = machine.nes = createNes(rom, { audio: false, fast: true, powerOnSeed: 1, ppuPhase: 0,
    debug: { promptBank: 0, promptRam: 0xE000 }, watch: [constants['PLAY-STEP']],
    onExec() {
      if (!machine.quiet) return;
      const timer = constants.TALKTIME;
      // Expire incidental chatter through the normal HUD writer.
      if (machine.read(timer) > 1) machine.write(timer, 1);
    } });
  machine.debug = nes.debug;
  return machine;
}

function shoot(rom, sym, scene, file) {
  const [name, level, seed, gen, hero, camera, actions, options = {}] = scene;
  const live = onCartridge(rom, sym), { nes } = live;
  const read = (n, width = 1) => live.read(sym[n], width);
  const write = (n, value, width = 1) => live.write(sym[n], value, width);
  const wait = (n, pad = 0) => {
    nes.pad = pad;
    for (let i = 0; i < n; i++) nes.frame();
    nes.pad = 0;
  };
  const untilFrame = (condition, description, limit = 800) => {
    for (let i = 0; !condition(); i++) {
      if (i === limit) throw Error(`no ${description} after ${i} frames`);
      wait(1);
    }
  };
  // STATUS and SAY_CHANGES write these tiles to the HUD nametable on page 1.
  // After speech, the icons can return several frames before the numbers.
  const hudReady = () => [
    [0x44, 2, read('H_HP', 2)],
    [0x48, 2, read('BOMBS')],
    [0x4c, 2, read('ROPES')],
    [0x50, 6, read('MONEY', 3)],
  ].every(([cell, width, value]) => {
    const digits = String(value).padEnd(width, ' ');
    const tiles = nes.vram.subarray(0x400 + cell, 0x400 + cell + width);
    return digits.length === width && tiles.every((tile, i) => tile === digits.charCodeAt(i));
  });
  const put = ([x, y], view) => {
    live.execute(`put ${x} ${y}`);
    if (view) {
      write('LOGICX', Math.max(0, Math.min(view[0] - 32, read('MAXLX', 2))), 2);
      write('LOGICY', Math.max(0, Math.min(view[1] - 24, read('MAXLY', 2))), 2);
    }
  };
  const title = () => {
    wait(4, KEYS.START);
    untilFrame(() => read('MAPPER_BANK') === sym.TITLE_BANK, 'title room');
    wait(4);
    wait(4, KEYS.START);
    untilFrame(() => read('MAPPER_BANK') === sym.TITLE_BANK && read('TL_WHO') === 2, 'title hero');
    wait(20);
  };
  const practice = () => {
    title();
    for (let frame = 0; read('MAPPER_BANK') === sym.TITLE_BANK; frame++) {
      if (frame === 240) throw Error('the Practice door did not open');
      const x = read('H_X', 2);
      wait(1, x > 187 ? KEYS.LEFT : x < 181 ? KEYS.RIGHT : frame & 8 ? KEYS.UP : 0);
    }
    live.until(sym['PLAY-STEP'], 24000000);
  };
  const between = () => {
    write('MONEY', 12345, 3);
    write('IG_MONEY', 12345, 2);
    write('IG_MONEY_HI', 0);
    write('GAINED', 3300, 3);
    write('LTIME', 3000, 2);
    write('LIFE', 3);
    [3, 2, 0, 0, 1, 0, 0, 0, 4, 3, 0, 0, 3].forEach((count, i) => live.write(sym.KILLS + i, count));
    write('TUNNELS', 0x100, 4);
    write('WISH', 1, 2);
  };

  live.until(sym['WAIT-START'], 12000000, sym.START_BANK & 127);
  wait(6);
  if (level) {
    live.seed(seed, level);
    write('GEN_STATE', gen);
    for (const key of ['WANTED', 'DEFILED', 'KALI_GIFT', 'KALI_SEEN']) write(key, 0);
    write('KALI_FAVOR', 0, 2);
    write('HHERO', 0);
    write('MONEY', options.money ?? 0, 3);
    live.until(sym.VIEW, 24000000, sym.START_BANK & 127);
    write('LIFE', options.life ?? 4);
    if (hero) {
      // VIEW calls CAMERA immediately before filling the real nametable.
      // Set the pose here so the first screen streams from the chosen spot.
      live.until(sym.CAMERA, 24000000, sym.COLD_BANK & 127);
      put(hero, camera);
    }
    live.until(sym['PLAY-STEP'], 24000000);
    live.quiet = true;
    if (options.guard) write('H_INVINCIBLE', 240, 2);
  }
  // Full raster rendering for the staged scene, including real sprite limits.
  nes.fast = false;
  for (const action of actions) {
    if (typeof action === 'number') wait(action);
    else if (action === 'title') title();
    else if (action === 'practice') practice();
    else if (action === 'between') between();
    else if (Array.isArray(action)) { live.until(sym['PLAY-STEP']); put(action); }
    else if (typeof action === 'object') {
      live.until(sym['PLAY-STEP']);
      for (const [key, args] of Object.entries(action)) write(key, ...args);
    } else {
      const [keys, frames] = action.split(':');
      wait(Number(frames), keys.split('+').reduce((pad, key) => pad | KEYS[key], 0));
    }
  }
  // The title and tally have their own layout. Practice uses this row for the lesson.
  if (level && name !== 'tunnel-man') untilFrame(hudReady, 'complete HUD', 90);
  if (nes.warnings.size) throw Error([...nes.warnings].join(', '));
  const hp = read('H_HP', 2);
  if (name !== 'title' && name !== 'tunnel-man' && (read('H_DEAD') || hp < 1 || hp > 99 || read('HLEVEL') !== level)) {
    throw Error(`hero did not survive the scene (level ${read('HLEVEL')}, life ${hp})`);
  }
  if (level && name !== 'tunnel-man' && name !== 'pause') {
    const x = read('H_X', 2) - read('DISPX', 2), y = read('H_Y', 2) - read('DISPY', 2) + 24;
    if (x < 8 || x >= 248 || y < 32 || y >= 228) throw Error('hero is outside the safe part of the picture');
  }
  live.shot(file);
  const values = names => names.map(n => read(n, 2)).join(',');
  if (name === 'tunnel-man') return `transition at frame ${nes.frames}`;
  const view = name === 'title' ? '0,0' : values(['DISPX', 'DISPY']);
  return `hero ${values(['H_X', 'H_Y'])}, camera ${view}, step ${read('LTIME', 2)}, frame ${nes.frames}`;
}

function main([romFile, out, ...names]) {
  if (!romFile || !out) throw Error('usage: node tools/shots.js ROM OUTDIR [name ...]');
  const selected = new Set(names.map(n => n.replace(/\.png$/i, '')));
  for (const name of selected) if (!SCENES.some(scene => scene[0] === name)) throw Error(`unknown scene: ${name}`);
  const sym = symbols(romFile), rom = fs.readFileSync(romFile);
  fs.mkdirSync(out, { recursive: true });
  let failures = 0;
  for (const scene of SCENES) {
    const [name] = scene;
    if (selected.size && !selected.has(name)) continue;
    try {
      const file = name + '.png';
      console.log(`${file}  ${shoot(rom, sym, scene, path.join(out, file))}`);
    } catch (error) {
      failures++;
      console.error(`${name}: ${error.message}`);
    }
  }
  if (failures) process.exitCode = 1;
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { SCENES, shoot, symbols };
