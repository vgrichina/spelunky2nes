const fs=require('fs');
const path=require('path');
const {source,image,blit,crop,scale,pngData}=require('./art-images');
const {encodePng}=require('./art-png');
const {BG,BackgroundBanks,planar,background}=require('./tiles-mines');
const {goldLook}=require('./art-gold');
const {sprites,SPR,ICE_SPR,TEMPLE_SPR,split,canonical,pack,encodePage}=require('./sprites-mines');
const {histogram,choose,quantize,render}=require('./art-colour');
const {stepsFor}=require('./art-timing');
const {hud}=require('./art-screens');
const {tables}=require('./art-lighting');
const {generatedScene}=require('./art-lighting');
const {windows,writeWindows,fixedSpriteTiles,isFixedFrame}=require('./art-windows');
const {heroBundles,damselEyeKey}=require('./art-banks');
const {PIRANHA_GREY}=require('./creature-colour-fixups');
const {overlayRope,ropeReview}=require('./art-ropes');
const {creatureStates}=require('./art-creatures');
const {page,tag,palettes}=require('./art-preview');
const {areas,TEMPLE_STONE_INKS}=require('./art-area-config');
const {cityArt,PALETTES:CITY_PALETTES}=require('./art-city');
const {WALL_PALETTE,COOL_TEMPLE_PROPS,wallPicture,wallCell,wallShades,foliage}=require('./art-wall');
const {jewel,phaseArt,writeBoss,renderBossPhase,compareBossPalettes,OLMEC_STONE,AWAKE_ROW,AWAKE_GOLD,BOSS_BANKS}=require('./art-boss');
const {things,THING}=require('./things');
const json=(dir,name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value,null,2)+'\n');
const write=(dir,name,value)=>fs.writeFileSync(path.join(dir,name),value);
const {itemTile,ICE_BLOCK,BLOCK,templeGrey,templeWood,cityCopy}=require('./art-item-colours');
const ICE_FACE=/^s(?:Ice(?!Block$)|FrozenIce$)/;
const ICE_FACE_RAMP=[0x0f,0x21,0x11,0x31];
const ICE_FACE_INKS={'6dcff6':1,'003471':2};
const ICE_COOL_INKS={'6dcff6':1,'6dc6f2':1,'68adec':1,'5bb5ee':1,'0072bc':2,'0059a1':2};
const ICE_NAVY=new Set(['002157','003471','002681']);
const ICE_BLACK=new Set(['000000','070c10']);

// Match solid source inks first. An occupied quarter that needs only navy
// can use the ore row. A cyan or white stripe keeps the ice row.
function iceDetails(name,original,p,navyRamp){
  const quarters=Buffer.alloc(4,255), pixels=Buffer.from(p);
  const thin=/^sThinIce[1-6]$/.test(name);
  for(let q=0;q<4;q++){
    const x=(q&1)*8,y=(q>>1)*8,cell=crop(original,x,y,8,8);
    const colours=Array.from({length:64},(_,i)=>{
      const at=i*4;
      return cell.data[at+3]<128?'':cell.data.subarray(at,at+3).toString('hex');
    });
    const visible=colours.filter(c=>c&&!ICE_BLACK.has(c));
    const navyOnly=visible.length&&visible.every(c=>ICE_NAVY.has(c));
    const navy=navyOnly&&choose(histogram([cell],false),[ICE_FACE_RAMP,navyRamp],false)===1;
    if(navy)quarters[q]=1;
    for(const [i,c] of colours.entries()){
      const at=(y+(i>>3))*16+x+(i&7);
      if(navy)pixels[at]=ICE_NAVY.has(c)?1:0;
      else if(thin&&ICE_NAVY.has(c))pixels[at]=2;
      else if(thin&&c==='ffffff')pixels[at]=3;
      else if(ICE_COOL_INKS[c]!==undefined)pixels[at]=ICE_COOL_INKS[c];
    }
  }
  return {p:pixels,quarters};
}


function iceBackground(name,original,pal,p){
  if(pal!==0)return {pal,p};
  if(ICE_FACE.test(name)){
    // Use a solid middle blue for the source cyan. Preserve the pale stripe.
    return {pal,p:p.map((ink,i)=>{
      const at=i*4;
      if(original.data[at+3]<128)return 0;
      const colour=original.data.subarray(at,at+3).toString('hex');
      return ICE_FACE_INKS[colour]??(ink===1?0:ink);
    })};
  }
  // Navy-only walls and rock share the ore row's navy. Keep the earth
  // silhouette and use pale gold for the smooth shop floor's trim.
  if(p.every(ink=>ink<=1))return {pal:1,p};
  if(name==='sDarkSmooth')return {pal:1,p:p.map(ink=>ink===3?3:Number(ink!==0))};
  if(/^s(?:Dark|Moai)|^bgCaveTop/.test(name))return {pal:1,p:p.map(ink=>Number(ink!==0))};
  // Keep every thin-ice pixel visible. Blocks and the resting spring
  // keep separate highlight and bevel colours.
  const ramp=/^s(?:Block|IceBlock|SpringTrap)$/.test(name)?[0,2,1,3]:[0,2,2,3];
  return {pal,p:p.map(ink=>ramp[ink])};
}

const TEAL_ROW=[BG[3][0],0x0c,...BG[3].slice(2)];
const TEMPLE_WALL_PALETTE=2;
const TEMPLE_WALL=[15,0x0c,0x2d,0x3d];
const TEMPLE_LAVA=[15,0x27,0x16,0x37];
const DOOR_INK={'000000':0,'070c10':0,'151e28':2,'34465b':3,'47617e':3};
const terrainName=/^s(?:Lush|Dark|Ice|Temple|GTemple|GoldBlock)/;

function quietDashes(pixels, period, keepDash) {
  let dash=0;
  return pixels.map((ink,i)=>{
    if(!ink)return 0;
    if(i%16===0||!pixels[i-1])dash++;
    const beat=dash%period;
    const visible=keepDash===undefined?beat!==0:beat===keepDash;
    return visible?ink:0;
  });
}

