#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// player/page.js keeps the cartridge's battery in the browser: the page's script runs here with a stand-in for the browser.   node player/test/page-battery.js [rom.nes]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), player = path.join(__dirname, '..');
const code = ['apu.js', 'nes.js', 'record.js', 'page.js'].map(f => fs.readFileSync(path.join(player, f), 'utf8')).join('\n');
function open(data, localStorage, batteryFrom) { // one visit to the page
  const thing = () => new Proxy(function () {}, { get: (t, k) => k in t && k !== 'name' ? t[k] : k === Symbol.toPrimitive ? () => 1 : t[k] = thing(), set: (t, k, v) => (t[k] = v, true), apply: () => thing(), construct: () => thing() });
  let next = null, now = 0;
  const canvas = { style: {}, getContext: () => ({ createImageData: () => ({ data: { buffer: new ArrayBuffer(256 * 240 * 4) } }), putImageData() {} }) }, nodes = { screen: canvas, 'level-panel': { open: false, querySelector() { return null; } } };
  const world = { console, performance: { now: () => 0 }, navigator: {}, atob, btoa, ROM: { name: 'x.nes', data: Buffer.from(data).toString('base64'), batteryFrom }, addEventListener() {}, ResizeObserver: class { observe() {} },
    requestAnimationFrame: f => { next = f; }, document: { hidden: false, addEventListener() {}, getElementById: id => nodes[id] ??= thing() } };
  if (typeof localStorage === 'function') Object.defineProperty(world, 'localStorage', { get: localStorage }); else world.localStorage = localStorage;
  world.window = world; vm.createContext(world); vm.runInContext(code, world); const nes = () => vm.runInContext('nes', world);
  return { ram: () => nes().prgRam.subarray(0x3F00, 0x3F99), run(n) { for (let i = 0; i < n; i++) { const f = next; now += 1000 / 60; f(now); } }, reset: () => nodes.reset.onclick() };
}
const store = () => { const m = new Map(); let sets = 0; return { m, get sets() { return sets; }, getItem: k => m.get(k) ?? null, setItem(k, v) { sets++; m.set(k, v); } }; };
const write = (page, v) => { const r = page.ram(); for (let i = 0; i < r.length; i++) r[i] = v + i & 255; }, good = (page, v) => page.ram().every((b, i) => b === (v + i & 255));
if (require.main === module) {
  const rom = fs.readFileSync(process.argv[2] ? path.resolve(process.argv[2]) : path.join(player, '../build/title/title.nes'));
  const s = store(); let p = open(rom, s); p.run(20); const first = s.sets; write(p, 7); p.run(1); assert.equal(s.sets, first, 'one picture later it may still be half'); p.run(3); assert.equal(s.sets, first + 1); p.run(50); assert.equal(s.sets, first + 1, 'only when it changes');
  p = open(rom, s); assert(good(p, 7), 'a new visit has it'); p.reset(); assert(good(p, 7), 'and so has the reset button'); p.run(30); assert(good(p, 7), 'the game leaves it alone');
  const other = Buffer.from(rom); other[other.length - 1] ^= 1; assert(!good(open(other, s), 7), 'another ROM has its own'); const none = Buffer.from(rom); none[6] &= ~2; const q = store(); p = open(none, q); write(p, 3); p.run(9); assert.equal(q.sets, 0, 'no battery');
  for (const bad of [() => { throw Error('no store here'); }, undefined, { getItem: () => null, setItem() { throw Error('full'); } }, { getItem: () => '###', setItem() {} }]) { p = open(rom, bad); write(p, 9); p.run(20); assert(good(p, 9), 'the game goes on without a store'); }
  console.log('the battery stays in the browser: kept once for each change, there again after a new visit and a reset, one for each ROM; without a store the game goes on');
}
module.exports = { open, store };
