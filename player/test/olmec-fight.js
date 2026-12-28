#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Whole fights with Olmec: his logic on the NES (forth/forth/olmec.fth, PRG bank 88) against reference/area-olmec.js, door by door, step by step.
//   node player/test/olmec-fight.js [fights] [first seed]      without pictures: from his waking until the door is open, or 5000 steps
//                                                             seeds from 1000 on: rooms made for it, with a low ceiling, walls beside him, a crowd of creatures
//   node player/test/olmec-fight.js pictures [seed] [steps]    every pixel at the game's own cadence; the suite also covers sinking
//   node player/test/olmec-fight.js faults [name part]         faults planted in his code: each must be found
// ROM: forth/olmec.sh. A step of the reference runs first; what the hero, the creatures and the lava did in it is written into the console before each of his
// doors. What he is, his blocks, balls and slams the console must know alone from the first step to the last.
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '../..'));
const kit = require('../../reference/area-kit');
const worldSource = fs.readFileSync('reference/world.js', 'utf8');
if (worldSource.includes('C.before?.(world)') && worldSource.includes('C.after?.(world)')) {
  const legacy = kit.hooks.findIndex(([file, , , marker]) => file === 'world.js' && marker === 'C.before');
  if (legacy >= 0) kit.hooks.splice(legacy, 1);
}
const put = (file, from, to) => kit.hooks.push([file, from, to, '\0']);
put('world.js', '    return n=>{x=(x^(x<<7))&65535;', '    const f=n=>{x=(x^(x<<7))&65535;'); put('world.js', 'return Math.floor(((x+w)&65535)*n/65536);};\n}', 'return Math.floor(((x+w)&65535)*n/65536);};\n    f.state=()=>[x,w];return f;\n}');
put('area-olmec.js', 'if(w.olmec&&!w.olmec.dead)push(w.olmec,w);', "w.probe?.('push');if(w.olmec&&!w.olmec.dead)push(w.olmec,w);w.probe?.('pushed');");
put('area-olmec.js', 'c.before=w=>{if(his(w))before(w);', "c.before=w=>{if(his(w)){w.probe?.('clock');before(w);w.probe?.('clocked');}");
put('area-olmec.js', 'if(o&&!o.dead)olmec(o,w);', "w.probe?.('step');if(o&&!o.dead)olmec(o,w);w.probe?.('stepped');");
put('area-olmec.js', "for(const q of w.objects)if(q.type==='yellowBall'&&!q.dead)ball(q,w);", "w.probe?.('balls');for(const q of w.objects)if(q.type==='yellowBall'&&!q.dead)ball(q,w);w.probe?.('balled');");
// Record the roll and request even when the reference cannot allocate a slot.
put('area-olmec.js', "if(w.original||!crowded(w))w.spawn(['bat','spider','snake','frog','fireFrog'][n],q.x-8,q.y-8,{source:255});",
  "const type=['bat','spider','snake','frog','fireFrog'][n], dice=w.roll.state(); const born=w.original||!crowded(w)?w.spawn(type,q.x-8,q.y-8,{source:255}):null;w.birthRequest(type,q.x-8,q.y-8,dice,born);");
put('area-olmec.js', '    crash(w);\n}', "    w.probe?.('crash');crash(w);w.probe?.('crashed');\n}");
const X = require('../../reference/area-olmec'), C = require('../../reference/creatures'), W = require('../../reference/world'), createNes = require('../nes');
const { KIND } = require('../../compiler/kinds'), { THING } = require('../../compiler/things');
X.install(C);
const args = process.argv.slice(2), MODE = ['pictures', 'faults'].find(m => args.includes(m)) || 'fights', numbers = args.filter(a => /^\d+$/.test(a)).map(Number);
const dir = process.env.OLMEC_OUT || 'build/olmec-fight', COLS = 42, ROWS = 55, CELLS = COLS * ROWS, ODDS = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = symbols('overlay.sym'), own = symbols('olmec.sym'), names = f => Object.fromEntries(fs.readFileSync(f, 'latin1').split('\n').map(l => /^([0-9A-F]+) CONSTANT (\w+)/.exec(l)).filter(Boolean).map(m => [m[2], parseInt(m[1], 16)]));
const at = { ...names('forth/forth/engine.fth'), ...names('forth/forth/collide.fth'), ...names('forth/forth/olmec.fth'), ...names(path.join(dir, 'hero-names.fth')) };
const looks = JSON.parse(fs.readFileSync('build/art/olmec/looks.json')), ROM = fs.readFileSync(path.join(dir, 'olmec-fight.nes'));
const behind = i => looks[`bgTemple_${i % COLS & 1}_${(i / COLS | 0) & 1}`];
const OTYPE = 0x74A0, OFL = 0x74E0, MORDER = 0x7030, MCOUNT = 0x70D8, MRANDOM = 0x70DA, GIVEN = 0x7210, SPIDER = 0xE0, SACTIVE = 0x6D4;
const NO_SLOT = new Set(['olmec', 'rope', 'ropeEnd', 'pushBlock', 'arrowTrap', 'boulder', 'yellowBall']);
const CODES = { bat: THING.bat, spider: SPIDER, snake: THING.snake, frog: THING.frog, fireFrog: THING.fireFrog, hawkman: THING.hawkman, caveman: THING.caveman, hawkmanWorship: THING.hawkmanWorship, cavemanWorship: THING.cavemanWorship };
const did = {}, note = (k, n = 1) => { did[k] = (did[k] || 0) + n; }, costs = {};

class Console {
  constructor(rom, hooks = {}) {
    this.hooks = hooks;
    const stops = ['OF_S1', 'OF_S2', 'OF_S3', 'OF_S4', 'OF_S5', 'OF_S6', 'OF_MAKE', 'OF_GOLD', 'OF_WAKE', 'OF_EFFECT', 'OF-STEP'], names_ = new Map(stops.map(s => [sym[s], s]));
    this.n = createNes(rom, { fast: !hooks.slow, debug: !hooks.slow, powerOnSeed: 219, ...hooks.nes, watch: [...names_.keys(), ...hooks.nes?.watch || []], onExec: pc => { hooks.nes?.onExec?.(pc); const s = names_.get(pc); if (s) this.stop(s); } });
    for (let i = 0; i < 25; i++) this.n.frame();
    if (this.word(sym.OF_DONE) || this.n.ram[sym.MOBS_HOME] !== 0x82) throw Error('the ROM did not start');
  }
  read(a) { return a >= 0xA000 ? this.n.prgRam[0x4000 + a - 0xA000] : a >= 0x6000 ? this.n.prgRam[a - 0x6000] : this.n.ram[a]; }
  write(a, v) { if (a >= 0xA000) this.n.prgRam[0x4000 + a - 0xA000] = v; else if (a >= 0x6000) this.n.prgRam[a - 0x6000] = v; else this.n.ram[a] = v; }
  word(a) { return this.read(a) | this.read(a + 1) << 8; }
  signed(a) { return this.word(a) << 16 >> 16; }
  set(a, v) { this.write(a, v & 255); this.write(a + 1, v >> 8 & 255); }
  go(op) { const d = this.word(sym.OF_DONE) + 1 & 65535; this.set(sym.OF_GO, op); for (let k = 0; this.word(sym.OF_DONE) !== d; k++) { this.n.instruction(); if (k > 3e6) throw Error('no answer ' + JSON.stringify(this.n.state)); }
    for (let k = 0; this.word(sym.OF_GO) || k < 200; k++) this.n.instruction();
    this.stack();
    // Instruction stepping bypasses the clock rebasing normally done by frame().
    this.n.debug?.rebase();
  }
  // Between two commands MAIN has nothing on the data stack or one or two cells: whoever loses or leaves cells is found here.
  stack() { const x = this.n.state.x; if (x < 120 || x > 128) throw new Wrong('the data stack is at ' + x + ', not at 128'); }
  stop(s) { this.onStop?.(s); }
}

