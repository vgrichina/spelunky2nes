#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const { initializeRam } = require('./ram-init');
const { KIND, kindFlags } = require('../../compiler/kinds');
const dir = path.resolve(__dirname, '../../build/engine/forth');
const rom = fs.readFileSync(path.join(dir, 'items.nes'));
const sym = Object.fromEntries(fs.readFileSync(path.join(dir, 'items.sym'), 'utf8').trim().split('\n').map(s => [s.slice(5), parseInt(s, 16)]));
let motionStart, motionMax=0, motionTotal=0, motionCount=0, motionSpan=0, worstMotion;
const motionEntry=sym.ITEM_MOTION;
let motionReturn;
for(let pc=sym['ITEM-STEP'];pc<sym['ITEM-STEP']+20;pc++){
  const at=16+pc-0x8000;
  if(rom[at]===0x20&&(rom[at+1]|rom[at+2]<<8)===motionEntry){motionReturn=pc+3;break;}
}
assert.ok(motionReturn);
const n = initializeRam(createNes(rom, {fast:true,watch:[motionEntry,motionReturn],onExec(pc){
  if(pc===motionEntry)motionStart=n.cycles;
  else {const span=n.cycles-motionStart;motionSpan=span;motionMax=Math.max(motionMax,span);motionTotal+=span;motionCount++;}
}}));
const read = a => n.ram[a] | n.ram[a+1] << 8;
const get = name => read(sym[name]);
const set = (name, v) => {const a=sym[name]; n.ram[a]=v; n.ram[a+1]=v>>8;};
const signed = v => v << 16 >> 16;
const slot = 1;
const addr = field => sym[field] - 0x6000 + slot;
const field = name => n.prgRam[addr(name)];
const store = (name, v) => { n.prgRam[addr(name)] = v; };
const word = (lo, hi) => signed(field(lo) | field(hi)<<8);
const storeWord = (lo, hi, v) => {store(lo, v); store(hi, v>>8);};
const profile = {gravity:154,maxFall:2048,stop:26,minBounce:256,side:[1,2],top:[4,5],bounce:[1,2],friction:[3,10]};
let maxCycles=0, totalCycles=0, motionCalls=0;
function run(op,a=0,b=0,c=0,d=0,e=0) {
  set('ITEM_TEST_ARG1',a); set('ITEM_TEST_ARG2',b); set('ITEM_TEST_ARG3',c);set('ITEM_TEST_ARG4',d);set('ITEM_TEST_ARG5',e);
  set('ITEM_TEST_OP',op);
  const start=n.cycles;
  for(let i=0;i<20000;i++) {
    n.instruction();
    if(get('ITEM_TEST_OP')===0) {
      if(op===1){maxCycles=Math.max(maxCycles,n.cycles-start);totalCycles+=n.cycles-start;motionCalls++;}
      return signed(get('ITEM_TEST_RESULT'));
    }
  }
  assert.fail('mailbox timeout: '+JSON.stringify(n.state));
}
for(let i=0;i<4;i++)n.frame();
assert.equal(get('ITEM_TEST_RESULT'),65535);
let seed=47;
const random=max=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%max;
const pixels=(v,t)=>Math.sign(v)*((Math.abs(v)>>8)+((Math.abs(v)&255)&&t%Math.round(256/(Math.abs(v)&255))===0?1:0));
for(let i=0;i<1500;i++) {
  const den=1+random(255), num=random(den+1), v=random(65536)-32768;
  assert.equal(run(7,v,num,den),Math.round(v*num/den)||0,JSON.stringify({v,num,den}));
  const speed=random(8192)-4096, t=random(65536);
  set('ITEM_TIME',t); assert.equal(run(8,speed),pixels(speed,t)||0,JSON.stringify({speed,t}));
}
console.log('1500 signed rational and 1500 clock cases');
for(const [num,den] of [[1,2],[2,3],[1,3],[4,5],[3,10],[9,10],[3,4]])for(const v of [-32768,-32767,-8192,-2049,-2048,-257,-256,-255,-3,-2,-1,0,1,2,3,255,256,257,2048,2049,8192,32766,32767])assert.equal(run(7,v,num,den),Math.round(v*num/den)||0,JSON.stringify({v,num,den}));
for(let f=0;f<256;f++)for(const t of [0,1,2,3,255,256,257,65534,65535]){
  set('ITEM_TIME',t);let speed=256+f;assert.equal(run(8,speed),pixels(speed,t)||0);assert.equal(run(8,-speed),pixels(-speed,t)||0);
}
console.log('161 ratio boundary and 4608 clock boundary cases');
const cols=42,rows=34;
for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const solid=x===0||x===cols-1||y===0||y===rows-1||y===15||((x===8||x===22)&&y>=6&&y<15)||(y===6&&x>13&&x<27);
  n.prgRam[y*cols+x]=solid?KIND.border:KIND.empty;
}
n.ram[sym.KINDROW]=255;
let dynamicBlocks=[];
const hit=(x,y,w,h)=>{
  for(let r=y>>4;r<=(y+h-1)>>4;r++)for(let c=x>>4;c<=(x+w-1)>>4;c++)
    if(c<0||r<0||c>=cols||r>=rows||kindFlags[n.prgRam[r*cols+c]]&1)return true;
  return dynamicBlocks.some(b=>x<b.x+16&&b.x<x+w&&y<b.y+16&&b.y<y+h);
};
function simulate(o,t,p){
  const dx=pixels(o.vx,t),dy=pixels(o.vy,t);
  const box=()=>[o.x+o.ox,o.y+o.oy,o.w,o.h];
  for(const [axis,delta] of [['x',dx],['y',dy]])for(let i=0;i<Math.abs(delta);i++){
    o[axis]+=Math.sign(delta);
    if(hit(...box())){o[axis]-=Math.sign(delta);break;}
  }
  const [x,y,w,h]=box();
  const ground=hit(x,y+h,w,1),top=hit(x,y-1,w,1);
  const side=hit(x-1,y,1,h)||hit(x+w,y,1,h);
  const scale=(v,r)=>Math.round(v*r[0]/r[1])||0;
  if(!ground)o.vy=Math.min(o.vy+p.gravity,p.maxFall);
  if(side)o.vx=scale(-o.vx,p.side);
  if(top&&o.vy<0)o.vy=scale(-o.vy,p.top);
  if(ground){
    o.vy=o.vy>p.minBounce?scale(-o.vy,p.bounce):0;
    o.vx=Math.abs(o.vx)<p.stop?0:scale(o.vx,p.friction);
  }
  return +ground+2*top+4*side;
}
function config(p,o){
  for(const [name,key] of [['ITEM_GRAVITY','gravity'],['ITEM_MAX_FALL','maxFall'],['ITEM_STOP_SPEED','stop'],['ITEM_BOUNCE_MIN','minBounce']])set(name,p[key]);
  for(const [name,key] of [['ITEM_SIDE_RATIO','side'],['ITEM_TOP_RATIO','top'],['ITEM_BOUNCE_RATIO','bounce'],['ITEM_FRICTION_RATIO','friction']])set(name,p[key][0]|p[key][1]<<8);
  set('ITEM_OFFSET',(o.ox&255)|(o.oy&255)<<8);
}
function put(o){
  store('OTYPE',1);store('OFL',1);store('OSTATUS',0);store('OHOLDER',0);
  store('OWIDTH',o.w);store('OHEIGHT',o.h);
  for(const [key,lo,hi] of [['x','OXL','OXH'],['y','OYL','OYH'],['vx','OVXL','OVXH'],['vy','OVYL','OVYH']])storeWord(lo,hi,o[key]);
}
function equal(o,info){
  for(const [key,lo,hi] of [['x','OXL','OXH'],['y','OYL','OYH'],['vx','OVXL','OVXH'],['vy','OVYL','OVYH']])assert.equal(word(lo,hi),o[key]||0,JSON.stringify({key,o,...info}));
}
let steps=0,contacts=[0,0,0];
for(let trial=0;trial<80;trial++){
  let o;
  do {
    const w=2+random(24),h=2+random(24);
    o={x:24+random(610),y:24+random(196),w,h,ox:-random(w),oy:-random(h),vx:random(4097)-2048,vy:random(4097)-2048};
  }while(hit(o.x+o.ox,o.y+o.oy,o.w,o.h));
  const p=trial%2?profile:{...profile,gravity:39,maxFall:1024,side:[2,3],top:[1,3],bounce:[3,4],friction:[9,10]};
  config(p,o);put(o);
  for(let step=0;step<60;step++){
    const t=trial*71+step;
    set('ITEM_TIME',t);
    const prior={...o};
    const want=simulate(o,t,p),got=run(1);
    if(!worstMotion||motionSpan>worstMotion.cycles)worstMotion={cycles:motionSpan,trial,step,t,prior,after:{...o},contacts:want};
    assert.equal(got,want,JSON.stringify({trial,step,o,actual:[word("OXL","OXH"),word("OYL","OYH"),word("OVXL","OVXH"),word("OVYL","OVYH")],box:Array.from(n.ram.slice(sym.BOX,sym.BOX+8)),kind:n.prgRam[12*42+8],kindrow:n.ram[sym.KINDROW]}));
    equal(o,{trial,step});
    for(let b=0;b<3;b++) if(want&(1<<b))contacts[b]++;
    steps++;
  }
}
assert.equal(motionCount,steps);
console.log('ITEM_MOTION mean '+Math.round(motionTotal/motionCount)+' cycles, peak '+motionMax,worstMotion);
console.log(steps+' motion steps, contacts '+contacts.join('/')+', max mailbox '+maxCycles+' cycles, mean '+Math.round(totalCycles/motionCalls)+' cycles');
let smallTotal=0,smallMax=0,smallCount=0;
for(let trial=0;trial<40;trial++){
  let o;
  do{o={x:24+random(610),y:24+random(196),w:8,h:8,ox:-4,oy:-4,vx:random(3073)-1536,vy:random(3073)-1536};}
  while(hit(o.x-4,o.y-4,8,8));
  config(profile,o);put(o);
  for(let step=0;step<60;step++){
    const t=10000+trial*60+step;
    set('ITEM_TIME',t);
    const want=simulate(o,t,profile);assert.equal(run(1),want);
    equal(o,{trial,step});
    smallTotal+=motionSpan;smallMax=Math.max(smallMax,motionSpan);smallCount++;
  }
}
console.log('8x8 fixture '+smallCount+' steps, mean '+Math.round(smallTotal/smallCount)+' cycles, peak '+smallMax);

