#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node player/test/mobs.js [runs] [first seed]: the creatures of forth/forth/mobs.fth against reference/creatures.js.
// A run is a made level with its creatures, 900 steps (30 s). Before every step the hero, the view, the push blocks and the
// map are written into the console; everything about the creatures it must work out alone, from the first step to the last.
// After every step each creature (all fields, in order), the arrow traps with their arrows, skulls, the random numbers and
// what the hero suffered must be the same. Arrows and skulls are items, other code moves them; here the test does, plainly.
// With "far" as an argument the engine's throttle is on: those far from the hero then take turns, and move for two steps at once.
// Each creature that is stepped as usual must still be the same, from the random numbers that it finds; those far away must stay
// as they are in one step and, unless they turn or stop, be in the other where the reference is after two.
// To make things happen, the hero is now and then put near a creature, blocks are shoved and cells blown away.
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const H = require('../../reference/hero'), C = require('../../reference/creatures');
const { createMap, overlaps } = require('../../reference/hero-map'), { generate } = require('../../reference/gen');
const { KIND, kindFlags } = require('../../compiler/kinds'), { things, THING } = require('../../compiler/things');
const args = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number);
const RUNS = args[0] || 20, FIRST = args[1] || 1, STEPS = Number(process.env.MOBS_STEPS || 900);
const FAR = process.argv.includes('far'), EARLY = process.argv.includes('early'), LATE = 0x97, STEPCOUNT = 0x645;
const dir = process.env.MOBS_DIR || path.join(__dirname, '../../build/mobs');
const rom = fs.readFileSync(path.join(dir, 'mobs.nes'));
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = symbols('mobs-test.sym'), bank = symbols('mobs.sym'), big = symbols('mobs-big.sym'), giant = symbols('mobs-giant.sym'), shop = symbols('mobs-shop.sym'), boulder = symbols('mobs-boulder.sym');
const hero = Object.fromEntries(fs.readFileSync(path.join(dir, 'hero-names.fth'), 'latin1').split('\n').filter(l => l.includes('CONSTANT')).map(l => [l.split(' ')[2], parseInt(l, 16)]));

// thing numbers and creature names
const NAMES = { [THING.snake]: 'snake', [THING.bat]: 'bat', [THING.spiderHang]: 'spiderHang', 0xE0: 'spider',
  [THING.caveman]: 'caveman', [THING.fakeBones]: 'fakeBones', 0xE2: 'skeleton', 0xE4: 'sight',
  [THING.giantSpiderHang]: 'giantSpiderHang', 0xE1: 'giantSpider', [THING.damsel]: 'damsel', 0xE3: 'ghost', 0xE5: 'webBall',
  0xE6: 'bullet', [THING.shopkeeper]: 'shopkeeper' };
const PLACED = new Set([THING.snake, THING.bat, THING.spiderHang, THING.caveman, THING.fakeBones, THING.giantSpiderHang, THING.damsel, THING.shopkeeper]);
const ITEMS = { arrow: bank.MT_ARROW ?? 0xEE, skull: THING.skull, rock: THING.rock, jar: THING.jar,
  emeraldBig: THING.emeraldBig, sapphireBig: THING.sapphireBig, rubyBig: THING.rubyBig, paste: THING.paste, diamond: 0xF2, goldNugget: THING.goldNugget, shotgun: THING.shotgun };
const HOLDS = 0x71D8, SQUIRT = 0x71F0, RESTX = 0x71F2, HITG = 0x7AC2, FORSALE = 0x71F7, RESCUED = 0x71F8, EXITX = 0x71F9, WEBS = 0x71FD,
  HITD = 0x7AC3, HITS = 0x7AC4, TURN = 0x7ED8, FIRE = 0x7C98, GUN = 0x7204, ANGRY = 0x7205, THIEF = 0x7207, MURDER = 0x7208, COSTS = 0x7209, PRICES = 0x720A, GIVEN = 0x7210;

// arrowTrap() is inside createWorld() of reference/world.js: taken from its text
const worldText = fs.readFileSync(path.join(__dirname, '../../reference/world.js'), 'utf8');
const cut = (from, to) => { const a = worldText.indexOf(from), b = worldText.indexOf(to, a); if (a < 0 || b < 0) throw Error('world.js: ' + from); return worldText.slice(a, b + to.length); };
const makeTraps = new Function('H', 'overlaps', 'F', 'h', 'map', 'objects', 'spawn',
  cut('const noTrigger=', ';') + '\n' + 'const freeSlot = () => objects.length < 64;' + cut('function bounds(o){', '\n}\n') + cut('    function arrowTrap(o){', '\n    }\n') + 'return arrowTrap;');
// and moveBoulder(), with the walls and push blocks taken away by the test
const { SOLID, BREAKABLE } = require('../../reference/hero-map');
const makeBoulder = new Function('H', 'overlaps', 'F', 'h', 'map', 'world', 'SOLID', 'BREAKABLE', 'remove', 'breakCell',
  cut('function bounds(o){', '\n}\n') + cut('    function moveBoulder(o){', '\n    }\n') + 'return moveBoulder;');

// --- cycles, taken at the calls inside MOBS_STEP ---
const code = fs.readFileSync(path.join(dir, 'mobs-15.bin'));
const calls = new Map(), returns = new Set();
for (const [word, name] of [['MSNAKE', 'snake'], ['MBAT', 'bat'], ['MHANG', 'spiderHang'], ['MSPIDER', 'spider']]) {
  calls.set(bank[word], name);
  let found = 0;
  for (let a = bank.MOBS_STEP - 0xC000; a < code.length - 6; a++) if (code[a] === 0x20 && (code[a + 1] | code[a + 2] << 8) === bank[word]) { returns.add(0xC000 + a + 3); found++; }
  if (found !== 1) throw Error('calls of ' + word + ': ' + found);
}
const costs = {};
const cost = (name, c) => { const p = costs[name] ??= { count: 0, sum: 0, max: 0 }; p.count++; p.sum += c; if (c > p.max) p.max = c; };
let who = '', began = 0, looked = false, slowly = false, stepBegan = 0, stepCost = 0, now = 0;
const banks = [0, bank, big, giant, shop, boulder], bankOf = { 0x8F: 1, 0x90: 2, 0x91: 3, 0x97: 4, 0x98: 5 };
const slowPlaces = banks.map(b => b && new Set([b.MLEAN, b.MPOINT]));
// MOBS-STEP changes banks by itself too: its "sta $06CE", with the bank in A. Missed, another bank's code at the same address counts as this one's
const image = fs.readFileSync(path.join(dir, 'mobs-test.img')), switches = new Set([sym.MOBS_BANK]);
for (let a = sym['MOBS-STEP'] - 0x8000, end = image.indexOf(Buffer.from([0xAD, 0x2E, 0x70]), a); a < end; a++) if (image[a] === 0x8D && image[a + 1] === 0xCE && image[a + 2] === 0x06) switches.add(0x8000 + a);
if (switches.size !== 3) throw Error('bank changes in MOBS-STEP: ' + (switches.size - 1));
const turns = new Map();   // slot -> the random numbers it found, and whether the engine was asked about it
let latest = -1;
const closeTurn = () => { if (latest >= 0) turns.get(latest).after = read(O.OTYPE + latest) ? creature(latest) : null; latest = -1; };   // others may change it later in the step
const turn = () => { const s = n.state.x; if (!turns.has(s)) closeTurn(), latest = s, turns.set(s, { x: word(bank.MRX), w: word(bank.MRX + 2), asked: false }); return turns.get(s); };
const begin = name => { if (FAR && name !== 'traps') turn(); who = name; began = n.cycles; looked = slowly = false; };
function ends() {
  if (!who) return;
  const c = n.cycles - began;
  if (who === 'traps') cost('traps, a step', c);
  else { cost(who + (slowly ? ', block off the grid' : looked ? ', new cell' : ', same cell'), c); cost(who + ', all', c); cost('creature, all', c); }
  who = '';
}
const n = createNes(rom, { fast: true, watch: [...calls.keys(), ...returns, ...banks.slice(1).flatMap(b => [b.MSEEN, b.MLEAN, b.MPOINT]), bank.MOBS_STEP, bank.MRATE, sym.CREATURE_RATE, 0xDFFA, 0xDFFD, ...switches], onExec(pc) {
  if (pc === sym.CREATURE_RATE) turn().asked = true;
  else if (pc === bank.MRATE && now === 1) { if (FAR) turn(); }
  else if (switches.has(pc)) {   // from the call to the way back, some 30 cycles more than the work
    if (now > 1 && !(now === 4 && n.state.a === 0x98)) ends();   // bank 24 ends what 23 began: one creature
    now = bankOf[n.state.a] || 0;
    if (!now && stepBegan) { stepCost = n.cycles - stepBegan; stepBegan = 0; }
  } else if (now > 1) {
    if (pc === 0xDFFD && now === 5) seen['step ends in bank 24'] = (seen['step ends in bank 24'] || 0) + 1;
    else if (pc === 0xDFFD) begin(NAMES[read(0x74A0 + n.state.x)]);
    else if (pc === 0xDFFA) { if (now === 2) begin('traps'); }
    else if (pc === banks[now].MSEEN) looked = true;
    else if (slowPlaces[now].has(pc)) slowly = true;
  } else if (now === 1) {
    if (calls.has(pc)) begin(calls.get(pc));
    else if (pc === bank.MSEEN) looked = true;
    else if (slowPlaces[1].has(pc)) slowly = true;
    else if (pc === bank.MOBS_STEP) stepBegan = n.cycles;
    else if (returns.has(pc)) ends();
  }
} });
for (let i = 0; i < 10; i++) n.frame();

const read = a => a >= 0x6000 ? n.prgRam[a - 0x6000] : n.ram[a];
const write = (a, v) => { if (a >= 0x6000) n.prgRam[a - 0x6000] = v; else n.ram[a] = v; };
const word = a => read(a) | read(a + 1) << 8, signed = v => v << 16 >> 16;
const setWord = (a, v) => { write(a, v & 255); write(a + 1, v >> 8 & 255); };
function command(op) {
  const done = word(sym['MT-DONE']);
  write(sym['MT-COMMAND'], op);
  for (let guard = 0; word(sym['MT-DONE']) !== (done + 1 & 0xFFFF); guard++) {
    n.instruction();
    if (guard > 300000) throw Error('no answer in bank ' + now + ' ' + JSON.stringify(n.state) + Array.from({ length: 24 }, (_, i) => read(i + n.state.sp - 0 + 0x101)));
  }
}