function areaBackground(src,base,area){
  const palettes=[area.ramp,area.goldRamp??BG[1],...BG.slice(2)],looks=[],names={},bins=Buffer.alloc(1280),banks=new BackgroundBanks(255),byPixels=new Map(),parts={},timings={},review=[],forms=[],formNames={},reclaimed=[],excluded=[];
  // Reuse the grey prop row for non-bricks that need either high BG0 ink.
  // It shares $07 and $2D. The few cream prop highlights become grey $3D.
  const propRow=(name,pal,p)=>olmec&&pal===0&&!plainBrick(name)&&p.some(v=>v>=2)?2:pal;
  const goldPalette=[15,area.goldEarth,0x27,0x38];
  const jungle=area.number===1,ice=area.number===2,temple=area.number===3,wallInkPalette=ice?0:WALL_PALETTE,wallPalette=temple?TEMPLE_WALL_PALETTE:wallInkPalette;
  const olmec=area.number===4, plainBrick=name=>/^sTemple(?!Gold)/.test(name);
  const displayPalette=pal=>(jungle||olmec)&&pal===3?TEAL_ROW:ice&&pal===0?ICE_FACE_RAMP:olmec&&pal===0?OLMEC_STONE:temple&&pal===0?area.stone:pal===1&&area.goldEarth!==undefined?goldPalette:palettes[pal];
  const sourceLooks=ice?[]:null,iceQuarters=ice?Buffer.alloc(1024,255):null;
  if(ice)palettes[3]=[BG[3][0],0x14,BG[3][2],BG[3][3]];
  if(temple) {
    palettes[wallPalette]=TEMPLE_WALL;
    palettes[3]=TEMPLE_LAVA;
  }
  function add(name,original,pal,p,options={}){
    pal=pal??choose(histogram([original],false),palettes,false);p=p??quantize(original,palettes[pal],false);
    const blackWall=ice&&pal===3&&p.every(v=>v===0);
    if(ice&&pal===3&&!/^sBarrier_/.test(name)){
      // The ice ramp already has the wall's navy. Move the mixed-colour
      // props to the blue or grey ramp before the accent slot turns magenta.
      if(p.every(v=>v<=1)){
        pal=wallPalette;
      }else if(p.includes(1)){
        if(/^s(?:Sapphire|Teleporter|Jetpack)/.test(name))pal=0;
        else if(/^s(?:Compass|Dice)/.test(name))pal=2;
        else throw Error('Ice prop shares the barrier ink: '+name);
        const greyDice=/^sDice/.test(name)?{'202020':0,'808080':2,c0c0c0:3,ffffff:3}:undefined;
        p=quantize(original,palettes[pal],false,greyDice);
      }
    }else if(temple&&pal===3&&!/^sLava/.test(name)){
      // Keep the navy ink on the wall and cool props. The remaining red and
      // cream props can use black shadows in the warm palette.
      if(wallPicture(name.split('_')[0])||COOL_TEMPLE_PROPS.test(name))pal=wallPalette;
      else if(p.includes(1))p=p.map(v=>v===1?0:v);
    }else if(temple&&pal===wallPalette&&!COOL_TEMPLE_PROPS.test(name)&&p.includes(1)){
      // The borrowed navy is for the wall and blue props, not stone shadows.
      p=p.map(v=>v===1?0:v);
    }
    const key=pal+':'+p.toString('hex')+(options.distinct?':'+name:blackWall?':black wall':'');let id=byPixels.get(key);
    let templePixels=temple&&pal===1?p:null;
    const ore=/^sBrickGold(?:Big)?$/.test(name)&&area.number===1;
    const oreName=ore?name.replace('Brick','Lush'):name;
    ({palette:pal,pixels:p}=goldLook(oreName,ore?src.sprite(oreName):original,pal,p,palettes,area));
    pal=propRow(name,pal,p);
    const grey=temple?templeGrey(name,original):undefined;
    if(grey){templePixels=cityCopy(name)?templePixels??p:null;pal=TEMPLE_WALL_PALETTE;p=grey;}
    else if(temple&&pal===0){
      const same=templePixels===p;
      p=templeWood(name,original,p);
      if(same)templePixels=p;
    }
    // Both stone rows share black, brown and the light grey. Move the props
    // to BG0 to keep the original gold floor and waking palette on BG1.
    if(olmec&&pal===AWAKE_ROW)pal=0;
    const sourcePal=pal,sourcePixels=p;
    if(ice)({pal,p}=iceBackground(name,original,pal,p));
    if(id===undefined){
      let quarters;
      if(ice&&pal===0)({p,quarters}=iceDetails(name,original,p,displayPalette(1)));
      id=options.reclaim&&reclaimed.length?reclaimed.shift():looks.length;
      if(id>=256)throw Error('Area LOOK table full for '+area.terrain+' at '+name);
      byPixels.set(key,id);const {bank,ids}=banks.add(p);
      ids.forEach((t,i)=>bins[i*256+id]=t);bins[1024+id]=pal<<6|bank;
      looks[id]={id,name,original,p,pal,bank,ids,cityPixels:templePixels!==p?templePixels:null,rendered:render(p,16,16,displayPalette(pal))};
      if(quarters)for(const [q,ramp] of quarters.entries())if(ramp!==255){
        iceQuarters[q*256+id]=ramp;
        const x=(q&1)*8,y=(q>>1)*8,cell=Buffer.alloc(64);
        for(let j=0;j<8;j++)p.copy(cell,j*8,(y+j)*16+x,(y+j)*16+x+8);
        blit(looks[id].rendered,render(cell,8,8,displayPalette(ramp)),x,y);
      }
      if(sourceLooks)sourceLooks[id]={id,name,original,pal:sourcePal,p:sourcePixels};
    }
    names[name]=id;review.push({name,original,id});return id;
  }
  // Unplaced art can give up its LOOK slot without shifting any live ID.
  function reserveUnplaced(name){
    if(!area.reclaimLooks?.includes(name))return false;
    const slot=looks.length;reclaimed.push(slot);looks.push(null);
    excluded.push({name,formerLook:slot,reason:'Unused static look: no GML or generator placement references'});
    return true;
  }
  // Keep the precise indices of the common brown/gold, grey and accent art.
  // The first palette serves the local terrain; ordinary brown LOOKs move
  // to the remaining brown/gold ramp. The shared sprite colours are exact.
  const shadedWall=l=>{
    const cell=jungle&&wallShades[1]&&/^(bg(?:Cave|Extras|KaliBody))_(\d+)_(\d+)$/.exec(l.name);
    return cell?wallCell(cell[1],l.original,+cell[2],+cell[3],1):undefined;
  };
  for(const l of base.looks.filter(Boolean)){
    if(l.name==='blank'){add(l.name,l.original,0,l.p);continue;}
    if(l.name.startsWith('bg')&&!(l.name.startsWith('bgCave_')&&area.number<3)&&!area.backgrounds.some(n=>l.name.startsWith(n+'_')))continue;
    if(/Tile(?:_\d+)?$/.test(l.name))continue;
    if(reserveUnplaced(l.name))continue;
    if(ice&&l.name==='sBlock'){
      const original=src.sprite('sIceBlock');
      // Keep the push block's LOOK number separate from ordinary ice terrain.
      add(l.name,original,0,quantize(original,palettes[0],false,ICE_BLOCK),{distinct:true});continue;
    }
    if(temple&&l.name==='sBlock'){
      add(l.name,l.original,0,quantize(l.original,palettes[0],false,BLOCK));continue;
    }
    if(ice&&l.name==='sIceBlock'){
      add(l.name,l.original,0,quantize(l.original,palettes[0],false,ICE_BLOCK));continue;
    }
    if((area.number===2||area.number===3)&&/^s(?:Entrance|Exit)$/.test(l.name)){
      add(l.name,l.original,2,quantize(l.original,palettes[2],false,DOOR_INK));continue;
    }
    const item=itemTile(l.name,l.original,area.number,palettes);
    if(item){add(l.name,l.original,item.pal,item.p);continue;}
    const green=foliage(l.name,l.original,palettes,area.number);
    const pal=l.pal===0&&area.ramp.join(',')!==BG[0].join(',')?1:l.pal;
    const pixels=area.number===2&&l.name.startsWith('bgCave_')?quietDashes(l.p,3):shadedWall(l)??l.p;
    add(l.name,l.original,green?.pal??pal,green?.p??pixels);
  }
  for(const [name,id] of Object.entries(base.names))if(!Object.hasOwn(names,name)){
    const old=base.looks[id];if(old&&names[old.name]!==undefined)names[name]=names[old.name];
  }
  function phase(name,original,pal,p){
    pal=pal??choose(histogram([original],false),palettes,false);p=p??quantize(original,palettes[pal],false);
    ({palette:pal,pixels:p}=goldLook(name,original,pal,p,palettes,area));
    pal=propRow(name,pal,p);
    const grey=temple?templeGrey(name,original):undefined;
    if(grey){pal=TEMPLE_WALL_PALETTE;p=grey;}
    if(ice)({pal,p}=iceBackground(name,original,pal,p));
    const {bank,ids}=banks.add(p),id=forms.length;
    forms.push([...ids,pal<<6|bank]);formNames[name]=id;
    review.push({name,original,form:id,rendered:render(p,16,16,displayPalette(pal)),pal,bank});return id;
  }
  function grid(name,frames,preferred,map,first){
    const grids=[];
    for(const [i,im] of frames.entries()){
      const w=Math.ceil(im.w/16),h=Math.ceil(im.h/16),ids=[];
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const n=name+(i?'_'+i:'')+(w*h>1?'_'+x+'_'+y:'');
        const cell=crop(im,x*16,y*16,16,16),pal=preferred??choose(histogram([cell],false),palettes,false),p=i===0&&first?first:map?quantize(cell,palettes[pal],false,map):undefined;
        ids.push(i>0?phase(n,cell,pal,p):add(n,cell,pal,p));
      }
      if(i===0){names[name]=ids[0];grids.push({cols:w,rows:h,looks:ids});}else grids.push({cols:w,rows:h,forms:ids});
    }
    parts[name]=grids;return grids;
  }
  for(const name of area.backgrounds){
    const im=src.background(name),w=Math.floor(im.w/16),h=Math.floor(im.h/16),ids=[];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const n=`${name}_${x}_${y}`,cell=crop(im,x*16,y*16,16,16),wall=wallPicture(name);
      const green=foliage(n,cell,palettes,area.number);
      const pal=wall?wallInkPalette:name==='bgLadyXoc'?1:green?.pal??(/^bgCaveTop/.test(name)?0:undefined);
      let pixels=wall?wallCell(name,cell,x,y,area.number):green?.p;
      if(temple&&!wallShades[3]&&/^(?:bgTemple|bgExtrasTemple)$/.test(name))pixels=quietDashes(pixels,4,name==='bgTemple'?1:0);
      const id=names[n]??add(n,cell,pal,pixels,{distinct:wall&&/^bg(?:Trees|Statues)$/.test(name)});
      ids.push(id);

    }
    names[name]=ids[0];parts[name]=[{cols:w,rows:h,looks:ids}];
  }
  // Temple and boss use the supplied temple backdrop, which repeats every
  // two cells. Retain the generic cave aliases for the map renderer.
  if(area.number>=3)for(let y=0;y<4;y++)for(let x=0;x<4;x++)names[`bgCave_${x}_${y}`]=names[`bgTemple_${x%2}_${y%2}`];
  if(area.number>=3)names.bgCave=names.bgCave_0_0;
  function addTile(name){
    if(name==='sLadderOrange'){names[name]=names.sLadder;return;}
    if(name==='sTempleFake'){names[name]=names.sTemple;return;}
    const m=src.sprites.get(name);if(!m)throw Error('Unknown area tile '+name);
    if(names[name]!==undefined)return;
    if(reserveUnplaced(name))return;
    let frames=Array.from({length:m.n},(_,i)=>src.sprite(name,i));
    // Water top is a still source image. Shift the existing strip horizontally
    // for an optional low-cost animation; the original static frame is first.
    if(name==='sWaterTop'&&frames.length===1){const im=frames[0];for(let phase=1;phase<4;phase++){
      const next=image(im.w,im.h);for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
        const from=(y*im.w+((x+(y<8?phase*4:0))%im.w))*4;im.data.copy(next.data,(y*im.w+x)*4,from,from+4);
      }frames.push(next);
    }}
    // The 17th row of terrain caps is source padding or the first row of
    // the next tile. The generator places them on a 16-pixel grid.
    if(m.w===16&&m.h===17)frames=frames.map(im=>crop(im,0,0,16,16));
    let preferred=/^s(?:Lush|Dark|Ice|Temple|GTemple|Tree|Leaves|Vine|Water|Lava|GoldBlock|GoldDoor)/.test(name)?
      /Gold|GTemple/.test(name)?1:/Water/.test(name)?3:/Lava/.test(name)?3:terrainName.test(name)||/Tree|Leaves|Vine/.test(name)?0:undefined:undefined;
    let map;
    if(/^sLush(?:Gold(?:Big)?|Smooth)?$/.test(name)||name==='sTreeTrunk'){
      preferred=1;map={'261410':0,'63461d':1,'8e7c25':2,'632f1d':1,'401f13':1,'8e5925':2,'c8ae2c':3,'fff568':3,'ffffff':3,'c87a2c':2,'ff9519':2};
    }else if(area.number===1&&/^sLush(?:Up|Down|Bottom|Left|Right|Top)/.test(name)){
      preferred=0;map={'261410':0,'63461d':1,'8e7c25':1,'c8ae2c':1,'406618':2,'8dc63f':3,'182808':0,'422e13':1,'8e5925':1};
    }else if(plainBrick(name)){
      preferred=area.number>=3?0:2;map={'261410':0,'272018':0,'493c2f':1,'70674e':2,ad9b68:3};
      if(temple||olmec)map=TEMPLE_STONE_INKS;
    }
    else if(area.number===2&&/^sMoai/.test(name)){
      // The face and the chamber are made of the same blue stone.
      preferred=0;map={'000000':0,'0b141e':0,'11323e':1,'115393':2,'1271d3':2};
    }else if(ice&&name==='sBarrier'){
      preferred=3;map={c000c0:1,e34df4:1,ffc0ff:3};
    }else if(area.number===2&&/^sAlien(?:Top|Floor|Front[23]?)$/.test(name)){
      // Neutral metal shares the grey row. Its brown ink is for other props.
      preferred=2;map={'000000':0,'202020':0,'212121':0,'404040':2,'595959':2,'808080':2,
        a7a7a7:3,c0c0c0:3,dadada:3,ffffff:3,'100d25':0,'211c51':0,'3b366b':2};
    }else if(area.number===3&&name==='sGoldDoor'){
      // Reuse the temple's charcoal and grey for the frame, cream for the plate.
      preferred=0;map={'000000':0,'070c10':0,'151e28':0,'2c1613':0,'34465b':2,'47617e':2,
        c87a2c:1,ff9519:3,fcff21:3,ffffff:3};
    }else if(area.number>=3&&/^sLava(?:Top)?$/.test(name)){
      // Olmec uses the Temple wall's navy in place of the amber.
      preferred=3;map={ff4200:2,ff9519:temple?1:2,fcff21:3};
    }else if(area.number===3&&/^sLush(?:Up2?|Down)$/.test(name)){
      // These are blades of grass on Lush stone, even in the Temple.
      preferred=1;map={'000000':0,'182808':0,'261410':0,'406618':0,'8dc63f':3,
        '422e13':1,'63461d':1,'8e5925':2,'8e7c25':2,c8ae2c:2};
    }else if(/^sWater/.test(name)){preferred=3;map={'0f1c1c':1,'0b1515':0,'234343':1,'396c6c':3};}
    const green=foliage(name,frames[0],palettes,area.number,preferred);
    if(green){
      preferred=green.pal??preferred;
      map={...map,...green.map};
    }
    const grids=grid(name,frames,preferred,map,green?.p);
    if(frames.length>1)timings[name]={rate:name==='sLavaTop'?0.4:name==='sWaterTop'?0.25:0.5,source:name==='sLavaTop'?'oLava.gml:8':name==='sWaterTop'?'static source plus horizontal strip phase, optional estimate':'representative rate, verify against object state',estimated:name!=='sLavaTop',format:'Frame index into look-parts.json; first frame uses LOOK IDs, later frames use form IDs in look-forms.bin.',steps:stepsFor(frames.length,{rate:name==='sLavaTop'?0.4:name==='sWaterTop'?0.25:0.5,loop:true})};
  }
  for(const name of new Set(area.tiles.split(/\s+/)))addTile(name);
  // scrInitLevel 237–239 falls back to the ordinary extras in the later
  // areas too. Append them after the existing LOOKs to preserve the ABI;
  // ice uses reclaimed editor slots before extending the table.
  if(area.number>=2){
    const extras=src.background('bgExtras'),ids=[];
    const calm={'000000':0,'070c10':0,'10171f':0,'151e28':1,'1b2634':1};
    for(let y=0;y<extras.h/16;y++)for(let x=0;x<extras.w/16;x++){
      const cell=crop(extras,x*16,y*16,16,16),name=`bgExtras_${x}_${y}`;
      ids.push(add(name,cell,wallInkPalette,wallCell('bgExtras',cell,x,y,area.number),{reclaim:true}));
    }
    names.bgExtras=ids[0];parts.bgExtras=[{cols:4,rows:2,looks:ids}];
    // Temple room generation can use the jungle's grassy ledges as well.
    if(area.number===3){
      const top=src.background('bgCaveTop2'),ids=[];
      for(let x=0;x<top.w/16;x++){
        const cell=crop(top,x*16,0,16,16);
        const name=`bgCaveTop2_${x}_0`, green=foliage(name,cell,palettes,area.number);
        ids.push(add(name,cell,green.pal,green.p,{reclaim:true}));
      }
      names.bgCaveTop2=ids[0];parts.bgCaveTop2=[{cols:ids.length,rows:1,looks:ids}];
    }
    if(area.number===2){
      // The source fade is an alpha mask over the cave picture. Bake one
      // quiet ice backdrop cell underneath it; the opaque bottom is black.
      const fade=crop(src.background('bgCave'),0,0,16,16);
      blit(fade,src.sprite('sBlackFadeUp'),0,0);
      const fadeId=add('sBlackFadeUp',fade,0,quantize(fade,palettes[0],false,calm),{reclaim:true});
      const black=src.sprite('sBlack'),blackId=add('sBlack',black,0,Buffer.alloc(256),{reclaim:true,distinct:true});
      parts.sBlackFadeUp=[{cols:1,rows:1,looks:[fadeId]}];parts.sBlack=[{cols:1,rows:1,looks:[blackId]}];
      // The intact frozen figure is a background tile. Reuse the unused
      // Ice Caves vine-tip slot and keep the ordinary ice ramp.
      const frozen=src.sprite('sIceCaveman');
      const ice={'000000':0,'002681':1,'003471':1,'0059a1':2,'0072bc':2,
        '5bb5ee':3,'68adec':3,'6dc6f2':3,'6dcff6':3,ffffff:3};
      add('sFrozenIce',frozen,0,quantize(frozen,palettes[0],false,ice),{reclaim:true});
      // Frame zero is identical to the resting spring. The eight frames
      // that move use Ice Caves LOOK slots left by unplaced water tiles.
      for(let i=1;i<src.sprites.get('sSpringTrapSprung').n;i++){
        const spring=src.sprite('sSpringTrapSprung',i);
        add('sSpringFrame'+i,spring,2,quantize(spring,palettes[2],false,{
          '0b141e':0,'11323e':0,'115393':2,'1271d3':2,
          '202020':0,'404040':2,'808080':3,c0c0c0:3,
        }),{reclaim:true,distinct:true});
      }
    }
    if(reclaimed.length)throw Error('Unused reserved LOOKs in '+area.terrain);
  }
  // Level 16 can inherit the City of Gold. Add its walls after the generic
  // extras so every existing LOOK and its CHR tile positions stay stable.
  for(const name of area.appendTiles?.split(/\s+/)??[])addTile(name);
  for(const [name,id] of Object.entries(names))if(name.startsWith('s'))names[name.slice(1)]=id;
  if(area.goldEarth!==undefined)palettes[1]=goldPalette;
  // Keep the existing tile masks. Only the final Jungle BG3 ink changes.
  if(jungle||olmec)palettes[3]=TEAL_ROW;
  if(ice)palettes[0]=ICE_FACE_RAMP;
  const city=temple?cityArt(src,{looks,names,bins,banks}):null;
  if(temple)palettes[0]=area.stone;
  if(olmec){palettes[0]=OLMEC_STONE;palettes[AWAKE_ROW]=AWAKE_GOLD;}
  return {looks,names,bins,chr:banks.bytes(),banks,palettes,parts,timings,forms,formNames,review,city,excluded,sourceLooks,iceQuarters,wallPalette:ice?1:wallPalette};
}

