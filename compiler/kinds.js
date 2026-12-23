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
  // The jungle. Its walls (oLush, oTemple) are `brick`: LOOK tells them apart.
  ['vine', ladder, 'oVine'],
  ['tree', solid | breakable, 'oTree'],
  ['treeBranch', top, 'oTreeBranch'], // falls when nothing holds it any more, as do leaves, trees and graves
  ['leaves', top, 'oLeaves'],
  ['leavesRight', top, 'oLeaves'], // held from the left: sLeavesRight, sLeavesDeadR
  ['leavesTop', top, 'oLeaves'], // held from both sides; the generator makes none, see oLeaves step
  ['grave', solid | breakable, 'oGrave'],
  ['trapBlock', solid | breakable, 'oTrapBlock'], // falls after 40-|x-(idol x-8)| steps once the idol is taken
  ['spearBottom', solid | breakable, 'oSpearTrapBottom'], // the look, lit or not, is not told apart here
  ['spearTop', solid | breakable, 'oSpearTrapTop'],
  ['water', 0, 'oWaterSwim'],
  ['waterTop', 0, 'oWaterSwim'], // the surface, sWaterTop
  // Solid cells with water behind: when they are blown up, `water` is left.
  ['brickWet', solid | breakable, 'oLush'],
  ['graveWet', solid | breakable, 'oGrave'],
  ['spearBottomWet', solid | breakable, 'oSpearTrapBottom'],
  ['spearTopWet', solid | breakable, 'oSpearTrapTop'],
  // The ice caves. oDark and oAlienShip are `brick`, the walls of the moai `border`.
  ['ice', solid | breakable, 'oIce'], // slippery; a frozenCaveman in it gets out when it breaks
  ['thinIce', solid | breakable, 'oThinIce'], // upper half only; melts under the hero
  ['darkFall', solid | breakable, 'oDarkFall'], // upper half only (0-8); falls 20 steps after he steps on it
  ['iceBottom', 0, 'oIceBottom'], // icicles, drip every 20-400 steps; gone with the block above
  ['springTrap', 0, 'oSpringTrap'], // gone with the block below
  ['barrierEmitter', 0, 'oBarrierEmitter'], // shot or hit by a fast item it breaks, and all `barrier` cells go
  ['barrier', 0, 'oBarrier'], // hurts by 1 and throws back; stops bullets and items
  // The middle of the moai, top to bottom. If he dies with the ankh they turn into empty, thinIce, exit.
  ['moaiInside', solid, 'oMoaiInside'],
  ['moaiIce', solid, 'oMoaiInside'],
  ['moaiExit', solid, 'oMoaiInside'],
  // The temple.
  ['lava', 0, 'oLava'], // kills; behind a smash trap it is a hiddenCell, behind no other solid cell
  ['lavaTop', 0, 'oLava'],
  ['lavaSpurt', 0, 'oLava'], // surface that throws up magma every 100-300 steps
  ['rubyBrick', solid | breakable, 'oTemple'], // a big ruby comes out when it breaks
  ['stoneDoor', solid | breakable, 'oDoor'], // two cells of door behind a false wall: when the idol is taken
  ['stoneDoorLow', solid | breakable, 'oDoor'], // it falls by its own height, and `brick` stays behind
  ['ceilingTrap', solid | breakable, 'oCeilingTrap'], // comes down when the idol is taken
  ['goldDoor', 0, 'oGoldDoor'], // the way to the City of Gold, for him who has crown and sceptre
  // Lady Xoc. Two of the named treasure come out, besides the gold of every golden block.
  ['xoc', solid | breakable, 'oXocBlock'],
  ['xocDiamond', solid | breakable, 'oXocBlock'],
  ['xocSapphire', solid | breakable, 'oXocBlock'],
  ['xocEmerald', solid | breakable, 'oXocBlock'],
  ['xocRuby', solid | breakable, 'oXocBlock'],
  ['smashTrap', solid, 'oSmashTrap'], // at rest, lit or not; the list of things has it too, with its direction
  // Olmec's room.
  ['solidLava', solid, 'oLavaSolid'], // the last row, below the lava; nothing breaks it
  ['lastDoor', 0, 'oEntrance'], // shut, looks like the entrance; becomes `exit` when Olmec is dead
];
// The ROM of the mines has tables of exactly these: a new entry comes after them, never between them.
const MINES = 23, sum = JSON.stringify(entries.slice(0, MINES)).split('').reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
if (sum !== 4212766296) throw Error('kinds.js: the entries of the mines have changed (' + sum + ')');
const kinds = Object.freeze(entries.map(([name, bits, object], id) =>
  Object.freeze({ id, name, flags: bits, object })));
const KIND = Object.freeze(Object.fromEntries(kinds.map(k => [k.name, k.id])));
const byName = Object.freeze(Object.fromEntries(kinds.map(k => [k.name, k])));
const kindFlags = Uint8Array.from(kinds, k => k.flags);
// All eight flag bits are in use, so what fills a cell is a table of its own: 0 air, 1 water, 2 lava.
const kindLiquid = Uint8Array.from(kinds, k => /^water|Wet$/.test(k.name) ? 1 : /^lava/.test(k.name) ? 2 : 0);
const mineKinds = Object.freeze(kinds.slice(0, MINES));
// What goes into a ROM's tables: the mines' kinds only, or all of them with `all` or AREAS=all in the environment.
function romKinds(all = process.env.AREAS === 'all') {
  if (all) return { KIND, kinds, byName, kindFlags };
  const list = o => Object.freeze(Object.fromEntries(Object.entries(o).slice(0, MINES)));
  return { KIND: list(KIND), kinds: mineKinds, byName: list(byName), kindFlags: kindFlags.slice(0, MINES) };
}
module.exports = { mineKinds, romKinds, kindLiquid, KIND, flags, kinds, byName, kindFlags };
