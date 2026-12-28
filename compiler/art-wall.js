const { digits } = require('./art-overrides');
const { quantize } = require('./art-colour');

const WALL_PALETTE = 3;
const COOL_TEMPLE_PROPS=/^s(?:Web|Sapphire(?:Big)?|IceBlock|Teleporter|JetpackRight)$/;
const WALL_SPRITES = /^s(?:KaliHead[123]|GiantTikiHead|GTHHole)$/;
const wallPictures = new Set([
  'bgCave', 'bgTemple', 'bgExtras', 'bgExtrasLush', 'bgExtrasIce', 'bgExtrasTemple',
  'bgKaliBody', 'bgTiki', 'bgTikiArms', 'bgTrees', 'bgStatues',
  'bgAlienShip', 'bgAlienShip2', 'bgAlienShip3',
]);
const overrides = {
  bgExtras: ['wall-cracks', 64, 32],
  bgTiki: ['wall-tiki-body', 32, 64],
};
const ink = { '000000':0, '070c10':0, '10171f':0, '151e28':1, '1b2634':1, '2f4056':1 };
const carvingInk = {...ink, '10171f':1};
// The altar statue, head and body: one look per source colour. Its middle
// shade is half dots, in one phase from the head down.
const halfDots = (x, y) => (x + y & 1) ^ 1;
const statueInk = { '000000':0, '070c10':0, '10171f':halfDots, '151e28':1, '1b2634':1, '2f4056':1 };
const statuePixel = (rgb, x, y) => {
  if (statueInk[rgb] === undefined) throw Error('Unknown statue colour: ' + rgb);
  return typeof statueInk[rgb] === 'function' ? statueInk[rgb](x, y) : statueInk[rgb];
};
// One look per source colour, by area. A pattern repeats every four pixels,
// so it keeps its phase across tiles, cells and the pictures on the wall.
const eighth = (x, y) => Number(!(y & 1) && (x & 3) === (y & 3));
const wallShades = {
  1: { '000000':0, '070c10':eighth, '10171f':eighth, '151e28':1, '1b2634':1, '2f4056':1 },  // Jungle
  3: { '000000':0, '070c10':0, '10171f':0, '151e28':1, '1b2634':1, '2f4056':1 },  // Temple: lit edges only
};
const shadedPictures = /^bg(?:Cave|Temple|ExtrasLush|ExtrasTemple|Trees|Statues)$/;

function shadedCell(name, original, shades, drawn) {
  const inked = (rgb, i) => typeof shades[rgb] === 'function' ? shades[rgb](i & 15, i >> 4) : shades[rgb];
  return Buffer.alloc(256).map((_, i) => {
    const at = i * 4, clear = original.data[at + 3] < 128;
    // A picture on the wall lies at any phase of the wall. Continue the
    // wall's middle shade through its clear pixels, without a black box.
    const rgb = clear ? '070c10' : original.data.subarray(at, at + 3).toString('hex');
    if (ink[rgb] === undefined) throw Error('Unknown back wall colour: ' + name + ' ' + rgb);
    if (drawn) {
      // Keep the hand-drawn lines.
      if (drawn[i] || !clear && rgb === '000000') return drawn[i];
      return inked('070c10', i);
    }
    return inked(rgb, i);
  });
}

function wallPicture(name) {
  return wallPictures.has(name);
}

function wallCell(name, original, x, y, area) {
  const shades = wallShades[area];
  if (name === 'bgKaliBody') return Buffer.alloc(256).map((_, i) => {
    const at = i * 4, px = i & 15, py = i >> 4;
    // The wall's middle shade goes on around the statue.
    if (original.data[at + 3] < 128) return shades ? (typeof shades['070c10'] === 'function' ? shades['070c10'](px, py) : shades['070c10']) : 0;
    return statuePixel(original.data.subarray(at, at + 3).toString('hex'), px, py);
  });
  const rule = overrides[name];
  const pattern = rule && digits(...rule);
  if (pattern) {
    const width = rule[1], cell = Buffer.alloc(256);
    for (let row = 0; row < 16; row++) {
      const from = (y * 16 + row) * width + x * 16;
      pattern.copy(cell, row * 16, from, from + 16);
    }
    return shades ? shadedCell(name, original, shades, cell) : cell;
  }
  // The rooms use only the first two rows of the small wall pictures.
  const unused = name.startsWith('bgExtras') && y > 1;
  if (shades && !unused && shadedPictures.test(name)) return shadedCell(name, original, shades);
  const colours = /^(?:bgTiki|bgAlienShip)/.test(name) ? carvingInk : ink;
  return Buffer.alloc(256).map((_, i) => {
    const at = i * 4;
    if (original.data[at + 3] < 128) return 0;
    const rgb = original.data.subarray(at, at + 3).toString('hex');
    if (colours[rgb] === undefined) throw Error('Unknown back wall colour: ' + name + ' ' + rgb);
    return colours[rgb];
  });
}