// A rectangle that fills a one-cell-high corridor contacts both faces even
// when the upward sweep was clipped by the ceiling. Exercise both motion paths.
const ceilingCells=[];
for(let c=9;c<=15;c++){
  const at=13*cols+c;ceilingCells.push([at,n.prgRam[at]]);n.prgRam[at]=KIND.border;
}
for(const w of [14,34])for(const vy of [-1536,1536,0,-5120]){
  const o={x:192,y:232,w,h:16,ox:-w/2,oy:-8,vx:-1024,vy};
  config(profile,o);put(o);set('ITEM_TIME',1);
  const want=simulate(o,1,profile);
  assert.equal(want,3,'corridor fixture contact');
  assert.equal(run(1),want,JSON.stringify({w,vy,case:'floor and ceiling'}));
  equal(o,{w,vy,case:'floor and ceiling'});
}
for(const [at,kind] of ceilingCells)n.prgRam[at]=kind;
n.ram[sym.KINDROW]=255;
console.log('eight floor-and-ceiling cases pass short and general sweeps');

put({x:40,y:40,w:8,h:8,vx:123,vy:-44});
assert.equal(run(2,3),-1);assert.equal(field('OHOLDER'),3);assert.equal(word('OVXL','OVXH'),0);assert.equal(word('OVYL','OVYH'),0);
assert.equal(run(3,-700,1400),-1);assert.equal(field('OHOLDER'),0);assert.equal(word('OVXL','OVXH'),-700);assert.equal(word('OVYL','OVYH'),1400);
storeWord('OTIMERL','OTIMERH',257);
for(let i=0;i<258;i++)assert.equal(run(4),i===256?-1:0);
assert.equal(run(6),-1);assert.equal(field('OTYPE'),0);assert.equal(run(6),0);
console.log('pickup, launch, timer and collection checks passed');