function readSpriteRates(src,names){
  const found=new Map();for(const f of fs.readdirSync(path.join(src.root,'objects')).sort()){
    if(!f.endsWith('.gml'))continue;
    const lines=fs.readFileSync(path.join(src.root,'objects',f),'utf8').split(/\r?\n/),sprites=new Set(),rates=[];
    for(const [i,line] of lines.entries()){
      for(const m of line.matchAll(/\b(s[A-Z]\w*)\b/g))if(names.has(m[1]))sprites.add(m[1]);
      const m=/image_speed\s*=\s*(\d+(?:\.\d+)?)/.exec(line);if(m)rates.push({rate:Number(m[1]),source:`objects/${f}:${i+1}`});
    }
    for(const name of sprites){if(!found.has(name))found.set(name,[]);found.get(name).push(...rates);}
  }return found;
}

function hues(im,top=0,bottom=im.h){
  let red=0,green=0;for(let y=top;y<bottom;y++)for(let x=0;x<im.w;x++){
    const i=(y*im.w+x)*4,[r,g,b,a]=im.data.subarray(i,i+4);if(a<128)continue;
    if(r>48&&r>1.5*g&&r>1.5*b)red++;if(g>40&&g>1.4*r&&g>1.2*b)green++;
  }return {red,green};
}
function piecePalette(im,pal){
  const {red,green}=hues(im);if(red>=6&&red>green*2)return 3;if(green>=6&&green>red*2)return 1;return pal;
}
// A top/bottom boundary can use two 8x16 pieces per row without overlapping
// their OAM scanline ranges: align the top section down to the boundary, the
// lower section up from it. This preserves a red head and green stem even
// on a 16px-tall actor. The blank half of a piece remains transparent.
function sectionParts(im,ox,oy,start,end,pal,alignEnd){
  const parts=[];let L=im.w,R=-1;
  for(let y=start;y<end;y++)for(let x=0;x<im.w;x++)if(im.data[(y*im.w+x)*4+3]>=128){L=Math.min(L,x);R=Math.max(R,x);}
  if(R<L)return parts;
  const first=alignEnd?end-16*Math.ceil((end-start)/16):start;
  for(let y=first;y<end;y+=16)for(let x=L;x<=R;x+=8){
    const original=image(8,16);
    for(let Y=0;Y<16;Y++)for(let X=0;X<8;X++){
      const sy=y+Y,sx=x+X;if(sy<start||sy>=end||sx>=im.w)continue;
      const at=(sy*im.w+sx)*4;im.data.copy(original.data,(Y*8+X)*4,at,at+4);
    }
    if(!original.data.some((v,i)=>i%4===3&&v>=128))continue;
    parts.push({dx:x-ox,dy:y-oy,original,pal:piecePalette(original,pal)});
  }return parts;
}
const KING_ICE={'001035':1,'002681':1,'0059a1':2,'68adec':2,'9ddaf7':3,ffffff:3};
const TOMB_SHADOW={'000000':1,'202020':1,'261410':1,'404040':2};
const HAWK_INK={'000000':1,'261410':1,'400000':1,'632f1d':1,'800000':1,'808080':2,'8e5925':2,ca0000:1,e3a688:3,ff4040:2,ffd8b5:3,ffffff:3};
const WAVE_INK={'800080':1,c000c0:2,ff40ff:2,ff80ff:2,ffc0ff:2};
const isColoured=im=>im.data.some((v,i)=>i%4===0&&im.data[i+3]>=128&&v!==im.data[i+1]);

function eyeInk(data,at){
  if(data[at+3]<128)return 0;
  const grey=data[at];
  if(data[at+1]!==grey||data[at+2]!==grey)return 0;
  return grey===255?3:grey===192?2:0;
}