function wallSprite(name, original) {
  const { w, h } = original, pattern = digits('wall-' + name, w, h);
  if (pattern) return pattern;
  if (name.startsWith('sKaliHead')) return Buffer.alloc(w * h).map((_, i) =>
    original.data[i * 4 + 3] >= 128 ? statuePixel(original.data.subarray(i * 4, i * 4 + 3).toString('hex'), i % w, Math.floor(i / w)) : 0);
  const colours = name === 'sGTHHole' ? { '151e28':1, '1b2634':1 } : carvingInk;
  return Buffer.alloc(w * h).map((_, i) =>
    original.data[i * 4 + 3] >= 128 ? colours[original.data.subarray(i * 4, i * 4 + 3).toString('hex')] ?? 0 : 0);
}

const plants = /^s(?:Leaves(?:Right|Top)?|Tree(?:Top|BranchLeft|BranchRight)|Vine(?:Top|Source|Bottom)?)$/;
const greens = { '00200e':0, '003818':2, '007236':2, '24390d':2, '29420f':2,
  '406618':2, '547823':2, '619823':3, '8dc63f':3, acd373:3 };
const bark = { '261410':0, '401f13':1, '632f1d':1, '8e5925':1 };
const gem = { ...greens, fff568:3, ffffff:3 };
const compass = { '003818':0, '406618':0, '8dc63f':0,
  '800000':2, c00000:2, ff8080:2, '808080':1, c0c0c0:3, ffffff:3 };

function foliage(name, original, palettes, area, fallback) {
  if (area === 1) {
    if (plants.test(name)) return { pal:0, p:digits('jungle-' + name, 16, 16) };
    if (/^sEmerald(?:Big)?$/.test(name)) return { pal:0, p:quantize(original, palettes[0], false, gem) };
    if (/^sCompass(?:Tile)?$/.test(name)) {
      const map = {...compass, ...greens, '800000':1, c00000:1, ff8080:1, ffffff:3};
      return { pal:0, p:quantize(original, palettes[0], false, map) };
    }
    if (/^bgCaveTop2_/.test(name)) return { pal:0, p:quantize(original, palettes[0], false, {...bark, ...greens}) };
    if (name === 'sLushSmooth' || name === 'sSpearTrapLit') return { pal:fallback, map:{ '182808':0, '406618':0, '8dc63f':0 } };
    return null;
  }
  if (/^sEmerald(?:Big)?(?:Tile)?$/.test(name)) return { pal:2, p:quantize(original, palettes[2], false, gem) };
  if (/^sCompass(?:Tile)?$/.test(name)) return { pal:3, p:quantize(original, palettes[3], false, compass) };
  if (plants.test(name) || /^bgCaveTop2_/.test(name)) {
    // These areas have no green background ink. Keep the shape in cool ice
    // or neutral gray, and use the green sprite palette for emeralds.
    const pal = area === 2 ? 0 : 2;
    const map = Object.fromEntries(Object.entries(greens).map(([rgb, v]) => [rgb, v && (area === 2 ? v : 2)]));
    return { pal, p:quantize(original, palettes[pal], false, {...bark, ...map}) };
  }
  if (/^s(?:LushSmooth|GTemple|SpearTrapLit)/.test(name)) return { pal:fallback, map:{ '182808':0, '406618':0, '8dc63f':0 } };
  return null;
}

module.exports = { WALL_PALETTE, COOL_TEMPLE_PROPS, WALL_SPRITES, wallPicture, wallCell, wallShades, wallSprite, foliage };
