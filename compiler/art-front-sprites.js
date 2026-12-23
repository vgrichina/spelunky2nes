// Moving art for the title, transitions, ending and credits. Source names
// come from the supplied room objects; tally pictures use oSprite's frame 0.
const fs=require('fs'),path=require('path');
const {image,blit,crop,scale}=require('./art-images');
const {encodePng}=require('./art-png');
const {histogram,choose,quantize,render}=require('./art-colour');
const {SPR,split,canonical}=require('./sprites-mines');
const {compactBanks}=require('./art-area');
const {stepsFor}=require('./art-timing');
const {tag}=require('./art-preview');
const {fill}=require('./art-screens');
// Front rooms can reserve palette 3 for the red dress and heart. The
// hero and carried objects still use their established warm/grey palettes.
const FRONT_SPR=[SPR[0],[15,0x01,0x11,0x2a],SPR[2],[15,0x06,0x16,0x37]];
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
const TUNNEL_HEAD={'131313':1,'202020':1,'261410':1,'404040':2,'4b4b4b':2,'737373':2,'808080':2,'632f1d':2,'8e5925':3,'120a08':1,'ffd8b5':3,'ffffff':3,'c0c0c0':3};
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
function strip(a){
  const {w,h}=a.frames[0].original,n=a.frames.length,cols=Math.max(1,Math.min(n,Math.floor(384/(w*2)))),rows=Math.ceil(n/cols),sheet=fill(image(cols*w*2,rows*h),[8,29,43]);
  for(const [i,f] of a.frames.entries()){const x=i%cols*w*2,y=Math.floor(i/cols)*h;blit(sheet,f.original,x,y);blit(sheet,f.rendered,x+w,y);}
  return sheet;
}
function packFrontSprites(src,base,out,physicalBase4K){
  const moving=references(src,ACTORS),tally=references(src,['oTransition']),global=new Map(),old=new Map(base.animations.map(a=>[a.name,a]));
  for(const a of base.animations)if(a.group==='hero'||a.group==='whip')if(!moving.has(a.name))moving.set(a.name,['Title controls: existing mine actor']);
  const animations=[];
  for(const name of new Set([...moving.keys(),...tally.keys()])){
    const count=moving.has(name)?src.sprites.get(name).n:1,prior=old.get(name);let a;
    const frontOverride=/^sDamsel/.test(name)||name==='sSmoochHeart';
    if(prior&&prior.frames.length>=count&&!frontOverride){
      a={...prior,frames:prior.frames.slice(0,count).map(f=>({...f,rendered:render(f.p,f.original.w,f.original.h,FRONT_SPR[prior.pal],true)})),timing:moving.has(name)?prior.timing:timing(name,1)};
      for(const f of a.frames)for(const t of f.parts)global.set(t.key,base.global.get(t.key));
    }else{a=convert(src,name,count,global);if(prior&&moving.has(name))a.timing=prior.timing;}
    a.source=[...(moving.get(name)??[]),...(tally.get(name)??[])];a.tally=tally.has(name);a.moving=moving.has(name);
    for(const f of a.frames)if(f.max>8||f.parts.length>32)throw Error(name+' requires background art or smaller sections');
    animations.push(a);
  }
  const stream=compactBanks({animations,global}),chr=Buffer.alloc(Math.ceil(stream.bytes.length/4096)*4096);stream.bytes.copy(chr);
  const sprites={},base1K=(physicalBase4K-128)*4;
  for(const a of animations){
    const frames=a.frames.map((f,i)=>{
      const records=stream.frames[a.name][i],bank=records.length?base1K+records[0][1]:null;
      return {bank,pieces:records.map(([dy,,pair,attr,dx])=>[dy,pair,attr,dx]),maxScanline:f.max,
        alternates:stream.alternates[a.name][i].map(t=>({bank:base1K+t.bank,pairs:t.pairs}))};
    });
    const {w,h}=a.frames[0].original;
    sprites[a.name]={w,h,origin:[a.ox,a.oy],palette:a.pal,sourceFrames:a.frames.length,source:a.source,moving:a.moving,tally:a.tally,timing:a.timing,frames};
  }
  const metadata={physicalBase4K,banks:chr.length/4096,windowBankBase1K:base1K,used1KB:stream.banks.length,uniquePairs:global.size,palettes:FRONT_SPR,sprites,
    cues:{kiss:{sprites:['sDamselKissL','sPKissL'],frame:7,effect:'sSmoochHeart',offset:[-8,-8],lifeSourceSteps:30,moveYPerSourceStep:-1,source:'oDamselKiss.gml:20–24; oHeart.gml:4–11'}},
    rule:'Each frame fits one 1KB bank. Bank numbers are MMC5 region-2 $5120–$5127 values. Choose a slot, then OAM tile=(slot&3)*64+pair*2+(slot>>2). Piece bytes are dy,pair,attribute,dx relative to source origin. Alternate banks list matching pair numbers in piece order. All sprite palettes match the screen palette files; front palette 1 carries blue trousers and green foliage, palette 3 red dress, heart and pale highlights. Tally-only assets have source frame zero, as oSprite uses image_speed=0.'};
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
  for(const a of animations)html+=`<h3>${a.name}</h3><figure>${tag(strip(a),2)}</figure>`;
  console.log(`${animations.length} front animations, ${animations.reduce((n,a)=>n+a.frames.length,0)} source frames, ${global.size} unique pairs, ${stream.banks.length} 1KB banks`);
  return {chr,metadata,animations,html};
}
module.exports={packFrontSprites,FRONT_SPR};
