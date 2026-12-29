// Static screen conversion of supplied source images. The existing mod title
// and text conventions are retained; gameplay and score updates are external.
const fs=require('fs'),path=require('path');
const {source,image,blit,crop,scale}=require('./art-images');
const {encodePng}=require('./art-png');
const {background,BG}=require('./tiles-mines');
const {quantize}=require('./art-colour');
const {sprites}=require('./sprites-mines');
const {hud,screens,encodeScreen,fill}=require('./art-screens');
const {areas,TEMPLE_STONE_INKS}=require('./art-area-config');
const {areaBackground}=require('./art-area');
const {page,tag}=require('./art-preview');
const assert=require('assert/strict');
const {packFrontSprites,FRONT_SPR,WARM_FRONT_SPR,TUNNEL_FRONT_SPR,WARM_SCREENS,TUNNEL_SCREENS,BETWEEN_SCREENS,CHEST_MAP}=require('./art-front-sprites');
const {palettes:BETWEEN_PEOPLE,writePeople}=require('./between-people');
const {packFrontBackgrounds,PLATFORM_MAP}=require('./art-front-background');

// The room of the ending, in cells of 8 or 16 pixels. The still and the
// moving shot (forth/tools/ending-pack.js) use the same rule.
const STATUE={'000000':0,'070c10':0,'0e141b':0,'10171f':1,'151e28':1,'1b2634':2};
const ENDING_ROCK={'000000':0,'180c0a':0,'261410':0,'632f1d':1,'8e5925':2,'c87a2c':3};
const CHEST_COLOURS=['2c1613','7b5443','b7875c','926f51','e4c072'];
function endingStyle(cell){
  if(countColours(cell,CHEST_COLOURS)>0)return {pal:1,map:{...STATUE,...ENDING_ROCK,...CHEST_MAP,'000000':0,'10171f':0,'151e28':0,'1b2634':0}};
  // The bricks left of the cave are those of the Temple's levels.
  if(countColours(cell,['261410'])>0&&countColours(cell,['493c2f','70674e','ad9b68'])>0)return {pal:0,map:TEMPLE_STONE_INKS};
  if(countColours(cell,['261410','632f1d','8e5925'])>20)return {pal:1,map:ENDING_ROCK};
  if(countColours(cell,Object.keys(PLATFORM_MAP))>0)return {pal:2,map:PLATFORM_MAP};
  if(countColours(cell,Object.keys(STATUE).slice(1))>0)return {pal:2,map:STATUE};
}