// ---- one fight of the reference, with what is needed before and expected after each door
function createFight(seed) {
  const w = W.createWorld(16, seed, { state: {} }), roll = kit.rng(seed + 99, 16), h = w.hero; Object.assign(w, { bombs: 20, ropes: 20 }); h.hp = 4;
  const made = seed >= 1000 ? ['ceiling', 'walls', 'crowd'][seed % 3] : null, floor = 35 * COLS + 20, block = (c, r) => { w.setKind(c, r, w.kind[floor]); w.look[r * COLS + c] = w.look[floor]; };
  if (made === 'ceiling') for (let c = 8; c < 34; c++) for (let r = 26; r < 29; r++) block(c, r);                           // 32 pixels above him
  if (made === 'walls') for (let r = 18; r < 35; r++) { block(16, r); block(17, r); block(25, r); block(26, r); }                    // 16 and 32 pixels beside him, the hero between
  if (made === 'crowd') for (let i = 0; i < 30; i++) { const q = w.spawn('snake', 32 + 16 * (i % 15), 544, {}); if (q) q.active = true; }  // they die one by one
  const fight = { w, seed, t: 0, pad: 0 }, first = { look: w.look.slice(), kind: w.kind.slice(), olmec: { ...w.objects.find(o => o.type === 'olmec') } };
  let log, events, phase, changed = 0;
  const dice = () => w.roll.state();
  const others = () => w.map.blocks.filter(b => !b.dead && b.type !== 'olmec').map(b => [b.x, b.y]);
  const hero = () => ({ x: h.x, y: h.y, vx: h.vx, vy: h.vy, half: h.half, top: h.top, state: h.state, stun: h.stunned ? 1 : 0, dead: h.dead ? 1 : 0, jump: h.jumpTime });
  const him = () => { const o = w.olmec; return o && !o.dead ? { x: o.x, y: o.y, vx: o.vx, vy: o.vy, state: o.status & 255, count: o.counter, pull: o.pull, wait: o.wait, next: o.next, toggle: +o.toggle, slammed: +o.slammed, carries: +o.carries, pic: o.pic, off: +o.off, asleep: +w.asleep, kx: w.carry.x, ky: w.carry.y, view: w.asleep ? w.viewX : 0 } : null; };
  const balls = () => w.objects.filter(q => q.type === 'yellowBall' && !q.dead).map(q => [q.x, q.fx, q.y, q.fy, q.vx, q.vy]);
  const slots = () => w.objects.filter(q => !q.dead && (q.category !== 'decoration' || /Worship/.test(q.type)) && !NO_SLOT.has(q.type)).map(q => ({ code: CODES[q.type] ?? 1, awake: q.category === 'creature' && q.active ? 1 : 0, creature: q.category === 'creature' }));
  w.olmecSlots = () => slots().length;
  w.birthRequest = (type, fx, fy, rolled, born) => {
    events.push({ type, fx, fy, rolled, dice: dice(), born: !!born, awake: born?.active ? 1 : 0 });
  };
  w.probe = name => {
    phase = name;
    // characterStepEvent chooses the pose before a creature can knock the hero sideways.
    if (name === 'clock') h.slides = Math.abs(h.vx) >= 768;
    if (name === 'balls' && made === 'crowd') { const n = 19 + (w.time >> 2) % 3; w.objects.filter(q => !q.dead && q.category === 'creature').forEach((q, i) => { q.active = i < n; }); for (const q of w.objects) if (!q.dead && !/creature|decoration/.test(q.category) && !NO_SLOT.has(q.type)) q.dead = true; }   // and nothing else fills the slots
    const s = log[name] = { hero: hero(), dice: dice(), him: him(), changes: w.changes.slice(changed).map(i => [i, w.kind[i]]), time: w.time };
    changed = w.changes.length;
    if (/^(push|clock|step|balls|crash)$/.test(name)) { s.others = others(); events = s.events = []; }
    if (name === 'clock' || name === 'balls') s.slots = slots();
    if (name === 'balls' && s.slots.filter(q => q.creature && q.awake).length === 20) note('20 creatures awake');
    if (/^(stepped|balled|balls)$/.test(name)) s.balls = balls();
    if (name === 'step') s.doorSupport = w.kind[35 * COLS + 40];
    if (name === 'stepped') s.slams = w.slams.map(q => q.slice());
    if (/ed$/.test(name)) events = null;
  };
  const spawn = w.spawn; w.spawn = (type, x, y, p) => { const o = spawn(type, x, y, p); if (events && phase !== 'balls' && type !== 'yellowBall' && o) events.push({ type, x: o.x, y: o.y, fx: x, fy: y, dice: dice(), awake: o.active ? 1 : 0, creature: o.category === 'creature' }); return o; };
  const breakCell = w.breakCell; w.breakCell = (c, r) => { const i = r * COLS + c, gold = w.goldCells[i], was = w.kind[i]; breakCell(c, r); if (events && gold && was !== w.kind[i]) events.push({ gold, c, r, dice: dice() }); };
  fight.first = first;
  fight.step = () => {
    const e = w.olmec, t = fight.t++;
    if (t % 10 === 0) fight.pad = [1, 2, 1, 2, 0, 4, 8][roll(7)] | (roll(3) ? 0 : 128) | (roll(3) ? 0 : 64);
    if (made === 'crowd') {                                                          // vary around the old cap when the balls move
      const all = w.objects.filter(q => !q.dead && q.category === 'creature'); if (all.length < 24) { const q = w.spawn('snake', 32 + 16 * roll(15), 544, {}); if (q) all.push(q); }
    }
    if (made === 'walls' && e && !w.asleep && !e.dead && e.vx && t % 4 === 0) for (let k = 0; k < 40; k++) { const x = e.vx < 0 ? e.x - 5 - roll(16) : e.x + 69 + roll(16), y = e.y + 10 + roll(50); if (!w.map.hit(x - 8, y - 9, 17, 18)) { h.x = x; h.y = y; h.vx = h.vy = 0; h.fallTimer = 0; break; } }
    if (e && !w.asleep && !e.dead && t % 40 === 0) {
      for (let k = 0; k < 60; k++) { const x = e.x + roll(96) - 16, y = e.y + (roll(4) ? 72 + roll(100) : roll(90) - 20); if (x > 24 && x < 640 && y > 24 && y < 750 && !w.map.hit(x - 8, y - 9, 17, 18)) { h.x = x; h.y = y; h.vx = h.vy = 0; h.fallTimer = 0; break; } }
    }
    log = {}; changed = 0; w.changes.length = 0; w.step(fight.pad);
    if (h.dead || h.hp <= 0) {
      if (e && !e.dead && roll(4) === 0 && !fight.grave) fight.grave = 150;                       // sometimes he stays dead for a while: Olmec goes on alone
      if (fight.grave > 1) fight.grave--;
      else { fight.grave = 0; note('hero died'); h.dead = false; h.hp = 4; h.stunned = false; h.bounced = false; h.y = Math.max(24, h.y - 90); if (e) e.off = false; fight.revived = true; }
    }
    return log;
  };
  return fight;
}

