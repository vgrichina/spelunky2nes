#!/usr/bin/env node
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The 6502 hero of levels 5-16 (sh forth/hero.sh --later) beside reference/hero.js: in rooms of water, lava, ice, thin ice, vines, trees,
// branches, leaves and springs, and in levels of the generator.
//   node player/test/hero-later.js [rooms] [first seed]      also prints what a step costs
'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), createNes = require('../nes'), H = require('../../reference/hero');
const { createMap, extraOf, SOLID } = require('../../reference/hero-map'), { generate } = require('../../reference/gen');
const { kinds, KIND, kindFlags, kindLiquid } = require('../../compiler/kinds'), { LOW, cellFlags } = require('../../compiler/hero-later'), { thickness, wear, melt, sink, broken, iceBlock } = require('../../reference/area-ice');
const dir = path.resolve(__dirname, '../../build/hero-later'), rom = fs.readFileSync(path.join(dir, 'hero.nes'));
const sym = Object.fromEntries(fs.readFileSync(path.join(dir, 'hero.sym'), 'utf8').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const [rooms = 200, seed0 = 1] = process.argv.slice(2).map(Number), { A, B, UP, DOWN, LEFT, RIGHT } = H.PAD;
const extra = kinds.map(k => extraOf(k.object) | (kindLiquid[k.id] === 1 ? 1 : 0));

const RAM = { HL_OPEN: 0x7F7A, ASWIM: 0x7F39 }, addr = n => RAM[n] ?? sym[n] ?? (() => { throw Error('no ' + n); })();
const fields = { x: 'H_X', y: 'H_Y', vx: 'H_VX', vy: 'H_VY', ax: 'H_AX', ay: 'H_AY', state: 'H_STATE', previousState: 'H_PREVSTATE', facing: 'H_FACE', half: 'H_HALF', top: 'H_TOP',
  limit: 'H_LIMIT', gravity: 'H_GRAV', jumpTime: 'H_JTIME', released: 'H_RELEASED', ladderTimer: 'H_LADDER', hangCount: 'H_HANG', runHeld: 'H_RUNHELD', leftHeld: 'H_LEFTHELD', rightHeld: 'H_RIGHTHELD',
  pad: 'H_PAD', time: 'H_TIME', hp: 'H_HP', stunTimer: 'H_STIMER', stunned: 'H_STUN', dead: 'H_DEAD', bounced: 'H_BOUNCED', fallTimer: 'H_FALL', wallHurt: 'H_WALLHURT', pushTimer: 'H_PUSH',
  duckFrames: 'H_DUCKFRAMES', invincible: 'H_INVINCIBLE', lying: 'H_LYING', swimming: 'ASWIM' }, bytes = new Set(['H_LYING', 'ASWIM']);
const gearKeys = ['springShoes', 'gloves', 'spikeShoes', 'capePickup', 'jetpack', 'paraPickup'], gearBits = e => gearKeys.reduce((b, k, i) => b | (e[k] ? 1 << i : 0), 0);
const flight = h => (h.capeOpen ? 1 : 0) | (h.parachuteOpen ? 2 : 0) | (h.gearJumped ? 4 : 0);

let stepEnd = 0, began = 0, cost = 0;
for (let pc = sym['H_TEST-DO']; pc < sym.MAIN - 2; pc++) { const a = 16 + 3 * 8192 + pc - 0xE000; if (rom[a] === 0x20 && (rom[a + 1] | rom[a + 2] << 8) === sym['HERO-STEP']) stepEnd = pc + 3; }
if (!stepEnd) throw Error('no end of the step');
// PROFILE=1: where the dearest step of each sort spent its cycles, by word
const codes = process.env.PROFILE ? Object.entries(sym).filter(([k, a]) => a >= 0x8000 && a < 0xC000).sort((a, b) => a[1] - b[1]) : [], starts = new Map(codes.map(([k, a]) => [a, k]));
let parts = {}, last = null, since = 0; const nameOf = pc => { let lo = 0, hi = codes.length; while (hi - lo > 1) { const m = lo + hi >> 1; if (codes[m][1] <= pc) lo = m; else hi = m; } return codes[lo][0]; };
const all = codes.length ? Array.from({ length: 0x4000 }, (_, i) => 0x8000 + i) : [];
const n = createNes(rom, { fast: true, watch: [sym['HERO-STEP'], stepEnd, ...all], onExec(pc) {
  if (pc === stepEnd) { cost = Math.round(n.cycles - began); return; }
  if (pc === sym['HERO-STEP']) { began = n.cycles; parts = {}; last = null; }
  if (all.length) { const k = nameOf(pc); if (last) parts[last] = (parts[last] || 0) + n.cycles - since; last = k; since = n.cycles; }
} });
for (let i = 0; i < 9; i++) n.frame();
const at = a => a >= 0x6000 ? [n.prgRam, a - 0x6000] : [n.ram, a], read = a => { const [m, i] = at(a); return m[i]; }, write = (a, v) => { const [m, i] = at(a); m[i] = v; };
const get = name => { const a = addr(name), v = read(a) | (bytes.has(name) ? 0 : read(a + 1) << 8); return v & 0x8000 ? v - 65536 : v; }, set = (name, v) => { write(addr(name), v & 255); if (!bytes.has(name)) write(addr(name) + 1, v >> 8 & 255); };
function command(op, arg = 0, coef = 0) {
  set('H_TEST_ARG', arg); set('H_TEST_COEF', coef); const done = get('H_TEST_DONE'); write(sym.H_TEST_COMMAND, op);
  for (let i = 0; get('H_TEST_DONE') === done || read(sym.H_TEST_COMMAND); i++) { n.instruction(); if (i > 400000) throw Error('no answer to ' + op); }
}

Error.stackTraceLimit = 3; const lifts = [], root = Math.sqrt; Math.sqrt = v => { const s = new Error().stack.split('\n')[2]; if (/lifted/.test(s)) lifts.push(Math.round(v)); return root(v); };   // the second try of lifted() alone takes a root
if (process.env.PLATFORMS) {
  const cols = 42, rows = 38, col = 12, row = 10, floor = row + 3;
  const tile = row * cols + col, top = row * 16, left = col * 16;
  const bytesAt = (name, offset) => read(addr(name) + offset) | read(addr(name) + offset + 1) << 8;
  let count = 0, worst = 0;
  for (const type of ['darkFall', 'iceBlock']) for (const withFloor of [false, true]) {
    const platform = type === 'darkFall', label = type + (withFloor ? ' with floor' : ' over open space');
    const kind = new Uint8Array(cols * rows);
    kind[tile] = platform ? KIND.darkFall : KIND.ice;
    if (withFloor) kind.fill(KIND.brick, floor * cols + col - 3, floor * cols + col + 6);
    const m = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]));
    m.open = true;
    m.low = new Uint8Array(kind.length);
    if (platform) m.low[tile] = 9;
    const hero = H.createHero(platform ? left + 8 : left - 16, platform ? top - 8 : floor * 16 - 8);
    const w = {
      hero, kind, cols, rows, map: m, thin: [], falls: [], objects: [], viewX: 0, viewY: 0,
      spawn(name, x, y) {
        const o = { type: name, x, y, w: 16, h: platform ? 9 : 16, vy: 0, movable: !platform };
        this.objects.push(o);
        return o;
      },
      remove(o) { o.dead = true; },
      setKind(c, r, k) {
        const i = r * cols + c;
        kind[i] = k;
        m.cellFlags[i] = kindFlags[k];
        m.low[i] = 0;
      }
    };
    n.prgRam.set(kind);
    write(addr('COLS'), cols); write(addr('ROWS'), rows); write(RAM.HL_OPEN, 1); write(0x7FDC, 0);
    set('H_TEST_X', hero.x); set('H_TEST_Y', hero.y); command(1);
    if (!platform) {
      set('H_TEST_X', col); set('H_TEST_Y', row);
      write(sym.QCOUNT, 32); command(7);
      assert.equal(n.prgRam[tile], KIND.ice, 'keep the ice when the cell queue is full');
      assert.equal(read(sym.H_BLOCKCOUNT), 0, 'keep the slot list when the cell queue is full');
      write(sym.QCOUNT, 0); command(7);
      w.setKind(col, row, KIND.empty);
      m.blocks.push(w.spawn(type, left, top));
      command(7);
      assert.equal(read(sym.H_BLOCKCOUNT), 1, 'release the same cell twice');
      write(sym.QCOUNT, 0);
    }
    let seen = false;
    for (let t = 1; t <= 72; t++) {
      const o = w.objects.find(o => !o.dead);
      if (o) {
        w.viewY = Math.max(0, o.y - 120);
        if (platform) sink(o, w); else iceBlock(o, w);
      }
      set('LOGICY', w.viewY);
      const pad = !platform && withFloor && t >= 24 && t <= 35 ? RIGHT : 0;
      H.step(hero, m, pad, {});
      if (platform) {
        wear(w);
        for (const o of w.objects) if (!o.dead) broken(o, w);
      }
      command(2, pad);
      count++;
      worst = Math.max(cost, worst);
      const state = label + ', step ' + t;
      const alive = w.objects.filter(o => !o.dead);
      assert.equal(n.prgRam[tile], w.kind[tile], state + ', tile');
      assert.equal(read(sym.H_BLOCKCOUNT), alive.length, state + ', moving blocks');
      for (let i = 0; i < alive.length; i++) {
        assert.equal(bytesAt('H_BLOCKS', 4 * i), alive[i].x, state + ', block x');
        assert.equal(bytesAt('H_BLOCKS', 4 * i + 2), alive[i].y, state + ', block y');
      }
      assert.equal(get('H_X'), hero.x, state + ', rider x');
      assert.equal(get('H_Y'), hero.y, state + ', rider y');
      seen ||= alive.length > 0;
      write(sym.QCOUNT, 0);
    }
    assert.ok(seen, label + ': no block moved');
    assert.equal(w.objects.some(o => !o.dead), !platform && withFloor, label + ': resting or removed');
    if (!platform && withFloor) assert.ok(w.objects[0].x > left, label + ': no push');
  }
  console.log('PASS 4 platform and ice block rooms, ' + count + ' steps, worst ' + worst + ' cycles');
  process.exit(0);
}

