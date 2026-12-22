#!/usr/bin/env node
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const createNes=require('../nes');
const {initializeRam}=require('./ram-init');
const dir=path.resolve(__dirname,'../../build/engine/forth');
const rom=fs.readFileSync(path.join(dir,'level.nes'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'level.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
let n, override=[],strobes=0, start=0, sampleCycles=0, stableMax=0, retryMax=0;
let returnPc;
for(let pc=sym.CONTROL;pc<sym.MAIN-2;pc++){const at=16+pc-0x8000;if(rom[at]===0x20&&(rom[at+1]|rom[at+2]<<8)===sym.PADS)returnPc=pc+3;}
assert(returnPc);
n=createNes(rom,{fast:true,watch:[sym.PADS,returnPc],onExec(pc){if(pc===sym.PADS)start=n.cycles;else sampleCycles=Math.round(n.cycles-start);},writes:[0x4016],onWrite(a,b){
  if(b&1){strobes++;if(override.length)n.pad=override.shift();}
}});
initializeRam(n);
for(let i=0;i<20;i++)n.frame();
const set=(name,v)=>{n.ram[sym[name]]=v;n.ram[sym[name]+1]=v>>8;};
const get=name=>n.ram[sym[name]];
set('PADMODE',1);
let old=0,pressed=0,released=0,repeated=0,timers=new Uint8Array(8),samples=0;
function check(pad,ack=false,unstable=false,connected=true){
  if(ack){set('PAD_ACK',1);pressed=released=repeated=0;}
  n.pad=pad;n.padConnected=connected;pad=connected?pad:0;const before=strobes;n.frame();
  const press=unstable?0:pad&~old,release=unstable?0:old&~pad;
  let repeat=press;
  if(!unstable)for(let i=0;i<8;i++){
    const bit=128>>i;
    if(press&bit)timers[i]=15;
    else if(!(pad&bit))timers[i]=0;
    else if(--timers[i]===0){repeat|=bit;timers[i]=4;}
  }
  if(!unstable)old=pad;
  pressed|=press;released|=release;repeated|=repeat;
  for(const [name,want] of Object.entries({PAD:old,PADPRESS:press,PADRELEASE:release,PADREPEAT:repeat,PADPRESSED:pressed,PADRELEASED:released,PADREPEATED:repeated}))
    assert.equal(get(name),want,name+' sample '+samples);
  assert.deepEqual(n.ram.subarray(sym.PADTIMERS,sym.PADTIMERS+8),timers);
  assert(strobes-before>=2);
  samples++;
  if(strobes-before===2)stableMax=Math.max(stableMax,sampleCycles);else retryMax=Math.max(retryMax,sampleCycles);
  return strobes-before;
}
for(let i=0;i<256;i++)check(i,i%13===0);
check(0,true);
for(let i=0;i<60;i++)check(i<7?0x80:0xc0,i%2===0);
check(0);
override=[0x40,0x80,0x80];
assert.equal(check(0x80),3);
override=[0,0x40,0,0x40,0];
assert.equal(check(0x40,false,true),5);
check(0x40);
check(0,true);
// Opposite buttons retain their independent edges; the demo camera cancels
// opposite movement. Unplugging a held controller produces one release.
check(0x0f,true);
check(0xff,false,false,false);
for(let i=0;i<20;i++)check(0xff,false,false,false);
check(0,true,false,true);
set('TARGETX',128);set('TARGETY',128);
for(let i=0;i<40;i++)n.frame();
const x=n.ram[sym.TARGETX]|n.ram[sym.TARGETX+1]<<8,y=n.ram[sym.TARGETY]|n.ram[sym.TARGETY+1]<<8;
assert.equal(x,128);assert.equal(y,128);set('PADMODE',0);n.pad=0x0f;
for(let i=0;i<8;i++)n.frame();
assert.equal(n.ram[sym.TARGETX]|n.ram[sym.TARGETX+1]<<8,x);
assert.equal(n.ram[sym.TARGETY]|n.ram[sym.TARGETY+1]<<8,y);
console.log('opposite directions preserve edges and cancel demo camera motion; disconnected pad reads zero');
assert.equal(n.warnings.size,0);
console.log(samples+' samples, all 256 button combinations, independent repeat, accumulated edges, 3-read recovery and 5-read bounded fallback passed');
console.log('worst stable poll '+stableMax+' cycles, retry/fallback '+retryMax+' cycles');
