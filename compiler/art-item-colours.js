'use strict';
const {histogram,error,quantize}=require('./art-colour');

const WARM=[15,7,0x27,0x37];
const WARM_ITEMS=/^s(?:Jar|RopePile|SpringShoes|SpikeShoes|Key(?:Left|Right)|Spectacles|(?:Locked)?Chest(?:Open)?|Crate(?:Open|Tile)?|BombBag|ParaPickup|Paste|Mitt|Mattock(?:Left|Right|Pre[LR]|Hit[LR])|Bow(?:Left|Right)|Cape|Gold(?:BarDraw|BarsDraw))$/;
const GOLD=/^sGold(?:Bar|Bars|Chunk|Nugget)$/;
// Share the masks of the amber rim and yellow core between tile and OAM.
const GOLD_INKS={'261410':0,'4e3924':0,'632f1d':0,'7e5c3a':2,'8e5925':2,aa2400:2,
  c87a2c:2,ff9519:2,fcff21:3,fff568:3,ffffff:3};
const METAL=/^s(?:Rock|Pistol(?:Left|Right)|Shotgun(?:Left|Right)|Machete(?:Left|Right)|WebCannon[RL]|Glove)$/;
const JAR={'261410':1,'4e3924':2,'7e5c3a':2,'000000':1,b18456:3,'2d2115':1};
const CRATE={'2c1613':1,'7b5443':1,b7875c:2,e4c072:3};
const DARK_WOOD={'000000':0,'120a08':0,'261410':0};
const ICE_SILVER=[15,15,15,0x30];
const SILVER={'000000':1,'120a08':1,'202020':1,'261410':1,'404040':2,'808080':2,c0c0c0:3,ffffff:3};
const GEM_BLUE={'002157':0,'003471':1,'0072bc':1,'00aeef':1,'6dcff6':1,ffffff:1};
const GEM_GLINT={'002157':0,'003471':0,'0072bc':0,'00aeef':0,'6dcff6':3,ffffff:3};
const EMERALD={'00200e':2,'003818':2,'007236':2,'406618':2,'8dc63f':3,fff568:3,ffffff:3};
const GLOVE={'000000':2,'003818':2,'406618':2,'568820':3,'8dc63f':3};
const BOMB_BOX={'000000':0,'003818':2,'406618':2,'8dc63f':3,fff568:3,ffffff:3};
const COMPASS={'000000':0,'800000':1,c00000:1,ff8080:1,'003818':1,'406618':2,'8dc63f':2,'808080':3,c0c0c0:3,ffffff:3};
const PACK_BLUE={'002157':1,'003471':1,'0072bc':1,'00aeef':1,'6dcff6':1,'404040':1,'808080':1,c0c0c0:1,ffffff:1};
const PACK_GLINT={...Object.fromEntries(Object.keys(PACK_BLUE).map(rgb=>[rgb,0])),c0c0c0:3,ffffff:3,'6dcff6':3,'00aeef':3};
const RED_LAMP={'000000':0,'202020':1,'404040':1,'616161':1,'808080':3,c0c0c0:3,c00000:1,ff4040:1};
const ICE_ROCK={'404040':1,'808080':2,c0c0c0:3,ffffff:3,'4e3924':1,'272b2b':1};

// Blood on spikes takes the row that has red: tips red, what stays clean cream. The Temple and Olmec's room have no spikes.
const BLOODY_SPIKES={'261410':0,'400000':0,'4e3924':0,'606363':0,'800000':2,c00000:2,ff4040:2,a7a8a8:3,ffffff:3};
// Mines with a shop have the blue of its glass in place of the cream, so there the clean part is red too.
const BLOODY_MINES={...BLOODY_SPIKES,a7a8a8:0,ffffff:2};
function warmMap(name) {
  if (name==='sJar') return JAR;
  if (/^sCrate/.test(name)) return CRATE;
  return DARK_WOOD;
}

function itemColour(name, originals, area, palettes) {
  if (GOLD.test(name)) return {pal:3,inks:palettes[3],map:GOLD_INKS};
  if (/^sSapphire(?:Big)?$/.test(name))
    return {pal:1,inks:palettes[1],map:GEM_BLUE,glint:GEM_GLINT};
  if (name==='sLampRedItem') return {pal:3,inks:palettes[3],map:RED_LAMP};
  if (name==='sCompass') return {pal:3,inks:palettes[3],map:COMPASS};
  if (/^sJetpack(?:Right|Left)$/.test(name))
    return {pal:1,inks:palettes[1],map:PACK_BLUE,glint:PACK_GLINT};
  const green=/^sEmerald(?:Big)?$/.test(name)?EMERALD:name==='sBombBox'?BOMB_BOX:name==='sGlove'?GLOVE:null;
  if (green) {
    if (area!==3) return {pal:1,inks:palettes[1],map:green};
    // Temple S1 has no dark green. A dark field and a bright green frame
    // keep the bomb box's B readable, and no purple or blue outlines on gems.
    const map=Object.fromEntries(Object.entries(green).map(([rgb,ink])=>[rgb,ink===2?
      name==='sBombBox'?1:['000000','00200e','003818'].includes(rgb)?0:3:ink]));
    return {pal:1,inks:palettes[1],map};
  }
  if (WARM_ITEMS.test(name)) return {pal:0,inks:WARM,map:warmMap(name)};
  if (!METAL.test(name)) return;
  if (area===2 && name==='sRock') return {pal:2,inks:palettes[2],map:ICE_ROCK};
  if (area!==2) return {pal:2,inks:palettes[2],map:SILVER};
  const hist=histogram(originals,true);
  return error(hist,ICE_SILVER,true)<=error(hist,WARM,true)
    ? {pal:2,inks:ICE_SILVER} : {pal:0,inks:WARM};
}

