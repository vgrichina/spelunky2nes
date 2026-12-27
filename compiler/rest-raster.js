'use strict';
// Bake the exact occupied-ladder composite from the cartridge's existing art.
// The raster layer never edits the authoritative KIND or LOOK planes.
const fs = require('node:fs');
const path = require('node:path');
const { assemble } = require('../forth/tools/asm');
const { THING } = require('./things');
const { KIND } = require('./kinds');
const { PALETTE } = require('../player/nes');
const { kingOrder } = require('./king-order');

const CODE_BANK = 55;
const CHR_BANK = 56;
const K8 = 8192;
const K4 = 4096;
const [game, file] = process.argv.slice(2);
let rom = fs.readFileSync(file);
const chrStart = 16 + rom[4] * 16384;
if (rom[5] * 2 <= CHR_BANK) {
  const chrBanks = 2 ** Math.ceil(Math.log2(CHR_BANK + 1));
  const enlarged = Buffer.alloc(chrStart + chrBanks * K4);
  rom.copy(enlarged);
  enlarged[5] = chrBanks / 2;
  rom = enlarged;
}
const sym = new Map(fs.readFileSync(path.join(game, 'game.sym'), 'latin1').trim().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const prg = number => rom.subarray(16 + number * K8, 16 + (number + 1) * K8);
const chr = rom.subarray(chrStart);
const data = prg(2);
const looks = JSON.parse(fs.readFileSync(path.join(game, 'art/looks.json')));
const code = prg(CODE_BANK);
const art = chr.subarray(CHR_BANK * K4, (CHR_BANK + 1) * K4);
if (code.length !== K8 || code.some(Boolean) || art.some(Boolean)) throw Error('rest raster ROM space is occupied');

const signed = n => n << 24 >> 24;
const ink = (base, x, y) => (chr[base + y] >> (7 - x) & 1) | (chr[base + y + 8] >> (7 - x) & 1) * 2;
const frameAt = sym.get('ITEM_FRAMES') - 0xc000 + THING.jar;
const lookupAt = sym.get('ITEM_LOOKS') - 0xc000 + THING.jar;
const page = prg(5)[lookupAt] & 128 ? prg(6) : prg(5);
const frame = prg(5)[frameAt];
function actorPixels(frames, index, anchorX, anchorY) {
  const start = frames.readUInt16LE(1 + 2 * index);
  const pixels = new Int16Array(256).fill(-1);
  for (let i = frames[start] - 1; i >= 0; i--) {
    const [dy, tile, attr, dx] = frames.subarray(start + 1 + i * 4, start + 5 + i * 4);
    const window = (tile & 1) * 4 + (tile >> 6);
    const streamed = frames[0xc00 + index];
    const mapped = streamed === 255 ? 32 + window : streamed;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const row = attr & 128 ? y ^ 15 : y;
      const dot = ink(mapped * 1024 + (tile & 62) * 16 + (row & 8) * 2, attr & 64 ? x ^ 7 : x, row & 7);
      if (!dot) continue;
      const px = anchorX + signed(dx) + x;
      const py = anchorY + signed(dy) + y;
      if (px < 0 || px >= 16 || py < 0 || py >= 16) throw Error('resting picture extends outside its cell');
      pixels[py * 16 + px] = 16 + (attr & 3) * 4 + dot;
    }
  }
  return pixels;
}

const actor = actorPixels(page, frame, 8, 10);
const ladder = looks.sLadder;
const ladderAttr = data[1024 + ladder];
const targetAttr = (ladderAttr & 192) | CHR_BANK;
const entries = [];
function packQuarter(position, palette) {
  const backdrop = (ladderAttr & 63) * K4 + data[position * 256 + ladder] * 16;
  const packed = Buffer.alloc(16);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const sprite = actor[(y + (position >> 1) * 8) * 16 + x + (position & 1) * 8];
    const old = ink(backdrop, x, y);
    const color = sprite < 0 ? palette[old ? (ladderAttr >> 6) * 4 + old : 0] : palette[sprite];
    const dot = [0,1,2,3].find(i => palette[i ? (ladderAttr >> 6) * 4 + i : 0] === color);
    if (dot === undefined) return null;
    if (dot & 1) packed[y] |= 1 << (7-x);
    if (dot & 2) packed[y+8] |= 1 << (7-x);
  }
  return packed;
}
const palettes = [0x500, 0x1b00, 0x1b20].map(offset => data.subarray(offset, offset + 32));
for (const palette of palettes) {
  const tiles = [0,1,2,3].map(q => packQuarter(q,palette));
  if (tiles.some(tile => !tile)) {
    entries.push(255,255,255,255);
    continue;
  }
  for (const tile of tiles) {
    entries.push(entries.length);
    tile.copy(art,(entries.length-1)*16);
  }
}

const sprites = JSON.parse(fs.readFileSync(path.join(game, 'art/sprites.json')));
const hanging = sprites.sSpiderHang;
if (hanging.frames.length !== 1) throw Error('hanging spider has more than one picture');
const spiderFrame = hanging.frames[0];
const spiderPixels = actorPixels(prg(5 + hanging.page), spiderFrame, 0, 0);
const spider = [];
const gray = [0x0f, 0x2d, 0x00, 0x3d];
const distance = (a, b) => [0, 8, 16].reduce((sum, shift) =>
  sum + ((PALETTE[a] >> shift & 255) - (PALETTE[b] >> shift & 255)) ** 2, 0);
