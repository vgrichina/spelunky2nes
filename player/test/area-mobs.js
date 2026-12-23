#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node player/test/area-mobs.js [runs] [first seed]: the creatures of levels 5-16 in forth/forth/area-*.fth against reference/area-*.js.
// ROM: forth/areas-mobs.sh. As player/test/mobs.js: a run is a made level, 900 steps. Before every step the hero, the view, the push
// blocks and the map are written into the console; all about the creatures it must work out alone, from the first step to the last.
// After every step each creature (all fields, in order), what they let fall, the random numbers and the hero must be the same.
// Snakes and bats of the mines stay in the levels: both kinds of code share the order, the slots and the random numbers.
// Also the cells: spear traps, water and plants without hold, the blocks under the idol; more of them are put into the levels.
// Word shops: shopkeepers beside man traps (FAULT_SHOPS for the faults).
// FAULT_BANK, FAULT_WORD, FAULT_RUNS: which bank and word, how many runs for each fault; FAULT_SEEDS: these seeds instead of the
// first ones; FAULT_AGAIN: a file with the output of such a run: only the faults that it did not find.
// far: the engine's throttle is on, and those far from the hero take turns; no snakes and bats then.
// quiet: no push block moves and no cell changes, as in most steps of play; for the cycles.
// faults [n] [offset]: n bytes of our code are changed, one at a time; says which change nobody notices.
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const H = require('../../reference/hero'), C = require('../../reference/creatures'), J = require('../../reference/area-jungle');
const { createMap, overlaps } = require('../../reference/hero-map'), { generate } = require('../../reference/gen');
const { KIND, kindFlags, kindLiquid, kinds } = require('../../compiler/kinds'), kindExtra = kinds.map(k => require('../../reference/hero-map').extraOf(k.object) | (kindLiquid[k.id] === 1 ? 1 : 0)), { things, THING } = require('../../compiler/things');
J.install(C);
const args = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), FAULTS = process.argv.includes('faults'), QUIET = process.argv.includes('quiet'), SHOPS = process.argv.includes('shops') || !!process.env.FAULT_SHOPS, FAR = process.argv.includes('far');
const RUNS = args[0] || 20, FIRST = args[1] || 1, STEPS = Number(process.env.MOBS_STEPS || 900);
const dir = process.env.AREA_MOBS_DIR || path.join(__dirname, '../../build/area-mobs');
const rom = fs.readFileSync(path.join(dir, 'area-mobs.nes'));
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = symbols('area-mobs.sym'), own = symbols('area-40.sym'), banks = Object.fromEntries([40, 41, 42, 43, 44, 45].map(b => [b, symbols(`area-${b}.sym`)]));
const hero = Object.fromEntries(fs.readFileSync(path.join(dir, 'mines/build/mobs/hero-names.fth'), 'latin1').split('\n').filter(l => l.includes('CONSTANT')).map(l => [l.split(' ')[2], parseInt(l, 16)]));

const HOPPERS = ['frog', 'fireFrog', 'zombie'], OURS = [...HOPPERS, 'monkey', 'manTrap', 'vampire', 'piranha', 'deadFish', 'jaws'], MINES = ['snake', 'bat', 'caveman', 'damsel', 'shopkeeper'], CODE = { ...Object.fromEntries([...OURS, ...MINES].map(t => [t, THING[t]])), sight: 0xE4, bullet: 0xE6 };
const BANK = { monkey: 41, manTrap: 42, vampire: 43, piranha: 44, deadFish: 44, jaws: 44 }, BIG = ['manTrap', 'vampire'];
const NAMES = Object.fromEntries(Object.entries(CODE).map(([t, n]) => [n, t])), ITEMS = { skull: THING.skull, fireFrogBomb: 0xF7, bomb: 0xE8, looseRope: 0xF8, goldNugget: THING.goldNugget, shotgun: THING.shotgun, fishBone: 0xF9, rock: THING.rock, jar: THING.jar, crate: THING.crate, bombBag: THING.bombBag, arrow: 0xEE, goldBar: THING.goldBar, capePickup: THING.capePickup };
// half, top, bottom of those that lie about
const SIZES = { rock: [4, 4, 4], jar: [4, 6, 6], crate: [6, 0, 8], bombBag: [6, 2, 6], arrow: [4, 4, 4], goldBar: [4, 4, 4], looseRope: [4, 4, 4], skull: [4, 4, 4] };
const [OTYPE, OFL, OXL, OXH, OYL, OYH, OVXL, OVXH, OVYL, OVYH, , MTIME, , OHP, OFACE, , , , MSTAT, , WIDTH, HEIGHT, OEXTRA, OSOURCE] = Array.from({ length: 25 }, (_, i) => 0x74A0 + 64 * i);
const MORDER = 0x7030, MCOUNT = 0x70D8, MDIRTY = 0x70D9, MRANDOM = 0x70DA, LOGICX = 0xBD, LOGICY = 0xBF, THINGS = 0x7220, MSPIKES = 0x70DF, CROOKED = 0x6906,
  HOLDS = 0x71D8, HITD = 0x7AC3, HITS = 0x7AC4, TURN = 0x7AC8, FIRE = 0x7ACC, GUN = 0x7204, ANGRY = 0x7205, FORSALE = 0x71F7, EXITX = 0x71F9, THIEF = 0x7207,
  AR0 = 0x7F3B, AR1 = 0x7F4B, AR2 = 0x7F5B, AHIDDEN = 0x7F6B, BOMBS = 0x71D4, ROPES = 0x71D6, MONEY = 0x71E0, MONEYHI = 0x71DC,
  GIVEN = 0x7210, AWET = 0x7F38, ASWIM = 0x7F39, AREA_NUMBER = 0x7E7D;

