#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const { encodePng } = require('../../tools/png');
const dir = path.resolve(__dirname,'../../build/engine/forth');
const large=process.argv.includes('--large'),stem=large?'step-large':'step',art=large?'stress-large':'stress';
const rom = fs.readFileSync(path.join(dir,stem+'.nes'));
const data = fs.readFileSync(path.join(dir,art+'-data.bin'));
const framesData=data.subarray(0x4000,0x6000);
const sym = Object.fromEntries(fs.readFileSync(path.join(dir,stem+'.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const readWord = (m,a) => m[a] | m[a+1]<<8;
const writeWord = (m,a,v) => {m[a]=v;m[a+1]=v>>8;};
const objectStart=0x14a0;
const obj = (n,i) => n.prgRam.subarray(objectStart+i*24,objectStart+(i+1)*24);
const get=(n,name)=>readWord(n.ram,sym[name]);
const set=(n,name,v)=>writeWord(n.ram,sym[name],v);
const signed = b=>b<128?b:b-256;
let seed=78723;
const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
let touchStart=0,touchPeak=0;
const touchCall=sym.TEST_COMMAND;let touchEnd;
for(let pc=touchCall;pc<sym.DELAY_STEP-2;pc++){const at=16+pc-0x8000;if(rom[at]===0x20&&readWord(rom,at+1)===sym.BOX_TOUCH)touchEnd=pc+3;}
const fresh=()=>{let n;n=createNes(rom,{fast:true,watch:[sym.BOX_TOUCH,touchEnd],onExec(pc){if(pc===sym.BOX_TOUCH)touchStart=n.cycles;else touchPeak=Math.max(touchPeak,Math.round(n.cycles-touchStart));}});return n;};
function until(n,fn,max=20) {for(let i=0;i<max;i++){n.frame();if(fn())return i+1;}assert.fail('test command did not finish');}
function boot(n) {until(n,()=>n.ram[sym.FRAMES]>0,30);}
function command(n,op) {
  const old=n.ram[sym.TESTDONE];set(n,'TESTOP',op);
  until(n,()=>n.ram[sym.TESTDONE]!==old);
  assert.equal(get(n,'TESTOP'),0);
}
const solid=(n,x,y)=>x<0||y<0||x>=42||y>=34||!!(data[0x540+n.prgRam[y*42+x]]&1);
function boxSolid(n,b){
  for(let y=b.y>>4;y<=(b.y+b.h-1)>>4;y++)
    for(let x=b.x>>4;x<=(b.x+b.w-1)>>4;x++)if(solid(n,x,y))return true;
  return false;
}
function reference(n,box,axis,delta){
  const b={...box},key=axis===0?'x':'y',sign=Math.sign(delta);let moved=0;
  for(let i=0;i<Math.abs(delta);i++){b[key]+=sign;if(boxSolid(n,b)){b[key]-=sign;break;}moved+=sign;}
  return {b,moved};
}
const n=fresh();boot(n);set(n,'STRESS',0);until(n,()=>get(n,'TESTOP')===0); 
function boxAt(name,size,b){set(n,name,b.x);writeWord(n.ram,sym[name]+2,b.y);set(n,size,b.w);writeWord(n.ram,sym[size]+2,b.h);}
let tested=0;const axes=[0,0];
for(let k=0;k<350;k++){
  let b;
  do {b={x:16+rnd(640),y:16+rnd(512),w:1+rnd(24),h:1+rnd(24)}}while(boxSolid(n,b));
  const axis=rnd(2)*2,delta=rnd(255)-127;
  axes[axis>>1]++;
  const want=reference(n,b,axis,delta);
  boxAt('BOX','BOXSIZE',b);n.ram[sym.COLLIDE_AXIS]=axis;n.ram[sym.COLLIDE_DELTA]=delta;
  command(n,1);
  assert.equal(signed(n.ram[sym.COLLIDE_RESULT]),want.moved,JSON.stringify({b,axis,delta,want}));
  assert.equal(get(n,'BOX'),want.b.x);
  assert.equal(readWord(n.ram,sym.BOX+2),want.b.y);
  tested++;
}
for(let i=0;i<150;i++){
  const a={x:rnd(700),y:rnd(550),w:1+rnd(30),h:1+rnd(30)};
  const b={x:a.x+rnd(80)-40,y:a.y+rnd(80)-40,w:1+rnd(30),h:1+rnd(30)};
  a.x=Math.max(0,a.x);a.y=Math.max(0,a.y);b.x=Math.max(0,b.x);b.y=Math.max(0,b.y);
  boxAt('BOX','BOXSIZE',a);boxAt('BOX2','SIZE2',b);
  command(n,2);
  assert.equal(n.ram[sym.TOUCH_RESULT],+(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h));
}
assert(axes.every(n=>n>100));
console.log('sweeps:',tested,'axes:',axes,'touches: 150, worst touch cycles:',touchPeak);

// Pool allocation and sleeping/waking retain all record bytes except the awake flag.
n.prgRam.fill(0,objectStart,objectStart+64*24);
const things=0x1220;
n.prgRam.set([1,2,2,7,2,35,20,9,0],things);
set(n,'LOGICX',0);set(n,'LOGICY',0);command(n,3);
assert.equal(obj(n,0)[0],1);assert.equal(obj(n,0)[22],7);assert.equal(obj(n,1)[0],0);
const saved=obj(n,0).slice();
set(n,'LOGICX',352);set(n,'LOGICY',304);command(n,3);
assert.equal(obj(n,0)[1]&1,0);assert.equal(obj(n,1)[0],2);assert.equal(obj(n,1)[22],9);
set(n,'LOGICX',0);set(n,'LOGICY',0);command(n,3);
assert.deepEqual(obj(n,0),saved);assert.equal(obj(n,1)[1]&1,0);
for(let i=2;i<64;i++){command(n,4);assert.equal(n.ram[sym.ACTUAL_COUNT],i);}
const full=n.prgRam.slice(objectStart,objectStart+64*24);
command(n,4);assert.equal(n.ram[sym.ACTUAL_COUNT],255);assert.deepEqual(n.prgRam.slice(objectStart,objectStart+64*24),full);
console.log('pool: 64 slots, full rejection, wake order and preserved sleep state');

// Sprite list and DMA checks during the real stress loop.
function expectedOam(n){
  const list=[];
  for(let i=0;i<64&&list.length<64;i++){
    const o=obj(n,(n.ram[sym.ROTATE]+i)&63);
    if(!o[0]||!(o[1]&1)||o[15]>=framesData[0])continue;
    const base=readWord(framesData,1+2*o[15]);
    for(let j=0;j<framesData[base]&&list.length<64;j++){
      const at=base+1+4*j,flip=o[14]&1,dx=signed(framesData[at+3]);
      const x=readWord(o,2)-get(n,'CAMX')+(flip?-8-dx:dx);
      const y=readWord(o,4)-get(n,'CAMY')+23+signed(framesData[at]);
      if(x>=0&&x<=255&&y>=23&&y<=214)list.push([y,framesData[at+1],framesData[at+2]^(flip?64:0),x]);
    }
  }
  return list;
}
function compareOam(ram,list) {
  for(let i=0;i<64;i++){
    if(i<list.length)assert.deepEqual([...ram.subarray(i*4,i*4+4)],list[i], 'sprite '+i);
    else assert.equal(ram[i*4],248,'unused sprite '+i);
  }
}
let stress, expected, spriteBuilds=0, pendingDma, committedOam, dmaChecks=0, repeatedChecks=0, pixels=0, prevFrame, prevCam;
const chr=fs.readFileSync(path.join(dir,art+'.chr'));
const palette=data.subarray(0x500,0x520);
function tilePixel(bank,tile,x,y){const a=bank*4096+tile*16+y;return (chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);}
function comparePicture(n,cx,cy){
  for(let y=0;y<240;y++){
    const line=[];if(y>=24&&y<231)for(let i=0;i<64&&line.length<8;i++){const o=n.oam.subarray(i*4,i*4+4);if(y>=o[0]+1&&y<o[0]+17)line.push(o);}
    for(let x=0;x<256;x++){let p=0,pal=0;
      if(y>=8&&y<16&&x>=32&&x<112)p=tilePixel(0,'NES ENGINE'.charCodeAt((x-32)>>3),x&7,y&7);
      if(y>=24&&y<231&&x>=8){const wx=x+cx,wy=y+cy-24,l=n.prgRam[0x910+(wy>>4)*42+(wx>>4)],e=data[0x400+l];p=tilePixel(e&63,data[((wy>>3&1)*2+(wx>>3&1))*256+l],wx&7,wy&7);pal=e>>6;}
      let want=palette[p?pal*4+p:0];
      if(x>=8)for(const o of line){let sx=x-o[3],sy=y-o[0]-1;if(sx<0||sx>=8)continue;if(o[2]&64)sx=7-sx;if(o[2]&128)sy=15-sy;const sp=tilePixel(3,(o[1]&254)+(sy>>3),sx,sy&7);if(!sp)continue;if(!p||!(o[2]&32))want=palette[16+(o[2]&3)*4+sp];break;}
      assert.equal(n.screen[y*256+x],want,'pixel '+x+','+y+' camera '+cx+','+cy);
    }
  }pixels+=61440;
}
let profile={}, starts={}, activePart, pairStart, pairActive=0, pairMax=0, irqCycles=0;
let walkTotal=0,itemTotal=0,walkMax=0,itemMax=0,allActive=0,pairIrqBase=0,pairActualMax=0;
const names=['FRAME','LOGIC','WAKE-OBJECTS','MOVE-OBJECTS','PREPARE','SHIFT-OBJECTS','DRAW-OBJECTS','SEND','WAIT-READY','NMI','IRQ','STEP_WALKER','STEP_ITEM'];
const watches=new Map(names.map(name=>[sym[name],name]));
// Calls in STEP_OBJECTS have distinct return PCs so individual walkers/items can be timed.
for(const name of ['STEP_WALKER','STEP_ITEM']){
  const from=sym.STEP_OBJECTS,to=sym['WAKE-OBJECTS'];
  for(let pc=from;pc<to-2;pc++){
    const at=16+pc-0x8000;
    if(rom[at]===0x20&&readWord(rom,at+1)===sym[name])watches.set(pc+3,name+'_END');
  }
}
for(const [name,next] of [['NMI','IRQ'],['IRQ','SEND']])watches.set(sym[next]-3,name+'_END');
const peak=(k,v)=>{profile[k]=Math.max(profile[k]||0,Math.round(v));};
stress=createNes(rom,{watch:[...watches.keys()],onExec(pc){
  const name=watches.get(pc),raw=stress.cycles,cycle=raw-irqCycles;
  if(name==='NMI'||name==='IRQ'){starts[name]=raw;return;}
  if(name==='STEP_WALKER'||name==='STEP_ITEM'){starts[name]=cycle;return;}
  if(name.endsWith('_END')){const k=name.slice(0,-4);if(starts[k]!=null){const intr=k==='NMI'||k==='IRQ';const span=(intr?raw:cycle)-starts[k]+(intr?13:0);peak(k,span);if(intr)irqCycles+=span;else if(k==='STEP_WALKER')walkTotal+=span;else itemTotal+=span;delete starts[k];}return;}
  if(name==='DRAW-OBJECTS')expected=expectedOam(stress);
  if(name==='SEND'&&expected){compareOam(stress.ram.subarray(0x200,0x300),expected);expected=null;spriteBuilds++;}
  if(name==='WAIT-READY'&&activePart==='WAIT-READY')return;
  if(activePart){
    const elapsed=cycle-starts[activePart];
    if(activePart!=='WAIT-READY'){peak(activePart,elapsed);pairActive+=elapsed;}
  }
  if(name==='FRAME'){
    if(pairStart!=null){pairMax=Math.max(pairMax,Math.round(pairActive));pairActualMax=Math.max(pairActualMax,Math.round(pairActive+irqCycles-pairIrqBase));walkMax=Math.max(walkMax,Math.round(walkTotal));itemMax=Math.max(itemMax,Math.round(itemTotal));if(stress.ram[sym.WALKCOUNT]===(large?20:16)&&stress.ram[sym.ITEMCOUNT]===(large?32:28))allActive++;}
    pairStart=cycle;pairIrqBase=irqCycles;pairActive=0;walkTotal=0;itemTotal=0;
  }
  starts[name]=cycle;activePart=name;
},onVblank(m){
  if(!m.ram[sym.FRAMES])return;
  if(m.ram[sym.READY]&&m.ram[sym.OAMREADY])pendingDma=m.ram.slice(0x200,0x300);
},onFrame(m){
  if(!m.ram[sym.FRAMES])return;
  if(pendingDma){committedOam=pendingDma;pendingDma=null;dmaChecks++;}else if(committedOam)repeatedChecks++;
  if(committedOam)for(let i=0;i<256;i++)assert.equal((m.oam[i]^committedOam[i])&(i%4===2?0xe3:255),0,'DMA byte '+i);
  const cam=[get(m,'DISPX'),get(m,'DISPY')];if(prevCam)assert(cam.every((v,i)=>Math.abs(v-prevCam[i])<=8));prevCam=cam;
  comparePicture(m,...cam);
  const frame=get(m,'STEPS');if(prevFrame!=null)assert(frame===prevFrame||frame===prevFrame+1);prevFrame=frame;
}});
boot(stress);
const begin=get(stress,'STEPS');
for(let i=0;i<180;i++){
  stress.pad=i%72<36?5:10;
  stress.frame();
}
const normalSteps=get(stress,'STEPS')-begin,normalLate=stress.ram[sym.LATE];
const normalProfile={...profile},normalPair=pairMax,normalActual=pairActualMax,normalWalk=walkMax,normalItem=itemMax,normalActive=allActive;
assert(normalSteps>40);assert(normalActive>0);assert(spriteBuilds>40);assert(dmaChecks>80);
assert.equal(stress.warnings.size,0);
set(stress,'STEP_DELAY',55);
const before=get(stress,'STEPS'),lateBefore=stress.ram[sym.LATE];
for(let i=0;i<20;i++)stress.frame();
const delayed=get(stress,'STEPS')-before,late=(stress.ram[sym.LATE]-lateBefore)&255;
assert(delayed>0&&delayed<10&&late>0);
set(stress,'STRESS',0);set(stress,'STEP_DELAY',0);
for(let i=0;i<4;i++)stress.frame();
obj(stress,0)[15]=2;obj(stress,0)[14]=1;
for(let i=0;i<6;i++)stress.frame();
console.log({normalSteps,normalLate,spriteBuilds,dmaChecks,repeatedChecks,pixels,delayed,late});
console.log('normal profile maxima (excluding interrupt time except NMI/IRQ):',normalProfile,'active pair max',normalPair,'walkers total',normalWalk,'items total',normalItem,'steps with all objects active',normalActive);
console.log('measured pair including actual interrupts:',normalActual,'with sound reserve:',normalActual+3000);
console.log('conservative pair including two NMIs, four IRQs and 3000 sound cycles:',normalPair+2*normalProfile.NMI+4*normalProfile.IRQ+3000);
const rgba=Buffer.alloc(256*240*4);
stress.screen.forEach((v,i)=>rgba.writeUInt32BE((createNes.PALETTE[v]*256+255)>>>0,i*4));
fs.writeFileSync(path.join(dir,stem+'.png'),encodePng({w:256,h:240,data:rgba}));
