#!/usr/bin/env node
const fs=require('node:fs'),assert=require('node:assert/strict'),createNes=require('../nes');
const {rasterAudit}=require('./raster-audit');
const dir='build/engine/water/',read=name=>fs.readFileSync(dir+name);
const data=read('water-data.bin').subarray(70*8192,71*8192),chr=read('water.chr');
const sym=Object.fromEntries(read('water.sym').toString().trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const audit=rasterAudit(sym),paletteEvents=[];
let n;
const state=(k,offset=0)=>n.prgRam[sym[k]-0x6000+offset];
n=createNes(read('water.nes'),{powerOnSeed:314,writes:audit.writes,watch:[...audit.watch,sym['WATER_TICK']],onExec(pc){
  audit.exec(n,pc);
  if(pc===sym.WATER_TICK&&((n.ram[sym.TICKS]&8)!==state('WATER_COLOR_B',1))&&state('WATER_PALETTE')&&!n.ram[sym.LOADING]&&n.ram[sym.QREADY]<32)
    paletteEvents.push(n.ram[sym.TICKS]);
},onWrite(a,v){audit.write(n,a,v);}});
const get=k=>n.ram[sym[k]]|n.ram[sym[k]+1]<<8;
function set(k,v){n.ram[sym[k]]=v;n.ram[sym[k]+1]=v>>8;}
function pixel(a,x){return (chr[a]>>(7-x)&1)|((chr[a+8]>>(7-x)&1)<<1);}
const reference=[];
for(const behind of [false,true])for(const colour of [6,38]){
  const expected=Buffer.alloc(61440);
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    let p=0,pal=0;
    if(y<24){
      const t=y>=8&&y<16&&x>=32&&x<112?'NES ENGINE'.charCodeAt((x-32)>>3):0;
      p=pixel(127*4096+t*16+(y&7),x&7);
    }else if(y<231&&x>=8){
      const wy=y-24,l=data[0xc00+(wy>>4)*42+(x>>4)],e=data[0x400+l];
      const t=data[(((wy>>3)&1)*2+((x>>3)&1))*256+l];
      p=pixel((64+(e&63))*4096+t*16+(wy&7),x&7);pal=e>>6;
    }
    const index=p?pal*4+p:0;
    let want=index===5?colour:data[0x500+index];
    if(x>=48&&x<56&&y>=65&&y<81&&(!behind||p===0)){
      const sy=y-65,sp=pixel((256+28)*1024+(sy>>3)*16+(sy&7),x-48);
      if(sp)want=data[0x510+sp];
    }
    expected[y*256+x]=want;
  }
  reference.push(expected);
}
assert.notDeepEqual(reference[0],reference[1],'surface palette must change visible pixels');
assert.notDeepEqual(reference[0],reference[2],'priority must hide opaque-background pixels');
fs.writeFileSync(dir+'water-expected.bin',Buffer.concat(reference));
function command(op){
  const old=get('W_DONE');set('W_GO',op);
  for(let i=0;i<20;i++){n.frame();if(get('W_DONE')!==old){n.frame();return;}}
  assert.fail('surface command timed out');
}
for(let i=0;i<10;i++)n.frame();
assert(n.ram[sym.FRAMES]);assert.equal(get('W_VALID'),65535);assert.equal(get('W_INVALID'),0);
let pictures=0;
function compare(behind,colour){
  assert.equal(n.oam[2]&32,behind?32:0);
  const want=reference[(behind?2:0)+(colour===38?1:0)];
  for(let i=0;i<61440;i++)assert.equal(n.screen[i],want[i],'surface pixel '+(i%256)+','+(i/256|0)+' tick '+get('TICKS'));
  pictures++;
}
for(const behind of [false,true]){
  if(behind)command(2);
  const colours=new Set();
  for(let i=0;i<32;i++){
    n.frame();
    const colour=get('TICKS')&8?38:6;
    assert.equal(n.palette[5],colour,'eight-picture surface phase');
    compare(behind,colour);colours.add(colour);
  }
  assert.equal(colours.size,2);
}
// A pending large dirty update suppresses the palette write; the phase
// catches up on the next safe frame, even between eight-picture boundaries.
const delayed=n.palette[5],beforeDelay=paletteEvents.length;
n.ram[sym.QREADY]=32;
for(let i=0;i<10;i++){n.frame();assert.equal(n.palette[5],delayed);compare(true,delayed);}
assert.equal(paletteEvents.length,beforeDelay);
n.ram[sym.QREADY]=0;n.frame();
const resumed=get('TICKS')&8?38:6;
assert.equal(n.palette[5],resumed);compare(true,resumed);
command(1);command(3);
const frozen=n.palette[5],events=paletteEvents.length;
for(let i=0;i<24;i++){n.frame();assert.equal(n.palette[5],frozen);compare(false,frozen);}
assert.equal(paletteEvents.length,events,'disabled animation still writes');
for(let i=2;i<beforeDelay;i++)assert.equal((paletteEvents[i]-paletteEvents[i-1])&255,8);
assert.equal(n.warnings.size,0);
console.log('PASS: '+pictures+' water pictures, '+pictures*61440+' pixels; '+events+' palette updates; front/behind, busy deferral, catch-up and disable');
console.log('raster audit: '+JSON.stringify(audit.summary()));