// --- cycles, from the call into bank 40 to the way back ---
const costs = {}, cost = (name, c) => { const p = costs[name] ??= { count: 0, sum: 0, max: 0 }; p.count++; p.sum += c; if (c > p.max) p.max = c; };
let cells = '', cellsNow = false, who = '', began = 0, looked = false, slowly = false, stepBegan = 0, stepCost = 0, inOurs = 0, ours = false, mem = own;
const boot = file => createNes(file, { fast: true, watch: [sym.MOBS_BANK, 0xDFFD, 0xDFFA, 0xDFF7, ...Object.values(banks).flatMap(b => [b.MSEEN, b.MLEAN]).filter(a => a), sym['MOBS-STEP']], onExec(pc) {
  if (pc === sym.MOBS_BANK) {
    if (cells) { const c = n.cycles - began; cost('cells: ' + cells, c); if (cells === 'before') { let near = 0; for (let i = read(TCOUNT); i--;) { const x = 16 * read(TCOL + i) - word(LOGICX), y = 16 * read(TROW + i) - word(LOGICY); if (x > -40 && x < 344 && y > -24 && y < 248) near++; } cost(`cells: before, ${String(near).padStart(2)} traps near`, c); } cells = ''; } cellsNow = n.state.a === 0xAD;
    if (who) { const c = n.cycles - began; cost(who + (slowly ? ', block off the grid' : looked ? ', new cell' : ', same cell'), c); cost(who + ', all', c); cost('creature of ours, all', c); inOurs += c; who = ''; }
    ours = n.state.a === 0xA8 || n.state.a !== 0xAD && banks[n.state.a & 127] !== undefined && n.state.a > 0xA8; mem = banks[n.state.a & 127];
    if (n.state.a === 0x82 && stepBegan) { stepCost = n.cycles - stepBegan; stepBegan = 0; }
  } else if (pc === sym['MOBS-STEP']) stepBegan = n.cycles, inOurs = 0;
  else if (cellsNow) { if (pc === 0xDFFD || pc === 0xDFFA || pc === 0xDFF7) { cells = pc === 0xDFFD ? 'before' : pc === 0xDFFA ? 'after' : 'struck?'; began = n.cycles; } }
  else if (!ours) return;
  else if (pc === 0xDFFD) { who = NAMES[read(OTYPE + n.state.x)]; began = n.cycles; looked = slowly = false; }
  else if (pc === mem.MSEEN) looked = true;
  else if (pc === mem.MLEAN) slowly = true;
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
let clock = 0;
const wide1 = a => word(a) << 16 >> 16;
const more = s => {   // what the fields of a kind say
  const type = NAMES[read(OTYPE + s)], e = read(OEXTRA + s), rec = e >> 4, k = e >> 4 & 3;
  if (type === 'monkey') { const grabs = read(MSTAT + s) === 7, b = read(AR2 + rec), at = a => read(a + rec) << 24 >> 24; return { throwWait: b & 63, up: !!(b & 64), ...grabs ? { grabX: at(AR0), grabY: at(AR1) } : { grabWait: at(AR0), vineWait: at(AR1) } }; }
  if (type === 'manTrap') { const b = read(AR2 + rec); return { anim: read(AR1 + rec), ate: !!(b & 2), low: !!(b & 1), counter: read(MTIME + s) + 64 * (b & 4) }; }
  if (type === 'vampire') { const b = read(AR2 + rec); return { bounced: !!(b & 2), low: !!(b & 1) }; }
  if (type === 'jaws') return { anim: read(AR0 + rec), low: !!(read(AR2 + rec) & 1), dirX: wide1(0x7F6D), dirY: wide1(0x7F6F) };
  if (type === 'caveman') return { sight: e & 7, bounced: !!(e & 128) };
  if (type === 'sight') return { counter: 0, age: clock - (read(MTIME + s) | e << 8) & 65535 };
  if (type === 'shopkeeper') return { bounced: !!(e & 128), style: e & 15, turn: read(TURN + k), firing: read(FIRE + k), hasGun: !!(read(GUN) >> k & 1), hit: read(HITS + k) };
  if (type === 'bullet') return { age: read(MTIME + s), counter: 0, enemyRound: !!(e & 128) };
  if (type === 'damsel') return { hit: read(HITD), bounced: !!(e & 128) };
  return {};
};
const moreOf = o => o.type === 'monkey' ? { throwWait: o.throwWait, up: o.up, ...o.status === 7 ? { grabX: o.grabX, grabY: o.grabY } : { grabWait: o.grabWait, vineWait: o.vineWait } } : o.type === 'manTrap' ? { anim: o.anim, ate: !!o.ate, low: o.oy === 6 } : o.type === 'vampire' ? { bounced: !!o.bounced, low: o.oy === 6, counter: Math.max(0, o.counter) } : o.type === 'piranha' && o.status === 3 ? { counter: o.bite } : o.type === 'jaws' ? { anim: o.anim, low: o.ox < 0, dirX: o.dirX, dirY: o.dirY }
  : o.type === 'caveman' ? { sight: o.sight || 0, bounced: o.bounced, counter: o.counter & 255 } : o.type === 'sight' ? { age: o.age } : o.type === 'shopkeeper' ? { bounced: o.bounced, style: o.style, turn: o.turn, firing: o.firing, hasGun: !!o.hasGun, hit: o.hit }
  : o.type === 'bullet' ? { age: Math.min(o.age, 128), enemyRound: !!o.enemyRound } : o.type === 'damsel' ? { bounced: o.bounced, hit: o.hit } : {};
const firstPic = Object.fromEntries(Object.keys(banks).flatMap(b => [...fs.readFileSync(path.join(dir, `src/tables-${b}.fth`), 'latin1').matchAll(/^(\d+) CONSTANT AP_(\w+)/gm)].map(m => [m[2], Number(m[1])])));
const picture = o => ({ pic: o.pic + firstPic[o.type.toUpperCase()] });
const creature = s => { const type = NAMES[read(OTYPE + s)]; return { type, x: wide(OXL, s), y: wide(OYL, s), vx: wide(OVXL, s), vy: wide(OVYL, s), status: read(MSTAT + s), counter: read(MTIME + s),
  facing: [-1, 1][read(OFACE + s)] ?? 'neither', hp: read(OHP + s) << 24 >> 24, active: !!(read(OFL + s) & 1), source: read(OSOURCE + s), ...OURS.includes(type) && { pic: read(OEXTRA + s) & 15 }, ...more(s) }; };
const plain = o => ({ type: o.type, x: o.x, y: o.y, vx: o.vx, vy: o.vy, status: o.status, counter: o.counter, facing: o.facing, hp: Math.max(-128, o.hp), active: !!o.active || !o.age && o.type === 'bullet', source: o.source, ...OURS.includes(o.type) && picture(o), ...moreOf(o) });
const HERO = { facing: 'H_FACE', x: 'H_X', y: 'H_Y', vx: 'H_VX', vy: 'H_VY', state: 'H_STATE', half: 'H_HALF', top: 'H_TOP', time: 'H_TIME', hp: 'H_HP', stunTimer: 'H_STIMER',
  stunned: 'H_STUN', dead: 'H_DEAD', fallTimer: 'H_FALL', invincible: 'H_INVINCIBLE', wallHurt: 'H_WALLHURT', bounced: 'H_BOUNCED' }, ODDS = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];
const LOOKS = require('../../build/art/jungle/looks.json'), BANKLOOK = { [KIND.empty]: 0, [KIND.water]: LOOKS.sWater, [KIND.waterTop]: LOOKS.sWaterTop, [KIND.vine]: LOOKS.sVine, [KIND.spikes]: LOOKS.sSpikes, [KIND.treeBranch]: LOOKS.sTreeBranchLeft };
const QUEUE = 0x7E84, QTAIL = 0xCA, QCOUNT = 0xCB, AQCOUNT = 0x7F76, ADEADLY = 0x7F77, TCOL = 0x66E8, TROW = 0x6700, TSTATE = 0x6718, TCOUNT = 0x67A8, SCANC = 0x67AA, SCANR = 0x67AB, AIDOL = 0x67AE;
const seen = {}, note = k => { seen[k] = (seen[k] || 0) + 1; }, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let creatureSteps = 0, compared = 0, steps = 0, mostActive = 0;

function run(seed) {
  let s = seed * 0x9E3779B1 >>> 0 || 1;
  const rand = m => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % m; };   // the test's own chances
  const level = 5 + seed % 4, data = generate(seed, level), { cols, rows } = data, kind = data.kind.slice();
  if (seed % 3 === 1) for (let i = cols; i < kind.length - cols; i++) if (kind[i] === KIND.empty && kindFlags[kind[i + cols]] & 1 && rand(6) === 0) {   // pools of lava, also deep ones, and spikes
    kind[i] = rand(3) ? KIND.lava : KIND.spikes; if (kind[i] === KIND.lava && kind[i - cols] === KIND.empty) kind[i - cols] = KIND.lavaTop ?? KIND.lava; note('lava and spikes put in');
  }
  if (seed % 4 > 1) { const top = 6 + rand(20); for (let i = top * cols; i < (top + 4 + seed % 5) * cols; i++) if (kind[i] === KIND.empty) kind[i] = i < (top + 1) * cols ? KIND.waterTop : KIND.water; note('water put in'); }
  const near = (i, d) => kind[i + d] === KIND.empty, spots = [...kind.keys()].filter(i => i > 2 * cols && i < kind.length - 3 * cols && i % cols > 1 && i % cols < cols - 2);
  if (seed % 2) for (let k = 0; k < 6; k++) {   // spear traps, with a way beside them
    const l = spots.filter(i => kindFlags[kind[i]] & 1 && kind[i] === KIND.brick && kind[i + cols] === KIND.brick && kindFlags[kind[i + 2 * cols]] & 1 && (near(i, 1) || near(i, -1))), i = l[rand(l.length || 1)];
    if (i && kind.filter(k => /spear/.test(kinds[k].name)).length < 23) { kind[i] = KIND.spearTop; kind[i + cols] = KIND.spearBottom; }
  }
  const plants = ['tree', 'grave', 'treeBranch', 'leaves', 'leavesRight', 'leavesTop', 'graveWet'], at = spots[rand(spots.length)], idol = seed % 5 === 0 && !kind.includes(KIND.trapBlock);
  if (seed % 3 === 0) for (let k = 0; k < 12; k++) { const i = spots[rand(spots.length)]; if (kind[i] === KIND.empty) kind[i] = KIND[plants[rand(plants.length)]]; }
  if (idol) for (let d = -3; d < 3; d++) kind[at + d] = KIND.trapBlock;
  const liquids = [...new Set(kind)].reduce((a, k) => a | (kindLiquid[k] || 0), 0);
  const looksNow = Uint8Array.from(data.look || kind);
  const lookOf = (i, k) => k === KIND.treeBranch ? BANKLOOK[k] + (kind[i - 1] === KIND.tree ? 1 : 0) + (looksNow[i] >= LOOKS.sLeavesDead ? 2 : 0) : BANKLOOK[k];
  const map = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]));
  let x = (seed ^ level * 0x9E37) & 65535 || 1, w = seed >>> 16 & 65535;
  const roll = m => { x = (x ^ x << 7) & 65535; x ^= x >>> 9; x = (x ^ x << 8) & 65535; w = w + 0x6487 & 65535; return Math.floor((x + w & 65535) * m / 65536); };
  const objects = [], h = H.createHero(data.start.col * 16 + 8, data.start.row * 16 + 8);
  let born = 0;
  const spears = [], hidden = [];
  let items = [], lying = [], full = false, room = 0, letGo = 0;   // with no free slot: only what has died in this step leaves one
  const world = { nes: true, map, kind, cols, rows, hero: h, get objects() { return [...objects, ...lying, ...items, ...spears, ...hidden, ...map.blocks.map(b => ({ type: 'pushBlock', x: b.x, y: b.y }))]; }, money: 0, ropes: 0, bombs: 0, exit: { x: 0, y: 0 }, thiefLevel: 0, sameShop: () => false, changes: [], ring: 0, setKind(c, r, k) { const i = r * cols + c; note('cell: ' + kinds[kind[i]].name + ' to ' + kinds[k].name); if (BANKLOOK[k] !== undefined && !(kindFlags[k] & 1)) looksNow[i] = lookOf(i, k); kind[i] = k; map.cellFlags[i] = kindFlags[k]; map.cellExtra[i] = kindExtra[k]; this.changes.push(i); this.ring++; }, rescueDamsel() {}, collectMoney() {}, roll, level, time: 0, viewX: 0, viewY: 0, equipment: { spikeShoes: seed % 5 === 0 }, stats: { kills: 0 }, KIND, hasLava: !!(liquids & 2), held: null, blood() {},
    drop(vx, vy) { const o = this.held; if (!o) return; o.held = false; o.vx = vx; o.vy = vy; this.held = null; note('let go: ' + o.type); },
    remove(o) { o.dead = true; if (this.held === o) { this.held = null; note('gone from his hands: ' + o.type); } if (o.eaten !== undefined) return; },
    anger(from = h) {
      const far = o => (o.x - from.x) ** 2 + (o.y - from.y) ** 2, k = objects.filter(o => o.type === 'shopkeeper' && !o.dead).sort((a, b) => far(a) - far(b))[0];
      if (k && !k.angered && !k.deadBody) { k.status = 2; k.angered = true; this.thiefLevel += this.thiefLevel ? 3 : 2; note('anger'); }
    },
    spawn(type, px, py, props = {}) {
      if (type === 'spears') { const s = { type, x: px, y: py, dead: false, ...props }; spears.push(s); note('spears'); return s; }
      if (ITEMS[type]) { const none = full && !room; note(type + (none ? ' found no room' : ' made')); if (full && room) room--; const it = { type, x: px, y: py, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, ...props }; if (!none) items.push(it); return it; }
      const o = { id: ++born, type, x: px, y: py, vx: 0, vy: 0, dead: false, age: 0, source: 255, ...C.init(type, roll, props), ...props };
      objects.push(o); return o;
    } };
  const camera = () => {
    world.viewX = clamp(h.x < world.viewX + 128 ? h.x - 128 : h.x > world.viewX + 192 ? h.x - 192 : world.viewX, 0, Math.max(0, cols * 16 - 320));
    world.viewY = clamp(h.y < world.viewY + 96 ? h.y - 96 : h.y > world.viewY + 144 ? h.y - 144 : world.viewY, 0, Math.max(0, rows * 16 - 240));
  };
  for (let i = 0; i < kind.length; i++) map.cellExtra[i] = kindExtra[kind[i]];
  for (let i = 0; i < kind.length; i++) if (kind[i] === KIND.pushBlock) { kind[i] = KIND.empty; map.cellFlags[i] = 0; map.blocks.push({ x: i % cols * 16, y: (i / cols | 0) * 16, w: 16, h: 16, vy: 0, movable: true }); }
  for (let k = 0; map.blocks.length < 3 && k < 200; k++) { const c = 2 + rand(cols - 4), r = 2 + rand(rows - 4), bx = c * 16, by = r * 16; if (!map.hit(bx, by, 16, 16)) map.blocks.push({ x: bx, y: by, w: 16, h: 16, vy: 0, movable: true }); }
  let keepers = 0, cavemen = 0, ladies = 0;
  const list = [], add = (t, c, r, extra) => { const d = things[t]; world.spawn(NAMES[t], c * 16 + d.dx, r * 16 + d.dy, { extra, category: 'creature', source: list.length / 4 }); list.push(t, c, r, extra); if (NAMES[t] === 'jaws') { objects.at(-1).w = 64; mouths++; } };
  const pool = [...kind.keys()].filter(i => kind[i] === KIND.water || kind[i] === KIND.waterTop), wide4 = pool.filter(i => [1, 2, 3, cols, cols + 1, cols + 2, cols + 3].every(d => kind[i + d] === KIND.water));
  let mouths = 0;
  for (let i = 0; i < data.things.length && data.things[i]; i += 4) if (data.things[i] === THING.hiddenCell || data.things[i] === THING.goldIdol) list.push(...data.things.slice(i, i + 4));
  if (seed % 3 === 0) for (let k = 0, i; k < 6; k++) if (Object.values(plants).includes(kinds[kind[i = spots[rand(spots.length)]]].name)) list.push(THING.hiddenCell, i % cols, i / cols | 0, [KIND.treeBranch, KIND.vine, KIND.spikes][rand(3)]);
  if (idol) list.push(THING.goldIdol, at % cols, at / cols - 2 | 0, 0);
  for (let i = 0; i < list.length; i += 4) if (list[i] === THING.hiddenCell) hidden.push({ type: 'hiddenCell', category: 'decoration', x: list[i + 1] * 16, y: list[i + 2] * 16, extra: list[i + 3] });
  const gold = list.findIndex((t, i) => i % 4 === 0 && t === THING.goldIdol); world.idolX = gold < 0 ? null : list[gold + 1] * 16;
  const wet = (type, c, r) => {   // fishes into water, if there is any; at most one mega mouth
    if (!['piranha', 'deadFish', 'jaws'].includes(type) || rand(30) === 0 && type !== 'jaws') return [type, c, r];
    if (type === 'jaws' && (mouths || !wide4.length)) type = 'piranha';
    if (!pool.length) return ['frog', c, r];
    const from = type === 'jaws' ? wide4 : pool, i = from[rand(from.length)]; return [type, i % cols, i / cols | 0];
  };
  for (let i = 0; i < data.things.length && data.things[i]; i += 4) {
    let [t, c, r, extra] = data.things.slice(i, i + 4);
    if (things[t].category !== 'creature' || list.length >= 4 * 40) continue;
    if (NAMES[t] === 'shopkeeper' && keepers++ || NAMES[t] === 'caveman' && cavemen++ > 7 || NAMES[t] === 'damsel' && ladies++) continue;
    if (NAMES[t] === 'damsel') extra = 0;
    if (!NAMES[t] || FAR && MINES.includes(NAMES[t])) { [t, c, r] = wet(OURS[rand(OURS.length)], c, r); t = CODE[t]; extra = rand(2); }
    if (NAMES[t] === 'jaws' && mouths) continue;
    add(t, c, r, extra);
  }
  for (let k = 0; k < 400 && list.length < 4 * (8 + seed % 20); k++) { let c = 2 + rand(cols - 4), r = 2 + rand(rows - 4), t; if (!map.hit(c * 16, r * 16, 16, 16)) { t = k === 0 && !FAR && !keepers++ && seed % 3 === 0 ? 'shopkeeper' : !FAR && rand(4) === 0 && cavemen++ < 8 ? 'caveman' : OURS[rand(OURS.length)]; [t, c, r] = wet(t, c, r); add(CODE[t], c, r, t === 'shopkeeper' ? 1 : t === 'caveman' ? 0 : rand(2)); } }
  if (SHOPS) { let made = keepers; for (let i = 0, end = list.length; i < end && made < 3; i += 4) if (NAMES[list[i]] === 'manTrap') {   // shopkeepers beside man traps: they are eaten, and come out again when it dies
    const c = list[i + 1] + (rand(2) ? 1 : -1), r = list[i + 2]; if (!map.hit(c * 16, r * 16, 16, 16)) { add(CODE.shopkeeper, c, r, 1 + 16 * made++); objects.at(-1).style = 1; } } }
  const sleeping = new Map(objects.map(o => [o.source, JSON.stringify(plain(o))]));

  // the console's side
  n.prgRam.fill(0); n.prgRam.set(kind, 0); n.prgRam.set(looksNow, 0x910); n.prgRam.set(list, THINGS - 0x6000);
  write(0xA3, cols); write(0xA4, rows); setWord(MRANDOM, x); setWord(MRANDOM + 2, w); write(AWET, 0xFF); write(ASWIM, 0xFF);
  const putBlocks = () => { const l = map.blocks; write(hero.H_BLOCKCOUNT, l.length); l.forEach((b, i) => { setWord(hero.H_BLOCKS + 4 * i, b.x); setWord(hero.H_BLOCKS + 4 * i + 2, b.y); });
    const off = l.map(b => (b.x | b.y) & 15 ? 1 : 0); write(CROOKED, off.reduce((a, b) => a + b, 0)); for (let i = 0; i < 8; i++) write(CROOKED + 1 + i, off.slice(8 * i, 8 * i + 8).reduce((a, b, k) => a | b << k, 0)); };
  putBlocks(); command(1);
  if (read(AWET) !== liquids || read(ASWIM)) throw Error(`seed ${seed}: AREA_INIT ${read(AWET)} ${liquids}`);
  world.money = rand(4) ? rand(3000) : 70000; world.ropes = rand(3); world.bombs = rand(3);
  const purse = () => { write(BOMBS, world.bombs); write(ROPES, world.ropes); setWord(MONEY, world.money & 65535); write(MONEYHI, world.money >> 16); }; purse(); setWord(EXITX, 0xFFFF);
  write(MSPIKES, Number(world.equipment.spikeShoes)); write(AREA_NUMBER, 1); if (FAR) write(sym.THROTTLE_ENABLED, 1);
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
    world.time++; world.changes.length = 0; world.ring = seed % 4 || rand(12) ? rand(6) : rand(34);
    let still = null;
    const ringed = i => { const q = read(QTAIL); write(QUEUE + q, i % cols | 128); write(QUEUE + q + 1, i / cols | 0); write(QTAIL, q + 2 & 63); world.changes.push(i); world.ring++; };
    const before = JSON.stringify(map.blocks);
    H.step(h, map, pad);
    if (h.time !== world.time) throw Error('the clocks differ');
    if (h.dead && ++deadFor > 60) { h.dead = false; h.hp = 4; deadFor = 0; h.hidden = false; h.invincible = 0; write(AHIDDEN, 0); }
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
      for (let r = r0; r < r0 + 2; r++) for (let c = c0; c < c0 + 2; c++) if (c > 0 && r > 0 && c < cols - 1 && r < rows - 1 && (to || map.flags(c, r) & 2)) { const i = r * cols + c; kind[i] = to; map.cellFlags[i] = kindFlags[to]; map.cellExtra[i] = kindExtra[to]; write(0x6000 + i, to); write(0x6910 + i, 0); looksNow[i] = 0; ringed(i); }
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
          o.x = px; o.y = py; o.vy = ['piranha', 'deadFish'].includes(o.type) ? 0 : [0, 511, 512, 513, 768, 1024, rand(2560)][rand(7)]; put(OXL, o.slot, px); put(OYL, o.slot, py); put(OVYL, o.slot, o.vy); write(0x7720 + o.slot, 2);
          note('put at ' + (p[2] === KIND.spikes ? 'spikes' : kindLiquid[p[2]] === 2 ? 'lava' : 'water'));
        }
      }
    }
    // --- the words for others ---
    const made = objects.filter(o => o.slot !== undefined && !o.dead), awake = made.filter(o => o.active && OURS.includes(o.type));
    if (rand(30) === 0 && made.length) {
      const o = any(rand(4) && awake.length ? awake : made.filter(o => OURS.includes(o.type)).concat(awake)), source = [0, 1, 2, 4, 5, 6][rand(6)], amount = [1, 2, 2, , 1, 4, 30][source], fromX = o ? Math.max(0, o.x + rand(40) - 20) : 0, by = { vx: rand(4000) - 2000 };
      if (o) { give(fromX, fromX >> 8, amount, source, by.vx, by.vx >> 8); write(sym['MT_SLOT'], o.slot); command(3); C.hit(o, world, amount, ['whip', 'machete', 'mattock', , 'projectile', 'bullet', 'bomb'][source], fromX, by); if (BIG.includes(o.type)) note(`${o.type} hit by ${source}, status then ${o.status}`); note(`hit by ${source}${o.active ? '' : ', asleep'}`); }
    }
    if (rand(20) === 0 && made.length) {
      const o = any(made), b = { x: Math.max(0, o.x + rand(50) - 30), y: Math.max(0, o.y + rand(50) - 30), w: 1 + rand(30), h: 1 + rand(24) };
      give(b.x, b.x >> 8, b.y, b.y >> 8, b.w, b.h); command(4);
      const is = Array.from({ length: read(sym.MT_SLOT) }, (_, i) => read(0x7D10 + i)), should = objects.filter(p => p.slot !== undefined && p.category === 'creature' && overlaps({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }, b)).map(p => p.slot);
      if (is.join() !== should.join()) fail('found', [b, is, should]); compared++; note(is.length ? 'looked for: found' : 'looked for: none');
    }
    if (rand(150) === 0 && alive.length && objects.length < 45) {
      const at = any(alive), type = HOPPERS[rand(3)], px = clamp(at.x + rand(60) - 30, 16, cols * 16 - 32), py = clamp(at.y - rand(20), 16, rows * 16 - 32);
      give(px, px >> 8, py, py >> 8); write(sym.MT_SLOT, CODE[type]); command(5); world.spawn(type, px, py).slot = read(sym.MT_SLOT); note('made: ' + type);
    }
    if (rand(100) === 0 && !objects.some(o => ['caveman', 'shopkeeper'].includes(o.type) && (o.active || SHOPS && o.type === 'shopkeeper'))) { for (let i = 0; i < 64; i++) if (!read(OTYPE + i)) { write(OTYPE + i, THING.rock); write(OXH + i, 127); fillers.push(i); } full = true; }   // no free slot in this step
    // --- what lies about, what he carries, what he has ---
    lying = [];
    for (const o of awake) if ((o.type === 'monkey' && o.throwWait < 3 || rand(40) === 0) && rand(3) === 0 && !full) {
      const type = Object.keys(SIZES)[rand(8)], [half, top, bottom] = SIZES[type], p = { type, x: Math.max(0, o.x + 8 + rand(40) - 20), y: Math.max(8, o.y + 8 + rand(40) - 20), vx: 0, vy: 0, half, top, bottom, static: true };
      let i = 63; while (i >= 0 && read(OTYPE + i)) i--;
      if (i < 0 || lying.length > 3) break;
      for (let k = 0; k < 24; k++) write(OTYPE + i + 64 * k, 0);
      write(OTYPE + i, ITEMS[type]); write(OFL + i, 1); write(WIDTH + i, 2 * half); write(HEIGHT + i, top + bottom); put(OXL, i, p.x); put(OYL, i, p.y); write(0x7720 + i, 9); p.slot = i; lying.push(p);
    }
    lying.sort((a, b) => b.slot - a.slot);
    if (world.held && --letGo <= 0) { const o = world.held; world.drop(rand(2000) - 1000, rand(1500) - 1000); setWord(HOLDS, 0xFFFF); put(OVXL, o.slot, o.vx); put(OVYL, o.slot, o.vy); write(0x7720 + o.slot, 2); note('thrown: ' + o.type); }
    if (!world.held && !h.dead && !FAR && rand(20) === 0) { const o = any(made.filter(o => o.active && !o.dead && o.status >= 98 && o.type !== 'damsel')); if (o) { world.held = o; o.held = true; letGo = rand(260) + 1; setWord(HOLDS, o.slot); note('carried: ' + o.type); } }
    if (rand(200) === 0) { world.money = rand(1500); world.ropes = rand(3); world.bombs = rand(3); purse(); }
    if (rand(80) === 0) { C.idol(world); write(AIDOL, 1); note('idol taken'); }
    if (!QUIET && rand(60) === 0) {   // what stands in cells goes, or what holds it
      const l = spots.filter(i => plants.includes(kinds[kind[i]].name) || kindLiquid[kind[i]] === 1 || /spear/.test(kinds[kind[i]].name)), at = l[rand(l.length || 1)];
      if (at) for (let k = 1 + rand(4); k > 0; k--) { const i = at + [0, cols, 1, -1, -cols][rand(5)]; if (kind[i] !== KIND.border && i > cols && i < kind.length - cols && i % cols > 0 && i % cols < cols - 1) { kind[i] = KIND.empty; looksNow[i] = 0; map.cellFlags[i] = map.cellExtra[i] = 0; write(0x6000 + i, 0); write(0x6910 + i, 0); ringed(i); write(MDIRTY, 1); } }
    }
    // --- one step on both sides ---
    setWord(LOGICX, world.viewX); setWord(LOGICY, world.viewY); command(16); 
    for (let i = 0; i < 64; i++) if ([THING.hiddenCell, THING.goldIdol].includes(read(OTYPE + i))) { write(OTYPE + i, 0); write(OFL + i, 0); }   // the items' code would keep the idol, and make no slot for a hidden cell
    { const l = slots(); for (const o of objects) if (o.slot === undefined && o.source < 255) o.slot = l.find(s => read(OSOURCE + s) === o.source); }
    const looks = new Set(objects.filter(o => o.slot !== undefined && (read(0x7720 + o.slot) & 2 || read(MDIRTY))));   // they read the map again
    for (const [key, name] of Object.entries(HERO)) setWord(hero[name], Number(h[key]));
    write(hero.H_LYING, Number(h.lying)); write(ASWIM, Number(h.swimming)); ODDS.forEach((p, i) => write(hero.H_PHASES + i, h.time % p));
    setWord(LOGICX, world.viewX); setWord(LOGICY, world.viewY);
    old = objects.map(plain); oldHero = { ...h };
    items = []; room = 0;
    let slowed = false;
    if (FAR) { write(0x645, t & 255); setWord(sym.FOCUSX, h.x); setWord(sym.FOCUSY, h.y); if (rand(90) === 0) write(0x97, read(0x97) + 1); command(7); slowed = read(sym.THROTTLE) > 0; if (slowed) note('steps with the throttle on'); }
    clock = world.time;
    const crooked = map.blocks.some(b => (b.x | b.y) & 15), inView = o => o.x > world.viewX - 20 && o.x < world.viewX + 324 && o.y > world.viewY - 20 && o.y < world.viewY + 244;
    const LAND = [...HOPPERS, 'monkey', ...BIG];
    const turn = o => {   // ARATE in area-common.fth: 0 not in this step, 1 as usual, 2 its waiting counts twice
      if (LAND.includes(o.type) && !o.held && inView(o) && J.struck(o, world)) { note('struck by a spear: ' + o.type); return 1; }
      if (!slowed || crooked || o.slot === undefined || !(HOPPERS.includes(o.type) ? !o.status && !(o.pic & 1) : o.type === 'monkey' ? [3, 5].includes(o.status) : o.type === 'vampire' ? o.status === 6 : ['piranha', 'deadFish'].includes(o.type) ? !(o.status & 1) : o.type !== 'jaws' && o.status < 2) || looks.has(o) || !inView(o) || Math.abs(o.x - h.x) <= 128 && Math.abs(o.y - h.y) <= 128) return 1;
      return (o.slot ^ t) & 1 ? 0 : 2;
    };
    write(QCOUNT, world.ring);
    const quietBefore = world.changes.length; C.before(world); if (world.changes.length > quietBefore) for (const o of objects) looks.add(o);
    for (const o of objects.slice()) if (!o.dead) {
      const was = plain(o);
      o.age++;
      const k = turn(o);
      if (k !== 1) note('far: ' + (k ? 'two steps, ' : 'left out, ') + o.type);
      if (!k) { o.active = true; continue; }
      o.twice = k < 2 ? null : o => { if (o.type === 'monkey' && o.status === 3 || o.type === 'manTrap' && o.status === 1) J.parts.move(o, world); else if (['piranha', 'deadFish'].includes(o.type) && !o.status) J.parts.swimOn(o, world); else if (o.counter > 1 && o.type !== 'vampire') o.counter--; };
      C.step(o, world);
      if (o.active) creatureSteps++;
      if (o.dead && !(o.type === 'fireFrog' && objects.at(-1).type === 'frog' && objects.at(-1).age === 0)) room++;
      if (o.type === 'manTrap' && o.ate) note(o.dead ? 'shopkeeper out of a man trap' : 'man trap with a shopkeeper'); if (o.dead) note(o.type + (objects.at(-1).type === 'frog' && o.type === 'fireFrog' && objects.at(-1).age === 0 && objects.at(-1).x === was.x ? ' into a frog' : ' gone'));
      else if (o.status !== was.status) note(`${o.type} ${was.status} to ${o.status}`);
    }
    const brief = objects.filter(o => o.dead && o.slot === undefined);   // woken and gone in this very step
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    for (const o of objects) if (!o.held && (o.status === 98 || o.type === 'damsel' && o.status === 2) && Math.max(Math.abs(o.vx), Math.abs(o.vy)) > 512) {   // reference/world.js, after the creatures
      const bounds = p => ({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }), target = objects.find(p => p !== o && !p.dead && p.category === 'creature' && p.status < 98 && (p.slot !== undefined || p.source === 255) && overlaps(bounds(o), bounds(p)));
      if (target) { C.hit(target, world, 1, 'projectile', o.x, o); o.vx = H.math.mul(o.vx, 0.3); note(`${o.type} flies into ${target.type}`); }
    }
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    if (h.hp < oldHero.hp) note('hero hurt'); if (h.vy <= -1536 && oldHero.vy > 0) note('stomped');
    C.after(world);
    command(17);
    steps++; mostActive = Math.max(mostActive, objects.filter(o => o.active).length); const up = objects.filter(o => o.active).length; cost('a step, all', stepCost); cost('a step, all but ours', stepCost - inOurs); if (up) cost(`a step, ${String(up).padStart(2)} awake`, stepCost); if (stepCost > 14400) note('steps over 14,400 cycles');
    if (read(QCOUNT) !== (world.ring & 255)) fail('the ring of cells', [read(QCOUNT), world.ring]); write(QCOUNT, 0);   // the engine has drawn them
    // --- the same? ---
    { const is = n.prgRam.subarray(0, kind.length), i = is.findIndex((k, i) => k !== kind[i]); compared += 3;
      if (i >= 0) fail(`cell ${i % cols}, ${i / cols | 0}`, [is[i], kind[i], [i - cols, i - 1, i + 1, i + cols].map(j => kinds[kind[j]].name)]);
      const p = world.changes.find(i => read(0x6910 + i) !== looksNow[i]); if (p >= 0) fail('picture of a cell', [kinds[kind[p]].name, read(0x6910 + p), looksNow[p]]);
      const q = [read(AQCOUNT), read(SCANR) * cols + read(SCANC) || 0], w = [world.opened?.length || 0, world.scan || 0]; if (q[0] !== w[0] || q[1] !== w[1]) fail('list of cells', [q, w]);
      for (let k = spears.length - 1; k >= 0; k--) if (spears[k].dead) spears.splice(k, 1);
      const traps = new Map(Array.from({ length: read(TCOUNT) }, (_, i) => [read(TROW + i) * cols + read(TCOL + i), read(TSTATE + i)]));
      for (const t of world.spearTraps) { const s = spears.find(s => s.y === t.y && s.x === t.x + 16 * s.facing), state = traps.get(t.i) ?? 0; compared++;
        if ((state & 63) !== t.rest && !t.gone || (state & 63) >= 20 !== !!s && !t.gone || s && !t.gone && state >> 7 !== (s.facing < 0 ? 1 : 0)) fail('spear trap', [state, t, s]); } }
    const got = slots().map(creature), want = [], known = new Set(got.map(o => o.source));
    if (full) { for (const o of [...objects, ...brief]) if (o.source < 255 && !known.has(o.source) && (o.active || o.dead)) { for (const i of fillers) write(OTYPE + i, 0); note('run ended: no room for a new one'); return; } }   // the engine makes it later
    for (const o of objects) if (o.source === 255 || known.has(o.source)) want.push(plain(o)); else if (JSON.stringify({ ...plain(o), ...['caveman', 'shopkeeper'].includes(o.type) && o.status === 2 && { status: 0 } }) !== sleeping.get(o.source)) fail('not made in the console', [plain(o)]);
    if (got.length !== want.length || got.some((o, i) => o.type !== want[i].type)) fail('number of creatures', [got.map(o => o.type + o.source).join(), want.map(o => o.type + o.source).join()]);
    for (let i = 0; i < got.length; i++) for (const k of Object.keys(want[i])) { compared++; if (got[i][k] !== want[i][k]) fail(`${want[i].type} ${i} ${k}`, [got[i], want[i]]); }
    objects.filter(o => o.source === 255 || known.has(o.source)).forEach((o, i) => { o.slot = read(MORDER + i); });
    const lie = [];
    for (let i = 0; i < 64; i++) if (read(OTYPE + i) && !(read(OFL + i) & 2) && !(full && fillers.includes(i))) lie.push(i);
    const text = (type, ...v) => [type, ...v].join(), is = lie.map(i => text(read(OTYPE + i), wide(OXL, i), wide(OYL, i), wide(OVXL, i), wide(OVYL, i), read(MTIME + i), read(WIDTH + i), read(HEIGHT + i), read(OFL + i), lying.some(p => p.slot === i) ? 255 : read(OSOURCE + i), read(0x7720 + i))).sort(),
      should = [...items, ...lying].map(o => text(ITEMS[o.type], o.x, o.y, o.vx, o.vy, o.fuse || 0, 2 * o.half, o.top + o.bottom, 1, 255, o.static ? 9 : lying.includes(o) ? 0 : 2)).sort();
    compared += 9 * is.length; if (is.join(' ') !== should.join(' ')) fail('things', [is, should]);
    for (const i of lie) { write(OTYPE + i, 0); write(OFL + i, 0); }      // the items' code is not here
    if (full) { for (const i of fillers) write(OTYPE + i, 0); fillers = []; full = false; }
    { const a = [read(BOMBS), read(ROPES), word(MONEY) + 65536 * read(MONEYHI), !!read(AHIDDEN), word(HOLDS)], b = [world.bombs, world.ropes, world.money, !!h.hidden, world.held ? world.held.slot : 0xFFFF]; compared += 5; if (a.join() !== b.join()) fail('bombs, ropes, money, hidden, held', [a, b]); }
    if (word(MRANDOM) !== x || word(MRANDOM + 2) !== w) fail('random numbers', [word(MRANDOM), x, word(MRANDOM + 2), w]);
    for (const [key, name] of Object.entries(HERO)) { compared++; if (signed(word(hero[name])) !== Number(h[key])) fail('hero ' + key, [signed(word(hero[name])), Number(h[key])]); }
  }
}
const start = Date.now();
if (FAULTS) {   // a branch turned round, a number one more, clc for sec: anywhere in the words of ours
  const long = op => op === 0x20 ? 3 : [0, 0x40, 0x60].includes(op) ? 1 : [2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 1, 2, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, 3, 1, 3, 3, 3, 3, 3][op & 31], places = [];
  const FILES = { 40: ['base', 'jump', 'common'], 41: ['more', 'monkey'], 42: ['more', 'mantrap'], 43: ['more', 'vampire'], 44: ['more', 'fish'], 45: ['cells'] };
  for (const bank of process.env.FAULT_BANK ? [process.env.FAULT_BANK] : Object.keys(FILES)) {
    const base = 16 + 0x2000 * bank - 0xC000, at = banks[bank], text = FILES[bank].map(f => fs.readFileSync(path.join(__dirname, `../../forth/forth/area-${f}.fth`), 'latin1')).join('\n');
    const mine = [...text.matchAll(/^CODE (\S+).*\n(?!  \.byte)/gm)].map(m => m[1]).filter(w => at[w] >= 0xC000), starts = Object.values(at).filter(v => v >= 0xC000 && v < 0xE000).sort((a, b) => a - b);
    for (const w of mine) if (!process.env.FAULT_WORD || w === process.env.FAULT_WORD) for (let a = at[w], end = starts.find(v => v > a) ?? a; a < end; a += long(rom[base + a])) {
      const op = rom[base + a], name = `${bank} ${w}`;
      if ((op & 31) === 16 || op === 0x18 || op === 0x38) places.push([name, base + a, op ^ 32, a - at[w]]);
      else if ([0x69, 0xE9, 0x29, 0x09, 0x49, 0xA9, 0xA2, 0xA0, 0xC9, 0xC0, 0xE0].includes(op)) places.push([name, base + a + 1, rom[base + a + 1] + 1 & 255, a + 1 - at[w]]);
    }
  }
  const step = Math.max(1, places.length / (args[0] || 100)), missed = [];
  const SEEDS = process.env.FAULT_SEEDS ? process.env.FAULT_SEEDS.split(',').map(Number) : Array.from({ length: Number(process.env.FAULT_RUNS || 12) }, (_, i) => i + 1), TRIES = SEEDS.length;
  const again = process.env.FAULT_AGAIN && new Set(fs.readFileSync(process.env.FAULT_AGAIN, 'utf8').split('\n').map(l => l.trim()).filter(l => /^4\d \S+ \+\d+: /.test(l)));
  let tried = 0;
  for (let k = again ? 0 : (args[1] || 0) % step; k < places.length; k += again ? 1 : step) {
    const [w, a, to, off] = places[Math.floor(k)], file = Uint8Array.from(rom);
    if (again && !again.has(`${w} +${off}: ${rom[a].toString(16)} to ${to.toString(16)}`)) continue;
    file[a] = to; tried++;
    let caught = false;
    try { n = boot(file); who = ''; stepBegan = 0; warm(); for (const i of SEEDS) run(i); } catch (e) { if (!/seed|no answer|AREA_INIT/.test(e.message)) throw e; caught = true; }
    if (!caught) missed.push(`${w} +${off}: ${rom[a].toString(16)} to ${to.toString(16)}`);
  }
  console.log(`${tried} faults of ${places.length} possible, ${tried - missed.length} found in at most ${TRIES} runs each${missed.length ? '; not found:\n  ' + missed.join('\n  ') : ''}`);
  process.exit();
}
{ // level 16: a map of 55 rows lies whole at $6000-$6905. Nobody may write there, neither when the level begins nor in a step
  n.prgRam.fill(0); for (let i = 0; i < 42 * 55; i++) n.prgRam[i] = KIND.brick; write(0xA3, 42); write(0xA4, 55); setWord(LOGICX, 160); setWord(LOGICY, 640); setWord(hero.H_X, 320); setWord(hero.H_Y, 700); write(hero.H_HP, 4);
  command(1); write(AREA_NUMBER, 4); for (let t = 0; t < 40; t++) { write(QCOUNT, t); command(17); }
  const bad = [...n.prgRam.subarray(0, 42 * 55).keys()].filter(i => n.prgRam[i] !== KIND.brick); write(QCOUNT, 0); write(AREA_NUMBER, 0);
  if (bad.length) throw Error(`level 16: ${bad.length} cells of its map overwritten, the first at $${(0x6000 + bad[0]).toString(16)}`); console.log('a map of 55 rows stays as it is');
}
for (let i = 0; i < RUNS; i++) { const had = { ...seen }; run(FIRST + i); if (process.env.EACH) console.log('each ' + JSON.stringify([FIRST + i, Object.keys(seen).filter(k => seen[k] !== had[k])])); }
console.log(`seeds ${FIRST} to ${FIRST + RUNS - 1}: ${RUNS} runs, ${steps} steps, ${creatureSteps} steps of awake creatures, at most ${mostActive} awake; ${compared} values the same; ${Math.round((Date.now() - start) / 1000)} s`);
console.log('cycles: mean, max, count');
for (const k of Object.keys(costs).sort()) console.log(`  ${k.padEnd(34)} ${String(Math.round(costs[k].sum / costs[k].count)).padStart(6)} ${String(Math.round(costs[k].max)).padStart(6)} ${String(costs[k].count).padStart(8)}`);
console.log('seen: ' + Object.keys(seen).sort().map(k => `${k} ${seen[k]}`).join('; '));
