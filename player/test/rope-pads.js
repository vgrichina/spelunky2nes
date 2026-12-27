'use strict';
// Throw and climb ropes on the release cartridge. The fixture selects the
// cave and Olmec's route inventory. Movement and item use are pad inputs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../nes');

const build = path.join(path.resolve(process.argv[2] ?? path.join(__dirname, '../..')), 'build');
const rom = fs.readFileSync(path.join(build, 'mines.nes'));
const symbols = file => Object.fromEntries(fs.readFileSync(path.join(build, file), 'utf8').trimEnd()
  .split('\n').map(line => [line.slice(5), parseInt(line, 16)]));
const game = symbols('levels/game/game.sym');
const olmec = symbols('olmec-game/olmec-game.sym');
const PAD = { right: 1, left: 2, down: 4, up: 8, select: 32, attack: 64, jump: 128 };
const CLIMBING = 14;
const hold = (pad, steps) => Array(steps).fill(pad);
// Follow the seed 4 entrance to the western rope. Brake before the throw
// so it starts in the intended column, then climb to the first landing.
const olmecPads = [
  ...hold(0, 437), ...hold(PAD.right, 14), ...hold(PAD.left, 3),
  PAD.select | PAD.jump, ...hold(0, 34), PAD.select | PAD.down | PAD.attack,
  ...hold(PAD.left | PAD.up, 3), ...hold(0, 3), ...hold(PAD.up, 42)
];
const normalPads = climbSteps => [
  ...hold(0, 4), PAD.select | PAD.jump, ...hold(0, 30),
  ...hold(PAD.right, 7), PAD.up | PAD.jump, ...hold(PAD.up, climbSteps),
  ...hold(0, 5), ...hold(PAD.down, 10), PAD.right | PAD.jump, ...hold(0, 4)
];

function picture(area, nes, rope, camX, baseY, hero) {
  const window = path.join(build, 'art', area, 'window');
  const art = JSON.parse(fs.readFileSync(path.join(window, 'rope-double.json')));
  const tiles = fs.readFileSync(path.join(window, 'schr.bin'));
  const address = ((art.tile & 1) * 4 + (art.tile >> 6)) * 1024 + (art.tile & 62) * 16;
  const oam = nes.oam;
  const left = rope.x - camX + art.dx;
  const bottomPair = rope.y - baseY - 8 * (1 + (rope.length & 1)) + art.dy;
  let checked = 0;
  assert(left >= 0 && left <= 248, area + ' rope is fully in view horizontally');
  for (let pair = 0; pair < (rope.length >> 1); pair++) {
    const top = bottomPair - 16 * pair;
    if (top < 23 || top > 198) continue;
    let slot = 0;
    while (slot < 256 && (oam[slot] !== top || oam[slot + 3] !== left)) slot += 4;
    assert(slot < 256, area + ' missing rope body pair at ' + left + ',' + top);
    assert.equal(oam[slot + 1], art.tile, area + ' rope body tile at ' + left + ',' + top);
    assert.equal(oam[slot + 2], art.attr, area + ' rope body attributes');
    // The hero is drawn ahead of the rope and can cover its lowest pair.
    if (Math.abs(hero.x - rope.x) <= 16 && top + 16 >= hero.y - baseY - 10 &&
        top <= hero.y - baseY + 8) continue;
    for (let y = 0; y < 16; y++) {
      const row = address + y + (y & 8);
      for (let x = 0; x < 8; x++) {
        const bit = 7 - x;
        const ink = (tiles[row] >> bit & 1) | (tiles[row + 8] >> bit & 1) << 1;
        if (!ink) continue;
        const colour = nes.palette[16 + 4 * art.attr + ink];
        assert.equal(nes.screen[(top + 1 + y) * 256 + left + x], colour,
          area + ' rope pixel at ' + (left + x) + ',' + (top + y + 1));
        checked++;
      }
    }
  }
  assert(checked >= 64, area + ' needs a visible doubled rope segment');
  return checked;
}