const O = Object.fromEntries('OTYPE OFL OXL OXH OYL OYH OVXL OVXH OVYL OVYH OSTATUS OHP OFACE OSOURCE MSTAT MTIME'.split(' ').map(k => [k, bank[k]]));
for (const [k, v] of Object.entries({ OTYPE: 0x74A0, OFL: 0x74E0, OXL: 0x7520, OXH: 0x7560, OYL: 0x75A0, OYH: 0x75E0, OVXL: 0x7620, OVXH: 0x7660, OVYL: 0x76A0,
  OVYH: 0x76E0, OHP: 0x77E0, OFACE: 0x7820, OSOURCE: 0x7A60, MSTAT: 0x7920, MTIME: 0x7760 })) O[k] ??= v;
const MORDER = 0x7030, MCOUNT = 0x70D8, MDIRTY = 0x70D9, MRANDOM = 0x70DA, LOGICX = 0xBD, LOGICY = 0xBF, THINGS = 0x7220, MSPIKES = 0x70DF, TCOUNT = 0x7022, TSTATE = 0x70F8, CROOKED = 0x6906, WIDTH = 0x79A0, HEIGHT = 0x79E0;
const wide = (l, h, s) => signed(read(O[l] + s) | read(O[h] + s) << 8);
const creature = s => ({
  type: NAMES[read(O.OTYPE + s)], x: wide('OXL', 'OXH', s), y: wide('OYL', 'OYH', s), vx: wide('OVXL', 'OVXH', s), vy: wide('OVYL', 'OVYH', s),
  status: read(O.MSTAT + s), counter: read(O.MTIME + s), facing: read(O.OFACE + s) ? 1 : -1, hp: read(O.OHP + s) << 24 >> 24, active: !!(read(O.OFL + s) & 1),
  source: read(O.OSOURCE + s), ...more(s) });
const EXTRA = 0x7A20, TIMERL = 0x7760;
let clock = 0;
function more(s) {
  const type = NAMES[read(O.OTYPE + s)];
  if (type === 'caveman') return { sight: read(EXTRA + s) & 7, bounced: !!(read(EXTRA + s) & 128), hp: read(O.OHP + s) << 24 >> 24 };
  if (type === 'sight') return { counter: 0, age: clock - (read(TIMERL + s) | read(EXTRA + s) << 8) & 65535 };
  if (type === 'giantSpider') return { squirt: word(SQUIRT), hit: read(HITG) };
  if (type === 'shopkeeper') {
    const k = read(EXTRA + s) >> 3 & 7;
    return { bounced: !!(read(EXTRA + s) & 128), style: read(EXTRA + s) & 7, turn: read(TURN + k), firing: read(FIRE + k), hasGun: !!(read(GUN) >> k & 1), angered: !!(read(ANGRY) >> k & 1), hit: read(HITS + k) };
  }
  if (type === 'bullet') return { age: read(O.MTIME + s), counter: 0, enemyRound: !!(read(EXTRA + s) & 128) };
  if (type === 'damsel') return { hit: read(HITD), forSale: !!read(FORSALE), bounced: !!(read(EXTRA + s) & 128), hp: read(O.OHP + s) << 24 >> 24 };
  if (type === 'ghost') return { rx: read(RESTX), ry: read(RESTX + 1), active: false };   // the reference never says that it is awake
  return {};
}
const moreOf = o => o.type === 'giantSpider' ? { squirt: o.squirt, hit: o.hit } : o.type === 'damsel' ? { bounced: o.bounced, hit: o.hit, forSale: !!o.forSale, hp: Math.max(-128, o.hp) } : o.type === 'bullet' ? { age: Math.min(o.age, 128), enemyRound: !!o.enemyRound }
  : o.type === 'shopkeeper' ? { bounced: o.bounced, style: o.style > 7 ? 0 : o.style, turn: o.turn, firing: o.firing, hasGun: o.hasGun, angered: !!o.angered, hit: o.hit, hp: Math.max(-128, o.hp) } : o.type === 'ghost' ? { rx: o.rx, ry: o.ry } : o.type === 'caveman' ? { sight: o.sight || 0, bounced: o.bounced, counter: o.counter & 255, hp: Math.max(-128, o.hp) } : o.type === 'sight' ? { age: o.age } : {};
const plain = o => ({ type: o.type, x: o.x, y: o.y, vx: o.vx, vy: o.vy, status: o.status, counter: o.counter, facing: o.facing, hp: Math.max(-128, o.hp), active: o.active || !o.age && (o.type === 'bullet' || o.type === 'webBall'), source: o.source, ...moreOf(o) });

const HERO = { facing: 'H_FACE', x: 'H_X', y: 'H_Y', vx: 'H_VX', vy: 'H_VY', state: 'H_STATE', half: 'H_HALF', top: 'H_TOP', time: 'H_TIME', hp: 'H_HP', stunTimer: 'H_STIMER',
  stunned: 'H_STUN', dead: 'H_DEAD', fallTimer: 'H_FALL', invincible: 'H_INVINCIBLE', wallHurt: 'H_WALLHURT', bounced: 'H_BOUNCED' };
