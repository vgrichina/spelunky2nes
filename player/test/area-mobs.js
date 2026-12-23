#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node player/test/area-mobs.js [runs] [first seed]: the creatures of levels 5-16 in forth/forth/area-*.fth against reference/area-*.js.
// ROM: forth/areas-mobs.sh. As player/test/mobs.js: a run is a made level, 900 steps. Before every step the hero, the view, the push
// blocks and the map are written into the console; all about the creatures it must work out alone, from the first step to the last.
// After every step each creature (all fields, in order), what they let fall, the random numbers and the hero must be the same.
// Snakes and bats of the mines stay in the levels: both kinds of code share the order, the slots and the random numbers.
// Creatures that are not built yet become frogs, fire frogs and zombies. Not here: spears, they come with the traps.
// quiet: no push block moves and no cell changes, as in most steps of play; for the cycles.
// faults [n] [offset]: n bytes of our code are changed, one at a time; says which change nobody notices.
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const H = require('../../reference/hero'), C = require('../../reference/creatures'), J = require('../../reference/area-jungle');
const { createMap, overlaps } = require('../../reference/hero-map'), { generate } = require('../../reference/gen');
const { KIND, kindFlags, kindLiquid } = require('../../compiler/kinds'), { things, THING } = require('../../compiler/things');
J.install(C);
const args = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), FAULTS = process.argv.includes('faults'), QUIET = process.argv.includes('quiet');
const RUNS = args[0] || 20, FIRST = args[1] || 1, STEPS = Number(process.env.MOBS_STEPS || 900);
const dir = process.env.AREA_MOBS_DIR || path.join(__dirname, '../../build/area-mobs');
const rom = fs.readFileSync(path.join(dir, 'area-mobs.nes'));
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = symbols('area-mobs.sym'), own = symbols('area-40.sym');
const hero = Object.fromEntries(fs.readFileSync(path.join(dir, 'mines/build/mobs/hero-names.fth'), 'latin1').split('\n').filter(l => l.includes('CONSTANT')).map(l => [l.split(' ')[2], parseInt(l, 16)]));

const OURS = ['frog', 'fireFrog', 'zombie'], MINES = ['snake', 'bat'], CODE = Object.fromEntries([...OURS, ...MINES].map(t => [t, THING[t]]));
const NAMES = Object.fromEntries(Object.entries(CODE).map(([t, n]) => [n, t])), ITEMS = { skull: THING.skull, fireFrogBomb: 0xF7 };
const [OTYPE, OFL, OXL, OXH, OYL, OYH, OVXL, OVXH, OVYL, OVYH, , MTIME, , OHP, OFACE, , , , MSTAT, , WIDTH, HEIGHT, OEXTRA, OSOURCE] = Array.from({ length: 25 }, (_, i) => 0x74A0 + 64 * i);
const MORDER = 0x7030, MCOUNT = 0x70D8, MDIRTY = 0x70D9, MRANDOM = 0x70DA, LOGICX = 0xBD, LOGICY = 0xBF, THINGS = 0x7220, MSPIKES = 0x70DF, CROOKED = 0x6906,
  GIVEN = 0x7210, AWET = 0x7F38, ASWIM = 0x7F39, AREA_NUMBER = 0x7E7D;

