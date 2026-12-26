#!/usr/bin/env node
'use strict';
// Geometric 34/38/42-row lighting fixture. Independent integer disc/span
// model from the engine's directed light tests, parameterized by height.
const fs=require('node:fs'),assert=require('node:assert/strict');
const createNes=require('../nes'),{rasterAudit}=require('./raster-audit');
const {encodePng}=require('../../tools/png');
const {shakeProbe}=require('./shake-probe');
const rows=Number(process.argv.find(v=>/^\d+$/.test(v))||42);
const legacy=process.argv.includes('--baseline');
const shaking=process.argv.includes('--shake');
const behind=process.argv.includes('--behind');
assert(!behind || !legacy, 'the backdrop packet lives in the banked light workspace');
assert([34,38,42].includes(rows)&&(!legacy||rows===34));
const mode=legacy?'legacy':'banked',dir='build/engine/room-light/';
const read=f=>fs.readFileSync(dir+f);
const rom=read(mode+'/light.nes'),chr=read('test.chr'),data=read('test-data.bin');
const sym=Object.fromEntries(read(mode+'/light.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
// Give one quarter of a common fixture LOOK a repeating backdrop. The
// expected colour below selects a backdrop LOOK directly from its world cell.
const wallLook = 1;
const wallPattern = (x,y) => 2 + ((x >> 1) & 3) + 4 * ((y >> 1) & 3);
const packet = Buffer.alloc(129);
if (behind) {
  for (let y=0;y<8;y++) for (let x=0;x<8;x++) {
    const l=wallPattern(x,y), q=2*(y&1)+(x&1);
    packet[y*8+x]=data[q*256+l];
    packet[64+y*8+x]=data[0x400+l];
  }
  packet[128]=0xE3;
  const area=16+2*8192;
  packet.copy(rom,area+0x1D00);
  rom[area+wallLook]=0xFF;
}
const cols=42,tileRows=rows*2,cells=rows*cols,maxY=rows*16-(rows===34?208:207);
const radii2=[-1,1,4,9,16,20,25,36,42,49];
const staticCovers=(x,y,l)=>l.radius>0&&(x-l.x)**2+(y-l.y)**2<=l.radius*l.radius;
const kind=Uint8Array.from(data.subarray(0x600,0x600+cells)),look=Uint8Array.from(data.subarray(0x1000,0x1000+cells));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const key=(x,y)=>x+','+y;
const disc=(r2,r=7)=>{
  const points=[];
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r2)points.push([x,y]);
  return points;
};
function model(wanted,lamps){
  const state={active:wanted.map(s=>({...s})),pending:[false,false,false],resume:[0,0,0],heroHold:false,next:1,
    lamps:lamps.map(l=>({...l,radius:l.radius??12,target:l.radius??12,link:255})),
    settled:[255,255,255],static:new Uint8Array(84*tileRows),busy:null,
    moving:wanted.map(s=>new Set(disc(radii2[s.shape]).map(([x,y])=>[x+s.x,y+s.y]).filter(([x,y])=>x>=0&&x<84&&y>=0&&y<tileRows).map(([x,y])=>key(x,y))))};
  for(let y=0;y<tileRows;y++)for(let x=0;x<84;x++)state.static[y*84+x]=+state.lamps.some(l=>staticCovers(x,y,l));
  return state;
}
function litAt(state,x,y){return x>=0&&x<84&&y>=0&&y<tileRows&&(!!state.static[y*84+x]||state.moving.some(m=>m.has(key(x,y))));}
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
      for(let old=y&mask;old<tileRows;old+=mask+1){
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
        if(y>=0&&y<tileRows){
          if(!update(y)){state.resume[slot]=i;return true;}
          if(slot===0){maxTiles=Math.max(changed.length,16);maxRuns=Math.max(runs,10);}
        }
      }else{
        const idx=i-near.length;
        for(let y=idx;y<tileRows;y+=16){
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
      if(x>=0&&x<84&&y>=0&&y<tileRows){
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

const audit=rasterAudit(sym),stats={step:[],commit:[],put:[],update:[],stream:[],chunk:[],colStatic:[],overlay:[],load:[],reset:[]};
let n,boot=false,guarding=false,bankC=0x82,interruptCycles=0,interruptStart;
let checked=0,steps=0,changes=0,maxWrites=0,edits=0,sourceChanges=0,deltaWrites=[],deltaRuns=0;
const totalTiming=[],pieces=[];
const starts={},markers=new Map();
const guardRanges=legacy?[[0x6800,0x690f],[0x7190,0x7dff]]:
  [[0x6000+cells,0x690f],[0x6910+cells,0x7dff]];
const guardAddresses=guardRanges.flatMap(([lo,hi])=>Array.from({length:hi-lo+1},(_,i)=>lo+i));
const guardSet=new Set(guardAddresses),sentinel=a=>(a*73+17)&255;
const workGuard=legacy?[]:[[0x0d00,0x1593],[0x180b,0x18a3],[0x1c40,behind?0x1cff:0x1fff],...(behind?[[0x1d80,0x1fff]]:[])].flatMap(([lo,hi])=>Array.from({length:hi-lo+1},(_,i)=>lo+i));
const mem=name=>{
  const a=sym[name];
  if(a>=0xc000&&a<0xe000)return [n.prgRam,2*8192+a-0xc000];
  if(a>=0x6000&&a<0x8000)return [n.prgRam,a-0x6000];
  return [n.ram,a];
};
function get(name){const [m,a]=mem(name);return m[a];}
function word(name){const [m,a]=mem(name);return m[a]|m[a+1]<<8;}
function set(name,v){const [m,a]=mem(name);m[a]=v&255;m[a+1]=v>>8;}
const shake=shakeProbe(sym,{get,word,set},shaking);
function block(name,v){const [m,a]=mem(name);m.set(v,a);}
function readBlock(name,length){const [m,a]=mem(name);return m.slice(a,a+length);}
for(const [name,start,end] of [['step','RL_STEP_START','RL_STEP_END'],['commit','RL_COMMIT_START','RL_COMMIT_END']]){
  markers.set(sym[start],{name,start:true});markers.set(sym[end],{name,start:false});
}
for(const [name,entry] of [['put','LIGHT_PUT'],['update','LIGHT_UPDATE'],['stream','STREAM'],['chunk','L_CHUNK'],['colStatic','L_COL_STATIC'],['overlay','L_MASK_CIRCLES'],['load','LIGHT_LOAD_TABLES'],['reset','LIGHT_RESET']]){
  if(sym[entry]===undefined)continue;
  markers.set(sym[entry],{name,start:true});
  for(let pc=0x8000;pc<0xbffd;pc++){
    const at=16+pc-0x8000;
    if(rom[at]===0x20&&(rom[at+1]|rom[at+2]<<8)===sym[entry])markers.set(pc+3,{name,start:false});
  }
}
const irqEnds=new Set(['NMI','IRQ'].map(k=>Math.min(...Object.values(sym).filter(v=>v>sym[k]&&v>=0x8000))-3));
let collecting=false,high=true,address=0,increment=1,bankedInterrupts=0,backdropReveals=0;
n=createNes(rom,{powerOnSeed:92,watch:[...new Set([...audit.watch,...shake.watch,...markers.keys(),sym.RL_BOOT,...(behind?[sym.L_BACKDROP_TILE]:[])])],
  writes:[...audit.writes,0x5113,0x5116,...guardAddresses],
  onExec(pc){
    audit.exec(n,pc);
    if(behind && pc===sym.L_BACKDROP_TILE)backdropReveals++;
    shake.exec(pc);
    if(pc===sym.RL_BOOT){set('L_ROOM_ROWS',rows);boot=true;}
    if(pc===sym.NMI||pc===sym.IRQ){interruptStart=n.cycles-7;if(bankC===2)bankedInterrupts++;}
    if(irqEnds.has(pc)&&interruptStart!==undefined){interruptCycles+=n.cycles+6-interruptStart;interruptStart=undefined;}
    const mark=markers.get(pc);if(!mark)return;
    if(mark.start){
      starts[mark.name]={cycle:n.cycles,interruptCycles,total:get('L_WORK_TOTAL')};
      if(mark.name==='put'){collecting=true;high=true;increment=1;}
    }else if(starts[mark.name]){
      const t=starts[mark.name];
      const cycles=Math.round(n.cycles-t.cycle-(mark.name==='put'?0:interruptCycles-t.interruptCycles));
      if(guarding){
        stats[mark.name].push(cycles);
        if(mark.name==='chunk')pieces.push(cycles+35*(get('L_WORK_TOTAL')-t.total));
      }
      delete starts[mark.name];
      if(mark.name==='put')collecting=false;
    }
  },
  onWrite(a,v){
    audit.write(n,a,v);
    if(a===0x5116){bankC=v;if(guarding&&v<0x80)assert.equal(v,2,'unrelated RAM bank selected');}
    if(guarding&&a===0x5113)assert.equal(v,0,'bank zero window changed');
    if(guarding&&guardSet.has(a))assert.fail('write to protected gameplay address '+a.toString(16));
    if(!collecting)return;
    assert(a<0x5c00||a>=0x6000,'lighting preserves ExRAM');
    if(a===0x2000)increment=(v&4)?32:1;
    else if(a===0x2006){if(high)address=v<<8;else{address|=v;deltaRuns++;}high=!high;}
    else if(a===0x2007){assert(high&&address>=0x2000&&address<0x23c0);deltaWrites.push([address-0x2000,v]);address+=increment;}
  }
});
for(let i=0;i<20&&!boot;i++)n.frame();
assert(boot);
n.prgRam.set(kind,0);n.prgRam.set(look,0x910);
for(const a of guardAddresses)n.prgRam[a-0x6000]=sentinel(a);
for(const a of workGuard)n.prgRam[2*8192+a]=sentinel(a);
guarding=true;
function guard(){
  for(const a of guardAddresses)assert.equal(n.prgRam[a-0x6000],sentinel(a),'protected '+a.toString(16));
  for(const a of workGuard)assert.equal(n.prgRam[2*8192+a],sentinel(a),'workspace gap '+a.toString(16));
  assert.deepEqual(n.prgRam.subarray(0,cells),kind,'KIND plane');
  assert.deepEqual(n.prgRam.subarray(0x910,0x910+cells),look,'LOOK plane');
}
function command(op){
  const before=word('L_DONE');set('L_COMMAND',op);
  for(let i=0;i<80;i++){n.frame();if(word('L_DONE')!==before){assert.equal(bankC,0x82,'restore ordinary data bank');return;}}
  assert.fail('light command timed out '+op);
}
function desired(v){block('L_WANTED',v.flatMap(s=>[s.x,s.y,s.shape]));}
function initialLamps(lamps){block('L_LAMPS',lamps.flatMap(l=>[l.x,l.y,l.radius??12]));const [m,a]=mem('L_LAMP_COUNT');m[a]=lamps.length;}
function compareMask(state){
  const bitmap=readBlock('L_STATIC',tileRows*11);
  for(let y=0;y<tileRows;y++)for(let x=0;x<84;x++)assert.equal(!!(bitmap[y*11+(x>>3)]&(1<<(x&7))),!!state.static[y*84+x],`static mask ${x},${y}`);
  assert.deepEqual([...readBlock('L_ACTIVE',9)],state.active.flatMap(s=>[s.x,s.y,s.shape]),'active centres');
  assert.equal(get('L_BUSY'),state.busy?2:0,'busy state');
  assert.deepEqual([...readBlock('L_PENDING',3)],state.pending.map(Number),'pending rows');
  const tag=readBlock('L_ROW_TAG',48),lo=readBlock('L_ROW_LO',48),hi=readBlock('L_ROW_HI',48);
  for(let slot=0;slot<3;slot++){
    const actual=new Set();
    for(let i=slot*16;i<slot*16+16;i++){
      if(tag[i]===255)continue;
      assert(tag[i]<tileRows&&tag[i]%16===i-slot*16,'valid tagged row');
      for(let x=lo[i];x<hi[i];x++)actual.add(key(x,tag[i]));
    }
    assert.deepEqual(actual,state.moving[slot],'shown spans '+slot);
  }
  const lamps=readBlock('L_LAMPS',48);
  for(const [i,l] of state.lamps.entries())assert.equal(lamps[i*3+2],l.radius,'static radius');
}
function visibleLook(x,y){
  const l=look[(y>>1)*cols+(x>>1)];
  return behind && l===wallLook && !(x&1) && !(y&1) ? wallPattern(x,y) : l;
}
function tileAt(x,y,l){
  if(x>=84||y>=tileRows)return 0;
  return l?data[256*((y&1)*2+(x&1))+visibleLook(x,y)]:255;
}
function colour(bank,tile,x,y,pal){
  const a=bank*4096+tile*16+y,p=(chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
  return data[0x500+(p?pal*4+p:0)];
}
function compare(state){
  const cx=word('DISPX'),cy=word('DISPY'),offset=shake.drawn();
  const lit=state?Uint8Array.from({length:84*tileRows},(_,i)=>+litAt(state,i%84,Math.floor(i/84))):null;
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    let want=data[0x500];
    if(y>=24&&y<231&&x>=8){
      const wx=x+cx,wy=y+cy+offset-24,tx=wx>>3,ty=wy>>3,l=visibleLook(tx,ty),e=data[0x400+l];
      if(!state||lit[ty*84+tx])want=colour(e&63,tileAt(tx,ty,true),wx&7,wy&7,e>>6);
    }
    const got=n.screen[y*256+x];
    if(want!==got)assert.fail(JSON.stringify({mode,rows,behind,picture:checked,cx,cy,shake:offset,x,y,want,got,state:state&&{active:state.active,lamps:state.lamps,busy:state.busy}}));
  }
  checked++;guard();
}
function rebuild(wanted,lamps,x,y){
  desired(wanted);initialLamps(lamps);set('TARGETX',x);set('TARGETY',y);command(1);
  const state=model(wanted,lamps);compareMask(state);compare(state);
  if(!legacy){
    const ram=n.prgRam.subarray(2*8192,3*8192),light=read('light-data.bin').subarray(8*8192);
    const expected=Uint8Array.from(data.subarray(0,0x500));
    if(behind) {
      expected[wallLook]=0xFF;
      assert.deepEqual(ram.slice(0x1D00,0x1D80),Uint8Array.from(packet.subarray(0,128)),'backdrop packet cache');
    }
    assert.deepEqual(ram.slice(0,0x500),expected,'LOOK cache');
    assert.deepEqual(ram.slice(0x500,0x800),Uint8Array.from(light.subarray(0,0x300)),'ring directory');
    assert.deepEqual(ram.slice(0x900,0xd00),Uint8Array.from(light.subarray(0x900,0xd00)),'ring data');
  }
  return state;
}
function step(state,wanted,x,y,budget=2){
  const oldX=word('DISPX')>>3,oldY=word('DISPY')>>3;
  desired(wanted);set('TARGETX',x);set('TARGETY',y);set('L_PIECES',budget);
  deltaWrites=[];deltaRuns=0;
  const starts=Object.fromEntries(['step','commit','put'].map(k=>[k,stats[k].length]));
  command(2);
  totalTiming.push(['step','commit','put'].reduce((n,k)=>n+stats[k].slice(starts[k]).reduce((a,b)=>a+b,0),0));
  const nx=word('DISPX')>>3,ny=word('DISPY')>>3;
  const result=advance(state,wanted,budget,{left:Math.max(nx,oldX)+1,right:Math.min(84,Math.min(nx,oldX)+33),top:Math.max(ny,oldY),bottom:Math.min(tileRows,Math.min(ny,oldY)+27)});
  assert.equal(get('L_CHUNK_COUNT'),result.used,'piece count');
  compareMask(state);
  const expected=result.changed.map(([c,r,lit])=>[(r%30)*32+(c&31),tileAt(c,r,lit)]);
  assert.deepEqual(deltaWrites,expected,'ordered light delta writes');
  assert.equal(deltaRuns,result.runs,'light delta runs');
  maxWrites=Math.max(maxWrites,expected.length);changes+=expected.length;
  compare(state);steps++;
}
function move(state,wanted,x,y){
  for(let i=0;i<100;i++){
    step(state,wanted,x,y);
    if(word('DISPX')===x&&word('DISPY')===y)return;
  }
  assert.fail('camera timeout');
}
function edit(state,x,y){
  const i=y*cols+x,newKind=kind[i]^1,newLook=(look[i]+3)%14;
  set('L_ARGX',x);set('L_ARGY',y);set('L_SLOT',newKind);set('L_R2',newLook);
  command(9);assert.equal(word('L_RESULT'),65535);
  kind[i]=newKind;look[i]=newLook;edits++;compare(state);
}
let wanted=[{x:12,y:8,shape:7},{x:22,y:12,shape:4},{x:80,y:tileRows-4,shape:4}];
let lamps=[{x:3,y:3,radius:12},{x:24,y:18,radius:12},{x:78,y:tileRows-5,radius:12}];
let state=rebuild(wanted,lamps,0,0);
for(const [x,y] of [[416,0],[416,maxY],[0,maxY],[0,0],[205,maxY-9]]){
  move(state,wanted,x,y);edit(state,Math.min(41,(x>>4)+7),Math.min(rows-1,(y>>4)+6));
}
// Move the hero and two moving lights through the lower edge of every height.
for(let i=0;i<54;i++){
  wanted=[{x:clamp(10+i,0,83),y:clamp(10+i,0,tileRows-1),shape:4+i%5},
    {x:clamp(30+i,0,83),y:clamp(14+i,0,tileRows-1),shape:4},
    {x:clamp(83-i,0,83),y:clamp(tileRows-3-i,0,tileRows-1),shape:3}];
  step(state,wanted,clamp(wanted[0].x*8-128,0,416),clamp(wanted[0].y*8-104,0,maxY));
  if(i%13===0)edit(state,wanted[0].x>>1,wanted[0].y>>1);
}
// Exercise the full static list, including overlapping neighbors during
// the removal of a lamp at the lower edge of the room.
wanted=[{x:18,y:tileRows-10,shape:7},{x:24,y:tileRows-8,shape:4},{x:4,y:4,shape:3}];
lamps=[{x:8,y:tileRows-5,radius:12},...Array.from({length:15},(_,i)=>({x:12+i%5*5,y:tileRows-4-Math.floor(i/5)*8,radius:12}))];
state=rebuild(wanted,lamps,0,maxY);
set('L_SLOT',0);command(7);assert.equal(word('L_RESULT'),65535);removeLamp(state,0);sourceChanges++;
for(let i=0;state.lamps[0].radius||state.busy;i++){
  assert(i<1800,'overlapping lamp removal timeout');step(state,wanted,0,maxY,3);
}
wanted=[{x:42,y:tileRows-5,shape:7},{x:46,y:tileRows-8,shape:4},{x:4,y:4,shape:3}];
state=rebuild(wanted,[],205,maxY);
set('L_SLOT',1);command(10);
const slot=settleLamp(state,1,wanted);assert.equal(word('L_RESULT'),slot);sourceChanges++;
wanted[1].shape=0;
for(let i=0;state.lamps[slot].radius!==12||state.active[1].shape||state.pending[1]||state.busy;i++){
  assert(i<1800,'flare growth timeout');step(state,wanted,205,maxY,3);
}
set('L_SLOT',slot);command(7);assert.equal(word('L_RESULT'),65535);removeLamp(state,slot);sourceChanges++;
wanted[1]={x:44,y:tileRows-10,shape:4};
for(let i=0;state.lamps[slot].radius||state.busy||state.active[1].shape!==wanted[1].shape||state.pending[1];i++){
  assert(i<1800,'flare removal timeout');step(state,wanted,205,maxY,3);
}
edit(state,22,rows-2);
const darkRgba=Buffer.alloc(61440*4);n.screen.forEach((c,i)=>darkRgba.writeUInt32BE((createNes.PALETTE[c]*256+255)>>>0,i*4));
fs.writeFileSync(dir+mode+'-'+rows+(shaking?'-shake':'')+'-dark.png',encodePng({w:256,h:240,data:darkRgba}));
if(shaking){
  wanted=[{x:25,y:25,shape:9},{x:40,y:25,shape:4},{x:4,y:4,shape:3}];
  for(const y of [0,...Array.from({length:8},(_,i)=>128+i),maxY]){
    move(state,wanted,116,y);
    for(let i=0;i<24;i++)step(state,wanted,116,y);
  }
  const coverage=shake.summary();
  assert.equal(coverage.fineMask,255,'every fine Y phase with lighting');
  assert(coverage.top&&coverage.bottom,'shake clamp at both room edges with lighting');
}
for(const [distance,status] of [[0,0],[17,0],[160,0],[999,0],[40,1],[40,2]]){
  set('L_DISTANCE',distance);set('L_STATE',status);command(4);
  const radius=(status===1?32:status===2?96:96-64*Math.min(.9,Math.min(distance,160)/160))/8;
  let best=1;for(let i=2;i<10;i++)if(Math.abs(Math.sqrt(radii2[i])-radius)<Math.abs(Math.sqrt(radii2[best])-radius))best=i;
  assert.equal(word('L_RESULT'),best,'hero radius');
}
for(const [x,y,shape,slot] of [[83,tileRows-1,4,2],[84,0,4,1],[1,tileRows,4,1],[1,1,5,2],[1,1,3,3]]){
  set('L_ARGX',x);set('L_ARGY',y);set('L_R2',shape);set('L_SLOT',slot);command(5);
  assert.equal(word('L_RESULT'),x<84&&y<tileRows&&slot<3&&shape<=(slot?4:9)?65535:0,'source bounds');
}
command(6);assert.equal(get('L_ENABLED'),0);compare(null);
set('L_ARGX',83);set('L_ARGY',tileRows-1);command(8);assert.equal(word('L_RESULT'),0,'initial lamp at last tile');
set('L_ARGY',tileRows);command(8);assert.equal(word('L_RESULT'),65535,'invalid initial lamp');
// Normal background after disabling lighting, including subsequent scroll.
set('TARGETX',0);set('TARGETY',0);command(2);compare(null);
assert.equal(n.warnings.size,0);
const rgba=Buffer.alloc(61440*4);n.screen.forEach((c,i)=>rgba.writeUInt32BE((createNes.PALETTE[c]*256+255)>>>0,i*4));
fs.writeFileSync(dir+mode+'-'+rows+(shaking?'-shake':'')+'.png',encodePng({w:256,h:240,data:rgba}));
const cycles=Object.fromEntries(Object.entries(stats).filter(([,v])=>v.length).map(([name,v])=>[name,{count:v.length,max:Math.max(...v),mean:Math.round(v.reduce((a,b)=>a+b,0)/v.length*100)/100}]));
const raster=audit.summary();
const maxPiece=Math.max(...pieces);

const totalCycles={max:Math.max(...totalTiming),mean:Math.round(totalTiming.reduce((a,b)=>a+b,0)/totalTiming.length*100)/100};
if(behind)assert(backdropReveals>0,'a lighting update revealed a marked quarter');
console.log(JSON.stringify({mode,rows,...(behind?{backdropReveals}:{}),...(shaking?{shake:shake.summary()}:{}),pictures:checked,pixels:checked*61440,steps,changes,maxWrites,edits,sourceChanges,protectedBytes:guardAddresses.length,workGuardBytes:workGuard.length,bankedInterrupts,totalCycles,maxPiece,cycles,maxNmi:raster.maxNmi,maxPpu:raster.maxPpu,latePpu:raster.latePpu,invalidEx:raster.invalidEx}));