class Wrong extends Error {}
// ---- the console plays the same step
function createPlayer(box, fight, flame) {
  const { w, first } = fight; let log, stage, queue = [], map, sounds = [];
  const bad = [], eq = (what, got, want) => { if (got !== want) bad.push(`${what}: ${got}, reference ${want}`); };
  const finish = where => { if (bad.length) throw new Wrong(`seed ${fight.seed} step ${fight.t - 1} ${where}: ${bad.slice(0, 6).join('; ')}`); };
  const kindView = Buffer.from(box.n.prgRam.buffer, box.n.prgRam.byteOffset + 0x4000, CELLS);
  function hero(p, time) {
    for (const [a, v] of [['H_X', p.x], ['H_Y', p.y], ['H_VX', p.vx], ['H_VY', p.vy], ['H_HALF', p.half], ['H_TOP', p.top], ['H_STATE', p.state], ['H_STUN', p.stun], ['H_DEAD', p.dead], ['H_JTIME', p.jump], ['H_TIME', time]]) box.set(at[a], v);
    ODDS.forEach((q, i) => box.write(at.H_PHASES + i, time % q));
  }
  const dice = d => { box.set(MRANDOM, d[0]); box.set(MRANDOM + 2, d[1]); };
  const sameDice = d => { eq('random numbers', [box.word(MRANDOM), box.word(MRANDOM + 2)].join(), d.join()); };
  // Other push blocks stand before his 16; the game's own code keeps them so when one goes.
  function blocks(list, alive) {
    const n = box.read(at.H_BLOCKCOUNT), his = alive ? 16 : 0, mine = [];
    if (his) for (let i = 0; i < 64; i++) mine.push(box.read(at.H_BLOCKS + (n - 16) * 4 + i));
    list.slice(0, 48).forEach(([x, y], i) => { box.set(at.H_BLOCKS + i * 4, x); box.set(at.H_BLOCKS + i * 4 + 2, y); });
    mine.forEach((v, i) => box.write(at.H_BLOCKS + list.length * 4 + i, v)); box.write(at.H_BLOCKCOUNT, list.length + his);
  }
  function before(s, time = s.time) { for (const [i, k] of s.changes) box.write(0xA000 + i, k); hero(s.hero, time); dice(s.dice); blocks(s.others, !!s.him); }
  function slots(list) {
    for (let i = 0; i < 64; i++) { box.write(OTYPE + i, list[i]?.code ?? 0); box.write(OFL + i, list[i]?.awake ?? 0); }
    let c = 0; list.forEach((q, i) => { if (q.creature && i < 64) box.write(MORDER + c++, i); }); box.write(MCOUNT, c);
  }
  function add(q) {
    for (let i = 63; i >= 0; i--) if (!box.read(OTYPE + i)) {
      box.write(OTYPE + i, q.code);
      box.write(OFL + i, q.awake);
      const c = box.read(MCOUNT);
      box.write(MORDER + c, i);
      box.write(MCOUNT, c + 1);
      return i;
    }
    return 0xFF;
  }
  function him(s) {
    const o = s.him, f = box.read(at.OLFLAGS); eq('alive', f >> 2 & 1, +!!o); if (!o) return;
    for (const [a, v] of [['OLX', o.x], ['OLY', o.y], ['OLVX', o.vx], ['OLVY', o.vy], ['OLKX', o.kx], ['OLKY', o.ky]]) eq(a, box.signed(at[a]), v);
    for (const [a, v] of [['OLSTATE', o.state], ['OLCOUNT', o.count], ['OLPULL', o.pull], ['OLWAIT', o.wait], ['OLNEXT', o.next], ['OLTOGGLE', o.toggle], ['OLSLAMMED', o.slammed], ['OLCARRIES', o.carries], ['OLPIC', o.pic]]) eq(a, box.read(at[a]), v);
    eq('asleep', f & 1, o.asleep); eq('off', f >> 1 & 1, o.off); if (o.asleep) eq('OLVIEW', box.read(at.OLVIEW), o.view);
  }
  function hisBlocks(o) {
    if (!o) return; const a = at.H_BLOCKS + (box.read(at.H_BLOCKCOUNT) - 16) * 4;
    for (let i = 0; i < 16; i++) { eq('block ' + i + ' x', box.word(a + i * 4), o.x + (i & 3) * 16); eq('block ' + i + ' y', box.word(a + i * 4 + 2), o.y + (i >> 2) * 16); }
  }
  // The engine's index of the blocks must be what BLOCKS_REBUILD (collide.fth) makes of them: which are off the grid, and the 128x64 bins from 12 blocks on.
  function index() {
    const n = box.read(at.H_BLOCKCOUNT), bits = new Uint8Array(8), grid = new Uint8Array(16); let off = 0, far = false;
    for (let i = 0; i < n; i++) { const x = box.word(at.H_BLOCKS + i * 4), y = box.word(at.H_BLOCKS + i * 4 + 2); if ((x | y) & 15) { off++; bits[i >> 3] |= 1 << (i & 7); } if (x > 1023 || y > 1023) far = true; else grid[y >> 6] |= 1 << (x >> 7); }
    eq('index: blocks', box.read(at.SOLIDS_COUNT), n); eq('index: off the grid', box.read(at.OFFGRID_COUNT), off); const get = (a, k) => Array.from({ length: k }, (_, i) => box.read(a + i)).join();
    eq('index: which', get(at.OFFGRID_BITS, 8), bits.join()); const valid = n >= 12 && !far; eq('index: bins in use', +!!box.read(at.DYN_GRID_VALID), +valid); if (valid) eq('index: bins', get(at.DYN_GRID, 16), grid.join());
  }
  let lastOthers = '';
  function balls(list) {
    const n = box.read(at.OLBALLS); eq('balls', n, list.length); eq('balls without a place', box.read(at.OLLOST), 0); if (n !== list.length) return;
    const one = (l, h, i) => (box.read(at[l] + i) | box.read(at[h] + i) << 8) << 16 >> 16;
    list.forEach((q, i) => eq('ball ' + i, [one('OLBXL', 'OLBXH', i), box.read(at.OLBXF + i), one('OLBYL', 'OLBYH', i), box.read(at.OLBYF + i), one('OLBVXL', 'OLBVXH', i), one('OLBVYL', 'OLBVYH', i)].join(), q.join()));
  }
  function waiting(changes) {                         // the cells to draw
    const n = box.read(at.OLLCOUNT), head = box.read(at.OLLHEAD), got = [];
    for (let i = 0; i < n; i++) { const k = head + i & 63; got.push([box.read(at.OLLC + k), box.read(at.OLLR + k), box.read(at.OLLL + k)].join()); }
    const want = changes.map(([i, k]) => [i % COLS, i / COLS | 0, k === KIND.exit ? looks.sExit : k === KIND.border ? kindBefore === 0 ? looks.sTemple : 255 : behind(i)].join());
    if (stage.queue === undefined) stage.queue = []; eq('cells to draw', got.slice(-want.length || n).join(' '), want.join(' '));
  }
  let kindBefore = 0, wantSounds = [], wantShake = 0, stepEntry = null;
  const cost = (name, c) => { const p = costs[name] ??= { n: 0, sum: 0, max: 0, over: '' }; p.n++; p.sum += c; if (c > p.max) { p.max = c; p.over = `seed ${fight.seed} step ${fight.t - 1}`; } };
  let from = 0, total = 0;
  const enter = () => { from = box.n.cycles; }, leave = name => { const c = box.n.cycles - from; cost(name, c); total += c; };
  box.onStop = s => {
    if (s === 'OF-STEP') { total = 0; stage = {}; const p = log.push; before(p, p.time - 1); { const k = p.others.join(); if (k !== lastOthers) box.write(at.OLMOVED, 1); lastOthers = k; } box.write(SACTIVE, flame && fight.t % 3 ? 41 : 0); enter(); }
    else if (s === 'OF_S1') {
      leave('push'); const p = log.pushed; him(p); hisBlocks(p.him); sameDice(p.dice); index();
      for (const [a, v] of [['H_X', p.hero.x], ['H_Y', p.hero.y], ['H_VX', p.hero.vx], ['H_VY', p.hero.vy], ['H_JTIME', p.hero.jump]]) eq(a, box.signed(at[a]), v);
      finish('pushing'); const c = log.clock; before(c); slots(c.slots); queue = c.events.slice(); enter();
    } else if (s === 'OF_S2') { leave('clock'); him(log.clocked); sameDice(log.clocked.dice); eq('events left', queue.length, 0); finish('his clock'); before(log.step); kindBefore = w.kind[0] * 0 + box.read(0xA000 + 35 * COLS + 40); enter(); }
    else if (s === 'OF_S3') {
      leave('step'); const p = log.stepped; him(p); hisBlocks(p.him); sameDice(p.dice); balls(p.balls); for (const [a, v] of [['H_X', p.hero.x], ['H_Y', p.hero.y]]) eq(a, box.signed(at[a]), v);
      eq('blocks', box.read(at.H_BLOCKCOUNT), log.step.others.length + (p.him ? 16 : 0));
      eq('slams', Array.from({ length: box.read(at.OLSLAMS) }, (_, i) => [box.read(at.OLSLAMX + i) | box.read(at.OLSLAMX + 4 + i) << 8, box.read(at.OLSLAMY + i) | box.read(at.OLSLAMY + 4 + i) << 8].join()).join(' '), p.slams.map(q => q.join()).join(' '));
      if (p.changes.length) waiting(p.changes); finish('his step'); const b = log.balls; before(b); slots(b.slots); queue = b.events.slice(); enter();
    } else if (s === 'OF_S4') { leave('balls'); balls(log.balled.balls); sameDice(log.balled.dice); eq('events left', queue.length, 0); finish('the balls'); before(log.crash); queue = log.crash.events.slice(); enter(); }
    else if (s === 'OF_S5') {
      leave('crash'); sameDice(log.crashed.dice); eq('events left', queue.length, 0); if (log.crashed.changes.length) waiting(log.crashed.changes);
      if (kindView.compare(w.kind) !== 0) { const i = w.kind.findIndex((k, j) => k !== kindView[j]); eq(`cell ${i % COLS},${i / COLS | 0}`, kindView[i], w.kind[i]); }
      finish('the slams'); sounds = []; enter();
    } else if (s === 'OF_S6') { leave('told'); cost('all his logic', total); (costs.all ??= { list: [] }).list.push(Math.round(total)); if (box.word(sym.OF_COUNT) >= 0) told(); finish('what the game is told'); }
    else if (s === 'OF_EFFECT') sounds.push(box.read(sym.OF_COUNT));
    else if (s === 'OF_MAKE') {
      const q = queue.shift(), a = box.n.state.a;
      eq('a creature', a, q && CODES[q.type]);
      if (q) {
        eq('its x', box.signed(GIVEN), q.fx);
        eq('its y', box.signed(GIVEN + 2), q.fy);
        sameDice(q.rolled);
        const free = 64 - Array.from({ length: 64 }, (_, i) => box.read(OTYPE + i)).filter(Boolean).length;
        const slot = add({ code: a, awake: q.awake });
        eq('a place for the creature', slot !== 0xFF, q.born);
        dice(q.dice); // species initialization belongs to the creature code
        if (slot === 0xFF) note('ball at a full pool');
        else {
          note(q.type + ' out of a ball');
          if (free === 1) note('ball used the last slot');
        }
      }
      finish('a ball tries to make a creature');
      box.n.prgRam.fill(0xEE, 0x7210 - 0x6000, 0x7216 - 0x6000); for (let i = 0; i < 0x38; i++) box.n.ram[i] = 0xEE;          // it may use these
    } else if (s === 'OF_WAKE') {
      const q = queue.shift(), a = box.n.state.a, x = box.n.state.x; eq('who wakes', q && CODES[q.type], a); eq('kneeling before', box.read(OTYPE + x), q && CODES[q.type + 'Worship']); finish('one wakes'); box.write(OTYPE + x, a); dice(q.dice); note(q.type + ' wakes'); for (let i = 0; i < 0x38; i++) box.n.ram[i] = 0xEE;
    } else if (s === 'OF_GOLD') { const q = queue.shift(); eq('gold', [box.read(GIVEN), box.read(GIVEN + 1), box.n.state.a].join(), q && [q.c, q.r, q.gold - 1].join()); finish('gold'); dice(q.dice); note('gold out of a wall'); for (let i = 0; i < 0x38; i++) box.n.ram[i] = 0xEE; }
  };
  // The sounds and the shaking as in oOlmec.gml, oOlmecSlam.gml, oFinalBoss.gml: from what has just happened in the reference.
  function told() {
    const a = log.clock.him, b = log.step.him, c = log.stepped.him, want = []; let shake = 0, song = 0;
    if (a && log.clocked.him && a.wait === 1) { if (a.next <= 3) want.push(33); if (a.next === 4) want.push(50, 36); if (a.next === 5) song = 8; }
    for (const _ of log.stepped.slams) want.push(51);
    if (b && !c) { want.push(33); note('died'); }
    if (b && c) {
      if (b.state === 1 && c.state === 2) want.push(50); if (b.state === 2 && c.state === 0) want.push(33); if (b.state === 7 && c.state === 0) want.push(48);
      if (b.state === 6 && !b.slammed && c.slammed) shake = 5; if (c.state === 4) { shake = 10; if (!flame || !(fight.t % 3)) want.push(41); }
      note('state ' + (c.state << 24 >> 24));
    }
    eq('sounds', sounds.sort().join(), want.sort().join()); eq('shaking', box.word(sym.OF_SHAKES), shake); box.set(sym.OF_SHAKES, 0);
    eq('song and end', box.read(sym.OF_FLAGS) & 0x18, song | (b && !c ? 0x10 : 0));
  }
  return {
    begin() {
      const k = box.n.prgRam; k.fill(0, 0x4000, 0x6000); k.set(w.kind, 0x4000); k.set(first.look, 0x4910); box.write(at.H_BLOCKCOUNT, 0); blocks(w.map.blocks.filter(b => b.type !== 'olmec').map(b => [b.x, b.y]), false);
      box.set(sym.OF_X, first.olmec.x); box.set(sym.OF_Y, first.olmec.y); box.go(3);
    },
    step(log_) { log = log_; if (!this.draws) box.write(at.OLLCOUNT, 0); box.go(1); if (fight.revived) { box.write(at.OLFLAGS, box.read(at.OLFLAGS) & 0xFD); fight.revived = false; } },
  };
}