// --- cycles, from the call into bank 40 to the way back ---
const costs = {}, cost = (name, c) => { const p = costs[name] ??= { count: 0, sum: 0, max: 0 }; p.count++; p.sum += c; if (c > p.max) p.max = c; };
let who = '', began = 0, looked = false, slowly = false, stepBegan = 0, stepCost = 0, inOurs = 0, ours = false;
const boot = file => createNes(file, { fast: true, watch: [sym.MOBS_BANK, 0xDFFD, own.MSEEN, own.MLEAN, sym['MOBS-STEP']], onExec(pc) {
  if (pc === sym.MOBS_BANK) {
    if (who) { const c = n.cycles - began; cost(who + (slowly ? ', block off the grid' : looked ? ', new cell' : ', same cell'), c); cost(who + ', all', c); cost('creature of ours, all', c); inOurs += c; who = ''; }
    ours = n.state.a === 0xA8;
    if (n.state.a === 0x82 && stepBegan) { stepCost = n.cycles - stepBegan; stepBegan = 0; }
  } else if (pc === sym['MOBS-STEP']) stepBegan = n.cycles, inOurs = 0;
  else if (!ours) return;
  else if (pc === 0xDFFD) { who = NAMES[read(OTYPE + n.state.x)]; began = n.cycles; looked = slowly = false; }
  else if (pc === own.MSEEN) looked = true;
  else if (pc === own.MLEAN) slowly = true;
} });
let n = boot(rom);
const warm = () => { for (let i = 0; i < 10; i++) n.frame(); };
warm();
const read = a => a >= 0x6000 ? n.prgRam[a - 0x6000] : n.ram[a], write = (a, v) => { if (a >= 0x6000) n.prgRam[a - 0x6000] = v; else n.ram[a] = v; };
const word = a => read(a) | read(a + 1) << 8, signed = v => v << 16 >> 16, setWord = (a, v) => { write(a, v & 255); write(a + 1, v >> 8 & 255); };
function command(op) {
  const done = word(sym['MT-DONE']);
  write(sym['MT-COMMAND'], op);
  for (let guard = 0; word(sym['MT-DONE']) !== (done + 1 & 0xFFFF); guard++) { n.instruction(); if (guard > 100000) throw Error('no answer ' + JSON.stringify(n.state)); }
}
const wide = (l, s) => signed(read(l + s) | read(l + 64 + s) << 8), put = (l, s, v) => { write(l + s, v & 255); write(l + 64 + s, v >> 8 & 255); };
const creature = s => { const type = NAMES[read(OTYPE + s)]; return { type, x: wide(OXL, s), y: wide(OYL, s), vx: wide(OVXL, s), vy: wide(OVYL, s), status: read(MSTAT + s), counter: read(MTIME + s),
  facing: [-1, 1][read(OFACE + s)] ?? 'neither', hp: read(OHP + s) << 24 >> 24, active: !!(read(OFL + s) & 1), source: read(OSOURCE + s), ...OURS.includes(type) && { pic: read(OEXTRA + s) - own['AP_' + type.toUpperCase()] } }; };
const plain = o => ({ type: o.type, x: o.x, y: o.y, vx: o.vx, vy: o.vy, status: o.status, counter: o.counter, facing: o.facing, hp: Math.max(-128, o.hp), active: !!o.active, source: o.source, ...OURS.includes(o.type) && { pic: o.pic } });
const HERO = { facing: 'H_FACE', x: 'H_X', y: 'H_Y', vx: 'H_VX', vy: 'H_VY', state: 'H_STATE', half: 'H_HALF', top: 'H_TOP', time: 'H_TIME', hp: 'H_HP', stunTimer: 'H_STIMER',
  stunned: 'H_STUN', dead: 'H_DEAD', fallTimer: 'H_FALL', invincible: 'H_INVINCIBLE', wallHurt: 'H_WALLHURT', bounced: 'H_BOUNCED' }, ODDS = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];
const seen = {}, note = k => { seen[k] = (seen[k] || 0) + 1; }, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let creatureSteps = 0, compared = 0, steps = 0, mostActive = 0;

