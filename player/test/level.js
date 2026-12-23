#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const {initializeRam}=require('./ram-init');
const { encodePng } = require('../../tools/png');
const dir = path.resolve(process.env.LEVEL_DIR||path.resolve(__dirname, '../../build/engine/forth'));
const rom = fs.readFileSync(path.join(dir, 'level.nes'));
const chr = fs.readFileSync(path.join(dir, 'test.chr'));
const data = fs.readFileSync(path.join(dir, 'test-data.bin'));
const sym = Object.fromEntries(fs.readFileSync(path.join(dir, 'level.sym'), 'utf8').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const audit=process.argv.includes('--raster')?require('./raster-audit').rasterAudit(sym):null;
let drawnLook;
const powerSeed=process.env.POWER_SEED==null?undefined:+process.env.POWER_SEED;
const expectedRegion=process.env.EXPECT_REGION==null?undefined:+process.env.EXPECT_REGION;
const poisonOam=process.env.POISON_OAM==='1';
let poisoned=false;
const nes = createNes(rom, { powerOnSeed:powerSeed,watch:[...(audit?.watch||[]),...(poisonOam?[sym.NMI]:[])],writes:audit?.writes,ppuPhase:process.env.RASTER_PHASE==null?undefined:+process.env.RASTER_PHASE,onExec(pc){
  audit?.exec(nes,pc);
  if(poisonOam&&!poisoned&&pc===sym.NMI&&nes.ram[sym.READY]&&!nes.ram[sym.FRAMES]){
    // OAM DRAM can decay during the long, blanked initial map upload.
    nes.oam.fill(248);nes.oam.set([47,0,3,176],0);poisoned=true;
  }
},onWrite(addr,value){audit?.write(nes,addr,value);},slow: process.argv.includes('--slow'), onVblank() { drawnLook = look.slice(); } });
const word = name => nes.ram[sym[name]] | nes.ram[sym[name] + 1] << 8;
const set = (name, value) => { nes.ram[sym[name]] = value; nes.ram[sym[name] + 1] = value >> 8; };
const cols = 42, rows = data[0x529]||34, lookBase=data[0x529]?0x1000:0xc00;
const maxX=cols*16-256, maxY=rows*16-(data[0x529]?207:208), maxLX=cols*16-320, maxLY=rows*16-240;
const look = nes.prgRam.subarray(0x910, 0x910 + cols * rows);
function color(bank, tile, x, y, pal) {
  const a = bank * 4096 + tile * 16 + y;
  const pixel = (chr[a] >> (7 - x) & 1) | (chr[a+8] >> (7-x) & 1) * 2;
  return data[0x500 + (pixel ? pal * 4 + pixel : 0)];
}
function reference(x, y, cx, cy) {
  if (y < 24) {
    const text = 'NES ENGINE';
    const tile = y >= 8 && y < 16 && x >= 32 && x < 112 ? text.charCodeAt((x - 32) >> 3) : 0;
    return color(0, tile, x & 7, y & 7, 0);
  }
  if (x < 8 || y >= 231) return data[0x500];
  x += cx; y += cy - 24;
  const l = drawnLook[(y >> 4) * cols + (x >> 4)];
  const e = data[0x400 + l], tile = data[((y >> 3 & 1) * 2 + (x >> 3 & 1)) * 256 + l];
  return color(e & 63, tile, x & 7, y & 7, e >> 6);
}
let checked = 0, frames = 0, moved = 0, lastX = 0, lastY = 0;
function compare() {
  if(expectedRegion!=null){assert.ok(sym.REGION,'region symbol');assert.equal(nes.prgRam[sym.REGION-0x6000],expectedRegion,'detected region');}
  const cx = word('DISPX'), cy = word('DISPY');
  assert(Math.abs(cx-lastX) <= 8 && Math.abs(cy-lastY) <= 8);
  moved += +(cx !== lastX || cy !== lastY); lastX=cx;lastY=cy;
  let bad = 0, first, byLine = {};
  for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) {
    const want = reference(x,y,cx,cy), got = nes.screen[y*256+x];
    if (want !== got) {
      first ||= {x,y,want,got}; bad++;
      byLine[y] = (byLine[y] || 0) + 1;
    }
  }
  if (bad) {
    console.log({cx,cy,bad,first,byLine});
    const rgba = Buffer.alloc(256*240*4);
    nes.screen.forEach((v,i) => rgba.writeUInt32BE((createNes.PALETTE[v]*256+255)>>>0,i*4));
    fs.writeFileSync(path.join(dir,'level-fail.png'),encodePng({w:256,h:240,data:rgba}));
    assert.fail('picture mismatch');
  }
  checked += 61440; frames++;
}
if(powerSeed==null)initializeRam(nes);
if(data[0x529]){
  nes.prgRam.fill(0xa5,0x906,0x910);
  nes.prgRam.fill(0x5a,0x1216,0x1220);
}
let firstPicture=false;
for (let i=0;i<20;i++) {
  nes.frame();
  if(!firstPicture&&nes.ram[sym.FRAMES]){
    compare();firstPicture=true;
    if(process.env.FIRST_ONLY==='1'){
      console.log('first published picture matched',powerSeed,'phase',process.env.RASTER_PHASE,'after',i+1,'physical pictures');
      process.exit(0);
    }
  }
}
assert(firstPicture,'first published picture never appeared');
assert.equal(nes.warnings.size,0);
assert.deepEqual(look, new Uint8Array(data.subarray(lookBase,lookBase+cols*rows)));
assert.deepEqual(nes.prgRam.slice(0,cols*rows),new Uint8Array(data.subarray(0x600,0x600+cols*rows)));
set('PADMODE',1);
compare();

