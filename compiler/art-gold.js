const { quantize } = require('./art-colour');

const darkEarth = new Set(['000000', '261410', '272018', '0b141e']);
const goldCore = new Set(['fff568', 'ffffff']);
const orange = new Set(['c87a2c', 'ff9519', '8e5925']);
const brownRim = new Set(['632f1d', '401f13', '7e5c3a']);

function orePixels(original, rim) {
  return Buffer.alloc(256).map((_, i) => {
    const at = 4 * i, rgb = original.data.subarray(at, at + 3).toString('hex');
    if (original.data[at + 3] < 128 || darkEarth.has(rgb)) return 0;
    if (goldCore.has(rgb)) return 3;
    if (orange.has(rgb)) return 2;
    if (brownRim.has(rgb)) return rim ? 2 : 0;
    return 1;
  });
}

const metal = { '202020': 0, '404040': 2, '808080': 2, c0c0c0: 3, ffffff: 3 };
const wood = {
  '000000': 0, '120a08': 0, '150704': 0, '180c0a': 0, '261410': 0, '2c1613': 0,
  '401f13': 0, '632f1d': 1, '7b5443': 1, '8e5925': 1, '926f51': 1,
  b7875c: 1, c87a2c: 3, e4c072: 3, edaf38: 3, ...metal,
};

const woodProp = /^s(?:Rope(?:End|Top)?|(?:Locked)?Chest(?:Open)?|Crate(?:Open)?|Sign\w*|Tree(?:Trunk|TopDead|BranchDead[LR])|LeavesDeadR?)$/;

function propPixels(name, original, pixels, ramp) {
  if (woodProp.test(name)) {
    const p = quantize(original, ramp, false, wood);
    // Broken highlights on planed wood give brown panels a second tone
    // without spending a palette entry. Trunks keep solid horizontal bands.
    return p.map((ink, i) => {
      if (ink !== 1 || (i & 1) || (i & 16)) return ink;
      const at = 4 * i, rgb = original.data.subarray(at, at + 3).toString('hex');
      const highlight = rgb === 'b7875c' || rgb === '8e5925' && name.startsWith('sSign');
      return highlight ? 3 : ink;
    });
  }
  // Retain low brown outlines and the existing highlight mask. A second
  // background brown is unavailable in this row.
  return pixels.map(ink => [0, 1, 1, 3][ink]);
}

const jungleDirt = {
  '000000': 0, '120a08': 0, '180c0a': 0, '182808': 0, '261410': 0, '272018': 0,
  '422e13': 1, '493c2f': 1, '632f1d': 1, '63461d': 1, '70674e': 1,
  '8e5925': 1, '8e7c25': 1, ad9b68: 1, c1b58e: 1, c8ae2c: 1,
};
const jungleGrass = { ...jungleDirt, '406618': 2, '8dc63f': 3 };
const jungleTrap = {
  ...jungleDirt, '406618': 0, '8dc63f': 0, c00000: 2, ff9519: 2, fcff21: 3, ffffff: 3,
};

function goldLook(name, original, palette, pixels, palettes, area) {
  if (area.number === 1) {
    // Some Jungle set pieces place Temple masonry or basic cave blocks.
    // The earth in those pieces needs the same olive as the Lush walls.
    if (/^s(?:Lush(?!.*Gold)|Temple(?!.*Gold)|Brick(?!.*Gold)|Cave(?:Up|Smooth)|SkullBlock|SpearTrap[12])/.test(name)) {
      const map = /Smooth$/.test(name) ? { ...jungleDirt, '406618': 0, c87a2c: 1 } : jungleGrass;
      return { palette: 0, pixels: quantize(original, palettes[0], false, map) };
    }
    if (/^sSpearTrapLit/.test(name)) {
      return { palette: 1, pixels: quantize(original, palettes[1], false, jungleTrap) };
    }
    if (woodProp.test(name)) {
      return { palette: 2, pixels: propPixels(name, original, pixels, palettes[2]) };
    }
  }
  if (area.goldEarth === undefined || palette !== 1) return { palette, pixels };
  // The City has its own palette and wall tiles. Keep their indices when the
  // regular Temple ore colours change.
  if (/^(?:sGTemple|sGoldBlock|bgLadyXoc_)/.test(name)) return { palette, pixels };
  if (/^s(?:Lush|Dark|Temple)Gold(?:Big)?$/.test(name)) {
    return { palette, pixels: orePixels(original, area.goldRim) };
  }
  if (/^s(?:Gold(?:Bar|Bars|Chunk|Nugget)|Crown)$/.test(name)) {
    return { palette, pixels: pixels.map(ink => ink === 1 ? 0 : ink) };
  }
  const brown = area.number === 3 ? 0 : 2;
  const preserve = area.number === 3 && !woodProp.test(name);
  return { palette: brown, pixels: preserve ? pixels : propPixels(name, original, pixels, palettes[brown]) };
}

module.exports = { goldLook };
