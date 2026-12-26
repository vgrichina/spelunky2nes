#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// Falling platforms of the ice caves in the whole ROM, a few seconds: node player/test/platforms-game.js
//   blast: a bomb goes off beside one that falls, and it is gone, oExplosion 4_126
//   block: a push block lies on one, half beside it, and comes down when it breaks
'use strict';
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const file = path.resolve(__dirname, 'game.js'), text = fs.readFileSync(file, 'utf8').replace(/^#![^\n]*\n/, ''), end = text.indexOf("if (process.argv[2] === 'expect')");
if (end < 0) throw Error('game.js has changed');
const test = new Module(file, module); test.filename = file; test.paths = module.paths;
test._compile(text.slice(0, end) + `
for (const scene of ['blast', 'block']) {
  const s = machine(), { nes, sym } = s, item = (f, i) => nes.prgRam[sym[f] + i - 0x6000], put = (f, v, i) => { s.poke(f + 'L', v & 255, i); s.poke(f + 'H', v >> 8 & 255, i); };
  const at = (f, i) => item(f, i) | item(f, i + 1) << 8, ROW = 5, COLS9 = 42;
  for (let k = 0; k < 26; k++) s.frame();
  nes.prgRam.set([17, 0, 0, 0, 9, 0, 0], 0x1AA0); s.poke('LIFE', 40); s.set('WISH', 3);
  let warm = 0, col, step = -1, fell = 0, hit = 0, gone = 0;
  s.before = () => {
    if (!s.fresh || s.byte('AREA_NUMBER') !== 2 || ++warm < 2) return;
    s.before = null; col = Math.max(4, Math.min(37, s.word('H_X') >> 4));
    const kind = nes.prgRam.subarray(0, COLS9 * 38);
    for (let r = ROW - 3; r <= ROW + 5; r++) kind.fill(KIND.empty, r * COLS9 + col - 2, r * COLS9 + col + 3);
    kind[ROW * COLS9 + col] = KIND.darkFall; kind.fill(KIND.brick, (ROW + 5) * COLS9 + col - 2, (ROW + 5) * COLS9 + col + 3);
    s.set('H_X', col * 16 + 6); s.set('H_Y', ROW * 16 - 8); s.set('H_VX', 0); s.set('H_VY', 0); for (const n of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) s.poke(n, 1);
    const n = scene === 'block' ? 1 : 0; s.poke('H_BLOCKCOUNT', n); s.poke('LOOSE', n);
    if (n) { const x = col * 16 + 11, y = ROW * 16 - 16; [x, x >> 8, y, y >> 8].forEach((v, i) => s.poke('H_BLOCKS', v & 255, i)); s.poke('BOLDX', x & 255); s.poke('BSTAT', 1); s.poke('BFALL', 0); }
    s.poke('BOMBS', 9); s.poke('IG_BOMBS', 9); step = 0;
  };
  s.step = () => {
    if (step < 0) return; step++;
    const n = scene === 'block' ? 1 : 0, count = s.byte('H_BLOCKCOUNT');
    if (count > n && !fell) fell = step;
    if (fell && count === n && !gone) gone = step;
    assert(count === n || count === n + 1 && !gone, scene + ', step ' + step + ': ' + count + ' blocks');
    assert.equal(s.byte('LOOSE'), n, scene + ', step ' + step + ': LOOSE');
    if (scene === 'blast') { // he throws one, which goes off beside the platform
      nes.pad = step < 4 ? 0 : step < 7 ? 0x20 : step < 10 ? 0x60 : 0;   // Select and B
      if (fell && !hit) for (let i = 0; i < 64; i++) if (typeName(item('OTYPE', i)) === 'bomb') { hit = step; put('OX', at('H_BLOCKS', 0) + 24, i); put('OY', at('H_BLOCKS', 2) + 8, i); put('OVX', 0, i); put('OVY', 0, i); put('OTIMER', 2, i); }
    }
  };
  for (let k = 0; k < 700 && step < 80; k++) s.frame();
  assert(fell && gone, scene + ': it came loose at ' + fell + ', was gone at ' + gone);
  if (scene === 'blast') { assert(hit, 'no bomb'); assert(gone - hit < 4, 'the blast at ' + hit + ' did not break it, gone at ' + gone); }
  else assert.equal(at('H_BLOCKS', 2), (ROW + 4) * 16, 'the push block hangs in the air');
  console.log('ok   ' + scene + ': loose at step ' + fell + (hit ? ', bomb at ' + hit : '') + ', gone at ' + gone);
}
`, file);
