const { carving } = require('./art-xoc');
const { TEMPLE_SPR } = require('./sprites-mines');
const { image, blit } = require('./art-images');
const { render } = require('./art-colour');
const { COOL_TEMPLE_PROPS, wallPicture } = require('./art-wall');

const PALETTES = [
  [0x0f, 0x07, 0x27, 0x38],  // Lady Xoc’s warm gold.
  [0x0f, 0x07, 0x17, 0x38],  // The Temple gold ramp.
  [0x0f, 0x17, 0x19, 0x38],  // Gold and emerald.
  [0x0f, 0x01, 0x16, 0x37],  // The City wall and red ramp. The carving needs this blue.
];

function cityArt(src, bg) {
  const width = 80, height = 96;
  const { picture, inks, ...fixups } = carving(src, PALETTES, TEMPLE_SPR);
  const first = bg.names.bgLadyXoc_0_0;
  const lookup = Buffer.from(bg.bins);
  // City doors, ladders and traps use the shadow and highlight of the gold
  // ramp. The grassy ruins can use the emerald ink. Wall and lava keep BG3.
  for (const l of bg.looks.filter(Boolean)) {
    if (l.cityPixels) {
      const { bank, ids } = bg.banks.add(l.cityPixels);
      ids.forEach((tile, q) => { lookup[256*q+l.id] = tile; });
      lookup[1024+l.id] = bank | 0x40;
      continue;
    }
    if (wallPicture(l.name.split('_')[0]) || COOL_TEMPLE_PROPS.test(l.name)) {
      lookup[1024+l.id] = l.bank | 0xc0;
      continue;
    }
    if (/^sLava/.test(l.name) && l.p.includes(1)) {
      // In the City, index 1 of this row is navy. Keep it out of the lava.
      const { bank, ids } = bg.banks.add(l.p.map(v => v === 1 ? 2 : v));
      ids.forEach((tile, q) => { lookup[256*q+l.id] = tile; });
      lookup[1024+l.id] = bank | 0xc0;
      continue;
    }
    if (l.pal !== 0 && l.pal !== 2) continue;
    const plant = /^(?:bgCaveTop2_|s(?:Vine|Leaves|TreeTop|TreeBranch))/.test(l.name) && !/Dead/.test(l.name);
    lookup[1024+l.id] = (l.bank & 63) | ((plant ? 2 : 1) << 6);
  }
  const tiles = [], attrs = [], preview = image(width,height);
  for (let row=0; row<6; row++) for (let col=0; col<5; col++) {
    const name = `bgLadyXoc_${col}_${row}`;
    if (bg.names[name] !== first + row*5 + col) throw Error('Lady Xoc LOOKs must be consecutive');
    const indices = Buffer.alloc(256);
    for (let y=0;y<16;y++) {
      const offset = (row*16+y)*width + col*16;
      picture.copy(indices,y*16,offset,offset+16);
    }
    for (let q=0;q<4;q++) {
      const xx = q%2, yy = q>>1, ink = inks[(row*2+yy)*10+col*2+xx];
      const cell = Buffer.alloc(64);
      for (let y=0;y<8;y++) {
        const at = (yy*8+y)*16+xx*8;
        indices.copy(cell,y*8,at,at+8);
      }
      blit(preview,render(cell,8,8,PALETTES[ink]),col*16+xx*8,row*16+yy*8);
      // Each quarter names its own bank, so it can fill a gap in any of them.
      const {bank,ids} = bg.banks.add(Buffer.alloc(256).map((_,i)=>cell[(i>>4&7)*8+(i&7)]));
      tiles.push(ids[0]);
      attrs.push((ink<<6)|bank);
    }
  }
  return {first,lookup,tiles:Buffer.from(tiles),attrs:Buffer.from(attrs),preview,fixups};
}

module.exports = { PALETTES, cityArt };