for (const palette of palettes) {
  if (!gray.every((color, i) => color === palette[8 + i])) throw Error('mine stone palette has changed');
  for (let quarter = 0; quarter < 4; quarter++) {
    const packed = Buffer.alloc(16);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const sprite = spiderPixels[(y + (quarter >> 1) * 8) * 16 + x + (quarter & 1) * 8];
      if (sprite < 0 || palette[sprite] === gray[0]) continue;
      const dot = [1, 2, 3].reduce((a, b) => distance(palette[sprite], gray[a]) <= distance(palette[sprite], gray[b]) ? a : b);
      if (dot & 1) packed[y] |= 1 << (7-x);
      if (dot & 2) packed[y+8] |= 1 << (7-x);
    }
    if (!packed.some(Boolean)) throw Error('hanging spider has an empty quarter');
    const index = entries.length + spider.length;
    spider.push(index);
    packed.copy(art, index * 16);
  }
}
const backdrop = Object.entries(looks).filter(([key]) => /^bgCave_\d+_\d+$/.test(key))
  .map(([, value]) => value).sort((a, b) => a - b);
if (!backdrop.length || !backdrop.every((n, i) => n === backdrop[0] + i)) throw Error('mine backdrops must occupy consecutive looks');
for (const [key, value] of Object.entries({
  JAR_ATTR:targetAttr, LADDER_LOOK:ladder, IK_LADDER:KIND.ladder, IK_EMPTY:KIND.empty,
  SPIDER_ATTR:128 | CHR_BANK, SPIDER_FRAME:spiderFrame, BACKDROP_FIRST:backdrop[0], BACKDROP_END:backdrop.at(-1) + 1
})) sym.set(key,value);
const source = fs.readFileSync(path.join(__dirname,'../forth/forth/rest-raster.asm'),'utf8')
  .replace('JAR_TILES',entries.join(' ')).replace('SPIDER_TILES',spider.join(' '));
const bytes = assemble('rest-raster.asm',source.split('\n').map((line,i)=>[line,i+1]),0xd000,name=>sym.get(name));
const dirty = fs.readFileSync(path.join(game, 'items/rest-dirty.asm'), 'latin1');
const prepare = assemble('rest-dirty.asm',dirty.split('\n').map((line,i)=>[line,i+1]),0xa000,name=>sym.get(name));
const kingSource = kingOrder(fs.readFileSync(path.join(__dirname,'../forth/forth/king-sprites.asm'),'utf8'));
const king = assemble('king-sprites.asm',kingSource.split('\n').map((line,i)=>[line,i+1]),0xa800,name=>sym.get(name));
if (prepare.length > 0x800 || king.length > 0x800 || bytes.length > 0x0ffd) throw Error('rest raster or ice sprite code overflow');
code.set(prepare);
code.set(king,0x800);
code.set(bytes,0x1000);
code.set([0x4c,0x00,0xd0],0x1ffd);
// The fixed ice bridges precede their frame-page and high-bank targets in
// the Forth link. Resolve their operands without adding a bank switch.
for (const [name, opcode, marker, target] of [
  ['KING_DRAW_SLOT', 0x4c, 0xf1, 'PUT_SLOT'],
  ['KING_DRAW_BEGIN', 0x4c, 0xf2, 'DRAW_OLMEC'],
  ['KING_DRAW_END', 0x20, 0xf3, 'DRAW_OLMEC_EFFECTS'],
  ['KING_DRAW_SLOT', 0x20, 0xf4, 'PUT_SLOT'],
  ['KING_ICE_BLOCK', 0x4c, 0xf5, 'DRAW_FRAME'],
]) {
  const from = sym.get(name), to = sym.get(target);
  if (!(from >= 0x8000 && from < 0xa000)) throw Error(name + ' must stay in the fixed bank below A000');
  if (!Number.isInteger(to)) throw Error('ice draw bridge target missing for ' + target);
  const next = sym.get({ KING_DRAW_SLOT:'KING_ICE_BLOCK', KING_ICE_BLOCK:'KING_DRAW_BEGIN',
    KING_DRAW_BEGIN:'KING_ORDER_OAM', KING_DRAW_END:'PREPARE_DIRTY' }[name]);
  const body = prg(0).subarray(from - 0x8000, next - 0x8000);
  const transfer = Buffer.from([opcode, marker, 0xff]);
  const operand = body.indexOf(transfer);
  if (operand < 0 || operand !== body.lastIndexOf(transfer)) throw Error('ice draw bridge operand is ambiguous for ' + name);
  body.writeUInt16LE(to, operand + 1);
}
fs.writeFileSync(file,rom);
fs.writeFileSync(path.join(game,'rest-raster.json'),JSON.stringify({ bank:CHR_BANK, ladder, attribute:targetAttr, jar:entries, spider })+'\n');