function run(seed) {
  let s = seed * 0x9E3779B1 >>> 0 || 1;
  const rand = m => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % m; };   // the test's own chances
  const level = 5 + seed % 4, data = generate(seed, level), { cols, rows } = data, kind = data.kind.slice();
  if (seed % 3 === 1) for (let i = cols; i < kind.length - cols; i++) if (kind[i] === KIND.empty && kindFlags[kind[i + cols]] & 1 && rand(6) === 0) {   // pools of lava, also deep ones, and spikes
    kind[i] = rand(3) ? KIND.lava : KIND.spikes; if (kind[i] === KIND.lava && kind[i - cols] === KIND.empty) kind[i - cols] = KIND.lavaTop ?? KIND.lava; note('lava and spikes put in');
  }
  if (seed % 4 === 2) { const top = 6 + rand(20); for (let i = top * cols; i < (top + 5) * cols; i++) if (kind[i] === KIND.empty) kind[i] = i < (top + 1) * cols ? KIND.waterTop : KIND.water; note('water put in'); }
  const liquids = [...new Set(kind)].reduce((a, k) => a | (kindLiquid[k] || 0), 0);
  const map = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]));
  let x = (seed ^ level * 0x9E37) & 65535 || 1, w = seed >>> 16 & 65535;
  const roll = m => { x = (x ^ x << 7) & 65535; x ^= x >>> 9; x = (x ^ x << 8) & 65535; w = w + 0x6487 & 65535; return Math.floor((x + w & 65535) * m / 65536); };
  const objects = [], h = H.createHero(data.start.col * 16 + 8, data.start.row * 16 + 8);
  let items = [], full = false, room = 0;   // with no free slot: only what has died in this step leaves one
  const world = { map, kind, cols, rows, hero: h, objects, roll, level, time: 0, viewX: 0, viewY: 0, equipment: { spikeShoes: seed % 5 === 0 }, stats: { kills: 0 }, KIND, hasLava: !!(liquids & 2), held: null, blood() {}, drop() {},
    remove(o) { o.dead = true; },
    spawn(type, px, py, props = {}) {
      if (ITEMS[type]) { const none = full && !room; note(type + (none ? ' found no room' : ' made')); if (full && room) room--; if (!none) items.push({ type, x: px, y: py, vx: 0, vy: 0, fuse: 0, ...props }); return; }
      const o = { type, x: px, y: py, vx: 0, vy: 0, dead: false, age: 0, source: 255, ...C.init(type, roll, props), ...props };
      objects.push(o); return o;
    } };
  const camera = () => {
    world.viewX = clamp(h.x < world.viewX + 128 ? h.x - 128 : h.x > world.viewX + 192 ? h.x - 192 : world.viewX, 0, Math.max(0, cols * 16 - 320));
    world.viewY = clamp(h.y < world.viewY + 96 ? h.y - 96 : h.y > world.viewY + 144 ? h.y - 144 : world.viewY, 0, Math.max(0, rows * 16 - 240));
  };
  for (let i = 0; i < kind.length; i++) if (kind[i] === KIND.pushBlock) { kind[i] = KIND.empty; map.cellFlags[i] = 0; map.blocks.push({ x: i % cols * 16, y: (i / cols | 0) * 16, w: 16, h: 16, vy: 0, movable: true }); }
  for (let k = 0; map.blocks.length < 3 && k < 200; k++) { const c = 2 + rand(cols - 4), r = 2 + rand(rows - 4), bx = c * 16, by = r * 16; if (!map.hit(bx, by, 16, 16)) map.blocks.push({ x: bx, y: by, w: 16, h: 16, vy: 0, movable: true }); }
  const list = [], add = (t, c, r, extra) => { const d = things[t]; world.spawn(NAMES[t], c * 16 + d.dx, r * 16 + d.dy, { extra, category: 'creature', source: list.length / 4 }); list.push(t, c, r, extra); };
  for (let i = 0; i < data.things.length && data.things[i]; i += 4) {
    let [t, c, r, extra] = data.things.slice(i, i + 4);
    if (things[t].category !== 'creature' || list.length >= 4 * 40) continue;
    if (!NAMES[t]) { t = CODE[OURS[rand(3)]]; extra = rand(2); }
    add(t, c, r, extra);
  }
  for (let k = 0; k < 400 && list.length < 4 * (8 + seed % 20); k++) { const c = 2 + rand(cols - 4), r = 2 + rand(rows - 4); if (!map.hit(c * 16, r * 16, 16, 16)) add(CODE[OURS[rand(3)]], c, r, rand(2)); }
  const sleeping = new Map(objects.map(o => [o.source, JSON.stringify(plain(o))]));

  // the console's side
  n.prgRam.fill(0); n.prgRam.set(kind, 0); n.prgRam.set(list, THINGS - 0x6000);
  write(0xA3, cols); write(0xA4, rows); setWord(MRANDOM, x); setWord(MRANDOM + 2, w); write(AWET, 0xFF); write(ASWIM, 0xFF);
  const putBlocks = () => { const l = map.blocks; write(hero.H_BLOCKCOUNT, l.length); l.forEach((b, i) => { setWord(hero.H_BLOCKS + 4 * i, b.x); setWord(hero.H_BLOCKS + 4 * i + 2, b.y); });
    const off = l.map(b => (b.x | b.y) & 15 ? 1 : 0); write(CROOKED, off.reduce((a, b) => a + b, 0)); for (let i = 0; i < 8; i++) write(CROOKED + 1 + i, off.slice(8 * i, 8 * i + 8).reduce((a, b, k) => a | b << k, 0)); };
  putBlocks(); command(1);
  if (read(AWET) !== liquids || read(ASWIM)) throw Error(`seed ${seed}: AREA_INIT ${read(AWET)} ${liquids}`);
  write(MSPIKES, Number(world.equipment.spikeShoes)); write(AREA_NUMBER, 1);
  const give = (...v) => v.forEach((b, i) => write(GIVEN + i, b & 255)), slots = () => Array.from({ length: read(MCOUNT) }, (_, i) => read(MORDER + i));
  let pad = 0, hold = 0, shove = 0, shoved = null, shoveBy = 1, deadFor = 0, swim = 0, fillers = [];

  for (let t = 0; t < STEPS; t++) {
    let old = [], oldHero = h;
    const fail = (what, more) => {
      const say = o => JSON.stringify(o), at = [].concat(more).find(o => o?.source !== undefined);
      if (!FAULTS) console.log([`seed ${seed} step ${t}: ${what}`, 'is and should: ' + more.map(say).join('\n  '), 'before: ' + say(old.find(o => at && o.type === at.type && (at.source < 255 ? o.source === at.source : Math.abs(o.x - at.x) + Math.abs(o.y - at.y) < 24))), 'hero: ' + say(oldHero),
        'blocks: ' + say(map.blocks)].join('\n'));
      throw Error(`seed ${seed} step ${t}: ${what}`);
    };
    if (!hold--) { hold = rand(22) + 1; pad = [0, H.PAD.LEFT, H.PAD.RIGHT, H.PAD.UP, H.PAD.DOWN][rand(5)]; if (rand(4) === 0) pad |= H.PAD.A; if (rand(3) === 0) pad |= H.PAD.B; }
    world.time++;
    let still = null;
    const before = JSON.stringify(map.blocks);
    H.step(h, map, pad);
    if (h.time !== world.time) throw Error('the clocks differ');
    if (h.dead && ++deadFor > 60) { h.dead = false; h.hp = 4; deadFor = 0; }
    const alive = objects.filter(o => !o.dead && OURS.includes(o.type)), any = l => l[rand(Math.max(1, l.length))];
    if (rand(30) === 0) {   // near one of ours, or falling onto it, or at the very edge of its picture
      const o = any(alive), how = rand(3);
      for (let k = 0; o && k < 12; k++) {
        const hx = o.x + (how === 0 ? rand(160) - 72 : how === 2 && rand(2) ? [-5, -4, 20, 21][rand(4)] : rand(34) - 9), hy = o.y + (how === 0 ? rand(140) - 60 : how === 1 ? -4 - rand(20) : rand(34) - 9);
        if (hx < 24 || hy < 24 || hx > cols * 16 - 24 || hy > rows * 16 - 24 || map.hit(hx - 5, hy - 8, 10, 16)) continue;
        h.x = hx; h.y = hy; h.vx = 0; h.vy = how === 1 ? 512 + rand(1000) : rand(1500) - 500; h.fallTimer = rand(rand(8) ? 40 : 1300); h.invincible = rand(3) ? 0 : 10;
        h.state = how === 1 ? H.STATE.FALLING : [H.STATE.FALLING, H.STATE.JUMPING, H.STATE.STANDING, H.STATE.DUCKING, H.STATE.LOOKING_UP, H.STATE.RUNNING][rand(6)];
        if (rand(12) === 0) { h.stunned = true; h.stunTimer = 20; } note('hero put ' + ['near', 'over', 'beside'][how]); break;
      }
    }
    if (rand(120) === 0) swim = rand(60);
    h.swimming = swim > 0; if (swim) swim--;
    camera();
    if (!QUIET && !shove && rand(40) === 0 && map.blocks.length) { shoved = any(map.blocks); shove = rand(40) + 1; shoveBy = rand(2) ? 1 : -1; }
    if (shove) { shove--; map.push(shoved, shoveBy); }
    if (!QUIET && rand(60) === 0 && map.blocks.length && alive.length) {   // a block over one, or beside it, on the grid or not
      const b = any(map.blocks), at = any(alive), grid = rand(2) ? -16 : -1, bx = at.x + rand(48) - 24 & grid, by = at.y + rand(48) - 24 & grid;
      if (!map.hit(bx, by, 16, 16, 1, b)) { b.x = bx; b.y = by; b.vy = 0; if (grid === -16) still = b; note('block put near one'); }
    }
    for (const b of map.blocks) if (b !== still) { const fall = H.gap(map, b.x, b.y, 16, 16, 'y', Math.max(1, Math.round(b.vy / 256)), 1, b).distance; b.y += fall; b.vy = fall ? Math.min(2048, b.vy + 154) : 0; }
    if (JSON.stringify(map.blocks) !== before) { putBlocks(); write(MDIRTY, 1); }
    if (!QUIET && rand(80) === 0 && alive.length) {   // cells blown away, or walled up
      const at = any(alive), c0 = (at.x >> 4) + rand(4) - 2, r0 = (at.y >> 4) + rand(4) - 1, to = rand(4) ? KIND.empty : KIND.brick;
      for (let r = r0; r < r0 + 2; r++) for (let c = c0; c < c0 + 2; c++) if (c > 0 && r > 0 && c < cols - 1 && r < rows - 1 && (to || map.flags(c, r) & 2)) { const i = r * cols + c; kind[i] = to; map.cellFlags[i] = kindFlags[to]; write(0x6000 + i, to); }
      write(MDIRTY, 1); note(to ? 'walled up' : 'blasts');
    }
    const wet = objects.filter(o => o.slot !== undefined && !o.dead && o.active && OURS.includes(o.type)), o = any(wet);
    if (o && rand(12) === 0) {   // one of them at an edge of lava, spikes or water in the view, falling or not
      const c0 = world.viewX >> 4, r0 = world.viewY >> 4, at = [];
      for (let r = r0; r < r0 + 15 && r < rows; r++) for (let c = c0; c < c0 + 20; c++) { const k = kind[r * cols + c]; if (kindLiquid[k] || k === KIND.spikes) at.push([c, r, k]); }
      const p = any(at);
      if (p) {
        const px = p[0] * 16 - 8 + (rand(2) ? [-1, 0, 15, 16][rand(4)] : rand(16)), py = p[1] * 16 + (p[2] === KIND.spikes ? -16 + rand(8) : -14 + [-1, 0, 1, 2, 15, rand(16)][rand(6)]);
        if (px > 0 && py > 0 && !map.hit(px + 4, py + 4, 8, 12)) {
          o.x = px; o.y = py; o.vy = [0, 511, 512, 513, 768, 1024, rand(2560)][rand(7)]; put(OXL, o.slot, px); put(OYL, o.slot, py); put(OVYL, o.slot, o.vy); write(0x7720 + o.slot, 2);
          note('put at ' + (p[2] === KIND.spikes ? 'spikes' : kindLiquid[p[2]] === 2 ? 'lava' : 'water'));
        }
      }
    }
    // --- the words for others ---
    const made = objects.filter(o => o.slot !== undefined && !o.dead), awake = made.filter(o => o.active && OURS.includes(o.type));
    if (rand(30) === 0 && made.length) {
      const o = any(rand(4) && awake.length ? awake : made.filter(o => OURS.includes(o.type)).concat(awake)), source = [0, 1, 2, 4, 5, 6][rand(6)], amount = [1, 2, 2, , 1, 4, 30][source], fromX = o ? Math.max(0, o.x + rand(40) - 20) : 0, by = { vx: rand(4000) - 2000 };
      if (o) { give(fromX, fromX >> 8, amount, source, by.vx, by.vx >> 8); write(sym['MT_SLOT'], o.slot); command(3); C.hit(o, world, amount, ['whip', 'machete', 'mattock', , 'projectile', 'bullet', 'bomb'][source], fromX, by); note(`hit by ${source}${o.active ? '' : ', asleep'}`); }
    }
    if (rand(20) === 0 && made.length) {
      const o = any(made), b = { x: Math.max(0, o.x + rand(50) - 30), y: Math.max(0, o.y + rand(50) - 30), w: 1 + rand(30), h: 1 + rand(24) };
      give(b.x, b.x >> 8, b.y, b.y >> 8, b.w, b.h); command(4);
      const is = Array.from({ length: read(sym.MT_SLOT) }, (_, i) => read(0x7D10 + i)), should = objects.filter(p => p.slot !== undefined && overlaps({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }, b)).map(p => p.slot);
      if (is.join() !== should.join()) fail('found', [b, is, should]); compared++; note(is.length ? 'looked for: found' : 'looked for: none');
    }
    if (rand(150) === 0 && alive.length && objects.length < 45) {
      const at = any(alive), type = OURS[rand(3)], px = clamp(at.x + rand(60) - 30, 16, cols * 16 - 32), py = clamp(at.y - rand(20), 16, rows * 16 - 32);
      give(px, px >> 8, py, py >> 8); write(sym.MT_SLOT, CODE[type]); command(5); world.spawn(type, px, py).slot = read(sym.MT_SLOT); note('made: ' + type);
    }
    if (rand(100) === 0) { for (let i = 0; i < 64; i++) if (!read(OTYPE + i)) { write(OTYPE + i, THING.rock); fillers.push(i); } full = true; }   // no free slot in this step
    // --- one step on both sides ---
    for (const [key, name] of Object.entries(HERO)) setWord(hero[name], Number(h[key]));
    write(hero.H_LYING, Number(h.lying)); write(ASWIM, Number(h.swimming)); ODDS.forEach((p, i) => write(hero.H_PHASES + i, h.time % p));
    setWord(LOGICX, world.viewX); setWord(LOGICY, world.viewY);
    old = objects.map(plain); oldHero = { ...h };
    items = []; room = 0;
    for (const o of objects.slice()) if (!o.dead) {
      const was = plain(o);
      o.age++; C.step(o, world);
      if (o.active) creatureSteps++;
      if (o.dead && !(o.type === 'fireFrog' && objects.at(-1).type === 'frog' && objects.at(-1).age === 0)) room++;
      if (o.dead) note(o.type + (objects.at(-1).type === 'frog' && o.type === 'fireFrog' && objects.at(-1).age === 0 && objects.at(-1).x === was.x ? ' into a frog' : ' gone'));
      else if (o.status !== was.status) note(`${o.type} ${was.status} to ${o.status}`);
    }
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    if (h.hp < oldHero.hp) note('hero hurt'); if (h.vy <= -1536 && oldHero.vy > 0) note('stomped');
    command(2);
    steps++; mostActive = Math.max(mostActive, objects.filter(o => o.active).length); const up = objects.filter(o => o.active).length; cost('a step, all', stepCost); cost('a step, all but ours', stepCost - inOurs); if (up) cost(`a step, ${String(up).padStart(2)} awake`, stepCost); if (stepCost > 14400) note('steps over 14,400 cycles');
    // --- the same? ---
    const got = slots().map(creature), want = [], known = new Set(got.map(o => o.source));
    if (full) { for (const o of objects) if (o.source < 255 && !known.has(o.source) && o.active) { for (const i of fillers) write(OTYPE + i, 0); note('run ended: no room for a new one'); return; } }   // the engine makes it later
    for (const o of objects) if (o.source === 255 || known.has(o.source)) want.push(plain(o)); else if (JSON.stringify(plain(o)) !== sleeping.get(o.source)) fail('not made in the console', [plain(o)]);
    if (got.length !== want.length || got.some((o, i) => o.type !== want[i].type)) fail('number of creatures', [got.map(o => o.type + o.source).join(), want.map(o => o.type + o.source).join()]);
    for (let i = 0; i < got.length; i++) for (const k of Object.keys(want[i])) { compared++; if (got[i][k] !== want[i][k]) fail(`${want[i].type} ${i} ${k}`, [got[i], want[i]]); }
    objects.filter(o => o.source === 255 || known.has(o.source)).forEach((o, i) => { o.slot = read(MORDER + i); });
    const lie = [];
    for (let i = 0; i < 64; i++) if (read(OTYPE + i) && !(read(OFL + i) & 2) && !(full && fillers.includes(i))) lie.push(i);
    const text = (type, ...v) => [type, ...v].join(), is = lie.map(i => text(read(OTYPE + i), wide(OXL, i), wide(OYL, i), wide(OVXL, i), wide(OVYL, i), read(MTIME + i), read(WIDTH + i), read(HEIGHT + i), read(OFL + i), read(OSOURCE + i))).sort(),
      should = items.map(o => text(ITEMS[o.type], o.x, o.y, o.vx, o.vy, o.fuse, 8, 8, 1, 255)).sort();
    compared += 9 * is.length; if (is.join(' ') !== should.join(' ')) fail('things', [is, should]);
    for (const i of lie) { write(OTYPE + i, 0); write(OFL + i, 0); }      // the items' code is not here
    if (full) { for (const i of fillers) write(OTYPE + i, 0); fillers = []; full = false; }
    if (word(MRANDOM) !== x || word(MRANDOM + 2) !== w) fail('random numbers', [word(MRANDOM), x]);
    for (const [key, name] of Object.entries(HERO)) { compared++; if (signed(word(hero[name])) !== Number(h[key])) fail('hero ' + key, [signed(word(hero[name])), Number(h[key])]); }
  }
}
const start = Date.now();
if (FAULTS) {   // a branch turned round, a number one more, clc for sec: anywhere in the words of ours
  const base = 16 + 0x2000 * 40 - 0xC000, long = op => op === 0x20 ? 3 : [0, 0x40, 0x60].includes(op) ? 1 : [2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 1, 2, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, 3, 1, 3, 3, 3, 3, 3][op & 31];
  const text = ['area-base', 'area-jump', 'area-common'].map(f => fs.readFileSync(path.join(__dirname, `../../forth/forth/${f}.fth`), 'latin1')).join('\n'), mine = [...text.matchAll(/^CODE (\S+)/gm)].map(m => m[1]);
  const starts = Object.values(own).filter(v => v >= 0xC000 && v < 0xE000).sort((a, b) => a - b), places = [];
  for (const w of mine) if (!process.env.FAULT_WORD || w === process.env.FAULT_WORD) for (let a = own[w], end = starts.find(v => v > a) ?? a; a < end; a += long(rom[base + a])) {
    const op = rom[base + a];
    if ((op & 31) === 16) places.push([w, a, op ^ 32, 0]); else if (op === 0x18 || op === 0x38) places.push([w, a, op ^ 32, 0]); else if ([0x69, 0xE9, 0x29, 0x09, 0x49, 0xA9, 0xA2, 0xA0, 0xC9, 0xC0, 0xE0].includes(op)) places.push([w, a + 1, rom[base + a + 1] + 1 & 255, 0]);
  }
  const step = Math.max(1, places.length / (args[0] || 100)), missed = [];
  const TRIES = Number(process.env.FAULT_RUNS || 12);
  let tried = 0;
  for (let k = (args[1] || 0) % step; k < places.length; k += step) {
    const [w, a, to] = places[Math.floor(k)], file = Uint8Array.from(rom);
    file[base + a] = to; tried++;
    let caught = false;
    try { n = boot(file); who = ''; stepBegan = 0; warm(); for (let i = 1; i <= TRIES; i++) run(i); } catch (e) { if (!/seed|no answer|AREA_INIT/.test(e.message)) throw e; caught = true; }
    if (!caught) missed.push(`${w} +${a - own[w]}: ${rom[base + a].toString(16)} to ${to.toString(16)}`);
  }
  console.log(`${tried} faults of ${places.length} possible, ${tried - missed.length} found in at most ${TRIES} runs each${missed.length ? '; not found:\n  ' + missed.join('\n  ') : ''}`);
  process.exit();
}
for (let i = 0; i < RUNS; i++) run(FIRST + i);
console.log(`seeds ${FIRST} to ${FIRST + RUNS - 1}: ${RUNS} runs, ${steps} steps, ${creatureSteps} steps of awake creatures, at most ${mostActive} awake; ${compared} values the same; ${Math.round((Date.now() - start) / 1000)} s`);
console.log('cycles: mean, max, count');
for (const k of Object.keys(costs).sort()) console.log(`  ${k.padEnd(34)} ${String(Math.round(costs[k].sum / costs[k].count)).padStart(6)} ${String(Math.round(costs[k].max)).padStart(6)} ${String(costs[k].count).padStart(8)}`);
console.log('seen: ' + Object.keys(seen).sort().map(k => `${k} ${seen[k]}`).join('; '));
