// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
'use strict';
const { source } = require('./art-images');
const { planar } = require('./tiles-mines');

// Use the area's existing sprite green. The dark and medium source greens
// share ink 2, while ink 3 keeps the bright leaves.
const INKS = new Map([[0x00200E, 2], [0x003818, 2], [0x406618, 2], [0x8DC63F, 3]]);

function cover(im) {
  const mask = new Uint8Array(4096);
  for (let i = 0; i < mask.length; i++) {
    if (im.data[i * 4 + 3] >= 128) mask[i] = INKS.get(im.data.readUIntBE(i * 4, 3)) ?? 0;
  }
  const pieces = [];
  while (mask.some(Boolean)) {
    let most = 0, left = 0, top = 0;
    for (let x = 0; x <= 56; x++) {
      const rows = new Uint8Array(64);
      for (let y = 0; y < 64; y++) {
        for (let dx = 0; dx < 8; dx++) rows[y] += Number(!!mask[y * 64 + x + dx]);
      }
      let count = rows.subarray(0, 16).reduce((a, b) => a + b);
      for (let y = 0; y <= 48; y++) {
        if (count > most) { most = count; left = x; top = y; }
        count += (rows[y + 16] ?? 0) - rows[y];
      }
    }
    const pixels = new Uint8Array(128);
    let first = 16, last = -1;
    for (let y = 0; y < 16; y++) {
      const at = (top + y) * 64 + left;
      const row = mask.subarray(at, at + 8);
      pixels.set(row, y * 8);
      if (row.some(Boolean)) {
        first = Math.min(first, y);
        last = y;
      }
      mask.fill(0, at, at + 8);
    }
    const pair = Buffer.concat([planar(pixels.subarray(0, 64)), planar(pixels.subarray(64))]);
    pieces.push({ x: left, y: top, pair, length: last - first + 1, ink: most });
  }
  return pieces.sort((a, b) => b.length - a.length || b.ink - a.ink);
}

function awakePieces(im) {
  const white = ink => ink === 0xffffff;
  const pale = (ink, x, y) => ink === 0xffff00 || ink === 0xffe600 && (x + y) % 2 !== 0;
  const piece = (x, y, palette, use) => {
    const pixels = new Uint8Array(128);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 8; col++) {
      const X = x + col, Y = y + row, at = (Y * im.w + X) * 4;
      if (im.data[at + 3] >= 128 && use(im.data.readUIntBE(at, 3), X, Y))
        pixels[row * 8 + col] = 3;
    }
    return { x, y, palette, pair: Buffer.concat([planar(pixels.subarray(0, 64)), planar(pixels.subarray(64))]) };
  };
  const eyes = [[16,29],[41,29]].map(([x,y]) => piece(x, y, 2, white));
  // Keep the middle of the helmet, the nose and both cheeks. These masks
  // use the same local coordinates in each of the 32 background phases.
  const shine = [[24,0],[32,0],[28,25],[9,32],[47,32]].map(([x,y]) => piece(x, y, 3, pale));
  return [[...eyes, ...shine], [...eyes.slice().reverse(), ...shine.slice().reverse()]];
}

function olmecVines(layout) {
  const art = source('build/orig');
  const page = Math.ceil(layout.bankCount / 4) * 4 - 1;
  if (page < layout.bankCount) throw Error('Olmec vines need an existing sprite CHR padding page');
  const patterns = new Map(), chr = Buffer.alloc(1024), records = [], starts = [];
  const waking = [1, 2, 3].map(pose => {
    const im = art.sprite('sOlmecStart' + pose);
    if (im.w !== 64 || im.h !== 64) throw Error('Unexpected waking Olmec size');
    return cover(im).map(piece => ({ ...piece, palette: 1 }));
  });
  for (const pose of [...waking, ...awakePieces(art.sprite('sOlmec'))]) {
    starts.push(records.length);
    for (const { x, y, pair, palette } of pose) {
      const key = pair.toString('hex');
      if (!patterns.has(key)) {
        if (patterns.size === 32) throw Error('Olmec accents exceed a sprite CHR page');
        pair.copy(chr, patterns.size * 32);
        patterns.set(key, patterns.size);
      }
      records.push(x, y, patterns.get(key) * 2, palette);
    }
  }
  starts.push(records.length);
  if (records.length > 255) throw Error('Olmec accent list exceeds one page');
  const byte = (name, values) => `CODE ${name}\n  .byte ${values.map(v => '$' + v.toString(16)).join(' ')}\nEND-CODE`;
  // Class 3 in BLINK-RULES.md. The figures have already been drawn when
  // these background fix-ups can request the remaining space.
  return { page, chr, source: `HEX\n${(layout.spriteBase1K + page).toString(16)} CONSTANT VINE_BANK\n` +
    byte('VINE_POSES', starts) + '\n' + byte('VINE_PIECES', records) + '\n', starts, pairs: patterns.size };
}

module.exports = { olmecVines };
