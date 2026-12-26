#!/usr/bin/env node
'use strict';
// Combined geometric panel and tall map. Compare every visible picture and
// account for mainline work plus all IRQ/NMI time between consecutive steps.
const fs=require('node:fs'),assert=require('node:assert/strict');
const createNes=require('../nes'),{rasterAudit}=require('./raster-audit');
const {encodePng}=require('../../tools/png');
const {shakeProbe}=require('./shake-probe');
const dir='build/engine/olmec-tall/',read=name=>fs.readFileSync(dir+name);
const sym=Object.fromEntries(read('overlay.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const chr=read('overlay.chr'),data=read('test-data.bin'),panel=read('overlay-pixels.bin');
const backdrop=read('overlay-data.bin').subarray(0x1d00,0x1d81);
const kind=Uint8Array.from(data.subarray(0x600,0x600+2310)),look=Uint8Array.from(data.subarray(0x1000,0x1000+2310));
const publishedLook=look.slice(),even=process.argv.includes('--even'),audit=rasterAudit(sym);
const shaking=process.argv.includes('--shake');
let n,running=false,guarding=false,current,done=0,checked=0,edits=0,commits=0,lastCommitTick;
let bankA=0x81,bankC=0x82,bankedInterrupts=0,mapInterrupts=0,snapshot;
const phases=[],hidden=new Set();
let hiddenEdits=0,partialEdits=0,besideEdits=0,restored=0,maxDirty=0,simultaneous=0,interruptCycles=0,interruptStart;
const protectedAddresses=[
  ...Array.from({length:0x1e00},(_,i)=>0x6000+i),
  ...Array.from({length:14},(_,i)=>0x7ee0+i),
  ...Array.from({length:72},(_,i)=>0x7f38+i)
];
const protectedSet=new Set(protectedAddresses),sentinel=a=>(a*73+29)&255;
const byte=(name,offset=0)=>{const a=sym[name]+offset;return a>=0x6000&&a<0x8000?n.prgRam[a-0x6000]:n.ram[a];};
const word=name=>byte(name)|byte(name,1)<<8;
const set=(name,v)=>{const a=sym[name];n.ram[a]=v&255;n.ram[a+1]=v>>8;};
const shake=shakeProbe(sym,{get:byte,word,set},shaking);
const offset=2*8192;
function seed(){
  for(const a of protectedAddresses)n.prgRam[a-0x6000]=sentinel(a);
  for(let i=0;i<8192;i++)n.prgRam[offset+i]=sentinel(i);
  for(let i=0x1000;i<0x2000;i++)n.prgRam[3*8192+i]=sentinel(i);
  guarding=true;
}
function guard(){
  for(const a of protectedAddresses)assert.equal(n.prgRam[a-0x6000],sentinel(a),'bank zero '+a.toString(16));
  for(const [lo,hi] of [[0x906,0x90f],[0x1216,0x13ff],[0x1900,0x1cff],[0x1d81,0x1fff]])for(let i=lo;i<=hi;i++)
    assert.equal(n.prgRam[offset+i],sentinel(i),'map bank gap '+i.toString(16));
  for(let i=0x1000;i<0x2000;i++)assert.equal(n.prgRam[3*8192+i],sentinel(i),'later-creature bank 3');
  assert.deepEqual(n.prgRam.subarray(offset+0x1400,offset+0x1900),Uint8Array.from(data.subarray(0,0x500)),'cached LOOK planes');
  assert.deepEqual(n.prgRam.subarray(offset+0x1d00,offset+0x1d81),Uint8Array.from(backdrop),'cached backdrop');
  assert.deepEqual(n.prgRam.subarray(offset,offset+2310),kind,'KIND');
  assert.deepEqual(n.prgRam.subarray(offset+0x910,offset+0x910+2310),look,'LOOK');
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function bounds(x,y){
  if(x===65535||y===65535)return {col:0,row:0,w:0,h:0};
  const dx=even?x&~1:x;
  return {col:dx>>3,row:y>>3,w:8+Number((dx&7)!==0),h:8+Number((y&7)!==0)};
}
const inside=(r,x,y)=>x>=r.col&&x<r.col+r.w&&y>=r.row&&y<r.row+r.h;
function coverage(r,x,y){
  let count=0;
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)count+=+inside(r,x*2+dx,y*2+dy);
  return count;
}
function chooseEdits(p){
  const cx=word('DISPX'),cy=word('DISPY'),nx=cx+clamp(p.cx-cx,-8,8),ny=cy+clamp(p.cy-cy,-8,8);
  const old=bounds(word('BD_SHOW_X'),word('BD_SHOW_Y')),next=bounds(p.x,p.y);
  const left=Math.ceil((Math.max(cx,nx)+8)/16),right=Math.min(41,Math.floor((Math.min(cx,nx)+240)/16));
  const top=Math.ceil(Math.max(cy,ny)/16),bottom=Math.min(54,Math.floor((Math.min(cy,ny)+191)/16));
  const choices=[];
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)choices.push({x,y,cover:coverage(old,x,y),nextCover:coverage(next,x,y)});
  assert(choices.length>2,'shared viewport');
  const full=choices.filter(e=>e.cover===4),partial=choices.filter(e=>e.cover>0&&e.cover<4);
  const firstGroup=(done%3===0&&partial.length?partial:full.length?full:partial.length?partial:choices);
  const a=firstGroup[(done*17+3)%firstGroup.length];
  const beside=choices.filter(e=>(e.x!==a.x||e.y!==a.y)&&e.cover===0&&e.nextCover===0);
  const outside=beside.length?beside:choices.filter(e=>(e.x!==a.x||e.y!==a.y)&&e.cover===0);
  const b=outside[(done*11+7)%outside.length];
  return [a,b].map(e=>{
    const i=e.y*42+e.x;
    return {...e,k:kind[i]^1,l:(look[i]+1+(done%3))%14};
  });
}
function colour(bank,tile,x,y,pal){
  const a=bank*4096+tile*16+y,p=(chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
  return data[0x500+(p?pal*4+p:0)];
}
function expected(x,y,s){
  if(y<24){const tile=y>=8&&y<16&&x>=32&&x<112?'NES ENGINE'.charCodeAt((x-32)>>3):0;return colour(191,tile,x&7,y&7,0);}
  if(x<8||y>=231)return data[0x500];
  const wx=s.cx+x,wy=s.cy+s.shake+y-24,tx=wx>>3,ty=wy>>3;
  const displayX=even?s.bx&~1:s.bx;
  let result;
  if(inside(s.rect,tx,ty)&&tx<84&&ty<110){
    const px=wx-displayX,py=wy-s.by,p=px>=0&&px<64&&py>=0&&py<64?panel[py*64+px]:0;
    result=data[0x500+(p?12+p:0)];
  }else if(wx<672&&wy<880){
    const l=s.look[(wy>>4)*42+(wx>>4)],e=data[0x400+l],t=data[((wy>>3&1)*2+(wx>>3&1))*256+l];
    result=colour(128+(e&63),t,wx&7,wy&7,e>>6);
  }else result=data[0x500];
  if(s.marker){
    const sprites=[[120,101-s.shake,0],[176,129-s.shake,1]],ax=s.bx+24-s.cx,ay=s.by+48-s.cy-s.shake;
    if(ax>=0&&ax<256&&ay>=24&&ay<=215)sprites.push([ax,ay,2]);
    for(const [sx,sy,pal] of sprites)if(x>=sx&&x<sx+8&&y>=sy&&y<sy+16){
      const py=y-sy,a=592*1024+(py>>3)*16+(py&7),bit=7-(x-sx),p=(chr[a]>>bit&1)|((chr[a+8]>>bit&1)<<1);
      if(p)return data[0x510+pal*4+p];
    }
  }
  return result;
}
function compare(){
  if(!running||!snapshot)return;
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    const want=expected(x,y,snapshot),got=n.screen[y*256+x];
    if(got!==want)assert.fail(JSON.stringify({done,frame:n.frames,camera:[snapshot.cx,snapshot.cy],shake:snapshot.shake,body:[snapshot.bx,snapshot.by],x,y,want,got,edits:current?.edits,ready:byte('READY')}));
  }
  checked++;
}
const charge=()=>({cycle:n.cycles,irq:interruptCycles});
const active=(a,b)=>Math.round(b.cycle-a.cycle-(b.irq-a.irq));
const irqEnds=new Set(['NMI','IRQ'].map(k=>Math.min(...Object.values(sym).filter(v=>v>sym[k]&&v>=0x8000))-3));
const watch=[...new Set([...audit.watch,...shake.watch,sym.TR_MAP_TALL,sym['BD-STEP'],sym.BD_EDIT_END,sym.BD_STREAM_END,sym.BD_DIRTY_END,sym.SEND_STAGE,sym.SEND_COMMIT,sym.PUT_DIRTY,sym.BD_FIRST_END,sym.BD_SECOND_START,sym.BD_SECOND_END,sym.BD_FINISH_START,sym.BD_NEXT,sym.BG_NMI])];
n=createNes(read('overlay.nes'),{powerOnSeed:219,watch,writes:[...audit.writes,0x5113,0x5115,0x5116,...protectedAddresses],
  onExec(pc){
    audit.exec(n,pc);
    shake.exec(pc);
    if(pc===sym.TR_MAP_TALL)seed();
    if(pc===sym.NMI||pc===sym.IRQ){
      interruptStart=n.cycles-7;
      if(bankA===0xda)bankedInterrupts++;
      if(bankC===2)mapInterrupts++;
    }
    if(irqEnds.has(pc)&&interruptStart!==undefined){interruptCycles+=n.cycles+6-interruptStart;interruptStart=undefined;}
    if(pc===sym.IRQ&&byte('IRQPHASE')===0){
      const bx=word('BD_SHOW_X'),by=word('BD_SHOW_Y');
      snapshot={cx:word('DISPX'),cy:word('DISPY'),shake:shake.drawn(),bx,by,rect:bounds(bx,by),marker:word('BD_COMMITS')!==0,look:publishedLook.slice()};
    }
    if(!running||!current)return;
    const p=current;
    if(pc===sym['BD-STEP'])p.start=charge();
    if(pc===sym.BD_EDIT_END){
      p.editEnd=charge();
      assert.equal(word('BD_EDIT_OK'),65535,'two cell changes accepted');
      for(const e of p.edits){
        const i=e.y*42+e.x;kind[i]=e.k;look[i]=e.l;edits++;
        if(e.cover===4)hiddenEdits++;else if(e.cover)partialEdits++;else besideEdits++;
        const old=bounds(word('BD_SHOW_X'),word('BD_SHOW_Y'));
        for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
          const tx=e.x*2+dx,ty=e.y*2+dy;
          if(inside(old,tx,ty))hidden.add(ty*84+tx);
        }
      }
    }
    if(pc===sym.SEND_STAGE||pc===sym.SEND_COMMIT){
      assert.equal(bankA,0x81,'A000 bank restored');
      assert.equal(bankC,0x82,'C000 bank restored');
    }
    if(pc===sym.SEND_STAGE){
      const records=p.edits.reduce((sum,e)=>sum+4-e.cover,0);
      assert.equal(byte('QREADY'),records*4,'automatic visible-fragment queue');
      assert.equal(byte('QCOUNT'),0);
      p.dirty=byte('QREADY');p.pend=byte('PEND');maxDirty=Math.max(maxDirty,p.dirty);
      if((p.pend&6)===6&&p.dirty)simultaneous++;
    }
    if(pc===sym.PUT_DIRTY&&(byte('READY')&0x40)){
      assert(!p.published);
      for(const e of p.edits)publishedLook[e.y*42+e.x]=e.l;
      p.published=true;
    }
    if(pc===sym.PUT_DIRTY&&!(byte('READY')&0x40))assert.equal(byte('QREADY'),0,'commit dirty list cleared');
    if(pc===sym.BD_STREAM_END)p.streamEnd=charge();
    if(pc===sym.BD_DIRTY_END)p.dirtyEnd=charge();
    if(pc===sym.BD_FIRST_END)p.firstEnd=charge();
    if(pc===sym.BD_SECOND_START)p.secondStart=charge();
    if(pc===sym.BD_SECOND_END)p.secondEnd=charge();
    if(pc===sym.BD_FINISH_START)p.finishStart=charge();
    if(pc===sym.BG_NMI){
      const tick=word('TICKS');
      if(lastCommitTick!==undefined)assert.equal((tick-lastCommitTick)&65535,2,JSON.stringify({issue:'two-picture cadence',done,body:[p.x,p.y],camera:[word('CAMX'),word('CAMY')],first:p.firstEnd&&active(p.start,p.firstEnd),second:p.secondEnd&&active(p.secondStart,p.secondEnd),dirty:p.dirty,pend:p.pend,tiles:byte('BG_COUNT'),writes:byte('BG_WRITES'),tick,lastCommitTick}));
      lastCommitTick=tick;commits++;
    }
    if(pc===sym.BD_NEXT){
      assert.equal(word('BD_RESULT'),65535,JSON.stringify({done,p,tiles:byte('BG_COUNT'),writes:byte('BG_WRITES'),err:byte('BG_ERR')}));
      assert.equal(word('BD_SHOW_X'),p.x);assert.equal(word('BD_SHOW_Y'),p.y);
      assert(p.published,'stage sent its dirty queue');
      const end=charge(),first=active(p.start,p.firstEnd),second=active(p.secondStart,p.secondEnd),finish=active(p.finishStart,end);
      const irq=Math.round(end.irq-p.start.irq);
      // Reserve 24 cycles for the small marker/return/call boundaries around
      // the two wait loops; the elapsed idle polling is excluded.
      const total=first+second+finish+irq+24;
      phases.push({done,x:p.x,y:p.y,cx:word('DISPX'),cy:word('DISPY'),first,second,finish,irq,total,editCycles:active(p.start,p.editEnd),streamCycles:active(p.editEnd,p.streamEnd),dirtyCycles:active(p.streamEnd,p.dirtyEnd),prepareCycles:active(p.dirtyEnd,p.firstEnd)+second,headroom:59560-total,tiles:byte('BG_COUNT'),writes:byte('BG_WRITES'),dirty:p.dirty,pend:p.pend});
      const r=bounds(p.x,p.y);
      for(const i of hidden){
        const tx=i%84,ty=Math.floor(i/84);
        if(!inside(r,tx,ty)){
          const cameraX=word('DISPX')>>3,cameraY=word('DISPY')>>3;
          if(tx>cameraX&&tx<=cameraX+32&&ty>=cameraY&&ty<cameraY+27)restored++;
          hidden.delete(i);
        }
      }
      done++;
    }
  },
  onWrite(a,v){
    audit.write(n,a,v);
    if(a===0x5115)bankA=v;if(a===0x5116)bankC=v;
    if(guarding&&a===0x5113)assert.equal(v,0,'bank zero remains mapped');
    if(guarding&&protectedSet.has(a))assert.fail('write to gameplay RAM '+a.toString(16));
  },
  onFrame(){compare();}
});
for(let i=0;i<36;i++)n.frame();
assert(guarding);guard();assert.equal(word('BD_SHOW_X'),65535);assert.equal(word('BD_DONE'),0);
if(even){n.prgRam[sym.BG_MAP_BANK-0x6000]=0xd9;n.prgRam[sym.BG_PHASE_SHIFT-0x6000]=1;}
const path=[];
const add=(x,y,cx=clamp(x-92,0,416),cy=clamp(y-85,0,673))=>path.push({x,y,cx,cy});
for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++)add(80+(dy&1?7-dx:dx),80+dy);
for(let i=0;i<=480;i++)add(88+i,88+Math.round(i*1.34-150*Math.sin(Math.PI*i/480)));
for(let i=0;i<=60;i++)add(568-i*4,731-i*6);
// Full 9x9 phases travel diagonally while both camera axes move.
for(let i=0;i<=32;i++)add(330+i*8,373+i*8);
for(let i=1;i<=32;i++)add(585+i*4,629+i*8);
for(let i=1;i<=32;i++)add(713-i*4,885-i*8);
for(let i=1;i<=16;i++)add(585-i*4,629);
for(const i of [...Array.from({length:16},(_,i)=>i+1),...Array.from({length:16},(_,i)=>15-i)])add(521,629,416-8*i,544-8*i);
const commands=Buffer.alloc(path.length*20);
function send(p){
  current={...p,edits:chooseEdits(p)};
  for(const [i,v] of [p.x,p.y,p.cx,p.cy,8,40].entries())commands.writeUInt16LE(v,done*20+i*2);
  set('CAMSTEP',8);set('BD_BATCH',40);
  set('BD_X',p.x);set('BD_Y',p.y);set('BD_CX',p.cx);set('BD_CY',p.cy);
  current.edits.forEach((e,i)=>[e.k,e.l,e.x,e.y].forEach((v,j)=>{
    n.ram[sym.BD_EDITS+i*4+j]=v;commands[done*20+12+i*4+j]=v;
  }));
  set('BD_GO',1);
}
running=true;send(path[0]);
let sent=1;
for(let k=0;k<120000000&&done<path.length;k++){
  n.instruction();
  if(done===sent&&done<path.length){guard();send(path[sent++]);}
}
assert.equal(done,path.length,'combined fixture timeout');
n.frame();running=false;guard();
assert.equal(commits,done);assert.equal(edits,done*2);
assert(hiddenEdits>0&&partialEdits>0&&besideEdits>0&&restored>0&&simultaneous>0,'coverage');
const worst=phases.reduce((a,b)=>a.total>b.total?a:b),summary=audit.summary();
const rgba=Buffer.alloc(61440*4);n.screen.forEach((c,i)=>rgba.writeUInt32BE((createNes.PALETTE[c]*256+255)>>>0,i*4));
const stem=dir+(even?'even':'full')+(shaking?'-shake':'');
fs.writeFileSync(stem+'-preview.png',encodePng({w:256,h:240,data:rgba}));
fs.writeFileSync(stem+'-commands.bin',commands);
fs.writeFileSync(stem+'-cycles.json',JSON.stringify(phases,null,2));
console.log(JSON.stringify({horizontalPhases:even?4:8,...(shaking?{shake:shake.summary()}:{}),steps:done,pictures:checked,pixels:checked*61440,edits,hiddenEdits,partialEdits,besideEdits,restored,simultaneous,maxDirty,protectedBytes:protectedAddresses.length,maxTiles:Math.max(...phases.map(p=>p.tiles)),maxPpuWrites:Math.max(...phases.map(p=>p.writes)),worst,meanCycles:Math.round(phases.reduce((a,b)=>a+b.total,0)/phases.length),bankedInterrupts,mapInterrupts,maxNmi:summary.maxNmi,maxPpu:summary.maxPpu,latePpu:summary.latePpu,invalidEx:summary.invalidEx}));
assert(worst.headroom>=15000,'headroom target '+JSON.stringify(worst));
