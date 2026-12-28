// Moving art for the title, transitions, ending and credits. Source names
// come from the supplied room objects; tally pictures use oSprite's frame 0.
const fs=require('fs'),path=require('path');
const {image,blit,crop,scale}=require('./art-images');
const {encodePng}=require('./art-png');
const {histogram,choose,quantize,render}=require('./art-colour');
const {SPR,split,canonical}=require('./sprites-mines');
const {TUNNEL_HEAD:TUNNEL_ROW}=require('./hero-poses');
const {planar}=require('./tiles-mines');
const {compactBanks}=require('./art-area');
const {damselOutline,damselEyes,hairNear}=require('./art-damsel');
const {stepsFor}=require('./art-timing');
const {tag}=require('./art-preview');
const {fill}=require('./art-screens');
// Front rooms can reserve palette 3 for the red dress and heart. The
// hero and carried objects still use their established warm/grey palettes.
const FRONT_SPR=[SPR[0],[15,0x01,0x11,0x2a],SPR[2],[15,0x06,0x16,0x37]];
// The title/transition/ending room has room for a skin/wood palette. The
// original front palette stays available for the credit riders and foliage.
const WARM_FRONT_SPR=[FRONT_SPR[0],FRONT_SPR[1],[15,0x07,0x17,0x37],FRONT_SPR[3]];
const TUNNEL_FRONT_SPR=[FRONT_SPR[0],FRONT_SPR[1],TUNNEL_ROW,FRONT_SPR[3]];
const BETWEEN_SPR=[FRONT_SPR[0],[15,0x01,0x21,0x2a],TUNNEL_FRONT_SPR[2],[15,0x06,0x16,0x28]];
const WARM_SCREENS=['ending'];
const TUNNEL_SCREENS=['title','ending3','scores','credits','credits1','credits2'];
const BETWEEN_SCREENS=['transition1','transition2','transition3','transition4'];
const CHEST_MAP={'000000':1,'2c1613':1,'7b5443':2,'b7875c':3,'926f51':2,'e4c072':3};
const ACTORS=['oTunnelMan','oPDummy','oPDummy2','oPDummy3','oPDummy4','oPDummy5','oDamselKiss','oCamel','oCaravan','oBigChest','oBigTreasure','oTreasureSil','oPlayerSil','oVolcanoFlame','oFlare','oFlareSpark','oBall2','oChain2','oCape','oPoof','oBurn','oLavaDrip','oFlame','oMagma','oShrubScroll','oPalmTreeScroll','oHighscores','oHeart'];
const LARGE_BACKGROUNDS=['sLavaSpray','sEndPlat','sMoon'];
function references(src,objects){
  const names=new Map();
  for(const object of objects){
    const file=path.join(src.root,'objects',object+'.gml'),lines=fs.readFileSync(file,'utf8').split(/\r?\n/);
    for(const [i,line] of lines.entries())for(const match of line.matchAll(/\bs[A-Z]\w*\b/g)){
      const name=match[0];if(!src.sprites.has(name)||LARGE_BACKGROUNDS.includes(name))continue;
      const refs=names.get(name)??[];const ref=`objects/${object}.gml:${i+1}`;if(!refs.includes(ref))refs.push(ref);names.set(name,refs);
    }
  }
  return names;
}
function timing(name,count){
  if(count===1)return [{name:'default',rate:0,loop:false,source:'Static source picture',steps:[[0,2]]}];
  let rate=0.5,loop=true,source='Representative source rate; runtime chooses frames',estimated=true;
  if(/^sCamel|^sCaravan/.test(name)){source='objects/oCamel.gml:4; objects/oCaravan.gml:9';estimated=false;}
  if(name==='sVolcanoFlame'){rate=0.3;loop=false;source='objects/oVolcanoFlame.gml:4,23';estimated=false;}
  if(name==='sTunnelExit'){loop=false;source='objects/oPDummy.gml:99–105 and oPlayer1 exit rate';}
  if(name==='sTunnelClimb2'||name==='sDamselClimb2'){rate=0.6;source='objects/oPDummy5.gml:7–10';estimated=false;}
  if(name==='sPlayerSil'){rate=1;source='objects/oPlayerSil.gml:1–22; no explicit image_speed';}
  const rule={name:'default',rate,loop,source,estimated};return [{...rule,steps:stepsFor(count,rule)}];
}
const BROWN={'000000':1,'261410':1,'632f1d':1,'8f551b':1,'8e5925':2,'c87a2c':2,'ff9519':2,'fff568':3,'fcff21':3,'ffffff':3,'ffd8b5':3,'e3a688':3};
const TUNNEL_HEAD={'131313':1,'202020':1,'261410':1,'404040':2,'4b4b4b':2,'737373':2,'808080':2,'632f1d':1,'8e5925':3,'120a08':1,'ffd8b5':3,'ffffff':3,'c0c0c0':3};
const TUNNEL_BLUE={'001035':1,'002681':1,'0059a1':2,'68adec':2,'131313':1,'202020':1,'261410':1,'404040':1,'808080':2,'632f1d':1,'8e5925':1,'120a08':1,'ffd8b5':2,'ffffff':2,'c0c0c0':2,'4b4b4b':1,'737373':1,'000000':1};
const DRESS={'131313':1,'261410':1,'120a08':1,'400000':1,'800000':1,'800080':1,'c00000':2,'ff4040':2,'ffffff':3,'ffd8b5':3,'e3a688':3,'f69679':3,'fff568':3,'fcff21':3,'ff9519':3,'c87a2c':3};
const HEART={'400000':1,'c00000':2,'ff0000':2,'ff4040':3};
const LEAVES={'406618':3,'8dc63f':3,'558620':3,'29420f':1,'00200e':1,'003818':1,'261410':1,'632f1d':1,'8e5925':1,'401f13':1,'160c0a':1};
function bandPieces(im,m,bands){
  const pieces=[];
  for(const [start,end,palette,map,alignEnd] of bands){
    const first=alignEnd?end-Math.ceil((end-start)/16)*16:start;
    for(let y=first;y<end;y+=16)for(let x=0;x<m.w;x+=8){
      const part=image(8,16);
      for(let Y=0;Y<16;Y++)for(let X=0;X<8;X++)if(y+Y>=start&&y+Y<end&&x+X<m.w){
        const at=((y+Y)*m.w+x+X)*4;im.data.copy(part.data,(Y*8+X)*4,at,at+4);
      }
      if(part.data.some((v,i)=>i%4===3&&v>=128))pieces.push({dx:x-m.ox,dy:y-m.oy,im:part,palette,map});
    }
  }
  return pieces;
}
function convert(src,name,count,global){
  const m=src.sprites.get(name),originals=Array.from({length:count},(_,i)=>src.sprite(name,i));
  const brown=/^s(?:Camel|Caravan|BigChest|BigTreasure)/.test(name),tunnel=/^sTunnel/.test(name),damsel=/^sDamsel/.test(name)&&m.w<=16;
  const pal=name==='sSmoochHeart'?3:tunnel?2:damsel?0:brown?0:choose(histogram(originals,true),FRONT_SPR,true);
  const frames=originals.map(original=>{
    const rendered=image(m.w,m.h),p=Buffer.alloc(m.w*m.h),parts=[];
    let pieces;
    // Separate hats/faces from blue trousers or red dresses without adding
    // overlapping 8x16 entries on the same scanline.
    if(tunnel&&m.w<=16&&m.h>=16)pieces=bandPieces(original,m,[[0,8,2,TUNNEL_HEAD,true],[8,m.h,1,TUNNEL_BLUE,false]]);
    else if(damsel&&m.h>=16)pieces=bandPieces(original,m,[[0,8,0,BROWN,true],[8,m.h,3,DRESS,false]]);
    else if(name==='sShrub')pieces=bandPieces(original,m,[[0,12,1,LEAVES,true],[12,m.h,0,BROWN,false]]);
    else if(name==='sCamelTunnel')pieces=bandPieces(original,m,[[0,8,2,TUNNEL_HEAD,true],[8,16,1,TUNNEL_BLUE,true],[16,m.h,0,BROWN,false]]);
    else {
      const shape=quantize(original,FRONT_SPR[pal],true);
      pieces=split(shape,m.w,m.h,m.ox,m.oy).map(piece=>{
        const im=crop(original,piece.dx+m.ox,piece.dy+m.oy,8,16);
        let palette=brown?0:m.w>16||m.h>16?choose(histogram([im],true),FRONT_SPR,true):pal,map=brown?BROWN:name==='sSmoochHeart'?HEART:undefined;
        if(name==='sPalmTree'){
          const green=im.data.some((_,i)=>i%4===0&&im.data[i+3]>=128&&im.data[i+1]>im.data[i]*1.2&&im.data[i+1]>im.data[i+2]*1.2);
          palette=green?1:0;map=green?LEAVES:BROWN;
        }
        return {...piece,im,palette,map};
      });
    }
    for(const piece of pieces){
      const x=piece.dx+m.ox,y=piece.dy+m.oy,indices=quantize(piece.im,FRONT_SPR[piece.palette],true,piece.map),c=canonical(indices);global.set(c.key,c.data);
      for(let iy=0;iy<16;iy++)for(let ix=0;ix<8;ix++)if(indices[iy*8+ix]&&x+ix>=0&&x+ix<m.w&&y+iy>=0&&y+iy<m.h)p[(y+iy)*m.w+x+ix]=indices[iy*8+ix];
      blit(rendered,render(indices,8,16,FRONT_SPR[piece.palette],true),x,y);
      parts.push({dx:piece.dx,dy:piece.dy,key:c.key,attr:piece.palette|c.flip});
    }
    const top=Math.min(0,...parts.map(t=>t.dy)),bottom=Math.max(0,...parts.map(t=>t.dy+16)),lines=Array.from({length:bottom-top},(_,i)=>parts.filter(t=>top+i>=t.dy&&top+i<t.dy+16).length),max=Math.max(0,...lines);
    return {original,rendered,p,parts,top,lines,max};
  });
  return {name,pal,frames,ox:m.ox,oy:m.oy,timing:timing(name,count)};
}
const TUNNEL_SKIN={'131313':1,'202020':1,'404040':2,'4b4b4b':1,'261410':1,'120a08':1,'632f1d':1,'8e5925':3,'737373':3,'808080':3,'c0c0c0':3,'ffd8b5':3,'ffffff':3,'ffff40':3};
const SADDLE={'400000':1,'800000':1,'c00000':2,'ff4040':2,'ff0000':2};
function sourceHex(im,i){return im.data.subarray(i*4,i*4+3).toString('hex');}
function bluePixel(im,i){const at=i*4,[r,g,b,a]=im.data.subarray(at,at+4);return a>=128&&b>r*1.4&&b>g*1.05&&b>40;}
// The three source camel variants share one mount and saddle. Extract that
// common artwork once per source frame, retaining each old rider's colours.
function mendCamelFrame(src,a,old,index,global,fixFace=false){
  const original=old.original,{w,h}=original,variants=['sCamel','sCamelDamsel','sCamelTunnel'].map(n=>src.sprite(n,index)),body=Buffer.alloc(w*h),saddle=Buffer.alloc(w*h),rider=Array.from({length:4},()=>Buffer.alloc(w*h)),parts=[];
  const brown=quantize(original,FRONT_SPR[0],true,BROWN),red=quantize(original,FRONT_SPR[3],true,SADDLE);
  for(let i=0;i<body.length;i++){
    const at=i*4,x=i%w,y=Math.floor(i/w),colour=sourceHex(original,i),same=original.data[at+3]>=128&&variants.every(im=>im.data[at+3]>=128&&sourceHex(im,i)===colour);
    if(same&&Object.hasOwn(SADDLE,colour))saddle[i]=red[i];
    else if(same&&Object.hasOwn(BROWN,colour)&&(x<17||x>=35||y>=24||y>=15))body[i]=brown[i];
  }
  for(const part of old.parts){
    const tile=global.get(part.key),pal=part.attr&3;
    for(let y=0;y<16;y++)for(let x=0;x<8;x++){
      const X=part.dx+a.ox+x,Y=part.dy+a.oy+y,i=Y*w+X,v=tile[(part.attr&128?15-y:y)*8+(part.attr&64?7-x:x)];
      if(v&&X>=0&&X<w&&Y>=0&&Y<h&&!body[i]&&!saddle[i])rider[pal][i]=v;
    }
  }
  let headEnd=8;
  if(fixFace){
    // The camel gait compresses and stretches the hair. The first blue
    // clothes row marks the end of the source head in every pose.
    const firstBlue=Array.from({length:w*h},(_,i)=>i).find(i=>bluePixel(original,i));
    headEnd=Math.floor(firstBlue/w);
    const skin=quantize(original,TUNNEL_FRONT_SPR[2],true,TUNNEL_SKIN);
    for(let i=0;i<headEnd*w;i++){
      if(!skin[i]||body[i]||saddle[i])continue;
      for(const layer of rider)layer[i]=0;
      rider[2][i]=skin[i];
    }
  }
  function add(p,pal,bandEnd){
    let pieces;
    if(bandEnd!==undefined){
      const first=bandEnd-16;pieces=[];
      for(let x=0;x<w;x+=8){const data=Buffer.alloc(128);
        for(let y=0;y<16;y++)for(let X=0;X<8;X++)if(first+y>=0&&first+y<h&&x+X<w)data[y*8+X]=p[(first+y)*w+x+X];
        if(data.some(Boolean))pieces.push({dx:x-a.ox,dy:first-a.oy,p:data});
      }
    }else pieces=split(p,w,h,a.ox,a.oy);
    for(const piece of pieces){const c=canonical(piece.p);global.set(c.key,c.data);parts.push({dx:piece.dx,dy:piece.dy,key:c.key,attr:pal|c.flip});}
  }
  for(let i=0;i<body.length;i++)if(rider[0][i])body[i]=rider[0][i];
  add(body,0);add(saddle,3);
  for(let pal=1;pal<4;pal++)if(rider[pal].some(Boolean))add(rider[pal],pal,a.name==='sCamelTunnel'&&pal===2?headEnd:a.name==='sCamelTunnel'&&pal===1?16:undefined);
  const rendered=image(w,h),p=Buffer.alloc(w*h);
  for(const part of parts){
    const tile=global.get(part.key),indices=Buffer.alloc(128),x0=part.dx+a.ox,y0=part.dy+a.oy;
    for(let y=0;y<16;y++)for(let x=0;x<8;x++){
      const v=tile[(part.attr&128?15-y:y)*8+(part.attr&64?7-x:x)];indices[y*8+x]=v;
      if(v)p[(y0+y)*w+x0+x]=v;
    }
    blit(rendered,render(indices,8,16,(fixFace?TUNNEL_FRONT_SPR:FRONT_SPR)[part.attr&3],true),x0,y0);
  }
  const top=Math.min(0,...parts.map(t=>t.dy)),bottom=Math.max(0,...parts.map(t=>t.dy+16)),lines=Array.from({length:bottom-top},(_,i)=>parts.filter(t=>top+i>=t.dy&&top+i<t.dy+16).length);
  return {original,rendered,p,parts,top,lines,max:Math.max(0,...lines)};
}
function layeredFrame(original,a,layers,palettes,global){
  const {w,h}=original,rendered=image(w,h),p=Buffer.alloc(w*h),parts=[];
  for(const [pal,indices] of layers.entries()){
    const pieces=split(indices,w,h,a.ox,a.oy);
    for(const piece of pieces){const c=canonical(piece.p);global.set(c.key,c.data);blit(rendered,render(piece.p,8,16,palettes[pal],true),piece.dx+a.ox,piece.dy+a.oy);parts.push({dx:piece.dx,dy:piece.dy,key:c.key,attr:pal|c.flip});}
    for(let i=0;i<indices.length;i++)if(indices[i])p[i]=indices[i];
  }
  const top=Math.min(0,...parts.map(t=>t.dy)),bottom=Math.max(0,...parts.map(t=>t.dy+16)),lines=Array.from({length:bottom-top},(_,i)=>parts.filter(t=>top+i>=t.dy&&top+i<t.dy+16).length);
  return {original,rendered,p,parts,top,lines,max:Math.max(0,...lines)};
}
function mendAnimation(src,a,global){
  const tunnel=/^sTunnel/.test(a.name),camel=/^sCamel/.test(a.name),chest=/^sBigChest/.test(a.name);
  if(!tunnel&&!camel&&!chest)return a;
  const palettes=camel?FRONT_SPR:tunnel?TUNNEL_FRONT_SPR:WARM_FRONT_SPR;
  const frames=a.frames.map((old,index)=>{
    if(camel)return mendCamelFrame(src,a,old,index,global);
    const original=old.original,layers=Array.from({length:4},()=>Buffer.alloc(original.w*original.h));
    if(tunnel){
      const skin=quantize(original,palettes[2],true,TUNNEL_SKIN),clothes=quantize(original,palettes[1],true,TUNNEL_BLUE);
      for(let i=0;i<skin.length;i++){if(bluePixel(original,i))layers[1][i]=clothes[i];else layers[2][i]=skin[i];}
    }else layers[2]=quantize(original,palettes[2],true,CHEST_MAP);
    return layeredFrame(original,a,layers,palettes,global);
  });
  return {...a,pal:tunnel||chest?2:0,frames,paletteSet:camel?'default':tunnel?'tunnel':'warm'};
}
const BETWEEN_GEMS={
  Emerald:{palette:1,map:{'00200e':1,'003818':1,'007236':3,'406618':3,'8dc63f':3,'fff568':3,'ffffff':3}},
  Sapphire:{palette:1,map:{'002157':1,'003471':1,'0072bc':2,'00aeef':2,'6dcff6':2,'ffffff':2}},
  Ruby:{palette:3,map:{'120a08':1,'400000':1,'800000':1,'c00000':2,'ff4040':2,'f69679':2,'ffffff':2}}
};
const YELLOW_HAIR=new Set(['fff568','fcff21']);
const RED_DRESS=new Set(['400000','800000','800080','c00000','ff4040']);
const OUTER_DAMSEL={'ff9519':3,'c87a2c':2,'ffffff':3};
function betweenTunnelBackdrop(a,out){
  const {original}=a.frames[0];
  const map={'202020':2,'404040':3,'4b4b4b':3,'808080':3};
  const grey=Buffer.alloc(16*16).map((_,i)=>original.data[4*i+3]>=128 ? map[sourceHex(original,i)]??0 : 0);
  // His hair and the steel of the pick are static. Reserve the sprites
  // for the face and overalls so there is room for the rescued damsel.
  const tiles=[];
  for(let y=0;y<16;y+=8)for(let x=0;x<16;x+=8){
    const pixels=Buffer.alloc(64);
    for(let row=0;row<8;row++)grey.copy(pixels,row*8,(y+row)*16+x,(y+row)*16+x+8);
    tiles.push(planar(pixels));
  }
  fs.writeFileSync(path.join(out,'between-man.chr'),Buffer.concat(tiles));
}
function betweenAnimation(a,global){
  const gem=BETWEEN_GEMS[a.name.match(/^s(Emerald|Sapphire|Ruby)(?:Big)?$/)?.[1]];
  const damsel=['sDamselLeft','sDamselLeftIco','sDamselKissL'].includes(a.name),heart=a.name==='sSmoochHeart';
  const cape=a.name==='sCapeDR',preserveHighlights=['sHawkLeft','sMegaMouth'].includes(a.name);
  if(!gem&&!damsel&&!heart&&!cape&&!preserveHighlights)return a;
  const frames=a.frames.map(old=>{
    const {original}=old;
    const layers=Array.from({length:4},()=>Buffer.alloc(original.w*original.h));
    if(gem)layers[gem.palette]=quantize(original,BETWEEN_SPR[gem.palette],true,gem.map);
    else if(cape)layers[0]=quantize(original,BETWEEN_SPR[0],true,BROWN);
    else if(damsel){
      const skin=quantize(original,BETWEEN_SPR[0],true,BROWN),dress=quantize(original,BETWEEN_SPR[3],true,DRESS);
      const {rim,inside}=damselOutline(original);
      const eyes=new Set(damselEyes(original,inside));
      for(let i=0;i<skin.length;i++){
        if(!skin[i]||rim.has(i))continue;
        if(eyes.has(i)){layers[0][i]=1;continue;}
        if(inside.has(i)){
          if(hairNear(original,i))layers[3][i]=3;else layers[0][i]=3;
          continue;
        }
        const colour=sourceHex(original,i);
        if(YELLOW_HAIR.has(colour))layers[3][i]=3;
        else if(RED_DRESS.has(colour))layers[3][i]=dress[i];
        // Across the kiss poses, the face fits in source columns 3–10.
        // Use a single skin sprite there; the outer hair and outline can
        // share the two red/yellow sprites with the dress.
        else if(i%original.w<3||i%original.w>10)layers[3][i]=OUTER_DAMSEL[colour]??1;
        else layers[0][i]=skin[i];
      }
    }else if(heart){
      // Keep the heart's pale glint even though palette 3 now has yellow.
      const red=quantize(original,BETWEEN_SPR[3],true,HEART);
      for(let i=0;i<red.length;i++)if(red[i]===3)layers[0][i]=3;else layers[3][i]=red[i];
    }else{
      // Preserve former cream highlights in the tally pictures.
      for(const {key,attr,dx,dy} of old.parts){
        const tile=global.get(key),pal=attr&3;
        for(let y=0;y<16;y++)for(let x=0;x<8;x++){
          const v=tile[(attr&128?15-y:y)*8+(attr&64?7-x:x)];
          if(!v)continue;
          const i=(dy+a.oy+y)*original.w+dx+a.ox+x;
          layers[pal===3&&v===3?0:pal][i]=v;
        }
      }
    }
    return layeredFrame(original,a,layers,BETWEEN_SPR,global);
  });
  return {...a,pal:cape?0:a.pal,frames,paletteSet:'between'};
}
// Preserve the original placement of every unaffected frame and fill the
// vacated slots in the same 32-bank region before using a spare window.
function repackFront(animations,previous,oldStream,global){
  const capacity=32,banks=Array.from({length:capacity},(_,id)=>({id,slots:Array(32),positions:new Map()})),refs=new Map(),changed=[];
  function place(bank,key,pair){bank.slots[pair]=key;bank.positions.set(key,pair);}
  // Preserve existing primary slots for the frames that were not edited.
  for(const [i,a] of animations.entries()){
    const prior=previous[i];if(a!==prior){changed.push(a);continue;}
    for(const [j,f] of a.frames.entries()){
      const records=oldStream.frames[a.name][j];if(!records.length)continue;
      const bank=banks[records[0][1]];
      for(const [k,t] of f.parts.entries())place(bank,t.key,records[k][2]);
      refs.set(f,bank);
    }
  }
  const free=b=>32-b.positions.size;
  function missing(b,keys){return [...keys].filter(k=>!b.positions.has(k));}
  function fits(b,keys){return missing(b,keys).length<=free(b);}
  function insert(b,keys){for(const k of missing(b,keys)){const slot=b.slots.findIndex(x=>x===undefined);if(slot<0)throw Error('No free front sprite pair');place(b,k,slot);}}
  // All three riders share the same camel pose. Keep these six pose sets
  // co-resident in the original camel bank range instead of storing the
  // animal separately for every rider.
  const camels=changed.filter(a=>/^sCamel/.test(a.name));
  const camelBanks=[...new Set(camels.flatMap(a=>oldStream.frames[a.name].map(f=>f[0][1])))].map(id=>banks[id]);
  const poses=camels.length?camels[0].frames.map((_,i)=>{const frames=camels.map(a=>a.frames[i]);return {frames,keys:new Set(frames.flatMap(f=>f.parts.map(t=>t.key)))}; }):[];
  poses.sort((a,b)=>b.keys.size-a.keys.size);
  for(const pose of poses){
    const bank=camelBanks.filter(b=>fits(b,pose.keys)).sort((a,b)=>(free(a)-missing(a,pose.keys).length)-(free(b)-missing(b,pose.keys).length)||a.id-b.id)[0];
    if(!bank)throw Error('Camel poses exceed the former camel bank range');
    insert(bank,pose.keys);for(const f of pose.frames)refs.set(f,bank);
  }
  // Try the old bank with the entire group first, preserving co-residency.
  const others=changed.filter(a=>!/^sCamel/.test(a.name)).sort((a,b)=>Math.max(...b.frames.map(f=>f.parts.length))-Math.max(...a.frames.map(f=>f.parts.length)));
  for(const a of others){
    const groups=new Map();
    for(const [i,f] of a.frames.entries()){
      const id=oldStream.frames[a.name][i][0]?.[1]??0;
      if(!groups.has(id))groups.set(id,[]);groups.get(id).push(f);
    }
    for(const [id,frames] of groups){
      const preferred=banks[id],keys=new Set(frames.flatMap(f=>f.parts.map(t=>t.key)));
      if(fits(preferred,keys)){insert(preferred,keys);for(const f of frames)refs.set(f,preferred);continue;}
      for(const f of frames){
        const keys=new Set(f.parts.map(t=>t.key));
        let bank=preferred;if(!fits(bank,keys))bank=banks.filter(b=>fits(b,keys)).sort((a,b)=>missing(a,keys).length-missing(b,keys).length||a.id-b.id)[0];
        if(!bank)throw Error('Front mends exceed the existing eight CHR banks at '+a.name+' frame '+a.frames.indexOf(f)+' with '+keys.size+' pairs; free '+banks.map(free).join(','));
        insert(bank,keys);refs.set(f,bank);
      }
    }
  }
  const used=Math.max(oldStream.banks.length,1+banks.findLastIndex(b=>b.positions.size));const bytes=Buffer.alloc(used*1024),frames={},alternates={};
  for(const b of banks.slice(0,used))for(const [key,slot] of b.positions){const p=global.get(key),at=b.id*1024+slot*32;planar(p.subarray(0,64)).copy(bytes,at);planar(p.subarray(64)).copy(bytes,at+16);}
  for(const a of animations){frames[a.name]=a.frames.map(f=>{const b=refs.get(f);return f.parts.map(t=>[t.dy,b.id,b.positions.get(t.key),t.attr,t.dx]);});alternates[a.name]=a.frames.map(f=>banks.slice(0,used).filter(b=>b!==refs.get(f)&&f.parts.every(t=>b.positions.has(t.key))).map(b=>({bank:b.id,pairs:f.parts.map(t=>b.positions.get(t.key))})));}
  return {bytes,frames,alternates,banks:banks.slice(0,used)};
}
function strip(a){
  const {w,h}=a.frames[0].original,n=a.frames.length,cols=Math.max(1,Math.min(n,Math.floor(384/(w*2)))),rows=Math.ceil(n/cols),sheet=fill(image(cols*w*2,rows*h),[8,29,43]);
  for(const [i,f] of a.frames.entries()){const x=i%cols*w*2,y=Math.floor(i/cols)*h;blit(sheet,f.original,x,y);blit(sheet,f.rendered,x+w,y);}
  return sheet;
}
function renderFrame(a,f,palettes,global){
  const im=image(f.original.w,f.original.h);
  for(const {key,attr,dx,dy} of f.parts){
    const tile=global.get(key),indices=Buffer.alloc(128);
    for(let y=0;y<16;y++)for(let x=0;x<8;x++)indices[y*8+x]=tile[(attr&128?15-y:y)*8+(attr&64?7-x:x)];
    blit(im,render(indices,8,16,palettes[attr&3],true),dx+a.ox,dy+a.oy);
  }
  return im;
}
function betweenReview(before,after,global,text){
  const frames=new Map(),old=new Map(before.map(a=>[a.name,a]));
  // The tally uses source frame zero; actors, effects and accessories use
  // the following moving frames in the transition room.
  for(const a of after)if(a.tally)frames.set(a.name,1);
  for(const [name,count] of Object.entries({
    sRunLeft:6,sStandLeft:1,sPExit:16,sDamselLeft:1,sDamselKissL:10,sTunnelManLeft:1,
    sSmoochHeart:2,sJetpackRight:1,sJetpackBack:1,sCapeRight:5,sCapeDR:1,sCapeBack:1,
    sRock:1,sJar:1,sSkull:1,sArrowRight:1,sMacheteRight:1,sMattockRight:1,sMattockHead:1,
    sPistolRight:1,sWebCannonR:1,sTeleporter:1,sShotgunRight:1,sBowRight:1,sKeyRight:1
  }))frames.set(name,count);
  const pictures=[...frames].flatMap(([name,count])=>Array.from({length:count},(_,i)=>({name,i,count})));
  const cols=6,cellW=152,cellH=64,sheet=fill(image(cols*cellW,16+Math.ceil(pictures.length/cols)*cellH),[8,29,43]);
  const actors=new Map(after.map(a=>[a.name,a]));
  for(let j=0;j<cols;j++){text(sheet,'BEFORE',j*cellW+8,4);text(sheet,'AFTER',j*cellW+cellW/2+8,4);}
  for(const [j,{name,i,count}] of pictures.entries()){
    const a=actors.get(name),b=old.get(name),x=j%cols*cellW,y=16+Math.floor(j/cols)*cellH;
    text(sheet,name.slice(1)+(count>1?' '+i:''),x+4,y);
    for(const [side,actor,palettes] of [[0,b,TUNNEL_FRONT_SPR],[1,a,BETWEEN_SPR]]){
      const im=renderFrame(actor,actor.frames[i],palettes,global);
      blit(sheet,im,x+side*cellW/2+Math.floor((cellW/2-im.w)/2),y+12+Math.floor((cellH-12-im.h)/2));
    }
  }
  return sheet;
}
// A frame in more than one colour row, such as the jetpack, from its parts.
function layersOf(f,a,tiles){
  const {w,h}=f.original,im=image(w,h);
  for(const {key,attr,dx,dy} of f.parts){
    const tile=tiles.get(key),indices=Buffer.alloc(128);
    for(let y=0;y<16;y++)for(let x=0;x<8;x++)indices[y*8+x]=tile[(attr&128?15-y:y)*8+(attr&64?7-x:x)];
    blit(im,render(indices,8,16,FRONT_SPR[attr&3],true),dx+a.ox,dy+a.oy);
  }
  return im;
}
function packFrontSprites(src,base,out,physicalBase4K,text){
  const moving=references(src,ACTORS),tally=references(src,['oTransition']),global=new Map(),old=new Map(base.animations.map(a=>[a.name,a]));
  for(const a of base.animations)if(a.group==='hero'&&!a.variant||a.group==='whip')if(!moving.has(a.name))moving.set(a.name,['Title controls: existing mine actor']);
  const animations=[];
  for(const name of new Set([...moving.keys(),...tally.keys()])){
    const count=moving.has(name)?src.sprites.get(name).n:1,prior=old.get(name);let a;
    const frontOverride=/^sDamsel/.test(name)||name==='sSmoochHeart';
    if(prior&&prior.frames.length>=count&&!frontOverride){
      a={...prior,frames:prior.frames.slice(0,count).map(f=>({...f,rendered:f.multi?layersOf(f,prior,base.global):render(f.p,f.original.w,f.original.h,FRONT_SPR[prior.pal],true)})),timing:moving.has(name)?prior.timing:timing(name,1)};
      for(const f of a.frames)for(const t of f.parts)global.set(t.key,base.global.get(t.key));
    }else{a=convert(src,name,count,global);if(prior&&moving.has(name))a.timing=prior.timing;}
    a.source=[...(moving.get(name)??[]),...(tally.get(name)??[])];a.tally=tally.has(name);a.moving=moving.has(name);
    for(const f of a.frames)if(f.max>8||f.parts.length>32)throw Error(name+' requires background art or smaller sections');
    animations.push(a);
  }
  const oldStream=compactBanks({animations,global}),previous=animations.slice();
  for(const [i,a] of previous.entries())animations[i]=mendAnimation(src,a,global);
  for(const a of animations)for(const f of a.frames)if(f.max>8||f.parts.length>32)throw Error(a.name+' needs '+f.max+' pieces on a scanline or '+f.parts.length+' in a frame');
  const before=animations.slice(),beforeStream=repackFront(before,previous,oldStream,global);
  for(const [i,a] of before.entries()){
    if(a.name==='sCamelTunnel')animations[i]={...a,paletteSet:'tunnel',frames:previous[i].frames.map((f,j)=>mendCamelFrame(src,a,f,j,global,true))};
    else if(/^sCamel/.test(a.name))animations[i]={...a};
    else animations[i]=betweenAnimation(a,global);
  }
  betweenTunnelBackdrop(before.find(a=>a.name==='sTunnelManLeft'),out);
  for(const a of animations)for(const f of a.frames)if(f.max>8||f.parts.length>32)throw Error(a.name+' needs '+f.max+' pieces on a scanline or '+f.parts.length+' in a frame');
  const stream=repackFront(animations,before,beforeStream,global),chr=Buffer.alloc(8*4096);stream.bytes.copy(chr);
  const sprites={},base1K=(physicalBase4K-128)*4;
  for(const a of animations){
    const frames=a.frames.map((f,i)=>{
      const records=stream.frames[a.name][i],bank=records.length?base1K+records[0][1]:null;
      return {bank,pieces:records.map(([dy,,pair,attr,dx])=>[dy,pair,attr,dx]),maxScanline:f.max,
        alternates:stream.alternates[a.name][i].map(t=>({bank:base1K+t.bank,pairs:t.pairs}))};
    });
    const {w,h}=a.frames[0].original;
    sprites[a.name]={w,h,origin:[a.ox,a.oy],palette:a.pal,sourceFrames:a.frames.length,source:a.source,moving:a.moving,tally:a.tally,timing:a.timing,frames,...(a.paletteSet?{paletteSet:a.paletteSet}:{})};
  }
  const metadata={physicalBase4K,banks:chr.length/4096,windowBankBase1K:base1K,used1KB:stream.banks.length,uniquePairs:new Set(animations.flatMap(a=>a.frames.flatMap(f=>f.parts.map(t=>t.key)))).size,palettes:FRONT_SPR,paletteSets:{default:FRONT_SPR,warm:WARM_FRONT_SPR,tunnel:TUNNEL_FRONT_SPR,between:BETWEEN_SPR},screenPaletteSets:Object.fromEntries([...WARM_SCREENS.map(name=>[name,'warm']),...TUNNEL_SCREENS.map(name=>[name,'tunnel']),...BETWEEN_SCREENS.map(name=>[name,'between'])]),sprites,
    cues:{kiss:{sprites:['sDamselKissL','sPKissL'],frame:7,effect:'sSmoochHeart',offset:[-8,-8],lifeSourceSteps:30,moveYPerSourceStep:-1,source:'oDamselKiss.gml:20–24; oHeart.gml:4–11'}},
    rule:'Each frame fits one 1KB bank. Bank numbers are MMC5 region-2 $5120–$5127 values. Choose a slot, then OAM tile=(slot&3)*64+pair*2+(slot>>2). Piece bytes are dy,pair,attribute,dx relative to source origin. Alternate banks list matching pair numbers in piece order. Use screenPaletteSets for the scene or default otherwise; the screen palette files carry the same selected colours. Transition palettes use blue and green in palette 1, black/brown/cream in palette 2, and red and yellow in palette 3. Credits scenes use the tunnel palette set for the blue rider. Tally-only assets have source frame zero, as oSprite uses image_speed=0.'};
  fs.writeFileSync(path.join(out,'front-sprites.chr'),chr);fs.writeFileSync(path.join(out,'front-sprites.json'),JSON.stringify(metadata,null,2)+'\n');
  const names=['sTunnelManLeft','sTunnelRunL','sCamel','sCamelTunnel','sCamelDamsel','sCaravan1','sCaravan2','sCaravan3','sBigChest','sBigChestOpen','sBigTreasure','sTreasureSil','sPlayerSil','sVolcanoFlame','sPalmTree','sShrub','sDamselKissL','sSmoochHeart'];
  const selected=names.map(n=>animations.find(a=>a.name===n)).filter(Boolean),rowHeights=[];
  for(let i=0;i<selected.length;i+=4)rowHeights.push(Math.max(...selected.slice(i,i+4).map(a=>a.frames[0].original.h))+8);
  const review=fill(image(512,rowHeights.reduce((a,b)=>a+b,0)),[8,29,43]);
  for(const [i,a] of selected.entries()){
    const f=a.frames[0],x=i%4*128,y=rowHeights.slice(0,Math.floor(i/4)).reduce((a,b)=>a+b,0);
    blit(review,f.original,x+Math.floor((64-f.original.w)/2),y);blit(review,f.rendered,x+64+Math.floor((64-f.rendered.w)/2),y);
  }
  fs.writeFileSync(path.join(out,'front-sprites-review.png'),encodePng(scale(review,2)));
  let html='<h2 id="front-sprites">Front-room moving art</h2><p>Supplied source and NES, every frame in order.</p>';
  const kiss=animations.find(a=>a.name==='sDamselKissL'),heart=animations.find(a=>a.name==='sSmoochHeart'),kissReview=fill(image(10*32,64),[8,29,43]);
  for(const [i,f] of kiss.frames.entries()){
    const x=i*32+12;blit(kissReview,f.original,x,12);blit(kissReview,f.rendered,x,44);
    if(i>=7){const h=heart.frames[(i-7)%heart.frames.length];blit(kissReview,h.original,x-8,4-(i-7));blit(kissReview,h.rendered,x-8,36-(i-7));}
  }
  fs.writeFileSync(path.join(out,'kiss-review.png'),encodePng(scale(kissReview,3)));
  html+='<h3>Damsel kiss and heart</h3><p>Ten pictures, source above NES; the heart appears at picture index 7.</p>'+tag(kissReview,3);
  const hero=animations.find(a=>a.name==='sStandLeft').frames[0],man=animations.find(a=>a.name==='sTunnelManLeft').frames[0];
  const native=fill(image(128,24),[8,29,43]);
  blit(native,hero.original,8,4);blit(native,man.original,32,4);blit(native,hero.rendered,72,4);blit(native,man.rendered,96,4);
  writeReview('tunnel-hero-1x.png',native);
  writeReview('tunnel-hero-3x.png',scale(native,3));
  const mendSheet=fill(image(288,144),[8,29,43]);blit(mendSheet,native,80,4);
  for(const [i,name] of ['sCamel','sCamelDamsel','sCamelTunnel'].entries()){
    const f=animations.find(a=>a.name===name).frames[0];blit(mendSheet,f.original,i*96,32);blit(mendSheet,f.rendered,i*96+48,32);
  }
  for(const [i,name] of ['sBigChest','sBigChestOpen'].entries()){
    const f=animations.find(a=>a.name===name).frames[0],x=i===0?24:136;blit(mendSheet,f.original,x,88);blit(mendSheet,f.rendered,x+f.original.w,88);
  }
  function writeReview(name,im){fs.writeFileSync(path.join(out,name),encodePng(im));}
  writeReview('front-mends-review.png',scale(mendSheet,3));
  html+='<h3>Front room colour mends · 3×</h3><p>Tunnel man beside the hero, three camel riders, closed and open chest. Source followed by NES in each pair.</p>'+tag(mendSheet,3);
  const oldRider=before.find(a=>a.name==='sCamelTunnel'),newRider=animations.find(a=>a.name==='sCamelTunnel');
  const riderSheet=fill(image(48*newRider.frames.length,48*3),[8,29,43]);
  for(const [i,f] of newRider.frames.entries()){
    blit(riderSheet,f.original,48*i,0);blit(riderSheet,oldRider.frames[i].rendered,48*i,48);blit(riderSheet,f.rendered,48*i,96);
  }
  writeReview('camel-rider-review.png',scale(riderSheet,3));
  html+='<h3>Blue rider · 3×</h3><p>All six poses, source, before and after from top to bottom.</p>'+tag(riderSheet,3);
  const between=betweenReview(before,animations,global,text);
  writeReview('between-colours-review.png',scale(between,2));
  html+='<h3>Transition room palette comparison</h3><p>Before and after, using the actual room palettes for tally pictures, actors, poses and carried items.</p>'+tag(between,1);
  for(const a of animations)html+=`<h3>${a.name}</h3><figure>${tag(strip(a),2)}</figure>`;
  console.log(`${animations.length} front animations, ${animations.reduce((n,a)=>n+a.frames.length,0)} source frames, ${metadata.uniquePairs} unique pairs, ${stream.banks.length} 1KB banks`);
  return {chr,metadata,animations,html};
}
module.exports={packFrontSprites,FRONT_SPR,WARM_FRONT_SPR,TUNNEL_FRONT_SPR,BETWEEN_SPR,WARM_SCREENS,TUNNEL_SCREENS,BETWEEN_SCREENS,CHEST_MAP,TUNNEL_SKIN,TUNNEL_BLUE};
