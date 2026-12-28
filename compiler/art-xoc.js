// Lady Xoc's solid Version B gold, fitted to the live City palettes.
const { planar } = require('./tiles-mines');

const WIDTH = 80, HEIGHT = 96, COLS = WIDTH / 8;
const BLACK = 0x0f, WHITE = 0x30, WHITE_PALETTE = 2;
const EYE_PALETTE = 1, EYE_INKS = [0x21, 0x31];

// Version B's gold and fallback shapes, before selecting a City row.
const GOLD = {
  '272018': BLACK, '632f1d': 0x07, c87a2c: 0x27, fff568: 0x38, ffff40: 0x38, ffffff: 0x38,
  '00200e': BLACK, '003818': 0x27, '007236': 0x27, '8dc63f': 0x38,
  '003471': 0x07, '0072bc': 0x07, '6dcff6': 0x07, b7e8fb: 0x38,
  '400000': BLACK, '800000': 0x07, c00000: 0x07, ff4040: 0x27, ff8080: 0x27, ffc0c0: 0x38,
};
const EYES = { '003471': 0x01, '0072bc': 0x01, '6dcff6': 0x37 };
const EARRINGS = { '00200e': BLACK, '003818': 0x19, '007236': 0x19, '8dc63f': 0x19 };
const LIPS = { '400000': BLACK, '800000': 0x16, c00000: 0x16, ff4040: 0x16, ff8080: 0x37, ffc0c0: 0x37 };

const GOLD_AND_GREEN = { [BLACK]: BLACK, 0x07: BLACK, 0x27: 0x17, 0x38: 0x38 };
const GOLD_AND_RED = { [BLACK]: BLACK, 0x07: BLACK, 0x27: 0x37, 0x38: 0x37 };

function facePixel(source, x, y) {
  if (source === null) return {};
  const inEye = y >= 38 && y <= 42 && (x >= 18 && x <= 30 || x >= 49 && x <= 61);
  const eye = inEye ? EYES[source] : undefined;
  const eyeDot = !inEye ? 0 : source === '0072bc' ? 2 : source === '6dcff6' || source === 'ffffff' ? 3 : 0;
  const earring = EARRINGS[source];
  const lip = LIPS[source];
  const tooth = (source === 'ffffff' || source === 'b7e8fb') && x >= 30 && x < 50 && y >= 15 && y <= 30 ||
    source === 'ffffff' && x >= 38 && x <= 41 && y === 72;
  const highlight = source === 'ffffff' && (
    (x >= 32 && x < 48 && y < 15) ||       // forehead above the upper teeth
    (x >= 38 && x <= 41 && y >= 49 && y <= 52) ||
    ((x >= 19 && x <= 25 || x >= 54 && x <= 60) && y >= 46 && y <= 47)
  );
  return { eye, eyeDot, earring, lip, tooth, highlight };
}

function carving(src, palettes, sprites) {
  const im = src.background('bgLadyXoc');
  if (im.w !== WIDTH || im.h !== HEIGHT) throw Error('unexpected Lady Xoc picture size');
  if (sprites[WHITE_PALETTE][3] !== WHITE) throw Error('Lady Xoc needs white sprite ink');
  const picture = Buffer.alloc(WIDTH * HEIGHT), inks = Buffer.alloc(picture.length / 64);
  const eyes = new Map(), teeth = new Map(), highlights = [];
  const addDot = (dots, p, ink) => {
    const block = (p.py >> 4) * 5 + (p.px >> 4);
    if (!dots.has(block)) dots.set(block, []);
    dots.get(block).push({ ...p, ink });
  };
  for (let y = 0; y < HEIGHT; y += 8) for (let x = 0; x < WIDTH; x += 8) {
    const cell = Array.from({ length: 64 }, (_, i) => {
      const px = x + (i & 7), py = y + (i >> 3), at = py * WIDTH + px;
      const source = im.data[at * 4 + 3] < 128 ? null : im.data.subarray(at * 4, at * 4 + 3).toString('hex');
      const gold = source === null ? BLACK : GOLD[source];
      if (gold === undefined) throw Error('unexpected Lady Xoc ink ' + source);
      return { at, px, py, gold, ...facePixel(source, px, py) };
    });
    // Follow the eye and lip inks. Use the warm row as soon as a tile
    // no longer contains an eye, lip or earring that needs a colour.
    const blue = cell.some(p => p.eyeDot === 2);
    const red = cell.some(p => p.lip === 0x16);
    const green = cell.some(p => p.earring === 0x19);
    const row = blue || red ? 3 : green ? 2 : 0;
    inks[(y >> 3) * COLS + (x >> 3)] = row;
    for (const p of cell) {
      let ink = p.gold;
      if (row === 2) ink = p.earring ?? GOLD_AND_GREEN[p.gold];
      if (row === 3) {
        const gold = blue && p.gold === 0x07 ? 0x01 : GOLD_AND_RED[p.gold];
        ink = p.eye ?? p.lip ?? gold;
      }
      const index = palettes[row].indexOf(ink);
      if (index < 0) throw Error('Lady Xoc tile needs an ink outside its City row');
      picture[p.at] = index;
      if (p.eyeDot) addDot(eyes, p, p.eyeDot);
      if (p.tooth) addDot(teeth, p, 3);
      if (p.highlight) highlights.push(p);
    }
  }

  // Forehead glints share the two upper tooth pairs in their block.
  // The nose and cheeks go after the teeth in the available OAM space.
  for (const p of highlights) addDot(teeth, p, 3);

  const pieces = [], chr = Buffer.alloc(1024);
  for (const [dots, palette] of [[eyes, EYE_PALETTE], [teeth, WHITE_PALETTE]]) for (const [cell, points] of dots) {
    points.sort((a,b) => a.px - b.px);
    for (let first = 0, next = 0; first < points.length; first = next) {
      const x = Math.min(points[first].px, WIDTH - 8);
      while (next < points.length && points[next].px < x + 8) next++;
      const group = points.slice(first, next), y = Math.min(...group.map(p => p.py));
      const pixels = Buffer.alloc(128);
      for (const p of group) pixels[(p.py - y) * 8 + p.px - x] = p.ink;
      if (pieces.length >= chr.length / 32) throw Error('Lady Xoc exceeds its sprite window');
      planar(pixels.subarray(0, 64)).copy(chr, pieces.length * 32);
      planar(pixels.subarray(64)).copy(chr, pieces.length * 32 + 16);
      pieces.push({ class: 3, palette, x, y, cell });
    }
  }
  for (let y = 0; y < HEIGHT + 16; y++)
    if (pieces.filter(p => p.y <= y && y < p.y + 16).length > 8) throw Error('Lady Xoc’s fix-ups need more than one picture');
  return { picture, inks, chr, pieces };
}

module.exports = { carving, EYE_PALETTE, EYE_INKS };
