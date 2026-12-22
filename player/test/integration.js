#!/usr/bin/env node
const fs=require('fs'), path=require('path'), assert=require('node:assert/strict');
const createNes=require('../nes'), {initializeRam}=require('./ram-init');
const dir=path.resolve(__dirname,'../../build/engine/forth');
const rom=fs.readFileSync(path.join(dir,'integration.nes'));
assert.equal(rom[15],1,'NES 2.0 standard controller');
const data=fs.readFileSync(path.join(dir,'integration-data.bin')),chr=fs.readFileSync(path.join(dir,'integration.chr'));
const sym=Object.fromEntries(fs.readFileSync(path.join(dir,'integration.sym'),'utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const statusReads=new Set(), activeCalls={SETUP:0,INIT_SCREEN:0};
for(const [start,end] of [[sym.SETUP,sym.INIT_SCREEN],[sym.INIT_SCREEN,sym.CAMERA_AXIS]]){
  for(let pc=start;pc<end-2;pc++){
    const at=16+pc-0x8000;
    if(rom[at]===0x2c&&rom[at+1]===2&&rom[at+2]===0x20)statusReads.add(pc);
  }
}
let n, irqs=0;
n=createNes(rom,{watch:[sym.IRQ,sym.SETUP,sym.INIT_SCREEN,...statusReads],onExec(pc){
  if(pc===sym.IRQ)irqs++;
  if(n.state.ctrl&0x80){
    assert(!statusReads.has(pc),'loader PPUSTATUS read could swallow vblank NMI');
    if(pc===sym.SETUP)activeCalls.SETUP++;
    if(pc===sym.INIT_SCREEN)activeCalls.INIT_SCREEN++;
  }
}});
initializeRam(n);
const get=k=>n.ram[sym[k]]|n.ram[sym[k]+1]<<8;
const set=(k,v)=>{n.ram[sym[k]]=v;n.ram[sym[k]+1]=v>>8;};
const field=(name,i,v)=>{const a=sym[name]-0x6000+i;if(v!==undefined)n.prgRam[a]=v;return n.prgRam[a];};
const cell=(c,r)=>r*42+c;
const kind=(c,r)=>n.prgRam[cell(c,r)];
const look=(c,r)=>n.prgRam[0x910+cell(c,r)];
function until(fn,max=40,checkTicks=false){
  for(let i=0;i<max;i++){
    const before=get('TICKS');
    n.frame();
    if(checkTicks)assert.equal((get('TICKS')-before)&65535,1,'lost loading tick');
    if(fn())return i+1;
  }
  assert.fail('timeout');
}
function cmd(op,...args){
  for(let i=0;i<4;i++)set('ARG'+i,args[i]||0);
  set('COMMAND',op);
  until(()=>get('COMMAND')===0,40,op===1);
  return get('ANSWER');
}
function picture(){
  const bank=(get('DATA_BANK')&127)===11?data.subarray(8*8192,9*8192):data;
  const cx=get('DISPX'),cy=get('DISPY');
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    let expected=bank[0x500];
    if(y>=24&&y<231&&x>=8){
      const wx=cx+x,wy=cy+y-24,l=look(wx>>4,wy>>4);
      const e=bank[0x400+l], t=bank[((wy>>3&1)*2+(wx>>3&1))*256+l];
      const a=(e&63)*4096+t*16+(wy&7),bit=7-(wx&7);
      const p=(chr[a]>>bit&1)|(chr[a+8]>>bit&1)*2;
      expected=bank[0x500+(p?p+(e>>6)*4:0)];
    }
    assert.equal(n.screen[y*256+x],expected,'pixel '+x+','+y+' camera '+cx+','+cy);
  }
}
until(()=>get('TICKS')>1);
n.frame();picture();
assert.equal(get('HOOKCOUNT'),get('TICKS'));
const begin=get('TICKS');
assert.equal(cmd(2),65535);
assert.equal(get('LOADING'),1);
const at=irqs,hook=get('HOOKCOUNT');
for(let i=0;i<12;i++)n.frame();
assert.equal(irqs,at,'loading must disable scroll IRQ');
assert.equal(get('HOOKCOUNT')-hook,12);
assert.equal(get('HOOKCOUNT'),get('TICKS'));
assert(get('TICKS')>begin);
const still=n.screen.slice();
for(let i=0;i<3;i++){n.frame();assert.deepEqual(n.screen,still);}
for(const [bank,x,y] of [[0x8b,403,329],[0x82,7,13],[0x8b,256,240]]){
  assert.equal(cmd(1,bank,x,y),65535);
  n.frame();n.frame();
  assert.equal(get('DATA_BANK'),bank);assert.equal(get('DISPX'),x);assert.equal(get('DISPY'),y);
  picture();
  assert.equal(n.ram[sym.MAPPER_BANK],bank);
  assert.equal(get('HOOKCOUNT'),get('TICKS'));
}
console.log('loading: 15 stable pictures, no scanline IRQ, hook every frame; three arbitrary light/dark cameras matched 184320 pixels');
assert.deepEqual(activeCalls,{SETUP:3,INIT_SCREEN:3});
console.log('live NMI: three SETUP/INIT_SCREEN pairs, no PPUSTATUS read or lost loading tick');
// All rest operations change LOOK only, even when a dark data bank is selected.
const a=cmd(3,2),b=cmd(3,2);assert.equal(a,0);assert.equal(b,1);
const old=look(3,3);
assert.equal(cmd(4,a,3,3),65535);
assert.equal(look(3,3),12);assert.equal(kind(3,3),0);assert(field('OFL',a)&4);
assert.equal(cmd(4,b,3,3),0,'overlapping tile rejected');
assert.equal(cmd(4,a,3,3),65535,'idempotent placement');
assert.equal(cmd(4,b,42,3),0,'out of bounds');
assert.equal(cmd(4,64,3,3),0,'invalid slot');
n.ram[sym.QCOUNT]=32;
assert.equal(cmd(5,a),0,'full queue must preserve overlay');
assert(field('OFL',a)&4);assert.equal(look(3,3),12);
assert.equal(cmd(5,a),65535);assert.equal(look(3,3),old);assert.equal(field('OFL',a)&4,0);
assert.equal(cmd(4,b,3,3),65535);
assert.equal(cmd(8,1,6,3,3),65535);
assert.equal(cmd(5,b),65535);assert.equal(look(3,3),6);assert.equal(kind(3,3),1);
assert.equal(cmd(7,b),65535);assert.equal(field('OTYPE',b),0);
const c=cmd(3,2);
field('OXL',c,72);field('OYL',c,56);
const under=look(4,3);
assert.equal(cmd(9,c),65535);assert.equal(look(4,3),12);
assert.equal(cmd(6,c),65535);assert.equal(look(4,3),under);assert.equal(field('OSTATUS',c)&1,0);
assert.equal(cmd(7,c),65535);assert.equal(field('OTYPE',c),0);
const d=cmd(3,2);field('OXL',d,52);field('OYL',d,184);field('OHEIGHT',d,8);
const saved=look(3,11);assert.equal(cmd(4,d,3,11),65535);
assert.equal(kind(3,12),1);assert.equal(cmd(8,0,0,3,12),65535);
assert.equal(look(3,11),saved);assert.equal(field('OFL',d)&4,0);assert.equal(field('OSTATUS',d)&1,0);
for(let i=0;i<16;i++)n.frame();
assert.equal(n.warnings.size,0);
assert.equal(get('HOOKCOUNT'),get('TICKS'));
assert.equal(n.ram[sym.MAPPER_BANK],0x8b);
console.log('resting tiles: dark lookup, placement, overlap and bounds, full queue, restoration, stale edit, wake and free passed');
