#!/usr/bin/env node
// Decode the legacy frames, applying the Mines colours independently.
// The ROM sees only window tables and an ordered list of picture requests.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const createNes=require('../nes');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'build/engine/windows'),art=path.join(root,'build/art/mines');
const read=(name)=>fs.readFileSync(path.join(dir,name)),rom=read('window.nes'),chr=read('window.chr'),data=read('window-data.bin');
assert.equal(rom[5],16);
const sym=Object.fromEntries(read('window.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const manifest=JSON.parse(fs.readFileSync(path.join(art,'sprite-pages.json')));
const pages=manifest.map(({page:i,frames})=>{
  const s=i?'-'+i:'',load=(name,window)=>fs.readFileSync(path.join(art,window?'window':'',name+s+'.bin'));
  const windowFrames=load('frames',true);
  assert.equal(windowFrames[0],frames,'window frame count for page '+i);
  return {frames:windowFrames,old:load('frames',false),oldChr:load('schr',false),banks:load('frame-banks',true),slots:load('frame-slots',true),masks:load('frame-masks',true)};
});
const sprites=JSON.parse(fs.readFileSync(path.join(art,'window/sprites.json'),'utf8'));
const themes=new Map();
for(const [name,sprite] of Object.entries(sprites)){
  const theme=/^sBat(?:Left|Right)$/.test(name)?'bat':/^sBomb(?:Armed)?$/.test(name)?'bomb':/^sDice(?:[1-6]|Roll)$/.test(name)?'dice':null;
  if(theme)for(const id of sprite.frames)themes.set(sprite.page+':'+id,theme);
}
const signed=n=>n<128?n:n-256;
const slot=t=>(t&1)*4+(t>>6);
function pieces(table,frame){
  const at=table.readUInt16LE(1+2*frame);
  return Array.from({length:table[at]},(_,i)=>Array.from(table.subarray(at+1+4*i,at+5+4*i)));
}
function named(name,x=120,y=110,flip=0){
  const s=sprites[name],frame=Array.isArray(s.frames[0])?s.frames[0][0]:s.frames[0];
  return {page:s.page,frame,x,y,flip};
}
function legacyPieces(p,frame,theme){
  return pieces(p.old,frame).flatMap(([dy,t,a,dx])=>{
    const pixels=Buffer.alloc(128);
    for(let y=0;y<16;y++)for(let x=0;x<8;x++)
      pixels[y*8+x]=legacyPixel(p,t,a&64?7-x:x,a&128?15-y:y);
    const make=(ink,palette=a&3)=>({dy,dx,ink,attr:(a&32)|palette});
    if(theme==='bat'){
      // Separate the dark silhouette from the lit eyes and wings.
      return [make(pixels.map(v=>v===1?1:0)),make(pixels.map(v=>v===2?1:v===3?3:0),2)].filter(p=>p.ink.some(Boolean));
    }
    if(theme==='bomb')return [make(pixels.map(v=>v===3?2:v))];
    return [make(pixels,theme==='dice'?3:a&3)];
  });
}
const cases=[];
let heroFrames=0;
for(let page=0;page<pages.length;page++){
  const p=pages[page];
  assert.equal(p.old[0],p.frames[0]);
  for(let frame=0;frame<p.frames[0];frame++){
    if(p.slots[frame]===0)heroFrames++;
    for(let flip=0;flip<2;flip++)cases.push({list:[{page,frame,x:125,y:117,flip}],hold:0,reserve:0});
  }
}
for(const s of Object.values(sprites))for(const f of s.frames)assert((Array.isArray(f)?f[0]:f)<pages[s.page].frames[0]);
const hero=named('sStandLeft',48,80),damsel=named('sDamselHoldL',48,100),bomb=named('sBomb',78,145);
const giant=named('sGiantSpider',110,100),shop=named('sShopRunLeft',200,132,1),effect=named('sExplosion',170,75);
const rope=[named('sRopeTop',30,120),named('sRope',30,136),named('sRopeEnd',30,152)];
// First rare goes to 7; the held fixed picture protects 6, forcing the
// second rare into 5. A third rare must wait. Retry it first next picture.
cases.push({list:[hero,damsel,bomb,giant,shop,...rope],hold:2,reserve:0x40});
cases.push({list:[hero,damsel,bomb,giant,shop,effect],hold:2,reserve:0x40});
cases.push({list:[hero,damsel,bomb,effect,giant,shop],hold:2,reserve:0x40});
cases.push({list:[hero,giant,shop,effect,named('sShopLeft',200,160)],hold:2,reserve:0});
cases.push({list:[hero,named('sShopLeft',200,160),giant,shop,effect],hold:2,reserve:0});
// An invisible stream cannot consume a slot, and an invisible fixed
// picture cannot prevent borrowing.
cases.push({list:[hero,{...giant,x:-200},shop,effect,named('sShopLeft',-200,150),giant],hold:2,reserve:0});
// Full OAM during a borrowed draw, and full OAM during a rejected draw.
// The latter must roll back the index so a resident picture can still fit.
const large=(frame,x)=>({page:2,frame,x,y:108,flip:0});
cases.push({list:[large(29,55),large(29,110),large(29,165),large(32,200)],hold:2,reserve:0});
cases.push({list:[large(29,55),large(29,110),large(32,165),large(27,200),large(33,125),large(29,125)],hold:2,reserve:0});
const actualBanks=Array(8).fill(0),tracker={writes:0};
let n=createNes(rom,{writes:Array.from({length:8},(_,i)=>0x5120+i),onWrite(a,v){actualBanks[a-0x5120]=v;tracker.writes++;}});
const ram=(name)=>n.ram[sym[name]],word=(name)=>ram(name)|n.ram[sym[name]+1]<<8;
const set=(name,value)=>{n.ram[sym[name]]=value;};
function until(fn,max=40){for(let i=0;i<max;i++){n.frame();if(fn())return;}assert.fail('window fixture timed out');}
until(()=>ram('FRAMES')>0&&ram('READY')===0);
assert.deepEqual(actualBanks,[32,33,34,35,36,37,38,39]);
function pairPixel(bytes,offset,x,y){const a=offset+(y>>3)*16+(y&7),bit=7-x;return (bytes[a]>>bit&1)|((bytes[a+8]>>bit&1)<<1);}
function legacyPixel(p,t,x,y){return pairPixel(p.oldChr,(t&1)*4096+(t&254)*16,x,y);}
function windowPixel(bank,t,x,y){return pairPixel(chr,bank*1024+(t&0x3e)*16,x,y);}
let mappedCount=0,rejected=0,borrow6=0,borrow5=0;
function candidate(test,previous){
  const banks=previous.slice(),accept=Buffer.alloc(8),list=[],deferred=[];
  banks[5]=37;banks[6]=38;
  let occupied=test.reserve,lent=0;
  for(const [i,r] of test.list.entries()){
    if(list.length===64)break;
    const p=pages[r.page],old=legacyPieces(p,r.frame,themes.get(r.page+':'+r.frame)),now=pieces(p.frames,r.frame);
    assert.equal(old.length,now.length,`piece count for page ${r.page}, frame ${r.frame}`);
    const visible=[];
    for(let j=0;j<now.length&&visible.length<64-list.length;j++){
      const [dy,t,a,dx]=now[j],before=old[j];
      assert.equal(dy,before.dy);assert.equal(a&0x23,before.attr);assert.equal(dx,before.dx);
      const x=r.x+(r.flip?-8-signed(dx):signed(dx)),y=r.y+signed(dy);
      if(x>=0&&x<=255&&y>=23&&y<=214)visible.push({x,y,t,a:a^(r.flip?64:0),ink:before.ink,flip:r.flip});
    }
    if(!visible.length){accept[i]=1;continue;}
    const bank=p.banks[r.frame],mask=p.masks[r.frame];
    let selected=p.slots[r.frame];
    if(bank===255){
      if(mask&lent){rejected++;deferred.push(i);continue;}
      occupied|=mask;
    }else if(selected===0){
      if((lent&1)&&banks[0]!==bank+32){rejected++;deferred.push(i);continue;}
      banks[0]=bank+32;lent|=1;
    }else{
      selected=[7,6,5].find(s=>(lent&(1<<s))&&banks[s]===bank+32);
      if(selected===undefined)selected=[7,6,5].find(s=>!((occupied|lent)&(1<<s)));
      if(selected===undefined){rejected++;deferred.push(i);continue;}
      banks[selected]=bank+32;lent|=1<<selected;
      if(selected===6)borrow6++;
      if(selected===5)borrow5++;
      for(const sprite of visible)sprite.t=((selected&3)<<6)|(sprite.t&0x3e)|(selected>>2);
    }
    for(const sprite of visible){
      for(let y=0;y<16;y++)for(let x=0;x<8;x++){
        const wx=sprite.a&64?7-x:x,wy=sprite.a&128?15-y:y;
        assert.equal(windowPixel(banks[slot(sprite.t)],sprite.t,wx,wy),sprite.ink[y*8+(sprite.flip?7-x:x)],'window tile differs from the expected artwork');
        mappedCount++;
      }
    }
    list.push(...visible);accept[i]=1;
  }
  const oam=Buffer.alloc(256);
  for(let i=0;i<64;i++)oam[i*4]=248;
  list.forEach((s,i)=>oam.set([s.y,s.t,s.a,s.x],i*4));
  return {banks,accept,list,oam,deferred};
}
const palette=data.subarray(0x500,0x520),bg=Buffer.alloc(61440),opaque=Buffer.alloc(61440);
function bgTile(bank,t,x,y){
  const a=bank*4096+t*16+y,bit=7-x;return (chr[a]>>bit&1)|((chr[a+8]>>bit&1)<<1);
}
for(let y=0;y<240;y++)for(let x=0;x<256;x++){
  let p=0,pal=0;
  if(y>=8&&y<16&&x>=32&&x<112)p=bgTile(0,'NES ENGINE'.charCodeAt((x-32)>>3),x&7,y&7);
  if(y>=24&&y<231&&x>=8){
    const wy=y-24,l=data[0xc00+(wy>>4)*42+(x>>4)],e=data[0x400+l];
    p=bgTile(e&63,data[((wy>>3&1)*2+(x>>3&1))*256+l],x&7,wy&7);pal=e>>6;
  }
  const at=y*256+x;opaque[at]=p;bg[at]=palette[p?pal*4+p:0];
}
function picture(list){
  const result=Buffer.from(bg),seen=new Uint8Array(256);
  for(let y=24;y<231;y++){
    seen.fill(0);
    const line=list.filter(s=>y>s.y&&y<=s.y+16).slice(0,8);
    for(const s of line)for(let x=Math.max(8,s.x);x<Math.min(256,s.x+8);x++){
      if(seen[x])continue;
      const sx=x-s.x,sy=y-s.y-1;
      const p=s.ink[sy*8+(s.flip?7-sx:sx)];if(!p)continue;
      seen[x]=1;const at=y*256+x;
      if(!opaque[at]||!(s.a&32))result[at]=palette[16+(s.a&3)*4+p];
    }
  }
  return result;
}
let previous=[32,33,34,35,36,37,38,39],committed=Uint8Array.from(n.oam),pixels=0;
const ledger=[];
for(const [i,test] of cases.entries()){
  const want=candidate(test,previous),record=Buffer.alloc(56);
  for(const [j,r] of test.list.entries()){
    record[j*7]=0x85+r.page;record[j*7+1]=r.frame;record.writeInt16LE(r.x,j*7+2);record.writeInt16LE(r.y,j*7+4);record[j*7+6]=r.flip?64:0;
  }
  const before=word('WD_DONE'),writes=tracker.writes;
  n.ram.set(record,sym.WD_LIST);set('WD_COUNT',test.list.length);set('WD_RESERVE',test.reserve);
  set('WD_RELEASE',0);set('WD_GO',1);
  until(()=>ram('WD_STAGED'));
  assert.deepEqual(actualBanks,previous,'stage changed CHR banks');
  assert.deepEqual(n.oam,committed,'stage changed OAM');
  assert.equal(tracker.writes,writes,'stage wrote CHR banks');
  assert.deepEqual(Buffer.from(n.ram.subarray(sym.WD_ACCEPT,sym.WD_ACCEPT+8)),want.accept,'acceptance case '+i);
  assert.deepEqual([...n.prgRam.subarray(0x1e70,0x1e78)],want.banks,'staged banks case '+i);
  for(let j=0;j<64;j++)assert.deepEqual([...n.ram.subarray(0x200+j*4,0x200+j*4+(j<want.list.length?4:1))],[...want.oam.subarray(j*4,j*4+(j<want.list.length?4:1))],'staged OAM case '+i+' slot '+j);
  for(let hold=0;hold<test.hold;hold++){n.frame();assert.deepEqual(actualBanks,previous);assert.deepEqual(n.oam,committed);assert.equal(tracker.writes,writes);}
  set('WD_RELEASE',1);until(()=>word('WD_DONE')!==before);
  assert.equal(tracker.writes,writes+8,'exactly eight commit writes');
  assert.deepEqual(actualBanks,want.banks,'committed banks case '+i);
  for(let j=0;j<want.list.length*4;j++)assert.equal(n.oam[j],want.oam[j]&(j%4===2?0xe3:255),'committed OAM case '+i);
  for(let j=want.list.length;j<64;j++)assert.equal(n.oam[j*4],248);
  const expected=picture(want.list),got=Buffer.from(n.screen);
  if(!got.equals(expected)){const at=got.findIndex((v,k)=>v!==expected[k]);assert.fail('case '+i+' pixel '+at%256+','+Math.floor(at/256)+': '+got[at]+' != '+expected[at]);}
  pixels+=61440;previous=want.banks;committed=Uint8Array.from(n.oam);
  ledger.push(Buffer.concat([Buffer.from([test.list.length,test.reserve,test.hold]),record,want.accept,Buffer.from(want.banks),want.oam]));
}
assert(borrow6>0&&borrow5>0&&rejected>0);
const count=Buffer.alloc(2);count.writeUInt16LE(cases.length);fs.writeFileSync(path.join(dir,'window-cases.bin'),Buffer.concat([count,...ledger]));
console.log({cases:cases.length,heroFrames,pixels,mappedCount,rejected,borrow6,borrow5});

// The generic pool drawer also retries the first denied object before its
// normal rotated scan. Use four distinct stream banks in one frame page.
const pool=[],physical=new Set();
for(let frame=0;frame<pages[1].frames[0]&&pool.length<4;frame++){
  const b=pages[1].banks[frame];
  if(pages[1].slots[frame]!==7||physical.has(b))continue;
  physical.add(b);pool.push({page:1,frame,x:40+pool.length*55,y:112,flip:0});
}
assert.equal(pool.length,4);
const objectBase=0x14a0;
n.prgRam.fill(0,objectBase,objectBase+64*24);
for(const [i,r] of pool.entries()){
  const field=(f,v)=>{n.prgRam[objectBase+64*f+i]=v;};
  field(0,1);field(1,1);field(2,r.x);field(3,0);field(4,r.y-23);field(5,0);field(15,r.frame);
}
set('FRAMEBANK',0x86);set('ROTATE',0);set('WINDOW_DEFERRED',0);
for(let pass=0;pass<2;pass++){
  const order=pass?[3,0,1,2]:[0,1,2,3],list=order.map(i=>pool[i]),want=candidate({list,reserve:0},previous);
  const before=word('WD_DONE');
  set('WD_RELEASE',0);set('WD_GO',2);until(()=>ram('WD_STAGED'));
  assert.equal(ram('WINDOW_DEFERRED')-1,order[want.deferred[0]],'first deferred pool slot');
  assert.deepEqual([...n.prgRam.subarray(0x1e70,0x1e78)],want.banks);
  for(let i=0;i<want.list.length*4;i++)assert.equal(n.ram[0x200+i],want.oam[i],'deferred pool OAM');
  set('WD_RELEASE',1);until(()=>word('WD_DONE')!==before);
  assert(Buffer.from(n.screen).equals(picture(want.list)),'deferred pool picture');
  previous=want.banks;
}
console.log('generic pool: first rejected window retries first in the next picture');
