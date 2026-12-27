'use strict';

// An off-screen piece can leave bytes in the unused OAM tail. A queued jar
// impact must still finish that tail when the scene has submitted no sprites.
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

const initial = nes.debug.snapshot();
for (const heart of [false, true]) {
  nes.debug.restore(initial);
  put('BLINK', 128);
  put('SHOWN', 0);
  put('H_BLOCKCOUNT', 0);
  put('HEADS_F', 0, 2);
  put('IG_SHOP', 255);
  put('TALKPOS', heart ? 0 : 1);
  for (let i = 0; i < 8; i++) nes.debug.write(sym.EFF_T + i, 0);
  put('EFF_SEEN', 3);
  put('EFF_ANY', 0);
  nes.ram.set([56, 63, 194, 254], 0x200);
  const done = 0x7ff0;
  const saved = nes.debug.enter(sym['DRAW-SPRITES'], 5, done, {x: 0x80});
  const limit = nes.cycles + 24000;
  try {
    while (nes.debug.pc !== done) {
      assert(!nes.debug.stuck && nes.cycles < limit, 'DRAW-SPRITES did not return');
      nes.instruction();
    }
  } finally {
    nes.debug.leave(saved);
  }
  assert.equal(nes.debug.read(sym.OAMNEXT), heart ? 8 : 0, 'sprite count');
  assert.equal(nes.debug.read(sym.OAMREADY), 1, 'ready for DMA');
  if (heart) assert.deepEqual([nes.ram[0x200], nes.ram[0x204]], [7,7]);
  for (let slot = heart ? 2 : 0; slot < 64; slot++)
    assert.equal(nes.ram[0x200 + 4*slot], 248, 'unused sprite ' + slot);
}
console.log('PASS an empty or HUD-only draw hides the unused OAM after the impact pass');