const qcount=sym.QCOUNT;
n.ram[qcount]=0;
const empty=KIND.empty,brick=KIND.brick,ladder=KIND.ladder;
const cell=(x,y)=>y*cols+x;
n.prgRam[cell(4,4)]=brick;
const mask=kindFlags[brick]&~kindFlags[empty];
assert.ok(mask);
assert.equal(run(9,empty,0,4,4,mask),-1);
assert.equal(n.prgRam[cell(4,4)],empty);
assert.equal(run(9,empty,0,4,4,mask),1);
assert.equal(run(9,empty,0,-1,4,mask),1);
assert.equal(run(10,ladder,0,4,4,1),-1);
n.prgRam[cell(4,5)]=brick;
assert.equal(run(10,ladder,0,4,5,1),1);
n.ram[qcount]=32;
n.prgRam[cell(5,4)]=brick;
assert.equal(run(9,empty,0,5,4,mask),0);
assert.equal(n.prgRam[cell(5,4)],brick);
assert.equal(run(10,ladder,0,6,4,1),0);
n.ram[qcount]=0;
assert.equal(run(9,empty,0,5,4,mask),-1);
assert.equal(run(10,ladder,0,6,4,1),-1);
put({x:40,y:40,w:8,h:8,vx:0,vy:0});
set('ITEM_OFFSET',0xfcfc);
function box2(x,y,w,h){
  for(const [name,values] of [['BOX2',[x,y]],['SIZE2',[w,h]]])
    for(let i=0;i<2;i++){let a=sym[name]+2*i;n.ram[a]=values[i];n.ram[a+1]=values[i]>>8;}
}
box2(43,39,4,4);assert.equal(run(11),-1);
box2(44,39,4,4);assert.equal(run(11),0);
console.log('filtered terrain edits, blocked line extension, queue retry and half-open overlap passed');

