'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { areas } = require('../forth/tools/area-data');
const behind = require('../forth/tools/behind');

module.exports = function lakeTrial(rom, symbols) {
  const { chr4K, prg, region, backgroundBase } = areas[1];
  const dir = path.resolve(__dirname, '../build/art/jungle');
  const read = name => fs.readFileSync(path.join(dir, name));
  const requireMatch = (ok, what) => { if (!ok) throw Error('Darker lake trial: ' + what); };
  const area = symbols.get('AREA_NUMBER') - 0x6000, rows = symbols.get('ROWS');
  requireMatch(area >= 0 && area < 0x2000 && rows >= 0 && rows < 0x800, 'missing lake room symbols');

  const chr = read('chr.bin'), looks = read('looks.bin'), names = JSON.parse(read('looks.json'));
  const forms = read('look-forms.bin');
  const nes2 = (rom[7] & 12) === 8, start = 16 + (rom[6] & 4 ? 512 : 0);
  const prgSize = (rom[4] | (nes2 ? (rom[9] & 15) << 8 : 0)) * 16384;
  const chrSize = (rom[5] | (nes2 ? (rom[9] >> 4) << 8 : 0)) * 8192;
  const chrStart = start + prgSize, jungleStart = chr4K * 4096, lookStart = start + prg * 8192;
  requireMatch(chr.length > 0 && chr.length % 4096 === 0 && jungleStart + chr.length <= chrSize &&
    chr.equals(rom.subarray(chrStart + jungleStart, chrStart + jungleStart + chr.length)), 'Jungle CHR differs from the cartridge');
  requireMatch(looks.length === 1280 && forms.length % 5 === 0 &&
    Object.values(names).every(id => Number.isInteger(id) && id >= 0 && id < 256), 'invalid Jungle LOOK tables');

  const linked = Buffer.from(looks);
  for (let i = 1024; i < linked.length; i++) {
    const bank = backgroundBase + (looks[i] & 63);
    requireMatch(bank < 64, 'Jungle LOOK bank is outside its region');
    linked[i] = looks[i] & 0xC0 | bank;
  }
  const backdrop = behind.packBehind(names, linked, behind.floorMasks(names, looks, chr));
  const backdropStart = lookStart + behind.ADDRESS - 0xC000;
  requireMatch(linked.equals(rom.subarray(lookStart, lookStart + linked.length)) &&
    backdrop.equals(rom.subarray(backdropStart, backdropStart + backdrop.length)), 'Jungle LOOK table differs from the cartridge');

  // Count use by LOOK ID so aliases do not exclude their own floor tiles.
  const floorLooks = new Set(Object.entries(names).filter(([name]) => /^sWaterBottom/.test(name)).map(([, id]) => id));
  const floor = new Set(), shared = new Set();
  for (let id = 0; id < 256; id++) {
    const used = floorLooks.has(id) ? floor : shared;
    const bank = (linked[1024 + id] & 63) + region * 64;
    for (let q = 0; q < 4; q++) used.add(bank * 4096 + linked[q * 256 + id] * 16);
  }
  for (let i = 0; i < forms.length; i += 5) {
    const bank = (forms[i + 4] & 63) + chr4K;
    for (let q = 0; q < 4; q++) shared.add(bank * 4096 + forms[i + q] * 16);
  }

  const tiles = [];
  for (const at of floor) {
    if (shared.has(at)) continue;
    const tile = at - jungleStart;
    requireMatch(tile >= 0 && tile + 16 <= chr.length, 'lake tile falls outside Jungle CHR');
    // Darken alternate pixels of the blue fill (colour 1). Reeds and stone keep their colours.
    const mask = Array.from({ length: 8 }, (_, y) => chr[tile + y] & ~chr[tile + y + 8] & (y & 1 ? 0x55 : 0xAA));
    if (mask.some(Boolean)) tiles.push([at, mask]);
  }
  requireMatch(tiles.length > 0, 'no unshared lake floor tiles can be shaded');
  return { area, rows, chrSize, tiles };
};
