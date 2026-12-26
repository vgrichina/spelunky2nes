'use strict';

// Each type byte selects an object and a fixed origin offset within its cell.
// Non-default offsets of the same source object receive separate type bytes.
// Source offsets: scrRoomGen:360-478, scrEntityGen:58-134,
// scrTreasureGen:44-130, scrShopItemsGen:30-175, scrGenerateItem:48-60.
const entries = [
  ['none', null, 0, 0, 'none'],
  ['snake', 'oSnake', 0, 0, 'creature'],
  ['bat', 'oBat', 0, 0, 'creature'],
  ['spiderHang', 'oSpiderHang', 0, 0, 'creature'],
  ['giantSpiderHang', 'oGiantSpiderHang', 0, 0, 'creature'],
  ['caveman', 'oCaveman', 0, 0, 'creature'],
  ['scarab', 'oScarab', 0, 0, 'creature'],
  ['shopkeeper', 'oShopkeeper', 0, 0, 'creature'],
  ['damsel', 'oDamsel', 8, 8, 'creature'],
  ['rock', 'oRock', 8, 12, 'item'],
  ['jar', 'oJar', 8, 10, 'item'],
  ['crate', 'oCrate', 8, 8, 'item'],
  ['chest', 'oChest', 8, 8, 'item'],
  ['lockedChest', 'oLockedChest', 8, 8, 'item'],
  ['key', 'oKey', 8, 12, 'item'],
  ['goldBar', 'oGoldBar', 8, 12, 'treasure'],
  ['goldBars', 'oGoldBars', 8, 8, 'treasure'],
  ['emeraldBig', 'oEmeraldBig', 8, 12, 'treasure'],
  ['sapphireBig', 'oSapphireBig', 8, 12, 'treasure'],
  ['rubyBig', 'oRubyBig', 8, 12, 'treasure'],
  ['bones', 'oBones', 0, 0, 'decoration'],
  ['fakeBones', 'oFakeBones', 0, 0, 'creature'],
  ['skull', 'oSkull', 12, 12, 'item'],
  ['goldIdol', 'oGoldIdol', 0, 12, 'item'],
  ['giantTikiHead', 'oGiantTikiHead', 0, 12, 'decoration'],
  ['kaliHead', 'oKaliHead', 0, 0, 'decoration'],
  ['lamp', 'oLamp', 0, 0, 'decoration'],
  ['lampRed', 'oLampRed', 0, 0, 'decoration'],
  ['sign', 'oSign', 0, 0, 'decoration'],
  ['dice', 'oDice', 8, 8, 'item'],
  ['paste', 'oPaste', 8, 10, 'item'],
  ['bombBox', 'oBombBox', 8, 8, 'item'],
  ['bombBag', 'oBombBag', 8, 10, 'item'],
  ['webCannon', 'oWebCannon', 8, 12, 'item'],
  ['shotgun', 'oShotgun', 8, 12, 'item'],
  ['pistol', 'oPistol', 8, 12, 'item'],
  ['machete', 'oMachete', 8, 12, 'item'],
  ['bow', 'oBow', 8, 12, 'item'],
  ['ropePile', 'oRopePile', 8, 11, 'item'],
  ['springShoes', 'oSpringShoes', 8, 10, 'item'],
  ['spectacles', 'oSpectacles', 8, 10, 'item'],
  ['gloves', 'oGloves', 8, 8, 'item'],
  ['mitt', 'oMitt', 8, 8, 'item'],
  ['capePickup', 'oCapePickup', 8, 10, 'item'],
  ['spikeShoes', 'oSpikeShoes', 8, 10, 'item'],
  ['compass', 'oCompass', 8, 10, 'item'],
  ['mattock', 'oMattock', 8, 10, 'item'],
  ['jetpack', 'oJetpack', 8, 8, 'item'],
  ['teleporter', 'oTeleporter', 8, 12, 'item'],
  ['paraPickup', 'oParaPickup', 8, 8, 'item'],
  ['chestCorner', 'oChest', 0, 0, 'item'],
  ['rubyBigCenter', 'oRubyBig', 8, 8, 'treasure'],
  ['mattockCenter', 'oMattock', 8, 8, 'item'],
  ['keyCenter', 'oKey', 8, 8, 'item'],
  ['goldNugget', 'oGoldNugget', 8, 8, 'treasure'],
  ['flareCrate', 'oFlareCrate', 8, 8, 'item'],
  ['bombBoxLow', 'oBombBox', 8, 10, 'item'],
  ['jetpackHigh', 'oJetpack', 8, 6, 'item'],
  ['teleporterLow', 'oTeleporter', 8, 11, 'item'],
  ['glovesHigh', 'oGloves', 8, 7, 'item'],
  ['webCannonLeft', 'oWebCannon', 6, 8, 'item'],
  ['mittHigh', 'oMitt', 8, 7, 'item'],
  ['bombBoxHigh', 'oBombBox', 8, 6, 'item'],
];
// The high-end set (scrGenerateItem) may place goods at the cell center.
for (const [name, object, dx, dy, category] of entries.slice()) {
  if (category === 'item' && dx === 8 && dy !== 8 &&
      !entries.some(entry => entry[1] === object && entry[2] === 8 && entry[3] === 8)) {
    entries.push([name + 'Center', object, 8, 8, category]);
  }
}
// Added later, at the end so that no number moves: oBrick 0_0 and scrShopItemsGen.
entries.push(
  ['emeraldBigCenter', 'oEmeraldBig', 8, 8, 'treasure'],
  ['sapphireBigCenter', 'oSapphireBig', 8, 8, 'treasure'],
  ['paraPickupLow', 'oParaPickup', 8, 10, 'item'],
  // The jungle. extra of frog, fireFrog, monkey and zombie: 0 left, 1 right; of piranha: 1 left.
  ['xMarket', 'oXMarket', 0, 0, 'decoration'], // the black market's door, inside a solid cell until that is blown up
  ['tikiTorch', 'oTikiTorch', 0, 0, 'decoration'], // 16x32, gives light
  ['crystalSkull', 'oCrystalSkull', 0, 12, 'item'],
  ['zombie', 'oZombie', 0, 0, 'creature'],
  ['vampire', 'oVampire', 0, 0, 'creature'],
  ['manTrap', 'oManTrap', 0, 0, 'creature'],
  ['frog', 'oFrog', 0, 0, 'creature'],
  ['fireFrog', 'oFireFrog', 0, 0, 'creature'],
  ['monkey', 'oMonkey', 0, 0, 'creature'],
  ['piranha', 'oPiranha', 4, 4, 'creature'],
  ['deadFish', 'oDeadFish', 4, 4, 'creature'],
  ['jaws', 'oJaws', 0, 0, 'creature'],
  ['ankh', 'oAnkh', 8, 8, 'item'],
  // The ice caves. extra of ufo: shiftToggle, 0 or 1; of jetpack: 0 in the alien ship, nothing to pay.
  ['ufo', 'oUFO', 0, 0, 'creature'],
  ['yeti', 'oYeti', 0, 0, 'creature'],
  ['yetiKing', 'oYetiKing', 0, 0, 'creature'], // 32x32
  ['alienBoss', 'oAlienBoss', 0, 0, 'creature'], // 32x32
  ['frozenCaveman', 'oFrozenCaveman', 0, 0, 'decoration'], // inside a cell of `ice`
  ['crown', 'oCrown', 8, 8, 'item'], // inside the moai
  // Levels 5-16: a second kind in a cell, `extra` its number. Both exist in the original; the one in the map is
  // the one that is seen or solid. If that one goes, this one comes to light.
  ['hiddenCell', 'oHiddenCell', 0, 0, 'decoration'],
  // The temple.
  ['tombLord', 'oTombLord', 0, 0, 'creature'], // 32x32
  ['hawkman', 'oHawkman', 0, 0, 'creature'],
  ['smashTrap', 'oSmashTrap', 0, 0, 'creature'], // solid, 16x16; extra: `dir`, 0-3. Its cell has the kind smashTrap while it rests
  ['smashTrapLit', 'oSmashTrapLit', 0, 0, 'creature'], // the same in dark levels
  ['goldIdolMiddle', 'oGoldIdol', 8, 12, 'item'], // of the sacrifice pit
  // Olmec's room.
  ['olmec', 'oOlmec', 0, 0, 'creature'], // 64x64, solid; extra: `facing`, 0 left, 1 right
  ['cavemanWorship', 'oCavemanWorship', 8, 0, 'decoration'], // three of them kneel before him
  ['hawkmanWorship', 'oHawkmanWorship', 8, 0, 'decoration'],
  ['sceptre', 'oSceptre', 8, 8, 'item'], // the tomb lord of level 13 leaves it
);
// The ROM of the mines has tables of exactly these: a new entry comes after them, never between them.
const MINES = 82, sum = JSON.stringify(entries.slice(0, MINES)).split('').reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
if (sum !== 1326340976) throw Error('things.js: the entries of the mines have changed (' + sum + ')');
// `made`: where the original creates it. Its bomb box reaches 8 down and so is made 2 pixels deep in the floor in one of the shops; oItem
// lifts it by 1 a step until it stands on it. Here it stands there at once.
const things = Object.freeze(entries.map(([name, object, dx, made, category], id) =>
  Object.freeze({ id, name, object, dx, dy: name === 'bombBoxLow' ? 8 : made, made, category })));
const THING = Object.freeze(Object.fromEntries(things.map(t => [t.name, t.id])));
const byName = Object.freeze(Object.fromEntries(things.map(t => [t.name, t])));
const mineThings = Object.freeze(things.slice(0, MINES));
// What goes into a ROM's tables: the mines' things only, or all of them with `all` or AREAS=all in the environment.
function romThings(all = process.env.AREAS === 'all') {
  if (all) return { THING, things, byName };
  const list = o => Object.freeze(Object.fromEntries(Object.entries(o).slice(0, MINES)));
  return { THING: list(THING), things: mineThings, byName: list(byName) };
}
module.exports = { mineThings, romThings, THING, things, byName };