function alienEye(original,ox,oy){
  let left=original.w,right=-1,top=original.h,bottom=-1;
  const marked=[];
  for(let y=0;y<original.h;y++)for(let x=0;x<original.w;x++){
    const colour=eyeInk(original.data,(y*original.w+x)*4);
    if(!colour)continue;
    marked.push({x,y,colour});
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(!marked.length)return null;
  if(right-left>=8||bottom-top>=16)throw Error('Alien Boss eye exceeds one sprite');
  const pixels=Buffer.alloc(128);
  for(const {x,y,colour} of marked)pixels[(y-top)*8+x-left]=colour;
  return {dx:left-ox,dy:top-oy,pixels};
}

// The two inks that LEVEL_SHADE of game-fade.fth puts in the palette of a graveyard.
const ZOMBIE_INKS=[0x1C,0x06];
// A zombie is two layers: its teal skin is one sprite wide and lies on red clothes
// and pale cloth. Black stays open. The few teal pixels beside that column (the
// stretched hand and a foot) are pale, so that a line has three pieces, not four.
const ZOMBIE_HEAD=9;
function zombieLayers(original,ox,oy){
  const {w,h,data}=original,skin=[],cloth=Buffer.alloc(w*h);
  for(let i=0;i<w*h;i++){
    if(data[i*4+3]<128)continue;
    const [r,g,b]=data.subarray(i*4,i*4+3);
    if(r<24&&g<24&&b<24)continue;
    if(r>150&&g>90)cloth[i]=3;else if(g>r)skin.push(i);else cloth[i]=1;
  }
  const inside=(i,left)=>i%w>=left&&i%w<left+8;
  let left=0,most=-1;
  for(let x=0;x<=w-8;x++){const n=skin.filter(i=>inside(i,x)).length;if(n>most){most=n;left=x;}}
  const teal=Buffer.alloc(w*h);
  for(const i of skin)if(inside(i,left))teal[i]=1;else if(i>=ZOMBIE_HEAD*w)cloth[i]=3;
  const layer=(mask,pal,x0,x1)=>{
    const pieces=[];
    for(let x=x0;x<x1;x+=8){
      const p=Buffer.alloc(128);
      for(let y=0;y<16;y++)for(let c=0;c<8&&x+c<w;c++)p[y*8+c]=mask[y*w+x+c];
      if(p.some(Boolean))pieces.push({dx:x-ox,dy:-oy,pal,pixels:p});
    }
    return pieces;
  };
  return [...layer(teal,1,left,left+8),...layer(cloth,3,0,w)];
}

function colourPieces(original,ox,oy,pal,group,global,spritePalettes,area){
  if(group==='area-Zombie'){
    const p=Buffer.alloc(original.w*original.h),rendered=image(original.w,original.h);
    const colours=spritePalettes.map((row,i)=>i===1?[row[0],ZOMBIE_INKS[0],row[2],row[3]]:i===3?[row[0],ZOMBIE_INKS[1],row[2],row[3]]:row);
    const parts=zombieLayers(original,ox,oy).map(t=>{
      const c=canonical(t.pixels);global.set(c.key,c.data);
      for(let i=0;i<128;i++)if(t.pixels[i]){const X=t.dx+ox+(i&7);p[(i>>3)*original.w+X]=t.pixels[i];}
      blit(rendered,render(t.pixels,8,16,colours[t.pal],true),t.dx+ox,t.dy+oy);
      return {dx:t.dx,dy:t.dy,key:c.key,attr:t.pal|c.flip};
    });
    const top=Math.min(0,-oy),lines=Array.from({length:16},()=>parts.length);
    return {original,p,parts,rendered,top,lines,max:parts.length};
  }
  const fireMap=/^area-Magma/.test(group)?{'bf3000':1,'ff4200':2,'ff9519':2,'fcff21':3,'fff568':3,'ffffff':3}:undefined;
  let inks=group==='area-Piranha'?PIRANHA_GREY:fireMap;
  if(area===2&&group==='area-YetiKing')inks=KING_ICE;
  if(area===3&&group==='area-TombLord')inks=TOMB_SHADOW;
  if(area===3&&group==='area-Hawk')inks=HAWK_INK;
  if(area===3&&group==='area-Psychic'&&pal===1)inks=WAVE_INK;
  let pieces,cut=0;
  const whole=hues(original);
  if(group==='area-UFO'){
    // Steel and a pale dome in every frame; only the exhaust is red and only
    // the beam green, from their first row down. The pilot's green in the dome
    // does not count: a palette for each half would flicker with the animation.
    const lit=[...Array(original.h).keys()].slice(8).find(y=>{const h=hues(original,y,y+1);return h.red>=2||y>=10&&h.green>=4;})??original.h;
    const below=hues(original,lit),part=(from,to,pal,up)=>sectionParts(original,ox,oy,from,to,pal,up).map(p=>({...p,pal}));
    pieces=lit<original.h&&below.red+below.green>=6?[...part(0,lit,2,true),...part(lit,original.h,below.red>below.green?3:1,false)]:part(0,original.h,2,false);
  }
  if(!pieces&&whole.red>=8&&whole.green>=8){
    let best=0;
    for(let y=1;y<original.h;y++){
      const upper=hues(original,0,y),lower=hues(original,y),redAbove=upper.red>2*upper.green&&lower.green>2*lower.red,greenAbove=upper.green>2*upper.red&&lower.red>2*lower.green;
      if(!redAbove&&!greenAbove)continue;
      const hits=redAbove?upper.red+lower.green:upper.green+lower.red;
      if(hits>best){best=hits;cut=y;}
    }
    if(cut&&best>0.8*(whole.red+whole.green)){
      const u=hues(original,0,cut),l=hues(original,cut);
      pieces=[...sectionParts(original,ox,oy,0,cut,u.red>u.green?3:1,true),...sectionParts(original,ox,oy,cut,original.h,l.red>l.green?3:1,false)];
    }
  }
  if(!pieces){
    const shape=quantize(original,spritePalettes[pal],true);
    pieces=split(shape,original.w,original.h,ox,oy).map(t=>{
      const part=crop(original,t.dx+ox,t.dy+oy,8,16);
      return {dx:t.dx,dy:t.dy,original:part,pal:original.w>16||original.h>16||group==='area-ManTrap'?piecePalette(part,pal):pal};
    });
  }
  const eye=area===2&&group==='area-AlienBoss'?alienEye(original,ox,oy):null;
  const p=Buffer.alloc(original.w*original.h),rendered=image(original.w,original.h);
  const parts=pieces.map(t=>{
    const piecePal=fireMap?pal:t.pal;
    const sub=quantize(t.original,spritePalettes[piecePal],true,inks);
    if(eye)for(let i=0;i<sub.length;i++)if(eyeInk(t.original.data,i*4))sub[i]=0;
    const c=canonical(sub);global.set(c.key,c.data);
    for(let y=0;y<16;y++)for(let x=0;x<8;x++)if(sub[y*8+x]){
      const X=t.dx+ox+x,Y=t.dy+oy+y;if(X>=0&&Y>=0&&X<original.w&&Y<original.h)p[Y*original.w+X]=sub[y*8+x];
    }
    blit(rendered,render(sub,8,16,spritePalettes[piecePal],true),t.dx+ox,t.dy+oy);
    return {dx:t.dx,dy:t.dy,key:c.key,attr:piecePal|c.flip};
  });
  if(eye){
    const c=canonical(eye.pixels);global.set(c.key,c.data);
    parts.unshift({dx:eye.dx,dy:eye.dy,key:c.key,attr:2|c.flip});
    for(let i=0;i<eye.pixels.length;i++)if(eye.pixels[i])p[(eye.dy+oy+(i>>3))*original.w+eye.dx+ox+(i&7)]=eye.pixels[i];
    blit(rendered,render(eye.pixels,8,16,spritePalettes[2],true),eye.dx+ox,eye.dy+oy);
  }
  const top=Math.min(0,...parts.map(t=>t.dy)),bottom=Math.max(0,...parts.map(t=>t.dy+16)),lines=Array.from({length:bottom-top},(_,i)=>parts.filter(t=>top+i>=t.dy&&top+i<t.dy+16).length),max=Math.max(0,...lines);
  return {original,p,parts,rendered,top,lines,max};
}
function bossCommon(base){
  const absent=new Set(['scarab','shopkeeper','damsel','giantSpiderHang','ghost','boulder']);
  // Olmec never uses the editor-only open props or the tally's gold art.
  const props=new Set(['sCrateOpen','sLockedChestOpen','sGoldBarDraw','sGoldBarsDraw','sGiantTikiHead','sKaliHead1','sKaliHead2','sKaliHead3','sGTHHole','sScarabDisp','sGiantSpiderDisp']);
  const animations=base.animations.filter(a=>!absent.has(a.group)&&!props.has(a.name)&&(a.group!=='skeleton'||['sSkull','sBone','sBonesLeft'].includes(a.name)));
  const names=new Set(animations.map(a=>a.name)),keys=new Set(animations.flatMap(a=>a.frames.flatMap(f=>f.parts.map(p=>p.key))));
  return {...base,animations,global:new Map([...base.global].filter(([k])=>keys.has(k))),meta:Object.fromEntries(Object.entries(base.meta).filter(([n])=>names.has(n)))};
}
// Falling platforms, loose ice blocks and smash traps move, so they are sprites. Pictures that these areas never show give them their places,
// so that the numbers of the frames stay those of the mines: the push block and the giant tiki head.
const ICE_SOLIDS={sGiantTikiHead:['sDarkFall',{'0b141e':1,'11323e':1,'115393':2,'1271d3':2}]};
const STONE={'000000':1,'272018':1,'261410':1,'493c2f':2,'70674e':2,'808080':2,ad9b68:3,ffffff:3,'404040':1,897158:3,c0c0c0:3,c00000:2,ff9519:3,fcff21:3},TEMPLE_SOLIDS={sGiantTikiHead:['sSmashTrap',STONE],sGTHHole:['sSmashTrapLit',STONE],sBoulderRotateR:[['sCeilingTrap'],['sDoor',16],['sDoor',0],['sCeilingTrapS',,2]]};
{const [ceiling,low,up,half]=TEMPLE_SOLIDS.sBoulderRotateR;Object.assign(TEMPLE_SOLIDS,{sBoulder:[ceiling],sBoulderRotateL:[half,up,low,ceiling]});}    // the same numbers    // smash traps under way; the ceiling, the lower and the upper half of a door, the ceiling with its teeth half out
function movingSolids(src,animations,global,palettes,solids){
  return animations.map(a=>{
    const list=solids[a.name];if(!list)return a;
    const frames=(typeof list[0]==='string'?[list]:list).map((l,i)=>{const [name,ink,shot=0]=l;             // ink: its colours, or, for one of several pictures, the first of 16 rows of a taller one
      const {w,h}=a.frames[i].original,full=src.sprite(name,shot),from=full.h>16?crop(full,0,ink,16,16):full,original=image(w,h);blit(original,from,a.ox,a.oy);
      const p=quantize(original,palettes[2],true,typeof ink==='object'?ink:STONE),parts=split(p,w,h,a.ox,a.oy).map(t=>{const c=canonical(t.p);global.set(c.key,c.data);return {dx:t.dx,dy:t.dy,key:c.key,attr:2|c.flip};});
      const top=Math.min(0,...parts.map(t=>t.dy)),bottom=Math.max(0,...parts.map(t=>t.dy+16)),lines=Array.from({length:bottom-top},(_,j)=>parts.filter(t=>top+j>=t.dy&&top+j<t.dy+16).length);
      return {original,p,rendered:render(p,w,h,palettes[2],true),parts,lines,top,max:Math.max(0,...lines),replaced:name};
    });
    return {...a,frames:[...frames,...a.frames.slice(frames.length)]};
  });
}
// Keep the common frame numbers. Only the Temple's window tiles need a
// substitute for medium green now that its sprite palette holds purple.
function templeGreen(a,f,global){
  if(a.pal!==1||f.parts.some(t=>(t.attr&3)!==1)||!f.p.includes(2))return f;
  const {w,h}=f.original;
  const p=f.p.map((ink,i)=>ink===2?((i%w+Math.floor(i/w))&1?1:3):ink);
  const parts=f.parts.map(({dx,dy})=>{
    const pixels=Buffer.alloc(128).map((_,i)=>{
      const x=dx+a.ox+(i&7),y=dy+a.oy+(i>>3);
      return x>=0&&x<w&&y>=0&&y<h?p[y*w+x]:0;
    });
    const c=canonical(pixels);global.set(c.key,c.data);
    return {dx,dy,key:c.key,attr:1|c.flip};
  });
  return {...f,p,parts,legacyPixels:f.p,legacyParts:f.parts,rendered:render(p,w,h,TEMPLE_SPR[1],true)};
}
function areaSprites(src,base,area){
  const spritePalettes=area.number===2?ICE_SPR:area.number===3?TEMPLE_SPR:area.number===4?
    [SPR[0],SPR[1],[...SPR[2].slice(0,3),0x30],SPR[3]]:SPR;
  const global=new Map(base.global);
  const common=base.animations.map(a=>{
    if(area.number===3&&a.pal===1)return {...a,frames:a.frames.map(f=>templeGreen(a,f,global))};
    if((area.number===2||area.number===3)&&a.pal===2&&a.group!=='heroHead'&&a.name!=='sBlock')
      return {...a,frames:a.frames.map(f=>({...f,rendered:render(f.p,f.original.w,f.original.h,spritePalettes[2],true)}))};
    return a;
  });
  // In the Temple a damsel can share a room with Hawkmen and two independently
  // animated Tomb Lords. Keep her resting pictures out of the lendable windows.
  const fixedFirst=area.number===3?['sDamselLeft','sDamselHoldL']:undefined;
  // The Temple's green shade reductions use a few more fixed pairs. These
  // two loose pickups can use the stream; shop goods still use the tile map.
  const streamRest=area.number===3?['sBombBox','sCape']:undefined;
  const extra=[],types=new Map(),usedTypes=new Set(Object.values(base.meta).map(m=>m.type));
  const selected=src.index.sprites.filter(m=>area.sprites.test(m.name)&&!base.meta[m.name]),rates=readSpriteRates(src,new Set(selected.map(m=>m.name))),composites={};
  let next=160;
  const groups=new Map();
  const family=n=>/^s(FireFrog|Frog|Monkey|ManTrap|Piranha|DeadFish|Jaws|MegaMouth|Zombie|Vampire|Ankh|TikiTorch|YetiKing|Yeti|UFO|AlienBoss|Alien|Laser|Psychic|Barrier|Hawk|TombLord|MagmaMan|Magma|OlmecDebris|Spears|LavaSpray)/.exec(n)?.[1]??'effect';
  function gather(m,name,originals,ox,oy){
    const familyName=family(m.name),group='area-'+familyName;
    const pal=m.name==='sOlmecJewel'?3:/Frog|Monkey|Worship/.test(familyName)?/Frog/.test(familyName)&&familyName!=='FireFrog'?1:familyName==='FireFrog'?3:0:/ManTrap|Hawk/.test(familyName)?3:/Alien|Laser/.test(familyName)?1:/Magma/.test(familyName)?0:/Lava|FireFrog/.test(familyName)?3:/Piranha|Yeti|Vampire|Zombie|Psychic|Spears/.test(familyName)?2:choose(histogram(originals,true),spritePalettes,true);
    const wave=area.number===3&&m.name==='sPsychicWaveP';
    const frames=originals.map(original=>{
      // White frames still use the bandage row. Colour frames use the purple
      // ink without adding any pieces or changing how long a frame lasts.
      const palette=wave&&isColoured(original)?1:pal;
      const f=colourPieces(original,ox,oy,palette,group,global,spritePalettes,area.number);
      if(original.w<=16&&f.max>(familyName==='Zombie'?3:2))throw Error('Small creature exceeds 2 OAM pieces on a line: '+name);
      return f;
    });
    const candidates=rates.get(m.name)??[],nonzero=candidates.filter(r=>r.rate>0),distinct=new Set(nonzero.map(r=>r.rate)),fallback=area.rates.find(([pattern])=>pattern.test(m.name)),rate=originals.length===1?0:nonzero[0]?.rate??fallback?.[1]??0.5;
    const rule={name:'default',rate,loop:rate>0,source:originals.length===1?'Static supplied source image':nonzero[0]?.source??'Representative frame rate; source has no explicit numeric assignment',estimated:originals.length>1&&distinct.size!==1};
    const timing=[{...rule,steps:stepsFor(originals.length,rule)}];
    const a={name,group,pal,frames,ox,oy,timing,duration:timing[0].steps[0][1],loop:rule.loop};
    if(!groups.has(group)){
      const objectName=familyName[0].toLowerCase()+familyName.slice(1),id=THING[objectName];
      if(id!==undefined&&!usedTypes.has(id)){groups.set(group,id);usedTypes.add(id);}
      else {while(usedTypes.has(next))next++;if(next>255)throw Error('Area sprite types overflow');groups.set(group,next);usedTypes.add(next++);}
    }
    types.set(name,groups.get(group));
    return a;
  }
  for(const m of selected){
    const originals=Array.from({length:m.n},(_,i)=>src.sprite(m.name,i));
    // Large source effects are split into separately placeable hardware
    // sections when more than 32 pairs could be required in one picture.
    const slices=m.w>64||m.h>64;
    if(!slices){extra.push(gather(m,m.name,originals,m.ox,m.oy));continue;}
    const list=[];for(let y=0;y<m.h;y+=64)for(let x=0;x<m.w;x+=32){
      const w=Math.min(32,m.w-x),h=Math.min(64,m.h-y),name=`${m.name}_part_${x/32}_${y/64}`;
      extra.push(gather(m,name,originals.map(im=>crop(im,x,y,w,h)),0,0));list.push({sprite:name,dx:x-m.ox,dy:y-m.oy});
    }composites[m.name]={origin:[m.ox,m.oy],parts:list};
  }
  if(area.number===1){
    const {bonePictures,flamePictures}=require('./jungle-pictures');
    const bone=src.sprites.get('sFishBone');
    extra.push(gather(bone,'sFishBoneTilt',bonePictures(src.sprite('sFishBone')),bone.ox,bone.oy));
    extra.push(gather({name:'sFireFrog'},'sFrogFlameTrail',flamePictures(src),4,4));
  }
  if(area.number===4){const a=jewel(src);extra.push(gather({name:a.name},a.name,[a.picture],0,0));}
  const extraPages=pack({animations:extra}),pageData=extraPages.map((p,i)=>{
    const actionMap=new Map(p.animations.map(a=>[a.name,[...types.keys()].filter(n=>types.get(n)===types.get(a.name)).indexOf(a.name)]));
    return encodePage(p,global,types,actionMap,base.pages.length+i);
  });
  const pages=[...base.pages,...pageData],meta=Object.assign({},base.meta,...pageData.map(p=>p.meta));
  for(const a of extra)if(a.frames.some(f=>f.parts.some(p=>(p.attr&3)!==a.pal)))meta[a.name].piecePalettes=a.frames.map(f=>f.parts.map(p=>p.attr&3));
  return {fixedFirst,streamRest,animations:[...area.number===2||area.number===3?movingSolids(src,common,global,spritePalettes,area.number===2?ICE_SOLIDS:TEMPLE_SOLIDS):common,...extra],global,pages,meta,palettes:spritePalettes,extra,composites,types:Object.fromEntries(groups)};
}

// Frame-local packing for areas. Keep complete animations co-resident when
// possible, then pack whole pictures in the smallest additional banks.
function compactBanks(sp,fixedKeys,stayTogether=[],others=[]){
  const banks=[],refs=new Map();
  function insert(keys){
    let best,score=33;for(const b of banks){const missing=[...keys].filter(k=>!b.map.has(k)).length;if(b.keys.length+missing<=32&&missing<score){best=b;score=missing;}}
    if(!best){best={id:banks.length,keys:[],map:new Map(),role:'area stream'};banks.push(best);}
    for(const k of keys)if(!best.map.has(k)){best.map.set(k,best.keys.length);best.keys.push(k);}
    if(best.keys.length>32)throw Error('Area frame exceeds one 1KB window');return best;
  }
  function place(group){
    const together=sp.animations.filter(a=>group.includes(a.name)).flatMap(a=>a.frames.filter(f=>!fixedKeys||!isFixedFrame(a,f,fixedKeys)));
    if(!together.length)return;
    const keys=new Set(together.flatMap(f=>f.parts.map(p=>p.key)));
    if(keys.size>32)throw Error('Resident sprites exceed one CHR window: '+group.join(', '));
    const bank=insert(keys);
    for(const f of together)refs.set(f,bank);
  }
  place(stayTogether);
  for(const bundle of heroBundles(sp)){
    const bank=insert(new Set(bundle.flatMap(f=>f.parts.map(p=>p.key))));
    for(const f of bundle)refs.set(f,bank);
  }
  place(others);           // after the heroes, whose windows all begin with the same tile of eyes
  for(const a of sp.animations){
    const moving=a.frames.filter(f=>!refs.has(f)&&(!fixedKeys||!isFixedFrame(a,f,fixedKeys)));
    if(!moving.length)continue;
    const keys=new Set(moving.flatMap(f=>f.parts.map(p=>p.key)));
    if(keys.size<=32){const b=insert(keys);for(const f of moving)refs.set(f,b);}
    else for(const f of moving)refs.set(f,insert(new Set(f.parts.map(p=>p.key))));
  }
  const bytes=Buffer.alloc(banks.length*1024),frames={},alternates={};
  for(const b of banks)for(const [i,k] of b.keys.entries()){const p=sp.global.get(k),at=b.id*1024+i*32;planar(p.subarray(0,64)).copy(bytes,at);planar(p.subarray(64)).copy(bytes,at+16);}
  for(const a of sp.animations){frames[a.name]=a.frames.map(f=>{const b=refs.get(f);return b?f.parts.map(t=>[t.dy,b.id,b.map.get(t.key),t.attr,t.dx]):[];});alternates[a.name]=a.frames.map(f=>refs.has(f)?banks.filter(b=>b!==refs.get(f)&&f.parts.every(t=>b.map.has(t.key))).map(b=>({bank:b.id,pairs:f.parts.map(t=>b.map.get(t.key))})):[]);}
  return {bytes,frames,alternates,damselEyePairs:banks.map(b=>b.map.get(damselEyeKey)??null),banks:banks.map(b=>({id:b.id,role:b.role,pairs:b.keys.length}))};
}

function areaHud(src,ramp){
  const h=hud(src),icons=JSON.parse(JSON.stringify(h.icons)),used=new Set([...Array.from({length:64},(_,i)=>i+32),...Object.values(icons).flatMap(i=>i.tiles)]);
  if(ramp.join(',')!==BG[0].join(','))for(const icon of Object.values(icons))if(icon.palette===0)icon.palette=1;
  for(const name of ['sAnkhIcon','sCrownIcon','sCrystalSkullIco','sAlienBossDisp','sYetiKingDisp'])if(src.sprites.has(name)&&src.sprites.get(name).w===16&&src.sprites.get(name).h===16){
    let at=0;while(at<253&&[0,1,2,3].some(i=>used.has(at+i)))at++;if(at>252)break;
    const hudPalettes=[ramp,...BG.slice(1)];
    const im=src.sprite(name),pal=choose(histogram([im],false),hudPalettes,false),p=quantize(im,hudPalettes[pal],false),tiles=[at,at+1,at+2,at+3];
    for(let q=0;q<4;q++){const t=Buffer.alloc(64);for(let y=0;y<8;y++)p.copy(t,y*8,((q>>1)*8+y)*16+(q%2)*8,((q>>1)*8+y)*16+(q%2)*8+8);planar(t).copy(h.chr,tiles[q]*16);used.add(tiles[q]);}
    icons[name]={tiles,palette:pal,source:name,frame:0};
  }return {...h,icons};
}

function areaRest(src,sp,area){
  const table=Buffer.alloc(512,255),entries=[];
  for(const t of things){
    if(!t.object||t.category==='creature'||t.name==='sign')continue;
    const file=path.join(src.root,'objects',t.object+'.gml');if(!fs.existsSync(file))continue;
    const name=/^\/\/ sprite (\S+)/.exec(fs.readFileSync(file,'utf8'))?.[1],m=sp.meta[name];if(!m)continue;
    const {visibleBounds}=require('./art-rest'),b=visibleBounds(src,name,t.dx,t.dy),crosses=b[0]<0||b[1]<0||b[2]>=16||b[3]>=16;
    const jungleSprite=area===1&&/^s(?:Sapphire(?:Big)?|JetpackRight|Teleporter)$/.test(name);
    if(!crosses&&!jungleSprite&&!/Skull|Idol/.test(name)&&!(area!==1&&/^sEmerald/.test(name)))continue;
    table[t.id]=m.page;table[256+t.id]=m.frames[0];entries.push({type:t.id,name:t.name,sprite:name,offset:[t.dx,t.dy],origin:m.origin,bounds:b,page:m.page,frame:m.frames[0]});
  }return {table,entries,rule:area===1?'Jungle sapphires, jetpacks and teleporters use OAM, as do objects that cross a cell or share it. $FF page means no mandatory sprite.':'Geometry crossing a cell, emerald hue or skull/idol sharing requires OAM. $FF page means no mandatory sprite; use OAM when overlapping another look.'};
}

function roomReviews(src,bg,sp,rest,areaName,out){
  let html='<h3>Room comparisons · source left, NES right</h3>';
  function save(name,original,nes,caption){const pair=image(original.w+nes.w,original.h);blit(pair,original,0,0);blit(pair,nes,original.w,0);write(out,name+'.png',encodePng(pair));html+=`<h4>${caption}</h4><div class="screens">${tag(original,1)}${tag(nes,1)}</div>`;}
  const genPath=path.join(__dirname,'../reference/gen-'+areaName+'.js');
  if(areaName==='jungle'&&fs.existsSync(genPath)){
    const {createGenerator,loadData}=require('../reference/gen'),gen=createGenerator(loadData(src.root,bg.names)),found={};
    for(let seed=1;seed<=1000&&Object.keys(found).length<3;seed++){
      const g=gen(seed,6,{noDarkLevel:true});
      if(g.flags.lake&&!g.flags.cemetery&&!found.lake)found.lake={g,seed};
      else if(g.flags.cemetery&&!g.flags.lake&&!found.graveyard)found.graveyard={g,seed};
      else if(!g.flags.lake&&!g.flags.cemetery&&!found.jungle)found.jungle={g,seed};
    }
    found.market={g:gen(1,6,{genBlackMarket:true,noDarkLevel:true}),seed:1};
    for(const name of ['jungle','graveyard','lake','market']){
      const {g,seed}=found[name]??{};if(!g)throw Error('No generated room for '+name);
      if(g.missingLooks.length)throw Error('Missing '+name+' LOOKs: '+g.missingLooks.join(', '));
      const target=name==='lake'?g.objects.find(o=>o.o==='oWaterSwim'&&o.sprite==='sWaterTop'):name==='graveyard'?g.objects.find(o=>/^oGrave/.test(o.o)&&o.y>=16):name==='market'?g.objects.find(o=>o.o==='oShopkeeper'):null;
      const hero=target?{x:target.x+8,y:target.y-8}:{x:g.start.col*16+8,y:g.start.row*16+8},scene=generatedScene(src,bg,sp,rest,g,hero);
      save(name+'-room',scene.original,scene.nes,`${name} · seed ${seed}, level 6`);
    }return html;
  }
  if((areaName==='ice'||areaName==='temple')&&fs.existsSync(genPath)){
    const {createGenerator,loadData}=require('../reference/gen'),gen=createGenerator(loadData(src.root,bg.names)),found={};
    const level=areaName==='ice'?10:14,need=areaName==='ice'?4:3;
    for(let seed=1;seed<=1000&&Object.keys(found).length<need;seed++){
      const g=gen(seed,level,{noDarkLevel:true,madeMoai:true});
      if(g.missingLooks.length)throw Error('Missing '+areaName+' LOOKs: '+g.missingLooks.join(', '));
      if(areaName==='ice'){
        if(!g.flags.alienCraft&&!g.flags.yetiLair&&!found.ice)found.ice={g,seed};
        if(g.flags.alienCraft&&!found['alien-ship'])found['alien-ship']={g,seed,target:g.objects.find(o=>o.o==='oAlienShip')};
        if(g.flags.yetiLair&&!found['yeti-lair'])found['yeti-lair']={g,seed,target:g.objects.find(o=>o.o==='oYetiKing')};
        const thin=g.objects.find(o=>o.o==='oThinIce');if(thin&&!found['thin-ice'])found['thin-ice']={g,seed,target:thin};
      }else{
        if(!g.flags.sacrificePit&&!found.temple)found.temple={g,seed};
        if(g.flags.sacrificePit&&!found['sacrifice-pit'])found['sacrifice-pit']={g,seed,target:g.objects.find(o=>o.o==='oSacAltarLeft')};
        if(!found['city-of-gold']){
          const gold=gen(seed,level,{cityOfGold:true,noDarkLevel:true});
          if(gold.missingLooks.length)throw Error('Missing City of Gold LOOKs: '+gold.missingLooks.join(', '));
          const head=gold.tiles.find(t=>t.bg==='bgLadyXoc');
          if(gold.flags.cityOfGold&&head)found['city-of-gold']={g:gold,seed,target:{x:head.x+32,y:head.y+32}};
        }
      }
    }
    const names=areaName==='ice'?['ice','thin-ice','alien-ship','yeti-lair']:['temple','sacrifice-pit','city-of-gold'];
    for(const name of names){
      const {g,seed,target}=found[name]??{};if(!g)throw Error('No generated room for '+name);
      const hero=target?{x:target.x+8,y:target.y-8}:{x:g.start.col*16+8,y:g.start.row*16+8};
      const scene=generatedScene(src,bg,sp,rest,g,hero);
      save(name+'-room',scene.original,scene.nes,`${name} · seed ${seed}, level ${level}`);
    }
    return html;
  }
  // The later-area generator may still be in progress. Preview source room
  // template cells with deterministic solid/empty decisions, not a live level.
  const script=areaName==='ice'?'scrRoomGen3':areaName==='temple'?'scrRoomGen4':'scrRoomGen5',readTemplates=n=>[...fs.readFileSync(path.join(src.root,'scripts',n+'.gml'),'utf8').matchAll(/strTemp\s*=\s*"([A-Za-z0-9.+$!?:;]{80})"/g)].map(m=>m[1]),templates=readTemplates(script);
  const map={L:areaName==='temple'?'sLadder':'sVine',P:areaName==='temple'?'sLadderTop':'sVineTop','7':'sSpikes','4':'sBlock','9':'sEntrance','8':'sEntrance',a:'sChest',l:'sLamp',x:'sSacAltarLeft',R:'sCeilingTrap','3':'sLavaTop',w:areaName==='ice'?'sWaterTop':'sLavaTop',c:'sThinIce1',f:'sDarkFall',i:'sIce',j:'sIceBlock',T:areaName==='temple'?'sTreeTrunk':'sDark',t:areaName==='ice'?'sBarrierEmitter':'sThwompTrap','+':'sIceBlock',Y:'sYetiLeft',y:'sYetiLeft',k:'sSignGeneral',Q:'sDice1',D:areaName==='ice'?'sAlienFront3':'sDoor',B:areaName==='ice'?'sAlienFloor':'sSkullBlock',C:areaName==='ice'?'sAlienFront':'sCeilingTrap',A:areaName==='ice'?'sAlienTop':'sDamselLeft',M:'sMoai',m:'sMoaiInside','?':'sTombLordLeft',X:areaName==='ice'?'sAlienBoss':'bgLadyXoc_0_0'};
  const normal=templates.find(t=>/[89]/.test(t))??templates[1],special=templates.find(t=>areaName==='ice'?/[ijf]/.test(t):/[3Rt]/.test(t))??templates[2],ship=templates.find(t=>areaName==='ice'?/[ACDEG]{3}/.test(t):/X/.test(t))??templates[3];
  const rich=templates.find(t=>{const n=(t.match(/[12]/g)||[]).length;return n>=28&&n<=54;})??special;
  const chosen=areaName==='ice'?[['ice',normal,special,false],['thin-ice',special,templates.find(t=>/M/.test(t))??normal,false],['alien-ship',ship,templates.find(t=>/X/.test(t))??special,false],['yeti-lair',readTemplates('scrRoomGenYeti').find(t=>/Y/.test(t))??special,normal,false]]:areaName==='temple'?[['temple',normal,special,false],['sacrifice-pit',templates.find(t=>/x/.test(t))??special,rich,false],['city-of-gold',rich,ship,true]]:[['boss-room',normal,special,false]];
  const anims=new Map(sp.animations.map(a=>[a.name,a]));
  for(const [name,t,u,gold] of chosen){
    const original=image(256,208),nes=image(256,208),terrain=areas[areaName].terrain;
    for(let y=0;y<13;y++)for(let x=0;x<16;x++){
      const b=bg.looks[bg.names[`bgCave_${x%4}_${y%4}`]];blit(original,b.original,x*16,y*16);blit(nes,b.rendered,x*16,y*16);
    }
    function place(id,x,y){const l=bg.looks[id];if(l){blit(original,l.original,x*16,y*16);blit(nes,l.rendered,x*16,y*16);}}
    function placeGrid(n,x,y){const g=bg.parts[n]?.[0];if(!g)return;for(const [i,id] of g.looks.entries())place(id,x+i%g.cols,y+Math.floor(i/g.cols));}
    for(let y=0;y<13;y++)for(let x=0;x<16;x++){
      const col=x+2,row=y+1,room=row<8?(col<10?t:u):(col<10?u:t);if(!room)continue;
      const c=room[(row%8)*10+col%10],n=/[12.]/.test(c)?(gold?'sGTemple':terrain):map[c],l=bg.looks[bg.names[n]];
      if(c==='M'&&areaName==='ice'){placeGrid('sMoai',x,y);placeGrid('sMoai2',x+1,y);placeGrid('sMoai3',x+2,y);placeGrid('sMoaiInside',x+1,y+1);}
      else if(c==='X'&&areaName==='temple')placeGrid('bgLadyXoc',x,y);
      else if(c==='x'){placeGrid('bgKaliBody',x-1,y-3);place(bg.names.sSacAltarLeft,x,y);place(bg.names.sSacAltarRight,x+1,y);const f=anims.get('sKaliHead1').frames[0];blit(original,f.original,x*16,y*16-64);blit(nes,f.rendered,x*16,y*16-64);}
      else if(l)place(l.id,x,y);
      else if(anims.has(n)){const f=anims.get(n).frames[0];blit(original,f.original,x*16,y*16);blit(nes,f.rendered,x*16,y*16);}
    }
    save(`${name}-template`,original,nes,`${name} · source room templates, fixed tile choices (generator integration pending)`);
  }return html;
}
// A room-sized art sample, using the supplied stone and backdrop tiles.
// The three copies exercise aligned and two non-aligned packed body phases.
function bossRoomReview(src,bg,sp,boss){
  const original=image(256,208),nes=image(256,208);
  for(let y=0;y<13;y++)for(let x=0;x<16;x++){
    const name=x===0||x===15||y===0||y>=12?(y===12?'sTempleUp':'sTemple'):`bgCave_${x%4}_${y%4}`;
    const l=bg.looks[bg.names[name]];blit(original,l.original,x*16,y*16);blit(nes,l.rendered,x*16,y*16);
  }
  const body=src.sprite('sOlmec'),accent=sp.animations.find(a=>a.name===boss.metadata.accent.sprite).frames[0].rendered;
  const comparison=image(512,208*3);
  for(const [i,[x,y,px,py]] of [[96,128,0,0],[48,96,2,3],[144,112,6,7]].entries()){
    const a=image(256,208),b=image(256,208);blit(a,original,0,0);blit(b,nes,0,0);
    blit(a,body,x+px,y+py);blit(b,renderBossPhase(boss,px,py,bg.palettes),x,y);
    blit(b,accent,x+px+boss.metadata.accent.dx,y+py+boss.metadata.accent.dy);
    blit(comparison,a,0,i*208);blit(comparison,b,256,i*208);
  }
  return comparison;
}
function reviewArea(src,bg,sp,rest,areaName,out,boss){
  let html=`<h2 id="area-${areaName}">${areaName} art</h2><p>Four background palettes</p>${palettes(bg.palettes)}<h3>${bg.looks.length} unique background looks</h3><section>`;
  for(const r of bg.review){const l=r.form===undefined?bg.looks[r.id]:r;html+=`<article><h3>${r.name}</h3><figure>${tag(r.original,4)}${tag(l.rendered,4)}</figure><small>${r.form===undefined?'LOOK '+r.id:'Form '+r.form} · palette ${l.pal} · bank ${l.bank}</small></article>`;}
  html+='</section><h3>Area animations · supplied source and NES</h3><section>';
  const animations=[];
  for(const [i,a] of sp.extra.entries()){
    const id=`${areaName}-sprite-${i}`,f=a.frames[0];
    html+=`<article><h3>${a.name}</h3><figure><img id="${id}-source" src="${pngData(f.original)}" width="${f.original.w*2}" height="${f.original.h*2}"><img id="${id}-nes" src="${pngData(f.rendered)}" width="${f.rendered.w*2}" height="${f.rendered.h*2}"></figure><small>${a.frames.length} frames · max ${Math.max(...a.frames.map(f=>f.max))} pieces/line</small></article>`;
    if(a.frames.length>1)animations.push({id,frames:a.frames.map(f=>[pngData(f.original),pngData(f.rendered)]),steps:a.timing[0].steps});
  }
  html+='</section><script>(()=>{const animations='+JSON.stringify(animations)+';let tick=0;setInterval(()=>{tick++;for(const a of animations){let t=tick%a.steps.reduce((n,s)=>n+s[1],0),i=0;while(t>=a.steps[i][1])t-=a.steps[i++][1];const f=a.frames[a.steps[i][0]];document.getElementById(a.id+"-source").src=f[0];document.getElementById(a.id+"-nes").src=f[1];}},1000/60);})();</script>';
  if(bg.city){
    const im=src.background('bgLadyXoc'),comparison=image(im.w*3,im.h);
    blit(comparison,im,0,0);
    for(let y=0;y<im.h/16;y++)for(let x=0;x<im.w/16;x++){
      blit(comparison,bg.looks[bg.names[`bgLadyXoc_${x}_${y}`]].rendered,im.w+x*16,y*16);
    }
    blit(comparison,bg.city.preview,im.w*2,0);
    write(out,'gold-head-accent-review.png',encodePng(scale(comparison,3)));
    html+=`<h3>Lady Xoc</h3><p>Source, Temple palette and City palette.</p>${tag(comparison,3)}`;
  }
  if(areaName==='ice'){
    const extras=image(128,64),back=src.background('bgCave');
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      const l=y<2?bg.looks[bg.names[`bgExtras_${x}_${y}`]]:bg.looks[bg.names[y===2?'sBlackFadeUp':'sBlack']];
      blit(extras,crop(back,x*16,y*16,16,16),x*16,y*16);blit(extras,l.original,x*16,y*16);blit(extras,l.rendered,64+x*16,y*16);
    }
    write(out,'extras-review.png',encodePng(scale(extras,4)));
    html+='<h3>Common background details and lower fade</h3><p>Source left, NES right.</p>'+tag(extras,4);
  }
  const representative={jungle:['sFrogLeft','sFireFrogLeft','sMonkeyLeft','sManTrapLeft','sZombieLeft','sVampireLeft','sPiranhaLeft','sJawsLeft','sTikiTorch','sCrystalSkull','sAnkh','sDeadFishLeft'],ice:['sYetiLeft','sYetiKingLeft','sUFO','sAlien','sAlienBoss','sLaser','sPsychicWave','sCrown','sFrozenCaveman','sBarrierEmitter','sSpringTrapSprung','sUFOCrash','sArrowLeft','sSkull','sRock','sBomb'],temple:['sHawkLeft','sTombLordLeft','sMagmaManLeft','sSceptreRight','sDeathMask','sVolcanoFlame','sMagma','sFlyLeft','sLavaDrip','sSpearsRight','sHawkThrowL','sTombLordAttackL'],olmec:['sOlmecDebris','sOlmecDebris2','sOlmecDebris3','sCavemanWorshipR','sCaveManWorshipL','sMagmaManLeft','sLavaDrip','sSpearsRight']};
  const map=new Map(sp.animations.map(a=>[a.name,a])),top=bg.looks[bg.names[areas[areaName].terrain]],names=representative[areaName].map(n=>map.get(n)).filter(a=>a&&a.frames[0].original.w<=32&&a.frames[0].original.h<=32),sheet=image(128*2,Math.max(128,Math.ceil(names.length/4)*32+32));
  for(let y=0;y<sheet.h;y+=16)for(let x=0;x<128;x+=16){const l=y>=sheet.h-32?top:bg.looks[bg.names[`bgCave_${x/16%4}_${y/16%4}`]];blit(sheet,l.original,x,y);blit(sheet,l.rendered,128+x,y);}
  for(const [i,a] of names.entries()){const f=a.frames[0],x=8+i%4*32,y=8+Math.floor(i/4)*32;blit(sheet,f.original,x,y);blit(sheet,f.rendered,128+x,y);}
  const colours=scale(sheet,2);let roomHtml;
  if(boss){
    const room=bossRoomReview(src,bg,sp,boss),accent=sp.animations.find(a=>a.name===boss.metadata.accent.sprite).frames[0].rendered;
    const comparison=compareBossPalettes(src,boss,accent,bg.palettes),combined=image(512,colours.h+comparison.h+room.h);
    blit(combined,colours,0,0);blit(combined,comparison,0,colours.h);blit(combined,room,0,colours.h+comparison.h);
    write(out,'area-review.png',encodePng(combined));write(out,'boss-room-template.png',encodePng(room));
    roomHtml='<h3>Body palette comparison</h3><p>Source, previous brown ramp, selected yellow-gold ramp.</p>'+tag(comparison,1)+'<h3>Body phase room comparisons</h3><p>Source left, decoded NES phase right. Aligned, (+2,+3) and (+6,+7) placements in a sample temple chamber.</p>'+tag(room,1);
  }else{write(out,'area-review.png',encodePng(colours));roomHtml=roomReviews(src,bg,sp,rest,areaName,out);}
  html=`<h2>${areaName} colour review</h2>${tag(sheet,1)}${tag(sheet,2)}`+roomHtml+html;
  write(out,'area-fragment.html',html);write(out,'art.html',page(html));return html;
}

