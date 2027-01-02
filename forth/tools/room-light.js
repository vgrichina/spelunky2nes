// node forth/tools/room-light.js output-dir: the engine as levels with light run it, in engine-header.fth and engine-light.fth.
// Its strips carry the light's masks, and it runs while PRG-RAM bank 2 is mapped, so it selects no data bank itself.
'use strict';
const fs = require('node:fs');
const [out] = process.argv.slice(2);
if (!out) throw Error('usage: room-light.js output-dir');
function word(s, name, edit) {
  const pattern = new RegExp('^CODE ' + name + '(?: |\\n)[^]*?^END-CODE', 'm');
  if (!pattern.test(s)) throw Error('missing engine word ' + name);
  return s.replace(pattern, edit);
}
function once(s, from, to) {
  if (s.split(from).length !== 2) throw Error('engine source changed: ' + from);
  return s.replace(from, to);
}
let engine = fs.readFileSync('forth/forth/engine.fth', 'utf8'), early = '';
engine = word(engine, 'BACKDROP_TILE', s => once(s, 'lda $DD80', 'lda L_BACKDROP_READY'));
engine = word(engine, 'INIT_SCREEN', s => once(s, '  jsr SELECT_DATA\n', ''));
engine = require('./behind').withLightMask(engine);
engine = word(engine, 'RAM_ALIAS', s => { early = s + '\n'; return ''; });
const start = engine.indexOf('CODE MOD30');
fs.writeFileSync(out + '/engine-header.fth', engine.slice(0, start) + early);
fs.writeFileSync(out + '/engine-light.fth', 'HEX\n' + engine.slice(start));