function itemTile(name, original, area, palettes) {
  if (GOLD.test(name)) return {pal:1,p:quantize(original,palettes[1],false,GOLD_INKS)};
  if (name==='sJar' && area) {
    const pal=area>=3?0:2;
    const map={...JAR,'000000':0,'4e3924':1};
    return {pal,p:quantize(original,palettes[pal],false,map)};
  }
  if (WARM_ITEMS.test(name)) {
    const p=quantize(original,WARM,true,warmMap(name));
    // Near-black outlines can use the transparent backdrop wherever BG1
    // is reserved for the local terrain. Keep the interior ink on wood.
    if (area) p.forEach((ink,i)=>{
      if (ink!==1) return;
      const [r,g,b]=original.data.subarray(i*4,i*4+3);
      if (r+g+b<165) p[i]=0;
      else if (area===2) p[i]=2;
    });
    return {pal:1,p};
  }
  if (/^sLampRed(?:_\d+)?$/.test(name)) {
    const map={...RED_LAMP,'202020':0,'404040':0,'616161':2,c00000:2,ff4040:2};
    return {pal:3,p:quantize(original,palettes[3],false,map)};
  }
  if (name==='sSpikesBlood' && area<3) return {pal:3,p:quantize(original,palettes[3],false,area?BLOODY_SPIKES:BLOODY_MINES)};
  if (name==='sGlove') return {pal:2,p:quantize(original,palettes[2],false)};
  if (!METAL.test(name)) return;
  const p=quantize(original,[15,15,palettes[2][2],palettes[2][3]],true,SILVER);
  return {pal:2,p:p.map(ink=>ink===1?0:area===0&&ink===2?1:ink)};
}

// Map the exact stationary indices to one or two opaque sprite layers.
const BLOCK_LAYERS=[
  [[2,[1,2,2,3]]],
  [[2,[1,0,2,3]],[0,[0,1,0,0]]],
  null, // Ice also uses the pixel positions to keep its lower and right bevel dark.
  [[2,[1,1,2,3]]], // One grey row, as in its resting tile.
  [[2,[1,0,2,3]],[0,[0,1,0,0]]],
];
const ICE_BLOCK={'070c10':0,'002157':1,'003471':1,'0072bc':2,'6dcff6':2,ffffff:3};
const BLOCK={'272018':0,'493c2f':1,'70674e':2,ad9b68:3};
// The Temple's first background row is olive stone. What is grey in the
// source, or grey as a sprite, rests in the grey row. Each source colour has
// one ink, the same as in the sprite, with black for the sprite's dark ink.
const GREY_STONE={'808080':2,'493c2f':2,'70674e':2,c00000:2,ad9b68:3,'897158':3,c0c0c0:3,ffffff:3,ff9519:3,fcff21:3};
const LIT_TRAP={...GREY_STONE,c00000:0};
const GREY_BONE={'202020':2,'404040':2,'808080':2,c0c0c0:3,ffffff:3,ffd8b5:3};
const TEMPLE_GREY=[
  [/^sBlock$/,{'70674e':2,ad9b68:3}],
  [/^s(?:SmashTrap(?:Lit)?|ThwompTrap|Door)(?:_\d+)*$/,GREY_STONE],
  [/^sArrowTrap(?:Left|Right)Lit(?:_\d+)?$/,LIT_TRAP],
  [/^s(?:(?:Fake)?BonesLeft|Kapala)$/,GREY_BONE],
  [/^sLamp(?:_\d+)?$/,{...GREY_BONE,'616161':2,ff9519:3,fcff21:3}],
  [/^sUdjatEye$/,{...GREY_BONE,'632f1d':2,c87a2c:3,ff9519:3,fcff21:3}],
  [/^sSpikesBlood$/,{'606363':2,c00000:2,ff4040:2,a7a8a8:3,ffffff:3}],
];
// The City keeps its earlier masks where a tile can be spared. It has golden
// blocks, and never the later lamp and trap frames, the thwomp or the Udjat
// Eye. Three rare looks use the new masks there, with black for dark brown.
const cityCopy=name=>!/^s(?:Block$|Lamp_|ArrowTrap|SmashTrapLit$|SpikesBlood$|Kapala$|ThwompTrap|UdjatEye)/.test(name);
// Metal on wood and on the rope stays out of the olive ink. The flare
// crate's planks are brown, as in its sprite.
const TEMPLE_WOOD=[
  [/^sSign/,{'404040':1,'808080':3}],[/^sRopeTop$/,{'404040':1}],[/^sFlareCrate/,{'7b5443':1}],
];
function templeWood(name,original,p){
  const map=TEMPLE_WOOD.find(([names])=>names.test(name))?.[1];
  return map?p.map((ink,i)=>map[original.data.subarray(i*4,i*4+3).toString('hex')]??ink):p;
}
function templeGrey(name,original){
  const map=TEMPLE_GREY.find(([names])=>names.test(name))?.[1];
  return map&&Buffer.alloc(256).map((_,i)=>original.data[i*4+3]<128?0:
    map[original.data.subarray(i*4,i*4+3).toString('hex')]??0);
}
function blockLayers(indices,area,palettes){
  if(area===2){
    const body=[0,2,2,3];
    const p=indices.map((ink,i)=>ink===1&&((i&15)>=14||i>=13*16)?1:body[ink]);
    return [[2,p,palettes[2]]];
  }
  return BLOCK_LAYERS[area].map(([pal,map])=>[pal,indices.map(i=>map[i]),palettes[pal]]);
}
module.exports={itemColour,itemTile,blockLayers,ICE_BLOCK,BLOCK,templeGrey,templeWood,cityCopy};
