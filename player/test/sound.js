#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const createNes = require('../nes');
const { decodeEffect } = require('../../compiler/sound');
const { effectFrames, musicReference, FPS } = require('../../compiler/sound-render');
const dir = path.resolve(__dirname, '../../build/gen/forth');
const rom = fs.readFileSync(path.join(dir, 'sound.nes'));
const sym = Object.fromEntries(fs.readFileSync(path.join(dir, 'sound.sym'), 'utf8').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const bankData = fs.readFileSync(path.join(dir, 'sound-data.bin'));
const effects = bankData.subarray(8192, 16384);
const songBanks = JSON.parse(fs.readFileSync(path.join(dir, 'sound-banks.json'), 'utf8'));
const effectRegs = new Set([0x4000, 0x4002, 0x4003, 0x400c, 0x400e, 0x400f]);
let writes = [], tickStart = 0, tickCycles = [];
const watch = [sym.SOUND_TICK, sym.DEMO_AFTER_SOUND];
const nes = createNes(rom, { fast: !process.argv.includes('--slow'), onApu(a,v) { writes.push([a,v]); },
  watch, onExec(pc) {
    if (pc === sym.SOUND_TICK) tickStart = nes.cycles;
    else tickCycles.push(nes.cycles - tickStart); // Next JSR replaces the sound call's six entry cycles.
  } });
const read = name => nes.ram[sym[name]];
const set = (name, value) => { nes.ram[sym[name]] = value; };
let checked = 0;
function frame() {
  writes = [];
  nes.frame();
  return writes.slice();
}
function effectFrame() { return frame().filter(([a]) => effectRegs.has(a)); }
for(let i=0;i<5;i++) frame();
assert.equal(read('DEMO_COUNT'),effects[0]);
for (let id=1; id<=effects[0]; id++) {
  set('DEMO_REQUEST',id);
  assert.deepEqual(effectFrame(), []); // Main queues the request after the current NMI.
  const reference = [...effectFrames(decodeEffect(effects,id))];
  for (const [i, expected] of reference.entries()) {
    assert.deepEqual(effectFrame(), expected, `effect ${id}, frame ${i}`); checked++;
    assert.equal(read('DEMO_BANK_READ'),0x5a,'main bank was not restored');
  }
  assert.equal(read('SACTIVE'),0); assert.equal(read('SPRIO'),0);
}
const ids=Array.from({length:effects[0]},(_,i)=>i+1).sort((a,b)=>decodeEffect(effects,a).priority-decodeEffect(effects,b).priority);
const low=ids[0], high=ids.at(-1);
assert(decodeEffect(effects,high).frames>=3);
set('DEMO_REQUEST',high); effectFrame(); effectFrame(); assert.equal(read('SACTIVE'),high);
set('DEMO_REQUEST',low); effectFrame(); effectFrame(); assert.equal(read('SACTIVE'),high,'lower-priority request interrupted');
set('DEMO_REQUEST',high); effectFrame(); assert.deepEqual(effectFrame(),[...effectFrames(decodeEffect(effects,high))][0]);
assert.equal(read('SACTIVE'),high,'equal priority must restart');
for(let i=0;i<decodeEffect(effects,high).frames+1;i++) effectFrame();
set('DEMO_REQUEST',low); effectFrame(); effectFrame(); set('DEMO_REQUEST',high); effectFrame();
assert.deepEqual(effectFrame(),[...effectFrames(decodeEffect(effects,high))][0]);assert.equal(read('SACTIVE'),high,'higher priority must replace');
assert.equal(nes.warnings.size,0);
console.log(`${effects[0]} effects; ${checked} frame-by-frame register comparisons; priority replacement and bank restore passed`);

// Play a complete minute of the synthetic scale, with concurrent effects.
// If the song compiler is available, compare both independent JS references.
for(let i=0;i<decodeEffect(effects,high).frames+2;i++) effectFrame();
const scale = fs.readFileSync(path.join(dir,'scale.bin'));
const ref = musicReference(scale);
const musicFile = path.resolve(__dirname, '../../compiler/music.js');
const music = fs.existsSync(musicFile) ? require(musicFile) : null;
const oracleSong = music?.decodeSong(scale), oracleState = music?.begin(oracleSong);
set('DEMO_SONG_REQUEST', 5); set('DEMO_REQUEST',high);
assert.deepEqual(frame(), []);
const count = Math.ceil(60 * FPS);
let concurrent = [...effectFrames(decodeEffect(effects,high))], offset = 0;
tickCycles = [];
for(let i=0;i<count;i++) {
  const expectedMusic = ref.next();
  if (music) {
    const f = i < oracleSong.frames ? i : oracleSong.loop + (i-oracleSong.frames)%(oracleSong.frames-oracleSong.loop);
    const expectedOracle = music.writes(oracleSong,f,oracleState);
    if(i===0) expectedOracle.unshift([0x4011,oracleSong.level]);
    assert.deepEqual(expectedMusic,expectedOracle,`JS music oracle, frame ${i}`);
  }
  const expectedEffect = concurrent[offset++] ?? [];
  assert.deepEqual(frame(), [...expectedEffect,...expectedMusic], `music + effects, frame ${i}`);
  assert.equal(read('DEMO_BANK_READ'),0x5a);
  if(i%120===100 && offset>=concurrent.length) {
    set('DEMO_REQUEST',high);
    // The new request is queued by main after the next NMI.
    concurrent=[[],...effectFrames(decodeEffect(effects,high))];offset=0;
  }
}
const measured = tickCycles.slice();
set('DEMO_PAUSE_REQUEST',2); assert.deepEqual(frame(),ref.next());
assert.deepEqual(frame(),ref.mute());
for(let i=0;i<9;i++) assert.deepEqual(frame(),[]);
set('DEMO_PAUSE_REQUEST',1); assert.deepEqual(frame(),[]);
assert.deepEqual(frame(),ref.next());
set('DEMO_FADE_REQUEST',2); assert.deepEqual(frame(),ref.next());
for(let i=0;i<33;i++) assert.deepEqual(frame(),ref.next(Math.min(15,Math.floor(i/2))),`fade frame ${i}`);
set('DEMO_FADE_REQUEST',255); assert.deepEqual(frame(),ref.next(15));
assert.deepEqual(frame(),ref.next());
set('DEMO_STOP_REQUEST',1); assert.deepEqual(frame(),ref.next());
assert.deepEqual(frame(),ref.mute()); assert.deepEqual(frame(),[]);
set('DEMO_SONG_REQUEST',5); assert.deepEqual(frame(),[]);
assert.deepEqual(frame(),musicReference(scale).next());
assert.equal(nes.warnings.size,0);
const max=Math.max(...measured), mean=measured.reduce((a,b)=>a+b,0)/measured.length;
console.log(`${count} music frames including nonzero loop and concurrent effects; pause, stop, restart, fade and bank restore passed`);
console.log(`Sound tick cycles (including JSR): max ${max}, mean ${mean.toFixed(1)}, ${measured.filter(c=>c>1500).length}/${measured.length} over 1500`);

function songBytes(bank) {
  const offset=(bank.bank-3)*8192;
  return bankData.subarray(offset,offset+bank.length);
}
set('DEMO_STOP_REQUEST',1); frame(); frame();
for(const bank of songBanks.filter(b=>b.name!=='scale')) {
  const bin=songBytes(bank), reference=musicReference(bin);
  const decoded=music?.decodeSong(bin), state=music?.begin(decoded);
  const frames=Math.max(count,bin.readUInt16LE(2)+1);
  set('DEMO_SONG_REQUEST',bank.bank);set('DEMO_REQUEST',high);
  assert.deepEqual(frame(),[]);
  let fx=[...effectFrames(decodeEffect(effects,high))], pos=0;
  tickCycles=[];
  for(let i=0;i<frames;i++) {
    const expected=reference.next();
    if(music) {
      const f=i<decoded.frames?i:decoded.loop+(i-decoded.frames)%(decoded.frames-decoded.loop);
      const oracle=music.writes(decoded,f,state);
      if(i===0)oracle.unshift([0x4011,decoded.level]);
      assert.deepEqual(expected,oracle,`${bank.name} JS oracle ${i}`);
    }
    assert.deepEqual(frame(),[...(fx[pos++]??[]),...expected],`${bank.name} frame ${i}`);
    if(i%120===100&&pos>=fx.length&&i+fx.length+2<frames){set('DEMO_REQUEST',high);fx=[[],...effectFrames(decodeEffect(effects,high))];pos=0;}
    assert.equal(read('DEMO_BANK_READ'),0x5a);
  }
  const peak=Math.max(...tickCycles), avg=tickCycles.reduce((a,b)=>a+b,0)/tickCycles.length;
  console.log(`${bank.name}: ${frames} music frames including loop, concurrent effects, both references; max ${peak}, mean ${avg.toFixed(1)} cycles, ${tickCycles.filter(c=>c>1500).length}/${tickCycles.length} over 1500`);
  set('DEMO_STOP_REQUEST',1);assert.deepEqual(frame(),reference.next());assert.deepEqual(frame(),reference.mute());assert.deepEqual(frame(),[]);
}

// Exercise the actual controller and list display, using a separate full emulator.
const demoWrites=[];
const demo=createNes(rom,{onApu(a,v){demoWrites.push([a,v]);}});
for(let i=0;i<12;i++)demo.frame();
assert.equal(Buffer.from(demo.vram.subarray(66,82)).toString(),'NES SOUND PLAYER');
assert.equal(demo.vram[8*32+1],0x3e);
demo.pad=1;demo.frame();demo.frame();demo.pad=0;demo.frame();demo.frame();
assert.equal(demo.ram[sym.DEMO_EFFECT],2);assert.equal(demo.ram[sym.DEMO_MARKED],2);
assert.equal(demo.vram[8*32+1],0x20);assert.equal(demo.vram[9*32+1],0x3e);
demoWrites.length=0;demo.pad=0x80;demo.frame();demo.frame();
assert.deepEqual(demoWrites.filter(([a])=>effectRegs.has(a)),[...effectFrames(decodeEffect(effects,2))][0]);
assert.equal(demo.warnings.size,0);assert.equal(nes.warnings.size,0);
console.log('Full emulator: effect list, cursor and pad A playback passed.');

// Independent MesenCE plan: commands are placed after the previous NMI.
// Each line is effect ID, music bank, stop flag, then expected address/value pairs.
const plan=[];
function addPlan(id,bank,stop,writes){plan.push([id,bank,stop,...writes.flat()].join(' '));}
for(let id=1;id<=effects[0];id++){
  for(const [i,writes] of [...effectFrames(decodeEffect(effects,id))].entries())addPlan(i===0?id:0,0,0,writes);
}
for(const bank of songBanks){
  const bin=songBytes(bank),r=musicReference(bin),n=Math.max(count,bin.readUInt16LE(2)+1);
  const fx=[...effectFrames(decodeEffect(effects,high))];
  for(let i=0;i<n;i++)addPlan(i===0?high:0,i===0?bank.bank:0,0,[...(fx[i]??[]),...r.next()]);
  addPlan(0,0,1,r.mute());
}
fs.writeFileSync(path.join(dir,'sound-plan.txt'),plan.join('\n')+'\n');
console.log(`MesenCE plan: ${plan.length} register-comparison frames`);
