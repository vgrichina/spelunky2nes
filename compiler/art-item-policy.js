'use strict';

// A priced row of goods can use tiles even when its loose copies need
// sprites. Array positions follow mines, jungle, ice, temple and Olmec.
const TILE=0, SPRITE=1, SHOP_TILE=2;
const loose=[SPRITE,SPRITE,SPRITE,SPRITE,SPRITE];
const goods=[SHOP_TILE,SHOP_TILE,SHOP_TILE,SHOP_TILE,SHOP_TILE];
const table={
  sCrate:loose, sCrateOpen:loose, sChest:loose, sChestOpen:loose,
  sLockedChest:loose, sLockedChestOpen:loose, sKeyRight:loose,
  sPaste:goods, sBombBag:goods, sBowRight:goods, sRopePile:goods,
  sSpringShoes:goods, sSpectacles:goods, sMitt:goods, sCape:goods,
  sSpikeShoes:goods, sMattockRight:goods, sParaPickup:goods,
  sBombBox:goods, sGlove:goods, sCompass:goods,
  sJetpackRight:[SHOP_TILE,SPRITE,SHOP_TILE,SHOP_TILE,SHOP_TILE],
  sRubyBig:loose, sSapphireBig:loose, sEmeraldBig:loose,
  sRock:[TILE,TILE,SPRITE,TILE,TILE], sJar:[TILE,SPRITE,SPRITE,SPRITE,SPRITE],
  sWebCannonR:goods, sShotgunRight:goods, sMacheteRight:goods, sPistolRight:goods,
};
const restPolicy=(look,area)=>table[look]?.[area]??TILE;

module.exports={restPolicy,SPRITE,SHOP_TILE};