// Mirror the playfield CHR at the same ExRAM bank offsets in region 3.
function lavaCrest(bg){
  const id=bg.names.sLavaTop, [a,b,c,d,attr]=bg.forms[bg.formNames.sLavaTop_5], phase=[a,b,c,d], bank=attr&63;
  const chr=Buffer.from(bg.chr), changes=new Map(), otherTiles=new Set();
  const offset=(attr,tile)=>(attr&63)*4096+tile*16;
  for(const table of [bg.bins,bg.city.lookup]){
    const crestAttr=table[1024+id], city=table===bg.city.lookup;
    if((attr>>6)!==(crestAttr>>6))throw Error('Animated lava changes palette');
    for(let q=0;q<4;q++){
      const to=offset(crestAttr,table[q*256+id]), from=offset(bank,phase[q]);
      const pixels=Buffer.from(bg.chr.subarray(from,from+16));
      if(city)for(let y=0;y<8;y++){
        // Keep index 3 intact and move index 1 to 2.
        const low=pixels[y], high=pixels[y+8];
        pixels[y]=low&high;
        pixels[y+8]=low|high;
      }
      if(changes.has(to)&&!changes.get(to).equals(pixels))throw Error('Animated lava shares a changing tile');
      changes.set(to,pixels);
    }
    for(const l of bg.looks)if(l&&l.id!==id){
      for(let q=0;q<4;q++)otherTiles.add(offset(table[1024+l.id],table[q*256+l.id]));
    }
  }
  bg.city.tiles.forEach((tile,i)=>otherTiles.add(offset(bg.city.attrs[i],tile)));
  for(const [to,pixels] of changes){
    if(pixels.equals(bg.chr.subarray(to,to+16)))continue;
    if(otherTiles.has(to))throw Error('Animated lava shares a non-lava tile');
    pixels.copy(chr,to);
  }
  if(chr.equals(bg.chr))throw Error('Animated lava is unchanged');
  return chr;
}

