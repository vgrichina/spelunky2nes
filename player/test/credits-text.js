'use strict';

const assert = require('node:assert/strict');

const PORT_PAGE = 7;
const PORT_LINES = [
  [2, 'SPELUNKY2NES'],
  [4, 'UNOFFICIAL NES PORT'],
  [6, 'SPELUNKY2NES.BERRRY.APP'],
  [8, 'NOT FOR SALE'],
];

function assertPortPage(nes, rom, night) {
  const chr = 16 + 1024 * 1024;
  for (const [row, text] of PORT_LINES) {
    const yellow = row === 2;
    const ink = yellow ? 0x77 : night ? 0xb7 : 0xff;
    const offset = night ? 0x40 : yellow ? -0x20 : 0;
    for (let i = 0; i < text.length; i++) {
      const cell = row * 32 + 2 + i;
      const tile = text.charCodeAt(i) + offset;
      assert.equal(nes.vram[cell], tile, `character ${i + 1} of ${text}`);
      assert.equal(nes.exram[cell], ink, `attribute ${i + 1} of ${text}`);
      const at = chr + (128 + (ink & 63)) * 4096 + tile * 16;
      const highPlane = rom.subarray(at + 8, at + 16);
      assert.equal(highPlane.some(Boolean), text[i] !== ' ', `visible glyph for ${text[i]}`);
    }
  }
}

module.exports = { assertPortPage, PORT_PAGE };