put({x:56,y:56,w:8,h:8,vx:0,vy:0});
store('OTYPE',2);
n.prgRam[cell(3,3)]=empty;
const lookAt=0x910+cell(3,3),previousLook=n.prgRam[lookAt];
n.ram[qcount]=0;
assert.equal(run(5),-1);
assert.equal(n.prgRam[lookAt],13);assert.equal(field('OFL')&4,4);
n.ram[qcount]=32;
assert.equal(run(2,4),0);assert.equal(field('OHOLDER'),0);assert.equal(n.prgRam[lookAt],13);
assert.equal(run(3,100,-300),0);assert.equal(word('OVXL','OVXH'),0);
n.ram[qcount]=0;
assert.equal(run(2,4),-1);assert.equal(n.prgRam[lookAt],previousLook);assert.equal(field('OFL')&4,0);
assert.equal(run(5),0,'held item cannot become a tile');
assert.equal(run(3,100,-300),-1);
assert.equal(run(5),0,'moving item cannot become a tile');
assert.equal(run(2,256),0,'holder must fit into one byte');
assert.equal(n.warnings.size,0);
console.log('rest overlay, full-queue pickup/launch, held and moving checks passed');

const rested={x:40,y:236,w:8,h:8,ox:-4,oy:-4,vx:0,vy:0};
config(profile,rested);put(rested);n.ram[qcount]=0;
assert.equal(run(1),1);assert.equal(run(1),1);
assert.equal(run(9,empty,0,2,15,1),-1);
assert.equal(run(1),0);assert.equal(word('OVYL','OVYH'),profile.gravity);
console.log('supported stationary cache invalidates on terrain edit');

