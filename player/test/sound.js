#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const createNes = require('../nes');
const { decodeEffect } = require('../../compiler/sound');
const { effectFrames } = require('../../compiler/sound-render');
const dir = path.resolve(__dirname, '../../build/gen/forth');
const rom = fs.readFileSync(path.join(dir, 'sound.nes'));
const sym = Object.fromEntries(fs.readFileSync(path.join(dir, 'sound.sym'), 'utf8').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const effects = fs.readFileSync(path.join(dir, 'sound-data.bin')).subarray(8192, 16384);
const effectRegs = new Set([0x4000, 0x4002, 0x4003, 0x400c, 0x400e, 0x400f]);
let writes = [], trace = [];
const watch = [sym.SFX_TICK].filter(n => n !== undefined);
const nes = createNes(rom, { fast: !process.argv.includes('--slow'), onApu(a,v) { writes.push([a,v]); },
  watch, onExec(pc) { trace.push([pc, nes.cycles]); } });
const read = name => nes.ram[sym[name]];
const set = (name, value) => { nes.ram[sym[name]] = value; };
let checked = 0;
function frame() {
  writes = []; trace = [];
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
