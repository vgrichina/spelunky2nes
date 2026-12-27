// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
'use strict';
const {split,canonical}=require('./sprites-mines');
const {planar}=require('./tiles-mines');

const BLINK_ACTOR=2;
const PIRANHA_GREY={
  '000000':1,'131313':1,'400000':1,'201f1e':2,'404040':2,
  c00000:2,ff4040:2,ffffff:3
};
const isRed=(r,g,b)=>r>170&&g<70&&b<70;

function redMask(image,select){
  const mask=Buffer.alloc(image.w*image.h);
  for(let i=0;i<mask.length;i++){
    const [r,g,b,a]=image.data.subarray(i*4,i*4+4);
    if(a>=128&&select(r,g,b,i%image.w,Math.floor(i/image.w)))mask[i]=1;
  }
  return mask;
}

function vampireFaceLimit(name){
  if(name==='sVampireLeft'||name==='sVampireRunL')return 11;
  if(name==='sVampireDieLL')return 10;
  if(name==='sVampireDieLR')return 8;
  if(name==='sVampireJumpL')return 9;
  return /^sVampire(?:Dead|Stun)/.test(name)?8:7;
}

function groups(name,image){
  if(/^sPiranha(?:Left|Right)$/.test(name))return [['mouth and gills',redMask(image,isRed)]];
  if(/^sVampireBat/.test(name))return [['eyes and mouth',redMask(image,isRed)]];
  if(/^sVampire/.test(name)){
    const cap=vampireFaceLimit(name);
    const raisedCape=(r,g,b,x,y)=>name==='sVampireJumpL'&&x===0&&y>=10&&r===64&&!g&&!b;
    const cape=redMask(image,(r,g,b,x,y)=>
      (r>=128&&g<80&&b<80&&x>=cap||raisedCape(r,g,b,x,y))&&
      !(/^sVampire(?:Dead|Stun)/.test(name)&&x<=6&&y>=12));
    const face=redMask(image,(r,g,b,x,y)=>r>=128&&g<80&&b<80&&x<cap&&!raisedCape(r,g,b,x,y));
    return [['cape',cape],['eyes and mouth',face]];
  }
  if(/^sSpider(?:Hang|Flip)?$/.test(name))return [['eyes',redMask(image,isRed)]];
  if(/^sGiantSpider(?:Hang|Flip|Jump|Crawl|Squirt)?$/.test(name)){
    // Flip includes a darker source red on two of the four eyes.
    return [['eyes',redMask(image,(r,g,b)=>r>=128&&g<70&&b<70)]];
  }
  return [];
}

// A frame describes separate spans for BLINK_MARK. Pattern banks stay
// separate from the core frame so the art underneath is always complete.
function compileColourFixups(animations,meta){
  const banks=[],frames={};
  for(const anim of animations)for(const [i,f] of anim.frames.entries()){
    const m=meta[anim.name],frame=m.page+':'+m.frames[i];
    for(const [part,mask] of groups(anim.name,f.original)){
      const {w,h}=f.original;
      const pieces=split(mask,w,h,anim.ox,anim.oy,true);
      if(!pieces.length)continue;
      const parts=pieces.map(p=>({...p,ink:canonical(p.p)}));
      const keys=parts.map(p=>p.ink.key);
      let bank=banks.findIndex(b=>new Set([...b.keys(),...keys]).size<=32);
      if(bank<0){bank=banks.length;banks.push(new Map());}
      const pairs=banks[bank];
      const records=parts.map(({dx,dy,ink})=>{
        if(!pairs.has(ink.key))pairs.set(ink.key,{index:pairs.size,data:ink.data});
        return {dx,dy,pair:pairs.get(ink.key).index,attr:3|ink.flip};
      });
      const list=frames[frame]??(frames[frame]=[]);
      const old=list.find(fixup=>fixup.part===part);
      const fixup={class:BLINK_ACTOR,part,bank,parts:records};
      if(old){
        if(JSON.stringify(old)!==JSON.stringify(fixup))throw Error(anim.name+' has unequal fix-ups for an identical body frame');
      }else list.push(fixup);
    }
  }
  const chr=Buffer.alloc(banks.length*1024);
  for(const [bank,pairs] of banks.entries())for(const {index,data} of pairs.values()){
    const at=1024*bank+32*index;
    planar(data.subarray(0,64)).copy(chr,at);
    planar(data.subarray(64)).copy(chr,at+16);
  }
  return {frames,chr};
}

module.exports={BLINK_ACTOR,PIRANHA_GREY,compileColourFixups};
