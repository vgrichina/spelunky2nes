#!/usr/bin/env node
// Independently decode the fixture pack and compare the cartridge's whole frame.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const createNes = require('../nes');
const dir = 'build/hero/front/';
const read = name => fs.readFileSync(dir+name);
const sym = Object.fromEntries(read('front.sym').toString().trim().split('\n').map(line=>[line.slice(5),parseInt(line,16)]));
const screens = JSON.parse(read('front-fixtures.json'));
const data = read('front-data.bin'), chr = read('front.chr'), rom = read('front.nes');
let n, captureTears=false, captureSequence=false;
const journalWrites=[];
const audioWrites=[], sequenceTicks=[0,0,0,0];
const batteryStart=0x3f00;
const battery=()=>Buffer.from(n.prgRam.subarray(batteryStart,batteryStart+256));
function makeNes(seed=71){
  return createNes(rom,{powerOnSeed:seed,watch:[sym.FR_END_TICK],onExec(){
    if(captureSequence)sequenceTicks[get('FR_END_INDEX')]++;
  },onApu(addr,value){if(captureSequence)audioWrites.push([addr,value]);},writes:Array.from({length:256},(_,i)=>0x7f00+i),onWrite(addr,value){
    if(captureTears)journalWrites.push({addr,value,bytes:battery()});
  }});
}
n=makeNes();
const off = name=>sym[name]-0x6000;
const get = name=>n.prgRam[off(name)];
const set = (name,value)=>{n.prgRam[off(name)]=value;};
const frames = count=>{for(let i=0;i<count;i++)n.frame();};
function command(op,arg=0){
  const before=get('FR_TEST_DONE');set('FR_TEST_ARG',arg);set('FR_TEST_CMD',op);
  for(let i=0;i<40;i++){
    n.frame();
    if(get('FR_TEST_DONE')!==before){frames(2);return get('FR_TEST_RESULT');}
  }
  assert.fail('front command timed out '+JSON.stringify(n.state));
}
let pictures=0,pixels=0;
let nt,attrs,pack;
const capture=process.argv.includes('--capture');
const sheet=capture?Buffer.alloc(256*4*240*3*4):null;
const basePictures=capture?Buffer.alloc(screens.length*61440):null;
function picture(label){
  const pal=pack.subarray(0x800,0x820),high=pack[0x820];
  for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    const i=(y>>3)*32+(x>>3),ex=attrs[i],tile=nt[i];
    const at=(high*64+(ex&63))*4096+tile*16+(y&7),bit=7-(x&7);
    const p=(chr[at]>>bit&1)|(chr[at+8]>>bit&1)<<1;
    const want=pal[p?(ex>>6)*4+p:0],actual=n.screen[y*256+x];
    if(actual!==want)assert.fail(`${label}: pixel ${x},${y} was ${actual}, expected ${want}; PPU ${JSON.stringify(n.state)}`);
  }
  pictures++;pixels+=61440;
}
function select(id){
  assert.equal(command(1,id),1);assert.equal(get('FR_SCREEN'),id);
  pack=data.subarray(screens[id].offset,screens[id].offset+4096);
  nt=Buffer.from(pack.subarray(0,960));attrs=Buffer.from(pack.subarray(0x400,0x400+960));
  picture(screens[id].name);
  if(basePictures)basePictures.set(n.screen,id*61440);
  if(sheet)for(let y=0;y<240;y++)for(let x=0;x<256;x++){
    const c=createNes.PALETTE[n.screen[y*256+x]],i=((Math.floor(id/4)*240+y)*1024+(id%4)*256+x)*4;
    sheet[i]=c>>16;sheet[i+1]=c>>8;sheet[i+2]=c;sheet[i+3]=255;
  }
}
function patch(field,value){
  const {row,col,width,attr}=field;
  assert.equal(value.length,width);
  for(let i=0;i<width;i++){nt[row*32+col+i]=value.charCodeAt(i);attrs[row*32+col+i]=attr;}
}
function numeric(index,value){
  const f=screens[get('FR_SCREEN')].fields[index],digits=String(value);
  n.prgRam.set(Buffer.from([value&255,value>>>8&255,value>>>16&255,value>>>24]),off('FR_VALUE'));
  assert.equal(command(3,index),1);
  patch(f,digits.length>f.width?'#'.repeat(f.width):digits.padStart(f.width,' '));
  picture('number '+value+' field '+index);
}
frames(8);
for(const s of screens){
  select(s.id);
  for(const [i,f] of s.fields.entries()){
    const value='A7Z'.repeat(4).slice(0,f.width);
    n.prgRam.set(Buffer.from(value.padEnd(12,' ')),off('FR_TEXT'));
    assert.equal(command(2,i),1);patch(f,value);picture(s.name+' field '+i);
  }
  if(s.fields.length){
    numeric(0,0);numeric(0,7);numeric(0,65536);numeric(0,4294967295);
    assert.equal(command(2,s.fields.length),0);picture(s.name+' invalid field');
  }
}
assert.equal(command(1,screens.length),0);picture('invalid screen');
// One press advances once, a held button does not repeat, and left reverses.
select(0);n.pad=0x80;frames(6);assert.equal(get('FR_SCREEN'),1);frames(6);assert.equal(get('FR_SCREEN'),1);
n.pad=0;frames(2);n.pad=2;frames(6);assert.equal(get('FR_SCREEN'),0);
n.pad=0;frames(2);n.pad=2;frames(6);assert.equal(get('FR_SCREEN'),screens.length-1);
assert.equal(n.warnings.size,0);
if(sheet){
  fs.writeFileSync(dir+'fixture-screens.png',require('../../compiler/art-png').encodePng({w:1024,h:720,data:sheet}));
  fs.writeFileSync(dir+'fixture-pixels.bin',basePictures);
  fs.writeFileSync(dir+'fixture-colours.bin',Buffer.from(Array.from(createNes.PALETTE.slice(0,64)).flatMap(c=>[c>>16,c>>8&255,c&255])));
}
console.log(`PASS F1: ${screens.length} fixture packs, ${pictures} whole pictures, ${pixels} pixels, decimal/text fields and pad edges`);

