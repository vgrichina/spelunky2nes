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
  bgKaliBody: ['wall-kali-body', 64, 64],
  bgTiki: ['wall-tiki-body', 32, 64],
};
const ink = { '000000':0, '070c10':0, '10171f':0, '151e28':1, '1b2634':1, '2f4056':1 };
const carvingInk = {...ink, '10171f':1};

function wallPicture(name) {
  return wallPictures.has(name);
}

function wallCell(name, original, x, y) {
  const rule = overrides[name];
  const pattern = rule && digits(...rule);
  if (pattern) {
    const width = rule[1], cell = Buffer.alloc(256);
    for (let row = 0; row < 16; row++) {
      const from = (y * 16 + row) * width + x * 16;
      pattern.copy(cell, row * 16, from, from + 16);
    }
    return cell;
  }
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

module.exports = { WALL_PALETTE, COOL_TEMPLE_PROPS, WALL_SPRITES, wallPicture, wallCell, wallSprite, foliage };
