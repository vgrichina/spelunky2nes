const {image,blit,crop} = require('./art-images');
const {digits} = require('./art-overrides');
const {artIndices,ordinary} = require('./mine-colours');
const mineProps = require('../overrides/mine-props.json');
const {unusedLook} = require('./art-scope');
const {gem} = require('./art-gems');
const {itemTile} = require('./art-item-colours');
const {things,THING} = require('./things');
const alignedItems={sJar:'jar',sParaPickup:'paraPickup'};
const {WALL_PALETTE,wallPicture,wallCell,foliage} = require('./art-wall');
const {histogram,choose,quantize,render} = require('./art-colour');
// Palette 2 pairs a brown shadow with gray rungs and stone; palette 3 supplies the blue backdrop and red accents.
const BG = [ [15,7,23,39], [15,7,23,56], [15,7,45,61], [15,1,22,55] ];
// Source names also serve as stable look identifiers in the generator.
const STATIC = `sBrick sBrick2 sBrickDown sCaveUp sCaveUp2 sCaveTop sCaveTop2 sCaveBottom sCaveBottomL sCaveBottomR sCaveLeft sCaveRight sBrickGold sBrickGoldBig sBlock sCaveSmooth sEntrance sExit sLadder sLadderTop sRopeTop sRope sRopeEnd sSpikes sSpikesBlood sWeb sWebTile sAltarLeft sAltarRight sSacAltarLeft sSacAltarRight sArrowTrapLeft sArrowTrapRight sArrowTrapLeftLit sArrowTrapRightLit sSign sSignGeneral sSignRare sSignBomb sSignWeapon sSignClothing sSignCraps sSignKissing sMsgSign sLamp sLampRed sChest sChestOpen sLockedChest sLockedChestOpen sCrate sCrateOpen sJar sRock sBonesLeft sFakeBonesLeft sSkull sBone sGold sGoldBig sGoldBar sGoldBars sGoldChunk sGoldNugget sRubyBig sRuby sSapphireBig sSapphire sEmeraldBig sEmerald sDiamond sGoldIdol sKeyRight sUdjatEye sKapala sBombBag sBombBox sPaste sRopePile sSpectacles sGlove sCape sSpringShoes sMitt sParaPickup sMacheteRight sMattockRight sPistolRight sWebCannonR sTeleporter sCompass sJetpackRight sBowRight sShotgunRight sSpikeShoes sFlareCrate sDice1 sDice2 sDice3 sDice4 sDice5 sDice6 sGoldEgg sEgg sCrystalSkull sIceBlock` .split(/\s+/);
function planar(p) {
  const b=Buffer.alloc(16);
  for (let y=0;y<8;y++) for(let x=0;x<8;x++) {
    b[y] |= (p[y*8+x]&1) << (7-x);
    b[y+8] |= (p[y*8+x]>>1&1) << (7-x);
  }
  return b;
}
class BackgroundBanks {
  constructor(limit=256){this.banks=[];this.limit=limit;}
  add(p){
    const tiles = [[0,0],[8,0],[0,8],[8,8]].map(([x,y])=>{
      const t=Buffer.alloc(64); for(let j=0;j<8;j++) p.copy(t,j*8,(y+j)*16+x,(y+j)*16+x+8);
      return planar(t);
    });
    const keys=tiles.map(t=>t.toString('hex'));
    let best=null, score=Infinity;
    for (const bank of this.banks) {
      const missing=new Set(keys.filter(k=>!bank.map.has(k))).size;
      if(bank.tiles.length+missing<=this.limit && missing<score){best=bank;score=missing;}
    }
    if(!best){best={id:this.banks.length,map:new Map(),tiles:[]};this.banks.push(best);}
    const ids=tiles.map((t,i)=>{
      const k=keys[i]; if(!best.map.has(k)){best.map.set(k,best.tiles.length);best.tiles.push(t);} return best.map.get(k);
    });
    return {bank:best.id,ids};
  }
  bytes(){return Buffer.concat(this.banks.map(b=>{const data=Buffer.alloc(4096);b.tiles.forEach((t,i)=>t.copy(data,i*16));return data;}));}
}
function background(src, themed=false){
  const palettes=themed?ordinary.slice(0,4):BG;
  // Every mine CHR bank reserves the last tile as an all-zero light mask.
  const looks=[], names={}, bins=Buffer.alloc(1280), banks=new BackgroundBanks(255), excluded=[];
  function add(name, original, forced, map, override){
    if(looks.length>=256) throw Error('LOOK table full');
    const reason=unusedLook(name);
    if(reason){excluded.push({name,id:looks.length,reason});looks.length++;return;}
    const item=themed ? itemTile(name,original,0,palettes) : undefined;
    const pal=item?.pal ?? forced ?? choose(histogram([original],false),BG,false);
    const p=item?.p ?? override ?? (themed ? artIndices(name) : undefined) ?? quantize(original,BG[pal],false,map), {bank,ids}=banks.add(p), id=looks.length;
    names[name]=id; ids.forEach((t,i)=>bins[i*256+id]=t); const display = item?.pal ?? (themed ? mineProps[name] : undefined) ?? pal;
    bins[1024+id]=display<<6|bank;
    looks.push({name,id,original,p,pal:display,rendered:render(p,16,16,palettes[display]),bank,ids});
  }
  add('blank',image(16,16),0);
  const backdrop=src.background('bgCave');
  const pattern=digits(themed?'mine-wall':'bgCave-5',64,64);
  for(let y=0;y<4;y++) for(let x=0;x<4;x++) {
    const indices=Buffer.alloc(256);for(let j=0;j<16;j++) pattern.copy(indices,j*16,(y*16+j)*64+x*16,(y*16+j)*64+x*16+16);
    add(`bgCave_${x}_${y}`,crop(backdrop,x*16,y*16,16,16),3,undefined,indices);
  }
  names.bgCave=names.bgCave_0_0;
  const backgrounds=['bgExtras','bgCaveTop','bgWanted','bgDiceSign','bgKaliBody','bgTiki','bgTikiArms','bgTitle'];
  for(const n of backgrounds){
    const im=src.background(n),wall=wallPicture(n),poster=/^bg(?:Wanted|DiceSign)$/.test(n);
    const pal=wall?WALL_PALETTE:poster?2:undefined;
    const map=poster?{'000000':0,'070c10':0,'151e28':0,'34465b':2,'47617e':2,'718fb0':3,'ffffff':3,'ffd8b5':3}:undefined;
    for(let y=0;y<Math.floor(im.h/16);y++)for(let x=0;x<Math.floor(im.w/16);x++){
      const cell=crop(im,x*16,y*16,16,16);
      add(`${n}_${x}_${y}`,cell,pal,map,wall?wallCell(n,cell,x,y):undefined);
    }
  }
  const namesToRead=[...STATIC,...[...src.sprites.keys()].filter(n=>n.endsWith('Tile') && !/Piranha|MegaMouth|AlienBoss/.test(n))];
  for(const name of new Set(namesToRead)){
    const meta=src.sprites.get(name);if(!meta) throw Error(`Missing ${name}`);
    const im=src.sprite(name);
    const aligned=things[THING[alignedItems[name]]];
    const x=aligned?aligned.dx-meta.ox:Math.floor((16-im.w)/2);
    const y=aligned?aligned.dy-meta.oy:Math.max(0,16-im.h);
    const fixed=im.w===16&&im.h===16&&!x&&!y?im:blit(image(16,16),im,x,y);
    const forced=/^s(?:Entrance|Exit|Block|Ladder|LadderTop)$/.test(name)?2:/^sCrate(?:Tile|Open)?$/.test(name)?1:/^s(Brick(?!Gold)|Cave|Block)/.test(name)?0:/^s(BrickGold|Gold(?!Egg))/.test(name)?1:undefined;
    const brickRamp=name==='sBlock'?{'272018':0,'493c2f':1,'70674e':2,'ad9b68':3}:/^sCrate(?:Tile|Open)?$/.test(name)?{'2c1613':0,'7b5443':1,'b7875c':2,'e4c072':3}:/^sGoldIdol(?:Tile)?$/.test(name)?{'261410':1,'632f1d':1,'c87a2c':3,'ff9519':2,'fff568':3,'fcff21':3,'ffffff':3}:/^s(?:Entrance|Exit)$/.test(name)?{'070c10':0,'151e28':1,'34465b':2,'47617e':3}:name==='sLadderTop'?{'261410':0,'632f1d':1,'8e5925':2,'404040':2,'808080':2,'c0c0c0':3,'ffffff':3}:name==='sLadder'?{'404040':2,'808080':2,'c0c0c0':3,'ffffff':3}:forced===0?{'261410':0,'632f1d':1,'8e5925':2,'c87a2c':3}:undefined;
    const colors=gem(name,false);
    const green=foliage(name,fixed,palettes,0,forced);
    add(name,fixed,green?.pal??colors?.pal??forced,colors?.map??brickRamp,green?.p);
    if(/^(sLamp|sLampRed|sArrowTrap.*Lit)$/.test(name)) for(let i=1;i<meta.n;i++) add(`${name}_${i}`,crop(src.sprite(name,i),0,0,16,16),forced);
  }
  // The flare crate blinks at rest; add its remaining phases after the older stable IDs.
  for(let i=1;i<src.sprites.get('sFlareCrate').n;i++)add('sFlareCrate_'+i,crop(src.sprite('sFlareCrate',i),0,0,16,16));
  for(const [name,id] of Object.entries(names)) if(name.startsWith('s')) names[name.slice(1)]=id;
  return {looks,names,bins,banks,chr:banks.bytes(),palettes,excluded};
}
module.exports={background,BG,planar,BackgroundBanks};