// Render a still from supplied room data, using declared source sprite origins.
function panel(src,name,left=32,skip=new Set()){
  const room=src.index.rooms.find(r=>r.name===name),im=fill(image(256,240)),headers=new Map();
  if(!room)throw Error('Missing source screen '+name);
  for(const [,,object] of room.inst)if(!headers.has(object)){
    const header=fs.readFileSync(path.join(src.root,'objects',object+'.gml'),'utf8').split('\n')[0];
    const m=/^\/\/ sprite (\S+).*? depth (-?\d+)/.exec(header);
    if(m&&src.sprites.has(m[1])&&!skip.has(object))headers.set(object,{sprite:m[1],depth:Number(m[2])});
  }
  const terrain=new Map(room.inst.filter(i=>['oBrick','oLush','oDark','oTemple'].includes(i[2])).map(([x,y,o])=>[`${x},${y}`,o]));
  const ordered=room.inst.filter(i=>headers.has(i[2])).sort((a,b)=>headers.get(b[2]).depth-headers.get(a[2]).depth);
  for(const [x,y,object] of ordered){let {sprite}=headers.get(object);if(/^rTransition/.test(name)&&terrain.has(`${x},${y}`)&&!terrain.has(`${x},${y-16}`)){const edge={oBrick:'sCaveUp',oLush:'sLushUp',oDark:'sDarkUp',oTemple:'sTempleUp'}[object];if(edge)sprite=edge;}
    const m=src.sprites.get(sprite);blit(im,src.sprite(sprite),x-left-m.ox,y-m.oy);}
  return im;
}
function countColours(cell,keys){
  let n=0;for(let i=0;i<cell.data.length;i+=4)if(keys.includes(cell.data.subarray(i,i+3).toString('hex')))n++;
  return n;
}
// The level completed screen of the Temple shows the bricks of its levels.
function checkTempleStone(src,bg,original,encoded,palettes){
  const level=areaBackground(src,bg,areas.temple),wanted=new Map(),seen=new Set();
  for(const name of ['sTemple','sTempleUp']){
    const l=level.looks[level.names[name]];
    l.p.forEach((ink,i)=>wanted.set(l.original.data.subarray(i*4,i*4+3).toString('hex'),[ink,level.palettes[l.pal][ink]]));
  }
  for(let i=0;i<256*240;i++){
    const x=i&255,y=i>>8,cell=(y>>3)*32+(x>>3);
    if(x>=16&&x<240&&y>=24&&y<128||(x<16||x>=240)&&y>=168&&y<192)continue;  // the text and the two doors
    const rgb=original.data.subarray(i*4,i*4+3).toString('hex');
    if(!wanted.has(rgb)){assert.equal(rgb,'000000','level completed stone has an unknown colour');continue;}
    const at=(encoded.exram[cell]&63)*4096+encoded.name[cell]*16+(y&7),bit=7-(x&7);
    const ink=encoded.chr[at]>>bit&1|(encoded.chr[at+8]>>bit&1)<<1,row=palettes[encoded.exram[cell]>>6];
    assert.deepEqual([ink,row[ink]],wanted.get(rgb),`level completed stone ${rgb} at ${x},${y}`);
    seen.add(rgb);
  }
  for(const rgb of ['261410','272018','493c2f','70674e','ad9b68'])assert(seen.has(rgb),'level completed stone '+rgb);
}
// Adapt the supplied title assets to a compact two-tier NES lobby.
// Doors and platform coordinates are published for the engine to consume.
function titleRoom(src,h){
  const im=fill(image(256,240)),back=src.background('bgCave'),brick=src.sprite('sBrick'),cap=src.sprite('sCaveUp');
  for(let y=0;y<240;y+=64)for(let x=0;x<256;x+=64)blit(im,back,x,y);
  for(let y=0;y<224;y+=16)for(let x=0;x<256;x+=16){
    if(x===0||x===240||y===0||y>=192)blit(im,y===192?cap:brick,x,y);
    else if(y===144&&x<=192)blit(im,cap,x,y);
  }
  blit(im,src.sprite('sTitleBG'),32,24);blit(im,src.sprite('sTitle'),64,56);
  // The mural's middle tone is a fixed checker: every other dot goes black. The rock at the rope keeps its own
  for(let y=24;y<104;y++)for(let x=32;x<208;x++){
    const i=(y*256+x)*4;
    if((x+y)%2&&['0e141b','10171f'].includes(im.data.subarray(i,i+3).toString('hex')))im.data.fill(0,i,i+3);
  }
  const doors=[{name:'start',x:64,y:176,sign:'sStartSign'},{name:'scores',x:144,y:176,sign:'sScoresSign'},
    {name:'shortcut5',x:32,y:128,sign:'sLevel5Sign',unlockLevel:5},{name:'shortcut9',x:96,y:128,sign:'sLevel9Sign',unlockLevel:9},{name:'shortcut13',x:160,y:128,sign:'sLevel13Sign',unlockLevel:13}];
  for(const door of doors){blit(im,src.sprite('sExit'),door.x,door.y);blit(im,src.sprite(door.sign),door.x-16,door.y-16);}
  const rope={x:216,top:16,bottom:176};blit(im,src.sprite('sRopeTop'),rope.x-4,rope.top);
  const segment=crop(src.sprite('sRope'),8,0,8,8);
  for(let y=rope.top+8;y<rope.bottom;y+=8)blit(im,segment,rope.x-4,y);
  blit(im,src.sprite('sRopeEnd'),rope.x-4,rope.bottom);
  blit(im,fill(image(256,16)),0,224);
  const notice='UNOFFICIAL NES MOD - NOT FOR SALE';for(const [i,c] of [...notice].entries())h.text(im,c,Math.floor((256-notice.length*7)/2)+i*7,228);
  const titlePal=[BG[0],BG[1],[15,0x01,0x11,0x3d],[15,12,45,55]];
  const rock={'000000':0,'070c10':0,'0e141b':0,'10171f':0,'131b24':1,'151e28':0,'1b2634':1,'34465b':2,'47617e':3};
  const gold={'272018':0,'493c2f':1,'70674e':2,'ad9b68':3},wall={'261410':0,'632f1d':1,'8e5925':2,'c87a2c':3};
  function style(cell,x,y){
    const X=x*8,Y=y*8;
    if(Y>=224)return {pal:2};
    if(countColours(cell,Object.keys(gold))>0&&Y>=24&&Y<96&&X>=32&&X<224)return {pal:1,map:{...rock,...gold,'131b24':0,'1b2634':0}};
    if(countColours(cell,Object.keys(wall))>=8||X>=208&&X<224&&Y<184&&countColours(cell,['120a08','edaf38','8e5925'])>0)return {pal:0,map:wall};
    if(doors.some(d=>X>=d.x-16&&X<d.x+32&&Y>=d.y-16&&Y<d.y+16))return {pal:2,map:{...rock,'0e141b':1,'151e28':2,'1b2634':3}};
    if(X>=32&&X<224&&Y>=24&&Y<104)return {pal:3,map:{...rock,'0e141b':1,'10171f':1,'1b2634':2}};
    return {pal:3,map:rock};
  }
  const room={heroStart:{x:216,y:24},rope,doors:doors.map(d=>({...d,col:d.x/16,row:d.y/16})),platforms:[{left:16,right:208,y:144},{left:16,right:240,y:192}],cellSize:16};
  return {im,palettes:titlePal,encoded:encodeScreen(im,undefined,titlePal,style),room};
}
function buildScreens(root,out){
  fs.mkdirSync(out,{recursive:true});const src=source(root),bg=background(src),sp=sprites(src),h=hud(src),base=screens(src,bg,sp,h);
  const entries=[],chunks=[],skip=new Set(['oPDummy','oPlayer1','oBlack','oMenuLeft','oMenuRight','oMenuTop','oMenuBottom','oMenuUL','oMenuUR','oMenuLR','oMenuLL']);
  let bank=152,html='<h2 id="area-screens">Static screens</h2>';
  function add(name,original,encoded,palettes=BG,fields=[],room){
    const write=(ext,data)=>fs.writeFileSync(path.join(out,name+ext),data);
    const count=encoded.chr.length/4096;
    assert(bank+count<=188,`${name} exceeds screen CHR allocation`);
    write('.chr',encoded.chr);write('.nam',encoded.name);write('.exram',encoded.exram);
    // The sprite palette-zero addresses mirror the universal background.
    // Use the screen's backdrop colour in all eight palette-zero slots.
    const spritePalettes=(BETWEEN_SCREENS.includes(name)?BETWEEN_PEOPLE:TUNNEL_SCREENS.includes(name)?TUNNEL_FRONT_SPR:WARM_SCREENS.includes(name)?WARM_FRONT_SPR:FRONT_SPR).map(p=>[palettes[0][0],...p.slice(1)]);
    // The volcano uses this sprite row only for its white dots and red lava.
    if(name==='ending2')spritePalettes[1]=[palettes[0][0],0x30,0x16,spritePalettes[1][3]];
    write('.pal',Buffer.from([...palettes.flat(),...spritePalettes.flat()]));write('.png',encodePng(encoded.preview));write('-source.png',encodePng(original));
    const compare=image(512,240);blit(compare,original,0,0);blit(compare,encoded.preview,256,0);write('-review.png',encodePng(scale(compare,2)));
    entries.push({name,physicalBase4K:bank,exramBase:bank-128,banks:count,chrHigh:2,tiles:960,sourceImage:name+'-source.png',fields,...(room?{room}:{})});bank+=count;chunks.push(encoded.chr);
    html+=`<h3>${name}</h3><figure>${tag(original,1)}${tag(encoded.preview,1)}</figure>`;
  }
  add('notice',base.notice.preview,base.notice);
  const title=titleRoom(src,h);add('title',base.title.sourcePanel,title.encoded,title.palettes,[],title.room);
  const gameover=fill(image(256,240));blit(gameover,base.gameover.preview,0,0);blit(gameover,fill(image(16,16)),72,120);blit(gameover,src.sprite('sDollarSign'),72,120);
  add('gameover',base.gameover.preview,encodeScreen(gameover));
  const areaNames=['mines','jungle','ice','temple'],has=countColours;
  const stone=[
    [[0x07,0x07,0x17],[0x07,0x17,0x27]],
    [[0x08,0x08,0x18],[0x08,0x18,0x19]],
    [[0x01,0x01,0x11],[0x01,0x01,0x11]], // The levels' blue, with a lighter edge
    [areas.temple.stone.slice(1),areas.temple.stone.slice(1)],
  ];
  const door={'000000':0,'070c10':0,'151e28':0,'34465b':1,'47617e':3};
  const dark=[
    {'180c0a':0,'261410':0,'632f1d':1,'8e5925':3,'c87a2c':3},
    {'261410':0,'63461d':2,'8e7c25':3,'c8ae2c':3},
    {'0b141e':0,'11323e':1,'115393':1,'1271d3':3},
    TEMPLE_STONE_INKS,
  ];
  const ledge=[
    {'180c0a':0,'261410':0,'632f1d':1,'8e5925':2,'c87a2c':3},
    {'261410':0,'63461d':1,'8e7c25':2,'c8ae2c':2,'406618':2,'8dc63f':3},
    {'0b141e':0,'11323e':1,'115393':2,'1271d3':3},
    TEMPLE_STONE_INKS,
  ];
  for(const [i] of areaNames.entries()){
    const original=panel(src,'rTransition'+(i+1),32,skip),art=fill(image(256,240));
    blit(art,original,0,0);blit(art,fill(image(224,104)),16,24);
    h.text(art,'LEVEL COMPLETED!',24,32);
    ['TIME','LOOT','KILLS','MONEY'].forEach((label,row)=>h.text(art,label,32,56+row*16));
    h.text(art,'PRESS START',144,112);
    const palettes=[...stone[i].map(inks=>[15,...inks]),[15,0x0c,0x2d,0x00],[15,0x06,0x16,0x38]];
    const tileStyle=(tile,x,y)=>{
      if(countColours(tile,['b8b8b8']))return {pal:3,map:{b8b8b8:3}};
      if((x<2||x>=30)&&y>=21&&y<24)return {pal:2,map:door};
      if(y===0||y===16||y===24)return {pal:1,map:ledge[i]};
      return {pal:0,map:dark[i]};
    };
    const encoded=encodeScreen(art,null,palettes,tileStyle);
    if(i===3)checkTempleStone(src,bg,art,encoded,palettes);
    add('transition'+(i+1),original,encoded,palettes,['time','loot','kills','money'].map((name,i)=>({name,col:12,row:7+i*2,width:12})));
  }
  const ending=panel(src,'rEnd',352,new Set(['oPDummy'])),endingPal=[areas.temple.stone,BG[1],[15,0x0c,0x2d,0x3d],[15,6,22,39]];
  add('ending',ending,encodeScreen(ending,endingStyle,endingPal),endingPal);
  const end2=crop(src.sprite('sEnd2BG'),32,0,256,240);
  // This opaque still can use dark brown as its shared backdrop colour.
  // The lava cells thus retain two browns, a red and an orange. Crater
  // edge cells have just one lava shade to keep the sky continuous.
  const volcanoPal=[[7,17,33,48],[7,23,33,48],[7,23,22,39],[7,23,39,33]];
  const skyMap={'3d84d1':1,'649cdb':2,'88b4e3':2,'a0c2e9':2,'c8dcf2':3,'ffffff':3};
  const sky=Object.keys(skyMap),flame=['ff4200','eca613','fcff21'],mountain=['21100a','361a10','632f1d','784512'];
  const brownMap={'21100a':0,'361a10':0,'632f1d':1,'784512':1};
  // Intermediate bands from the Clouds and rock trial. Each tile starts on
  // an even coordinate, so the checker phase is continuous across tiles.
  const skyBands={'649cdb':[1,2,3],'88b4e3':[2,3,1],'a0c2e9':[2,3,2],'c8dcf2':[2,3,3]};
  const skyOrder=[[0,2],[3,1]];
  const craterFixups=[];
  function ditherSky(cell,pal,map){
    const indices=quantize(cell,volcanoPal[pal],false,map);
    for(let i=0;i<indices.length;i++){
      const ink=cell.data.subarray(i*4,i*4+3).toString('hex'),band=skyBands[ink];
      // In seam cells ink 1 is brown, and the lightest cloud stays white.
      if(!band||pal===1&&ink==='649cdb')continue;
      const [low,high,coverage]=band;
      indices[i]=skyOrder[(i>>3)&1][i&1]<coverage?high:low;
    }
    return {pal,indices};
  }
  function volcanoStyle(cell){
    const hasSky=has(cell,sky),hasMountain=has(cell,mountain),hasLava=has(cell,flame);
    if(hasLava&&hasSky){
      // Use the sky-and-rock palette where just a few pixels are lava.
      if(hasLava<=12)return ditherSky(cell,1,{...skyMap,...brownMap,'3d84d1':2,'ff4200':1,'eca613':1,'fcff21':1});
      // The sky and lava accents share one sprite when both cross this tile.
      return {pal:3,map:{...brownMap,...Object.fromEntries(sky.map(k=>[k,3])),'ff4200':2,'eca613':2,'fcff21':2}};
    }
    if(hasLava||hasMountain&&!hasSky)return {pal:2,map:{...brownMap,'ff4200':2,'eca613':3,'fcff21':3}};
    if(hasMountain)return ditherSky(cell,1,{...skyMap,'3d84d1':2,...brownMap});
    return ditherSky(cell,0,skyMap);
  }
  function craterCell(cell,x,y){
    const choice=volcanoStyle(cell),row=volcanoPal[choice.pal];
    const p=choice.indices??quantize(cell,row,false,choice.map),lo=Array(8).fill(0),hi=Array(8).fill(0);
    for(let i=0;i<64;i++){
      const ink=cell.data.subarray(i*4,i*4+3).toString('hex'),bit=128>>(i&7),band=skyBands[ink];
      if(ink==='ff4200'&&row[p[i]]!==0x16)hi[i>>3]|=bit;
      if(choice.pal===3&&band&&band[1]===3&&skyOrder[(i>>3)&1][i&1]<band[2])lo[i>>3]|=bit;
    }
    if(lo.some(Boolean)||hi.some(Boolean))craterFixups.push({x:x*8,y:y*8,lo,hi});
    return choice;
  }
  add('ending2',end2,encodeScreen(end2,undefined,volcanoPal,craterCell),volcanoPal);
  const end3=panel(src,'rEnd3',32,skip);
  const desertBase=[[15,7,23,56],[15,7,40,56],[15,7,23,41],[15,7,41,56]];
  // Use dark brown as the backdrop. Solid hills, sand, text and leaves
  // keep their inks. Only the black leaf shadows in six seam cells spill.
  const desertPal=[[7,23,56,40],[7,15,39,48],[7,15,23,41],[7,23,41,56]],hillFixups=[];
  const sandMap={'fbd562':3,'ab9b41':2},green=['406618','8dc63f','29420f','00200e','558620','003818'];
  const hillMap={'632f1d':1,'8f551b':2},plants={'406618':3,'8dc63f':3,'29420f':0,'00200e':0,'558620':3,'003818':0,'261410':1,'632f1d':1,'8e5925':2,'401f13':1,'160c0a':1,'000000':0};
  function desertStyle(cell){
    const plant=has(cell,green),sand=has(cell,Object.keys(sandMap));
    if(plant&&sand)return {pal:3,map:{...plants,'406618':2,'8dc63f':2,'558620':2,'8e5925':1,'632f1d':1,'8f551b':1,'fbd562':3,'ab9b41':3}};
    if(plant)return {pal:2,map:{...plants,...hillMap}};
    if(sand)return {pal:1,map:{...sandMap,'632f1d':1,'8f551b':1}};
    return {pal:0,map:hillMap};
  }
  function desertCell(cell,x,y){
    const {pal,map}=desertStyle(cell),prior=desertBase[pal];
    const painted=quantize(cell,prior,false,map).map(i=>prior[i]);
    const want=painted.map((ink,i)=>cell.data.readUIntBE(i*4,3)===0x8f551b?0x17:ink);
    const fits=row=>want.every(ink=>row.includes(ink));
    let selected=fits(desertPal[pal])?pal:desertPal.findIndex(fits);
    if(selected<0){
      selected=3;
      const lo=Array(8).fill(0),hi=Array(8).fill(0);
      for(let i=0;i<64;i++)if(want[i]===0x0f){
        lo[i>>3]|=128>>(i&7);
        want[i]=0x07;
      }
      hillFixups.push({x:x*8,y:y*8,lo,hi});
    }
    const row=desertPal[selected],indices=want.map(ink=>{
      const i=row.indexOf(ink);assert(i>=0,'the ending hill would change another ink');return i;
    });
    return {pal:selected,indices};
  }
  const desert=encodeScreen(end3,undefined,desertPal,desertCell);
  // Keep the costumes' sprite banks intact. This screen's last 1 KB is free.
  const hillChr=(bank-128)*4+3, tail=desert.chr.subarray(3*1024,4*1024);
  assert(tail.length===1024&&tail.every(v=>v===0),'no CHR room for the hill accents');
  assert(desert.name.every(tile=>tile<192),'desert art uses the accent window');
  hillFixups.forEach(({lo,hi},i)=>{tail.set(lo,i*32);tail.set(hi,i*32+8);});
  add('ending3',end3,desert,desertPal);
  fs.writeFileSync(path.join(out,'ending-fixups.json'),JSON.stringify({class:3,crater:craterFixups,hill:hillFixups,hillChr})+'\n');
  const scoreSource=panel(src,'rHighscores',32,skip),score=fill(image(256,240));
  blit(score,crop(scoreSource,0,0,256,32),0,0);blit(score,crop(scoreSource,0,208,256,32),0,208);
  h.text(score,'HIGH SCORES',84,40);h.text(score,'RANK   PLAYER    SCORE',32,64);
  for(let i=0;i<5;i++)h.text(score,String(i+1).padStart(2,'0')+'     ---       ------',32,88+i*16);
  h.text(score,'PRESS START',84,184);add('scores',scoreSource,encodeScreen(score),BG,Array.from({length:5},(_,i)=>({name:'player-'+(i+1),col:11,row:11+i*2,width:3})).concat(Array.from({length:5},(_,i)=>({name:'score-'+(i+1),col:21,row:11+i*2,width:6}))));
  const front=packFrontSprites(src,sp,out,bank,h.text);bank+=front.metadata.banks;chunks.push(front.chr);html+=front.html;
  writePeople(src,out);
  const layers=packFrontBackgrounds(src,out,bank,endingPal,title);bank+=layers.metadata.banks;chunks.push(layers.chr);html+=layers.html;
  assert(bank<=188,'Front art exceeds the screen CHR range');
  const {sprites:frontSprites,...spritePack}=front.metadata;
  fs.writeFileSync(path.join(out,'screens.chr'),Buffer.concat(chunks));
  fs.writeFileSync(path.join(out,'screens.json'),JSON.stringify({base4K:152,usedBanks:bank-152,limit4K:187,entries,spritePack,sprites:frontSprites,backgroundPack:layers.metadata,font:{physicalBank4K:191,exram:2<<6|63,first:32,last:95,rule:'ASCII glyphs 32–95 in the copied HUD bank; write tile and ExRAM together for dynamic fields.'},rule:'Pack screens.chr at bank 152; add exramBase to each local ExRAM bank. Static screen banks are followed by the front sprite windows and background layers. Palette is screen-local. Runtime fills statistics/score and animates the moving actors using sprites and spritePack.'},null,2)+'\n');
  fs.writeFileSync(path.join(out,'area-fragment.html'),html);fs.writeFileSync(path.join(out,'art.html'),page(html));
  console.log(`${entries.length} static screens plus front art, ${bank-152} 4KB CHR banks of 36 available`);
  return {entries,front,layers};
}
module.exports={buildScreens,endingStyle};
