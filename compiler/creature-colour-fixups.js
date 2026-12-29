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

// The white round the pupil of a small alien, in the ink and the row of the Ice Caves' white.
const ALIEN=/^sAlien(?:Parachute|Deploy|Eject)?$/;
function eyeWhite(image){
  const {w,h}=image,at=(x,y)=>image.data.subarray((y*w+x)*4,(y*w+x)*4+3).toString('hex'),white=redMask(image,(r,g,b)=>r===255&&g===255&&b===255);
  // Its pupil is two by two; the parachute and the cap are white too, but have none.
  for(let y=1;y<h-2;y++)for(let x=1;x<w-2;x++){
    const ring=[];for(let j=-1;j<3;j++)for(let i=-1;i<3;i++)if((i<0||i>1)!==(j<0||j>1))ring.push((y+j)*w+x+i);
    if(at(x,y)==='202020'&&at(x+1,y+1)==='202020'&&ring.every(i=>white[i])){const eye=Buffer.alloc(w*h);for(const i of ring)eye[i]=3;return eye;}
  }
  return Buffer.alloc(w*h);  // it blinks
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
  if(ALIEN.test(name))return [['eye',eyeWhite(image)]];
  if(/^sGiantSpider(?:Hang|Flip|Jump|Crawl|Squirt)?$/.test(name)){
    // Flip includes a darker source red on two of the four eyes.
    return [['eyes',redMask(image,(r,g,b)=>r>=128&&g<70&&b<70)]];
  }
  return [];
}

// The keeper's nose is two red dots in a row, the eyes of a small spider two dots with two between them, as the Damsel's.
// The nose is in the lowest row of its tile: the rest is above his head, where the goods beside him have no sprites.
// Both use a tile that is always mapped, so they need no free window. Only the dots' place depends on the frame.
const NOSE_PATTERN=Buffer.alloc(128);NOSE_PATTERN[15*8+3]=NOSE_PATTERN[15*8+4]=1;
function residentRed(name,{w,h,data}){
  const part=/^sShop/.test(name)?'nose':/^sSpider(?:Hang|Flip|Drowning)?$/.test(name)?'eyes':null;
  if(!part)return null;
  const red=[...redMask({w,h,data},isRed).entries()].filter(([,v])=>v).map(([i])=>i);
  if(!red.length&&part==='eyes')return null;                                  // seen from its other side
  const gap=part==='nose'?1:3;
  if(red.length!==2||red[1]!==red[0]+gap||red[0]%w+gap>=w)throw Error(name+' has other red dots than expected');
  return {part,x:red[0]%w-(part==='nose'?3:2),y:Math.floor(red[0]/w)-(part==='nose'?15:7)};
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
        return {dx,dy,pair:pairs.get(ink.key).index,attr:(ALIEN.test(anim.name)?2:3)|ink.flip};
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

module.exports={BLINK_ACTOR,NOSE_PATTERN,residentRed,PIRANHA_GREY,compileColourFixups};