let seed = seed0; const roll = m => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % m; }, pick = a => a[roll(a.length)];
function level(kind, cols, rows, open) { // kinds -> his map in the reference
  const map = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]), Uint8Array.from(kind, k => extra[k])), web = [];
  map.low = new Uint8Array(kind.length); map.open = open;
  kind.forEach((k, i) => {
    if (LOW.has(kinds[k].object)) { map.low[i] = 9; if (k === KIND.thinIce && web.length < 12 && roll(2)) { const left = roll(2) ? 1 + roll(60) : pick([10, 11, 20, 21, 30, 31]); web.push([i % cols, i / cols | 0, left]); map.low[i] = thickness(left); } }
    if (k === KIND.pushBlock) { map.cellFlags[i] = 0; map.blocks.push({ x: i % cols * 16, y: (i / cols | 0) * 16, w: 16, h: 16, movable: true }); }
  });
  return { kind, map, web, cols, rows };
}
const near = { jungle: ['water', 'water', 'waterTop', 'brickWet', 'vine', 'vine', 'tree', 'treeBranch', 'leaves', 'leavesRight'], ice: ['ice', 'ice', 'thinIce', 'thinIce', 'darkFall', 'springTrap', 'brick'],
  steps: ['pushBlock', 'pushBlock', 'thinIce', 'brick', 'empty', 'empty'],
  thin: ['thinIce', 'thinIce', 'thinIce', 'pushBlock', 'pushBlock', 'darkFall', 'vine'],
  temple: ['lava', 'lavaTop', 'brick', 'ladder', 'ladderTop'], all: ['water', 'waterTop', 'lava', 'vine', 'tree', 'treeBranch', 'leaves', 'ice', 'thinIce', 'darkFall', 'springTrap', 'ladder', 'ladderTop', 'web', 'pushBlock', 'brick', 'spikes'] };