function waitFor(predicate,label,limit=200){
  for(let i=0;i<limit;i++){if(predicate())return i;n.frame();}
  assert.fail(label+' timed out: '+JSON.stringify(n.state));
}
function press(pad,settle=6){n.pad=pad;frames(settle);n.pad=0;frames(4);}
function fieldText(index){
  const f=screens[get('FR_SCREEN')].fields[index],start=f.row*32+f.col;
  return Buffer.from(n.vram.subarray(start,start+f.width)).toString('ascii');
}
function assertField(index,expected){assert.equal(fieldText(index).trim(),String(expected));}
function write32(name,delta,value){const b=Buffer.alloc(4);b.writeUInt32LE(value);n.prgRam.set(b,off(name)+delta);}
function write16(name,delta,value){const b=Buffer.alloc(2);b.writeUInt16LE(value);n.prgRam.set(b,off(name)+delta);}
function read16(name,delta=0){return n.prgRam[off(name)+delta]|n.prgRam[off(name)+delta+1]<<8;}
n.pad=0;frames(4);
assert.equal(command(4,0),1);assert.equal(get('FR_SCREEN'),0);
press(0x10,12);assert.equal(get('FR_SCREEN'),1);assertField(0,'>');assertField(1,'');
press(4);assert.equal(get('FR_MENU'),1);assertField(0,'');assertField(1,'>');
press(0x80,40);assert.equal(get('FR_SCREEN'),2);assertField(0,'---');assertField(1,0);assertField(10,0);assertField(13,0);
press(0x40,12);assert.equal(get('FR_SCREEN'),1);assert.equal(get('FR_MENU'),0);
press(0x80);assert.equal(get('FR_EVENT'),1);
const stats=[742,19,6,4294967295];
stats.forEach((v,i)=>write32('FR_STATS',i*4,v));
for(let area=0;area<4;area++){
  // Simulate the gameplay map reusing the front end's working/save-state RAM.
  n.prgRam.fill(0xe1,off('FR_ACCESS'),off('FR_DSP'));
  set('FR_AREA',area);set('FR_RESOURCE',area%3);write16('FR_COST',0,17+area);
  write16('FR_WALLET',(area%3)*2,area===1?3:100);
  assert.equal(command(4,2),1);assert.equal(get('FR_SCREEN'),3+area);
  if(area===0){waitFor(()=>get('FR_STAGE')===4,'count-up');frames(3);}
  else {press(0x40,20);assert.equal(get('FR_STAGE'),4);}
  stats.forEach((v,i)=>assertField(i,v));
  assertField(4,area===1?3:100);assertField(5,0);
  press(0x20,12);
  const amount=area===1?3:17+area;
  assert.equal(read16('FR_ACCESS',area*2),amount);assert.equal(read16('FR_WALLET',(area%3)*2),(area===1?3:100)-amount);
  assertField(5,amount);assert.equal(get('FR_DIRTY'),0,'contribution committed to battery');
  const balance=read16('FR_WALLET',(area%3)*2);
  press(0x20,12);assert.equal(read16('FR_WALLET',(area%3)*2),balance,'no overpayment');
  press(0x80);assert.equal(get('FR_EVENT'),2);
}
set('FR_AREA',4);assert.equal(command(4,2),0);assert.equal(get('FR_SCREEN'),6);
assert.equal(command(4,3),1);assert.equal(get('FR_SCREEN'),7);assertField(0,4294967295);
press(0x80,12);assert.equal(get('FR_SCREEN'),1);
assert.equal(n.warnings.size,0);
console.log('PASS F2: camp navigation, records, four report variants, exact count-up/skip, bounded resource payments, return events');

