'use strict';

// A priced row of goods can use tiles even when its loose copies need
// sprites. Array positions follow mines, jungle, ice, temple and Olmec.
const TILE=0, SPRITE=1, SHOP_TILE=2;
const loose=[TILE,SPRITE,SPRITE,SPRITE,SPRITE];
const goods=[TILE,SHOP_TILE,SHOP_TILE,SHOP_TILE,SHOP_TILE];
const coloured=[SHOP_TILE,SHOP_TILE,SHOP_TILE,SHOP_TILE,SHOP_TILE];
const gems=[SPRITE,SPRITE,SPRITE,SPRITE,SPRITE];
const table={
  sCrate:loose, sCrateOpen:loose, sChest:loose, sChestOpen:loose,
  sLockedChest:loose, sLockedChestOpen:loose, sKeyRight:loose,
  sPaste:goods, sBombBag:goods, sBowRight:coloured, sRopePile:goods,
  sSpringShoes:goods, sSpectacles:goods, sMitt:goods, sCape:coloured,
  sSpikeShoes:goods, sMattockRight:goods, sParaPickup:goods,
  sBombBox:coloured, sGlove:coloured, sCompass:coloured, sJetpackRight:coloured,
  sRubyBig:gems, sSapphireBig:gems, sEmeraldBig:gems,
  sRock:[TILE,TILE,SPRITE,TILE,TILE], sJar:loose,
  sWebCannonR:coloured, sShotgunRight:coloured, sMacheteRight:coloured, sPistolRight:coloured,
};
const restPolicy=(look,area)=>table[look]?.[area]??TILE;

module.exports={restPolicy,SPRITE,SHOP_TILE};
