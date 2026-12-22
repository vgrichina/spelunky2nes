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
);
const things = Object.freeze(entries.map(([name, object, dx, dy, category], id) =>
  Object.freeze({ id, name, object, dx, dy, category })));
const THING = Object.freeze(Object.fromEntries(things.map(t => [t.name, t.id])));
const byName = Object.freeze(Object.fromEntries(things.map(t => [t.name, t])));
module.exports = { THING, things, byName };