function room() { // a random one: bodies of one kind, and single cells
  const cols = 42, rows = pick([34, 38, 42]), kind = new Uint8Array(cols * rows), names = near[pick(Object.keys(near))], open = !roll(3);
  const box = (c, r, w, h, k) => { for (let y = r; y < Math.min(rows - 1, r + h); y++) for (let x = c; x < Math.min(cols - 1, c + w); x++) kind[y * cols + x] = k; };
  for (let i = 0; i < 40; i++) box(1 + roll(cols - 2), 1 + roll(rows - 2), 1 + roll(9), 1 + roll(roll(2) ? 2 : 7), roll(4) ? KIND[pick(names)] : roll(2) ? KIND.brick : KIND.empty);
  let blocks = 0; for (let i = 0; i < kind.length; i++) { const c = i % cols, r = i / cols | 0; if (!c || !r || c === cols - 1 || r === rows - 1 && !open) kind[i] = KIND.border; if (kind[i] === KIND.pushBlock && ++blocks > 20) kind[i] = 0; }
  return { ...level(kind, cols, rows, open), body: !roll(4) && !open };   // Olmec has a floor; with his 16 and 16 more nothing could come loose
}
function made() { // of the generator: 5 to 15
  const number = 5 + roll(11), g = generate(1 + roll(1e6), number);
  return { ...level(Uint8Array.from(g.kind), g.cols, g.rows, number > 8 && number < 13), number };
}
const seen = {}, see = k => { seen[k] = (seen[k] || 0) + 1; }, costs = {}; let steps = 0;
const measure = (k, c, where) => { const p = costs[k] ??= { n: 0, sum: 0, max: 0 }; p.n++; p.sum += c; if (c > p.max) { p.max = c; p.where = where(); p.parts = parts; } };
function run(l, name) {
  const { map, kind, cols, rows } = l, free = []; kind.forEach((k, i) => { const r = i / cols | 0; if (r > 0 && r < rows - 1 && !(map.cellFlags[i] & SOLID) && !map.blocks.some(b => b.x === i % cols * 16 && b.y === r * 16)) free.push(i); });
  if (!free.length) return;
  const special = free.filter(i => [i, i - 1, i + 1, i - cols, i + cols].some(j => cellFlags[kind[j]] & (2 | 16 | 64 | 128) || kind[j] === KIND.pushBlock));
  for (let part = 0; part < 6; part++) {
    const l2 = map.clone(), i = pick(special.length && roll(5) ? special : free), high = (i / cols | 0) * 16 + 8, up = roll(3) ? 0 : roll(16), wish = i % cols * 16 + (roll(3) ? 6 + roll(5) : roll(16)), inWall = map.hit(wish - 5, high - up - 8, 10, 16), x = inWall ? i % cols * 16 + 8 : wish, y = inWall ? high : high - up,   // not inside a wall
       e = {}, m = l2;
    for (const k of gearKeys) if (!roll(6)) e[k] = true;
    n.prgRam.set(kind, 0); write(addr('COLS'), cols); write(addr('ROWS'), rows); write(RAM.HL_OPEN, +!!map.open); write(RAM.ASWIM, 0);
    set('H_TEST_X', x); set('H_TEST_Y', y); command(1); command(6, gearBits(e));
    for (let j = 0; j < 32; j++) write(sym.BFALL + j, 0);
    l.web.forEach((w, j) => w.forEach((v, q) => write(sym.H_WEBREC + 3 * j + q, v))); write(sym.H_WEBCOUNT, 3 * l.web.length);
    if (roll(2)) m.blocks.forEach((b, j) => { b.y += roll(roll(2) ? 7 : 16); write(sym.H_BLOCKS + 4 * j + 2, b.y & 255); write(sym.H_BLOCKS + 4 * j + 3, b.y >> 8); });   // off the grid, as falling ones are
    const loose = m.blocks.length, put = (j, bx, by) => [bx, by].forEach((v, k) => { write(sym.H_BLOCKS + 4 * j + 2 * k, v & 255); write(sym.H_BLOCKS + 4 * j + 2 * k + 1, v >> 8 & 255); });
    if (l.body) { // Olmec's body beside him: one block there, 16 here
      const b = { w: 64, h: 64 }; do { b.x = Math.max(16, x - 100 + roll(140)); b.y = Math.max(16, y - 100 + roll(140)); } while (b.x < x + 9 && b.x + 64 > x - 9 && b.y < y + 9 && b.y + 64 > y - 9);
      m.blocks.push(b); for (let j = 0; j < 16; j++) put(loose + j, b.x + j % 4 * 16, b.y + (j >> 2) * 16); write(sym.H_BLOCKCOUNT, loose + 16); see('beside Olmec');
    }
    write(0x7FDC, loose);
    const h = H.createHero(x, y); h.hp = 40; set('H_HP', 40); if (!roll(4)) { h.vy = roll(2560); set('H_VY', h.vy); h.fallTimer = roll(60); set('H_FALL', h.fallTimer); }
    if (!roll(5)) { h.vx = roll(5120) - 2560; set('H_VX', h.vx); }
    if (!roll(8)) { h.stunned = true; h.stunTimer = 30; h.vx = roll(3000) - 1500; set('H_STUN', 1); set('H_STIMER', 30); set('H_VX', h.vx); }
    const cells = kind.slice(), objects = [], w = { hero: h, cols, rows, kind: cells, map: m, falls: [], time: 0, thin: [],
      setKind(c, r, k) { const i = r * cols + c; if (cells[i] === KIND.thinIce) see('melted'); cells[i] = k; m.cellFlags[i] = kindFlags[k]; m.cellExtra[i] = extra[k]; m.low[i] = 0; },
      spawn(type, x, y) { const o = { type, x, y, w: 16, h: 9, vy: 0 }; objects.push(o); see('platform detached'); return o; },
      remove(o) { o.dead = true; } };
    m.low = m.low.slice(); kind.forEach((k, i) => { if (k === KIND.thinIce) w.thin.push({ i, left: l.web.find(q => q[1] * cols + q[0] === i)?.[2] ?? 60 }); });
    let pad = 0, left = 0; const trace = [];
    for (let t = 0; t < 90; t++) {
      if (!left--) { left = roll(14); pad = pick([0, LEFT, RIGHT, LEFT, RIGHT, UP, DOWN]) | pick([0, 0, A, B]) | (roll(4) ? 0 : pick([UP, DOWN])); } else if (roll(3) === 0) pad ^= A;
      if (pad & UP && pad & DOWN) pad &= ~DOWN; if (pad & LEFT && pad & RIGHT) pad &= ~LEFT;
      const before = { ...h }, wet = m.extra(h.x, h.y, 1, 1, 3); let bad = [];
      if (m.open) {
        for (const o of objects) if (!o.dead) sink(o, w);
        wear({ ...w, kind: {}, falls: [] });
      }
      w.time++; if (l.body) for (const f of ['H_DIRTY', 'H_NEAR_DIRTY', 'H_COL_DIRTY']) write(sym[f], 1);   // he moves in each step: HERO-DIRTY
      lifts.length = 0; H.step(h, m, pad, e); command(2, pad); for (const d of lifts) see('lifted again, of ' + (d < 37 ? 'up to 6' : '7 to 10') + ' pixels'); steps++;
      if (m.open) {
        const thin = w.thin;
        w.thin = [];
        wear(w);
        w.thin = thin;
        melt(w);
        for (const o of objects) if (!o.dead) broken(o, w);
        const live = objects.filter(o => !o.dead);
        const first = loose + (l.body ? 16 : 0), count = read(sym.H_BLOCKCOUNT) - first;
        if (count !== live.length) bad.push(`moving platforms ${count}, not ${live.length}`);
        else for (let j = 0; j < count; j++) {
          const a = sym.H_BLOCKS + 4 * (first + j), x = read(a) | read(a + 1) << 8, y = read(a + 2) | read(a + 3) << 8;
          if (x !== live[j].x || y !== live[j].y) bad.push(`platform ${j} at ${x},${y}, not ${live[j].x},${live[j].y}`);
        }
        const has = new Map(); for (let j = 0; j < read(sym.H_WEBCOUNT); j += 3) has.set(read(sym.H_WEBREC + j + 1) * cols + read(sym.H_WEBREC + j), read(sym.H_WEBREC + j + 2));
        for (const q of w.thin) if ((has.get(q.i) ?? 60) !== q.left) bad.push(`ice ${q.i % cols},${q.i / cols | 0}: ${has.get(q.i)}, not ${q.left}`);
        for (const i of [...kind.keys()].filter(i => kind[i] === KIND.thinIce || kind[i] === KIND.darkFall)) if (n.prgRam[i] !== cells[i]) bad.push(`cell ${i % cols},${i / cols | 0}: ${n.prgRam[i]}, not ${cells[i]}`);
        for (const q of w.thin) if (q.left < 60) { const look = n.prgRam[0x910 + q.i], due = 218 - ((q.left - 1) / 10 | 0); if (cost && has.get(q.i) !== undefined && q.worn !== undefined && q.worn !== q.left && look !== due) bad.push(`picture ${look}, not ${due}`); q.worn = q.left; }
      }
      write(sym.QCOUNT ?? 0xF000, 0);
      for (const [k, f] of Object.entries(fields)) if ((k === 'swimming' ? +!!get(f) : get(f)) !== Number(h[k])) bad.push(`${k} ${get(f)}, not ${Number(h[k])}`);
      if (read(sym.H_FLIGHT) !== flight(h)) bad.push('flight'); if (read(sym.H_FUEL) !== (h.jetpackFuel || 0)) bad.push('fuel');
      m.blocks.slice(0, loose).forEach((b, j) => { if ((read(sym.H_BLOCKS + 4 * j) | read(sym.H_BLOCKS + 4 * j + 1) << 8) !== b.x) bad.push('block ' + j); });
      const where = () => `${name}, part ${part}, step ${t}, ${x},${y}, gear ${Object.keys(e)}, keys ${['RIGHT', 'LEFT', 'DOWN', 'UP', , , 'B', 'A'].filter((_, b) => pad & 1 << b)}`;
      if (bad.length) {
        const c = before.x >> 4, r = before.y >> 4;
        console.log('DIFF', where(), '\n ', bad.join('; '), '\n  before', ['x', 'y', 'vx', 'vy', 'state', 'facing', 'half', 'top', 'jumpTime', 'fallTimer', 'stunned', 'dead', 'ladderTimer', 'hangCount', 'swimming'].map(k => k + ' ' + Number(before[k])).join(', '));
        for (let q = r - 2; q < r + 4; q++) console.log('  ' + String(q * 16).padStart(4), Array.from({ length: 7 }, (_, j) => (kinds[kind[q * cols + c - 3 + j]]?.name || '?').padEnd(11) + (l.map.low[q * cols + c - 3 + j] || '')).join(' '), c * 16 - 48);
        return false;
      }
      if (wet) see('in water or lava'); if (h.swimming) see('swims'); if (h.dead) see('dead'); if (h.stunned) see('stunned'); if (h.state === 23) see('hangs'); if (h.state === 14) see('climbs'); if (!h.stunned && !h.dead && before.state < 14 && before.state > 9 && h.y < y && h.vy === 0) see(h.x === x ? 'lifted' : 'up a step');
      if (m.extra(h.x, h.y + 8, 1, 1, 4)) see('on ice'); if (m.blocks.some((b, j) => j < loose && b.x !== map.blocks[j].x)) see('block moved');
      if (pad & A && !(before.pad & A) && wet && h.state === 15) see('strokes');
      const f = read(sym.H_WIN_OR), k = `${l.number ? 'levels: ' : 'rooms: '}${wet ? 'water' : 'air'}${f & 64 ? ', shapes near' : ''}${l.body ? ', Olmec' : ''}${read(sym.H_NEARCOUNT) === 255 ? ', over 12 blocks' : ''}`; measure(k, cost, where);
    }
  }
  // put into a wall as he walks: one step, as he dies at its end
  const walls = []; kind.forEach((k, i) => { const c = i % cols, r = i / cols | 0; if (c > 1 && c < cols - 2 && r > 1 && r < rows - 2 && map.cellFlags[i] & SOLID && !map.low[i]) walls.push(i); });
  for (let j = 0; j < 4 && walls.length; j++) {
    const i = walls[(j * 7919 + steps) % walls.length], x = i % cols * 16 + [8, 8, 2, 14][j], y = (i / cols | 0) * 16 + 8, side = j & 1 ? 1 : -1, m = map.clone(), h = H.createHero(x, y);
    m.low = map.low.slice(); m.open = map.open; m.blocks.length = 0; write(sym.H_BLOCKCOUNT, 0); write(0x7FDC, 0);
    set('H_TEST_X', x); set('H_TEST_Y', y); command(1); command(6, 0); write(sym.H_BLOCKCOUNT, 0);
    h.hp = 40; set('H_HP', 40); h.state = 11; set('H_STATE', 11); h.facing = side; set('H_FACE', side); h.vx = side * 768; set('H_VX', h.vx);
    const pad = side < 0 ? LEFT : RIGHT; H.step(h, m, pad, {}); command(2, pad); steps++; see(h.y < y ? 'in a wall, lifted' : 'in a wall');
    const wrong = Object.entries(fields).filter(([k, f]) => (k === 'swimming' ? +!!get(f) : get(f)) !== Number(h[k])).map(([k, f]) => `${k} ${get(f)}, not ${Number(h[k])}`);
    if (wrong.length) { console.log('DIFF', name, 'in a wall', x, y, side, wrong.join('; ')); return false; }
  }
  return true;
}
let bad = 0;
for (let i = 0; i < rooms && bad < 8; i++) { const s = seed = Math.imul(seed0 + i, 2654435761) | 1; if (run(i % 3 ? room() : made(), `room ${seed0 + i} (${s})`) === false) bad++; }
for (const [k, p] of Object.entries(costs)) console.log(`${k}: ${p.n} steps, mean ${Math.round(p.sum / p.n)}, most ${p.max} cycles: ${p.where}${process.env.PROFILE ? '\n   ' + Object.entries(p.parts).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, c]) => k + ' ' + Math.round(c)).join(', ') : ''}`);
console.log(bad ? 'FAIL' : 'PASS', rooms, 'rooms,', steps, 'steps', JSON.stringify(seen)); process.exitCode = bad ? 1 : 0;