function buildArea(root,out,name){
  const area=areas[name];if(!area)throw Error('Unknown area '+name);
  fs.mkdirSync(out,{recursive:true});
  const src=source(root),baseBG=background(src),bg=areaBackground(src,baseBG,area);
  const block=(bg.sourceLooks??bg.looks)[bg.names.sBlock];
  const baseSP=sprites(src,false,name==='ice',name==='ice'||name==='temple',area.number,block);
  const sp=areaSprites(src,name==='olmec'?bossCommon(baseSP):baseSP,area),stream=compactBanks(sp);
  const h=areaHud(src,name==='ice'||name==='temple'?area.ramp:bg.palettes[0]),rest=areaRest(src,sp,area.number);
  const pal=Buffer.from([...bg.palettes.flat(),...sp.palettes.flat()]),lighting=tables(bg,pal);
  const boss=name==='olmec'?phaseArt(src,bg.palettes):null;
  const bossBytes=boss?Math.min(boss.chr.length,BOSS_BANKS*4096):0;
  let bossSpill;
  if(boss&&boss.chr.length>bossBytes){
    const tileCount=boss.metadata.tiles-BOSS_BANKS*255;
    const bank=bg.banks.banks.findLast(b=>b.tiles.length+tileCount<=255);
    if(!bank)throw Error('No room CHR tail for awake Olmec');
    const firstTile=bank.tiles.length;
    boss.chr.copy(bg.chr,bank.id*4096+firstTile*16,bossBytes,bossBytes+tileCount*16);
    bossSpill={bank:bank.id,firstTile,tileCount,fromBank:BOSS_BANKS};
  }
  write(out,'chr.bin',bg.chr);write(out,'looks.bin',bg.bins);json(out,'looks.json',bg.names);json(out,'look-parts.json',bg.parts);json(out,'look-timing.json',bg.timings);write(out,'look-forms.bin',Buffer.from(bg.forms.flat()));json(out,'look-forms.json',{names:bg.formNames,format:'Five bytes per zero-based form: TL, TR, BL, BR, ExRAM. Restore the normal LOOK when a form ends.'});
  if(bg.iceQuarters)write(out,'ice-quarters.bin',bg.iceQuarters);
  if(bg.city){
    write(out,'lava-crest.chr',lavaCrest(bg));
    write(out,'city-pal.bin',Buffer.from([...CITY_PALETTES.flat(),...sp.palettes.flat()]));
    write(out,'city-looks.bin',bg.city.lookup);
    // First LOOK, 120 quadrant tiles, then their local bank and palette bytes.
    write(out,'city-xoc.bin',Buffer.concat([Buffer.from([bg.city.first]),bg.city.tiles,bg.city.attrs]));
    write(out,'city-fixups.chr',bg.city.fixups.chr);
    json(out,'city-fixups.json',{pieces:bg.city.fixups.pieces});
  }
  write(out,'pal.bin',pal);write(out,'dark-pal.bin',lighting.darkPal);write(out,'dark-looks.bin',lighting.darkLooks);write(out,'dark-form.bin',lighting.unlit);write(out,'dark-lit-form.bin',lighting.lit);write(out,'dark-tile.bin',lighting.blackTile);json(out,'lighting.json',lighting.metadata);
  const ghost=Buffer.from(pal),darkGhost=Buffer.from(lighting.darkPal);ghost[27]=darkGhost[27]=48;write(out,'pal-ghost.bin',ghost);write(out,'dark-pal-ghost.bin',darkGhost);
  write(out,'rest-sprites.bin',rest.table);json(out,'rest-sprites.json',{entries:rest.entries,rule:rest.rule});write(out,'hud.bin',h.chr);json(out,'hud.json',{font:{first:32,last:95,palette:2},icons:h.icons});
  sp.pages.forEach((p,i)=>{const suffix=i?'-'+i:'';write(out,'schr'+suffix+'.bin',p.chr);write(out,'frames'+suffix+'.bin',p.frames);write(out,'anims'+suffix+'.bin',p.anims);});
  json(out,'sprites.json',sp.meta);json(out,'sprite-pages.json',sp.pages.map((p,i)=>({page:i,pairs:p.pairs,frames:p.frameCount,animations:Object.keys(p.meta)})));json(out,'animation-timing.json',Object.fromEntries(Object.entries(sp.meta).map(([n,m])=>[n,m.states])));json(out,'composite-sprites.json',sp.composites);json(out,'area-types.json',{temporary:sp.types,rule:'Area-local provisional SANI type IDs, remap to new THING IDs in the integration layer; common mine types and frames are unchanged.'});
  write(out,'sprite-banks.bin',stream.bytes);json(out,'sprite-bank-frames.json',stream.frames);json(out,'sprite-bank-alternates.json',stream.alternates);json(out,'sprite-bank-usage.json',{banks:stream.banks});
  json(out,'palette-variants.json',{register:0x3f1b,normal:sp.palettes[2][3],ghost:0x30,normalFiles:['pal.bin','dark-pal.bin'],ghostFiles:['pal-ghost.bin','dark-pal-ghost.bin']});write(out,'hud-review.png',encodePng(h.preview));json(out,'creature-states.json',creatureStates(baseSP));
  // Preserve the source frame numbers and full review. Install the boss,
  // his projectiles and the optional creatures in runtime CHR.
  const used=boss?new Set(['sOlmecJewel','sYellowBall','sOlmecDebris','sOlmecDebris2','sOlmecDebris3','sPsychicCreate','sYellowTrail',...require('./area-beasts').pictureNames('olmec')]):null;
  const installed=boss?{...sp,animations:sp.animations.filter(a=>!sp.extra.includes(a)||used.has(a.name))}:sp;
  let installedStream=stream;
  if(boss||name==='jungle'||name==='ice'||name==='temple'){
    // Each fixed picture already has its tiles. Pack the larger moving animations first.
    const ordered=installed.animations.map(animation=>({animation,pairs:new Set(animation.frames.flatMap(f=>f.parts.map(p=>p.key))).size}));
    ordered.sort((a,b)=>b.pairs-a.pairs);
    // The mouth's head or turn uses one window. Its body and the smaller fish share the other.
    const lake=name==='jungle'?['sPiranhaLeft','sDeadFishLeft','sFishBone','sFishBoneTilt','sJawsBody1L','sJawsBody2L','sJawsBody3L']:[];
    // Several zombies walk about together: one window shows them all.
    const zombies=name==='jungle'?installed.animations.filter(a=>/^sZombie/.test(a.name)).map(a=>a.name):[];
    // In Ice the ordinary Yeti poses share one window. Keep the fixed
    // copies available to the priority pass when other windows are lent.
    const yetis=name==='ice'?installed.animations.filter(a=>/^sYeti(?!King|Throw)/.test(a.name)).map(a=>a.name):[];
    const fixed=name==='ice'?undefined:fixedSpriteTiles(installed).fixedKeys;
    installedStream=compactBanks({...installed,animations:ordered.map(a=>a.animation)},fixed,[...lake,...yetis],zombies);
  }
  const physicalBase=[0,32,64,88,128][area.number],chrHigh=physicalBase>>6,exramBase=physicalBase&63;
  // Keep the existing rope overlay masks and sprite fallback for ice.
  const rope=overlayRope(src,bg.sourceLooks?{...bg,looks:bg.sourceLooks}:bg,exramBase+bg.chr.length/4096);
  const base1K=exramBase*4+bg.chr.length/1024+4+bossBytes/1024,window=windows(installed,installedStream,base1K,!!boss),windowOut=path.join(out,'window');writeWindows(windowOut,window,sp);ropeReview(src,bg,sp,rope,windowOut);
  const spriteBytes=window.layout.chunkCount*8192,jungleHudBytes=area.number===1?4096:0;
  const packedSpriteBytes=Math.ceil(window.layout.bankCount/4)*4096;
  const usedBytes=bg.chr.length+4096+bossBytes+packedSpriteBytes+jungleHudBytes,areaBudget=(boss?25:24)*4096;
  json(out,'area-layout.json',{area:name,number:area.number,physicalBase4K:physicalBase,chrHigh,exramBase,backgroundBytes:bg.chr.length,ropeOverlayBytes:4096,bossBytes,...(bossSpill?{bossSpill}:{}),bossPhysicalBase4K:boss?physicalBase+bg.chr.length/4096+1:null,omittedCommon:Object.keys(baseSP.meta).filter(n=>!sp.meta[n]),spriteBytes,...(jungleHudBytes?{localHudBytes:jungleHudBytes}:{}),usedBytes,areaBudget,prgFrameBankStart:[0,64,97,105,113][area.number],prgFrameBankCount:8,sharedFramePages:baseSP.pages.length,extraFramePages:sp.pages.length-baseSP.pages.length,windowBankBase1K:base1K,hudBank4K:area.number===1?55:chrHigh*64+63,rule:'Pack CHR in local order at physicalBase4K: chr.bin, window/rope-overlay.chr, optional boss/olmec.chr, then numeric window/schr chunks. Set $5130=chrHigh; add exramBase to ordinary LOOK bank bits and windowBankBase1K to relative sprite-bank bytes. '+(jungleHudBytes?'Place hud.bin at bank 55 for the additional item icons, leaving the mine HUD intact. ':'HUD uses the last 4KB bank in later regions as agreed in PLAN.md. ')+'All frame pages are local to the area, including the hero pages.'});
  json(out,'area-inventory.json',{area:name,sourceScripts:area.scripts.map(n=>'scripts/'+n+'.gml'),lookNames:Object.keys(bg.names).length,looks:bg.looks.length,...(bg.excluded.length?{excludedLooks:bg.excluded}:{}),newAnimations:sp.extra.map(a=>({name:a.name,frames:a.frames.length,palette:a.pal,maxPiecesPerLine:Math.max(...a.frames.map(f=>f.max))})),estimatedTiming:sp.extra.filter(a=>a.timing.some(t=>t.estimated)).map(a=>a.name),composites:Object.keys(sp.composites)});
  const html=reviewArea(src,bg,sp,rest,name,out,boss);if(boss){const extra=writeBoss(path.join(out,'boss'),boss);write(out,'area-fragment.html',html+extra);write(out,'art.html',page(html+extra));}
  console.log(`${name}: ${bg.looks.length} looks / ${bg.chr.length/4096} BG banks; ${sp.extra.length} new animations / ${sp.extra.reduce((n,a)=>n+a.frames.length,0)} frames; ${window.layout.bankCount} 1KB sprite banks; ${usedBytes/1024} KB of ${areaBudget/1024} KB allowance; ${sp.pages.length-baseSP.pages.length} additional frame pages`);
  return {src,bg,sp,stream,h,lighting,rest,window,used:usedBytes,boss};
}
module.exports={buildArea,areaBackground,areaSprites,compactBanks};
