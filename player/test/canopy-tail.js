'use strict';

// The canopy is marked for blinking after the hero's head. That routine leaves
// carry set when the canopy has as many pieces, and carry means a full list:
// the rest of the scene was left out and old sprites stayed on the screen.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createNes = require('../nes');
const build = path.join(__dirname, '../../build');
const sym = Object.fromEntries(fs.readFileSync(path.join(build, 'levels/game/game.sym'), 'latin1')
  .trimEnd().split('\n').map(line => [line.slice(5), parseInt(line, 16)]));
const rom = fs.readFileSync(path.join(build, 'mines.nes'));
const booted = Symbol('first turn');
let started = false;
const nes = createNes(rom, {audio: false, fast: true, debug: true,
  watch: [sym['WAIT-START'], sym['PLAY-STEP']],
  onExec(pc) {
    if (pc === sym['WAIT-START'] && !started && nes.debug.bank(pc) === 27) {
      started = true;
      put('HEAD', 1, 4);
      put('HLEVEL', 1);
      put('GEN_STATE', 0);
      put('WISH', 3, 2);
    }
    if (started && pc === sym['PLAY-STEP']) throw booted;
  },
});
function put(name, value, width = 1) {
  assert.notEqual(sym[name], undefined, name);
  for (let i = 0; i < width; i++) nes.debug.write(sym[name] + i, value >>> (8*i) & 255);
}
try {
  for (let i = 0; i < 510; i++) nes.frame();
  assert.fail('first turn missing');
} catch (error) {
  if (error !== booted) throw error;
}

const FULL = 64, PARA_OPEN = 2;
const initial = nes.debug.snapshot();
function draw(flight) {
  nes.debug.restore(initial);
  put('H_FLIGHT', flight);
  for (let slot = 0; slot < FULL; slot++) nes.ram.set([100, 63, 2, 8 + slot], 0x200 + 4 * slot);
  const done = 0x7ff0;
  const saved = nes.debug.enter(sym['DRAW-SPRITES'], 5, done, {x: 0x80});
  const limit = nes.cycles + 90000;
  try {
    while (nes.debug.pc !== done) {
      assert(!nes.debug.stuck && nes.cycles < limit, 'DRAW-SPRITES did not return');
      nes.instruction();
    }
  } finally {
    nes.debug.leave(saved);
  }
  const next = nes.debug.read(sym.OAMNEXT) / 4;
  assert(next > 0 && next < FULL, 'the list has free slots');
  for (let slot = next; slot < FULL; slot++)
    assert.equal(nes.ram[0x200 + 4 * slot], 248, `flight ${flight}: old sprite ${slot} of ${next} is still shown`);
  return next;
}
const plain = draw(0), open = draw(PARA_OPEN);
assert(open > plain, 'the canopy is drawn');
console.log(`PASS the canopy joins a list of ${plain}, and the unused OAM stays hidden`);
