// An original abstract panel and a checker-pattern level. No game imagery.
const fs = require('node:fs');
const path = require('node:path');
const out = process.argv[2];
const base = fs.readFileSync(path.join(out, 'test-data.bin'));
const raw = fs.readFileSync(path.join(out, 'test.chr'));
const chr = Buffer.alloc(1024 * 1024);
raw.copy(chr, 129 * 4096, 4096, 4 * 4096);
raw.copy(chr, 191 * 4096, 0, 4096);
const pixels = Buffer.alloc(64 * 64);
for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
  const edge = Math.min(x, y, 63 - x, 63 - y);
  pixels[y * 64 + x] = edge < 3 ? 1 : edge < 6 ? 3 : ((x >> 3) + (y >> 3)) % 3 + 1;
  if (edge >= 10 && Math.abs(x - 31) + Math.abs(y - 31) < 15) pixels[y * 64 + x] = 3 - ((x + y) & 1);
}
const dictionary = [], tiles = [], attrs = [], patterns = new Map(), phases = [];
const descriptors = Buffer.alloc(256);
for (let dy = 0; dy < 8; dy++) for (let dx = 0; dx < 8; dx++) {
  const w = 8 + Number(dx !== 0), h = 8 + Number(dy !== 0), start = tiles.length;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const tile = Buffer.alloc(16);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = c * 8 + x - dx, py = r * 8 + y - dy;
      const p = px >= 0 && px < 64 && py >= 0 && py < 64 ? pixels[py * 64 + px] : 0;
      tile[y] |= (p & 1) << (7 - x);
      tile[y + 8] |= ((p >> 1) & 1) << (7 - x);
    }
    const key = tile.toString('hex');
    if (!patterns.has(key)) {
      const i = patterns.size;
      if (i >= 16 * 256) throw Error('geometric overlay CHR budget');
      patterns.set(key, i);
      tile.copy(chr, 132 * 4096 + i * 16);
    }
    const index = patterns.get(key), ex = 0xc0 | (4 + (index >> 8));
    if (!dictionary.includes(ex)) dictionary.push(ex);
    tiles.push(index & 255); attrs.push(dictionary.indexOf(ex));
  }
  const i = phases.length;
  descriptors.writeUInt16LE(start, i * 4);
  descriptors[i * 4 + 2] = w; descriptors[i * 4 + 3] = h;
  phases.push({dx, dy, w, h, start});
}
if (dictionary.length > 16) throw Error('ExRAM dictionary full');
const bank = Buffer.alloc(8192);
descriptors.copy(bank);
Buffer.from(dictionary).copy(bank, 0x100);
const tileOffset = 0x110, indexOffset = tileOffset + tiles.length;
if (indexOffset + Math.ceil(attrs.length / 2) > bank.length) throw Error('packed phase map full');
Buffer.from(tiles).copy(bank, tileOffset);
attrs.forEach((v, i) => { bank[indexOffset + (i >> 1)] |= v << ((i & 1) * 4); });
// A small abstract foreground marker, with a transparent border.
const sp = 592 * 1024;
for (let i = 0; i < 16; i++) { const a = sp + (i >> 3) * 16 + (i & 7); chr[a] = 0x3c; chr[a + 8] = i % 2 ? 0x18 : 0x24; }
const even = Buffer.from(bank);
for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
  descriptors.copy(even,(y*4+x)*4,(y*8+x*2)*4,(y*8+x*2+1)*4);
}
const data = Buffer.alloc((89 - 2) * 8192);
base.copy(data);
bank.copy(data, (88 - 3) * 8192);
even.copy(data, (89 - 3) * 8192);
fs.writeFileSync(path.join(out, 'overlay-data.bin'), data);
fs.writeFileSync(path.join(out, 'overlay.chr'), chr);
fs.writeFileSync(path.join(out, 'overlay-pixels.bin'), pixels);
fs.writeFileSync(path.join(out, 'overlay-fixture.json'), JSON.stringify({tileOffset, indexOffset, dictionary, phases, patterns: patterns.size}));
fs.writeFileSync(path.join(out, 'overlay-addresses.fth'), `HEX\n${(0xc000 + tileOffset).toString(16)} CONSTANT TEST_TILE_BASE\n${(0xc000 + indexOffset).toString(16)} CONSTANT TEST_INDEX_BASE\nDECIMAL\n`);
console.log(`Geometric panel: ${patterns.size} tile patterns, ${tiles.length} packed entries, ${indexOffset + Math.ceil(attrs.length / 2)} phase bytes`);
