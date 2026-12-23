#!/usr/bin/env node
'use strict';
// Pixel-exact original geometric tall-room fixture, using the same command
// sequence in the legacy and banked renderer. Protect the gameplay allocations
// from the first map copy onward.
const fs = require('node:fs'), assert = require('node:assert/strict');
const createNes = require('../nes'), { rasterAudit } = require('./raster-audit');
const {encodePng} = require('../../tools/png');
const {shakeProbe}=require('./shake-probe');
const dir = 'build/engine/tall-room/';
const baseline = process.argv.includes('--baseline'),atomic = process.argv.includes('--atomic');
const shaking=process.argv.includes('--shake');
const rows = process.argv.includes('--short') ? 42 : 55;
const banked = !baseline && rows > 42, name = baseline ? 'baseline' : 'tall';
const read = f => fs.readFileSync(dir+f);
const sym = Object.fromEntries(read(name+'.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const chr = read('test.chr'), data = read('test-data.bin'), cols=42, cells=rows*cols;
const kind = Uint8Array.from(data.subarray(0x600,0x600+cells));
const look = Uint8Array.from(data.subarray(0x1000,0x1000+cells));
const publishedLook=look.slice();
let drawnLook=look.slice(),drawnX=0,drawnY=0,drawnShake=0,lastSplit=false,pendingEdit;
const phase=Number(process.env.TALL_CALLBACK_CYCLES||0),traces=[];
let acknowledgedBeforeDisplay=0,publishedBeforeDisplay=0,legacyEarly=0;
let legacyCase;
const offset = banked ? 2*8192 : 0, maxX=416,maxY=rows*16-207;
const audit = rasterAudit(sym);
let n, guarding=false, started=false, running=false, checked=0, edits=0;
let bankA=0x81,bankC=0x82,interruptsInTall=0,interruptsInMap=0;
const protectedRanges = banked ? [[0x6000,0x7dff]] : rows===42 ?
  [[0x6800,0x690f],[0x7190,0x7dff]] : [[0x6906,0x690f],[0x7216,0x7dff]];
const protectedAddresses = protectedRanges.flatMap(([lo,hi])=>Array.from({length:hi-lo+1},(_,i)=>lo+i));
const protectedSet = new Set(protectedAddresses), sentinel = a => ((a>>>8)*19+a*73+37)&255;
const stats = {edit:[],stream:[],dirty:[]}, begin={};
const irqEnds = new Map(['NMI','IRQ'].map(k=>[Math.min(...Object.values(sym).filter(v=>v>sym[k]&&v>=0x8000))-3,k]));
const interruptStart={};let interruptCycles=0;
const byte=name=>sym[name]>=0x6000?n.prgRam[sym[name]-0x6000]:n.ram[sym[name]], word=name=>byte(name)|(n.ram[sym[name]+1]<<8);
const set=(name,value)=>{n.ram[sym[name]]=value&255;n.ram[sym[name]+1]=value>>8;};
const shake=shakeProbe(sym,{get:byte,word,set},shaking);
function guard() {
  for(const a of protectedAddresses)assert.equal(n.prgRam[a-0x6000],sentinel(a),'protected '+a.toString(16));
  if(banked)for(const [lo,hi] of [[0x906,0x90f],[0x1216,0x1fff]])
    for(let i=lo;i<=hi;i++)assert.equal(n.prgRam[offset+i],sentinel(i),'bank 2 guard '+i.toString(16));
}
function seedGuards() {
  for(const a of protectedAddresses)n.prgRam[a-0x6000]=sentinel(a);
  if(banked)for(let i=0;i<8192;i++)n.prgRam[offset+i]=sentinel(i);
  guarding=true;
}
const watch = [...audit.watch,...shake.watch,sym.PUT_DIRTY,sym.SEND,sym.SEND_STAGE,sym.TR_START,sym.TR_MAP_DIRECT,...(sym.TR_MAP_TALL===undefined?[]:[sym.TR_MAP_TALL])];
for(const stage of Object.keys(stats))for(const mark of ['START','END'])watch.push(sym['TR_'+stage.toUpperCase()+'_'+mark]);
n=createNes(read(name+'.nes'),{
  powerOnSeed:183,watch,writes:[...audit.writes,0x5113,0x5115,0x5116,...protectedAddresses],
  onExec(pc){
    audit.exec(n,pc);
    shake.exec(pc);
    if(pc===sym.TR_START){set('TR_ROWS',rows);set('TR_ATOMIC',Number(atomic));set('TR_GO',1);started=true;}
    if(pc===sym.TR_MAP_DIRECT||pc===sym.TR_MAP_TALL)seedGuards();
    if(pc===sym.IRQ&&byte('IRQPHASE')===0){
      drawnLook=publishedLook.slice();drawnX=word('DISPX');drawnY=word('DISPY');drawnShake=shake.drawn();lastSplit=true;
      if(pendingEdit?.publish&&!pendingEdit.split){
        pendingEdit.split=stamp();
        assert.equal((pendingEdit.split.tick-pendingEdit.publish.tick)&65535,1,'first split after publication');
      }
    }
    if(pc===sym.TR_EDIT_END&&pendingEdit&&!pendingEdit.ack&&word('REQUEST')===0){
      assert.equal(word('ACCEPTED'),pendingEdit.accepted?65535:0);
      pendingEdit.ack=stamp();
      if(pendingEdit.accepted){
        const i=pendingEdit.y*cols+pendingEdit.x;
        kind[i]=pendingEdit.k;look[i]=pendingEdit.l;
      }
    }
    if((pc===sym.SEND||pc===sym.SEND_STAGE)&&pendingEdit?.accepted&&pendingEdit.ack&&!pendingEdit.send){
      pendingEdit.send={...stamp(),pend:byte('PEND'),dirty:byte('QREADY')};
    }
    if(pc===sym.PUT_DIRTY&&pendingEdit?.send&&!pendingEdit.publish){
      const e=pendingEdit,ct=byte('CTILE'),rt=byte('RTILE');
      let records=0;
      for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
        const tx=e.x*2+dx-ct,ty=e.y*2+dy-rt;
        if(tx>=1&&tx<=32&&ty>=0&&ty<30)records++;
      }
      assert.equal(byte('QREADY'),records*4,'queued tile count');
      assert.equal(word('TICKS'),e.send.tick,'publish on next NMI');
      e.publish={...stamp(),dirty:byte('QREADY'),ready:byte('READY')};
      publishedLook[e.y*cols+e.x]=e.l;
    }
    if(pc===sym.NMI||pc===sym.IRQ){
      if(bankA===0xda)interruptsInTall++;if(bankC===2)interruptsInMap++;
      interruptStart[pc===sym.NMI?'NMI':'IRQ']=n.cycles;
    }
    const interrupt=irqEnds.get(pc);
    if(interrupt&&interruptStart[interrupt]!==undefined){interruptCycles+=n.cycles-interruptStart[interrupt]+13;delete interruptStart[interrupt];}
    for(const stage of Object.keys(stats)){
      if(pc===sym['TR_'+stage.toUpperCase()+'_START'])begin[stage]=n.cycles-interruptCycles;
      if(pc===sym['TR_'+stage.toUpperCase()+'_END']&&begin[stage]!==undefined){
        assert.equal(bankA,0x81,'A000 bank restored');assert.equal(bankC,0x82,'C000 bank restored');
        if(running)stats[stage].push(Math.round(n.cycles-interruptCycles-begin[stage]));
      }
    }
  },
  onWrite(a,v){
    audit.write(n,a,v);
    if(a===0x5115)bankA=v;
    if(a===0x5116)bankC=v;
    if(guarding&&a===0x5113)assert.equal(v,0,'bank-zero window changed');
    if(guarding&&protectedSet.has(a))assert.fail('write to gameplay RAM '+a.toString(16));
  }
});
function stamp(){
  const {line,dot}=n.state;
  return {frame:n.frames,tick:word('TICKS'),cycle:Math.round(n.cycles),line,dot};
}
function nextPicture(){
  n.frame();
  // Probe an end-of-picture callback that runs further into the following
  // vblank, after a possible NMI publication but before the next HUD split.
  const until=n.cycles+phase;
  while(n.cycles<until)n.instruction();
}
function colour(bank,tile,x,y,pal){
  const a=bank*4096+tile*16+y,p=(chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);
  return data[0x500+(p?pal*4+p:0)];
}
function expected(x,y,cx,cy){
  if(y<24){const tile=y>=8&&y<16&&x>=32&&x<112?'NES ENGINE'.charCodeAt((x-32)>>3):0;return colour(0,tile,x&7,y&7,0);}
  if(x<8||y>=231)return data[0x500];
  const wx=cx+x,wy=cy+drawnShake+y-24,l=drawnLook[(wy>>4)*cols+(wx>>4)],e=data[0x400+l];
  return colour(e&63,data[((wy>>3&1)*2+(wx>>3&1))*256+l],wx&7,wy&7,e>>6);
}
function compare(){
  assert(lastSplit,'playfield was published');
  const cx=drawnX,cy=drawnY;
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    const want=expected(x,y,cx,cy),got=n.screen[y*256+x];
    if(want!==got)assert.fail(JSON.stringify({name,rows,picture:checked,cx,cy,shake:drawnShake,x,y,want,got,pendingEdit}));
  }
  checked++;guard();
}
function compareMaps(){
  assert.deepEqual(n.prgRam.subarray(offset,offset+cells),kind,'KIND');
  assert.deepEqual(n.prgRam.subarray(offset+0x910,offset+0x910+cells),look,'LOOK');
}
for(let i=0;i<80;i++){n.frame();if(started&&guarding&&byte('FRAMES')&&byte('STARTED')===0xa0)break;}
assert(started&&guarding&&byte('FRAMES'),'room initialized');
compareMaps();compare();
running=true;
function move(x,y){
  set('TARGETX',x);set('TARGETY',y);
  for(let i=0;i<110;i++){
    nextPicture();compare();
    if(drawnX===x&&drawnY===y)return;
  }
  assert.fail('camera timeout');
}
function edit(x,y,sameKind=false,accepted=true){
  const i=y*cols+x;
  const newKind=accepted?(sameKind?kind[i]:kind[i]^1):1,newLook=accepted?(look[i]+1)%14:7;
  pendingEdit={x,y,k:newKind,l:newLook,accepted,request:stamp()};
  n.ram[sym.CELLX]=x;n.ram[sym.CELLY]=y;n.ram[sym.NEWKIND]=newKind;n.ram[sym.NEWLOOK]=newLook;
  set('REQUEST',1);
  for(let i=0;;i++){
    nextPicture();
    const e=pendingEdit;
    if(e.ack&&!e.split)acknowledgedBeforeDisplay++;
    if(e.publish&&!e.split)publishedBeforeDisplay++;
    compare();
    // Model the old Lua rule (change the reference at the callback after
    // acknowledgement). An endFrame callback in vblank can observe that
    // acknowledgement before the edit has appeared in the finished picture.
    if(e.accepted&&e.legacyAckSeen&&!e.split){
      const x=e.x*16-drawnX,y=e.y*16-drawnY-drawnShake+24;
      if(x>=8&&x<256&&y>=24&&y<231){
        const actual=n.screen[y*256+x],ex=data[0x400+e.l];
        const legacy=colour(ex&63,data[e.l],0,0,ex>>6);
        if(actual!==legacy){
          legacyEarly++;
          if(e.x===25&&e.y===36)legacyCase={x,y,cx:drawnX,cy:drawnY,actual,legacy};
        }
      }
    }
    e.legacyAckSeen=!!e.ack;

    if(e.ack&&(!accepted||e.split))break;
    assert(i<5,'edit publication timeout');
  }
  assert.equal(word('ACCEPTED'),accepted?65535:0);
  if(accepted){edits++;traces.push(pendingEdit);}
  compareMaps();
  pendingEdit=undefined;
}
move(0,0);
for(let row=0;row<rows;row++){
  // Travel steadily down the full room and across its horizontal wrap.
  const x=Math.round(maxX*(row<=Math.floor(rows/2)?row/Math.floor(rows/2):(rows-1-row)/(rows-1-Math.floor(rows/2))));
  const y=Math.max(0,Math.min(maxY,row*16-90));
  move(x,y);
  edit(Math.min(41,(x>>4)+8),row);
  edit(row&1?0:41,row,true);
}
for(const [x,y] of [[0,maxY],[maxX,maxY],[maxX,0],[0,0],[116,28],[124,36]])move(x,y);
// Explicitly overlap a visible edit with vertical and horizontal strips.
move(124,36);set('TARGETX',140);set('TARGETY',52);edit(14,5);move(140,52);
edit(42,0,false,false);edit(0,rows,false,false);
if(shaking){
  // Hold all eight fine-scroll positions, including both ends of the room.
  for(const y of [0,...Array.from({length:8},(_,i)=>128+i),maxY]){
    move(116,y);
    for(let i=0;i<40;i++){nextPicture();compare();}
  }
  const summary=shake.summary();
  assert.equal(summary.fineMask,255,'every fine Y phase');
  assert(summary.top&&summary.bottom,'both room edges clamp shake');
}
assert(traces.some(e=>(e.send.pend&6)===6&&e.publish.dirty===16),'simultaneous row/column and dirty transfer');
compareMaps();
assert.equal(n.warnings.size,0);
const rgba=Buffer.alloc(61440*4);n.screen.forEach((c,i)=>rgba.writeUInt32BE((createNes.PALETTE[c]*256+255)>>>0,i*4));
fs.writeFileSync(dir+name+'-'+rows+(atomic?'-atomic':'')+(shaking?'-shake':'')+'.png',encodePng({w:256,h:240,data:rgba}));
const cycles=Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,{max:Math.max(...v),mean:Math.round(v.reduce((a,b)=>a+b,0)/v.length*100)/100,count:v.length}]));
const raster=audit.summary();
const traceFile=dir+name+'-'+rows+(atomic?'-atomic':'')+(shaking?'-shake':'')+'-phase'+phase+'-publication.json';
fs.writeFileSync(traceFile,JSON.stringify(traces,null,2));
console.log(JSON.stringify({name,rows,banked,atomic,...(shaking?{shake:shake.summary()}:{}),protectedBytes:protectedAddresses.length,pictures:checked,pixels:checked*61440,edits,phase,acknowledgedBeforeDisplay,publishedBeforeDisplay,legacyEarly,legacyCase,late:byte('LATE'),cycles,interruptsInTall,interruptsInMap,maxNmi:raster.maxNmi,maxPpu:raster.maxPpu,latePpu:raster.latePpu,invalidEx:raster.invalidEx}));