function fights(rom, count, from, limit = 5000, quiet = false) {
  const box = new Console(rom); let steps = 0, ends = 0; const began = Date.now();
  for (let seed = from; seed < from + count; seed++) {
    const fight = createFight(seed), player = createPlayer(box, fight, seed % 2 === 0); player.begin(); let left = 40;
    while (fight.t < limit && left) { player.step(fight.step()); steps++; if (fight.w.olmecDead) left--; }
    if (fight.w.olmecDead) { ends++; if (fight.w.kind[34 * COLS + 40] !== KIND.exit) throw Error('no door'); }
  }
  if (!quiet) {
    console.log(`${count} fights from seed ${from}: ${steps} steps equal, ${ends} ended with the open door, ${Date.now() - began} ms`);
    console.log('happened: ' + JSON.stringify(did));
    const list = costs.all.list.sort((a, b) => a - b); delete costs.all; console.log('all his logic: ' + [0.5, 0.9, 0.99, 0.999].map(q => `${q * 100} of 100 steps within ${list[list.length * q | 0]}`).join(', '));
    for (const [k, v] of Object.entries(costs)) console.log(`${k.padEnd(14)} mean ${Math.round(v.sum / v.n)}, at the most ${v.max} cycles (${v.over})`);
  }
  return { steps, ends };
}
if (MODE === 'fights') fights(ROM, numbers[0] || 4, numbers[1] || 1);
if (MODE === 'faults') faults(args.filter(a => a !== 'faults').join(' '));
if (MODE === 'pictures') {
  if (numbers.length) pictures(ROM, numbers[0], numbers[1] || 6000);
  else pictureFights(ROM);
}