// Battery protocol: independent CRC and selection, actual writes captured one at a time.
assert.equal(rom[6]&2,2);assert.equal(rom[7]&12,8);assert.equal(rom[10],0x90);
function crc(bytes){
  let c=0xffff;
  for(const b of bytes){c^=b<<8;for(let i=0;i<8;i++)c=((c<<1)^((c&0x8000)?0x1021:0))&0xffff;}
  return c;
}
function valid(bytes,at){return bytes[at]===0xa5&&bytes[at+1]===1&&crc(bytes.subarray(at+1,at+126))===bytes.readUInt16LE(at+126);}
function newest(bytes){
  const a=valid(bytes,0),b=valid(bytes,128);
  if(!a&&!b)return -1;if(!a)return 128;if(!b)return 0;
  const d=(bytes.readUInt16LE(130)-bytes.readUInt16LE(2))&65535;
  return d>0&&d<32768?128:0;
}
function loadBattery(bytes,seed=91){
  n=makeNes(seed);n.prgRam.set(bytes,batteryStart);frames(8);
  const selected=newest(bytes);
  assert.equal(get('FR_TEST_VM_RESULT'),selected===-1?0:255,'Forth EXECUTE restored journal');
  assert.equal(command(5),selected===-1?0:1);
  assert.equal(get('FR_NV_ACTIVE'),selected===-1?255:selected);
  if(selected!==-1){
    assert.equal(read16('FR_NV_GEN'),bytes.readUInt16LE(selected+2));
    assert.deepEqual(Buffer.from(n.prgRam.subarray(off('FR_RECORDS'),off('FR_RECORDS')+40)),bytes.subarray(selected+4,selected+44));
    assert.deepEqual(Buffer.from(n.prgRam.subarray(off('FR_ACCESS'),off('FR_ACCESS')+8)),bytes.subarray(selected+44,selected+52));
    assert.deepEqual(Buffer.from(n.prgRam.subarray(off('FR_LIFETIME'),off('FR_LIFETIME')+16)),bytes.subarray(selected+52,selected+68));
  }else{
    assert.equal(read16('FR_ACCESS'),0);assert.equal(read16('FR_LIFETIME'),0);
    assert.equal(Buffer.from(n.prgRam.subarray(off('FR_RECORDS'),off('FR_RECORDS')+3)).toString('ascii'),'---');
  }
  assert.equal(n.warnings.size,0);
}
const afterPayments=battery();
assert.notEqual(newest(afterPayments),-1);
loadBattery(afterPayments);for(const [i,v] of [17,3,19,20].entries())assert.equal(read16('FR_ACCESS',i*2),v);
const recordScores=[['ABC',5],['DEF',900],['GHI',900],['JKL',100],['MNO',12345],['PQR',6],['STU',1]];
for(const [name,score] of recordScores){
  n.prgRam.set(Buffer.from(name),off('FR_NAME'));write32('FR_STATS',12,score);
  const accepted=command(8);assert.equal(accepted,score===1?0:1);
}
const records=Buffer.from(n.prgRam.subarray(off('FR_RECORDS'),off('FR_RECORDS')+40));
assert.deepEqual(Array.from({length:5},(_,i)=>[records.subarray(i*8,i*8+3).toString('ascii'),records.readUInt32LE(i*8+4)]),[['MNO',12345],['DEF',900],['GHI',900],['JKL',100],['PQR',6]]);
for(const [i,v] of [0xffffffff,0x80000000,100,7].entries())write32('FR_STATS',i*4,v);
assert.equal(command(7),1);
for(const [i,v] of [10,0x80000000,23,0].entries())write32('FR_STATS',i*4,v);
assert.equal(command(7),1);
const lifetime=Buffer.from(n.prgRam.subarray(off('FR_LIFETIME'),off('FR_LIFETIME')+16));
assert.deepEqual(Array.from({length:4},(_,i)=>lifetime.readUInt32LE(i*4)),[0xffffffff,0xffffffff,123,7]);
const before=battery(),active=newest(before);assert.notEqual(active,-1);
write16('FR_ACCESS',0,1234);
captureTears=true;assert.equal(command(6),1);captureTears=false;
const after=battery(),target=active^128;
assert.equal(journalWrites.length,129);
assert.deepEqual([journalWrites[0].addr,journalWrites[0].value],[0x7f00+target,0]);
assert.deepEqual([journalWrites.at(-1).addr,journalWrites.at(-1).value],[0x7f00+target,0xa5]);
for(const [i,w] of journalWrites.entries()){
  assert.deepEqual(w.bytes.subarray(active,active+128),before.subarray(active,active+128),'active copy unchanged at byte '+i);
  assert.equal(newest(w.bytes),i===128?target:active,'recoverable at byte '+i);
}
// Reboot actual CPU with representative partial writes, plus a corrupted newest record.
for(const i of [0,1,63,127,128])loadBattery(journalWrites[i].bytes,100+i);
const corrupt=Buffer.from(after);corrupt[target+19]^=1;loadBattery(corrupt);assert.equal(get('FR_NV_ACTIVE'),active);
const empty=Buffer.alloc(256,0xff);loadBattery(empty);
// Test sequence wrap and an uninitialized/invalid opposite half independently.
const wrap=Buffer.from(after);
for(const [at,gen] of [[0,65535],[128,0]]){
  wrap.writeUInt16LE(gen,at+2);wrap.writeUInt16LE(crc(wrap.subarray(at+1,at+126)),at+126);
}
loadBattery(wrap);assert.equal(get('FR_NV_ACTIVE'),128);assert.equal(command(6),1);assert.equal(get('FR_NV_ACTIVE'),0);assert.equal(read16('FR_NV_GEN'),1);
console.log('PASS F3: five ordered records, saturated totals, persistent contributions, 129 torn-write prefixes, seven recovery cases, generation wrap');

