const {histogram,choose,quantize,render,ROPE_RAMP}=require('./art-colour');
const {planar,background}=require('./tiles-mines');
const {digits}=require('./art-overrides');
const {UNUSED_SPRITES,MINE_THING_LIMIT}=require('./art-scope');
const {timingFor}=require('./art-timing');
const {gem}=require('./art-gems');
const {WALL_SPRITES,wallSprite} = require('./art-wall');
const {image,blit}=require('./art-images');
const {ordinary}=require('./mine-colours');
const {itemColour,blockLayers}=require('./art-item-colours');
const {WORN,wearName,poseNames,heroHeads,basicBodies,poseSources,TUNNEL_PALETTE,TUNNEL_HEAD,TUNNEL_ICE_HEAD,DAMSEL_PALETTE}=require('./hero-poses');
const { SPRITE, pictures } = require('./particles');
const {damselBody,damselOutline}=require('./art-damsel');
const SPR=[ [15,7,39,55], [15,1,9,42], [15,15,45,55], [15,0x16,40,56] ];
// The ghost activates the white form of sprite palette 2 globally.
const ICE_SPR=[SPR[0],SPR[1],[15,15,0x21,0x30],SPR[3]];
const TEMPLE_SPR=[SPR[0],[15,SPR[1][1],0x24,SPR[1][3]],[15,15,0x2d,0x30],SPR[3]];
const GHOST_PALETTE=[15,15,45,48];
// The original's compact edge pointers fit one 8x16 OAM piece.
const COMPASS_ARROWS={DOWN:'sCompassSmallDown',LEFT:'sCompassSmallLeft',DOWN_LEFT:'sCompassSmallLL'};
const HERO=`sStandLeft sRunLeft sLookLeft sLookRunL sDuckLeft sCrawlLeft sJumpLeft sFallLeft sHangLeft sClimbUp sClimbUp2 sClimbUp3 sAttackLeft sThrowLeft sStunL sDieLR sDieLL sDieLBounce sDieLFall sDieL sDuckToHangL sPExit sPushLeft sWhoaLeft sPKissL sPKissR`.split(' ');
const GROUPS=[
 ['hero',HERO,0],
 ['snake',/^sSnake/,1],['bat',/^sBat/,1],['spiderHang',/^sSpider(?!Drown)/,2],
 ['caveman',/^s(?:Caveman|CaveMan)(?!.*Ico)/,0],['scarab',/^sScarab$/,3],
 ['skeleton',/^s(?:Skeleton|FakeBones|BonesLeft|Bone$|Skull$)/,2],
 ['bomb',/^sBomb(?:$|Armed$)/,2],['rope',/^sRope(?:$|Top$|End$)/,0],
 ['whip',/^sWhip/,0],['arrow',/^sArrow(?:Left|Right)$/,0],['arrow',/^sBombArrow/,3],
 ['blood',/^sBlood(?:$|Trail|Spark)/,3],['rubble',/^sRubble(?:$|Small$|Tan|Dark)/,0],
 ['smoke',/^s(?:SmokePuff|Poof)/,2],
 ['shopkeeper',/^sShop(?:Left$|Run|Die|Bounce|Fall|Stun|Throw|Held|DHeld)/,2],
 ['damsel',/^sDamsel(?:Left$|Hold|Die|Bounce|Fall|Run|Stun|Yell|Exit|Kiss)/,3],
 ['giantSpiderHang',/^sGiantSpider(?!Disp)/,2],['ghost',/^sGhost/,2],
 ['explosion',/^sExplosion/,3],['boulder',/^sBoulder/,2],
 ['items',/^s(?:Gold(?:Idol|Bar|Bars|Chunk|Nugget|Egg)$|Ruby(?:Big)?$|Sapphire(?:Big)?$|Emerald(?:Big)?$|Diamond$|Rock$|Jar$|Crate(?:Open)?$|Chest(?:Open)?$|LockedChest(?:Open)?$|Key(?:Left|Right)$|UdjatEye$|Kapala$|BombBag$|BombBox$|Paste$|RopePile$|Spectacles$|Glove$|Cape(?:$|Left|Right|DL|UL|UR|DR|Back)|SpringShoes$|Mitt$|Para(?:Pickup|Open|Used)$|Parachute$|Machete(?:Right|Left|Pre)|Mattock(?:Right|Left|Hit|Pre|Head)|Pistol(?:Right|Left)$|WebCannon[RL]$|Teleporter$|Compass$|Jetpack(?:Right|Left|Back)$|Bow(?:Right|Left)$|Shotgun(?:Right|Left|Blast)|SpikeShoes$|Flare(?:$|Crate|Spark)|Dice(?:[1-6]|Roll)$|Bullet$|Egg$|Slash|WebBall|WebCreate|GoldIdol$|CrystalSkull$|Lamp(?:Red)?Item|Gold$|GoldBig$|Flame(?:$|Trail)|Burn$)/,null],
 ['decor',/^s(?:GiantTikiHead|KaliHead[123]|YellHelp|SmoochHeart|Block$|Web$|RopeGet|BombsGet|ItemGet|SmallCollect|BigCollect)/,null],
 ['decor',['sGTHHole','sScarabDisp','sGiantSpiderDisp','sGoldBarDraw','sGoldBarsDraw','sBall','sChain','sRedArrowDown'],null],
 ['rubble',['sRubbleLush','sRubbleLushSmall'],0]
];
// Hand-selected reduction of the supplied character colours: hat/clothes, outline and skin.
const CREATURE_MAPS={
  rope:ROPE_RAMP,
  compassArrow:{'000000':1,'800000':1,c00000:2,ff4040:3},
  whip:{'120a08':1,'632f1d':2,'8e5925':2},
  arrow:{'261410':1,'632f1d':2,'c87a2c':2,'aa2400':1,'ff4200':2,'808080':3,'c0c0c0':3},
  bat:{'1b0a24':2,'22123d':1,'2b1c45':1,'482b69':1,'f2f0e7':3},
  idol:{'261410':1,'632f1d':2,'c87a2c':2,'ff9519':2,'fff568':3,'fcff21':2,'ffffff':3},
  scarab:{'261410':1,'632f1d':2,'8e5925':2,'c87a2c':2,'ff9519':2,'fff568':3,'fcff21':2,'ffffff':3,'aa2400':1},
  spiderHang:{'000000':1,'131515':1,'202020':1,'404040':2,'5c5c5c':2,'808080':2,'c0c0c0':3,'c00000':3,'ff4040':3},
  giantSpiderHang:{'000000':1,'131515':1,'202020':1,'404040':2,'616161':2,'808080':2,'c0c0c0':3,'c00000':3,'ff4040':3},
  damsel:{'120a08':1,'261410':1,'131313':1,'400000':1,'800000':1,'800080':1,'c00000':1,'ff4040':1,'ffffff':3,'fff568':2,'fcff21':2,'ffd8b5':3,'e3a688':3,'f69679':3,'c87a2c':2,'ff9519':2},
  shopkeeper:{'120a08':1,'202020':1,'404040':2,'737373':2,'808080':2,'c0c0c0':3,'ffd8b5':3,'e3a688':3,'ffffff':3},
  bomb:{'131515':2,'201f1e':1,'404040':2,'808080':3},
  ghost:{'404040':2,'c0c0c0':3,'ffffff':3},
};
// The Ice Caves and Temple keep palette 2 for the local creatures. The keeper
// uses the hero's warm ramp, with the coat and hair in the dark ink.
const WARM_SHOPKEEPER_MAP={
  '120a08':1,'131313':1,'202020':1,'261410':1,'404040':1,'4b4b4b':1,
  '632f1d':1,'737373':2,'808080':2,'8e5925':2,c87a2c:2,ed1c24:2,
  e3a688:2,ffd8b5:3,c0c0c0:3,ffff40:3,ffffff:3,
};
const BOMB_ARROW_MAP={...CREATURE_MAPS.arrow,'131515':1,'201f1e':1,'404040':2,'800000':1,'c00000':1,'ff4040':2,'ff8080':3,'ffc0c0':3};
const BULLET_MAP={'000000':1,'202020':2,'404040':2,'808080':3,'c0c0c0':3};
const HERO_MAP={'120a08':1,'261410':1,'632f1d':1,'8e5925':2,'c87a2c':2,'edaf38':2,'ffd8b5':3,'e3a688':3,'ffffff':3,'4b4b4b':1,'737373':2,'000000':1,'404040':1,'131313':1,'ed1c24':1};
// The body keeps the full silhouette if the accent is dropped.
// Keep the original dark outline readable when the gray layer is skipped.
const TUNNEL_MAP={'131313':1,'202020':1,'261410':1,'120a08':1,'001035':1,'002681':1,'0059a1':3,'68adec':3,'632f1d':2,'8e5925':2,'c87a2c':2};
const TUNNEL_FALLBACK={...TUNNEL_MAP,'404040':1,'4b4b4b':1,'737373':2,'808080':2,ffd8b5:2,ffffff:2,ffff40:2};
// The rear of his coveralls keeps a dark, visible ink on the cave wall.
const TUNNEL_BACK_MAP={...TUNNEL_FALLBACK,'001035':2,'002681':3};
const TUNNEL_BACK=/^sPoseTUNNELTunnel(?:Climb(?:2|3)?|Exit)$/;
const tunnelHeadMap=ice=>({'404040':ice?1:2,'4b4b4b':ice?1:2,'737373':ice?1:2,
  '808080':3,'ffd8b5':3,'ffffff':3,'ffff40':3});