function pictureFights(rom, quiet = false) {
  // Seed 1 exercises long stretches of combat. Seed 2 reaches the door.
  const runs = [1, 2].map(seed => pictures(rom, seed, 5000, quiet));
  if (!runs.some(run => run.dead && run.lavaSteps)) throw Error('the picture suite did not cover sinking into lava');
  if (!quiet) console.log(runs.reduce((n, run) => n + run.pictures, 0) + ' pictures equal');
}

// ---- with pictures: what must be on the screen, from the source pictures (as player/test/olmec-art.js does it) and from what the reference changed
function pictures(rom, seed, limit, quiet = false) {
  const { source } = require('../../compiler/art-images'), { background } = require('../../compiler/tiles-mines'), { areaBackground } = require('../../compiler/art-area'), { areas } = require('../../compiler/art-area-config');
  const { encodePng } = require('../../tools/png'), art = 'build/art/olmec/', PACK = dir + '/pack/', pal = fs.readFileSync(art + 'pal.bin'), hud = fs.readFileSync(art + 'hud.bin'), src = source('build/orig');
  const jewelRow = JSON.parse(fs.readFileSync(art + 'sprites.json')).sOlmecJewel.palette;
  const jewelInks = [...pal.subarray(16 + 4 * jewelRow + 1, 16 + 4 * (jewelRow + 1))];
  const layout = JSON.parse(fs.readFileSync(PACK + 'overlay-layout.json')), bodies = layout.frames.slice(0, 4).map(f => fs.readFileSync(PACK + f.referenceFile));   // olmec-art.js checks these against the source pictures
  const cells = areaBackground(src, background(src), areas.olmec).looks.map(l => l && Uint8Array.from(l.p, p => pal[p ? l.pal * 4 + p : 0]));
  const WIDE = COLS * 16, HIGH = ROWS * 16, linear = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, rgb = Array.from(createNes.PALETTE, v => [v >> 16 & 255, v >> 8 & 255, v & 255]);
  const oklab = c => {                                   // Ottosson's OKLab, as in player/test/olmec-art.js
    const l = c.map(linear), k = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]].map(m => Math.cbrt(m[0] * l[0] + m[1] * l[1] + m[2] * l[2]));
    return [[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]].map(m => m[0] * k[0] + m[1] * k[1] + m[2] * k[2]);
  };
  const far = (c, n) => { const p = oklab(c), q = oklab(rgb[n]); return (p[0] - q[0]) ** 2 + 1.5 * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); }, near = (c, of) => of.reduce((a, n) => far(c, n) < far(c, a) ? n : a);
  const picture = (name, i = 0) => { const im = src.sprite(name, i); return { w: im.w, h: im.h, at: (x, y) => { const k = (y * im.w + x) * 4; return im.data[k + 3] < 128 ? null : [...im.data.subarray(k, k + 3)]; } }; };
  const body = picture('sOlmec'), jewel = new Uint8Array(80), ballOf = [0, 1].map(i => { const im = picture('sYellowBall', i), out = new Uint8Array(256); for (let k = 0; k < 256; k++) if (im.at(k & 15, k >> 4)) out[k] = 0x38; return out; });      // one yellow in the original; the art took its light colour
  // The jewel, as in olmec-art.js: each red has one pattern of 2 x 2 pixels, r = red, p = pale, the rest shows his body.
  const GEM = { '400000': 'r...', '800000': 'r..r', c00000: '.rrr', ff4040: 'rrrr', ff8080: 'prrp', ffc0c0: 'pppp' };
  if (jewelInks[0] !== 0x16 || jewelInks[2] !== 0x38) throw Error('the inks of the jewel have changed');
  for (let k = 0; k < 80; k++) { const x = 28 + k % 8, y = 11 + (k >> 3), c = body.at(x, y), gem = c && GEM[Buffer.from(c).toString('hex')]?.[(y & 1) * 2 + (x & 1)]; if (gem === 'r' || gem === 'p') jewel[k] = gem === 'r' ? 0x16 : 0x38; }
  const room = new Uint8Array(WIDE * HIGH), want = new Uint8Array(61440), paint = (c, r, look) => { for (let y = 0; y < 16; y++) room.set(cells[look].subarray(y * 16, y * 16 + 16), (r * 16 + y) * WIDE + c * 16); };
  const fight = createFight(seed), lookNow = fight.w.look.slice(); for (let i = 0; i < CELLS; i++) paint(i % COLS, i / COLS | 0, lookNow[i]);
  const st = { pictures: 0, him: 0, jewel: 0, balls: 0, waitingSeen: 0, waited: 0, most: 0, cells: 0, slow: 0, longest: 0, refused: 0, lavaSteps: 0 }, slow = []; let box, on = false, due = [], stage = [], ballsNext = [], balls = [], last, sum = { n: 0, c: 0, max: 0, over: 0 }, t0 = 0, waitFrom = 0, half = 0; let busy = 0; const loads = [], halves = [0, 0];
  const round = (n, i) => { const v = box.read(at[n + 'L'] + i) | box.read(at[n + 'H'] + i) << 8, f = box.read(at[n + 'F'] + i); return v + (f > 128 || f === 128 && v & 1 ? 1 : 0); };   // round() of the original: a half goes to the even number
  const word = a => box.word(sym[a]), settle = () => { for (const e of stage) { paint(e.c, e.r, e.look); lookNow[e.r * COLS + e.c] = e.look; } stage = []; };
  for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) { const a = (y >= 8 && y < 16 && x >= 32 && x < 112 ? 'NES ENGINE'.charCodeAt(x - 32 >> 3) : 32) * 16 + (y & 7), p = hud[a] >> 7 - (x & 7) & 1 | (hud[a + 8] >> 7 - (x & 7) & 1) << 1; want[y * 256 + x] = y < 24 && x >= 8 ? pal[p] : pal[0]; }
  function compare() {
    if (!on) return; const cx = word('DISPX'), cy = word('DISPY'), bx = word('OF_SHOWX'), by = word('OF_SHOWY'), id = word('OF_SHOWPIC'), here = by < HIGH;
    const ex = bx & ~1, left = ex >> 3 << 3, right = left + (ex & 7 ? 72 : 64), up = by >> 3 << 3, down = up + Math.min(by & 7 ? 72 : 64, id > 3 ? (id - 3) * 8 : 72), b = bodies[Math.min(3, id)];
    for (let y = 24; y < 231; y++) {
      const wy = cy + y - 24, row = y * 256; for (let x = 8; x < 256; x++) want[row + x] = cx + x < WIDE && wy < HIGH ? room[wy * WIDE + cx + x] : pal[0];
      if (here && wy >= up && wy < down) for (let wx = Math.max(left, cx + 8); wx < Math.min(right, cx + 256, WIDE); wx++) { const px = wx - ex, py = wy - by; want[row + wx - cx] = px >= 0 && px < 64 && py >= 0 && py < 64 ? b[py * 64 + px] : pal[0]; }
    }
    const sprites = [], add = (x, y, h, at_) => { x -= cx; y -= cy - 24; if (x >= 0 && x < 256 && y >= 24 && y <= 215) sprites.push([x, y, h, at_]); };
    if (here && (id === 2 || id === 3 || id > 3 && by + 21 <= 768)) { st.jewel++; add(ex + 28, by + 11, 10, (x, y) => jewel[y * 8 + x]); }
    for (const [x, y, p] of balls) for (const half of [0, 8]) add(x - 8 + half, y - (p ? 7 : 6), 16, (u, v) => { const k = v + (p ? 1 : 2); return k < 16 ? ballOf[p][k * 16 + u + half] : 0; });
    st.balls += balls.length; const line = new Uint8Array(256), done = new Uint8Array(61440);                      // 8 on a line, the first in front
    for (const [x, y, h, at_] of sprites) for (let v = 0; v < 16; v++) { if (y + v > 239 || line[y + v]++ >= 8) continue; for (let u = 0; u < 8; u++) { const c = v < h ? at_(u, v) : 0, k = (y + v) * 256 + x + u; if (c && x + u >= 8 && x + u < 256 && y + v < 231 && !done[k]) { want[k] = c; done[k] = 1; } } }
    const screen = box.n.screen; let bad = 0, first, waiting = false;
    for (let i = 0; i < 61440; i++) if (screen[i] !== want[i]) {
      const wx = cx + (i & 255), wy = cy + (i >> 8) - 24, e = due.find(q => q.c === wx >> 4 && q.r === wy >> 4);      // a cell that waits for its turn may already look new where the view or he uncovered it
      if (e && cells[e.look][(wy & 15) * 16 + (wx & 15)] === screen[i]) { waiting = true; continue; } bad++; first ??= { x: i & 255, y: i >> 8, want: want[i], got: screen[i] };
    }
    st.waitingSeen += waiting; st.pictures++; if (here && bx + 64 > cx + 8 && bx < cx + 256 && by + 64 > cy && by < cy + 207) st.him++;
    if (bad) { const save = Buffer.alloc(516 * 240 * 4, 255); for (let y = 0; y < 240; y++) for (let x = 0; x < 256; x++) { save.set(rgb[screen[y * 256 + x]], (y * 516 + x) * 4); save.set(rgb[want[y * 256 + x]], (y * 516 + x + 260) * 4); } fs.writeFileSync(path.join(dir, 'mismatch.png'), encodePng({ w: 516, h: 240, data: save })); throw new Wrong('picture ' + JSON.stringify({ picture: st.pictures, step: fight.t - 1, cx, cy, bx, by, id, bad, first, due: due.length, balls })); }
  }
  box = new Console(rom, { slow: true, nes: { onVblank: compare, watch: ['OLMEC-CELL-DONE', 'SEND_COMMIT', 'PUT_DIRTY', 'BG_NMI', 'SEND_STAGE', 'OF_NMI'].map(k => sym[k]), onExec(pc) {
    if (pc === sym['OLMEC-CELL-DONE']) {
      const e = due.shift(), head = box.read(at.OLLHEAD);
      const next = [box.read(at.OLLC + head), box.read(at.OLLR + head), box.read(at.OLLL + head)];
      if (!e || next.join() !== [e.c, e.r, e.queuedLook].join()) {
        throw new Wrong(`step ${fight.t - 1}: drawn cell ${next}, reference ${e ? [e.c, e.r, e.queuedLook] : 'none'}`);
      }
      stage.push(e);
      st.cells++;
      st.waited = Math.max(st.waited, fight.t - 1 - e.since);
    }
    if (pc === sym.SEND_COMMIT) { const n = box.read(at.OLBALLS); ballsNext = Array.from({ length: n }, (_, i) => [round('OLBX', i), round('OLBY', i), box.read(at.OLTURN) >> 1 & 1]); }
    if ((pc === sym.SEND_STAGE || pc === sym.SEND_COMMIT) && on) { waitFrom = box.n.cycles; const c = Math.round(waitFrom - t0); if (c > halves[half]) halves[half] = c; half ^= 1; busy += c; } if (pc === sym.OF_NMI && waitFrom) { waitFrom = 0; t0 = box.n.cycles; }
    if (pc === sym.PUT_DIRTY) settle(); if (pc === sym.BG_NMI) { settle(); balls = ballsNext; }
  } } });
  const player = createPlayer(box, fight, false), clamp = (v, m) => Math.max(0, Math.min(m, v)); player.draws = true; player.begin(); let left = 40;
  const view = () => { box.set(sym.OF_CX, clamp(fight.w.displayX, 416)); box.set(sym.OF_CY, clamp(fight.w.displayY, 673)); };
  view(); box.set(sym.TARGETX, box.word(sym.OF_CX)); box.set(sym.TARGETY, box.word(sym.OF_CY)); for (const [a, b] of [['CAMX', 'OF_CX'], ['CAMY', 'OF_CY']]) box.set(sym[a], box.word(sym[b])); box.go(2); box.set(sym.OF_DRAW, 1);
  while (fight.t < limit && left) {
    const log = fight.step();
    // The fixture imports other terrain changes for collision. Its renderer draws Olmec's edits.
    for (const name of ['stepped', 'crashed']) for (const [i, k] of log[name].changes) {
      const keep = k === KIND.border && log.step.doorSupport !== KIND.empty;
      const look = keep ? due.findLast(q => q.r * COLS + q.c === i)?.look ?? lookNow[i]
        : k === KIND.exit ? looks.sExit : k === KIND.border ? looks.sTemple : behind(i);
      due.push({ c: i % COLS, r: i / COLS | 0, look, queuedLook: keep ? 255 : look, since: fight.t - 1 });
    }
    st.most = Math.max(st.most, due.length); const asleep = !!box.read(at.OLFLAGS) && box.read(at.OLFLAGS) & 1; if (!fight.w.asleep) view(); t0 = box.n.cycles; busy = 0; half = 0; const f0 = word('TICKS'); player.step(log); on = true;
    const vx = fight.w.viewX + Math.min(32, fight.w.viewX);      // asleep: the original moves the view in his step and draws after it; the reference's displayX is that of the step before
    if (asleep && fight.w.asleep && (box.word(sym.OF_CX) !== vx || box.word(sym.OF_CY) !== 424)) throw new Wrong(`step ${fight.t - 1}: view ${box.word(sym.OF_CX)},${box.word(sym.OF_CY)}, reference ${vx},424`);
    sum.n++; sum.c += busy; if (busy > sum.max) { sum.max = busy; sum.at = fight.t - 1; } sum.over += busy > 59560; loads.push(Math.round(busy));
    const o = log.stepped.him, rows = o ? 96 - (o.y >> 3) : 0, sinks = o && o.state === 4 && o.y + 64 > 768, shown = !o || sinks && rows <= 0 ? null : [o.x, o.y, sinks && rows <= 8 ? 3 + rows : o.pic];
    if (shown ? [word('OF_X'), word('OF_Y'), word('OLMEC_PIC')].join() !== shown.join() : word('OF_Y') < HIGH) throw new Wrong(`step ${fight.t - 1}: he is drawn at ${word('OF_X')},${word('OF_Y')}, picture ${word('OLMEC_PIC')}, the reference has ${shown}`);
    if (sinks && rows > 0 && rows <= 8) st.lavaSteps++;
    if (!word('OF_RESULT')) st.refused++; const d = word('TICKS') - f0 & 65535; if (d > 2) { st.slow++; st.longest = Math.max(st.longest, d); if (slow.length < 5) slow.push(fight.t - 1); }
    if (fight.w.olmecDead) left--;
  }
  if (!quiet) console.log(JSON.stringify({ seed, steps: fight.t, dead: !!fight.w.olmecDead, ...st, firstSlow: slow, work: { mean: Math.round(sum.c / sum.n), max: Math.round(sum.max), at: sum.at, over59560: sum.over, tenth: loads.sort((a, b) => a - b)[loads.length * 0.9 | 0], hundredth: loads[loads.length * 0.99 | 0], thousandth: loads[loads.length * 0.999 | 0], tooLongWithMore: Object.fromEntries([15000, 20000, 25000, 30000, 35000].map(n => [n, loads.filter(c => c + 5260 + n > 59560).length])), firstHalf: halves[0], secondHalf: halves[1] } }));
  return { ...st, dead: !!fight.w.olmecDead };
}