// F4: count actual entries into the frame tick while the four panels play.
captureSequence=true;
assert.equal(command(4,4),1);
waitFor(()=>get('FR_EVENT')===3,'automatic ending',750);frames(3);
captureSequence=false;
assert.deepEqual(sequenceTicks,[90,120,150,240]);
assert.equal(get('FR_SCREEN'),11);assert.equal(get('FR_TEST_AUDIO'),0);
const notes=audioWrites.filter(([addr])=>addr===0x4002).map(([,v])=>v);
assert.deepEqual(notes.slice(0,4),[0xab,0x52,0x1c,0x52]);
assert(notes.includes(0x7b)&&notes.includes(0xc8)&&notes.includes(0xe2),'closing motif played');
assert.deepEqual(audioWrites.filter(([addr])=>addr===0x4015).map(([,v])=>v),[1,1,0]);
assert.equal(command(4,4),1);assert.equal(get('FR_SCREEN'),8);
n.pad=0x80;frames(14);assert.equal(get('FR_SCREEN'),9);frames(14);assert.equal(get('FR_SCREEN'),9);
n.pad=0;frames(4);press(0x80,10);assert.equal(get('FR_SCREEN'),10);
press(0x40,10);assert.equal(get('FR_EVENT'),3);assert.equal(get('FR_TEST_AUDIO'),0);
assert.equal(command(4,1),1);assert.equal(get('FR_SCREEN'),1);
assert.equal(n.warnings.size,0);
console.log('PASS F4: four timed panels, 600 exact visible ticks, two original audio cues, one-panel advance, held button and cancel');

// Verify the exported Forth-native entry cells and their data-stack contracts.
const frontBank=rom.subarray(16+80*8192,16+81*8192);
for(const [i,name] of ['FR_FORTH_BEGIN','FR_FORTH_TICK','FR_FORTH_RESTORE','FR_FORTH_STATS','FR_FORTH_SCORE'].entries()){
  const at=0x1fc0+i*5;
  assert.deepEqual([...frontBank.subarray(at,at+5)],[5,0,0x4c,sym[name]&255,sym[name]>>8]);
}
assert.equal(command(11),255);
assert.equal(command(9,1),255);assert.equal(get('FR_SCREEN'),1);
assert.equal(command(10),0);
for(let i=0;i<4;i++)write32('FR_STATS',i*4,1);
assert.equal(command(12),1);
n.prgRam.set(Buffer.from('NEW'),off('FR_NAME'));write32('FR_STATS',12,20000);
assert.equal(command(13),255);
assert.equal(command(11),255);assert.equal(Buffer.from(n.prgRam.subarray(off('FR_RECORDS'),off('FR_RECORDS')+3)).toString('ascii'),'NEW');
console.log('PASS exported Forth entry cells, stack effects and recovery after game-map reuse');