let seed = 18321;
const rnd = n => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n);
const places = [[0,0],[maxX,maxY],[0,maxY],[maxX,0]];
for (let i=4;i<40;i++) places.push([rnd(maxX+1),rnd(maxY+1)]);
let edits=0;
for (const [tx,ty] of places) {
  set('TARGETX',tx); set('TARGETY',ty);
  for (let i=0;i<100;i++) {
    if (i % 3 === 0) {
      const x = Math.min(cols-1, (word('DISPX')>>4)+rnd(16));
      const y = Math.min(rows-1, (word('DISPY')>>4)+rnd(13));
      const newLook = rnd(13), newKind = rnd(2);
      nes.ram[sym.CELLX]=x; nes.ram[sym.CELLY]=y;
      nes.ram[sym.NEWLOOK]=newLook; nes.ram[sym.NEWKIND]=newKind;
      set('REQUEST',1);
      nes.frame(); compare();
      assert.equal(word('REQUEST'),0);
      assert.equal(word('ACCEPTED'),65535);
      assert.equal(look[y*cols+x],newLook);
      assert.equal(nes.prgRam[y*cols+x],newKind);
      edits++;
    } else { nes.frame(); compare(); }
    if (word('DISPX') === tx && word('DISPY') === ty && i>2) {
      nes.frame(); compare(); break;
    }
    assert(i < 99, 'camera did not reach target');
  }
}
// Keep the original 40 targets, then explicitly exercise the reported fine-scroll boundary.
for(const [x,y] of [[116,28],[124,36]]){
  set("TARGETX",x);set("TARGETY",y);
  for(let i=0;;i++){nes.frame();compare();if(word("DISPX")===x&&word("DISPY")===y)break;assert(i<100);}
}
console.log("fine-scroll lower-right boundary matched at 124,36");
// Exercise the logic view, including both level bounds and the cut-out.
set('PADMODE',2);
let lx = 0, ly = 0;
const clamp = (v, hi) => Math.min(Math.max(v,0),hi);
for (const [x,y] of [[160,120],[500,400],[cols*16-1,rows*16-1],[0,0],[140,150],[210,170]]) {
  set('NX',x); set('NY',y);
  lx = clamp(x-lx < 128 ? x-128 : x-lx > 192 ? x-192 : lx,maxLX);
  ly = clamp(y-ly < 96 ? y-96 : y-ly > 144 ? y-144 : ly,maxLY);
  const tx = lx===0 ? 0 : lx===maxLX ? maxX : lx+32;
  const ty = ly===0 ? 0 : ly===maxLY ? maxY : ly+24;
  for(let i=0;i<Math.max(70,Math.ceil(maxY/8)+2);i++){nes.frame();compare();}
  assert.equal(word('LOGICX'),lx);assert.equal(word('LOGICY'),ly);
  assert.equal(word('DISPX'),tx);assert.equal(word('DISPY'),ty);
}
// 33 requests fill the 32-cell queue. Drain all accepted cells and verify the
// final displayed map, including the rejected cell that must remain unchanged.
set('PADMODE',1);set('TARGETX',0);set('TARGETY',0);
for(let i=0;i<Math.max(60,Math.ceil(maxY/8)+2);i++){nes.frame();compare();}
const bx=0,by=5,unchanged=look[by*cols+32];
nes.ram[sym.CELLX]=bx;nes.ram[sym.CELLY]=by;nes.ram[sym.NEWLOOK]=0;nes.ram[sym.NEWKIND]=0;
set('BURST',33);
nes.frame();
assert.equal(word('BURSTCOUNT'),32);
assert.equal(look[by*cols+32],unchanged);
let drained=0;
for(let i=0;i<20;i++){
  nes.frame();drained++;
  if(!nes.ram[sym.QCOUNT]){nes.frame();compare();break;}
}
assert.equal(nes.ram[sym.QCOUNT],0);
assert(drained<=9);
for(let i=0;i<32;i++)assert.equal(look[by*cols+i],0);
console.log('32-cell burst drained in '+drained+' frames, overflow rejected');
assert.equal(nes.warnings.size,0);
if(data[0x529]){
  assert(nes.prgRam.subarray(0x906,0x910).every(b=>b===0xa5),'KIND plane overrun');
  assert(nes.prgRam.subarray(0x1216,0x1220).every(b=>b===0x5a),'LOOK plane overrun');
}
const rgba = Buffer.alloc(256*240*4);
nes.screen.forEach((v,i) => rgba.writeUInt32BE((createNes.PALETTE[v]*256+255)>>>0,i*4));
fs.writeFileSync(path.join(dir,'level.png'),encodePng({w:256,h:240,data:rgba}));
console.log({places:places.length,checked,frames,moved,edits,late:nes.ram[sym.LATE]});

if(audit)console.log('raster audit:',JSON.stringify(audit.summary()));