const DAMSEL_MAP={...CREATURE_MAPS.damsel, c00000:1, ff4040:1, fff568:2, fcff21:2,
  c87a2c:2, ff9519:2, f69679:2, e3a688:2, ffd8b5:3, ffffff:3, '131313':1};
// The cape shares yellow with the hair in S3. S0 adds the orange and
// dark ochre shadows while the face keeps its lighter cream.
const DAMSEL_ACCENT={'131313':1, c87a2c:1, ff9519:2, e3a688:3, ffd8b5:3, ffffff:3};
function maskedSprite(im,map){
  return Buffer.alloc(im.w*im.h).map((_,i)=>im.data[4*i+3]>=128 ? map[im.data.subarray(4*i,4*i+3).toString('hex')]??0 : 0);
}
function basicAccents(original,ice,ox,oy){
  const dark=maskedSprite(original,{'120a08':1,'261410':1});
  const lampAndBoots=maskedSprite(original,{'4b4b4b':ice?1:2,'737373':ice?3:2,ffffff:3});
  for(let i=0;i<lampAndBoots.length;i++){
    const x=i%original.w,y=Math.floor(i/original.w);
    if(x<ox-4||x>=ox+4)lampAndBoots[i]=0;
    else if(y>=oy+4&&dark[i])lampAndBoots[i]=dark[i];
  }
  return [[2,lampAndBoots,ice?[15,15,0x21,0x30]:TUNNEL_HEAD],
    [3,maskedSprite(original,{ed1c24:1,ff0000:1}),ordinary[7]]];
}
const WORN_CAPE={'261410':1,'632f1d':1,c87a2c:2,fcff21:2,ffffff:3};
// The jetpack, on the ground and worn: dark blues in half dots, light dots in
// the shine, and its button and caps in the grey row. Ice has a light blue there.
const JET_DARK=new Set(['002157','003471']),JET_SHINE=new Set(['00aeef','6dcff6']);
const JET_METAL={'404040':2,'808080':2,c0c0c0:3,ffffff:3};
// solid: for levels with an altar, see altar-tiles.js.
function jetLayers(original,ice,palette,solid=false){
  const w=original.w,body=Buffer.alloc(w*original.h),metal=Buffer.alloc(w*original.h);
  for(let i=0;i<body.length;i++){
    if(original.data[i*4+3]<128)continue;
    const rgb=original.data.subarray(i*4,i*4+3).toString('hex'),x=i%w,y=Math.floor(i/w);
    if(rgb==='000000')continue;
    if(JET_METAL[rgb])metal[i]=JET_METAL[rgb];
    else if(JET_SHINE.has(rgb)&&ice)metal[i]=2;
    else if(JET_SHINE.has(rgb)&&(solid||!(y&1)&&(x&3)===(y&2)))metal[i]=3;
    else body[i]=JET_DARK.has(rgb)&&!solid?(x+y&1)^1:1;
  }
  return [[1,body,palette[1]],[2,metal,palette[2]]];
}
// The bat: its two darker shades in half dots, the lighter ones solid. The right
// side uses the mirrored dots, so both sides share their tiles.
const BAT_INK={'000000':0,'1b0a24':'half','22123d':'half','2b1c45':1,'482b69':1,f2f0e7:3};
function batPixels(name,original,solid=false){
  const w=original.w;
  return Buffer.alloc(w*original.h).map((_,i)=>{
    if(original.data[i*4+3]<128)return 0;
    const rgb=original.data.subarray(i*4,i*4+3).toString('hex'),ink=BAT_INK[rgb],x=name==='sBatRight'?w-1-i%w:i%w;
    if(ink===undefined)throw Error(`Unknown bat colour in ${name}: ${rgb}`);
    return ink==='half'?solid?1:(x+Math.floor(i/w)&1)^1:ink;
  });
}
const POSE_COLOURS={
  DAMSEL: [3,DAMSEL_MAP,DAMSEL_PALETTE], DAMSEL_HEAD: [0,DAMSEL_ACCENT,SPR[0]], TUNNEL: [0,TUNNEL_FALLBACK,TUNNEL_PALETTE],
};
function narrow(p,w,h){
  let changes=0;
  while(true){
    const counts=Array(w).fill(0);for(let i=0;i<p.length;i++)if(p[i])counts[i%w]++;
    const l=counts.findIndex(v=>v),r=counts.findLastIndex(v=>v);
    if(l<0||r-l<16)return changes;
    const x=counts[l]<=counts[r]?l:r;
    for(let y=0;y<h;y++){if(p[y*w+x])changes++;p[y*w+x]=0;}
  }
}
function split(p,w,h,ox,oy,tight=false){
  const on=(x,y)=>x>=0&&x<w&&y>=0&&y<h?p[y*w+x]:0;
  let L=w,R=-1;
  for(let i=0;i<p.length;i++)if(p[i]){L=Math.min(L,i%w);R=Math.max(R,i%w);}
  if(R<0)return [];
  const columns=Math.ceil((R-L+1)/8);let best;
  for(let start=R+1-columns*8;start<=L;start++){
    const parts=[];
    for(let c=0;c<columns;c++){
      const x=start+c*8;let y=0;
      while(y<h){
        if(!Array.from({length:8},(_,i)=>on(x+i,y)).some(Boolean)){y++;continue;}
        const p=Buffer.alloc(128);for(let j=0;j<16;j++)for(let i=0;i<8;i++)p[j*8+i]=on(x+i,y+j);
        parts.push({dx:x-ox,dy:y-oy,p});y+=16;
      }
    }
    const score=parts.length*100+(tight?L-start:Math.abs(start-ox)%8);
    if(!best||score<best.score)best={parts,score};
  }
  return best.parts;
}
function canonical(p){
  const variants=[];
  for(let flip=0;flip<4;flip++){
    const data=Buffer.alloc(128);
    for(let y=0;y<16;y++)for(let x=0;x<8;x++)data[y*8+x]=p[(flip&2?15-y:y)*8+(flip&1?7-x:x)];
    variants.push({key:data.toString('latin1'),data,flip:flip<<6});
  }
  variants.sort((a,b)=>Buffer.compare(a.data,b.data));return variants[0];
}
const PICKUP_ICON = /^s(?:Bombs|Rope|Item)Get$/;
const PICKUP_WARM = { '000000': 1, ffff40: 2 };

