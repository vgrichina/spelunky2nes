'use strict';

// KIND values for the 16px map contract. LOOK carries presentation separately.
const flags = Object.freeze({ solid: 1, breakable: 2, ladder: 4, top: 8,
  lethal: 16, web: 32, exit: 64, shop: 128 });
const { solid, breakable, ladder, top, lethal, web, exit, shop } = flags;
// Preserve the order: each entry's index is its byte value.
const entries = [
  ['empty', 0, null],
  ['brick', solid | breakable, 'oBrick'],
  ['border', solid, 'oBrick'], // scrInitLevel:122-125 sets invincible
  ['block', solid | breakable, 'oBlock'],
  ['pushBlock', solid | breakable, 'oPushBlock'],
  ['ladder', ladder, 'oLadderOrange'],
  ['ladderTop', ladder | top, 'oLadderTop'],
  ['spikes', lethal | breakable, 'oSpikes'],
  ['entrance', 0, 'oEntrance'],
  ['exit', exit, 'oExit'],
  ['web', web, 'oWeb'],
  ['arrowLeft', solid | breakable, 'oArrowTrapLeft'],
  ['arrowRight', solid | breakable, 'oArrowTrapRight'],
  ['altarLeft', solid | breakable, 'oAltarLeft'],
  ['altarRight', solid | breakable, 'oAltarRight'],
  ['sacAltarLeft', solid | breakable, 'oSacAltarLeft'],
  ['sacAltarRight', solid | breakable, 'oSacAltarRight'],
  ['shopSolid', solid | breakable | shop, 'oSolid'],
  ['shopBrick', solid | breakable | shop, 'oBrick'],
  ['shopBlock', solid | breakable | shop, 'oBlock'],
  ['shopSmooth', solid | breakable | shop, 'oBrickSmooth'],
  ['hardBrick', solid, 'oHardBlock'],
  ['sign', solid | breakable, 'oSign'],
];
const kinds = Object.freeze(entries.map(([name, bits, object], id) =>
  Object.freeze({ id, name, flags: bits, object })));
const KIND = Object.freeze(Object.fromEntries(kinds.map(k => [k.name, k.id])));
const byName = Object.freeze(Object.fromEntries(kinds.map(k => [k.name, k])));
const kindFlags = Uint8Array.from(kinds, k => k.flags);
module.exports = { KIND, flags, kinds, byName, kindFlags };
