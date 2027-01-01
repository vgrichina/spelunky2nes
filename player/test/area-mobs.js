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
// ice: levels 9-12 with yetis and aliens instead (FAULT_ICE for the faults).
// temple: levels 13-15 with hawkmen (FAULT_TEMPLE for the faults).
// olmec, with temple: magma and its men have their turn after all others, as in level 16 (FAULT_OLMEC for the faults).
// kings: the yeti king and the boss of the aliens too (FAULT_KINGS for the faults).
// far: the engine's throttle is on, and those far from the hero take turns; no snakes and bats then.
// quiet: no push block moves and no cell changes, as in most steps of play; for the cycles.
// faults [n] [offset]: n bytes of our code are changed, one at a time; says which change nobody notices.
const fs = require('fs'), path = require('path');
const createNes = require('../nes');
const H = require('../../reference/hero'), C = require('../../reference/creatures'), J = require('../../reference/area-jungle');
const { createMap, overlaps } = require('../../reference/hero-map'), { generate } = require('../../reference/gen');
const { KIND, kindFlags, kindLiquid, kinds } = require('../../compiler/kinds'), kindExtra = kinds.map(k => require('../../reference/hero-map').extraOf(k.object) | (kindLiquid[k.id] === 1 ? 1 : 0)), { things, THING } = require('../../compiler/things');
const ICE = process.argv.includes('ice') || !!process.env.FAULT_ICE, I = require('../../reference/area-ice');
const TEMPLE = process.argv.includes('temple') || !!process.env.FAULT_TEMPLE, X = require('../../reference/area-temple');
J.install(C); if (TEMPLE) { const old = { ...C }; for (const k of ['step', 'hit', 'init']) C[k] = (o, ...a) => X.has(o.type ?? o) ? X[k](o, ...a) : old[k](o, ...a); const step = C.step; C.step = (o, w) => { if (o.type === 'sight') X.wakes(o, w); step(o, w); }; C.has = t => X.has(t) || old.has(t); }   // the lava's work on others comes later
if (ICE) { I.install(C); C.before = w => { for (const b of w.rayBreaks || []) if (b.c !== undefined) w.breakCell(b.c, b.r); else { w.map.blocks.splice(w.map.blocks.indexOf(b), 1); w.blockGone = true; note('a ray broke a push block'); } w.rayBreaks = []; for (const { c, r } of w.loosened || []) { w.setKind(c, r, KIND.empty); w.changes.pop(); w.ring--; note('ice loosened'); } w.loosened = []; I.strikes(w); J.before(w); }; C.after = w => { const still = w.objects.filter(o => o.static), at = w.objects.map(o => [o, o.vy, o.vx, o.y]), was = w.emitter, n = w.springs.length; I.cold(w); w.paintSprings(); if (was && !w.emitter) note('the emitter is gone'); if (w.springs.length < n) note('a spring is gone'); for (const [o, vy, vx, y] of at) if (o.vy === -2048 && o.y === y - (I.parts.enemy(o) ? 16 : 24)) note('a spring throws ' + o.type); else if (o.vy === -512 && o.vx < -1000 && (vy !== -512 || vx !== o.vx)) note('the barrier throws ' + o.type); for (const o of still) if (!o.static) o.woken = true; J.after(w); for (const o of w.objects) if (!o.dead && (o.y >= w.rows * 16 && C.has(o.type) || o.type === 'sight' && o.x < 0)) { note('out of the map: ' + o.type); w.remove(o); } }; }   // the cells of the ice come later
const args = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), FAULTS = process.argv.includes('faults'), QUIET = process.argv.includes('quiet'), SHOPS = process.argv.includes('shops') || !!process.env.FAULT_SHOPS, FAR = process.argv.includes('far');
const RUNS = args[0] || 20, FIRST = args[1] || 1, STEPS = Number(process.env.MOBS_STEPS || 900);
const dir = process.env.AREA_MOBS_DIR || path.join(__dirname, '../../build/area-mobs');
const rom = fs.readFileSync(path.join(dir, 'area-mobs.nes'));
const symbols = f => Object.fromEntries(fs.readFileSync(path.join(dir, f), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const sym = symbols('area-mobs.sym'), own = symbols('area-40.sym'), banks = Object.fromEntries([40, 41, 42, 43, 44, 45, 46, 47, 48, 50, 51, 52].map(b => [b, symbols(`area-${b}.sym`)]));
const hero = Object.fromEntries(fs.readFileSync(path.join(dir, 'mines/build/mobs/hero-names.fth'), 'latin1').split('\n').filter(l => l.includes('CONSTANT')).map(l => [l.split(' ')[2], parseInt(l, 16)]));

const WAVES = process.argv.includes('waves'), OLMEC = process.argv.includes('olmec') || !!process.env.FAULT_OLMEC;
const BONES = process.argv.includes('bones');   // bones that wait among them: nothing finds them, oFakeBones.gml is no oEnemy
const KINGS = process.argv.includes('kings') || !!process.env.FAULT_KINGS;
const HOPPERS = TEMPLE ? ['hawkman'] : ICE ? ['alien'] : ['frog', 'fireFrog', 'zombie'], LISTED = TEMPLE ? ['hawkman', 'hawkman', 'tombLord'] : ICE ? ['yeti', 'ufo', ...KINGS ? ['yetiKing', 'alienBoss'] : []] : [...HOPPERS, 'monkey', 'manTrap', 'vampire', 'piranha', 'deadFish', 'jaws'], OURS = TEMPLE ? ['hawkman', 'magma', 'magmaMan', 'tombLord', 'fly', 'psychicWaveP'] : ICE ? ['yeti', 'alien', 'ufo', 'alienEject', 'laser', 'ufoCrash', 'yetiKing', 'alienBoss', 'psychicWave'] : LISTED, MINES = ['snake', 'bat', 'caveman', 'damsel', 'shopkeeper', ...BONES ? ['fakeBones'] : []], CODE = { ...BONES && { skeleton: 0xE2 }, ...Object.fromEntries([...OURS, ...MINES].map(t => [t, THING[t] ?? { alien: 0xC0, alienEject: 0xC1, laser: 0xC2, ufoCrash: 0xC3, psychicWave: 0xC4, magma: 0xC5, magmaMan: 0xC6, fly: 0xC7, psychicWaveP: 0xC8 }[t]])), sight: 0xE4, bullet: 0xE6 };
const BANK = { monkey: 41, manTrap: 42, vampire: 43, piranha: 44, deadFish: 44, jaws: 44 }, BIG = ['manTrap', 'vampire', 'hawkman'];
const NAMES = Object.fromEntries(Object.entries(CODE).map(([t, n]) => [n, t])), ITEMS = { skull: THING.skull, fireFrogBomb: 0xF9, bomb: 0xE8, blast: 0xE9, looseRope: 0xF8, goldNugget: THING.goldNugget, shotgun: THING.shotgun, fishBone: 0xFC, sceptre: 0xFD, rock: THING.rock, jar: THING.jar, crate: THING.crate, bombBag: THING.bombBag, arrow: 0xEE, goldBar: THING.goldBar, capePickup: THING.capePickup, ...Object.fromEntries(['spikeShoes', 'sapphireBig', 'emeraldBig', 'rubyBig', 'ropePile'].map(t => [t, THING[t]])) };
// half, top, bottom of those that lie about
const SIZES = { rock: [4, 4, 4], jar: [4, 6, 6], crate: [6, 0, 8], bombBag: [6, 2, 6], arrow: [4, 4, 4], goldBar: [4, 4, 4], looseRope: [4, 4, 4], skull: [4, 4, 4] };
const [OTYPE, OFL, OXL, OXH, OYL, OYH, OVXL, OVXH, OVYL, OVYH, , MTIME, , OHP, OFACE, , , , MSTAT, , WIDTH, HEIGHT, OEXTRA, OSOURCE] = Array.from({ length: 25 }, (_, i) => 0x74A0 + 64 * i);
const MORDER = 0x7030, MCOUNT = 0x70D8, MDIRTY = 0x70D9, MRANDOM = 0x70DA, LOGICX = 0xBD, LOGICY = 0xBF, THINGS = 0x7220, MSPIKES = 0x70DF, CROOKED = 0x6906,
  HOLDS = 0x71D8, HITD = 0x7AC3, HITS = 0x7AC4, TURN = 0x7ED8, FIRE = 0x7C98, GUN = 0x7204, ANGRY = 0x7205, FORSALE = 0x71F7, EXITX = 0x71F9, THIEF = 0x7207,
  AR0 = 0x7F3B, AR1 = 0x7F4B, AR2 = 0x7F5B, AHIDDEN = 0x7F6B, BOMBS = 0x71D4, ROPES = 0x71D6, MONEY = 0x71E0, MONEYHI = 0x71DC,
  GIVEN = 0x7210, AWET = 0x7F38, ASWIM = 0x7F39, AREA_NUMBER = 0x7E7D;

// --- cycles, from the call into bank 40 to the way back ---
const costs = {}, cost = (name, c) => { const p = costs[name] ??= { count: 0, sum: 0, max: 0 }; p.count++; p.sum += c; if (c > p.max) p.max = c; };
let coldBegan = 0, cells = '', cellsNow = false, who = '', began = 0, looked = false, slowly = false, stepBegan = 0, stepCost = 0, inOurs = 0, ours = false, mem = own;
const boot = file => createNes(file, { fast: true, watch: [banks[45].ACOLD, banks[45].AREA_AFTER, sym.MOBS_BANK, 0xDFFD, 0xDFFA, 0xDFF7, 0xDFF4, ...Object.values(banks).flatMap(b => [b.MSEEN, b.MLEAN]).filter(a => a), sym['MOBS-STEP']], onExec(pc) {
  if (cellsNow && pc === banks[45].ACOLD) coldBegan = n.cycles; else if (cellsNow && pc === banks[45].AREA_AFTER && coldBegan) { cost('springs and barrier', n.cycles - coldBegan); coldBegan = 0; }
  if (pc === sym.MOBS_BANK) {
    if (cells) { const c = n.cycles - began; cost('cells: ' + cells, c); if (cells === 'before') { let near = 0; for (let i = read(TCOUNT); i--;) { const x = 16 * read(TCOL + i) - word(LOGICX), y = 16 * read(TROW + i) - word(LOGICY); if (x > -40 && x < 344 && y > -24 && y < 248) near++; } cost(`cells: before, ${String(near).padStart(2)} traps near`, c); } cells = ''; } cellsNow = n.state.a === 0xAD;
    if (who) { const c = n.cycles - began; cost(who + (slowly ? ', block off the grid' : looked ? ', new cell' : ', same cell'), c); cost(who + ', all', c); cost('creature of ours, all', c); inOurs += c; who = ''; }
    ours = n.state.a === 0xA8 || n.state.a !== 0xAD && banks[n.state.a & 127] !== undefined && n.state.a > 0xA8; mem = banks[n.state.a & 127];
    if (n.state.a === 0x82 && stepBegan) { stepCost = n.cycles - stepBegan; stepBegan = 0; }
  } else if (pc === sym['MOBS-STEP']) stepBegan = n.cycles, inOurs = 0;
  else if (cellsNow) { if (pc === 0xDFF4 || pc === 0xDFFA || pc === 0xDFF7) { cells = pc === 0xDFF4 ? 'before' : pc === 0xDFFA ? 'after' : 'struck?'; began = n.cycles; } }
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
let stack = -1;   // the ROM's stack pointer between commands: a word that loses it would wreck the game's stack
function command(op) {
  const done = word(sym['MT-DONE']);
  write(sym['MT-COMMAND'], op);
  for (let guard = 0; word(sym['MT-DONE']) !== (done + 1 & 0xFFFF); guard++) { n.instruction(); if (guard > 100000) throw Error('no answer ' + globalThis.SS + ' ' + JSON.stringify(n.state)); }
  if (stack >= 0 && n.state.x !== stack) throw Error(`stack pointer ${n.state.x} and not ${stack} after command ${op}, seed and step ${globalThis.SS}`); stack = n.state.x;
}
const wide = (l, s) => signed(read(l + s) | read(l + 64 + s) << 8), put = (l, s, v) => { write(l + s, v & 255); write(l + 64 + s, v >> 8 & 255); };
let clock = 0;
const wide1 = a => word(a) << 16 >> 16;
const more = s => {   // what the fields of a kind say
  const type = NAMES[read(OTYPE + s)], e = read(OEXTRA + s), rec = e >> 4, k = e >> 3 & 7;
  if (type === 'monkey') { const grabs = read(MSTAT + s) === 7, b = read(AR2 + rec), at = a => read(a + rec) << 24 >> 24; return { throwWait: b & 63, up: !!(b & 64), ...grabs ? { grabX: at(AR0), grabY: at(AR1) } : { grabWait: at(AR0), vineWait: at(AR1) } }; }
  if (type === 'ufo') { const b = read(0x67BC + s); return { shift: read(0x66E8 + s) << 24 >> 24, side: b >> 7, anim: b & 63 }; }   // bit 6: he has heard it
  if (type === 'laser' || type === 'ufoCrash') return { fy: read(0x67BC + s) };
  if (type === 'alienEject') { const d = read(0x66E8 + s); return { fx: 0, fy: read(0x67BC + s), dir: d === 2 ? 99 : d, counter: 0, anim: read(MTIME + s) }; }
  if (type === 'yetiKing') { const e = read(OEXTRA + s); return { rest: read(0x66E8 + s), anim: read(0x67BC + s), hit: e >> 4 }; }
  if (type === 'tombLord') return { rest: read(AR0 + rec), anim: read(AR1 + rec), hit: read(AR2 + rec) & 31 };
  if (type === 'fly') return { fy: read(MTIME + s), counter: 0 };
  if (type === 'alienBoss') return { rest: read(0x66E8 + s), anim: read(0x67BC + s) };
  if (type === 'psychicWave' || type === 'psychicWaveP') return { status: 0, hp: 1, fx: read(MSTAT + s), fy: read(OHP + s), grown: read(MTIME + s), counter: type === 'psychicWave' ? 0 : Math.max(0, 5 - read(MTIME + s)) };
  if (type === 'yeti') { const a = read(0x66E8 + s), b = read(0x67BC + s); return { anim: a & 15, hit: a >> 4, sight: b >> 4, bounced: !!(b & 2), low: !!(b & 1) }; }
  if (type === 'manTrap') { const b = read(AR2 + rec); return { anim: read(AR1 + rec), ate: !!(b & 2), low: !!(b & 1), counter: read(MTIME + s) + 64 * (b & 4) }; }
  if (type === 'hawkman') { const b = read(AR2 + rec); return { anim: read(AR0 + rec), sight: read(AR1 + rec), bounced: !!(b & 2), low: !!(b & 1), fast: !!(b & 4), counter: read(MTIME + s) + 32 * (b & 8) }; }
  if (type === 'magma') return { x: wide(OXL, s) + 8, y: wide(OYL, s) + 8, status: 0, counter: 0, life: read(MTIME + s), anim: read(MSTAT + s), pull: e >> 4 & 7, fresh: e >> 7, hp: read(OHP + s) };
  if (type === 'magmaMan') return { hp: read(OHP + s), ...(e & 15) === firstPic.MAGMAMAN + 2 ? { counter: 0, anim: read(MTIME + s) } : { anim: e >> 4 } };
  if (type === 'vampire') { const b = read(AR2 + rec); return { bounced: !!(b & 2), low: !!(b & 1) }; }
  if (type === 'jaws') return { anim: read(AR0 + rec), low: !!(read(AR2 + rec) & 1), dirX: wide1(0x7F6D), dirY: wide1(0x7F6F) };
  if (type === 'caveman') return { sight: e & 7, bounced: !!(e & 128) };
  if (type === 'sight') return { counter: 0, age: clock - (read(MTIME + s) | e << 8) & 65535 };
  if (type === 'shopkeeper') return { bounced: !!(e & 128), style: e & 7, turn: read(TURN + k), firing: read(FIRE + k), hasGun: !!(read(GUN) >> k & 1), hit: read(HITS + k) };
  if (type === 'bullet') return { age: read(MTIME + s), counter: 0, enemyRound: !!(e & 128) };
  if (type === 'damsel') return { hit: read(HITD), bounced: !!(e & 128) };
  return {};
};
const moreOf = o => o.type === 'magma' ? { life: o.life, anim: o.anim, pull: Math.round(o.pull * 10 / 256), hp: Math.max(0, o.hp) } : o.type === 'magmaMan' ? { anim: o.anim, hp: Math.max(0, o.hp), counter: o.pic === 2 ? 0 : o.counter } : o.type === 'hawkman' ? { anim: o.anim, sight: o.sight, bounced: !!o.bounced, low: o.oy === 6, fast: !!o.fast, counter: Math.max(0, o.counter) } : ['yetiKing', 'tombLord'].includes(o.type) ? { rest: o.rest, anim: o.anim, hit: o.hit } : o.type === 'alienBoss' ? { rest: o.rest, anim: o.anim } : ['psychicWave', 'psychicWaveP'].includes(o.type) ? { fx: o.fx, fy: o.fy, grown: o.grown } : o.type === 'ufo' ? { shift: o.shift, side: o.side, anim: o.anim } : ['laser', 'ufoCrash', 'fly'].includes(o.type) ? { fy: o.fy } : o.type === 'alienEject' ? { fx: o.fx, fy: o.fy, dir: o.dir, anim: o.anim } : o.type === 'yeti' ? { anim: o.anim, hit: o.hit, sight: o.sight, bounced: !!o.bounced, low: o.oy === 6, counter: Math.max(0, o.counter) } : o.type === 'monkey' ? { throwWait: o.throwWait, up: o.up, ...o.status === 7 ? { grabX: o.grabX, grabY: o.grabY } : { grabWait: o.grabWait, vineWait: o.vineWait } } : o.type === 'manTrap' ? { anim: o.anim, ate: !!o.ate, low: o.oy === 6 } : o.type === 'vampire' ? { bounced: !!o.bounced, low: o.oy === 6, counter: Math.max(0, o.counter) } : o.type === 'piranha' && o.status === 3 ? { counter: o.bite } : o.type === 'jaws' ? { anim: o.anim, low: o.ox < 0, dirX: o.dirX, dirY: o.dirY }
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
const F = H.math.scalar, seen = {}, note = k => { seen[k] = (seen[k] || 0) + 1; }, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let creatureSteps = 0, compared = 0, steps = 0, mostActive = 0;

function run(seed) {
  let s = seed * 0x9E3779B1 >>> 0 || 1;
  const rand = m => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % m; };   // the test's own chances
  const behind = [];
  const level = TEMPLE ? 13 + seed % 3 : (ICE ? 9 : 5) + seed % 4, data = generate(seed, level), { cols, rows } = data, kind = data.kind.slice();
  if (TEMPLE) kind.forEach((k, i) => { if (/^arrow/i.test(kinds[k].name)) kind[i] = KIND.brick; });   // the mines' traps and their arrows are not in this test
  if (ICE) kind.forEach((k, i) => { const to = { thinIce: 'ice', darkFall: 'brick' }[kinds[k].name]; if (to) kind[i] = KIND[to]; });   // the cells of the ice come later
  if (ICE && seed % 2) for (let k = 0; k < 8; k++) { const c = 2 + rand(cols - 5); for (let r = rows - 4; r < rows; r++) kind[r * cols + c] = kind[r * cols + c + 1] = KIND.empty; }   // ways out at the bottom
  if (TEMPLE) for (let k = 0, more = OLMEC ? 45 : 14; k < 4000 && more; k++) {   // lava that spurts, some of it behind smash traps
    const i = cols + rand(kind.length - 2 * cols); if (i % cols && kind[i] === KIND.brick && kind[i - cols] === KIND.empty) { more--; if (rand(5) === 0) { kind[i] = KIND.smashTrap; if (rand(3)) behind.push(THING.hiddenCell, i % cols, i / cols | 0, KIND.lavaSpurt); } else kind[i] = KIND.lavaSpurt; }
  }
  if (ICE) {   // more springs, and an emitter with its barrier in every level
    const solid = i => kindFlags[kind[i]] & 1, free = i => kind[i] === KIND.empty;
    if (!kind.includes(KIND.barrierEmitter)) for (let k = 0; k < 3000; k++) { const i = cols * 2 + rand(cols * 26); if (i % cols > 1 && i % cols < cols - 2 && solid(i - cols) && [0, 1, 2, 3].every(r => free(i + r * cols))) { kind[i] = KIND.barrierEmitter; for (let r = 1; r < 4; r++) kind[i + r * cols] = r === 3 && seed & 1 ? KIND.brick : KIND.barrier; break; } }
    for (let k = 0; k < 500 && kind.filter(k => k === KIND.springTrap).length < 9; k++) { const i = cols * 2 + rand(cols * (rows - 4)); if (free(i) && solid(i + cols) && i % cols && i % cols < cols - 1) kind[i] = KIND.springTrap; }
  }
  if (seed % 3 === 1) for (let i = cols; i < kind.length - cols; i++) if (kind[i] === KIND.empty && kindFlags[kind[i + cols]] & 1 && rand(6) === 0) {   // pools of lava, also deep ones, and spikes
    kind[i] = rand(3) ? KIND.lava : KIND.spikes; if (kind[i] === KIND.lava && kind[i - cols] === KIND.empty) kind[i - cols] = KIND.lavaTop ?? KIND.lava; note('lava and spikes put in');
  }
  if (seed % 4 > 1 && !TEMPLE) { const top = 6 + rand(20); for (let i = top * cols; i < (top + 4 + seed % 5) * cols; i++) if (kind[i] === KIND.empty) kind[i] = i < (top + 1) * cols ? KIND.waterTop : KIND.water; note('water put in'); }
  const lairs = [];
  if (KINGS) for (let k = 0; k < 60 && lairs.length < 5; k++) {   // room for the yeti king and the boss of the aliens near the hero, with ice around it
    const c = data.start.col + rand(27) - 13, r = data.start.row + rand(17) - 8; if (c < 4 || r < 3 || c > cols - 9 || r > rows - 6 || lairs.some(l => Math.abs(l[0] - c) < 7 && Math.abs(l[1] - r) < 4)) continue;
    for (let y = -1; y < 4; y++) for (let x = -1; x < 6; x++) { const i = (r + y) * cols + c + x, inside = y > -1 && y < 3 && x > -1 && x < 5; if (inside) kind[i] = KIND.empty; else if (rand(4) && (y > 2 || kindFlags[kind[i]] & 1)) kind[i] = KIND.ice; }
    lairs.push([c, r]);
  }
  const near = (i, d) => kind[i + d] === KIND.empty, spots = [...kind.keys()].filter(i => i > 2 * cols && i < kind.length - 3 * cols && i % cols > 1 && i % cols < cols - 2);
  if (seed % 2 && !ICE && !TEMPLE) for (let k = 0; k < 6; k++) {   // spear traps, with a way beside them
    const l = spots.filter(i => kindFlags[kind[i]] & 1 && kind[i] === KIND.brick && kind[i + cols] === KIND.brick && kindFlags[kind[i + 2 * cols]] & 1 && (near(i, 1) || near(i, -1))), i = l[rand(l.length || 1)];
    if (i && kind.filter(k => /spear/.test(kinds[k].name)).length < 23) { kind[i] = KIND.spearTop; kind[i + cols] = KIND.spearBottom; }
  }
  const plants = ['tree', 'grave', 'treeBranch', 'leaves', 'leavesRight', 'leavesTop', 'graveWet'], at = spots[rand(spots.length)], idol = !ICE && !TEMPLE && seed % 5 === 0 && !kind.includes(KIND.trapBlock);
  if (seed % 3 === 0 && !ICE && !TEMPLE) for (let k = 0; k < 12; k++) { const i = spots[rand(spots.length)]; if (kind[i] === KIND.empty) kind[i] = KIND[plants[rand(plants.length)]]; }
  if (idol) for (let d = -3; d < 3; d++) if (kind[at + d] !== KIND.border) kind[at + d] = KIND.trapBlock;
  const liquids = [...new Set(kind)].reduce((a, k) => a | (kindLiquid[k] || 0), 0);
  const looksNow = Uint8Array.from(data.look || kind);
  const cave = ICE ? require('../../build/art/ice/looks.json') : LOOKS;
  if (ICE) kind.forEach((k, i) => { if (k === KIND.springTrap) looksNow[i] = cave.sSpringTrap; });
  const lookOf = (i, k) => k === KIND.empty ? cave[`bgCave_${i % cols & 3}_${i / cols & 3}`] : k === KIND.treeBranch ? BANKLOOK[k] + (kind[i - 1] === KIND.tree ? 1 : 0) + (looksNow[i] >= LOOKS.sLeavesDead ? 2 : 0) : BANKLOOK[k];
  const map = createMap(cols, rows, Uint8Array.from(kind, k => kindFlags[k]));
  map.open = ICE;
  let x = (seed ^ level * 0x9E37) & 65535 || 1, w = seed >>> 16 & 65535;
  const roll = m => { x = (x ^ x << 7) & 65535; x ^= x >>> 9; x = (x ^ x << 8) & 65535; w = w + 0x6487 & 65535; return Math.floor((x + w & 65535) * m / 65536); };
  const objects = [], h = H.createHero(data.start.col * 16 + 8, data.start.row * 16 + 8);
  let born = 0;
  const spears = [], hidden = [];
  let items = [], lying = [], full = false, letGo = 0, waiting = [];   // with no free slot nothing is made: the slots of the dead are free at the end of the step (MGONE)
  const world = { nes: true, level: OLMEC ? 16 : TEMPLE ? 13 + seed % 3 : undefined, map, kind, cols, rows, hero: h, get objects() { return [...objects, ...lying, ...items, ...spears, ...hidden, ...map.blocks.map(b => ({ type: 'pushBlock', x: b.x, y: b.y }))]; }, money: 0, ropes: 0, bombs: 0, exit: { x: 0, y: 0 }, thiefLevel: 0, sameShop: () => false, changes: [], ring: 0, setKind(c, r, k) { const i = r * cols + c; note('cell: ' + kinds[kind[i]].name + ' to ' + kinds[k].name); if (BANKLOOK[k] !== undefined && !(kindFlags[k] & 1)) looksNow[i] = lookOf(i, k); kind[i] = k; map.cellFlags[i] = kindFlags[k]; map.cellExtra[i] = kindExtra[k]; this.changes.push(i); this.ring++; }, rescueDamsel() {}, detonate(o) { if (o.fuse === undefined && items.at(-1) === o) o.type = 'blast'; else o.fuse = 1; note('burst'); }, breakCell(c, r) { for (const [i, k] of [[r * cols + c, 0], [r * cols + c - cols, kind[r * cols + c - cols] === KIND.spikes ? 0 : -1]]) if (!k) { kind[i] = 0; map.cellFlags[i] = map.cellExtra[i] = 0; } note('a ray broke a cell'); }, collectMoney() {}, roll, level, time: 0, viewX: 0, viewY: 0, equipment: { spikeShoes: seed % 5 === 0 }, stats: { kills: 0 }, KIND, hasLava: !!(liquids & 2), held: null, blood() {},
    drop(vx, vy) { const o = this.held; if (!o) return; o.held = false; o.vx = vx; o.vy = vy; this.held = null; note('let go: ' + o.type); },
    remove(o) { o.dead = true; if (this.held === o) { this.held = null; note('gone from his hands: ' + o.type); } if (o.eaten !== undefined) return; },
    anger(from = h) {
      const far = o => (o.x - from.x) ** 2 + (o.y - from.y) ** 2, k = objects.filter(o => o.type === 'shopkeeper' && !o.dead).sort((a, b) => far(a) - far(b))[0];
      if (k && !k.angered && !k.deadBody) { k.status = 2; k.angered = true; this.thiefLevel += this.thiefLevel ? 3 : 2; note('anger'); }
    },
    spawn(type, px, py, props = {}) {
      if (full && (type === 'sight' || ICE && !ITEMS[type] || type === 'magma' || type === 'fly' || type === 'psychicWaveP')) { note(type + ' found no room'); return { dead: true, ...C.init(type, roll, props) }; }   // no free slot: a look comes 6 steps later, others never
      if (type === 'spears') { const s = { type, x: px, y: py, dead: false, ...props }; spears.push(s); note('spears'); return s; }
      if (ITEMS[type]) { const none = full; note(type + (none ? ' found no room' : ' made')); const it = { type, x: px, y: py, vx: 0, vy: 0, half: 4, top: 4, bottom: 4, ...(type === 'fireFrogBomb' ? { half: 6, bottom: 8 } : {}), ...props }; if (!none) items.push(it); return it; }
      const o = { id: ++born, type, x: px, y: py, vx: 0, vy: 0, dead: false, age: 0, source: 255, ...C.init(type, roll, props), ...props };
      objects.push(o); return o;
    } };
  const spurts = () => { const before = objects.length; X.spurts(world); for (const o of objects.slice(before)) note(o.dead ? 'out of the lava, gone at once' : o.type + ' out of the lava'); };
  const camera = () => {
    world.viewX = clamp(h.x < world.viewX + 128 ? h.x - 128 : h.x > world.viewX + 192 ? h.x - 192 : world.viewX, 0, Math.max(0, cols * 16 - 320));
    world.viewY = clamp(h.y < world.viewY + 96 ? h.y - 96 : h.y > world.viewY + 144 ? h.y - 144 : world.viewY, 0, Math.max(0, rows * 16 - 240));
  };
  for (let i = 0; i < kind.length; i++) map.cellExtra[i] = kindExtra[kind[i]];
  for (let i = 0; i < kind.length; i++) if (kind[i] === KIND.pushBlock) { kind[i] = KIND.empty; map.cellFlags[i] = 0; map.blocks.push({ x: i % cols * 16, y: (i / cols | 0) * 16, w: 16, h: 16, vy: 0, movable: true }); }
  for (let k = 0; map.blocks.length < 3 && k < 200; k++) { const c = 2 + rand(cols - 4), r = 2 + rand(rows - 4), bx = c * 16, by = r * 16; if (!map.hit(bx, by, 16, 16)) map.blocks.push({ x: bx, y: by, w: 16, h: 16, vy: 0, movable: true }); }
  let keepers = 0, cavemen = 0, ladies = 0;
  const lords = () => objects.filter(o => ['hawkman', 'tombLord'].includes(o.type) && !o.dead).length;   // 16 records; a level has at most 15
  const list = [], add = (t, c, r, extra) => { if (['hawkman', 'tombLord'].includes(NAMES[t]) && lords() > 14) return; const d = things[t]; world.spawn(NAMES[t], c * 16 + d.dx, r * 16 + d.dy, { extra, category: 'creature', source: list.length / 4 }); list.push(t, c, r, extra); if (NAMES[t] === 'jaws') mouths++; };
  const pool = [...kind.keys()].filter(i => kind[i] === KIND.water || kind[i] === KIND.waterTop), wide4 = pool.filter(i => [1, 2, 3, cols, cols + 1, cols + 2, cols + 3].every(d => kind[i + d] === KIND.water));
  let mouths = 0;
  for (let i = 0; i < data.things.length && data.things[i]; i += 4) if (data.things[i] === THING.hiddenCell || data.things[i] === THING.goldIdol) list.push(...data.things.slice(i, i + 4));
  if (seed % 3 === 0 && !ICE && !TEMPLE) for (let k = 0, i; k < 6; k++) if (Object.values(plants).includes(kinds[kind[i = spots[rand(spots.length)]]].name)) list.push(THING.hiddenCell, i % cols, i / cols | 0, [KIND.treeBranch, KIND.vine, KIND.spikes][rand(3)]);
  list.push(...behind);
  if (idol) list.push(THING.goldIdol, at % cols, at / cols - 2 | 0, 0);
  for (let i = 0; i < list.length; i += 4) if (list[i] === THING.hiddenCell) hidden.push({ type: 'hiddenCell', category: 'decoration', x: list[i + 1] * 16, y: list[i + 2] * 16, extra: list[i + 3] });
  const gold = list.findIndex((t, i) => i % 4 === 0 && t === THING.goldIdol); world.idolX = gold < 0 ? null : list[gold + 1] * 16;
  const wet = (type, c, r) => {   // fishes into water, if there is any; at most one mega mouth
    if (['yetiKing', 'alienBoss'].includes(type) && (map.hit(c * 16, r * 16, 32, 32) || rand(3) === 0)) type = 'yeti';
    if (type === 'tombLord' && map.hit(c * 16, r * 16, 32, 32)) type = 'hawkman';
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
    if (!NAMES[t] || FAR && MINES.includes(NAMES[t])) { [t, c, r] = wet(LISTED[rand(LISTED.length)], c, r); t = CODE[t]; extra = rand(2); }
    if (NAMES[t] === 'jaws' && mouths) continue;
    add(t, c, r, extra);
  }
  for (let k = 0; k < 400 && list.length < 4 * (8 + seed % (TEMPLE ? 12 : 20)); k++) { let c = 2 + rand(cols - 4), r = 2 + rand(rows - 4), t; if (!map.hit(c * 16, r * 16, 16, 16)) { t = k === 0 && !FAR && !keepers++ && seed % 3 === 0 ? 'shopkeeper' : !FAR && rand(4) === 0 && cavemen++ < 8 ? 'caveman' : BONES && rand(3) === 0 ? 'fakeBones' : LISTED[rand(LISTED.length)]; [t, c, r] = wet(t, c, r); add(CODE[t], c, r, t === 'shopkeeper' ? 1 : t === 'caveman' ? 0 : rand(2)); } }
  if (SHOPS) { let made = keepers; for (let i = 0, end = list.length; i < end && made < 3; i += 4) if (NAMES[list[i]] === 'manTrap') {   // shopkeepers beside man traps: they are eaten, and come out again when it dies
    const c = list[i + 1] + (rand(2) ? 1 : -1), r = list[i + 2]; if (!map.hit(c * 16, r * 16, 16, 16)) { add(CODE.shopkeeper, c, r, 1 + 16 * made++); objects.at(-1).style = 1; } } }
  lairs.forEach(([c, r], k) => { if (list.length < 4 * 44) add(CODE[k % 2 === seed % 2 ? 'yetiKing' : 'alienBoss'], c + rand(4), r + 1, 0); });
  const sleeping = new Map(objects.map(o => [o.source, JSON.stringify(plain(o))]));

  // the console's side
  n.prgRam.fill(0); n.prgRam.set(kind, 0); n.prgRam.set(looksNow, 0x910); n.prgRam.set(list, THINGS - 0x6000);
  write(0xA3, cols); write(0xA4, rows); setWord(MRANDOM, x); setWord(MRANDOM + 2, w); write(AWET, 0xFF); write(ASWIM, 0xFF);
  const putBits = l => { const off = l.map(b => (b.x | b.y) & 15 ? 1 : 0); write(CROOKED, off.reduce((a, b) => a + b, 0)); for (let i = 0; i < 8; i++) write(CROOKED + 1 + i, off.slice(8 * i, 8 * i + 8).reduce((a, b, k) => a | b << k, 0)); };
  const putBlocks = () => { const l = map.blocks; write(hero.H_BLOCKCOUNT, l.length); write(0x7FDC, l.length); l.forEach((b, i) => { setWord(hero.H_BLOCKS + 4 * i, b.x); setWord(hero.H_BLOCKS + 4 * i + 2, b.y); });
    putBits(l); };
  if (TEMPLE) {   // setUp in reference/area-temple.js, only the lava
    const under = i => list.some((t, k) => k % 4 === 0 && t === THING.hiddenCell && list[k + 1] === i % cols && list[k + 2] === (i / cols | 0) && list[k + 3] === KIND.lavaSpurt);
    world.spurts = []; kind.forEach((k, i) => { if (k === KIND.lavaSpurt || k === KIND.smashTrap && under(i)) { const time = 100 + roll(201); world.spurts.push({ i, time, left: time }); } }); note('cells that spurt', world.spurts.length);
  }
  if (ICE) { world.springs = []; kind.forEach((k, i) => { if (k === KIND.springTrap && world.springs.length < I.SPRING_LIMIT) world.springs.push({ i, counter: 0 }); if (k === KIND.barrierEmitter) world.emitter = { x: i % cols * 16, y: (i / cols | 0) * 16 }; }); world.ringFull = n => world.ring >= n;
    world.paintSprings = () => {
      for (const { i, counter } of world.springs) {
        if (kind[i] !== KIND.springTrap) continue;
        const phase = 10 - counter, look = phase >= 1 && phase <= 8 ? cave['sSpringFrame' + phase] : cave.sSpringTrap;
        if (looksNow[i] === look) continue;
        if (world.ringFull(32)) break;
        looksNow[i] = look;
        world.ring++;
        note('spring picture changed');
      }
    };
  }
  write(AREA_NUMBER, OLMEC ? 4 : TEMPLE ? 3 : ICE ? 2 : 1); write(0x7AA4, world.level ?? 0); putBlocks(); command(1); if (OLMEC) command(20);
  if (TEMPLE && (word(MRANDOM) !== x || word(MRANDOM + 2) !== w)) throw Error(`seed ${seed}: rolls of LAVA-INIT`);
  if (read(AWET) !== liquids || read(ASWIM)) throw Error(`seed ${seed}: AREA_INIT ${read(AWET)} ${liquids}`);
  world.money = rand(4) ? rand(3000) : 70000; world.ropes = rand(3); world.bombs = rand(3);
  const purse = () => { write(BOMBS, world.bombs); write(ROPES, world.ropes); setWord(MONEY, world.money & 65535); write(MONEYHI, world.money >> 16); }; purse(); setWord(EXITX, 0xFFFF);
  write(MSPIKES, Number(world.equipment.spikeShoes)); write(AREA_NUMBER, OLMEC ? 4 : TEMPLE ? 3 : ICE ? 2 : 1); if (FAR) write(sym.THROTTLE_ENABLED, 1);
  const give = (...v) => v.forEach((b, i) => write(GIVEN + i, b & 255)), slots = () => Array.from({ length: read(MCOUNT) }, (_, i) => read(MORDER + i));
  let q = seed * 2654435761 >>> 0 || 1;       // numbers of its own, so that all the rest stays as it was
  const quick = n => { q ^= q << 13; q ^= q >>> 17; q ^= q << 5; q >>>= 0; return q % n; };
  let pad = 0, hold = 0, shove = 0, shoved = null, shoveBy = 1, deadFor = 0, swim = 0, fillers = [];

  for (let t = 0; t < STEPS; t++) {
    globalThis.SS = seed + ' step ' + t; let old = [], oldHero = h;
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
    if (map.open) { if (h.y > rows * 16 - 24) { h.x = data.start.col * 16 + 8; h.y = data.start.row * 16 + 8; h.vx = h.vy = 0; note('hero out of the map'); } for (const b of map.blocks) if (b.y > rows * 16 - 24) { b.x = data.start.col * 16; b.y = data.start.row * 16; b.vy = 0; } }
    if (h.time !== world.time) throw Error('the clocks differ');
    if (h.dead && ++deadFor > 60) { h.dead = false; h.hp = 4; deadFor = 0; h.hidden = false; h.invincible = 0; write(AHIDDEN, 0); }
    const alive = objects.filter(o => !o.dead && o.category !== 'effect' && OURS.includes(o.type)), any = l => l[rand(Math.max(1, l.length))];
    if (rand(30) === 0) {   // near one of ours, or falling onto it, or at the very edge of its picture
      const tall = (KINGS || TEMPLE) && rand(3) ? alive.filter(o => o.h === 32 && o.active) : [], o = any(tall.length ? tall : alive), how = rand(3);
      for (let k = 0; o && k < 12; k++) {
        const hx = o.x + (how === 0 ? rand(160) - 72 : how === 2 && rand(2) ? [-5, -4, 20, 21][rand(4)] : rand(34) - 9), hy = o.y + (how === 0 ? rand(140) - 60 : how === 1 ? -4 - rand(20) : rand(34) - 9);
        if (hx < 24 || hy < 24 || hx > cols * 16 - 24 || hy > rows * 16 - 24 || map.hit(hx - 5, hy - 8, 10, 16)) continue;
        h.x = hx; h.y = hy; h.vx = 0; h.vy = how === 1 ? 512 + rand(1000) : rand(1500) - 500; h.fallTimer = rand(rand(8) ? 40 : 1300); h.invincible = rand(3) ? 0 : 10;
        h.state = how === 1 ? H.STATE.FALLING : [H.STATE.FALLING, H.STATE.JUMPING, H.STATE.STANDING, H.STATE.DUCKING, H.STATE.LOOKING_UP, H.STATE.RUNNING][rand(6)];
        if (rand(12) === 0) { h.stunned = true; h.stunTimer = 20; } note('hero put ' + ['near', 'over', 'beside'][how]); break;
      }
    }
    if (ICE && quick(30) === 0) {   // at the barrier, its emitter or a spring
      const e = world.emitter, s = world.springs[quick(world.springs.length || 1)], at = e && quick(2) ? [e.x + quick(40) - 12, e.y + quick(80) - 8] : s && [s.i % cols * 16 + quick(20) - 2, (s.i / cols | 0) * 16 + quick(16) - 8];
      if (at && at[0] > 24 && at[1] > 24 && !map.hit(at[0] - 5, at[1] - 8, 10, 16)) { h.x = at[0]; h.y = at[1]; h.vx = 0; h.vy = quick(1000); h.state = [H.STATE.FALLING, H.STATE.STANDING, H.STATE.DUCKING][quick(3)]; h.invincible = quick(4) ? 0 : 10; h.fallTimer = 0; note('hero put at a ' + (e && at[0] - e.x < 28 && at[0] > e.x - 13 ? 'barrier' : 'spring')); }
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
    const wet = objects.filter(o => !(TEMPLE && o.held) && o.category !== 'effect' && o.slot !== undefined && !o.dead && o.active && OURS.includes(o.type)), o = any(wet);
    if (o && rand(12) === 0) {   // one of them at an edge of lava, spikes or water in the view, falling or not
      const c0 = world.viewX >> 4, r0 = world.viewY >> 4, at = [];
      for (let r = r0; r < r0 + 15 && r < rows; r++) for (let c = c0; c < c0 + 20; c++) { const k = kind[r * cols + c]; if (kindLiquid[k] || k === KIND.spikes) at.push([c, r, k]); }
      const p = any(at);
      if (p) {
        const px = p[0] * 16 - 8 + (rand(2) ? [-1, 0, 15, 16][rand(4)] : rand(16)), py = p[1] * 16 + (p[2] === KIND.spikes ? -16 + rand(8) : -14 + [-1, 0, 1, 2, 15, rand(16)][rand(6)]);
        if (px > 0 && py > 0 && !map.hit(px + 4, py + 4, 8, 12)) {
          o.x = px; o.y = py; o.vy = o.type === 'ufo' ? o.vy : ['piranha', 'deadFish'].includes(o.type) ? 0 : [0, 511, 512, 513, 768, 1024, rand(2560)][rand(7)]; put(OXL, o.slot, px); put(OYL, o.slot, py); put(OVYL, o.slot, o.vy); write(0x7720 + o.slot, 2);
          note('put at ' + (p[2] === KIND.spikes ? 'spikes' : kindLiquid[p[2]] === 2 ? 'lava' : 'water'));
        }
      }
    }
    if (ICE && rand(40) === 0) {   // a UFO about to fire; over him, or over another one, or low over the floor
      const o = any(wet.filter(o => o.type === 'ufo')), over = rand(3) ? h : any(wet), px = over ? over.x + rand(16) - 12 : 0, py = over ? over.y - 24 - rand(60) : 0;
      if (o && over !== o && px > 16 && py > 16 && !map.hit(px, py, 16, 16)) { o.x = px; o.y = py; o.status = 2; o.anim = 28 + rand(5); put(OXL, o.slot, px); put(OYL, o.slot, py); write(MSTAT + o.slot, 2); write(0x67BC + o.slot, o.anim | o.side << 7); write(0x7720 + o.slot, 2); note('a UFO about to fire'); }
    }
    if (TEMPLE && rand(40) === 0 && objects.length < 40) {   // magma comes out of the lava, or is about to become a man
      let s = 63; while (s >= 0 && read(OTYPE + s)) s--;
      const over = rand(2) && any(wet) || h, px = over.x + rand(120) - 60, py = over.y - rand(50), lies = rand(3) === 0, pull = 1 + rand(6), p = { vx: rand(2047) - 1023, vy: 256 - rand(1280), pull: F(pull / 10), life: 1 + rand(60), hp: 1 + rand(200), anim: rand(lies ? 70 : 40), pic: Number(lies) };
      if (s >= 0 && px > 24 && py > 24 && !map.hit(px - 8, py - 8, 16, 16)) {
        for (let k = 0; k < 25; k++) write(OTYPE + s + 64 * k, 0);
        write(OTYPE + s, CODE.magma); write(OFL + s, 10); write(0x7720 + s, 2); write(OSOURCE + s, 255); write(OFACE + s, 1); put(OXL, s, px - 8); put(OYL, s, py - 8); put(OVXL, s, p.vx); put(OVYL, s, p.vy);
        write(MTIME + s, p.life); write(OHP + s, p.hp); write(MSTAT + s, p.anim); write(OEXTRA + s, pull << 4 | p.pic); write(MORDER + read(MCOUNT), s); write(MCOUNT, read(MCOUNT) + 1);
        world.spawn('magma', px, py, p).slot = s; note('made: magma');
      }
    }
    if (TEMPLE && quick(10) === 0) {   // a tomb lord near the hero or another one, about to spit
      const o = objects.find(o => o.type === 'tombLord' && o.slot !== undefined && !o.dead && o.active), at = quick(2) && any(wet) || h;
      for (let k = 0; o && k < 8; k++) {
        const px = at.x + quick(160) - 80, py = at.y - 20 + quick(16), left = quick(2); if (px < 17 || py < 17 || px > cols * 16 - 48 || py > rows * 16 - 48 || map.hit(px, py, 32, 32)) continue;
        Object.assign(o, { x: px, y: py, hp: 20, status: 3, anim: 20 + quick(16), facing: left ? -1 : 1, pic: left ? 3 : 7 }); const s = o.slot, e = read(OEXTRA + s);
        put(OXL, s, px); put(OYL, s, py); write(MSTAT + s, 3); write(OHP + s, 20); write(OFACE + s, 1 - left); write(OEXTRA + s, e & 240 | o.pic); write(AR1 + (e >> 4), o.anim); write(0x7720 + s, 2); note('a tomb lord about to spit'); break;
      }
    }
    if (TEMPLE && WAVES && quick(40) === 0) {   // he uses the sceptre; AWAVES, the door of bank 47
      setWord(hero.H_X, h.x); setWord(hero.H_Y, h.y); write(hero.H_FACE, h.facing & 255); command(22);
      const p = world.spawn('psychicWaveP', h.x + h.facing * 12, h.y - 2, { vx: h.facing * 1536, facing: h.facing });
      if (!p.dead) p.slot = read(MORDER + read(MCOUNT) - 1);
    }
    if (TEMPLE && rand(100) === 0 && objects.length < 45 && lords() < 16) {   // one of Olmec's worshippers gets up
      let s = 63; while (s >= 0 && read(OTYPE + s)) s--;
      const px = clamp(h.x + rand(200) - 100, 16, cols * 16 - 32) & ~15, py = clamp(h.y - rand(60), 16, rows * 16 - 32) & ~15, at = (py >> 4) * cols + (px >> 4);
      const type = kind[at] === KIND.empty && kind[at + cols] === KIND.brick && !map.hit(px, py, 16, 16) && rand(4) ? 'caveman' : 'hawkman';   // he kneels on a floor
      if (s >= 0) {
        write(OTYPE + s, THING[type + 'Worship']); put(OXL, s, px); put(OYL, s, py); give(CODE[type]); write(sym.MT_SLOT, s); command(18);
        world.spawn(type, px, py, type === 'hawkman' ? { status: 98, hp: 1, vx: -768, vy: -1280, counter: 300 } : { facing: 1, status: 2 }).slot = read(sym.MT_SLOT); note('gets up: ' + type);
      }
    }
    // --- the words for others ---
    const made = objects.filter(o => o.category !== 'effect' && o.slot !== undefined && !o.dead), awake = made.filter(o => o.active && OURS.includes(o.type));
    if (rand(30) === 0 && made.length) {
      const o = any(rand(4) && awake.length ? awake : made.filter(o => OURS.includes(o.type)).concat(awake)), source = [0, 1, 2, 4, 5, 6][rand(6)], amount = [1, 2, 2, , 1, 4, 30][source], fromX = o ? Math.max(0, o.x + rand(40) - 20) : 0, by = { vx: rand(4000) - 2000 };
      if (o) { give(fromX, fromX >> 8, amount, source, by.vx, by.vx >> 8); write(sym['MT_SLOT'], o.slot); setWord(hero.H_Y, h.y); command(3); C.hit(o, world, amount, ['whip', 'machete', 'mattock', , 'projectile', 'bullet', 'bomb'][source], fromX, by); if (BIG.includes(o.type)) note(`${o.type} hit by ${source}, status then ${o.status}`); note(`hit by ${source}${o.active ? '' : ', asleep'}`); }
    }
    if (rand(20) === 0 && made.length) {
      const o = any(made), b = { x: Math.max(0, o.x + rand(50) - 30), y: Math.max(0, o.y + rand(50) - 30), w: 1 + rand(30), h: 1 + rand(24) };
      give(b.x, b.x >> 8, b.y, b.y >> 8, b.w, b.h); command(4);
      const is = Array.from({ length: read(sym.MT_SLOT) }, (_, i) => read(0x7D10 + i)), should = objects.filter(p => !p.dead && p.slot !== undefined && C.foe(p) && overlaps({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }, b)).map(p => p.slot);
      if (objects.some(p => !p.dead && p.slot !== undefined && p.type === 'fakeBones' && overlaps({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }, b))) note('looked for: bones, not found');
      if (is.join() !== should.join()) fail('found', [b, is, should, objects.filter(p => should.includes(p.slot) || is.includes(p.slot)).map(p => [p.type, p.slot, p.x, p.y, p.ox, p.oy, p.w, p.h, p.low, p.active, p.anim, read(0x67BC + p.slot)])]); compared++; note(is.length ? 'looked for: found' : 'looked for: none');
    }
    if (rand(ICE && t < 200 ? 15 : 150) === 0 && alive.length && objects.length < 45 && lords() < 16) {
      const at = any(alive), type = HOPPERS[rand(HOPPERS.length)], px = clamp(at.x + rand(60) - 30, 16, cols * 16 - 32), py = clamp(at.y - rand(20), 16, rows * 16 - 32);
      give(px, px >> 8, py, py >> 8); write(sym.MT_SLOT, CODE[type]); command(5); world.spawn(type, px, py).slot = read(sym.MT_SLOT); note('made: ' + type);
      if (ICE && rand(2)) {   // an alien thrown out, from it: also beside and above him, and with a half pixel
        const o = objects.at(-1), s = o.slot, by = rand(2), x = by ? Math.max(20, h.x + rand(30) - 15) : px + 8, y = by ? Math.max(20, h.y + 10 - rand(50)) : py + 8, fy = [0, 128, rand(256), 127 + rand(3)][rand(4)], dir = rand(3);
        Object.assign(o, C.init('alienEject', () => 0), { type: 'alienEject', x, y, vx: 0, vy: -1536 + 128 * rand(12), fx: 0, fy, dir: dir < 2 ? dir : 99 });
        write(OTYPE + s, CODE.alienEject); write(OFL + s, 10); write(OEXTRA + s, require('../../compiler/area-mobs').firstPic.alienEject); write(MSTAT + s, 0); write(MTIME + s, 0); write(0x66E8 + s, dir); write(0x67BC + s, fy); put(OXL, s, x); put(OYL, s, y); put(OVXL, s, 0); put(OVYL, s, o.vy); note('made: alienEject');
      }
    }
    if (rand(100) === 0 && !objects.some(o => ['caveman', 'shopkeeper'].includes(o.type) && (o.active || SHOPS && o.type === 'shopkeeper'))) { for (let i = 0; i < 64; i++) if (!read(OTYPE + i)) { write(OTYPE + i, THING.rock); write(OXH + i, 127); fillers.push(i); } full = true; }   // no free slot in this step
    // --- what lies about, what he carries, what he has ---
    lying = [];
    for (const o of awake) if ((o.type === 'monkey' && o.throwWait < 3 || rand(40) === 0) && rand(3) === 0 && !full) {
      const type = o.type === 'magmaMan' && rand(4) ? 'bomb' : Object.keys(SIZES)[rand(8)], [half, top, bottom] = SIZES[type] || [4, 4, 4], p = { type, x: Math.max(0, o.x + 8 + rand(40) - 20), y: Math.max(8, o.y + 8 + rand(40) - 20), vx: 0, vy: 0, half, top, bottom, static: true };
      let i = 63; while (i >= 0 && read(OTYPE + i)) i--;
      if (i < 0 || lying.length > 3) break;
      for (let k = 0; k < 24; k++) write(OTYPE + i + 64 * k, 0);
      if (type === 'bomb') { p.fuse = rand(2) ? rand(120) : undefined; write(MTIME + i, p.fuse || 0); note('a bomb near a magma man'); if (!p.fuse) p.fuse = undefined; }
      write(OTYPE + i, ITEMS[type]); write(OFL + i, 1); write(WIDTH + i, 2 * half); write(HEIGHT + i, top + bottom); put(OXL, i, p.x); put(OYL, i, p.y); write(0x7720 + i, 9); p.slot = i; lying.push(p);
    }
    if (ICE && !full && quick(4) === 0) {   // a thing at the barrier, its emitter or a spring in view, some of them fast
      const seen = o => o.x > world.viewX - 20 && o.x < world.viewX + 324 && o.y > world.viewY - 20 && o.y < world.viewY + 244, e = world.emitter, near = world.springs.filter(s => seen({ x: s.i % cols * 16, y: (s.i / cols | 0) * 16 })), s = near[quick(near.length || 1)], type = Object.keys(SIZES)[quick(8)], [half, top, bottom] = SIZES[type] || [4, 4, 4];
      const at = e && seen(e) && quick(2) ? [e.x + quick(40) - 12, e.y + quick(80) - 8] : s && [s.i % cols * 16 + quick(20) - 2, (s.i / cols | 0) * 16 + quick(16) - 2]; let i = 63; while (i >= 0 && read(OTYPE + i)) i--;
      if (at && i >= 0 && type !== 'bomb') {
        const v = quick(3) ? [0, 0] : [quick(2400) - 1200, quick(2400) - 1200], p = { type, x: at[0], y: at[1], vx: v[0], vy: v[1], half, top, bottom, static: !v[0] && !v[1] };
        for (let k = 0; k < 24; k++) write(OTYPE + i + 64 * k, 0);
        write(OTYPE + i, ITEMS[type]); write(OFL + i, 1); write(WIDTH + i, 2 * half); write(HEIGHT + i, top + bottom); put(OXL, i, p.x); put(OYL, i, p.y); put(OVXL, i, p.vx); put(OVYL, i, p.vy); write(0x7720 + i, p.static ? 9 : 2); p.slot = i; lying.push(p); note('a thing put at a spring or barrier');
      }
    }
    lying.sort((a, b) => b.slot - a.slot);
    if (world.held && --letGo <= 0) { const o = world.held; world.drop(rand(2000) - 1000, rand(1500) - 1000); setWord(HOLDS, 0xFFFF); put(OVXL, o.slot, o.vx); put(OVYL, o.slot, o.vy); write(0x7720 + o.slot, 2); note('thrown: ' + o.type); }
    if (!world.held && !h.dead && !FAR && rand(20) === 0) { const o = any(made.filter(o => o.active && !o.dead && o.status >= 98 && o.type !== 'damsel' && o.type !== 'magmaMan')); if (o) { world.held = o; o.held = true; letGo = rand(260) + 1; setWord(HOLDS, o.slot); note('carried: ' + o.type); } }
    if (rand(200) === 0) { world.money = rand(1500); world.ropes = rand(3); world.bombs = rand(3); purse(); }
    if (rand(80) === 0) { (TEMPLE && !kind.includes(KIND.ceilingTrap) ? require('../../reference/area-temple') : C).idol(world); write(AIDOL, 1); note('idol taken'); }
    if (!QUIET && rand(60) === 0) {   // what stands in cells goes, or what holds it
      const l = spots.filter(i => plants.includes(kinds[kind[i]].name) || kindLiquid[kind[i]] === 1 || /spear/.test(kinds[kind[i]].name)), at = l[rand(l.length || 1)];
      if (at) for (let k = 1 + rand(4); k > 0; k--) { const i = at + [0, cols, 1, -1, -cols][rand(5)]; if (kind[i] !== KIND.border && i > cols && i < kind.length - cols && i % cols > 0 && i % cols < cols - 1) { kind[i] = KIND.empty; looksNow[i] = 0; map.cellFlags[i] = map.cellExtra[i] = 0; write(0x6000 + i, 0); write(0x6910 + i, 0); ringed(i); write(MDIRTY, 1); } }
    }
    if (quick(10) === 0) {   // 14 to 27 pixels a step, whole ones and parts: pellets give their speed to a body and to one that outlives them
      const can = objects.filter(o => o.slot !== undefined && o.active && !o.dead && !o.held && OURS.includes(o.type) && o.category === 'creature' && !['piranha', 'deadFish', 'jaws'].includes(o.type))   /* who swims has no speed between steps */, bodies = can.filter(o => o.status >= 98), from = bodies.length && quick(2) ? bodies : can, o = from[quick(from.length || 1)];
      if (o) {
        const speed = () => (quick(2) ? 1 : -1) * ((14 + quick(14)) * 256 + (quick(2) ? 0 : quick(256))), axis = quick(3);
        if (axis !== 1) { o.vx = speed(); put(OVXL, o.slot, o.vx); } if (axis !== 0) { o.vy = speed(); put(OVYL, o.slot, o.vy); }
        note('fast: ' + o.type + (axis !== 1 ? o.vx < 0 ? ', left' : ', right' : '') + (axis ? o.vy < 0 ? ', up' : ', down' : ''));
      }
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
    let slowed = false;
    if (FAR) { write(0x645, t & 255); setWord(sym.FOCUSX, h.x); setWord(sym.FOCUSY, h.y); if (rand(90) === 0) write(0x97, read(0x97) + 1); command(7); slowed = read(sym.THROTTLE) > 0; if (slowed) note('steps with the throttle on'); }
    clock = world.time;
    const crooked = map.blocks.some(b => (b.x | b.y) & 15), inView = o => o.x > world.viewX - 20 && o.x < world.viewX + 324 && o.y > world.viewY - 20 && o.y < world.viewY + 244;
    const LAND = [...HOPPERS, 'monkey', ...BIG, 'caveman', 'shopkeeper'];
    const turn = o => {   // ARATE in area-common.fth: 0 not in this step, 1 as usual, 2 its waiting counts twice
      if (LAND.includes(o.type) && !o.held && inView(o) && J.struck(o, world)) { note('struck by a spear: ' + o.type); return 1; }
      if (TEMPLE && !X.has(o.type) && !(o.type === 'caveman' && !o.held && o.status === 0 && !o.vx && !o.vy)) return 1;   // MRATE of mobs-big.fth has the mines' creatures
      if (!slowed || crooked || o.slot === undefined || ['magma', 'magmaMan', 'ufo', 'alienEject', 'laser', 'ufoCrash', 'yetiKing', 'alienBoss', 'psychicWave', 'psychicWaveP', 'tombLord', 'fly'].includes(o.type) || !(!ICE && !TEMPLE && HOPPERS.includes(o.type) ? !o.status && !(o.pic & 1) : o.type === 'monkey' ? [3, 5].includes(o.status) : o.type === 'vampire' ? o.status === 6 : ['piranha', 'deadFish'].includes(o.type) ? !(o.status & 1) : o.type !== 'jaws' && o.status < 2) || looks.has(o) || !inView(o) || Math.abs(o.x - oldHero.x) <= 128 && Math.abs(o.y - oldHero.y) <= 128) return 1;
      return (o.slot ^ t) & 1 ? 0 : 2;
    };
    // a push block over a stunned one in the first row: the rule for one in the ground lifts it by 2 a step through the border. Above the map the ROM has no cells
    if (objects.some(o => o.slot !== undefined && !o.dead && (o.y < 0 && o.active && o.status >= 98 || ['yetiKing', 'alienBoss', 'tombLord'].includes(o.type) && o.y * 256 + Math.min(0, o.vy) < 0))) { for (const i of fillers) write(OTYPE + i, 0); note('run ended: a stunned or tall one is above the map'); return; }
    write(QCOUNT, world.ring);
    if (world.loosened?.length || world.yelled) { const l = Array.from({ length: read(0x7F46) }, (_, i) => [read(0x7F47 + i), read(0x7F4B + i)].join()), m = (world.loosened || []).map(b => [b.c, b.r].join()); compared++; if (l.join(' ') !== m.join(' ')) fail('ice loosened', [l, m]); waiting = (world.loosened || []).filter(() => rand(6) === 0); if (waiting.length) note('ice waits a step'); world.loosened = (world.loosened || []).filter(b => !waiting.includes(b)); for (const { c, r } of world.loosened) write(0x6000 + r * cols + c, 0); if (m.length) { write(MDIRTY, 1); for (const o of objects) looks.add(o); } } if (ICE) write(0x7F46, waiting.length); waiting.forEach((b, i) => { write(0x7F47 + i, b.c); write(0x7F4B + i, b.r); });
    if (ICE && read(0x7F4F) !== Number(!!world.yell)) fail('his yell', [read(0x7F4F), world.yell]); if (ICE) write(0x7F4F, 0); world.yell = false;
    if (world.rayBreaks?.length) for (const o of objects) looks.add(o);
    if (ICE) for (const o of objects) if (o.type === 'caveman') o.invincible = 20;   // in the game all of them were in the ice: ATHAW of area-cold.fth
    const quietBefore = world.changes.length; C.before(world); if (TEMPLE && !OLMEC) spurts(); if (waiting.length) { world.loosened = waiting; waiting = []; } if (world.blockGone) { world.blockGone = false; putBits(map.blocks); }   /* the test's own hook leaves the engine's bits as they are */ if (world.changes.length > quietBefore) for (const o of objects) looks.add(o);
    for (const o of objects.slice()) if (!o.dead && !(OLMEC && /^magma/.test(o.type))) {
      const was = plain(o);
      o.age++;
      const k = turn(o);
      if (k !== 1) note('far: ' + (k ? 'two steps, ' : 'left out, ') + o.type);
      if (!k) { o.active = true; continue; }
      o.twice = k < 2 ? null : o => { if (o.type === 'monkey' && o.status === 3 || ['manTrap', 'yeti', 'alien', 'hawkman'].includes(o.type) && o.status === 1) J.parts.move(o, world); else if (['piranha', 'deadFish'].includes(o.type) && !o.status) J.parts.swimOn(o, world); else if (o.counter > 1 && o.type !== 'vampire') o.counter--; };
      X.nativeSpear(o, world);
      C.step(o, world);
      if (o.active) creatureSteps++;
      if (o.type === 'manTrap' && o.ate) note(o.dead ? 'shopkeeper out of a man trap' : 'man trap with a shopkeeper'); if (o.dead) note(o.type + (objects.at(-1).type === 'frog' && o.type === 'fireFrog' && objects.at(-1).age === 0 && objects.at(-1).x === was.x ? ' into a frog' : ' gone'));
      else if (o.status !== was.status) note(`${o.type} ${was.status} to ${o.status}`);
    }
    const brief = objects.filter(o => o.dead && o.slot === undefined);   // woken and gone in this very step
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    for (const o of objects) if (!o.held && (o.status === 98 || o.type === 'damsel' && o.status === 2) && Math.max(Math.abs(o.vx), Math.abs(o.vy)) > 512) {   // reference/world.js, after the creatures
      const bounds = p => ({ x: p.x + p.ox, y: p.y + p.oy, w: p.w, h: p.h }), target = objects.find(p => p !== o && !p.dead && C.foe(p) && p.status < 98 && (p.slot !== undefined || p.source === 255) && overlaps(bounds(o), bounds(p)));
      if (objects.some(p => p.type === 'fakeBones' && !p.dead && p.slot !== undefined && overlaps(bounds(o), bounds(p)))) note('flies over bones');
      if (target) { C.hit(target, world, 1, 'projectile', o.x, o); o.vx = H.math.mul(o.vx, 0.3); note(`${o.type} flies into ${target.type}`); }
    }
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    if (h.hp === oldHero.hp - 3) note('hero hit by a ray'); if (h.hp < oldHero.hp) note('hero hurt'); if (h.vy <= -1536 && oldHero.vy > 0) note('stomped');
    // what the creatures have just made lies in slots too, from the highest free one down: the barrier and the springs of this step find it. The console has not made its step yet
    { const free = []; for (let i = 64; i--;) if (!read(OTYPE + i)) free.push(i);
      items.filter(o => !o.dead).forEach((o, k) => { if (o.type !== 'blast') { o.source = 255; o.slot = free[k] ?? 0; } }); }   // a blast is no thing: nothing throws it
    if (!TEMPLE) C.after(world);   // water and plants change in levels 5-12 only, AREA_LATE of area-cold.fth
    for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1);
    command(17);
    if (OLMEC) { spurts(); { const c = n.cycles; command(21); cost('LAVA-SPURTS, level 16', n.cycles - c); } for (const t of ['magmaMan', 'magma']) for (const o of objects.slice()) if (o.type === t && !o.dead) X.step(o, world); for (let i = objects.length - 1; i >= 0; i--) if (objects[i].dead) objects.splice(i, 1); const c = n.cycles; command(19); cost('MAGMA-STEP, level 16', n.cycles - c); }
    if (ICE) for (const { i } of world.springs) if (kind[i] === KIND.springTrap) {
      const got = read(0x6910 + i);
      if (got !== looksNow[i]) fail('spring picture', [i % cols, i / cols | 0, got, looksNow[i]]);
      compared++;
    }
    if (ICE) {
      const { SPN, SPC, SPR, SPT, EMR } = banks[45];
      const is = Array.from({ length: read(SPN) }, (_, i) =>
        read(SPC + i) && [read(SPR + i) * cols + read(SPC + i), read(SPT + i)].join()).filter(Boolean);
      const should = world.springs.map(s => [s.i, s.counter].join()), e = read(EMR);
      compared += is.length + 1;
      if (is.join(" ") !== should.join(" ") || !e !== !world.emitter || !!(e & 128) !== !!world.emitter?.broken)
        fail("springs, emitter", [is, should, e, world.emitter]);
    }
    if (TEMPLE) { const R = n.prgRam.subarray(0x7000), is = world.spurts.map((s, i) => [R[i] + cols * R[64 + i], R[128 + i] + 100, R[192 + i] + 256 * R[256 + i]].join()), should = world.spurts.map(s => [s.i, s.time, s.left].join()); compared += 3 * is.length; const bad = is.findIndex((v, i) => v !== should[i] && [KIND.lavaSpurt, KIND.smashTrap].includes(kind[world.spurts[i].i])); if (R[320] !== is.length || bad >= 0) fail('the lava that spurts', [is[bad], should[bad]]); }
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
    for (const o of objects) if (o.source === 255 || known.has(o.source)) want.push(plain(o)); else if (o.type === 'hawkman' && (o.status === 2) !== !!(read(THINGS + 4 * o.source + 3) & 64)) fail('alarm before he is made', [plain(o)]); else if (o.type === 'hawkman' && o.status === 2 && note('steps with an alerted hawkman not made yet'), JSON.stringify({ ...plain(o), ...['caveman', 'shopkeeper', 'hawkman'].includes(o.type) && o.status === 2 && { status: 0 } }) !== sleeping.get(o.source)) fail('not made in the console', [plain(o)]);
    if (got.length !== want.length || got.some((o, i) => o.type !== want[i].type)) fail('number of creatures', [got.map(o => o.type + o.source).join(), want.map(o => o.type + o.source).join(), got.map(o => [o.x, o.y].join()).join(' '), old.map(o => [o.type, o.x, o.y, o.vy, o.status].join()).join(' ')]);
    got.forEach((o, i) => { if (o.fresh && want[i].life !== 59) fail('new magma', [o, want[i]]); });   // out of the lava in this step: AFRESH
    for (let i = 0; i < got.length; i++) for (const k of Object.keys(want[i])) { compared++; if (got[i][k] !== want[i][k]) fail(`${want[i].type} ${i} ${k}`, [got[i], want[i]]); }
    objects.filter(o => o.source === 255 || known.has(o.source)).forEach((o, i) => { o.slot = read(MORDER + i); });
    const lie = [];
    for (let i = 0; i < 64; i++) if (read(OTYPE + i) && !(read(OFL + i) & 2) && !(full && fillers.includes(i))) lie.push(i);
    const text = (type, ...v) => [type, ...v].join(), is = lie.map(i => text(read(OTYPE + i), wide(OXL, i), wide(OYL, i), wide(OVXL, i), wide(OVYL, i), read(MTIME + i), read(WIDTH + i), read(HEIGHT + i), read(OFL + i), lying.some(p => p.slot === i) ? 255 : read(OSOURCE + i), read(0x7720 + i))).sort(),
      should = [...items, ...lying].map(o => text(ITEMS[o.type], o.x, o.y, o.vx, o.vy, o.fuse || 0, 2 * o.half, o.top + o.bottom, 1, 255, o.woken ? 10 : o.static ? 9 : o.type === 'bomb' && lying.includes(o) ? 10 : lying.includes(o) && TEMPLE ? 0 : 2)).sort();
    compared += 9 * is.length; if (is.join(' ') !== should.join(' ')) fail('things', [is, should]);
    items = [];
    for (const i of lie) { write(OTYPE + i, 0); write(OFL + i, 0); }      // the items' code is not here
    if (full) { for (const i of fillers) write(OTYPE + i, 0); fillers = []; full = false; }
    { const a = [read(BOMBS), read(ROPES), word(MONEY) + 65536 * read(MONEYHI), !!read(AHIDDEN), word(HOLDS)], b = [world.bombs, world.ropes, world.money, !!h.hidden, world.held ? world.held.slot : 0xFFFF]; compared += 5; if (a.join() !== b.join()) fail('bombs, ropes, money, hidden, held', [a, b]); }
    if (word(MRANDOM) !== x || word(MRANDOM + 2) !== w) { if (process.env.DBG) for (const o of old) if (o.active) { const p = want.find(p => p.source === o.source); console.log(JSON.stringify(o), '\n   ->', JSON.stringify(p)); } fail('random numbers', [word(MRANDOM), x, word(MRANDOM + 2), w]); }
    for (const [key, name] of Object.entries(HERO)) { compared++; if (signed(word(hero[name])) !== Number(h[key])) fail('hero ' + key, [signed(word(hero[name])), Number(h[key])]); }
  }
}
const start = Date.now();
if (FAULTS) {   // a branch turned round, a number one more, clc for sec: anywhere in the words of ours
  const long = op => op === 0x20 ? 3 : [0, 0x40, 0x60].includes(op) ? 1 : [2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 1, 2, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, 3, 1, 3, 3, 3, 3, 3][op & 31], places = [];
  const FILES = { 40: ['base', 'jump', 'common'], 41: ['more', 'monkey'], 42: ['more', 'mantrap'], 43: ['more', 'vampire'], 44: ['more', 'fish'], 45: ['cells', 'cold'], 46: ['ice'], 47: ['ufo'], 48: ['more', 'king'], 50: ['more', 'hawk'], 51: ['lord'], 52: ['magma', 'spurts'] };
  for (const bank of process.env.FAULT_BANK ? [process.env.FAULT_BANK] : Object.keys(FILES)) {
    const base = 16 + 0x2000 * bank - 0xC000, at = banks[bank], text = FILES[bank].map(f => fs.readFileSync(path.join(__dirname, `../../forth/forth/area-${f}.fth`), 'latin1')).join('\n');
    const mine = [...text.matchAll(/^CODE (\S+).*\n(?!  \.byte)/gm)].map(m => m[1]).filter(w => at[w] >= 0xC000), starts = Object.values(at).filter(v => v >= 0xC000 && v < 0xE000).sort((a, b) => a - b);
    for (const w of mine) if (!process.env.FAULT_WORD || w === process.env.FAULT_WORD) for (let a = at[w], end = starts.find(v => v > a) ?? 0xC000 + fs.statSync(path.join(__dirname, `../../build/area-mobs/area-${bank}.bank`)).size; a < end; a += long(rom[base + a])) {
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
    try { n = boot(file); stack = -1; who = ''; stepBegan = 0; warm(); for (const i of SEEDS) run(i); } catch (e) { if (!/seed|no answer|AREA_INIT/.test(e.message)) throw e; caught = true; }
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
if (BONES && RUNS >= 20) for (const k of ['looked for: bones, not found', 'flies over bones']) if (!seen[k]) throw Error('never happened: ' + k);
console.log('seen: ' + Object.keys(seen).sort().map(k => `${k} ${seen[k]}`).join('; '));
