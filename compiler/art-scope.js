// Scope of the procedural mines on levels 1–4. Keep identifiers reserved when
// removing previously compiled data so existing generator and engine tables agree.
const UNUSED_SPRITES = Object.freeze({
  sRubbleDark:'Ice/alien rubble: oDark.gml:24–26, oAlienShip.gml:9–11',
  sRubbleDarkSmall:'Ice/alien rubble: oDark.gml:24–26, oAlienShip.gml:9–11',
  sCrystalSkullTile:'Jungle idol/editor: scrCreateTile.gml:277',
  sCrystalSkullIco:'Jungle idol transition statistic: oTransition.gml:190',
  sCavemanWorshipR:'Olmec worshippers: oCavemanWorship.gml:1, oOlmec.gml:45,115',
  sCaveManWorshipL:'Unused companion to the Olmec worshipper sprite',
  sGoldEgg:'No source GML or room instance references found',
  sEgg:'No source GML or room instance references found',
  sGold:'Legacy gold object, no mine creation; oLaser.gml:56–58',
  sGoldBig:'Legacy gold object, no mine creation; oLaser.gml:61–63',
  sCaveTop:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sCaveTop2:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sCaveBottom:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sCaveBottomL:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sCaveBottomR:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sCaveLeft:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sCaveRight:'Legacy edge image, no GML reference; active edges in scrSetupWalls.gml:29–50',
  sAnkhIcon:'Black market reward: scrRoomGenMarket.gml:363',
  sCrownIcon:'Ice caverns reward: scrRoomGen3.gml:498',
  sPiranhaLeftIco:'Jungle lake transition statistic: oTransition.gml:231',
  sDeadFishLeftIco:'Jungle lake transition statistic: oTransition.gml:225',
  sHoopsIcon:'Basketball minigame: oMoonRoom.gml:115',
});
function unusedLook(name){
  if(/^(sGoldIdol(?:Tile)?|sCrystalSkull|sSkull)$/.test(name))return 'A7: resting object is drawn as a sprite using its original origin';
  if(UNUSED_SPRITES[name])return UNUSED_SPRITES[name];
  if(/^bgTitle_/.test(name))return 'Unused background; title screen uses supplied sTitleBG and sTitle';
  if(/^bgCaveTop_\d_[1-3]$/.test(name))return 'scrSetupWalls.gml:41–42 only reads the first 16-pixel row';
  return null;
}
// New area THING ids are appended after the original mine set. They must
// never change the mine SANI numbering or the old resting-object audit.
const MINE_THING_LIMIT=require('./things').mineThings.length;
module.exports={UNUSED_SPRITES,unusedLook,MINE_THING_LIMIT};
