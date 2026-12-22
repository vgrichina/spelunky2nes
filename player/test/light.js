#!/usr/bin/env node
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');
const createNes=require('../nes');
const {initializeRam}=require('./ram-init');
const {generate}=require('../../reference/gen');
const H=require('../../reference/hero');
const {createMap,SOLID}=require('../../reference/hero-map');
const {kindFlags}=require('../../compiler/kinds');
const metadata=require('../../build/art/mines/lighting.json');
const dir=path.resolve(__dirname,'../../build/gen/light'),art=path.resolve(__dirname,'../../build/art/mines');
const rom=fs.readFileSync(path.join(dir,'light.nes')),looks=fs.readFileSync(path.join(art,'looks.bin'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'light.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const radii2=[-1,1,4,9,16,20,25,36,42,49];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const shapeFor=(r,limit=9)=>{
  let best=1;
  for(let i=2;i<=limit;i++)if(Math.abs(Math.sqrt(radii2[i])-r/8)<Math.abs(Math.sqrt(radii2[best])-r/8))best=i;
  return best;
};
const snap=(circle,slot)=>circle?{x:clamp(circle.x>>3,0,83),y:clamp(circle.y>>3,0,67),shape:shapeFor(circle.r,slot?4:9)}:{x:0,y:0,shape:0};
const covers=(x,y,s)=>s.shape!==0&&(x-s.x)**2+(y-s.y)**2<=radii2[s.shape];
const staticCovers=(x,y,l)=>l.radius>0&&(x-l.x)**2+(y-l.y)**2<=l.radius*l.radius;
const exact=(x,y,sources)=>sources.some(s=>s&&(8*x+4-s.x)**2+(8*y+4-s.y)**2<=s.r*s.r);
const lookAt=(level,x,y)=>level.look[(y>>1)*42+(x>>1)];
const normalTile=(level,x,y)=>looks[256*((y&1)*2+(x&1))+lookAt(level,x,y)];
const tileAt=(level,x,y,lit)=>x>=84||y>=68?0:lit?normalTile(level,x,y):255;
const memory=(n,address)=>address>=0x6000?[n.prgRam,address-0x6000]:[n.ram,address];
function byte(n,name){const [m,a]=memory(n,sym[name]);return m[a];}
function word(n,name){const [m,a]=memory(n,sym[name]);return m[a]|m[a+1]<<8;}
function set(n,name,v){const [m,a]=memory(n,sym[name]);m[a]=v;m[a+1]=v>>8;}
function writeDesired(n,wanted){
  const at=sym.L_WANTED-0x6000;
  n.prgRam.set(wanted.flatMap(s=>[s.x,s.y,s.shape]),at);
}
function writeLamps(n,lamps){
  assert(lamps.length<=16);
  const at=sym.L_LAMPS-0x6000;
  n.prgRam.fill(0,at,at+48);
  n.prgRam.set(lamps.flatMap(l=>[l.x,l.y,l.radius??12]),at);
  n.prgRam[sym.L_LAMP_COUNT-0x6000]=lamps.length;
}
const key=(x,y)=>x+','+y;
const disc=(r2,r=7)=>{
  const points=[];
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r2)points.push([x,y]);
  return points;
};
function model(wanted,lamps){
  const state={active:wanted.map(s=>({...s})),pending:[false,false,false],resume:[0,0,0],heroHold:false,next:1,
    lamps:lamps.map(l=>({...l,radius:l.radius??12,target:l.radius??12,link:255})),
    settled:[255,255,255],static:new Uint8Array(84*68),busy:null,
    moving:wanted.map(s=>new Set(disc(radii2[s.shape]).map(([x,y])=>[x+s.x,y+s.y]).filter(([x,y])=>x>=0&&x<84&&y>=0&&y<68).map(([x,y])=>key(x,y))))};
  for(let y=0;y<68;y++)for(let x=0;x<84;x++)state.static[y*84+x]=+state.lamps.some(l=>staticCovers(x,y,l));
  return state;
}
function litAt(state,x,y){return x>=0&&x<84&&y>=0&&y<68&&(!!state.static[y*84+x]||state.moving.some(m=>m.has(key(x,y))));}
function removeLamp(state,slot){
  const l=state.lamps[slot];assert(l.target>0);l.target=0;
  if(l.link!==255){state.settled[l.link]=255;l.link=255;}
}
function settleLamp(state,slot,wanted){
  assert(state.settled[slot]===255);
  let i=state.lamps.findIndex((l,i)=>l.radius===0&&l.target===0&&!(state.busy?.type==='static'&&state.busy.slot===i));
  if(i<0)i=state.lamps.length;
  state.lamps[i]={x:wanted[slot].x,y:wanted[slot].y,radius:0,target:12,link:slot};
  state.settled[slot]=i;return i;
}
function staticTransaction(state,slot){
  const l=state.lamps[slot],enter=l.target>l.radius,r=enter?l.radius+1:l.radius;
  const points=disc(r*r,12).filter(([x,y])=>r===1||x*x+y*y>(r-1)**2);
  points.sort((a,b)=>a[0]**2+a[1]**2-b[0]**2-b[1]**2||a[1]-b[1]||a[0]-b[0]);
  return {type:'static',slot,enter,newR:l.radius+(enter?1:-1),cells:points.map(([x,y])=>[x+l.x,y+l.y]),index:0,setup:0,neighbors:[],check:0,pending:false};
}
function advance(state,wanted,budget,view){
  let used=0,runs=0,maxTiles=48,maxRuns=32;
  const changed=[];
  const visible=(x,y)=>x>=view.left&&x<view.right&&y>=view.top&&y<view.bottom;
  const covered=(slot,x,y)=>state.static[y*84+x]||state.moving.some((m,i)=>i!==slot&&m.has(key(x,y)));
  const span=(slot,y)=>{
    const xs=Array.from({length:84},(_,x)=>x).filter(x=>state.moving[slot].has(key(x,y)));
    return xs.length?[xs[0],xs.at(-1)+1]:[0,0];
  };
  const moving=(slot,one)=>{
    if(state.settled[slot]!==255)return false;
    const a=state.active[slot],b=wanted[slot];
    if(!state.pending[slot]&&a.x===b.x&&a.y===b.y&&a.shape===b.shape)return false;
    if(a.x!==b.x||a.y!==b.y||a.shape!==b.shape)state.resume[slot]=0;
    state.pending[slot]=true;state.active[slot]={...b};
    let count=0;
    function row(y,lo,hi){
      const [oldLo,oldHi]=span(slot,y);
      if(oldLo===lo&&oldHi===hi)return true;
      let newRuns=0;const writes=[];
      for(const [l,h,lit] of [[lo,Math.min(hi,oldLo),true],[Math.max(lo,oldHi),hi,true],
                              [oldLo,Math.min(oldHi,lo),false],[Math.max(oldLo,hi),oldHi,false]]){
        let prev=-2;
        for(let x=l;x<h;x++){
          if(!visible(x,y)||covered(slot,x,y))continue;
          if(x!==prev+1||(x&31)===0)newRuns++;
          writes.push([x,y,lit]);prev=x;
        }
      }
      if(runs+newRuns>maxRuns||changed.length+writes.length>maxTiles)return false;
      runs+=newRuns;changed.push(...writes);
      for(let x=oldLo;x<oldHi;x++)state.moving[slot].delete(key(x,y));
      for(let x=lo;x<hi;x++)state.moving[slot].add(key(x,y));
      count++;return true;
    }
    const mask=15;
    function update(y){
      for(let old=y&mask;old<68;old+=mask+1){
        if(old!==y&&span(slot,old)[1]&&!row(old,0,0))return false;
      }
      const reach=Math.floor(Math.sqrt(radii2[b.shape]-(y-b.y)**2));
      return row(y,Number.isNaN(reach)?0:Math.max(0,b.x-reach),Number.isNaN(reach)?0:Math.min(84,b.x+reach+1));
    }
    const radius=Math.floor(Math.sqrt(radii2[b.shape]));
    const near=[];
    if(b.shape)for(let dy=0;dy<=radius;dy++)near.push(...(dy?[b.y-dy,b.y+dy]:[b.y]));
    for(let i=state.resume[slot];i<near.length+16;i++){
      if(i<near.length){
        const y=near[i];
        if(y>=0&&y<68){
          if(!update(y)){state.resume[slot]=i;return true;}
          if(slot===0){maxTiles=Math.max(changed.length,16);maxRuns=Math.max(runs,10);}
        }
      }else{
        const idx=i-near.length;
        for(let y=idx;y<68;y+=16){
          if(b.shape&&Math.abs(y-b.y)<=radius)continue;
          if(span(slot,y)[1]&&!row(y,0,0)){state.resume[slot]=i;return true;}
        }
      }
      if(one&&(slot!==0||count>=one)){state.resume[slot]=i+1;return true;}
    }
    state.resume[slot]=0;state.pending[slot]=false;return true;
  };
  function staticPiece(){
    const resumed=!!state.busy;
    if(!resumed){
      const k=state.lamps.findIndex(l=>l.radius!==l.target);
      if(k<0)return false;
      state.busy=staticTransaction(state,k);
    }
    const op=state.busy;
    let allowance=op.enter&&resumed?2:1;
    if(!op.enter&&op.setup<=state.lamps.length){
      for(let i=0;i<8;i++){
        if(op.setup===state.lamps.length){op.setup++;break;}
        const k=op.setup++,l=state.lamps[k],r=state.lamps[op.slot];
        if(k!==op.slot&&l.radius&&Math.abs(l.x-r.x)<=l.radius+r.radius&&Math.abs(l.y-r.y)<=l.radius+r.radius)op.neighbors.push(k);
      }
      return true;
    }
    while(allowance--&&op.index<op.cells.length){
      const [x,y]=op.cells[op.index],before=litAt(state,x,y);
      if(x>=0&&x<84&&y>=0&&y<68){
        if(op.enter)state.static[y*84+x]=1;
        else{
          let found=false;
          for(let i=0;i<6&&op.check<op.neighbors.length;i++){
            if(staticCovers(x,y,state.lamps[op.neighbors[op.check++]])){found=true;break;}
          }
          if(!found&&op.check<op.neighbors.length)break;
          if(!found)state.static[y*84+x]=0;
          op.check=0;
        }
      }
      op.index++;
      const after=litAt(state,x,y);
      if(before!==after&&visible(x,y)){changed.push([x,y,after]);runs++;}
    }
    if(op.index===op.cells.length){
      const lamp=state.lamps[op.slot];lamp.radius=op.newR;
      if(lamp.radius===12&&lamp.link!==255){
        state.settled[lamp.link]=255;wanted[lamp.link].shape=0;lamp.link=255;
      }
      state.busy=null;
    }
    return true;
  }
  const hero=wanted[0],prior=state.active[0];
  if(state.heroHold&&hero.x===prior.x&&hero.shape===prior.shape&&hero.y>prior.y&&hero.y-prior.y<=2&&state.moving[0].has(key(hero.x,hero.y))){
    wanted[0]={...hero,y:prior.y};moving(0,2);wanted[0]=hero;state.heroHold=false;
  }else{state.heroHold=hero.y>prior.y;moving(0,2);}
  maxTiles=48;maxRuns=32;
  for(let piece=0;piece<budget;piece++){
    if(changed.length>=47||runs>=31)break;
    let work=false;
    if(state.busy)work=staticPiece();
    else for(let i=0;i<3&&!work;i++){
      const slot=state.next;
      state.next=slot===3?1:slot+1;
      work=slot===3?staticPiece():moving(slot,1);
    }
    if(!work)break;
    used++;
  }
  return {used,changed,runs};
}
const measurements={hero:[],update:[],chunk:[],colStatic:[],overlay:[],prepare:[],put:[],tile:[],row:[],col:[]};
const elapsed=Object.fromEntries(Object.keys(measurements).map(k=>[k,[]]));
let deltaWrites=[],deltaRuns=0,worstChunks=[],pieceTotals=[];
function fresh(){
  const watches=new Map();
  for(const [name,entry] of [['hero','L_HERO_UPDATE'],['update','LIGHT_UPDATE'],['chunk','L_CHUNK'],['prepare','LIGHT_PREPARE'],['put','LIGHT_PUT'],['tile','LIGHT_TILE'],['row','LIGHT_ROW_MASK'],['col','LIGHT_COL_MASK'],['colStatic','L_COL_STATIC'],['overlay','L_MASK_CIRCLES']]){
    watches.set(sym[entry],{name,start:true});
    for(let pc=0x8000;pc<0xc000-2;pc++){
      const at=16+pc-0x8000;
      if(rom[at]===0x20&&(rom[at+1]|rom[at+2]<<8)===sym[entry])watches.set(pc+3,{name,start:false});
    }
  }
  const interrupts=new Map([[sym.NMI,"enter"],[sym.IRQ,"enter"]]);
  for(let pc=sym.NMI;pc<sym.PADS_INIT;pc++)if(rom[16+pc-0x8000]===0x40)interrupts.set(pc,"leave");
  let n,starts={},address=0,high=true,increment=1,irqDepth=0,irqStart=0,interruptCycles=0;
  n=createNes(rom,{fast:true,watch:[...new Set([...watches.keys(),...interrupts.keys()])],writes:[0x2000,0x2006,0x2007,...Array.from({length:960},(_,i)=>0x5c00+i)],onWrite(a,v){
    if(starts.put===undefined)return;
    assert(a<0x5c00,'light must preserve ExRAM');
    if(a===0x2000)increment=(v&4)?32:1;
    else if(a===0x2006){if(high)address=v<<8;else {address|=v;deltaRuns++;}high=!high;}
    else {assert(high&&address>=0x2000&&address<0x23c0);deltaWrites.push([address-0x2000,v]);address+=increment;}
  },onExec(pc){
    const irq=interrupts.get(pc);
    if(irq==="enter"){if(!irqDepth++)irqStart=n.cycles-7;return;}
    if(irq==="leave"&&irqDepth){if(!--irqDepth)interruptCycles+=n.cycles+6-irqStart;return;}
    const w=watches.get(pc);if(!w)return;
    if(w.start){starts[w.name]={cycle:n.cycles,interruptCycles,total:byte(n,"L_WORK_TOTAL")};if(w.name==='put'){high=true;increment=1;}}
    else if(starts[w.name]){
      const start=starts[w.name],raw=n.cycles-start.cycle+6+(w.name==='row'?128:w.name==='col'?120:0);
      elapsed[w.name].push(raw);const active=raw-(interruptCycles-start.interruptCycles);measurements[w.name].push(active);
      if(w.name==="chunk"){pieceTotals.push(active+35*(byte(n,"L_WORK_TOTAL")-start.total));worstChunks.push({cycles:active,busy:byte(n,"L_BUSY"),phase:byte(n,"L_PHASE"),starting:byte(n,"L_STARTING"),remain:byte(n,"L_REMAIN"),lamps:byte(n,"L_LAMP_COUNT"),total:byte(n,"L_TOTAL")});worstChunks.sort((a,b)=>b.cycles-a.cycles);if(worstChunks.length>5)worstChunks.pop();}
      delete starts[w.name];
    }
  }});
  return initializeRam(n);
}
function until(n,fn,max=90){for(let i=0;i<max;i++){n.frame();if(fn())return i+1;}assert.fail('command timed out');}
function command(n,op){const before=word(n,'L_DONE');set(n,'L_COMMAND',op);return until(n,()=>word(n,'L_DONE')!==before);}
function compareMask(n,state){
  const staticAt=sym.L_STATIC-0x6000;
  for(let y=0;y<68;y++)for(let x=0;x<84;x++){
    const bit=1<<(x&7),offset=y*11+(x>>3);
    assert.equal(!!(n.prgRam[staticAt+offset]&bit),!!state.static[y*84+x],`static mask ${x},${y}`);
  }
  const at=sym.L_ACTIVE-0x6000;
  assert.deepEqual([...n.prgRam.slice(at,at+9)],state.active.flatMap(s=>[s.x,s.y,s.shape]),'active centres');
  assert.equal(byte(n,'L_BUSY'),state.busy?2:0,'busy state');
  assert.deepEqual([...n.prgRam.slice(sym.L_PENDING-0x6000,sym.L_PENDING-0x6000+3)],state.pending.map(Number),'pending rows');
  for(let slot=0;slot<3;slot++){
    const base=slot*16,size=16;
    const actual=new Set();
    for(let i=base;i<base+size;i++){
      const row=n.prgRam[sym.L_ROW_TAG-0x6000+i];
      if(row===255)continue;
      assert(row<68&&row%16===i-base,"valid row tag");
      const lo=n.prgRam[sym.L_ROW_LO-0x6000+i],hi=n.prgRam[sym.L_ROW_HI-0x6000+i];
      for(let x=lo;x<hi;x++)actual.add(key(x,row));
    }
    assert.deepEqual(actual,state.moving[slot],'shown row spans '+slot);
  }
  for(const [i,l] of state.lamps.entries())assert.equal(n.prgRam[sym.L_LAMPS-0x6000+i*3+2],l.radius,'static radius');
}
let cells=0;
function compareView(n,level,state,exactSources=null){
  const cx=word(n,'DISPX'),cy=word(n,'DISPY');
  let differences=0;
  for(let y=cy>>3;y<=(cy+206)>>3;y++)for(let x=(cx>>3)+1;x<=(cx+255)>>3;x++){
    const lit=state===null||litAt(state,x,y),addr=(y%30)*32+(x&31);
    if(n.vram[addr]!==tileAt(level,x,y,lit))assert.equal(n.vram[addr],tileAt(level,x,y,lit),`nametable at ${x},${y}, camera ${cx},${cy} state ${JSON.stringify(state&&{active:state.active,busy:state.busy,lamps:state.lamps,writes:deltaWrites})}`);
    assert.equal(n.exram[addr],looks[1024+lookAt(level,x,y)]+1,'ordinary ExRAM');
    if(exactSources&&lit!==exact(x,y,exactSources))differences++;
    cells++;
  }
  return differences;
}
function rebuild(n,level,wanted,lamps,cx,cy){
  n.prgRam.set(level.kind,0);n.prgRam.set(level.look,0x910);
  writeDesired(n,wanted);writeLamps(n,lamps);
  set(n,'TARGETX',cx);set(n,'TARGETY',cy);command(n,1);
  const state=model(wanted,lamps);
  compareMask(n,state);compareView(n,level,state);
  return state;
}
const camera=h=>[clamp(h.x-128,0,416),clamp(h.y-104,0,336)];
let totalSteps=0,scrolled=0,walked=0,fell=0,maxChanges=0;
const walkingTiming=[],fallingTiming=[];
let maxHeroLag=0;
const timing=[],elapsedTiming=[],directedTiming=[],differences=[],operations={},worstSteps=[],oneStripTiming=[],allBudget2=[];
function step(n,level,state,wanted,cx,cy,exactSources,directed=false,budget=2){
  const oldX=word(n,'DISPX')>>3,oldY=word(n,'DISPY')>>3;
  const before=Uint8Array.from({length:84*68},(_,i)=>+litAt(state,i%84,Math.floor(i/84)));
  writeDesired(n,wanted);set(n,'TARGETX',cx);set(n,'TARGETY',cy);set(n,'L_PIECES',budget);
  deltaWrites=[];deltaRuns=0;
  const counts=Object.fromEntries(Object.entries(measurements).map(([k,v])=>[k,v.length]));
  const operation=state.busy?.type??"select";
  command(n,2);
  const x=word(n,'DISPX')>>3,y=word(n,'DISPY')>>3;
  const {used,changed,runs}=advance(state,wanted,budget,{left:Math.max(x,oldX)+1,right:Math.min(84,Math.min(x,oldX)+33),top:Math.max(y,oldY),bottom:Math.min(68,Math.min(y,oldY)+27)});
  assert.equal(byte(n,"L_CHUNK_COUNT"),used,"piece count");compareMask(n,state);
  if(wanted[0].shape){const lag=Math.max(Math.abs(wanted[0].x-state.active[0].x),Math.abs(wanted[0].y-state.active[0].y));maxHeroLag=Math.max(maxHeroLag,lag);assert(lag<=2,"hero centre lag");assert(state.moving[0].has(key(wanted[0].x,wanted[0].y)),"hero cell lit");}
  if(x!==oldX||y!==oldY)scrolled++;
  const expected=changed.filter(([c,r])=>r>=Math.max(y,oldY)&&r<Math.min(68,Math.min(y,oldY)+27)&&c>Math.max(x,oldX)&&c<Math.min(84,Math.min(x,oldX)+33))
    .map(([c,r,lit])=>[(r%30)*32+(c&31),tileAt(level,c,r,lit)]);
  for(let r=y;r<y+27;r++)for(let c=x+1;c<=x+32;c++){
    if(r>=oldY&&r<oldY+27&&c>oldX&&c<=oldX+32)continue;
    assert.equal(n.vram[(r%30)*32+(c&31)],tileAt(level,c,r,litAt(state,c,r)),`incoming ${c},${r}`);
  }
  const diff=compareView(n,level,state,exactSources);
  assert.deepEqual(deltaWrites,expected,`ordered delta writes ${operation}`);assert(deltaWrites.length<=48);assert.equal(deltaRuns,runs,"one PPU address per run");
  maxChanges=Math.max(maxChanges,deltaWrites.length);
  const parts=Object.fromEntries(Object.entries(measurements).map(([k,v])=>[k,v.slice(counts[k]).reduce((a,b)=>a+b,0)]));
  const cycles=Object.entries(parts).filter(([k])=>!["chunk","colStatic","overlay","hero"].includes(k)).reduce((sum,[k,v])=>sum+v,0);
  const wall=Object.entries(elapsed).filter(([k])=>!["chunk","colStatic","overlay","hero"].includes(k)).reduce((sum,[k,v])=>sum+v.slice(counts[k]).reduce((a,b)=>a+b,0),0);
  if(!directed){worstSteps.push({cycles,parts,operation,writes:deltaWrites.length,hero:{...state.active[0]},wanted:wanted[0],camera:[oldX,oldY,x,y],lamps:state.lamps.length});worstSteps.sort((a,b)=>b.cycles-a.cycles);if(worstSteps.length>6)worstSteps.pop();}
  (directed?directedTiming:timing).push(cycles);
  const strips=measurements.row.length-counts.row+measurements.col.length-counts.col;
  if(budget===2){allBudget2.push(cycles);if(strips<=1)oneStripTiming.push(cycles);}
  if(!directed){elapsedTiming.push(wall);differences.push(diff);(operations[operation]??=[]).push(cycles);}
  totalSteps++;
}
function circle(x,y,r){return {x:clamp(Math.round(x),0,671),y:clamp(Math.round(y),0,543),r};}
function desired(circles){return [0,1,2].map(i=>snap(circles[i],i));}
function heroCircle(h,lamps,frame){
  const distance=Math.min(160,...lamps.map(l=>l.box?Math.hypot(
    Math.max(l.box[0]-(h.x+5),(h.x-5)-l.box[2],0),
    Math.max(l.box[1]-(h.y+8),(h.y-8)-l.box[3],0)):
    Math.hypot(h.x-l.originX,h.y-l.originY)));
  return circle(h.x,h.y,frame===0?32:96-64*Math.min(.9,distance/160));
}
const n=fresh();until(n,()=>word(n,'TICKS')>1);
const guardRanges=[[0x6800,0x6910],[0x7190,0x71f0]];
const guard=guardRanges.map(([a,b],i)=>{const data=Uint8Array.from({length:b-a},(_,j)=>(j*37+i*71+19)&255);n.prgRam.set(data,a-0x6000);return data;});
for(const [distance,state] of [[0,0],[17,0],[144,0],[160,0],[999,0],[40,1],[40,2]]){
  set(n,'L_DISTANCE',distance);set(n,'L_STATE',state);command(n,4);
  const r=state===1?32:state===2?96:96-64*Math.min(.9,distance/160);
  assert.equal(word(n,'L_RESULT'),shapeFor(r));
}
for(const args of [[83,67,9,0],[0,0,4,2],[84,0,3,0],[1,68,3,1],[1,1,5,2],[1,1,3,3]]){
  for(const [i,k] of ['L_ARGX','L_ARGY','L_R2','L_SLOT'].entries())set(n,k,args[i]);
  command(n,5);const valid=args[0]<84&&args[1]<68&&args[3]<3&&args[2]<=(args[3]?4:9);
  assert.equal(word(n,'L_RESULT'),valid?65535:0);
}
// Static source API under the loading curtain.
n.prgRam[sym.L_LAMP_COUNT-0x6000]=0;
set(n,'L_ARGX',15);set(n,'L_ARGY',16);command(n,8);assert.equal(word(n,'L_RESULT'),0);
set(n,'L_ARGX',84);command(n,8);assert.equal(word(n,'L_RESULT'),65535);
const demo={kind:new Uint8Array(1428),look:Uint8Array.from({length:1428},(_,i)=>i&255)};
let wanted=desired([circle(100,130,40),circle(160,150,32)]),lamps=[{x:15,y:15,radius:12},{x:27,y:18,radius:12}];
let state=rebuild(n,demo,wanted,lamps,0,0);
for(let t=0;t<50;t++){
  const circles=[circle(100+t*8,130+t*4,96),circle(160-t*3,150+t*5,32),t>10?circle(120+t*3,190,24):null];
  wanted=desired(circles);
  step(n,demo,state,wanted,0,0,[],true,t%7===0?0:2);
}
set(n,'L_SLOT',0);command(n,7);assert.equal(word(n,'L_RESULT'),65535);removeLamp(state,0);
for(let t=0;state.lamps[0].radius||state.busy?.type==='static';t++){
  assert(t<3000,'lamp removal timed out');
  step(n,demo,state,wanted,clamp(t*8,0,416),clamp(t*4,0,336),[],true,2);
}
// Settled flare grows to full radius 12. Removal/pickup while growing
// or after full must preserve other lights.
wanted=desired([circle(160,80,40),circle(200,120,32)]);
state=rebuild(n,demo,wanted,[],32,0);
set(n,'L_SLOT',1);command(n,10);
const slot=settleLamp(state,1,wanted);assert.equal(word(n,'L_RESULT'),slot);
wanted[1].shape=0;
for(let t=0;state.lamps[slot].radius!==12||state.active[1].shape||state.pending[1]||state.busy;t++){
  assert(t<3000,'flare growth timed out');
  step(n,demo,state,wanted,32,0,[],true,2);
}
assert.equal(state.static.reduce((a,b)=>a+b,0),441,'full static flare disk');
set(n,'L_SLOT',slot);command(n,7);assert.equal(word(n,'L_RESULT'),65535);removeLamp(state,slot);
wanted[1]=snap(circle(240,144,32),1);
for(let t=0;state.lamps[slot].radius||state.busy||(state.active[1].shape!==wanted[1].shape||state.pending[1]);t++){
  assert(t<1200,'flare pickup timed out');
  step(n,demo,state,wanted,32,0,[],true,2);
}
// Stress a budget of three and the largest supported static list.
const stressLamps=[{x:8,y:8,radius:12},...Array.from({length:15},(_,i)=>({x:50+i%5*5,y:30+(i/5|0)*10,radius:12}))];
wanted=desired([circle(100,100,40),circle(150,120,32),circle(175,130,32)]);state=rebuild(n,demo,wanted,stressLamps,0,0);
set(n,'L_SLOT',0);command(n,7);assert.equal(word(n,'L_RESULT'),65535);removeLamp(state,0);
for(let t=0;state.lamps[0].radius||state.busy;t++){assert(t<3000);step(n,demo,state,wanted,clamp(t*4,0,416),0,[],true,3);}
// Large discontinuities can reuse a ring index while the former row is
// still present. The centre row must be installed before outer work.
wanted=desired([circle(152,96,40),circle(192,104,32)]);
state=rebuild(n,demo,wanted,[],32,0);
for(const [x,y,r] of [[152,224,56],[400,352,40],[160,104,56],[160,232,32],[160,96,40]]){
  wanted=desired([circle(x,y,r),circle(x+24,y+16,32)]);
  step(n,demo,state,wanted,32,0,[],true,0);
}
for(let i=0;state.pending[0];i++){
  assert(i<80,'discontinuous hero did not settle');
  step(n,demo,state,wanted,32,0,[],true,0);
}
const lagResults=[];
for(const budget of [0,1,2]){
  wanted=desired([circle(160,80,40)]);state=rebuild(n,demo,wanted,[],32,0);
  const first=directedTiming.length;
  let maxLag=0,lagSum=0;
  for(let t=1;t<=24;t++){
    wanted=desired([circle(160,80+t*8,40)]);
    step(n,demo,state,wanted,32,clamp(80+t*8-104,0,336),[],true,budget);
    assert(state.moving[0].has(key(wanted[0].x,wanted[0].y)), "hero centre must be lit");
    const lag=Math.abs(wanted[0].y-state.active[0].y);maxLag=Math.max(maxLag,lag);lagSum+=lag;
  }
  let catchup=0;while(state.busy||state.pending[0]||state.active[0].y!==wanted[0].y){
    assert(catchup++<1000,"fall never caught up");
    step(n,demo,state,wanted,32,168,[],true,budget);
  }
  lagResults.push({budget,maxLag,meanLag:lagSum/24,catchup,worst:Math.round(Math.max(...directedTiming.slice(first)))});
}
console.log('Directed partial moves, zero budget, radius rings, full flare, pickup and falling passed.');
console.log('Fall lag:',JSON.stringify(lagResults));
assert(lagResults.every(r=>r.maxLag<=2),'fall lag target of two cells');
for(let seed=1,count=0;count<30;seed++){
  assert(seed<10000);
  const level=generate(seed,2+count%3);
  if(!level.flags.dark)continue;
  count++;
  assert.equal(level.cols,42);assert.equal(level.rows,34);
  const map=createMap(42,34,Uint8Array.from(level.kind,k=>kindFlags[k]));
  let h=H.createHero(level.start.col*16+8,level.start.row*16+8);
  const sources=level.objects.filter(o=>['oLamp','oLampItem','oFlareCrate'].includes(o.o)).map(o=>{
    const rule=metadata.sources[o.o];return {x:o.x+rule.dx,y:o.y+rule.dy,r:rule.radius,box:o.box,originX:o.x,originY:o.y};
  });
  lamps=sources.map(l=>({x:clamp(l.x>>3,0,83),y:clamp(l.y>>3,0,67),radius:12}));
  const phases=[{h,steps:36}],shafts=[];
  for(let r=2;r<29;r++)for(let c=2;c<40;c++){
    const x=c*16+8,y=r*16+8;
    if(!map.hit(x-5,y-8,10,64,SOLID))shafts.push({x,y});
  }
  assert(shafts.length);
  const shaft=shafts[(seed*113)%shafts.length];
  phases.push({h:H.createHero(shaft.x,shaft.y),steps:30});
  for(const [phase,run] of phases.entries()){
    h=run.h;
    wanted=desired([heroCircle(h,sources,0)]);
    state=rebuild(n,level,wanted,lamps,...camera(h));
    for(let frame=1;frame<=run.steps;frame++){
      const ox=h.x,oy=h.y,pad=phase===0?(seed&1?H.PAD.RIGHT:H.PAD.LEFT):0;
      H.step(h,map,pad);
      if(h.x!==ox)walked++;
      if(h.y>oy)fell++;
      const hero=heroCircle(h,sources,frame);
      wanted=desired([hero]);
      step(n,level,state,wanted,...camera(h),[hero,...sources]);
      if(h.x!==ox)walkingTiming.push(timing.at(-1));
      if(h.y>oy)fallingTiming.push(timing.at(-1));
    }
  }
  if(count%5===0)console.log('Dark levels checked:',count);
}
assert(walked>100&&fell>100&&scrolled>100);
command(n,6);assert.equal(byte(n,'L_ENABLED'),0);
const normalLevel={look:n.prgRam.slice(0x910,0x910+1428)};
compareView(n,normalLevel,null);
deltaWrites=[];set(n,'TARGETX',clamp(word(n,'DISPX')+16,0,416));
set(n,'TARGETY',clamp(word(n,'DISPY')+16,0,336));command(n,2);
compareView(n,normalLevel,null);assert.equal(deltaWrites.length,0);
for(const [i,[a,b]] of guardRanges.entries())assert.deepEqual(n.prgRam.slice(a-0x6000,b-0x6000),guard[i],'other worker RAM preserved');
assert.equal(n.warnings.size,0);
const median=a=>Math.round([...a].sort((x,y)=>x-y)[Math.floor(a.length/2)]),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
console.log(`30 dark levels; ${timing.length} gameplay and ${directedTiming.length} directed steps; ${cells} visible tile/ExRAM comparisons; walked ${walked}, fell ${fell}, scrolled ${scrolled}; max ${maxChanges} changed tiles`);
console.log(`Max hero lag ${maxHeroLag} cells; walking median ${median(walkingTiming)} cycles, falling median ${median(fallingTiming)} cycles`);
console.log(`Exact circles difference mean ${mean(differences).toFixed(2)} cells/step, worst ${Math.max(...differences)} cells`);
console.log(`generated: budget 2, ${timing.length} steps, median ${median(timing)} cycles, worst ${Math.round(Math.max(...oneStripTiming))} cycles; all budget-2 strips worst ${Math.round(Math.max(...allBudget2))} cycles, directed worst ${Math.round(Math.max(...directedTiming))} cycles`);
for(const [name,values] of Object.entries(operations))console.log(name,values.length,'steps, median',median(values),'worst',Math.round(Math.max(...values)));
for(const [name,values] of Object.entries(measurements))if(values.length)console.log(name,'max',Math.round(Math.max(...values)),'mean',Math.round(mean(values)));
console.log('Worst generated steps:',JSON.stringify(worstSteps));
console.log('Worst chunks:',JSON.stringify(worstChunks));
console.log('Piece including 35 cycles per queued write:',Math.round(Math.max(...pieceTotals)),'cycles');
console.log('Elapsed worst including interruptions:',Math.round(Math.max(...elapsedTiming)),'cycles');
const timingFailures=[];
if(Math.max(...measurements.chunk)>2100)timingFailures.push("update chunk exceeds 2100 cycles");
if(Math.max(...pieceTotals)>2100)timingFailures.push("chunk plus queue commit exceeds 2100 cycles");
if(Math.max(...measurements.colStatic)>2100||Math.max(...measurements.overlay)>2100)timingFailures.push("strip preparation piece exceeds 2100 cycles");
assert.equal(timingFailures.length,0,timingFailures.join('; '));
