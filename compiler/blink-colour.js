'use strict';
const fs = require('fs'), path = require('path');
const { assemble } = require('../forth/tools/asm');
const { DAMSEL_EYE_PATTERN } = require('./art-damsel');
const { NOSE_PATTERN } = require('./creature-colour-fixups');
const { planar } = require('./tiles-mines');
const BANK = 94, K8 = 8192, K1 = 1024;
const CHR = [240, 241, 450, 451, 690];
const LO = 0xA800, HI = 0xA880, CHR_TABLE = 0xA900, HEART = 0xBF80;
const base = 0xA000;
const pair = p => Buffer.concat([planar(p.subarray(0, 64)), planar(p.subarray(64))]);
const eyesPair = pair(DAMSEL_EYE_PATTERN), nosePair = pair(NOSE_PATTERN);

function read(dir) {
  const file = path.join(dir, 'sprite-colour-fixups.json'), tiles = path.join(dir, 'colour-fixups.chr');
  const metadata = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : { frames: {}, residentEyeTiles: {} };
  return { ...metadata, ink: fs.existsSync(tiles) ? fs.readFileSync(tiles) : Buffer.alloc(0) };
}

function records(page, metadata, primary, origins, imported) {
  const ids = new Map();
  if (primary) for (let i = 0; i < page.frames[0]; i++) ids.set(i, '0:' + i);
  for (const [key, id] of Object.entries(page.at ?? {})) ids.set(id, key);
  const frames = new Map();
  for (const [id, key] of ids) {
    if (page.frames[page.frames.readUInt16LE(1 + id * 2)] === 0) continue;
    const source = origins?.[id] ?? key;
    const art = page.colourImports?.[id] ? imported : metadata;
    const fixes = art.frames[source];
    if (!fixes?.length || typeof source !== 'string') continue;
    const result = fixes.map(fix => {
      if (fix.class !== 2) throw Error('creature colour fix-up has the wrong class');
      if (fix.window === 0) {
        const eyes = [...new Set(Object.values(art.residentEyeTiles))];
        if (eyes.length !== 1) throw Error('resident eyes differ between hero windows');
        return [1, 0, fix.dy, eyes[0], fix.palette, fix.dx];
      }
      if (fix.window > 0 && fix.window < 5) return [1, 0, fix.dy, fix.tile, fix.palette, fix.dx];
      if (fix.bank !== 0 || fix.parts.length > 4) throw Error('creature colour frame exceeds its native offer');
      return [fix.parts.length, 1, ...fix.parts.flatMap(p => [p.dy, p.pair * 2, p.attr, p.dx])];
    });
    frames.set(id, Buffer.from([result.length, ...result.flat()]));
  }
  return frames;
}

function install(rom, game, pages, areas) {
  const chr = 16 + 128 * K8;
  for (const { label, region, colour } of areas) {
    for (const [bank, tile] of Object.entries(colour.residentEyeTiles)) {
      const physical = region * 256 + Number(bank), start = chr + physical * K1 + tile * 16;
      if (!rom.subarray(start, start + eyesPair.length).equals(eyesPair))
        throw Error(`Resident eyes in ${label} CHR bank ${physical}, tile ${tile} do not match the sprite art. Regenerate that area's art.`);
    }
  }
  for (const { label, region, colour } of areas) if (colour.residentNose) {
    const [bank, tile] = colour.residentNose, start = chr + (region * 256 + bank) * K1 + (tile & 62) * 16;
    if (!rom.subarray(start, start + nosePair.length).equals(nosePair)) throw Error(`The keeper's nose is not in the sprite art of ${label}.`);
  }
  const symbols = Object.fromEntries(fs.readFileSync(path.join(game, 'game.sym'), 'latin1').trim().split('\n')
    .map(row => [row.slice(5), parseInt(row, 16)]));
  Object.assign(symbols, { COLOUR_LO: LO, COLOUR_HI: HI, COLOUR_CHR: CHR_TABLE });
  const compile = (name, address) => assemble(name, fs.readFileSync(path.join('forth/forth', name + '.fth'), 'latin1')
    .split('\n').map((line, i) => [line, i + 1]), address, token => symbols[token]);
  const native = compile('game-colour-drain', base), staging = compile('game-colour-stage', 0xDE00);
  if (native.length > LO - base || staging.length > symbols.F_ROPE2) throw Error('creature colour code overlaps its tables');
  const at = number => rom.subarray(16 + number * K8, 16 + (number + 1) * K8);
  const bank = at(BANK);
  if (bank.some(b => b && b !== 255)) throw Error('creature colour PRG is already in use');
  native.copy(bank);
  const heart = compile('game-hud-heart', HEART);
  if (heart.length > base + K8 - HEART) throw Error('the heart does not fit in PRG bank ' + BANK);
  CHR.forEach((physical, i) => {
    const area = areas[i];
    bank[CHR_TABLE - base + i] = physical - area.region * 256;
    const { ink } = area.colour;
    if (!ink.length) return;
    if (ink.length !== K1 || physical >> 8 !== area.region) throw Error('creature colour CHR exceeds its window');
    const begin = chr + physical * K1;
    if (rom.subarray(begin, begin + K1).some(byte => byte && byte !== 255)) throw Error('creature colour CHR is already in use: ' + physical);
    ink.copy(rom, begin);
  });
  let next = CHR_TABLE - base + CHR.length;
  const shared = new Map();
  for (const [number, frames] of pages) {
    if (!frames.size) continue;
    if (frames.size > 85) throw Error('too many creature colour offers in PRG bank ' + number);
    const target = at(number), index = next;
    staging.copy(target, 0x1E00);
    // Eight byte offsets index the sorted records in groups of 32 frame IDs.
    const records = index + 8;
    next = records + frames.size * 3 + 1;
    if (next > bank.length) throw Error('creature colour frame index exceeds bank');
    bank[LO - base + number] = (base + index) & 255;
    bank[HI - base + number] = (base + index) >> 8;
    let bucket = 0, entry = records;
    for (const [id, offer] of [...frames].sort(([a], [b]) => a - b)) {
      while (bucket <= (id >> 5)) bank[index + bucket++] = entry - records;
      const key = offer.toString('latin1');
      if (!shared.has(key)) {
        if (next + offer.length > bank.length) throw Error('creature colour frames exceed bank');
        shared.set(key, base + next);
        offer.copy(bank, next);
        next += offer.length;
      }
      const location = shared.get(key);
      bank.set([id, location & 255, location >> 8], entry);
      entry += 3;
      target[0x1D00 + id] |= 0x20;
    }
    while (bucket < 8) bank[index + bucket++] = entry - records;
    bank[entry] = 255;
  }
  if (next > HEART - base) throw Error('creature colour frames reach the heart');
  heart.copy(bank, HEART - base);
}
module.exports = { read, records, install };