// ---- faults planted in forth/forth/olmec.fth: the bank is built again with each, and the fights must find it. The first ones are those of reference/area-faults.js.
function faults(part) {
  const { spawnSync } = require('child_process'), text = fs.readFileSync('forth/forth/olmec.fth', 'utf8'), tmp = path.join(dir, 'fault'), F = 'forth/forth/'; fs.mkdirSync(tmp, { recursive: true });
  // Replant the obsolete limits at the current allocation request.
  const birth = '  ldy WHO\n  lda OLKINDS,y';
  const list = [
    ['the door 1 cell higher', '  lda #34\n  sta CR', '  lda #33\n  sta CR'],
    ['weak speeds stay', '  cmp #231\n  bcs zero', '  cmp #255\n  bcs zero'],
    ['the speed in the lava is too weak', '  cmp #26\n  bcs moves', '  cmp #27\n  bcs moves'],
    ['the hero on him stays behind', '  jsr OLHX\n  jmp both', '  jmp both'],
    ['stops for no wall behind the hero', '  jsr OLWALL\n  beq goes\n  rts', '  jsr OLWALL\n  jmp goes\n  rts'],
    ['the hero does not go down with him', '  jsr OLHY\n  jmp down\nunder', '  jmp down\nunder'],
    ['presses him into the floor', '  beq pressed\n  rts', '  jmp pressed\n  rts'],
    ['a jump under him goes on', '  bcs rises\n  lda #10', '  jmp rises\n  lda #10'],
    ['carries by whole pixels', 'keep: lda T0', 'keep: lda #0'],
    ['no slam at the ceiling', '  lda #$F0\n  jsr OLSLAMIT\n', ''],
    ['the view a pixel a step', '  adc #2\n  sta OLVIEW', '  adc #1\n  sta OLVIEW'],
    ['starts 1 step late', 'there: lda #100', 'there: lda #101'],
    ['the hawkman wakes at the second crack', '  cmp #1\n  bne r1', '  cmp #2\n  bne r1'],
    ['cavemen rise 1 step late', '  ldy #20\n  jsr OLNEXTS', '  ldy #21\n  jsr OLNEXTS'],
    ['the hero is free 1 step late', '  lda #50\n  sta OLWAIT', '  lda #51\n  sta OLWAIT'],
    ['jumps at 5', '  lda #$FC\n  sta OLVY+1\n  rts\nleaves', '  lda #$FB\n  sta OLVY+1\n  rts\nleaves'],
    ['rests 40 to 99', '  lda #61\n  jsr OLROLLN', '  lda #60\n  jsr OLROLLN'],
    ['sways up to 3', 'fast: cmp #2', 'fast: cmp #3'],
    ['comes down within 33', '  lda GX\n  cmp #64\n  bcs no', '  lda GX\n  cmp #66\n  bcs no'],
    ['comes down at any speed', 'or more\n  bpl down', 'or more\n  jmp down'],
    ['waits 19 above', '  lda #20\n  sta OLCOUNT', '  lda #19\n  sta OLCOUNT'],
    ['comes down at 4', '  sta OLSLAMMED\n  lda #5', '  sta OLSLAMMED\n  lda #4'],
    ['always makes balls', '  jsr OLROLL2\n  bcc rest', '  jsr OLROLL2'],
    ['two balls', '  jsr OLTHROW\n  jsr OLTHROW\n  jsr OLTHROW', '  jsr OLTHROW\n  jsr OLTHROW'],
    ['the slam is a cell too wide', '  adc #58\n', '  adc #62\n'],
    ['the slam goes 2 deep', '  adc #7\n  pha', '  adc #16\n  pha'],
    ['sinks at twice the speed', '  lda #26\n  sta OLVY', '  lda #52\n  sta OLVY'],
    ['dead 2 pixels early', 'dry: lda #$FE', 'dry: lda #0'],
    ['no kill', '  ora #$10', '  ora #0'],
    ['the cell under the door breaks', '  lda #OLK_BORDER\n  jsr OLKIND\n', ''],
    ['a crushed hero does not free him', '  ora #2\n  sta OLFLAGS', '  ora #0\n  sta OLFLAGS'],
    ['ball: pulled by 0.2', '  adc #38\n', '  adc #51\n'],
    ['ball: five kinds alike', '  bcs five', '  jmp five'],
    ['ball: a frog for a fire frog', '  ldy WHO\n  lda OLKINDS,y', '  lda WHO\n  eor #1\n  tay\n  lda OLKINDS,y'],
    ['ball: turns inside of him', '  jsr OLINSIDE\n  bcs flies', '  jsr OLINSIDE'],
    ['ball: only 21 creatures are enough', birth, `
  lda #0
  sta T0
  ldy OLOCOUNT
  beq room
awake: ldx OLORDER-1,y
  lda OFL,x
  lsr a
  bcc counted
  inc T0
counted: dey
  bne awake
  lda T0
  cmp #21
  bcc room
  jmp next
room:\n` + birth],
    ['ball: one slot fewer', birth, `
  ldy #63
  ldx #0
slot: lda OTYPE,y
  bne used
  inx
  cpx #2
  bcs room
used: dey
  bpl slot
  jmp next
room:\n` + birth],
    // of the NES alone
    ['his body: the second column 15 further', '  lda H_BLOCKS,y\n  adc #16', '  lda H_BLOCKS,y\n  adc #15'],
    ['the index: 15 of his off the grid', '  adc #16\n  sta OFFGRID_COUNT', '  adc #15\n  sta OFFGRID_COUNT'],
    ['the index: his bits one too far', '  sta OFFGRID_BITS+2,y', '  sta OFFGRID_BITS+1,y'],
    ['the look ahead is 2 pixels too narrow', '  adc #61\n  sta QW', '  adc #59\n  sta QW'],
    ['the caller\'s data stack is lost', '  pla\n  sta OLSP', '  pla'],
    ['a wrong sound for the balls', '  lda #48\n  jmp OLSOUND', '  lda #47\n  jmp OLSOUND'],
    ['shakes for 4 steps', '  lda #5\n  jsr OLSHAKES', '  lda #4\n  jsr OLSHAKES'],
    ['gold is not told', '  ldy #2\n  jsr OLFAR\n', '  ldy #2\n'],
    ['the other wall behind', '  lda OLBEHIND,y', '  tya\n  eor #1\n  tay\n  lda OLBEHIND,y'],
    // only the pictures can find these
    ['picture: a row too many above the lava', '  bcs shows\n  adc #3', '  bcs shows\n  adc #4', 1],
    ['picture: the jewel too late', '  cpy #2\n  bcc new', '  cpy #3\n  bcc new', 1],
    ['picture: a new one is not told', '  sta OLSEEN+4\n  beq old', '  sta OLSEEN+4\n  jmp old', 1],
    ['picture: a ball in the wrong half of its turn', '  lda OLTURN\n  lsr a', '  lda OLTURN\n  nop', 1],
    ['picture: broken cells are drawn in the wrong order', '  dec OLLCOUNT\n', '  dec OLLCOUNT\n  inc OLLHEAD\n', 1],
  ].filter(q => q[0].includes(part));
  let missed = 0;
  for (const [name, a, b, seen] of list) {
    const n = text.split(a).length - 1; if (n !== 1) { console.log(`NOT PLANTED: ${name}: the text is there ${n} times`); missed++; continue; }
    fs.writeFileSync(tmp + '/olmec.fth', text.replace(a, () => b));
    const run = argv => { const r = spawnSync('node', argv, { encoding: 'utf8' }); if (r.status) throw Error(r.stdout + r.stderr); };
    run(['forth/tools/cross.js', '--release', '--bank', dir + '/olmec-tables.fth', '--bank', tmp + '/olmec.fth', 'forth/vm/6502.hex', dir + '/vm.bin', tmp + '/olmec.img', ...['core', 'lang', 'engine', 'collide', 'objects'].map(k => F + k + '.fth'), dir + '/hero-names.fth', dir + '/olmec-names.fth', dir + '/olmec-tables.fth', tmp + '/olmec.fth', dir + '/olmec-main.fth']);
    run(['compiler/olmec-logic.js', 'pack', tmp + '/olmec.bank', tmp + '/olmec.sym', tmp + '/olmec-88.bin']);
    const rom = Buffer.from(ROM); fs.readFileSync(tmp + '/olmec-88.bin').copy(rom, 16 + 88 * 8192);
    let found; try { if (seen) pictureFights(rom, true); else for (const seed of [1, 1000, 1001, 1002, 2, 3, 1003, 1004, 1005, 4, 5, 6]) fights(rom, 1, seed, 5000, true); } catch (e) { if (!(e instanceof Wrong) && !/no answer/.test(e.message)) throw e; found = e.message; }
    console.log(found ? `found: ${name}: ${found.slice(0, 160)}` : `MISSED: ${name}`); missed += !found;
  }
  console.log(`${list.length} faults, ${missed} missed`); if (missed) process.exitCode = 1;
}