const ODDS = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];
const seen = {}, note = k => { seen[k] = (seen[k] || 0) + 1; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const full = Object.keys(hero).length;
if (full < 20) throw Error('hero names: ' + full);

let creatureSteps = 0, compared = 0, steps = 0, mostActive = 0;
function run(seed) {
  let s = seed * 0x9E3779B1 >>> 0 || 1;
  const rand = m => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % m; };   // the test's own chances
  const level = 1 + seed % 4, data = generate(seed, level), { cols, rows } = data;
  const kind = data.kind.slice();
  if (seed % 4 === 1) for (let i = 0; i < kind.length; i++) {   // the wall across from some traps becomes a trap too: it sees the arrow of the first
    const d = kind[i] === KIND.arrowRight ? 1 : kind[i] === KIND.arrowLeft ? -1 : 0;
    if (!d) continue;
    let k = i + d, free = 0; while (kind[k] === KIND.empty && free < 6) { k += d; free++; }
    if (free && kind[k] === KIND.brick && k % cols > 0 && k % cols < cols - 1 && kind.filter(k => k === KIND.arrowLeft || k === KIND.arrowRight).length < 12) { kind[k] = d > 0 ? KIND.arrowLeft : KIND.arrowRight; note('traps face to face'); i = Math.max(i, k); }
  }
  const map = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]));
  // random numbers of play, CONTRACTS.md, in the open
  let x = (seed ^ level * 0x9E37) & 65535 || 1, w = seed >>> 16 & 65535;
  const roll = m => { x = (x ^ x << 7) & 65535; x ^= x >>> 9; x = (x ^ x << 8) & 65535; w = w + 0x6487 & 65535; return Math.floor((x + w & 65535) * m / 65536); };
  for (let i = 0; i < (data.rolls || 0); i++) roll(1);

  const objects = [], items = [], h = H.createHero(data.start.col * 16 + 8, data.start.row * 16 + 8);
  const setCell = (c, r, k) => { const i = r * cols + c; if (kind[i] === k) return; kind[i] = k; map.cellFlags[i] = kindFlags[k]; cells.push([c, r]); };
  const cells = [];
  let born = 0;
  const world = { map, hero: h, get objects() { return [...objects, ...items]; }, held: null, exit: { x: data.end.col * 16 + 8, y: data.end.row * 16 + 8 }, rescued: 0, setKind: setCell, roll, level, time: 0, viewX: 0, viewY: 0, equipment: { spikeShoes: seed % 5 === 0 }, stats: { kills: 0 }, KIND, blood() {},
    drop(vx, vy) { const o = this.held; if (!o) return; if (o.x < 0 && C.has(o.type)) outside = true; o.held = false; o.vx = vx; o.vy = vy; this.held = null; note('let go by ' + o.type);
      if (o.slot !== undefined && C.has(o.type) && !(read(O.OFL + o.slot) & 1)) { write(MDIRTY, 1); note('let go just after the hero was moved far'); } },
    rescueDamsel(o) { o.held = false; o.x = this.exit.x; o.y = this.exit.y; o.vx = o.vy = 0; o.status = 4; o.counter = 16; this.rescued++; note('damsel at the exit'); },
    remove(o) { o.dead = true; if (this.held === o) { this.held = null; note('gone from his hands: ' + o.type); } },
    murderer: false, thiefLevel: 0, inShop: false, sameShop() { return this.inShop; },
    anger(from = h) {   // of reference/world.js: the nearest one, dead or alive
      const far = o => (o.x - from.x) ** 2 + (o.y - from.y) ** 2, all = objects.filter(o => o.type === 'shopkeeper' && !o.dead), k = all.sort((a, b) => far(a) - far(b))[0];
      if (k && all.length > 1) note(k.deadBody ? 'anger: the nearest of several is dead' : k.angered ? 'anger: the nearest of several knows' : `anger: ${k === all.toSorted((a, b) => a.id - b.id)[0] ? 'the first' : 'a later one'} of several, ${k.slot === undefined ? 'not made yet' : 'made'}`);
      if (k && !k.angered && !k.deadBody) { k.status = 2; k.angered = true; this.thiefLevel += this.thiefLevel ? 3 : 2; for (const p of this.objects) { p.cost = 0; p.forSale = false; } note('anger'); }
    },
    spawn(type, px, py, props = {}) {
      if (ITEMS[type]) { const o = { type, x: px, y: py, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, ...props }; items.push(o); forTraps.push(o); note(type + ' made'); return o; }
      const o = { id: born++, type, x: px, y: py, vx: 0, vy: 0, dead: false, age: 0, source: 255, ...C.init(type, roll, props), ...props };
      objects.push(o);
      return o;
    } };
  let outside = false;   // a body let go beyond the edge of the map: the console has no cells there
  const forTraps = [], arrowTrap = makeTraps(H, overlaps, H.math.scalar, h, map, forTraps, world.spawn), traps = [];
  kind.forEach((k, i) => { if (k === KIND.arrowLeft || k === KIND.arrowRight) traps.push({ x: i % cols * 16, y: (i / cols | 0) * 16, facing: k === KIND.arrowLeft ? -1 : 1, fired: false, dead: false }); });
  const camera = () => {
    world.viewX = clamp(h.x < world.viewX + 128 ? h.x - 128 : h.x > world.viewX + 192 ? h.x - 192 : world.viewX, 0, Math.max(0, cols * 16 - 320));
    world.viewY = clamp(h.y < world.viewY + 96 ? h.y - 96 : h.y > world.viewY + 144 ? h.y - 144 : world.viewY, 0, Math.max(0, rows * 16 - 240));
  };
  for (let i = 0; i < kind.length; i++) if (kind[i] === KIND.pushBlock) {
    kind[i] = KIND.empty; map.cellFlags[i] = 0;
    map.blocks.push({ x: i % cols * 16, y: (i / cols | 0) * 16, w: 16, h: 16, vy: 0, movable: true });
  }
  const list = [];
  let cavemen = data.things.filter((t, i) => i % 4 === 0 && t === THING.caveman).length;
  if (seed % 2) for (let i = 0; i < data.things.length && data.things[i]; i += 4) if (data.things[i] === THING.snake) {   // every other level gets more of them
    const k = rand(6);
    if (k < 2 && cavemen < 8) { data.things[i] = THING.caveman; cavemen++; } else if (k === 2) data.things[i] = THING.fakeBones;
    else {   // one giant spider and one damsel at most, and one shopkeeper, or in some levels up to eight, as in the black market
      const t = [THING.shopkeeper, THING.giantSpiderHang, THING.damsel][k - 3];
      if (data.things.filter((v, j) => j % 4 === 0 && v === t).length < (t === THING.shopkeeper ? seed % 32 === 5 ? 8 : 1 + seed % 16 % 5 : 1)) { data.things[i] = t; data.things[i + 3] = t === THING.damsel ? rand(2) : t === THING.shopkeeper ? rand(10) : 0; }
    }
  }
  for (let i = 0; i < data.things.length && data.things[i]; i += 4) if (PLACED.has(data.things[i])) {
    const t = things[data.things[i]], source = list.length / 4;
    world.spawn(NAMES[data.things[i]], data.things[i + 1] * 16 + t.dx, data.things[i + 2] * 16 + t.dy, { extra: data.things[i + 3], category: t.category, source });
    list.push(...data.things.slice(i, i + 4));
  }
  for (const o of objects) if (o.type === 'damsel' && o.extra === 1) { o.forSale = true; o.cost = 1; }
  if (seed % 7 === 0) world.thiefLevel = 2;
  const sleeping = new Map(objects.map(o => [o.source, JSON.stringify(plain(o))]));

  // the console's side
  n.prgRam.fill(0);
  n.prgRam.set(kind, 0);
  n.prgRam.set(list, THINGS - 0x6000);
  write(0xA3, cols); write(0xA4, rows);
  setWord(MRANDOM, x); setWord(MRANDOM + 2, w);
  const pieces = () => map.blocks.flatMap(b => b.movable ? [b] : [[12, 16], [0, 16], [12, 0], [0, 0]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })));   // as others see the boulder
  const putBlocks = () => { const list = pieces(); write(hero.H_BLOCKCOUNT, list.length); list.forEach((b, i) => { setWord(hero.H_BLOCKS + 4 * i, b.x); setWord(hero.H_BLOCKS + 4 * i + 2, b.y); });
    const off = list.map(b => (b.x | b.y) & 15 ? 1 : 0);   // the engine's list of those off the grid
    write(CROOKED, off.reduce((a, b) => a + b, 0));
    for (let i = 0; i < 8; i++) write(CROOKED + 1 + i, off.slice(8 * i, 8 * i + 8).reduce((a, b, k) => a | b << k, 0)); };
  putBlocks();
  command(1);
  if (read(MDIRTY) !== 1) throw Error('MOBS-INIT');
  if (read(TCOUNT) !== traps.length) throw Error('TRAPS-INIT');
  write(MSPIKES, Number(world.equipment.spikeShoes));
  if (FAR) write(sym.THROTTLE_ENABLED, 1);
  const putExit = () => { setWord(EXITX, world.exit.x); setWord(EXITX + 2, world.exit.y); };
  putExit();
  write(THIEF, world.thiefLevel);
  const give = (...v) => v.forEach((b, i) => write(GIVEN + i, b & 255));
  const made = o => o.slot !== undefined && !o.dead;
  const make = (type, code, px, py, vx, vy) => {   // the word for it, and the reference's spawn()
    give(px, px >> 8, py, py >> 8); setWord(sym['MT_SLOT'], code); command(5);
    const slot = read(sym['MT_SLOT']), o = world.spawn(type, px, py, vx === undefined ? {} : { vx, vy });
    o.slot = slot; write(O.OVXL + slot, o.vx & 255); write(O.OVXH + slot, o.vx >> 8 & 255); write(O.OVYL + slot, o.vy & 255); write(O.OVYH + slot, o.vy >> 8 & 255);
    note('word: make ' + type); return o;
  };
  const loose = () => map.blocks.filter(b => b.movable);
  let rock = null;
  const rolls = makeBoulder(H, overlaps, H.math.scalar, h, map, world, SOLID, BREAKABLE,
    b => { b.dead = true; map.blocks.splice(map.blocks.indexOf(b), 1); note('boulder: a push block crushed'); },
    (c, r) => { for (const p of traps) if (p.x === c * 16 && p.y === r * 16) { p.dead = true; p.justNow = true; note('boulder: a trap broken'); }
      for (const [i, is] of [[r * cols + c, 1], [(r - 1) * cols + c, kind[(r - 1) * cols + c] === KIND.spikes]]) if (is) { kind[i] = KIND.empty; map.cellFlags[i] = 0; }
      note('boulder: a wall broken'); });
  const clean = () => { for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1); for (let i = items.length - 1; i >= 0; i--) if (items[i].dead) items.splice(i, 1); };
  const adopt = () => { const fresh = []; for (let i = 0; i < 64; i++) if (read(O.OTYPE + i) && !(read(O.OFL + i) & 2)) fresh.push(i);   // things that a blow made: which slots
    for (const o of items) if (o.slot === undefined) o.slot = fresh.findLast(i => read(O.OTYPE + i) === ITEMS[o.type] && !items.some(p => p.slot === i) && wide('OVXL', 'OVXH', i) === o.vx && wide('OVYL', 'OVYH', i) === o.vy); };
  const ghostAt = seed % 3 ? -1 : 100 + rand(500);
  let letGo = 0, whipped = new Set(), lash = 0, whipType = 0;
  const blows = [null, null, null, null];
  let swept = false;
  const empty = (c, r) => { const i = r * cols + c; if (kind[i] === KIND.empty) return;
    for (const p of traps) if (p.x === c * 16 && p.y === r * 16) p.dead = true;
    kind[i] = KIND.empty; map.cellFlags[i] = 0; write(0x6000 + i, 0); write(MDIRTY, 1); };

  let pad = 0, hold = 0, shove = 0, shoved = null, shoveBy = 1, deadFor = 0;
  let parked = null;
  let quick = seed * 2654435761 >>> 0 || 1;       // numbers of its own, so that all the rest stays as it was
  const fast = n => { quick ^= quick << 13; quick ^= quick >>> 17; quick ^= quick << 5; quick >>>= 0; return quick % n; };
  let walled = null;
  for (let t = 0; t < STEPS; t++) {
    // --- hero, view, blocks, map: both sides get them ---
    if (!hold--) {
      hold = rand(22) + 1; pad = [0, H.PAD.LEFT, H.PAD.RIGHT, H.PAD.UP, H.PAD.DOWN][rand(5)];
      if (rand(4) === 0) pad |= H.PAD.A;
      if (rand(3) === 0) pad |= H.PAD.B;
    }
    world.time++;
    let still = null;                            // this block does not fall in this step
    const before = JSON.stringify(map.blocks);   // the hero pushes them too
    H.step(h, map, pad);
    if (h.time !== world.time) throw Error('the clocks differ');
    if (h.dead && ++deadFor > 60) { h.dead = false; h.hp = 4; deadFor = 0; }
    if (traps.length && rand(80) === 0) {   // him into a beam, or near it
      const p = traps[rand(traps.length)], hx = p.x + 8 + p.facing * (rand(110) + 8), hy = p.y + rand(40) - 12;
      if (hx > 24 && hx < cols * 16 - 24 && hy > 24 && hy < rows * 16 - 24 && !map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; h.vx = rand(3) ? rand(1000) - 500 : 0; h.vy = rand(3) ? rand(1500) - 500 : 0; h.state = H.STATE.FALLING; note('hero put near a trap'); }
    }
    const lies = objects.filter(o => o.type === 'fakeBones' && !o.status);
    if (lies.length && rand(60) === 0) {   // him where bones just wake or do not
      const p = lies[rand(lies.length)], hx = p.x + 8 + (rand(8) + 60) * (rand(2) ? 1 : -1), hy = p.y + 8 + rand(18) - 9;
      if (hx > 24 && hx < cols * 16 - 24 && !map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; h.vx = h.vy = 0; note('hero put near bones'); }
    }
    if (traps.length && rand(60) === 0) {   // something thrown there
      const p = traps[rand(traps.length)], type = rand(2) ? 'rock' : 'jar', tall = type === 'jar' ? 6 : 4;
      const o = { type, x: clamp(p.x + 8 + p.facing * (rand(130) + 8), 8, cols * 16 - 8), y: clamp(p.y + rand(50) - 20, 8, rows * 16 - 8), vx: rand(3) ? rand(2000) - 1000 : 0, vy: 0, half: 4, top: tall, bottom: tall };
      let slot = 0; while (slot < 64 && read(O.OTYPE + slot)) slot++;
      if (slot < 64) { for (let i = 0; i < 24; i++) write(O.OTYPE + i * 64 + slot, 0); o.slot = slot; items.push(o); write(O.OTYPE + slot, ITEMS[type]); write(O.OFL + slot, 1); write(WIDTH + slot, 8); write(HEIGHT + slot, 2 * tall); note('things thrown'); }
      const b = loose()[rand(loose().length)], by = p.y + [-8, -7, 8, 9][rand(4)], bx = p.x + p.facing * (16 + rand(80));
      if (rand(3) === 0 && b && !map.hit(bx, by, 16, 16, 1, b)) { b.x = bx; b.y = by; b.vy = 0; still = b; note('blocks put before a trap'); }
    }
    if (rand(90) === 0) {
      const near = objects[rand(Math.max(1, objects.length))];
      for (let k = 0; near && k < 20; k++) {
        const under = near.type === 'spiderHang' && k < 15;   // at the edges of where it drops
        const hx = clamp(near.x + 8 + (under ? rand(20) - 10 : rand(140) - 70), 24, cols * 16 - 24), hy = clamp(near.y + (under ? 100 + rand(20) : rand(140) - 60), 24, rows * 16 - 24);
        if (map.hit(hx - 5, hy - 8, 10, 16)) continue;
        h.x = hx; h.y = hy; h.vx = 0; h.vy = rand(1500) - 500; h.state = H.STATE.FALLING; h.fallTimer = rand(40); h.invincible = rand(3) ? 0 : 10;
        note('hero put near a creature'); break;
      }
    }
    if (rand(70) === 0) {   // him over a caveman, falling: to stun and kill
      const at = objects.filter(o => o.type === 'caveman' || o.type === 'skeleton'), p = at[rand(Math.max(1, at.length))];
      if (p && p.active) { const hx = p.x + 8 + rand(26) - 13, hy = p.y - 6 - rand(16); if (!map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; h.vx = 0; h.vy = 512 + rand(1000); h.state = H.STATE.FALLING; h.fallTimer = rand(20); h.invincible = 0; note('hero put over a caveman or skeleton'); } }
    }
    let look = null;
    if (rand(20) === 0) {   // a caveman's look at him, where another caveman above the view is not made yet but near enough
      const made = new Set(); for (let i = read(MCOUNT); i--;) made.add(read(O.OSOURCE + read(MORDER + i)));
      const p = objects.find(o => o.type === 'caveman' && !made.has(o.source) && o.status !== 2);
      if (p) for (let k = 0; k < 12 && !look; k++) {
        const hx = clamp(p.x + rand(100) - 40, 24, cols * 16 - 24), hy = p.y + 96 + 20 + rand(8);
        if (hy < rows * 16 - 160 && hy < world.viewY + 96 && !map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; h.vx = h.vy = 0; h.state = H.STATE.FALLING; look = { x: hx - 2, y: hy - 8 }; }
      }
    }
    camera();
    if (!shove && loose().length && rand(40) === 0) { shoved = loose()[rand(loose().length)]; shove = rand(40) + 1; shoveBy = rand(2) ? 1 : -1; }
    if (shove) { shove--; map.push(shoved, shoveBy); }
    if (process.env.WALLED && t % 9 === 0 && loose().length) {   // WALLED=1: a block into a caveman, at any pixel: he stands, or has just been stunned or killed
      const all = objects.filter(o => o.type === 'caveman' && !o.dead && !o.held && o.active), o = all[rand(all.length || 1)], b = loose()[0];
      if (o && !(o.status < 98 && rand(4))) { b.x = o.x + rand(32) - 16; b.y = o.y + rand(36) - 16; b.vy = 0; still = b; walled = o; }
    }
    if (walled && walled.dead) { note('caveman walled in'); walled = null; }
    if (rand(150) === 0 && loose().length && objects.length) {   // a block over a creature, on the grid or not
      const b = loose()[rand(loose().length)], at = objects[rand(objects.length)], grid = rand(2) ? -16 : -1;
      const bx = at.x + rand(24) - 12 & grid, by = at.y + rand(24) - 12 & grid;
      if (!map.hit(bx, by, 16, 16, 1, b)) { b.x = bx; b.y = by; b.vy = 0; if (grid === -16) still = b; note('block put over a creature'); }
    }
    for (const b of loose()) if (b !== still) {   // one on the grid stays there for this step
      const fall = H.gap(map, b.x, b.y, 16, 16, 'y', Math.max(1, Math.round(b.vy / 256)), 1, b).distance;
      b.y += fall; b.vy = fall ? Math.min(2048, b.vy + 154) : 0;
    }
    if (JSON.stringify(map.blocks) !== before) { putBlocks(); write(MDIRTY, 1); note('steps with a block moving'); }
    if (seed % 3 === 0 && !rock && t > 30 && rand(60) === 0) for (let k = 0; k < 20; k++) {   // the boulder, near him or a creature
      const at = rand(3) && objects.length ? objects[rand(objects.length)] : h, bx = clamp(at.x + rand(160) - 80, 34, cols * 16 - 34), by = clamp(at.y - rand(80), 34, rows * 16 - 34);
      if (k < 19 && map.hit(bx - 14, by - 16, 28, 32)) continue;
      const body = { x: bx - 14, y: by - 16, w: 28, h: 32, movable: false };
      [bx, by].forEach((v, i) => setWord(sym['MT_ARGS'] + 2 * i, v)); command(13);
      map.blocks.push(body); rock = { type: 'boulder', x: bx, y: by, vx: 0, vy: 0, half: 14, top: 16, bottom: 16, solidRect: body }; note('boulder made'); if (!h.dead && !rand(2)) h.hp = 98 + rand(4); break;
    }
    if (rock && rand(200) === 0) {   // other speeds than those of its own
      rock.vx = rand(2400) - 1200; rock.vy = rand(3000) - 1500; if (!rand(3)) rock.vx = [256, -256, 255, -255, 128, -128, 150, -50][rand(8)];
      setWord(sym['BOULDER'] + 4, rock.vx); setWord(sym['BOULDER'] + 6, rock.vy); note('boulder pushed');
    }
    if (rock && rand(400) === 0) { command(14); map.blocks.splice(map.blocks.indexOf(rock.solidRect), 1); rock = null; note('boulder blown away'); }
    if (rand(120) === 0 && objects.length) {
      let at = objects[rand(objects.length)];
      if (traps.length && rand(2)) {   // the walls between a trap and a sleeper, if there are any
        const p = traps[rand(traps.length)], o = objects.find(o => !o.active && (o.vx || o.vy) && Math.abs(o.y - p.y) < 16 && Math.abs(o.x - p.x) < 110);
        at = o ? { x: (o.x + p.x) / 2, y: p.y } : { x: p.x + 24 * p.facing, y: p.y };
        if (o && !p.fired && !p.dead) note('blasts between a trap and a sleeper');
      }
      const c0 = (at.x >> 4) + rand(5) - 2, r0 = (at.y >> 4) + rand(5) - 2;
      for (let r = r0; r < r0 + 2; r++) for (let c = c0; c < c0 + 2; c++) if (c > 0 && r > 0 && c < cols - 1 && r < rows - 1 && map.flags(c, r) & 2) {
        empty(c, r);
        if (kind[(r - 1) * cols + c] === KIND.spikes) empty(c, r - 1);
      }
      note('blasts');
    }
    // --- what he carries: a stunned or dead one, or a thing ---
    if (world.held && --letGo <= 0) {
      const o = world.held; world.drop(rand(2000) - 1000, rand(1500) - 1000); write(HOLDS, 255); write(HOLDS + 1, 255);
      for (const [k, v] of [['OVXL', o.vx], ['OVYL', o.vy]]) { write(O[k] + o.slot, v & 255); write(O[k] + 64 + o.slot, v >> 8 & 255); }
      note('thrown: ' + o.type);
    }
    if (!world.held && !h.dead && rand(40) === 0) {
      const can = [...objects.filter(o => o.active && o.slot !== undefined && !o.dead && (o.type === 'damsel' ? o.status !== 4 : o.status >= 98)), ...items.filter(o => o.type === 'rock')], o = can[rand(Math.max(1, can.length))];
      if (o) { world.held = o; o.held = true; letGo = rand(260) + 1; setWord(HOLDS, o.slot); note('carried: ' + o.type); }
    }
    const lady = objects.find(o => o.type === 'damsel' && o.active);
    if (lady && rand(150) === 0) { world.exit = { x: lady.x + rand(40) - 20, y: lady.y + rand(20) - 10 }; putExit(); }
    if (lady && lady.slot !== undefined && lady.hp > 0 && !lady.held && [0, 1].includes(lady.status) && !lady.vx && !lady.vy && rand(40) === 0) {
      const edge = [-8, -7, 7, 8]; world.exit = { x: lady.x + edge[rand(4)], y: lady.y + (rand(2) ? edge[rand(4)] : 0) }; putExit(); note('exit at the edge of her reach');
    }
    const hanger = objects.find(o => o.type === 'giantSpiderHang' && o.slot !== undefined && o.hp === 10);
    if (hanger && rand(400) === 0) { hanger.hp = 5; write(O.OHP + hanger.slot, 5); note('giant spider hurt as it hangs'); }
    // --- rare states brought about, the same on both sides ---
    if (hanger && hanger.active && !h.dead && rand(60) === 0) {
      const hx = hanger.x + 16 + rand(20) - 10, hy = hanger.y - 4 + rand(6);
      if (hy > 24 && !map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; h.vx = 0; h.vy = 512; h.state = H.STATE.FALLING; h.fallTimer = 150 + rand(60); h.invincible = 0; note('hero far down onto the hanging giant'); }
    }
    const big = objects.find(o => o.type === 'giantSpider' && o.active && o.slot !== undefined && !o.dead);
    if (big && big.squirt > 40 && rand(90) === 0) { big.squirt = rand(30); setWord(SQUIRT, big.squirt); note('web soon'); }
    if (big && rand(250) === 0) { big.vx = rand(5000) - 2500; write(O.OVXL + big.slot, big.vx & 255); write(O.OVXH + big.slot, big.vx >> 8 & 255); note('giant spider pushed'); }
    if (big && rand(200) === 0) {   // it, in a tunnel as high as itself, with a wall at one end or both
      const c0 = (big.x >> 4) - 1, r0 = big.y >> 4;
      if (c0 > 1 && c0 + 5 < cols - 1 && r0 > 2 && r0 + 2 < rows - 1) {
        const ends = 1 + rand(3), solid = (c, r) => { const i = r * cols + c; if (map.flags(c, r) & 2) return; kind[i] = KIND.brick; map.cellFlags[i] = kindFlags[KIND.brick]; write(0x6000 + i, KIND.brick); };
        for (let r = r0; r < r0 + 2; r++) for (let c = c0; c < c0 + 5; c++) empty(c, r);
        for (let c = c0; c < c0 + 5; c++) { solid(c, r0 - 1); solid(c, r0 + 2); }
        for (let r = r0; r < r0 + 2; r++) { if (ends & 1) solid(c0 + 4, r); if (ends & 2) solid(c0 - 1, r); }
        big.x = c0 * 16 + 16; big.y = r0 * 16;
        for (const [k, v] of [['OXL', big.x], ['OYL', big.y]]) { write(O[k] + big.slot, v & 255); write(O[k] + 64 + big.slot, v >> 8); }
        write(MDIRTY, 1); note('giant spider put in a tunnel');
      }
    }
    if (lady && lady.slot !== undefined && !lady.held && lady.status !== 4 && rand(70) === 0) {
      const to = [1, 1, 1, 2, 98, 6, 5][rand(7)];
      if (lady.hp > 0) {
        lady.status = to; lady.counter = [0, 0, 120, 0, 0, 0, 20][to] || 1 + rand(60); lady.vx = rand(2000) - 1000; lady.vy = -rand(1500);
        write(O.MSTAT + lady.slot, to); write(O.MTIME + lady.slot, lady.counter);
        for (const [k, v] of [['OVXL', lady.vx], ['OVYL', lady.vy]]) { write(O[k] + lady.slot, v & 255); write(O[k] + 64 + lady.slot, v >> 8 & 255); }
        note('damsel set to ' + to);
        if (rand(2)) {   // a web about her
          const c = (lady.x >> 4) + rand(3) - 1, r = (lady.y >> 4) + rand(3) - 1, i = r * cols + c;
          if (kind[i] === KIND.empty) { kind[i] = KIND.web; map.cellFlags[i] = kindFlags[KIND.web]; write(0x6000 + i, KIND.web); write(MDIRTY, 1); note('web put near the damsel'); }
        }
      }
    }
    if (t === ghostAt) {
      make('ghost', 0xE3, h.x > cols * 8 ? world.viewX + 328 : Math.max(0, world.viewX - 32), world.viewY + 120); note('ghosts');
    }
    // --- blows, new creatures, questions: the words for the items' code ---
    if (rand(50) === 0) world.inShop = !world.inShop;
    const awake = objects.filter(o => made(o) && o.active);
    // 14 to 27 pixels a step, left, right, up and down, whole ones and parts: pellets give their speed to a body and to one that outlives them, and it passes one or two columns at once
    if (fast(10) === 0) {
      const can = awake.filter(o => !o.held && (o.status >= 98 || ['caveman', 'shopkeeper', 'giantSpider'].includes(o.type) || o.type === 'damsel' && o.status !== 4)), bodies = can.filter(o => o.status >= 98), from = bodies.length && fast(4) ? bodies : can, o = from[fast(Math.max(1, from.length))];
      if (o) {
        const speed = () => (fast(2) ? 1 : -1) * ((14 + fast(14)) * 256 + (fast(2) ? 0 : fast(256))), axis = fast(3);
        if (axis !== 1) o.vx = speed(); if (axis !== 0) o.vy = speed();
        for (const [k, v] of [['OVXL', o.vx], ['OVYL', o.vy]]) { write(O[k] + o.slot, v & 255); write(O[k] + 64 + o.slot, v >> 8 & 255); }
        note('fast: ' + (o.status >= 98 ? 'a body' : 'one that lives') + (axis !== 1 ? o.vx < 0 ? ', left' : ', right' : '') + (axis ? o.vy < 0 ? ', up' : ', down' : ''));
      }
    }
    if (fast(30) === 0 && objects.length < 30) {   // two to five pellets at once: one knocks the gun out of his hands, the next may kill him in the same step
      const can = awake.filter(o => !o.held && o.hp > 0 && !o.deadBody && ['shopkeeper', 'skeleton', 'giantSpider'].includes(o.type)), sellersFirst = can.filter(o => o.type === 'shopkeeper' && o.hasGun), from = sellersFirst.length ? sellersFirst : can, o = from[fast(Math.max(1, from.length))], side = fast(2) ? 1 : -1;
      if (o && o.x > 48 && o.x < cols * 16 - 64) {
        if (o.type === 'shopkeeper') { o.hp = 1 + fast(10); write(O.OHP + o.slot, o.hp); }
        for (let k = 2 + fast(4); k--;) make('bullet', 0xE6, o.x + 8 - side * (4 + fast(24)), o.y + 4 + fast(9), side * (1536 + fast(1024)), 0);
        note('several pellets at a ' + o.type);
      }
    }
    if (awake.length && rand(45) === 0) {
      const own = awake.filter(o => ['shopkeeper', 'damsel', 'giantSpider', 'caveman'].includes(o.type)), from = rand(2) && own.length ? own : awake;
      const o = from[rand(from.length)], source = [0, 0, 1, 2, 4, 4, 5, 6, 7][rand(9)], amount = [1, 2, 2, 1, 1, 4, 4 + rand(7), 99][source], fromX = o.x + 8 + rand(40) - 20, was = o.type;
      give(fromX, fromX >> 8, amount, source); setWord(sym['MT_SLOT'], o.slot); command(3);
      C.hit(o, world, amount, ['whip', 'machete', 'mattock', 'stomp', 'projectile', 'bullet', 'bomb', 'teleport'][source], fromX);
      note(`word: hit ${was} by ${source}${o.dead ? ', gone' : ''}`);
      clean(); adopt();
    }
    const ware = awake.find(o => o.type === 'damsel' && made(o) && o.status !== 4), hers = objects.find(o => o.type === 'shopkeeper' && !o.dead && !o.deadBody && !o.angered);
    if (ware && hers && rand(60) === 0) {   // for sale, and cut with a machete: he minds only when she is dead
      if (ware.hp > 0) { ware.hp = 1 + rand(4); write(O.OHP + ware.slot, ware.hp); }
      ware.cost = 1; ware.forSale = true; write(FORSALE, 1); ware.hit = 0; write(HITD, 0);
      const level = world.thiefLevel, fromX = ware.x + rand(20) - 10;
      give(fromX, fromX >> 8, 2, 1); setWord(sym['MT_SLOT'], ware.slot); command(3); C.hit(ware, world, 2, 'machete', fromX);
      note('machete on her, for sale: ' + (ware.hp > 0 ? 'lives' : ware.hp ? 'below 0' : 'at 0') + (world.thiefLevel > level ? ', he is angry' : ', he is calm')); clean(); adopt();
    }
    if (parked && t >= parked.at) {
      const { o, slot } = parked; parked = null;
      if (objects.includes(o) && !o.active && !o.vx && !o.vy && read(O.OSOURCE + slot) === o.source && read(O.OTYPE + slot)) {
        const fromX = o.x + (rand(2) ? -4 : 20);
        give(fromX, fromX >> 8, 1, 4); setWord(sym['MT_SLOT'], slot); command(3); C.hit(o, world, 1, 'projectile', fromX); note('blow to a sleeper before a trap'); clean(); adopt();
      }
    }
    if (awake.length && rand(50) === 0) {
      const o = awake[rand(awake.length)], [type, code, ...v] = [['spider', 0xE0, rand(1024) - 512, -rand(900)], ['snake', THING.snake], ['webBall', 0xE5], ['skeleton', 0xE2], ['bullet', 0xE6, (rand(2) ? 1 : -1) * (1500 + rand(1000)), rand(512) - 256], ['bullet', 0xE6, (rand(2) ? 1 : -1) * (1500 + rand(1000)), 0]][rand(6)];
      const px = o.x + rand(100) - 50, py = o.y + rand(20) - 4;
      if (px > 16 && px < cols * 16 - 32 && py > 16 && py < rows * 16 - 32 && objects.length < 30) make(type, code, px, py, ...v);
    }
    if (rand(12) === 0) {
      const o = awake[rand(Math.max(1, awake.length))] || h, b = { x: Math.max(0, o.x + rand(60) - 30), y: Math.max(0, o.y + rand(60) - 30), w: 1 + rand(60), h: 1 + rand(40) };
      give(b.x, b.x >> 8, b.y, b.y >> 8, b.w, b.h); command(4);
      const got = Array.from({ length: read(sym['MT_SLOT']) }, (_, i) => read(sym['MT_LIST'] + i)).join(), want = objects.filter(p => made(p) && p.category === 'creature' && overlaps({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }, b)).map(p => p.slot).join();
      if (got !== want) throw Error(`seed ${seed} step ${t}: found ${got}, not ${want}`);
      compared++; note('word: find ' + (want ? 'some' : 'none'));
    }
    // Blasts at the left and upper edge of the level: is a creature on each side in the box that IG-BLAST-BOX gives, cut at 0?
    // The box as it was before, beginning below 0, has to find the same ones. (item-game.js compares that box itself.)
    if (!swept && awake.filter(made).length) {
      swept = true;
      const o = awake.filter(made)[0], at = { x: o.x, y: o.y }, put = (x, y) => { [[O.OXL, x], [O.OXH, x >> 8], [O.OYL, y], [O.OYH, y >> 8]].forEach(([a, v]) => write(a + o.slot, v & 255)); o.x = x; o.y = y; };
      const list = b => { give(b.x, b.x >> 8, b.y, b.y >> 8, b.w, b.h); command(4); return Array.from({ length: read(sym['MT_SLOT']) }, (_, i) => read(sym['MT_LIST'] + i)).join(); };
      for (const axis of ['x', 'y']) for (let p = 8; p <= 28; p++) for (const [dx, dy, w, h] of [[-13, -12, 25, 24], [-19, -19, 38, 38], [-24, -22, 48, 44]]) for (const d of [-20, -9, 9, 20]) {
        const px = axis === 'x' ? p : 300, py = axis === 'y' ? p : 300, b = { x: px + dx, y: py + dy, w, h };
        const x = px + (axis === 'x' ? d : 0) - o.ox - (o.w >> 1), y = py + (axis === 'y' ? d : 0) - o.oy - (o.h >> 1); if (x < 0 || y < 0) continue;
        put(x, y);
        const cx = Math.max(0, b.x), cy = Math.max(0, b.y), cut = { x: cx, y: cy, w: b.x + w - cx, h: b.y + h - cy };
        const want = objects.filter(q => made(q) && q.category === 'creature' && overlaps({ x: q.x + q.ox, y: q.y + q.oy, w: q.w, h: q.h }, b)).map(q => q.slot).join();
        for (const [name, box] of [['cut', cut], ['whole', b]]) { const got = list(box); if (got !== want) throw Error(`seed ${seed} step ${t}: ${name} blast box at ${px},${py}, ${w} wide, ${o.type} at ${x},${y}: found ${got}, not ${want}`); }
        compared++; note('blast at the edge: ' + o.type + (d < 0 ? ' before it, ' : ' behind it, ') + (want.split(',').includes(String(o.slot)) ? 'hit' : 'missed'));
      }
      put(at.x, at.y);
    }
    if (rand(objects.filter(o => o.type === 'shopkeeper').length > 1 ? 150 : 700) === 0) {
      const o = rand(2) && awake.filter(made).length ? awake.filter(made)[0] : h; setWord(hero.H_X, h.x); setWord(hero.H_Y, h.y); setWord(sym['MT_SLOT'], o === h ? 255 : o.slot); command(6); world.anger(o); }
    if (rand(3000) === 0) { setWord(sym['MT_SLOT'], 254); command(6); note('anger: all'); for (const o of objects.filter(o => o.type === 'shopkeeper')) world.anger(o); }
    // --- the same as the items' code asks for it: whip and blast boxes, each creature once; a creature out of a jar ---
    const boxes = (op, marks, b, amount, source, fromX) => {
      [b.x, b.y].forEach((v, i) => setWord(0x608 + 2 * i, v)); [b.w, b.h].forEach((v, i) => setWord(0x60C + 2 * i, v));
      const kept = n.ram.slice(0, 0x3C).join(), from = n.cycles; command(op); cost('box of whip or blast, all', n.cycles - from);
      if (n.ram.slice(0, 0x3C).join() !== kept) throw Error('the items\' numbers are lost');
      for (const o of objects.slice()) if (made(o) && o.category === 'creature' && !marks.has(o.id) && overlaps({ x: o.x + o.ox, y: o.y + o.oy, w: o.w, h: o.h }, b)) {
        marks.add(o.id); C.hit(o, world, source === 'bomb' && o.type === 'damsel' ? 100 : amount, source, fromX); note('box: ' + source + ' hits ' + o.type);
        if (source === 'bomb' && world.held === o) { world.held = null; o.held = false; note('box: blown out of his hands'); }
      } else if (made(o) && marks.has(o.id)) note('box: not twice');
      clean(); adopt();
    };
    const target = awake.filter(made)[0] && awake.filter(made)[rand(awake.filter(made).length)];
    if (target && rand(90) === 0) { command(8); whipped = new Set(); lash = 4; whipType = rand(3); }
    if (target && lash && lash--) {
      setWord(hero.H_X, h.x); write(sym.MOBS_WEAPON, whipType);
      boxes(9, whipped, { x: Math.max(0, target.x + rand(40) - 20), y: Math.max(0, target.y + rand(24) - 6), w: 16, h: 6 }, whipType ? 2 : 1, ['whip', 'machete', 'mattock'][whipType], h.x);
    }
    const spare = Array.from({ length: 64 }, (_, i) => i).find(i => !read(O.OTYPE + i));
    for (const i of [0, 1, 2, 3]) {
      if (target && !blows[i] && rand(300) === 0) { blows[i] = { x: Math.max(30, target.x + rand(60) - 20), y: Math.max(30, target.y + rand(50) - 20), frame: 0, marks: new Set() }; n.ram[0x2E] = 1 << i; command(10); }
      const p = blows[i]; if (!p || spare === undefined) continue;
      if (p.frame % 3 === 0) { const [dx, dy, bw, bh] = [[-13, -12, 25, 24], [-19, -19, 38, 38], [-24, -22, 48, 44]][p.frame / 3];
        n.ram[0x2E] = 1 << i; n.ram[0x0A] = spare; write(O.OXL + spare, p.x & 255); write(O.OXH + spare, p.x >> 8);
        boxes(11, p.marks, { x: p.x + dx, y: p.y + dy, w: bw, h: bh }, 30, 'bomb', p.x); }
      if (++p.frame > 6) blows[i] = null;
    }
    if (target && rand(150) === 0 && objects.length < 30) {
      const [type, code] = rand(2) ? ['snake', THING.snake] : ['spider', 0xE0], at = [target.x + rand(40) - 20, target.y, (rand(4) - rand(4)) * 256, -512];
      if (at[0] > 16 && at[1] > 16 && at[0] < cols * 16 - 32 && at[1] < rows * 16 - 32) { [code, ...at].forEach((v, i) => setWord(sym.MT_ARGS + 2 * i, v)); const kept = n.ram.slice(0, 0x3C).join(); command(12);
        if (n.ram.slice(0, 0x3C).join() !== kept) throw Error('the items\' numbers are lost');
        const o = world.spawn(type, at[0], at[1], { vx: at[2], vy: at[3] }); o.slot = word(sym.MT_SLOT); note('box: ' + type + ' out of a jar'); }
    }
    const sellers = objects.filter(o => o.type === 'shopkeeper' && made(o) && o.active), seller = sellers[rand(sellers.length || 1)];
    if (seller && rand(70) === 0) {   // the hero near him, now and then on him
      const hx = seller.x + 8 + rand(rand(2) ? 180 : 40) - (rand(2) ? 90 : 20), hy = seller.y + 8 + rand(24) - 12;
      if (hx > 24 && hx < cols * 16 - 24 && !map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; h.vx = 0; h.vy = rand(1000); h.state = rand(2) ? H.STATE.FALLING : h.state; h.fallTimer = rand(40); h.invincible = rand(3) ? 0 : 10; note('hero put near the shopkeeper'); camera(); }
    }
    const guns = items.filter(o => o.type === 'shotgun' && o.slot !== undefined);
    if (seller && !seller.hasGun && seller.status === 2 && !seller.held && guns.length === 1 && rand(4) === 0) { const o = guns[0]; o.x = seller.x + 8 + rand(30) - 15; o.y = seller.y + 8 + rand(30) - 15; o.vx = o.vy = 0; note('shotgun put near him'); }
    for (const o of items) if (o.type === 'rock' && o.cost === undefined && !world.objects.some(p => p.angered)) o.cost = rand(2);
    if (seller && !seller.angered && !seller.held && world.held && !world.thiefLevel && !world.murderer && [0, 1, 4].includes(seller.status) && rand(12) === 0) {   // unpaid in his shop: he follows
      world.held.cost = 1; if (world.held.type === 'damsel') { world.held.forSale = true; write(FORSALE, 1); }   // hers go together in reference/world.js
      world.inShop = true; seller.status = 0; write(O.MSTAT + seller.slot, 0); letGo = 60 + rand(200);
      const hx = seller.x + 8 + rand(160) - 80, hy = seller.y + 8 + rand(6) - 3;
      if (!map.hit(hx - 5, hy - 8, 10, 16)) { h.x = hx; h.y = hy; camera(); }
      note('unpaid thing in the shop');
    }
    write(COSTS, world.held?.cost ? world.inShop ? 0x81 : 1 : 0);
    let shopMask = 0;
    if (world.held?.cost && world.inShop) {
      for (const o of objects) {
        if (o.type !== 'shopkeeper' || o.dead) continue;
        // MOBS-INIT assigns the shop number in the creation record before the keeper wakes.
        const extra = made(o) ? read(EXTRA + o.slot) : read(THINGS + 4 * o.source + 3);
        if ((extra & 7) !== 6) shopMask |= 1 << (extra >> 3 & 7);
      }
    }
    write(0x7206, shopMask);
    if (seller && seller.status === 2 && !seller.held && seller.active && !guns.length && rand(40) === 0) {   // his gun lies on the ground near him
      const o = { type: 'shotgun', x: seller.x + 8 + rand(50) - 25, y: seller.y + 8 + rand(50) - 25, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, slot: 0 };
      while (o.slot < 64 && read(O.OTYPE + o.slot)) o.slot++;
      if (o.slot < 64 && o.x > 16 && o.y > 16 && o.x < cols * 16 - 16) { for (let i = 0; i < 24; i++) write(O.OTYPE + i * 64 + o.slot, 0); items.push(o); write(O.OTYPE + o.slot, ITEMS[o.type]); write(O.OFL + o.slot, 1); write(WIDTH + o.slot, 8); write(HEIGHT + o.slot, 8);
        seller.hasGun = false; write(GUN, read(GUN) & ~(1 << (read(EXTRA + seller.slot) >> 3 & 7))); note('gun put on the ground'); }
    }
    if (seller && seller.status === 2 && !seller.held && seller.active && items.filter(o => o.type === 'shotgun').length < 2 && fast(25) === 0) {   // two or three under him, in any slots: he takes the oldest
      for (let k = 2 + fast(2); k--;) {
        const o = { type: 'shotgun', x: seller.x + 8 + fast(24) - 12, y: seller.y + 8 + fast(20) - 10, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, slot: fast(64), rests: !fast(2) };   // rests: a part of the background
        for (let i = 0; i < 64 && read(O.OTYPE + o.slot); i++) o.slot = o.slot + 1 & 63;
        if (read(O.OTYPE + o.slot) || o.x < 17 || o.y < 17 || o.x > cols * 16 - 17) continue;
        for (let i = 0; i < 24; i++) write(O.OTYPE + i * 64 + o.slot, 0); items.push(o); write(O.OTYPE + o.slot, ITEMS[o.type]); write(O.OFL + o.slot, o.rests ? 5 : 1); write(WIDTH + o.slot, 8); write(HEIGHT + o.slot, 8);
      }
      seller.hasGun = false; write(GUN, read(GUN) & ~(1 << (read(EXTRA + seller.slot) >> 3 & 7))); note('several guns under him');
    }
    const order = items.filter(o => o.slot !== undefined && !o.fallen); write(0x71DA, order.length); order.forEach((o, i) => write(0x7190 + i, o.slot));   // IG_COUNT, IG_ORDER
    const haunt = objects.find(o => o.type === 'ghost');
    if (haunt && rand(60) === 0) {   // a gem on its way
      const o = { type: ['emeraldBig', 'sapphireBig', 'rubyBig'][rand(3)], x: haunt.x + rand(60) - 20, y: haunt.y + rand(60) - 20, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, slot: 0 };
      while (o.slot < 64 && read(O.OTYPE + o.slot)) o.slot++;
      if (o.slot < 64 && o.x > 16 && o.y > 16 && o.x < cols * 16 - 16) { for (let i = 0; i < 24; i++) write(O.OTYPE + i * 64 + o.slot, 0); items.push(o); write(O.OTYPE + o.slot, ITEMS[o.type]); write(O.OFL + o.slot, 1); write(WIDTH + o.slot, 8); write(HEIGHT + o.slot, 8); note('gems near the ghost'); }
    }
    for (let i = items.length - 1; i >= 0; i--) {   // the items' code: plain flight, gone in a wall or now and then
      const o = items[i];
      if (o.held) { if (!o.known) for (const [k, v] of [['OXL', o.x], ['OYL', o.y], ['OVXL', o.vx], ['OVYL', o.vy]]) { write(O[k] + o.slot, v & 255); write(O[k] + 64 + o.slot, v >> 8 & 255); } o.known = true; continue; }
      if (o.moved) { o.x += o.vx >> 8; o.y += o.vy >> 8; if (o.type !== 'arrow') o.vy = Math.min(2048, o.vy + 154); }
      o.moved = true;
      if (map.point(o.x, o.y) || rand(60) === 0) { items.splice(i, 1); write(O.OTYPE + o.slot, 0); write(O.OFL + o.slot, 0); continue; }
      for (const [k, v] of [['OXL', o.x], ['OYL', o.y], ['OVXL', o.vx], ['OVYL', o.vy]]) { write(O[k] + o.slot, v & 255); write(O[k] + 64 + o.slot, v >> 8 & 255); }
    }
    if (traps.length && !parked && rand(60) === 0) {   // a caveman who sleeps and stands still there, hit a little later
      const p = traps[rand(traps.length)], slot = Array.from({ length: read(MCOUNT) }, (_, i) => read(MORDER + i)).find(i => NAMES[read(O.OTYPE + i)] === 'caveman' && !(read(O.OFL + i) & 1) && read(O.OSOURCE + i) < 255);
      const o = slot !== undefined && objects.find(o => o.source === read(O.OSOURCE + slot)), nx = p.x + p.facing * (rand(60) + 20);
      if (o && !o.active && !p.fired && !p.dead && o.hp > 1 && nx > 16 && nx < cols * 16 - 32 && !map.hit(nx + 2, p.y, 12, 16)) {
        o.x = nx; o.y = p.y; o.vx = o.vy = 0;
        for (const [k, v] of [['OXL', o.x], ['OYL', o.y], ['OVXL', 0], ['OVYL', 0]]) { write(O[k] + slot, v & 255); write(O[k] + 64 + slot, v >> 8); }
        write(MDIRTY, 1); parked = { o, slot, at: t + 2 };
      }
    }
    if (traps.length && rand(100) === 0) {   // a sleeper before a trap; the map then counts as changed
      const p = traps[rand(traps.length)], slot = Array.from({ length: read(MCOUNT) }, (_, i) => read(MORDER + i)).find(i => ['snake', 'caveman'].includes(NAMES[read(O.OTYPE + i)]) && !(read(O.OFL + i) & 1) && read(O.OSOURCE + i) < 255);
      const o = slot !== undefined && objects.find(o => o.source === read(O.OSOURCE + slot)), nx = p.x + p.facing * (rand(100) + 16);
      if (o && !o.active && (o.vx || o.vy) && nx > 16 && nx < cols * 16 - 32 && !map.hit(nx + 2, p.y, 12, 16)) {
        o.x = nx; o.y = p.y;
        for (const [k, v] of [['OXL', o.x], ['OYL', o.y]]) { write(O[k] + slot, v & 255); write(O[k] + 64 + slot, v >> 8); }
        write(MDIRTY, 1); note('sleepers put before a trap');
      }
    }
    for (const [key, name] of Object.entries(HERO)) setWord(hero[name], Number(h[key]));
    write(hero.H_LYING, Number(h.lying));
    ODDS.forEach((p, i) => write(hero.H_PHASES + i, h.time % p));
    setWord(LOGICX, world.viewX); setWord(LOGICY, world.viewY);

    if (look) {
      let slot = 0; while (slot < 64 && read(O.OTYPE + slot)) slot++;
      if (slot < 64) {
        const o = world.spawn('sight', look.x, look.y, { vx: 2560 });
        for (let i = 0; i < 24; i++) write(O.OTYPE + i * 64 + slot, 0);
        for (const [k, v] of [['OTYPE', 0xE4], ['OFL', 10], ['OSTATUS', 2], ['OHP', 1], ['OFACE', 1], ['OSOURCE', 255], ['OXL', o.x & 255], ['OXH', o.x >> 8], ['OYL', o.y & 255], ['OYH', o.y >> 8], ['OVXH', 10]]) write((k === 'OSTATUS' ? 0x7720 : O[k]) + slot, v);
        const birth = h.time - 1; write(TIMERL + slot, birth & 255); write(EXTRA + slot, birth >> 8);
        write(MORDER + read(MCOUNT), slot); write(MCOUNT, read(MCOUNT) + 1); note('looks put in');
      }
    }
    const unmade = p => p.slot === undefined && p.source < 255 && !Array.from({ length: 64 }, (_, i) => i).some(i => read(O.OTYPE + i) && read(O.OFL + i) & 2 && read(O.OSOURCE + i) === p.source);
    if (outside) { note('run ended: a body let go outside the map'); return; }
    // --- one step on both sides ---
    const old = objects.map(plain), oldHero = { ...h };
    clock = h.time;
    forTraps.length = 0; forTraps.push(...objects, ...items);
    cells.length = 0;
    let slowed = false, astray = false, got = [];
    const want = [];
    const pick = o => { if (o.slot === undefined && o.source < 255) for (let i = 0; i < 64; i++) if (read(O.OTYPE + i) && read(O.OFL + i) & 2 && read(O.OSOURCE + i) === o.source) return i; return o.slot; };
    if (FAR) {
      write(STEPCOUNT, t & 255); setWord(sym.FOCUSX, h.x); setWord(sym.FOCUSY, h.y);
      if (rand(90) === 0) write(LATE, read(LATE) + 1);
      command(7); slowed = read(sym.THROTTLE) > 0; if (slowed) note('steps with the throttle on');
      turns.clear(); command(2); closeTurn();
    }
    const inTurn = o => {   // true: one far away, and it has been dealt with
      const slot = pick(o), q = turns.get(slot); if (!q) return false;
      if (astray) { x = q.x; w = q.w; astray = false; }
      else if (q.x !== x || q.w !== w) fail('random numbers before ' + o.type, [q, x, w]);
      if (!q.asked) return false;
      if (!slowed) fail('asked without need', o);
      if (pieces().some(b => (b.x | b.y) & 15)) fail('asked while a block is off the grid', o);
      if (Math.abs(o.x - oldHero.x) <= 128 && Math.abs(o.y - oldHero.y) <= 128) { note('far: near after all'); return false; }
      if (!q.after) { note('far: gone'); return false; }
      const is = q.after, was = { ...plain(o), active: true }, same = (a, b, keys) => keys.every(k => a[k] === b[k]);
      if ((slot ^ t) & 1) { if (!same(is, was, Object.keys(was))) fail('left out, but not as it was', [is, was]); note('far: left out, ' + o.type); }
      else if (is.type !== o.type) { note('far: became ' + is.type); return false; }   // it drops: the same in the reference
      else if (o.type === 'caveman') {   // he stands, so only his waiting counts twice: all of him can be compared
        if (o.vx || o.vy || o.status) fail('far: a caveman who does not stand', o);
        if (o.counter >= 2) o.counter--;
        note('far: two steps, caveman'); return false;
      } else {
        astray = true; note('far: two steps, ' + o.type);
        {
          const keep = [x, w], p = { ...o }; C.step(p, world);
          if (!p.dead && same(p, o, ['vx', 'vy', 'status', 'facing'])) {
            C.step(p, world); if (!p.active) note('far: falls asleep between the two'); else if (p.x !== is.x || p.y !== is.y) fail('far: another way', [is, p]);
            note((o.vx || o.vy ? 'far: the same way, ' : 'far: the same place, ') + o.type);
          } else note('far: turns or stops, ' + o.type);
          [x, w] = keep;
        }
      }
      for (const k of ['x', 'y', 'vx', 'vy', 'status', 'counter', 'facing', 'active', 'sight', 'bounced']) if (k in is) o[k] = is[k];
      return true;
    };
    for (const p of traps) if (!p.dead && !p.fired) { arrowTrap(p); if (p.fired) note('trap fires'); }
    for (const o of objects.slice()) if (!o.dead) {
      const was = plain(o);
      o.age++;
      if (FAR && inTurn(o)) continue;
      const others = o.type === 'bullet' ? objects.filter(p => p !== o).map(p => [p, p.hp]) : [];
      C.step(o, world);
      if (o.dead && others.some(([p, hp]) => (p.dead || p.hp !== hp) && unmade(p))) { note('run ended: a bullet hits one that the console has not made yet'); return; }
      if (o.active) creatureSteps++;
      if (o.dead) note(o.type + (h.vy <= -1024 && h.fallTimer === 0 && was.y > h.y - 8 ? ' gone, stomp likely' : o.type === 'spiderHang' && objects.at(-1).type === 'spider' ? ' drops' : ' gone, crushed or spiked'));
      else if (o.status !== was.status) note(`${o.type} ${was.status} to ${o.status}`);
      if (o.type === 'spider' && o.vy < -400 && was.vy >= -400) note('spider hops');
    }
    for (const o of objects) if (!o.dead && !o.held && (o.status === 98 || o.type === 'damsel' && o.status === 2) && Math.max(Math.abs(o.vx), Math.abs(o.vy)) > 512) {   // world.step() of reference/world.js
      const target = objects.find(p => p !== o && !p.dead && p.category === 'creature' && p.status < 98 && overlaps({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }, { x: o.x + o.ox, y: o.y + o.oy, w: o.w, h: o.h }));
      if (target && unmade(target)) { note('run ended: a body hits one that the console has not made yet'); return; }
      if (target) { C.hit(target, world, 1, 'projectile', o.x); o.vx = H.math.mul(o.vx, 0.3); note('thrown ' + o.type + ' hits ' + target.type); }
    }
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    let taken = -1;
    for (let i = items.length - 1; i >= 0; i--) if (items[i].dead) { if (items[i].rests) taken = items[i].slot; note(items[i].type === 'shotgun' ? 'shotgun picked up' : 'gems turned into diamonds'); items.splice(i, 1); }
    if (h.hp < oldHero.hp) note('hero hurt');
    if (!FAR && !EARLY) command(2);
    if (EARLY) {   // the new ones are in the order before the things and the traps move
      const before = read(MCOUNT), from = n.cycles; command(16); cost('things wake, and new creatures are listed', n.cycles - from);
      for (let i = 0; i < 64; i++) if (read(O.OFL + i) === 3 && read(O.OTYPE + i)) fail('not listed', i);
      if (read(MCOUNT) > before) note('listed early');
      command(17);
    }
    if (rock) {
      const was = { ...rock }, from = n.cycles; command(15); const spent = n.cycles - from;
      const alive = !h.dead; rolls(rock); cost('boulder, a step', spent); cost(rock.x === was.x && rock.y === was.y ? 'boulder, a step at rest' : 'boulder, a step moving', spent); compared += 5;
      const b = sym['BOULDER'], is = [word(b), word(b + 2), signed(word(b + 4)), signed(word(b + 6)), !!read(b + 8)], should = [rock.x, rock.y, rock.vx + 0, rock.vy + 0, !!rock.bounced];
      if (is.join() !== should.join()) fail('boulder', [was, is, should]);
      if (alive && h.dead) note('boulder: over the hero');
      if (was.vx && rock.vx && was.vx > 0 !== rock.vx > 0) note('boulder: bounced off a wall'); if (was.vy > 768 && rock.vy < 0) note('boulder: hopped'); if (was.vy < 0 && rock.vy > 0) note('boulder: at the ceiling');
      const list = pieces(), off = list.map(p => (p.x | p.y) & 15 ? 1 : 0);
      if (read(hero.H_BLOCKCOUNT) !== list.length || list.some((p, i) => word(hero.H_BLOCKS + 4 * i) !== p.x || word(hero.H_BLOCKS + 4 * i + 2) !== p.y)) fail('the list of blocks', list);
      if (off.some((v, i) => (read(CROOKED + 1 + (i >> 3)) >> (i & 7) & 1) !== v)) fail('the blocks off the grid', list);
      const plane = n.prgRam.subarray(0, kind.length); for (let i = 0; i < kind.length; i++) if (plane[i] !== kind[i]) fail('cell', [i % cols, i / cols | 0, plane[i], kind[i]]);
    }
    else if (astray) { x = word(MRANDOM); w = word(MRANDOM + 2); }
    steps++;
    const active = objects.filter(o => o.active).length;
    mostActive = Math.max(mostActive, active);
    cost('a step, all', stepCost);
    if (!active) cost('a step, none awake', stepCost);

    if (taken >= 0) {   // it is still there, marked for IG-CLEAN of the items' code, which wipes the cell and frees the slot
      if (read(O.OTYPE + taken) !== THING.shotgun || !(read(O.OFL + taken) & 4) || !(read(O.OSTATUS + taken) & 128) || !read(0x71E6)) fail('a gun that lay still', [taken, read(O.OTYPE + taken), read(O.OFL + taken), read(O.OSTATUS + taken)]);
      write(O.OTYPE + taken, 0); write(O.OFL + taken, 0); note('a gun that lay still taken');
    }
    // --- the same? ---
    got = Array.from({ length: read(MCOUNT) }, (_, i) => creature(read(MORDER + i)));
    const known = new Set(got.map(o => o.source));
    for (const o of objects) {
      if (o.source === 255 || known.has(o.source)) want.push(plain(o));
      else {
        const alert = o.type === 'caveman' && o.status === 2;
        if (JSON.stringify({ ...plain(o), ...alert && { status: 0 }, ...o.type === 'damsel' && { forSale: o.extra === 1 }, ...o.type === 'shopkeeper' && { status: o.extra === 8 ? 4 : 0, angered: false } }) !== sleeping.get(o.source)) fail('not made in the console', plain(o));
        if (o.type === 'shopkeeper' ? (o.extra === 8) !== !!(read(THINGS + 4 * o.source + 3) & 64) : alert !== !!(read(THINGS + 4 * o.source + 3) & 64)) fail('alarm before it is made', plain(o));
        if (alert) note('steps with an alarmed caveman not made yet');
      }
    }
    function fail(what, more) {
      console.log(JSON.stringify({ seed, step: t, what, more, before: old, hero: oldHero, blocks: map.blocks.filter(b => old.some(o => Math.abs(o.x - b.x) < 48 && Math.abs(o.y - b.y) < 48)), got, want }, null, 1));
      throw Error(`seed ${seed} step ${t}: ${what}`);
    }
    if (got.length !== want.length || got.some((o, i) => o.type !== want[i].type)) fail('number of creatures', [got.length, want.length]);
    for (let i = 0; i < got.length; i++) for (const k of Object.keys(want[i])) { compared++; if (got[i][k] !== want[i][k]) fail(`${want[i].type} ${i} ${k}`, [got[i][k], want[i][k]]); }
    objects.filter(o => o.source === 255 || known.has(o.source)).forEach((o, i) => { o.slot = read(MORDER + i); });
    if (signed(word(HOLDS)) !== (world.held ? world.held.slot : -1)) fail('what he holds', [word(HOLDS), world.held]);
    if (read(THIEF) !== world.thiefLevel || !!read(MURDER) !== world.murderer) fail('wanted', [read(THIEF), read(MURDER), world.thiefLevel, world.murderer]);
    if (read(RESCUED) !== world.rescued) fail('rescued', [read(RESCUED), world.rescued]);
    if (read(WEBS) !== cells.length) fail('webs', [read(WEBS), cells]);
    cells.forEach(([c, r], i) => { note('webs made'); if (read(0x6000 + r * cols + c) !== KIND.web || read(WEBS + 1 + i) !== c || read(WEBS + 3 + i) !== r) fail('web', [c, r]); });
    traps.forEach((p, i) => { if (p.justNow) { p.justNow = false; return; }   // broken after the traps' turn: they see it at the start of the next step
      compared++; const state = read(TSTATE + i); if ((state > 0 && state < 128) !== (!p.dead && !p.fired)) fail('trap ' + i, [state, p]); });
    const slots = [];
    for (let i = 0; i < 64; i++) if (read(O.OTYPE + i) && !(read(O.OFL + i) & 2)) slots.push(i);
    let lowest = 64;   // the items' code lists new things from the highest slot down: that has to be the order in which they were made
    if (slots.length !== items.length) fail('number of items', [slots.map(i => read(O.OTYPE + i)), items]);
    for (const o of items) {
      const same = i => read(O.OTYPE + i) === ITEMS[o.type] && wide('OXL', 'OXH', i) === o.x && wide('OYL', 'OYH', i) === o.y && wide('OVXL', 'OVXH', i) === o.vx && wide('OVYL', 'OVYH', i) === o.vy && read(WIDTH + i) === 2 * o.half && read(HEIGHT + i) === o.top + o.bottom;
      const at = o.slot !== undefined ? (same(o.slot) ? o.slot : -1) : slots.findLast(i => same(i) && !items.some(p => p.slot === i)) ?? -1;
      compared += 7;
      if (at < 0) fail('item', [o, [O.OTYPE, O.OXL, O.OXH, O.OYL, O.OYH, O.OVXL, O.OVXH, O.OVYL, O.OVYH].map(a => read(a + (o.slot ?? 0)))]);
      if (o.slot === undefined) { if (at > lowest) fail('new things in another order', items.filter(o => o.slot === undefined).map(o => o.type)); if (lowest < 64) note('several new things in a step'); lowest = at; }
      o.slot = at;
    }
    if (word(MRANDOM) !== x || word(MRANDOM + 2) !== w) fail('random numbers', [word(MRANDOM), x, word(MRANDOM + 2), w]);
    compared++; if (read(hero.H_LYING) !== Number(h.lying)) fail('hero lying', [read(hero.H_LYING), Number(h.lying)]);
    for (const [key, name] of Object.entries(HERO)) { compared++; if (signed(word(hero[name])) !== Number(h[key])) fail('hero ' + key, [signed(word(hero[name])), Number(h[key])]); }
  }
}
const start = Date.now();
if(process.argv.includes('blast-mask')){
  write(sym.COLS,42);write(sym.ROWS,34);write(THINGS,0);n.prgRam.fill(0,0,42*34);command(1);
  [THING.caveman,100,100,0,0].forEach((v,i)=>setWord(sym.MT_ARGS+i*2,v));command(12);const slot=word(sym.MT_SLOT);if(slot>=64)throw Error('blast mask fixture allocation');
  [80, 80, 40, 40].forEach((v, i) => setWord(0x608 + 2 * i, v));
  const spare = Array.from({length: 64}, (_, i) => i).find(i => !read(O.OTYPE + i));
  write(O.OXL + spare, 85); write(O.OXH + spare, 0); n.ram[0x0A] = spare;
  const bits = [1, 2, 4, 8, 16, 32, 64, 128];
  for (const bit of bits) { n.ram[0x2E] = bit; command(10); }
  for (const bit of bits) {
    write(O.OHP + slot, 127); n.ram[0x2E] = bit; command(11);
    if (read(O.OHP + slot) !== 97) throw Error('blast ' + bit + ' did not hit independently');
  }
  for (const bit of bits) {
    n.ram[0x2E] = bit; command(11);
    if (read(O.OHP + slot) !== 97) throw Error('blast ' + bit + ' hit twice');
  }
  n.ram[0x2E] = 128; command(10); command(11);
  if (read(O.OHP + slot) !== 67) throw Error('released blast identity did not hit when reused');
  n.ram[0x2E] = 64; command(11);
  if (read(O.OHP + slot) !== 67) throw Error('reusing one blast identity cleared another');
  console.log('PASS eight independent blast hit masks and reuse of one identity'); process.exit(0);
}
for (let i = 0; i < RUNS; i++) run(FIRST + i);
if (FAR && RUNS >= 40) for (const k of ['skeleton', 'fakeBones', 'caveman']) if (!seen['far: left out, ' + k]) throw Error('never happened: far: left out, ' + k);
if (FAR && RUNS >= 10) for (const k of ['far: left out, snake', 'far: the same way, snake', 'far: left out, bat', 'far: two steps, spiderHang']) if (!seen[k]) throw Error('never happened: ' + k);
console.log(`seeds ${FIRST} to ${FIRST + RUNS - 1}: ${RUNS} runs, ${steps} steps, ${creatureSteps} steps of awake creatures, at most ${mostActive} awake; ${compared} values the same; ${Math.round((Date.now() - start) / 1000)} s`);
console.log('cycles: mean, max, count');
for (const k of Object.keys(costs).sort()) console.log(`  ${k.padEnd(34)} ${String(Math.round(costs[k].sum / costs[k].count)).padStart(6)} ${String(Math.round(costs[k].max)).padStart(6)} ${String(costs[k].count).padStart(8)}`);
console.log('seen: ' + Object.keys(seen).sort().map(k => `${k} ${seen[k]}`).join('; '));