function blocks(list) {
  dynamicBlocks=list;
  n.prgRam[sym.SOLID_SOURCE_COUNT-0x6000]=list.length;
  for(let i=0;i<list.length;i++){
    for(const [d,v] of [[0,list[i].x],[2,list[i].y]]){
      const a=sym.SOLID_SOURCE-0x6000+4*i+d;n.prgRam[a]=v;n.prgRam[a+1]=v>>8;
    }
  }
  const off=list.filter(b=>(b.x|b.y)&15);
  assert.equal(run(12),off.length);
  for(let i=0;i<64;i++){
    const bit=n.prgRam[sym.OFFGRID_BITS-0x6000+(i>>3)]>>(i&7)&1;
    assert.equal(bit,i<list.length?+!!((list[i].x|list[i].y)&15):0,'off-grid bit '+i);
  }
}
blocks(Array.from({length:64},(_,i)=>({x:16+(i%8)*64+(i%2),y:272+Math.floor(i/8)*16})));
put({x:40,y:40,w:8,h:8,ox:-4,oy:-4,vx:256,vy:0});
config(profile,{ox:-4,oy:-4});set('ITEM_TIME',1);assert.equal(run(1),0);
assert.equal(n.ram[sym.DYN_NEAR_COUNT],0);
console.log("64 far blocks: "+motionSpan+" motion cycles");
// Small registries are common; check far queries as well as an actual hit.
for(const count of [2,3,4,12,20]){
  blocks(Array.from({length:count},(_,i)=>({x:300+i*32,y:260+i*16})));
  const far={x:40,y:40,w:8,h:8,ox:-4,oy:-4,vx:256,vy:0};
  config(profile,far);put(far);set('ITEM_TIME',1);
  assert.equal(run(1),simulate(far,1,profile));equal(far,{count});
  console.log(count+' far blocks: '+motionSpan+' motion cycles');
}
// Sweep across an index edge while a nearby origin occupies the adjacent bin.
for(const bx of [127,128,129,255,256,257])for(const by of [63,64,65,127,128,129]){
  blocks([{x:bx,y:by},...Array.from({length:11},(_,i)=>({x:320+i*16,y:340}))]);
  const edge={x:bx-10,y:by+8,w:8,h:8,ox:0,oy:-4,vx:1024,vy:0};
  if(hit(edge.x,edge.y+edge.oy,edge.w,edge.h))continue;
  config(profile,edge);put(edge);set('ITEM_TIME',1);
  assert.equal(run(1),simulate(edge,1,profile));equal(edge,{bx,by});
}
// A registry with a coordinate outside the index's range must still use
// the exact scan for its other, ordinary blocks.
blocks([{x:1100,y:1100},{x:96,y:144},{x:136,y:160},{x:220,y:128},...Array.from({length:8},(_,i)=>({x:320+i*16,y:340}))]);
let wide={x:88,y:140,w:8,h:8,ox:-4,oy:-4,vx:512,vy:256};
config(profile,wide);put(wide);
for(let t=1;t<=8;t++){set('ITEM_TIME',t);const prior={...wide},want=simulate(wide,t,profile);assert.equal(run(1),want);equal(wide,{wide:true,t,prior});}
let dynamicSteps=0,dynamicWorst=0,dynamicTotal=0;
for(let trial=0;trial<100;trial++){
  const list=Array.from({length:trial%12+1},()=>({x:24+random(610),y:24+random(190)}));
  if(trial%2===0){list[0].x&=~15;list[0].y&=~15;}
  blocks(list);
  let o;
  do{
    const w=2+random(24),h=2+random(24),b=list[random(list.length)];
    o={x:b.x-24+random(65),y:b.y-24+random(65),w,h,ox:-random(w),oy:-random(h),vx:random(8193)-4096,vy:random(8193)-4096};
  }while(hit(o.x+o.ox,o.y+o.oy,o.w,o.h));
  config(profile,o);put(o);
  for(let step=0;step<40;step++){
    const t=20000+trial*40+step;
    set('ITEM_TIME',t);
    const prior={...o},want=simulate(o,t,profile),got=run(1);
    assert.equal(got,want,JSON.stringify({trial,step,prior,o,list,actual:[word("OXL","OXH"),word("OYL","OYH"),word("OVXL","OVXH"),word("OVYL","OVYH")],near:n.ram[sym.DYN_NEAR_COUNT],bits:Array.from(n.ram.slice(sym.DYN_NEAR_BITS,sym.DYN_NEAR_BITS+8)),box:Array.from(n.ram.slice(sym.BOX,sym.BOX+8))}));
    equal(o,{trial,step,prior,list});
    dynamicSteps++;dynamicTotal+=motionSpan;dynamicWorst=Math.max(dynamicWorst,motionSpan);
  }
}
blocks([]);
console.log(dynamicSteps+' dynamic-solid motion steps passed, peak '+dynamicWorst+' cycles, mean '+Math.round(dynamicTotal/dynamicSteps)+' (up to 12 blocks; 64-bit registry also tested)');

const originRest={x:65,y:96,w:8,h:16,ox:-4,oy:-16,vx:0,vy:0};
config(profile,originRest);put(originRest);store('OTYPE',2);
n.ram[sym.QHEAD]=0;n.ram[sym.QTAIL]=0;n.ram[qcount]=0;
n.prgRam[cell(4,6)]=empty;n.prgRam[cell(3,6)]=brick;n.prgRam[cell(4,7)]=brick;
const originLook=0x910+cell(4,6),underOrigin=n.prgRam[originLook];
assert.equal(run(5),-1);
assert.equal(n.ram[sym.REST_COL+slot],0xC4);assert.equal(n.ram[sym.REST_ROW+slot],0x86);
assert.equal(run(13),0);assert.equal(field('OFL')&4,4,'LOOK placement does not wake itself');
assert.equal(run(9,empty,0,4,7,1),-1);
run(13);assert.equal(field('OFL')&4,4,'unrelated row does not wake');
assert.equal(run(9,empty,0,3,6,1),-1);
run(13);assert.equal(field('OFL')&4,0,'actual signed-offset support wakes item');
assert.equal(n.prgRam[originLook],underOrigin);
blocks([{x:61,y:96}]);
put(originRest);store('OTYPE',2);
assert.equal(run(5),0,'dynamic-only support stays a sprite');
assert.equal(field('OFL')&4,0);
blocks([]);
console.log('signed-origin support, LOOK-only queue edits, exact wake and dynamic-only rest exclusion passed');
