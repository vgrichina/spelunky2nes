'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
const fs = require('fs');

const stones = ['sOlmecDebris', 'sOlmecDebris2', 'sOlmecDebris3'];
const flash = 'sPsychicCreate', trail = 'sYellowTrail';
const names = [...stones, flash, trail];
const byte = n => '$' + (n & 255).toString(16);
const bytes = a => a.map(byte).join(' ');
const data = (name, a) => ['CODE ' + name, ...Array.from({length:Math.ceil(a.length / 16)}, (_, i) =>
  '  .byte ' + bytes(a.slice(16 * i, 16 * i + 16))), 'END-CODE'].join('\n');

function frames(art) {
  const read = n => fs.readFileSync(art + 'window/' + n);
  const sprites = JSON.parse(read('sprites.json'));
  const pages = new Map(), index = [], tiles = [];
  for (const name of names) {
    const {page,frames} = sprites[name];
    if (!pages.has(page)) pages.set(page, ['frames', 'frame-banks', 'frame-masks'].map(n => read(n + '-' + page + '.bin')));
    const [records,banks,masks] = pages.get(page);
    for (const f of frames) {
      const at = records.readUInt16LE(1 + 2*f), count = records[at];
      if (banks[f] !== 255 || !count || tiles.length >= 256) throw Error('Olmec effect needs a fixed sprite record: ' + name);
      index.push(tiles.length);
      tiles.push(masks[f], count, ...records.subarray(at + 1, at + 1 + count*4));
    }
  }
  return [data('OFX_INDEX', index), data('OFX_FRAMES', tiles)];
}

// A small art-only table. The head stands on the same floor during all three
// falls of the stone. Use the gravity, bounce and friction in oOlmecDebris.gml.
function rocks(lower) {
  const entries = lower ? [
    [-29,36,-2,-2], [-16,45,1,-1], [-12,34,-1,-3], [-2,51,2,-2],
    [6,38,-3,-2], [12,48,1,-3], [19,42,2,-1], [27,33,3,-3],
    [-22,54,-1,-2], [-5,42,0,-2], [10,57,-2,-3], [30,46,1,-1],
  ] : [
    [2,6,2,-3], [8,18,4,-2], [12,27,1,-1], [17,5,3,-2], [24,14,2,-1], [31,25,3,-3],
  ];
  let active = entries.map(([x,y,vx,vy], i) => ({x,y,vx,vy,ink:i%3}));
  return Array.from({length:32}, (_, age) => {
    const row = active.flatMap(p => [Math.round(p.x), Math.round(p.y), p.ink*4 + (Math.floor(age*3/10) & 3)]);
    active = active.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy = Math.min(6, p.vy + 0.6);
      if (p.y < 60) return true;
      if (p.vy <= 1) return false;
      p.y = 60;
      p.vy *= -0.4;
      p.vx *= 0.3;
      return true;
    });
    return row;
  });
}

// oPsychicCreate2 moves two pixels per step towards the initial center.
const rings = [[-18,-14],[-8,20],[14,-11],[21,5],[4,-25],[-19,10]];
const flashes = () => Array.from({length:15}, (_,age) => rings.flatMap(([x,y]) => {
  const part = 1 - 2*age/Math.hypot(x,y);
  return [Math.round(x*part), Math.round(y*part), 12 + Math.floor(age*2/5)];
}));

function paths(label, rows) {
  const marks = rows.map((_, i) => 'OFX_' + label + '_' + i);
  const pointers = side => 'CODE OFX_' + label + '_' + (side === '<' ? 'LO' : 'HI') + '\n  .byte ' +
    marks.map(m => side + m).join(' ') + '\nEND-CODE';
  return [...rows.map((r,i) => data(marks[i], [...r,128])), pointers('<'), pointers('>')];
}

function olmecEffects(art) {
  const actor = fs.readFileSync('forth/forth/olmec.fth', 'latin1');
  const constants = [...actor.matchAll(/^([0-9A-F]+) CONSTANT (OLFX_\w+|OLX|OLY|OLFLAGS|OLNEXT|OLWAIT|OLPIC|OLTURN)\b/gm)]
    .filter(([, ,n]) => n !== 'OLFX_BIRTH')
    .map(([, n, name]) => (parseInt(n,16) + 0x2000).toString(16) + ' CONSTANT ' + name);
  return ['HEX', ...constants, ...frames(art), ...paths('UPPER',rocks(false)),
    ...paths('LOWER',rocks(true)), ...paths('FLASH',flashes()), 'DECIMAL', ''].join('\n');
}
function olmecThings(art) {
  const sprites = JSON.parse(fs.readFileSync(art + 'sprites.json'));
  const fixedPiece = (name, dx, dy) => {
    const {page, frames:[id]} = sprites[name], suffix = page ? '-' + page : '';
    const frame = fs.readFileSync(art + 'frames' + suffix + '.bin');
    const at = frame.readUInt16LE(1 + id * 2);
    const mask = fs.readFileSync(art + 'frame-masks' + suffix + '.bin')[id];
    if (!mask || mask & 0x60 || frame[at] !== 1 || frame.readInt8(at + 1) !== dy || frame.readInt8(at + 4) !== dx)
      throw Error('Olmec quick drawing needs one fixed piece: ' + name);
    return {tile:frame[at+2], attr:frame[at+3]};
  };
  const pair = JSON.parse(fs.readFileSync(art + 'rope-double.json'));
  if (pair.mask & 0x60 || pair.dx !== -4 || pair.dy !== -4) throw Error('Olmec double rope has changed');
  const values = {LGOLD:fixedPiece('sGoldChunk',-2,-2), LROPE_END:fixedPiece('sRopeEnd',-4,-4),
    LROPE_MID:fixedPiece('sRope',2,-4), LROPE_TOP:fixedPiece('sRopeTop',-4,-4)};
  return ['DECIMAL', ...Object.entries(values).flatMap(([n, {tile,attr}]) =>
    [tile + ' CONSTANT ' + n + '_TILE', attr + ' CONSTANT ' + n + '_ATTR']), ''].join('\n');
}

module.exports = { olmecEffects, olmecThings };
