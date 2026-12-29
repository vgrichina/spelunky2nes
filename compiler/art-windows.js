const fs=require('fs');
const path=require('path');
const {planar}=require('./tiles-mines');
const {damselEyes}=require('./art-damsel');
const {BLINK_ACTOR,NOSE_PATTERN,residentRed,compileColourFixups}=require('./creature-colour-fixups');
// MMC5 mode 3, 8x16 OAM: bit 0 selects a pattern table, bits 6-7 a
// 1 KB bank within it, and bits 1-5 select one of 32 sprite pairs.
const tileFor=(slot,pair)=>(slot&3)*64+pair*2+(slot>>2);
const slotFor=tile=>(tile&1)*4+(tile>>6);
const pairFor=tile=>(tile&62)>>1;
const FIXED_GROUPS=new Set(['snake','bat','spiderHang','caveman','skeleton','scarab','bomb','rope','whip','arrow','rubble']);
const FIXED_NAMES=new Set('sBlock sRock sJar sCrate sChest sChestOpen sLockedChest sKeyLeft sKeyRight sShotgunLeft sShotgunRight sGoldIdol sGoldChunk sGoldNugget sGoldBar sGoldBars sRuby sRubyBig sSapphire sSapphireBig sEmerald sEmeraldBig sDiamond sBombsGet sRopeGet sBigCollect sBullet sItemGet sYellHelp'.split(' '));
const PICKUP_ICON=/^s(?:Bombs|Rope|Item)Get$/;
const residentFrames=a=>PICKUP_ICON.test(a.name)?a.frames.slice(1):a.frames;
const REST_NAMES=new Set('sBowRight sCape sBombBox sTeleporter sGiantTikiHead sKaliHead1 sKaliHead2 sKaliHead3'.split(' '));
const FIXED=6,WINDOW=7,BASE=32;
// The last five physical banks fit in the existing 128 KB ROM allocation.
// Combine a keeper's attack/throw with a pursuing ghost and common held
// weapons; combine a fleeing or stunned damsel with held gear and words.
const SHARED=[
  ['sShopThrowL','sGhostLeft','sMacheteRight','sMattockRight'],
  ['sShopThrowL','sGhostRight','sMacheteRight','sMattockRight'],
  ['sShopRunLeft','sGhostLeft','sMacheteRight','sMattockRight'],
  ['sShopRunLeft','sGhostRight','sMacheteRight','sMattockRight'],
  ['sDamselRunL','sDamselStunL','sDamselLeft','sDamselHoldL','sShopLeft','sMacheteRight','sMattockRight','sShotgunLeft','sRock','sBomb','sItemGet']
];
function writeJson(out,name,value){fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');}
function encodeFrameTable(records){
  const head=Buffer.alloc(1+2*records.length);head[0]=records.length;
  let at=head.length;for(let i=0;i<records.length;i++){head.writeUInt16LE(at,1+2*i);at+=records[i].length;}
  return Buffer.concat([head,...records]);
}
function pairBytes(p){return Buffer.concat([planar(p.subarray(0,64)),planar(p.subarray(64,128))]);}
// A completed rope can draw two 8px body segments in one OAM entry. The
// original middle art has four opaque pixels straddling the cell centre.
function doubleRope(sp){
  const a=sp.animations.find(a=>a.name==='sRope'),f=a.frames[0],p=Buffer.alloc(128);
  for(let y=0;y<16;y++)for(let x=0;x<8;x++)p[y*8+x]=f.p[(y%8)*f.original.w+x+8];
  return {key:p.toString('latin1'),p,dx:-4,dy:-4,attr:a.pal};
}
function fixedSpriteTiles(sp){
  const fixedKeys=new Map(),double=doubleRope(sp);
  function add(key,p){if(!fixedKeys.has(key))fixedKeys.set(key,{index:fixedKeys.size,p});}
  // The three compass directions share slot 1 at the same tiles in every area.
  for(const a of sp.animations)if(a.group==='compassArrow'){
    for(const part of a.frames[0].parts)add(part.key,sp.global.get(part.key));
  }
  // Slot 1 stays mapped throughout the HUD and the playfield.
  const heart=sp.hudHeart?.map((p,i)=>{
    const key=p.toString('latin1');add(key,p);
    return {x:16+i*8,y:7,attr:3,tile:tileFor(1,fixedKeys.get(key).index)};
  });
  for(const a of sp.animations)if(sp.fixedFirst?.includes(a.name))
    for(const part of a.frames[0].parts)add(part.key,sp.global.get(part.key));
  for(const a of sp.animations)if(!a.flex&&(FIXED_GROUPS.has(a.group)||FIXED_NAMES.has(a.name))){
    for(const f of residentFrames(a))for(const part of f.parts)add(part.key,sp.global.get(part.key));
    if(a.name==='sRopeEnd')add(double.key,double.p);
  }
  // The resting sprites of large props and off-centre shop goods must also
  // remain visible with the hero and the keeper. Pin their resting poses.
  for(const a of sp.animations)if(REST_NAMES.has(a.name)&&!sp.streamRest?.includes(a.name))for(const part of a.frames[0].parts)add(part.key,sp.global.get(part.key));
  for(const a of sp.animations)if(['sShopLeft','sDamselLeft','sDamselHoldL'].includes(a.name))for(const part of a.frames[0].parts)add(part.key,sp.global.get(part.key));
  // Olmec's background body needs its jewel while other sprites stream.
  // Append the accent after all ordinary fixed pairs to preserve their tiles.
  // The drawer reserves its fixed-slot mask before lending windows 5/6.
  const jewel=sp.animations.find(a=>a.name==='sOlmecJewel');
  if(jewel){
    // In this room the held sceptre and the wave share a picture with Olmec's
    // projectiles and the other creatures. Keep their tiles in the fixed slots.
    // Keep the jewel in slot 5, which OLMEC_JEWEL reserves.
    const fixed=[
      ['sOlmecJewel','sSceptreLeft','sSceptreRight','sPsychicWaveP'],
      ['sOlmecDebris','sOlmecDebris2','sOlmecDebris3','sPsychicCreate','sYellowTrail'],
    ];
    for(const names of fixed)for(const a of sp.animations)if(names.includes(a.name)){
      for(const f of a.frames)for(const part of f.parts)add(part.key,sp.global.get(part.key));
    }
  }
  // The two most frequent fishbone tilts use the last two fixed pairs in Jungle.
  const bone=sp.animations.find(a=>a.name==='sFishBoneTilt');
  if(bone)for(const f of bone.frames.slice(0,2))for(const part of f.parts)add(part.key,sp.global.get(part.key));
  // The keeper's red nose needs a tile that is always mapped, so not in slots 5-7, and all other tiles
  // must stay where they are. It takes the first tile of the scarab, which the ROM never shows; that
  // tile goes to the end. In the full Jungle set this picture of the scarab is streamed instead.
  let nose;
  if(sp.animations.some(a=>a.name==='sShopLeft')){
    const key=sp.animations.find(a=>a.name==='sScarab').frames[0].parts[0].key,{index,p}=fixedKeys.get(key),slot=1+(index>>5);
    if(slot>4)throw Error('The nose needs a slot that is never lent');
    const last=fixedKeys.size;fixedKeys.delete(key);fixedKeys.set(NOSE_PATTERN.toString('latin1'),{index,p:NOSE_PATTERN});
    if(last<FIXED*32)fixedKeys.set(key,{index:last,p});
    nose={slot,tile:tileFor(slot,index&31)};
  }
  if(fixedKeys.size>FIXED*32)throw Error(`Fixed sprite windows need ${fixedKeys.size} pairs`);
  return {fixedKeys,double,heart,nose};
}
const heroWindow=(a,f)=>a.group==='hero'||a.group==='heroHead'&&f.parts.length>0;
const isFixedFrame=(a,f,keys)=>!heroWindow(a,f)&&!a.flex&&f.parts.every(p=>keys.has(p.key));
function windows(sp,stream,base=BASE,sparse=false){
  const {fixedKeys,double,heart,nose}=fixedSpriteTiles(sp);
  const fixed=Buffer.alloc(FIXED*1024);for(const {index,p} of fixedKeys.values())pairBytes(p).copy(fixed,index*32);
  const start=stream.frames.sStandLeft[0][0][1],order=[start,...stream.banks.filter(b=>b.id!==start).map(b=>b.id)],physical=new Map();
  const anims=new Map(sp.animations.map(a=>[a.name,a])),shared=SHARED.filter(names=>names.every(n=>anims.has(n))).map((names,i)=>{
    const keys=new Map();for(const n of names)for(const f of residentFrames(anims.get(n)))for(const p of f.parts)if(!keys.has(p.key))keys.set(p.key,keys.size);
    if(keys.size>32)throw Error('Shared sprite bank exceeds 32 pairs: '+names.join(', '));
    return {bank:FIXED+order.length+i,names,keys};
  });
  // First chunk is a usable initial layout. Physical slot 7 contains the
  // first remaining stream bank; the rest follow in increasing order.
  const bytes=Buffer.alloc((FIXED+order.length+shared.length)*1024);
  fixed.copy(bytes,1024);
  order.forEach((id,i)=>{const bank=i===0?0:i+FIXED;physical.set(id,bank);stream.bytes.copy(bytes,bank*1024,id*1024,(id+1)*1024);});
  for(const b of shared)for(const [key,pair] of b.keys)pairBytes(sp.global.get(key)).copy(bytes,b.bank*1024+pair*32);
  if(base+bytes.length/1024>256)throw Error('Sprite bank number needs $5130 high bits');
  const fixupTiles=Object.fromEntries(order.flatMap(id=>{
    const pair=stream.damselEyePairs[id];
    return pair===null?[]:[[base+physical.get(id),tileFor(0,pair)]];
  }));
  const {frames:fixups,chr:fixupChr}=compileColourFixups(sp.animations,sp.meta);
  const pages=sp.pages.map(p=>Array(p.frames[0]).fill(null));
  const names=sp.animations.map(a=>({name:a.name,group:a.group,frames:a.frames.length,page:sp.meta[a.name].page,pairs:new Set(a.frames.flatMap(f=>f.parts.map(p=>p.key))).size,maxPieces:Math.max(...a.frames.map(f=>f.parts.length)),maxScanline:Math.max(...a.frames.map(f=>f.max)),fixedFrames:0}));
  for(const [ai,a] of sp.animations.entries())for(const [i,f] of a.frames.entries()){
    const m=sp.meta[a.name],id=m.frames[i],records=pages[m.page],hero=heroWindow(a,f),isFixed=isFixedFrame(a,f,fixedKeys);
    if(a.group==='damsel'){
      const [eye]=damselEyes(f.original);
      if(eye!==undefined){
        const dx=eye%f.original.w-a.ox-2,dy=Math.floor(eye/f.original.w)-a.oy-7;
        fixups[m.page+':'+id]=[{class:BLINK_ACTOR,part:'eyes',window:0,palette:2,dx,dy}];
      }
    }
    const red=residentRed(a.name,f.original);
    if(red)fixups[m.page+':'+id]=[{class:BLINK_ACTOR,part:red.part,window:red.part==='nose'?nose.slot:0,palette:3,dx:red.x-a.ox,dy:red.y-a.oy,...(red.part==='nose'?{tile:nose.tile}:{})}];
    if(isFixed)names[ai].fixedFrames++;
    const streamed=stream.frames[a.name][i],primary=streamed.length?physical.get(streamed[0][1]):255;
    const choices=streamed.length?[{bank:primary,pairs:streamed.map(t=>t[2])},...stream.alternates[a.name][i].map(t=>({bank:physical.get(t.bank),pairs:t.pairs}))]:[];
    if(streamed.length)for(const b of shared)if(f.parts.every(p=>b.keys.has(p.key)))choices.push({bank:b.bank,pairs:f.parts.map(p=>b.keys.get(p.key))});
    const signature=JSON.stringify(f.parts);
    if(records[id]){
      if(records[id].hero!==hero||records[id].fixed!==isFixed||records[id].signature!==signature)
        throw Error(`Conflicting shared frame ${m.page}:${id} (${a.name})`);
      continue;
    }
    let mask=0;const slot=hero?0:WINDOW,record=Buffer.alloc(1+f.parts.length*4);record[0]=f.parts.length;
    f.parts.forEach((part,j)=>{
      let tile;
      if(isFixed){const index=fixedKeys.get(part.key).index,s=1+(index>>5);mask|=1<<s;tile=tileFor(s,index&31);}
      else tile=tileFor(slot,streamed[j][2]);
      record.set([part.dy&255,tile,part.attr,part.dx&255],1+4*j);
    });
    records[id]={record,hero,fixed:isFixed,bank:isFixed?255:primary,slot:isFixed?255:slot,mask,choices,signature};
  }
  for(const page of pages)for(const [i,p] of page.entries())if(!p){
    if(!sparse)throw Error('Unmapped source frame');
    page[i]={record:Buffer.from([0]),hero:false,fixed:true,bank:255,slot:255,mask:0,choices:[]};
  }
  const doubleIndex=fixedKeys.get(double.key).index,rope={tile:tileFor(1+(doubleIndex>>5),doubleIndex&31),mask:1<<(1+(doubleIndex>>5)),dx:double.dx,dy:double.dy,attr:double.attr,description:'Two 8px body segments, positioned relative to the grid-centred rope anchor; x at col*16+8, y at centre of first segment.'};
  const groups={};for(const [i,a] of sp.animations.entries()){
    const g=groups[a.group]??={keys:new Set(),frames:0,maxPieces:0,maxScanline:0,fixedFrames:0,animations:[]};
    a.frames.forEach(f=>f.parts.forEach(p=>g.keys.add(p.key)));g.frames+=a.frames.length;g.fixedFrames+=names[i].fixedFrames;g.maxPieces=Math.max(g.maxPieces,names[i].maxPieces);g.maxScanline=Math.max(g.maxScanline,names[i].maxScanline);g.animations.push(a.name);
  }
  const inventory={uniquePairs:sp.global.size,groups:Object.fromEntries(Object.entries(groups).map(([n,{keys,...g}])=>[n,{pairs:keys.size,...g}])),animations:names};
  return {pages,bytes,rope,heart,inventory,fixups,fixupTiles,nose,fixupChr,layout:{mode:3,spriteBase1K:base,initialBanks:[0,1,2,3,4,5,6,7],heroSlot:0,fixedSlots:[1,2,3,4,5,6],flexSlots:[7],fixedPairs:fixedKeys.size,bankCount:bytes.length/1024,chunkCount:Math.ceil(bytes.length/8192),physicalBanks:[...Array.from({length:FIXED},(_,i)=>({bank:i+1,kind:'fixed',pairs:Math.max(0,Math.min(32,fixedKeys.size-32*i))})),...stream.banks.map(b=>({bank:physical.get(b.id),kind:b.role,pairs:b.pairs})),...shared.map(b=>({bank:b.bank,kind:'shared',pairs:b.keys.size,animations:b.names}))].sort((a,b)=>a.bank-b.bank)}};
}
function writeWindows(out,w,sp){
  fs.mkdirSync(out,{recursive:true});
  const file=(n,b)=>fs.writeFileSync(path.join(out,n),b),suffix=i=>i?'-'+i:'';
  const padded=Buffer.alloc(w.layout.chunkCount*8192);w.bytes.copy(padded);
  for(let i=0;i<w.layout.chunkCount;i++)file('schr'+suffix(i)+'.bin',padded.subarray(i*8192,(i+1)*8192));
  w.pages.forEach((page,i)=>{
    const s=suffix(i);file('frames'+s+'.bin',encodeFrameTable(page.map(p=>p.record)));file('anims'+s+'.bin',sp.pages[i].anims);
    file('frame-banks'+s+'.bin',Buffer.from(page.map(p=>p.bank)));file('frame-slots'+s+'.bin',Buffer.from(page.map(p=>p.slot)));file('frame-masks'+s+'.bin',Buffer.from(page.map(p=>p.mask)));
    file('frame-alternates'+s+'.bin',encodeFrameTable(page.map(p=>Buffer.from([p.choices.length,...p.choices.flatMap(c=>[c.bank,...c.pairs])]))));
  });
  writeJson(out,'sprites.json',sp.meta);writeJson(out,'sprite-window-layout.json',w.layout);writeJson(out,'sprite-window-inventory.json',w.inventory);
  writeJson(out,'frame-alternates.json',w.pages.map(p=>p.map(r=>r.choices)));writeJson(out,'rope-double.json',w.rope);
  if(w.heart)writeJson(out,'hud-heart.json',w.heart);
  writeJson(out,'sprite-colour-fixups.json',{frames:w.fixups,residentEyeTiles:w.fixupTiles,...(w.nose===undefined?{}:{residentNose:[w.layout.spriteBase1K+w.nose.slot,w.nose.tile]})});
  file('colour-fixups.chr',w.fixupChr);
}

// Select bank contents before building OAM. Use the fixed pictures whenever
// possible, borrowing an unreferenced fixed slot when needed. If that plan
// cannot fit, try the complete stream alternatives, still reserving slot 0
// for the single hero. This is also an executable specification for tests.
function planWindows(w,requests,requiredMask=0){
  const records=requests.map(([page,frame])=>w.pages[page][frame]);
  function attempt(fixedMask){
    let held=1|requiredMask;const mapping=Array.from({length:8},(_,i)=>i),selected=Array(records.length),pending=new Set();
    for(const [i,r] of records.entries()){
      if(r.hero){if(r.choices.length){mapping[0]=r.bank;selected[i]={slot:0,bank:r.bank,pairs:r.choices[0].pairs};}else selected[i]={fixed:true};}
      else if(r.fixed&&(r.mask&~fixedMask)===0){held|=r.mask;selected[i]={fixed:true};}
      else if(r.choices.length)pending.add(i);else selected[i]={fixed:true};
    }
    // Reuse the hero's bank for a nonhero only if its whole frame is present;
    // that does not introduce a second hero bank or overwrite the window.
    for(const i of pending){const c=records[i].choices.find(c=>c.bank===mapping[0]);if(c){selected[i]={slot:0,...c};pending.delete(i);}}
    const free=[7,6,1,2,3,4,5].filter(s=>!(held&(1<<s)));
    while(pending.size){
      if(!free.length)return null;
      const counts=new Map();for(const i of pending)for(const c of records[i].choices)counts.set(c.bank,(counts.get(c.bank)||0)+1);
      const bank=[...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0],slot=free.shift();mapping[slot]=bank;held|=1<<slot;
      for(const i of pending){const c=records[i].choices.find(c=>c.bank===bank);if(c){selected[i]={slot,...c};pending.delete(i);}}
    }
    return {mapping,selected,slots:held.toString(2).replace(/0/g,'').length,streamOnly:fixedMask===0,borrowed:fixedMask!==0x7E&&fixedMask!==0};
  }
  // Fixed-first and all-stream cover almost all ordinary pictures. If a
  // crowded scene needs more space, try retaining subsets of fixed slots.
  const normal=attempt(0x7E)||attempt(0);if(normal)return normal;
  for(let mask=0x7C;mask>0;mask-=2){const plan=attempt(mask);if(plan)return plan;}
  return null;
}
module.exports={windows,fixedSpriteTiles,isFixedFrame,writeWindows,planWindows,tileFor,slotFor,pairFor,encodeFrameTable};
