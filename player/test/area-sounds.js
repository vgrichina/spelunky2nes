'use strict';
// After sh forth/game.sh --work --dev: node player/test/area-sounds.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Machine, build } = require('../../tools/live-machine');
const { allNames, cueNames } = require('../../compiler/sound-catalog');
const { decodeEffect } = require('../../compiler/sound');
const { packSong } = require('../../compiler/sound-bank');

const game = new Machine('area-sounds');
const rom = fs.readFileSync(path.join(build, 'live/title/title.nes'));
const file = name => fs.readFileSync(path.join(build, 'sound', name + '.bin'));
const bank = (number, length) => rom.subarray(16 + 8192 * number, 16 + 8192 * number + length);
const byte = name => game.read(game.constants[name]);
const write = (name, value) => game.write(game.constants[name], value, name === 'WISH' ? 2 : 1);
const effects = file('effects'), later = file('effects-later');
assert.equal(effects[0], cueNames.length);
assert.equal(later[0], allNames.length);
assert.deepEqual(bank(4, effects.length), effects);
assert.deepEqual(bank(96, later.length), later);
for (let id = 1; id <= effects[0]; id++) assert.deepEqual(decodeEffect(later, id), decodeEffect(effects, id));

function music(number) {
  assert.equal(byte('M_BANK'), number | 128);
  assert.equal(byte('M_PLAY'), 1);
}

game.execute('pause');
game.execute('level 21 6');
assert(byte('GEN_FLAGS') & 2, 'seed 21 must produce a graveyard');
assert.equal(byte('EFFECT_BANK'), 0xE0);
music(56);

// The live level command clears the saved generation state. Set the market entrance state before the same loader.
game.call('NEW-GAME');
game.seed(4, 6);
write('GEN_STATE', 3);
write('WISH', 0);
game.call('GRANT', [3]);
assert(byte('GEN_FLAGS') & 4, 'the generated room must be the Black Market');
assert.equal(byte('EFFECT_BANK'), 0xE0);
music(56);
const lush = packSong(file('lush'));
assert.deepEqual(bank(56, lush.length), lush);

for (let id = effects[0] + 1; id <= later[0]; id++) {
  game.call('SFX_OFF');
  write('SREQ', 0);
  game.call('EFFECT', [id]);
  assert.equal(byte('SREQ'), id);
  game.execute('run 1');
  assert.equal(byte('SACTIVE'), id);
  const start = 0xC000 + later.readUInt16LE(1 + (id - 1) * 3);
  const pointer = game.read(game.constants.SPTR, 2);
  assert(pointer > start && pointer <= start + 6 * decodeEffect(later, id).steps.length, `cue ${id} stream`);
}

game.execute('level 5 1');
assert.equal(byte('EFFECT_BANK'), 0x84);
assert.equal(byte('SREQ'), 0);
assert.equal(byte('SACTIVE'), 0);
music(game.constants['CAVE-SONG']);

// Test level 16's routing without needing the Olmec room overlay.
write('HLEVEL', 16);
game.call('AREA-SOUND');
assert.equal(byte('EFFECT_BANK'), 0xE0);
music(59);
for (const [number, name] of [[59, 'boss'], [60, 'victory'], [61, 'credits']]) {
  const song = packSong(file(name));
  assert.deepEqual(bank(number, song.length), song);
  game.call('MUSIC_START', [number]);
  music(number);
}

console.log(`area sound ok: 39 shared cues, 17 later streams, Lush in both Jungle variants, and packed boss, victory and credits songs`);