function test(area, level, seed, climbSteps) {
  const boss = level === 16;
  const pads = boss ? olmecPads : normalPads(climbSteps);
  const play = boss ? olmec['L-STEP'] : game['PLAY-STEP'];
  const pictureStep = boss ? 493 : 33;
  let notice = false, started = false, step = 0, captured, pair;
  const states = [];
  function byte(name, index = 0) {
    const addr = game[name] + index;
    return addr < 0x800 ? nes.ram[addr] : nes.prgRam[addr - 0x6000];
  }
  const word = name => byte(name) | byte(name, 1) << 8;
  function write(name, value, count = 1) {
    for (let i = 0; i < count; i++) {
      const addr = game[name] + i;
      if (addr < 0x800) nes.ram[addr] = value >>> (8 * i);
      else nes.prgRam[addr - 0x6000] = value >>> (8 * i);
    }
  }
  function start() {
    write('HEAD', seed, 4);
    write('HLEVEL', level);
    write('GEN_STATE', 0);
    write('HHERO', 0);
    write('WISH', 3, 2);
    started = true;
  }
  const nes = createNes(rom, { fast: true, audio: false,
    powerOnSeed: boss ? 0x9e3779b9 : 1, ppuPhase: 0,
    watch: [game['WAIT-START'], game.VIEW, play],
    onExec(pc) {
      const bank = byte('MAPPER_BANK');
      if (!notice && pc === game['WAIT-START'] && bank === 0x9b) {
        notice = true;
        if (!boss) start();
      }
      if (boss && started && step === 0 && pc === game.VIEW && bank === 0x9b) {
        write('LIFE', 4);
        write('BOMBS', 4);
        write('ROPES', 4);
        for (const name of ['DEFILED', 'KALI_GIFT', 'KALI_SEEN', 'WANTED']) write(name, 0);
        write('KALI_FAVOR', 0);
      }
      if (!started || pc !== play || byte('HLEVEL') !== level || boss && bank !== 0xdb || step > pads.length) return;
      states.push({ x: word('H_X'), y: word('H_Y'), state: byte('H_STATE') });
      if (step === pictureStep) {
        let slot = 0;
        while (slot < 64 && byte('OTYPE', slot) !== 0xed) slot++;
        assert(slot < 64, area + ' the rope deployed');
        pair = { x: byte('OXL', slot) + 256 * byte('OXH', slot),
          y: byte('OYL', slot) + 256 * byte('OYH', slot), length: byte('OFRAME', slot) };
        captured = picture(area, nes, pair, word('DISPX'), word('BASEY') << 16 >> 16, states.at(-1));
      }
      let pad = pads[step] ?? 0;
      if (!boss && step >= 35 && step < 42) {
        pad = pair.x === states[4].x ? 0 : pair.x < states[4].x ? PAD.left : PAD.right;
      }
      nes.pad = pad;
      step++;
    }
  });
  for (let i = 0; !notice && i < 500; i++) nes.frame();
  assert(notice, area + ' reached the power-on notice');
  if (boss) {
    for (let i = 0; i < 6; i++) nes.frame();
    start();
  }
  for (let i = 0; states.length <= pads.length && i < 2400; i++) {
    nes.fast = step < pictureStep - 2 || step > pictureStep;
    nes.frame();
  }
  assert.equal(states.length, pads.length + 1, area + ' completed the pad sequence');
  assert(captured, area + ' compared the rope picture');
  if (boss) {
    const climb = states.slice(489).filter(s => s.state === CLIMBING && s.x === pair.x);
    assert(climb.length >= 8 && climb[0].y - climb.at(-1).y >= 8, 'Olmec rope climbs');
  } else {
    const throwX = states[4].x;
    assert.equal(throwX % 16, 8, area + ' throws from a cell centre');
    assert.equal(pair.x, throwX, area + ' rope snap from a cell centre');
    const topStep = 43 + climbSteps;
    const grab = states[43], high = states[topStep], down = states[topStep + 15], jump = states[topStep + 16];
    assert.equal(grab.state, CLIMBING, area + ' grabs from the jump');
    assert.equal(grab.x, pair.x, area + ' centres on the rope');
    assert.equal(high.state, CLIMBING, area + ' hangs at the top');
    assert(high.y <= pair.y - pair.length * 8 + 14 && Math.abs(high.y - states[topStep - 4].y) <= 1, area + ' stops climbing at the cap');
    assert(down.state === CLIMBING && down.y >= high.y + 5, area + ' climbs down');
    assert(jump.state !== CLIMBING && jump.x > down.x, area + ' jumps right from the rope');
  }
  return captured;
}

const checks = [
  ['Mines', 2, 1, 60], ['Jungle', 5, 1892787900, 60], ['Ice', 9, 1892787900, 125], ['Temple', 13, 1, 95], ['Olmec', 16, 4]
];
for (const [name, level, seed, climbSteps] of checks) {
  try {
    const pixels = test(name.toLowerCase(), level, seed, climbSteps);
    console.log(`ok ${name}, level ${level}, seed ${seed}, ${pixels} rope pixels and pad climb`);
  } catch (error) {
    console.error(`FAIL ${name}, level ${level}, seed ${seed}, ${error.message}`);
    process.exitCode = 1;
  }
}