function gather(src,ice=false,warmShop=ice,area=0,itemPalettes=SPR,blockLook,matchItems=false){
  const animations=[],global=new Map(),seen=new Set(),order=[],excluded=[];let clipped=0;
  const poses=poseSources(src);
  const worn=Object.values(WORN).map(([name])=>wearName(name));
  for(const [group,selection,forced] of [...GROUPS,['hero',poseNames,0],['heroHead',heroHeads,2],['worn',worn],['compassArrow',Object.values(COMPASS_ARROWS),3]]){
    const names=Array.isArray(selection)?selection:[...src.sprites.keys()].filter(n=>selection.test(n));
    for(const name of names){
      if(seen.has(name))continue;seen.add(name);
      const m=poses.sprites.get(name)??src.sprites.get(name);if(!m)throw Error(`Missing sprite ${name}`);
      order.push({name,group});
      if(UNUSED_SPRITES[name]){excluded.push({name,frames:m.n,reason:UNUSED_SPRITES[name]});continue;}
      const count=name==='sSmallCollect'?10:name==='sScarabDisp'?1:m.n;
      if(count<m.n)excluded.push({name,first:count,frames:m.n-count,reason:name==='sScarabDisp'?'Transition displays oSprite with image_speed=0 (oSprite.gml:5, oTransition.gml:97,178)':'Shop marker cimg is 0–9 (oItem.gml:460–462, oDamsel.gml:477–479); oSmallCollect is never created in active code'});
      const originals=Array.from({length:count},(_,i)=>poses.pictures.get(name)?.(i)??src.sprite(name,i));
      const block=name==='sBlock',crate=/^sCrate(?:Open)?$/.test(name);
      const colors=gem(name,true),item=matchItems?itemColour(name,originals,area,itemPalettes):undefined;
      const head=group==='heroHead',basicHead=m.variant==='BASIC_HEAD';
      const cape=name.startsWith('sWearCape'),jet=/^s(?:WearJet|Jetpack(?:Right|Left)$)/.test(name);
      const poseColours=m.variant==='TUNNEL_HEAD'?[2,tunnelHeadMap(ice),ice?TUNNEL_ICE_HEAD:TUNNEL_HEAD]:TUNNEL_BACK.test(name)?[0,TUNNEL_BACK_MAP,TUNNEL_PALETTE]:POSE_COLOURS[m.variant];
      const wall=WALL_SPRITES.test(name),warmKeeper=warmShop&&group==='shopkeeper';
      const pal=cape?3:jet||wall?1:item?.pal??colors?.pal??poseColours?.[0]??(/^s(?:GoldIdol|CrystalSkull)$/.test(name)?(name==='sGoldIdol'?3:2):block?2:crate||warmKeeper?0:forced??choose(histogram(originals,true),SPR,true)),frames=[];
      const inks=cape?itemPalettes[3]:item?.inks??poseColours?.[2]??SPR[pal];
      for(let i=0;i<count;i++){
        const map=colors?.map??poseColours?.[1]??(warmKeeper?WARM_SHOPKEEPER_MAP:group==='hero'?HERO_MAP:name==='sGoldIdol'?CREATURE_MAPS.idol:/^sBombArrow/.test(name)?BOMB_ARROW_MAP:name==='sBullet'?BULLET_MAP:block?{'272018':1,'493c2f':1,'70674e':2,'ad9b68':3}:crate?{'2c1613':1,'7b5443':1,'b7875c':2,'e4c072':3}:CREATURE_MAPS[group]);
        const original=block&&blockLook?blockLook.original:originals[i];
        const warmIcon = i === 0 && PICKUP_ICON.test(name);
        const p=warmIcon?maskedSprite(original,PICKUP_WARM):cape?maskedSprite(original,WORN_CAPE):item?quantize(original,inks,true,item.map):wall?wallSprite(name,original):group==='bat'?batPixels(name,original):m.variant==='TUNNEL_HEAD'||m.variant==='TUNNEL'||m.variant==='DAMSEL_HEAD'?maskedSprite(original,map):digits(`${name}-${i}`,m.w,m.h)||quantize(original,inks,true,map);
        const formerDamsel=group==='damsel'?Buffer.from(p):null;
        if(formerDamsel)damselBody(original,p);
        if(m.variant==='DAMSEL'||m.variant==='DAMSEL_HEAD')for(const i of damselOutline(original).rim)p[i]=0;
        if(group==='hero'){
          const rim=m.variant==='DAMSEL'?damselOutline(original).rim:null;
          for(let i=0;i<p.length;i++)if(!p[i]&&original.data[4*i+3]>=128&&!rim?.has(i)){
            const key=original.data.subarray(4*i,4*i+3).toString('hex');
            p[i]=map[key]||1;
          }
        }
        if(head&&!basicHead)clipped+=narrow(p,m.w,m.h);
        const layers=jet?jetLayers(original,ice,itemPalettes):basicHead?basicAccents(original,ice,m.ox,m.oy):block&&blockLook?blockLayers(blockLook.p,area,itemPalettes):
          [[warmIcon?0:pal,p,warmIcon?itemPalettes[0]:group==='ghost'?GHOST_PALETTE:item?itemPalettes[pal]:inks]];
        if(item?.glint&&!jet){
          const glint=maskedSprite(original,item.glint);
          glint.forEach((ink,i)=>{if(ink)p[i]=0;});
          layers.push([2,glint,itemPalettes[2]]);
        }
        const indices=(block&&blockLook)||(layers.length>1&&!basicHead)
          ? Buffer.from(p).map((_,i)=>layers.reduce((ink,[,q])=>q[i]||ink,0)) : p;
        const parts=layers.flatMap(([palette,indices])=>split(formerDamsel??indices,m.w,m.h,m.ox,m.oy,head).map(part=>{
          if(formerDamsel)for(let i=0;i<128;i++){
            const x=part.dx+m.ox+(i&7),y=part.dy+m.oy+(i>>3);
            part.p[i]=x>=0&&x<m.w&&y>=0&&y<m.h?indices[y*m.w+x]:0;
          }
          const t=canonical(part.p);global.set(t.key,t.data);
          return {dx:part.dx,dy:part.dy,key:t.key,attr:palette|t.flip};
        }));
        if(group==='compassArrow'&&parts.length!==1)throw Error('Compass arrow exceeds one OAM piece: '+name);
        const top=Math.min(0,...parts.map(t=>t.dy)),bottom=Math.max(0,...parts.map(t=>t.dy+16));
        const lines=Array.from({length:bottom-top},(_,j)=>parts.filter(t=>top+j>=t.dy&&top+j<t.dy+16).length),max=Math.max(0,...lines);
        if((group==='hero'&&max>3||head&&max>2))throw Error(`Hero frame ${name}-${i} exceeds its sprite limit`);
        const rendered=image(m.w,m.h);
        for(const [,indices,palette] of layers)blit(rendered,render(indices,m.w,m.h,palette,true),0,0);
        frames.push({original,p:indices,rendered,parts,lines,top,max,multi:layers.length>1});
      }
      const timing=timingFor(m.timing??name,count);
      animations.push({name,group,pal,frames,ox:m.ox,oy:m.oy,duration:timing[0].steps[0][1],loop:timing[0].loop,timing,variant:m.variant});
    }
  }
  const frames = pictures.map(([pal, rows]) => {
    const p = Buffer.from(rows.replaceAll(' ', ''), 'ascii').map(n => n - 48);
    const pair = Buffer.concat([p, Buffer.alloc(64)]), key = pair.toString('latin1');
    global.set(key, pair);
    const original = render(p, 8, 8, SPR[pal], true);
    return { original, p, rendered: original, parts: [{dx:-4,dy:-4,key,attr:pal}], top:-4, lines:Array(16).fill(1), max:1 };
  });
  const timing = timingFor(SPRITE, frames.length);
  order.push({name:SPRITE,group:'particles'});
  animations.push({name:SPRITE,group:'particles',pal:1,frames,ox:4,oy:4,duration:4,loop:false,timing});
  return {animations,global,clipped,order,excluded};
}
function encodePairs(keys,global){
  const chr=Buffer.alloc(8192);
  keys.forEach((k,n)=>{
    const p=global.get(k),addr=(n>>7)*4096+(n&127)*32;
    planar(p.subarray(0,64)).copy(chr,addr);planar(p.subarray(64)).copy(chr,addr+16);
  });return chr;
}
function pack(gathered){
  const pages=[];
  // Each complete animation stays in one page. A page obeys both one-byte table limits.
  for(const a of gathered.animations){
    const keys=new Set(a.frames.flatMap(f=>f.parts.map(t=>t.key)));
    if(keys.size>256||a.frames.length>255)throw Error(`Animation too large: ${a.name}`);
    let page=pages.at(-1);
    if(!page||a.variant&&!page.animations[0].variant||new Set([...page.keys,...keys]).size>256||page.count+a.frames.length>255||page.animationCount+a.timing.length>255){page={keys:new Set(),count:0,animationCount:0,animations:[]};pages.push(page);}
    for(const k of keys)page.keys.add(k);
    page.count+=a.frames.length;page.animationCount+=a.timing.length;page.animations.push(a);
  }
  return pages;
}
function encodePage(page,global,types,actionMap,index){
  const keys=[...page.keys],lookup=new Map(keys.map((k,i)=>[k,i])),frames=[],anims=[],meta={};
  for(const a of page.animations){
    const ids=[];
    for(const f of a.frames){
      const bytes=Buffer.alloc(1+f.parts.length*4);bytes[0]=f.parts.length;
      f.parts.forEach((t,i)=>{
        if(t.dx < -128||t.dx>127||t.dy < -128||t.dy>127)throw Error('Sprite origin offset out of range');
        const n=lookup.get(t.key);bytes.set([t.dy&255,(n&127)<<1|n>>7,t.attr,t.dx&255],1+4*i);
      });
      const id=a.group==='heroHead'&&f.parts.length?-1:frames.findIndex(b=>b.equals(bytes));ids.push(id<0?frames.length:id);if(id<0)frames.push(bytes);
    }
    const type=types.get(a.name),action=actionMap.get(a.name);
    const states={};
    for(const t of a.timing){
      const act=t.name==='default'?action:actionMap.get(a.name+'@'+t.name),steps=Buffer.from(t.steps.flatMap(([i,d])=>[ids[i],d]));
      anims.push({type,action:act,steps,loop:t.loop,name:a.name,state:t.name});
      states[t.name]={...t,action:act};
    }
    meta[a.name]={page:index,type,action,frames:ids,origin:[a.ox,a.oy],palette:a.pal,duration:a.duration,loop:a.loop,states,scanlines:a.frames.map(f=>({top:f.top,counts:f.lines,max:f.max}))};
  }
  const fhead=Buffer.alloc(1+2*frames.length);fhead[0]=frames.length;let at=fhead.length;
  for(let i=0;i<frames.length;i++){fhead.writeUInt16LE(at,1+2*i);at+=frames[i].length;}
  anims.sort((a,b)=>a.type-b.type||a.action-b.action);
  const ahead=Buffer.alloc(1+6*anims.length);ahead[0]=anims.length;at=ahead.length;
  anims.forEach((a,i)=>{const off=1+6*i;ahead.set([a.type,a.action,a.steps.length/2,Number(a.loop)],off);ahead.writeUInt16LE(at,off+4);at+=a.steps.length;meta[a.name].states[a.state].animation=i;if(a.state==='default')meta[a.name].animation=i;});
  return {chr:encodePairs(keys,global),frames:Buffer.concat([fhead,...frames]),anims:Buffer.concat([ahead,...anims.map(a=>a.steps)]),meta,pairs:keys.length,frameCount:frames.length};
}
// Keep the review's OAM geometry when the bat uses a second palette.
function paintMines(gathered,palettes){
  for(const a of gathered.animations){
    const bat=/^sBat(?:Left|Right)$/.test(a.name),bomb=a.group==='bomb',dice=/^sDice(?:[1-6]|Roll)$/.test(a.name);
    if(bat)a.flex=true;
    if(dice)a.pal=3;
    for(const f of a.frames){
      const {w,h}=f.original;
      if(bat||bomb){
        const source=f.p;
        const parts=split(source,w,h,a.ox,a.oy).flatMap(part=>bat?[
          {...part,p:part.p.map(n=>n===1?1:0),pal:a.pal},
          {...part,p:part.p.map(n=>n===2?1:n===3?3:0),pal:2}
        ]:[{...part,p:part.p.map(n=>n===3?2:n),pal:a.pal}]);
        f.parts=parts.filter(part=>part.p.some(Boolean)).map(part=>{
          const t=canonical(part.p);gathered.global.set(t.key,t.data);
          return {dx:part.dx,dy:part.dy,key:t.key,attr:part.pal|t.flip};
        });
        f.p=source.map(n=>n===2&&bat?1:n===3&&bomb?2:n);
        f.lines=f.lines.map((_,i)=>f.parts.filter(t=>f.top+i>=t.dy&&f.top+i<t.dy+16).length);
        f.max=Math.max(0,...f.lines);
        f.rendered=bat
          ?blit(render(source.map(n=>n===1?1:0),w,h,palettes[a.pal],true),
                render(source.map(n=>n===2?1:n===3?3:0),w,h,palettes[2],true),0,0)
          :render(f.p,w,h,palettes[a.pal],true);
      }else{
        if(dice)f.parts=f.parts.map(part=>({...part,attr:(part.attr&~3)|3}));
        if(a.variant!=='BASIC_HEAD'&&!f.multi)f.rendered=render(f.p,w,h,a.variant==='TUNNEL_HEAD'?TUNNEL_HEAD:POSE_COLOURS[a.variant]?.[2]??(a.group==='ghost'?GHOST_PALETTE:palettes[a.pal]),true);
      }
    }
  }
  const used=new Set(gathered.animations.flatMap(a=>a.frames.flatMap(f=>f.parts.map(p=>p.key))));
  for(const key of gathered.global.keys())if(!used.has(key))gathered.global.delete(key);
}
function sprites(src,themed=false,ice=false,warmShop=ice,area=0,blockLook){
  if(themed&&!blockLook){const bg=background(src,true);blockLook=bg.looks[bg.names.sBlock];}
  const itemPalettes=themed?ordinary.slice(4):area===2?ICE_SPR:area===3?TEMPLE_SPR:SPR;
  const gathered=gather(src,ice,warmShop,area,itemPalettes,blockLook,themed||area!==0||!!blockLook),pages=pack(gathered),types=new Map(),actionMap=new Map();
  let next=128;let thing={};try{thing=Object.fromEntries(Object.entries(require('./things').THING).filter(([,id])=>id<MINE_THING_LIMIT));}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
  const heroActions={sStandLeft:0,sRunLeft:1,sJumpLeft:2,sFallLeft:3,sClimbUp:4,sDieL:5};
  const aliases={sGlove:'gloves',sCape:'capePickup',sMacheteRight:'machete',sMacheteLeft:'machete',sMattockRight:'mattock',sMattockLeft:'mattock',sPistolRight:'pistol',sPistolLeft:'pistol',sWebCannonR:'webCannon',sWebCannonL:'webCannon',sJetpackRight:'jetpack',sJetpackLeft:'jetpack',sBowRight:'bow',sBowLeft:'bow',sShotgunRight:'shotgun',sShotgunLeft:'shotgun',sKeyRight:'key',sKeyLeft:'key'};
  const groupTypes=new Map(),actions=new Map();
  for(const a of gathered.order){
    if(!groupTypes.has(a.group))groupTypes.set(a.group,thing[a.group]??(a.group==='skeleton'?thing.fakeBones:undefined)??next++);
    const item=a.name[1].toLowerCase()+a.name.slice(2),type=a.group==='items'?(thing[aliases[a.name]||item]??groupTypes.get(a.group)):groupTypes.get(a.group);
    types.set(a.name,type);
    if(!actions.has(type))actions.set(type,a.group==='hero'?6:0);
    const action=a.group==='hero'&&heroActions[a.name]!==undefined?heroActions[a.name]:actions.get(type);
    if(!(a.group==='hero'&&heroActions[a.name]!==undefined))actions.set(type,action+1);
    if(action>255||type>255)throw Error('Sprite type/action overflow');
    actionMap.set(a.name,action);
  }
  // Allocate extra state actions after reserving all former default actions.
  for(const a of gathered.animations)for(const t of a.timing.slice(1)){
    const type=types.get(a.name),action=actions.get(type);actions.set(type,action+1);
    if(action>255)throw Error('Sprite state action overflow');
    actionMap.set(a.name+'@'+t.name,action);
  }
  const encoded=pages.map((p,i)=>encodePage(p,gathered.global,types,actionMap,i));
  const meta=Object.assign({},...encoded.map(p=>p.meta));
  const palettes=themed?ordinary.slice(4):SPR;
  if(themed){
    // The legacy pages retain the shared frame IDs. The window pack carries
    // the new pieces without running out of indices in the first legacy page.
    paintMines(gathered,palettes);
    for(const a of gathered.animations){
      meta[a.name]={...meta[a.name],palette:a.pal,scanlines:a.frames.map(f=>({top:f.top,counts:f.lines,max:f.max}))};
    }
  }
  const hudHeart = themed ? ['left', 'right'].map(side => digits('mine-heart-' + side, 8, 16)) : undefined;
  return {...gathered,pages:encoded,meta,palettes,hudHeart};
}
module.exports={sprites,gather,jetLayers,batPixels,SPR,ICE_SPR,TEMPLE_SPR,HERO,HERO_MAP,GHOST_PALETTE,COMPASS_ARROWS,split,canonical,pack,encodePage};
