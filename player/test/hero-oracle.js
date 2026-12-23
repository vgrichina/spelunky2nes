// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The original's own text (reference/gml-oracle.js) beside our rules (reference/gml-hero.js), 30 steps a second.
//   node player/test/hero-oracle.js [1/2]      the check: fixed scenes and fixed random rooms, or one half of them (two halves may run at once)
//   ... --seeds 200 [first seed]               more random rooms, by default with fresh seeds
//   ... --list                                 every scene, and an example of each accepted difference
//   ... --no-down-to-run | --break-inner       a look at what we do not take over; differences are then expected
// It fails on each difference that is not in ACCEPTED. After a difference ours takes over the original's state and goes on.
// GameMaker 8 is not here: `break` inside `with` is read as the end of the loop around it, too (a stuck push block stops him).
// If it ended only the `with`, he would walk 5 pixels into a stuck block and be lifted out of it: --break-inner.
'use strict';
const O = require('../../reference/gml-oracle'), G = require('../../reference/gml-hero'), { createMap, SOLID, LADDER, TOP, WEB, WATER, LAVA, ICE, SPRING, TREE, VINE, BRANCH, LEAVES } = require('../../reference/hero-map');
const NAME = Object.fromEntries(Object.entries(G.STATE).map(([k, v]) => [v, k]));
const BITS = { A: G.PAD.A, B: G.PAD.B, U: G.PAD.UP, D: G.PAD.DOWN, L: G.PAD.LEFT, R: G.PAD.RIGHT };
const KEYS = { A: 'jump', B: 'attack', U: 'up', D: 'down', L: 'left', R: 'right', S: 'run' };
const FIELDS = { x: 'x', y: 'y', vx: 'xVel', vy: 'yVel', state: 'state' };

// rows of characters: # solid, H ladder, T ladder top, w web, O push block, - nothing solid under a top (T without a ladder)
// later areas, see hero-areas.js: ~ water, l lava, v vine, V its top, t tree, b branch, i ice, n thin ice, d falling platform, j ice block, s spring trap
const LATER = { '~': [0, WATER, 'oWaterSwim'], l: [0, LAVA, 'oLava'], v: [LADDER, VINE, 'oVine'], V: [LADDER, VINE, 'oVineTop'], t: [SOLID, TREE, 'oTree'], b: [TOP, BRANCH, 'oTreeBranch'], f: [TOP, LEAVES, 'oLeaves'],
  i: [SOLID, ICE, 'oIce'], n: [SOLID, 0, 'oThinIce'], d: [SOLID, 0, 'oDarkFall'], s: [0, SPRING, 'oSpringTrap'] };
function room(rows) {
  const m = createMap(Math.max(...rows.map(r => r.length)), rows.length);
  rows.forEach((r, j) => [...r].forEach((c, i) => {
    if (c === 'j') { m.blocks.push({ type: 'iceBlock', x: i * 16, y: j * 16, w: 16, h: 16, movable: true }); return; }
    if (LATER[c]) { const k = j * m.cols + i; [m.cellFlags[k], m.cellExtra[k]] = LATER[c]; (m.later ||= []).push([LATER[c][2], i * 16, j * 16]); return; }
    m.cellFlags[j * m.cols + i] = { '#': SOLID, H: LADDER, T: LADDER | TOP, w: WEB }[c] || 0;
    if (c === 'O') m.blocks.push({ x: i * 16, y: j * 16, w: 16, h: 16, movable: true });
  }));
  return m;
}
function pair(map, x, y, options = {}) {
  const o = O.createGame({ width: map.cols * 16, height: map.rows * 16, ...options }), blocks = [];
  const made = new Set((map.later || []).map(([n, a, b]) => { const i = o.place(n, a, b); if ((options.live || []).includes(n)) o.event(i, '0_0', i); return a + ',' + b; }));
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    if (made.has(c * 16 + ',' + r * 16)) continue;
    const f = map.flags(c, r), n = f & SOLID ? 'oBrick' : f & TOP ? 'oLadderTop' : f & LADDER ? 'oLadderOrange' : f & WEB ? 'oWeb' : 0;
    if (n) o.place(n, c * 16, r * 16);
  }
  for (const r of map.ropes) o.place('oRope', r.x - 6, r.y + 4); // from the top down, as oRopeThrow.gml makes them
  for (const a of map.arrows || []) o.place('oArrow', a.x + 2 * a.side, a.y).stuck = 1; // 2 pixels in the wall, oItem.gml; straight
  for (const b of map.blocks) { const i = o.place(b.type ? 'oIceBlock' : 'oPushBlock', b.x, b.y); if (b.type) i.myGrav = 154 / 256; blocks.push(i); } // as area-ice.js counts
  o.start(x, y);
  const h = G.createHero(x, y); h.time = o.game.time;
  return { o, h, map, blocks, gear: { ...options.gear } };
}
function sync(p) { // ours takes over the whole state of the original
  const a = p.o.hero, h = p.h;
  Object.assign(h, { x: a.x, y: a.y, vx: a.xVel, vy: a.yVel, ax: a.xAcc, ay: a.yAcc, state: a.state, facing: a.facing === a.LEFT ? -1 : 1, gravity: a.gravityIntensity, jumpTime: a.jumpTime,
    released: !!a.jumpButtonReleased, ladderTimer: a.ladderTimer, hangCount: a.hangCount, runHeld: a.runHeld, leftHeld: a.kLeftPushedSteps, rightHeld: a.kRightPushedSteps, limit: a.xVelLimit,
    pushTimer: a.pushTimer, fallTimer: a.fallTimer, hp: p.o.R.glob.plife, dead: !!a.dead, stunned: !!a.stunned, stunTimer: a.stunTimer, bounced: !!a.bounced, half: a.collisionBoundsOffsetRightX, top: -a.collisionBoundsOffsetTopY,
    downHeld: !!a.kDown, lying: p.o.sprite(a) === 'sStunL', duckFrames: a.state === G.STATE.DUCKTOHANG ? Math.ceil((9 - a.image_index) / 0.8) : 0 });
  p.map.blocks.forEach((b, i) => { if (p.blocks[i]) { b.x = p.blocks[i].x; b.y = p.blocks[i].y; } });
  if (p.map.later || p.options) { const g = p.o.R.glob, cape = p.o.R.list.find(i => i.object === 'oCape'); Object.assign(h, { swimming: !!a.swimming, gearJumped: !!a.kJumped, jetpackFuel: a.jetpackFuel, capeOpen: !!cape?.open, parachuteOpen: p.o.R.list.some(i => i.object === 'oParachute') }); if ('paraPickup' in p.gear) p.gear.paraPickup = !!g.hasParachute; }
}
function step(p, keys, tapped = '') { // -> null or the names of what differs. S, the run key, is known to the original only
  const a = p.o.hero, h = p.h;
  h.whipping = !!a.whipping; // the whip is a rule of world.js, not of gml-hero.js
  if (p.early) p.early();
  p.o.step([...keys].map(k => KEYS[k]), [...tapped].map(k => KEYS[k]));
  p.map.blocks.forEach((b, i) => { if (!b.type) b.y = p.blocks[i].y; }); // they fall in world.js; those with a type are moved by area-ice.js
  let pad = 0; for (const k of keys) pad |= BITS[k] || 0;
  G.step(h, p.map, pad, undefined, undefined, p.gear);
  if (p.after) p.after(p);
  const d = Object.keys(FIELDS).filter(f => Math.abs(h[f] - a[FIELDS[f]]) > 1e-9);
  if ((h.facing < 0) !== (a.facing === a.LEFT)) d.push('facing');
  if (p.map.blocks.some((b, i) => p.blocks[i] && b.x !== p.blocks[i].x)) d.push('block');
  return d.length ? d : null;
}
const show = p => { const a = p.o.hero, h = p.h, n = v => +v.toFixed(3); return `original x ${n(a.x)} y ${n(a.y)} v ${n(a.xVel)},${n(a.yVel)} ${NAME[a.state]} | ours x ${n(h.x)} y ${n(h.y)} v ${n(h.vx)},${n(h.vy)} ${NAME[h.state]}`; };
// script: [[steps, keys], ...]
function run(map, x, y, script, options) {
  const p = pair(map, x, y, options), out = { diffs: 0, first: null, path: [] }; let t = 0;
  for (const [n, keys] of script) for (let i = 0; i < n; i++, t++) {
    const d = step(p, keys), a = p.o.hero;
    out.path.push({ t, keys, x: a.x, y: a.y, vx: a.xVel, vy: a.yVel, state: a.state, ox: p.h.x, oy: p.h.y, ovx: p.h.vx, ostate: p.h.state });
    if (d) { out.diffs++; if (!out.first) out.first = `step ${t} keys ${keys || '-'}: ${d.join(',')}: ${show(p)}`; }
  }
  out.end = show(p);
  return out;
}

// --- differences that we know and keep. a: the original's hero, h: ours, before: the state before the step, d: what differs
const only = (d, ...names) => d.every(k => names.includes(k));
const ACCEPTED = [
  { name: 'stunned while he ducks: the original keeps the state DUCKING, ours says STANDING', why: 'he lies in both, and moves alike',
    is: ({ a, d }) => only(d, 'state') && a.stunned && a.state === G.STATE.DUCKING },
  { name: 'a jump between webs: which of those that he touches loses a life', why: 'GameMaker\'s order of instances, not known here; ours takes the one at his middle',
    is: ({ d, web }) => web && only(d, 'x', 'y', 'vx', 'vy', 'state') },
  { name: 'a speed of exactly 0.4: a pixel every 2nd step in the original, every 3rd in ours', why: 'moveTo.gml 24, if GameMaker 8 rounds 2.5 to 2: likely, not proven',
    is: ({ a, h, d }) => {
      const slow = k => Math.abs(Math.abs(a[k + 'Vel']) - 0.4) < 1e-9, off = k => Math.abs(a[k] - h[k]);
      return only(d, 'x', 'y', 'block') && off('x') <= slow('x') && off('y') <= (off('x') ? Math.abs(a.yVel) + 1 : slow('y')); // a pixel to the side can be the one over an edge
    } },
  { name: 'a jump in the second step after crawling over the edge onto a ladder: without gravity in the original, a pixel higher', why: 'grav is 0 for that step, oPlayer1.gml 2419; one step in a rare place',
    is: ({ a, h, d, before, weight }) => only(d, 'y', 'vy') && before === G.STATE.CLIMBING && a.state === G.STATE.JUMPING && weight === 0 && Math.abs(h.vy - a.yVel - 1) < 1e-9 },
  { name: 'down on the top cell of a ladder with a second ladder beside it: the original does nothing, ours lets him fall', why: 'instance_place looks with his whole box, characterStepEvent.gml 553; ours at his middle',
    is: ({ a, h, d, p, x, y, keys }) => only(d, 'y', 'vy', 'state') && keys.includes('D') && G.ground(a) && h.state === G.STATE.FALLING && [...p.map.rects(x - 9, y + 8, 18, 16, LADDER)].some(c => !(c.flags & TOP)) },
  { name: 'an arrow in the wall at his hand, another one 9 pixels over or under him: the original does not hang, ours does', why: 'characterStepEvent.gml 462; two arrows in one wall 16 pixels apart, not worth its bytes in the ROM',
    is: ({ a, h, d, p }) => only(d, 'y', 'vx', 'vy', 'state') && a.state === G.STATE.FALLING && h.state === G.STATE.HANGING && (p.map.arrows || []).some(o => Math.abs(o.x - h.x) <= 3 && Math.abs(Math.abs(o.y - h.y) - 9) <= 1) },
  { name: 'crushed by a push block: the original throws him up as he dies', why: 'oPlayer1.gml 1761-1783; death by crushing is a rule of world.js, not of gml-hero.js',
    is: ({ a, d, p }) => only(d, 'vy') && a.yVel === -3 && p.o.R.glob.plife <= 0 && p.map.point(a.x, a.y) },
  { name: 'he walks at a push block that falls past his feet or into him: the original lifts him by up to 5 pixels first', why: 'its rule for slopes, characterStepEvent.gml 942-977; ours has no slopes',
    is: ({ a, h, d, p, x, y, before }) => only(d, 'x', 'y', 'block') && before <= G.STATE.LOOKING_UP && a.xVel !== 0 && Math.abs(a.y - h.y) <= 5 &&
      p.blocks.some(b => (b.yVel > 0 || Math.abs(b.x + 8 - x) < 13) && b.y > y - 8 && b.y <= y + 8 && Math.abs(b.x + 8 - x) < 16) }, // beside him and falling, or inside his box
];
const near = (p, x, y, mask) => !!p.map.hit(x - 9, y - 9, 18, 19, mask);
module.exports = { room, pair, sync, step, run, show, NAME, ACCEPTED, near };
if (require.main !== module) return;
const arg = process.argv.slice(2), has = n => arg.includes(n), LIST = has('--list'), part = arg.find(x => /^\d+\/\d+$/.test(x)), [PART, PARTS] = part ? part.split('/').map(Number) : [1, 1];
const MODE = { downToRun: !has('--no-down-to-run'), withBreak: has('--break-inner') ? 'inner' : 'outer' };
const accepted = new Map(), failed = new Map(); let steps = 0, scenes = 0, turn = 0;
const mine = () => turn++ % PARTS === PART - 1;
// one step of both; says whether they agree but for what is accepted
function check(p, keys, where) {
  const a = p.o.hero, before = a.state, weight = a.gravityIntensity, { x, y } = a, web = near(p, x, y, WEB), d = step(p, keys); steps++;
  if (!d) return true;
  const known = ACCEPTED.find(e => e.is({ a, h: p.h, before, x, y, d, keys, p, web, weight })), text = `${where()} keys ${keys || '-'}: ${d.join(',')}: ${show(p)}`;
  const id = known ? known.name : `${NAME[before]} -> ${NAME[a.state]} / ${NAME[p.h.state]}: ${d.join(',')}`, to = known ? accepted : failed;
  const e = to.get(id) || { n: 0, example: text }; e.n++; to.set(id, e);
  sync(p);
  return !!known;
}
const TIMES = Array.from({ length: 5 }, (_, i) => 1 + i * 13);
// `more`: puts ropes and arrows into the room
function s(name, rows, x, y, script, more) {
  if (!mine()) return;
  scenes++; let bad = 0;
  for (const time of TIMES) {
    const map = room(rows); if (more) more(map);
    const p = pair(map, x, y, { ...MODE, time }); let t = 0, good = true;
    for (const [n, keys] of script) for (let i = 0; i < n; i++, t++) good = check(p, keys, () => `${name}, start time ${time}, step ${t}`) && good;
    if (!good) bad++;
  }
  if (bad || LIST) console.log(`${bad ? 'DIFF' : 'same'} ${name}${bad ? `: ${bad} of ${TIMES.length} start times` : ''}`);
}
const line = (c, n = 40) => c.repeat(n), E = '#' + line(' ', 38) + '#';
const FLAT = [line('#'), E, E, E, E, E, E, E, line('#')];      // floor at y 128: he stands at 120
const at = (row, col, s) => row.slice(0, col) + s + row.slice(col + s.length);
const LEDGE = [line('#'), E, E, E, E, at(E, 1, line('#', 12)), E, E, E, E, line('#')]; // top at y 80, edge x 208, floor at 160
const WALL = h => { const r = [line('#')]; for (let i = 0; i < 9; i++) r.push(i >= 9 - h ? at(E, 14, line('#', 25)) : E); r.push(line('#')); return r; }; // wall from x 224, h cells high, floor at 160
const settle = [4, ''];
const rope = (m, x, y, n) => { for (let i = 0; i < n; i++) m.ropes.push({ x: x - 2, y: y + 8 * i, w: 4, h: 8 }); }; // x: its middle
for (let n = 1; n <= 12; n++) s(`standing jump, button held ${n}`, FLAT, 100, 120, [settle, [n, 'A'], [30, '']]);
s('standing jump, held all the time', FLAT, 100, 120, [settle, [60, 'A']]);
for (const [d, l] of [['R', 'right'], ['L', 'left']]) for (const n of [1, 4, 12]) {
  s(`walking jump ${l}, held ${n}`, FLAT, 300, 120, [settle, [20, d], [n, d + 'A'], [30, d]]);
  s(`running jump ${l}, held ${n}`, FLAT, 300, 120, [settle, [40, d + 'B'], [n, d + 'BA'], [16, d + 'B']]);
}
for (let n = 0; n < 12; n++) s(`off the edge, jump ${n} steps after start of walk 184`, LEDGE, 184, 72, [settle, [n + 3, 'R'], [3, 'RA'], [30, 'R']]);
for (let n = 0; n < 12; n++) s(`off the edge running, jump after ${20 + n}`, LEDGE, 100, 72, [settle, [20 + n, 'RB'], [3, 'RBA'], [30, 'RB']]);
const low = k => [...FLAT.slice(0, 7 - k), at(E, 10, line('#', 20)), ...FLAT.slice(8 - k)];
for (const k of [1, 2]) for (const keys of ['R', 'RB']) for (const n of [1, 6, 20]) { s(`through a ${k} cell gap, ${keys}, jump ${n} in it`, low(k), 120, 120, [settle, [30, keys], [n, keys + 'A'], [40, keys]]); s(`up to a ${k} cell gap, ${keys}, jump ${n} before it`, low(k), 120, 120, [settle, [10, keys], [n, keys + 'A'], [40, keys]]); }
for (let n = 1; n <= 6; n++) s(`jump again: pressed ${n} before landing and held`, FLAT, 100, 120, [settle, [1, 'A'], [11 - n, ''], [20, 'A']]);
for (const n of [1, 4, 8]) s(`turn in the air after ${n}`, FLAT, 300, 120, [settle, [20, 'R'], [n, 'RA'], [14, 'LA'], [6, 'L'], [20, '']]);
s('walk, stop, turn, walk', FLAT, 300, 120, [settle, [1, 'R'], [5, ''], [2, 'R'], [5, ''], [3, 'R'], [6, ''], [20, 'R'], [8, 'L'], [3, ''], [20, 'L'], [20, '']]);
s('run with the attack key, stop, turn', FLAT, 300, 120, [settle, [50, 'LB'], [10, 'RB'], [5, ''], [40, 'RB'], [10, 'R'], [20, '']]);
s('both directions', FLAT, 300, 120, [settle, [10, 'LR'], [10, 'L'], [10, 'LR'], [10, 'R'], [10, '']]);
s('run, then down', FLAT, 300, 120, [settle, [40, 'LB'], [10, 'LBD'], [10, 'LD'], [10, 'D'], [10, '']]);
s('walk, then down', FLAT, 200, 120, [settle, [12, 'R'], [16, 'RD'], [10, 'D'], [10, '']]);
s('walk left, then down', FLAT, 300, 120, [settle, [12, 'L'], [16, 'LD'], [10, 'D'], [10, '']]);
for (const [d, back] of [['L', 'R'], ['R', 'L']]) {   // down to run
  const X = d === 'L' ? 460 : 160, off = d === 'L' ? LEDGE.map(r => [...r].reverse().join('')) : LEDGE, edge = d === 'L' ? 432 : 208, back2 = r => d === 'L' ? r.map(q => [...q].reverse().join('')) : r, px = x => d === 'L' ? 640 - x : x;
  for (const n of [1, 2, 3, 4, 5, 8]) s(`${d}: ${n} steps of walking, then down`, FLAT, X, 120, [settle, [n, d], [20, d + 'D'], [15, d], [10, '']]);
  s(`${d}: down and the direction from standing`, FLAT, X, 120, [settle, [40, d + 'D'], [10, '']]);
  s(`${d}: down first, then the direction`, FLAT, X, 120, [settle, [5, 'D'], [40, d + 'D'], [10, '']]);
  s(`${d}: lets go of the direction at speed`, FLAT, X, 120, [settle, [6, d], [15, d + 'D'], [30, 'D'], [10, '']]);
  s(`${d}: lets go of down at speed`, FLAT, X, 120, [settle, [6, d], [15, d + 'D'], [12, d], [10, d + 'D'], [20, '']]);
  s(`${d}: turns at speed`, FLAT, X, 120, [settle, [6, d], [15, d + 'D'], [30, back + 'D'], [15, d + 'D'], [10, '']]);
  s(`${d}: both directions at speed`, FLAT, X, 120, [settle, [6, d], [12, d + 'D'], [15, 'LRD'], [10, 'D']]);
  for (const n of [1, 5, 14]) s(`${d}: jumps out of it, held ${n}`, FLAT, X, 120, [settle, [6, d], [10, d + 'D'], [n, d + 'DA'], [25, d + 'D'], [10, d]]);
  s(`${d}: jumps out of it, down let go in the air`, FLAT, X, 120, [settle, [6, d], [10, d + 'D'], [2, d + 'DA'], [20, d + 'A'], [15, d]]);
  s(`${d}: with the attack key`, FLAT, X, 120, [settle, [6, d], [8, d + 'D'], [14, d + 'DB'], [10, d + 'B'], [10, d + 'D'], [10, '']]);
  s(`${d}: the attack key pressed first`, FLAT, X, 120, [settle, [14, d + 'B'], [15, d + 'DB'], [15, d + 'D'], [10, '']]);
  for (const n of [0, 2, 5, 9]) s(`${d}: runs off the edge, ${n}`, off, edge - (d === 'L' ? -60 - n : 60 + n), 72, [settle, [6, d], [30, d + 'D'], [15, d]]);
  for (const n of [2, 6, 10, 14, 18, 24]) s(`${d}: crawls over the edge after a run, direction ${n}`, off, edge - (d === 'L' ? -90 : 90), 72, [settle, [6, d], [n, d + 'D'], [6, 'D'], [50, d + 'D'], [10, '']]);
  s(`${d}: against a wall`, back2(WALL(2)), px(150), 152, [settle, [6, d], [30, d + 'D'], [10, d], [10, d + 'DA'], [20, d + 'D']]);
  s(`${d}: under a low ceiling`, back2([...FLAT.slice(0, 6), at(E, 14, line('#', 10)), E, line('#')]), px(150), 120, [settle, [6, d], [40, d + 'D'], [10, '']]);
  s(`${d}: over a ladder top`, back2([line('#'), E, E, at(at(E, 6, line('#', 12)), 14, 'T'), ...Array(5).fill(at(E, 14, 'H')), line('#')]), px(140), 40, [settle, [6, d], [30, d + 'D'], [15, d]]);
  s(`${d}: over free ladder tops`, back2([line('#'), E, E, at(at(E, 6, line('#', 6)), 12, 'TTTTTT'), ...Array(5).fill(E), line('#')]), px(140), 40, [settle, [6, d], [30, d + 'D'], [15, d]]);
  s(`${d}: against a push block`, back2([...FLAT.slice(0, 7), at(E, 14, 'O'), line('#')]), px(150), 120, [settle, [6, d], [30, d + 'D'], [20, d], [10, d + 'DA'], [30, d + 'D']]);
  s(`${d}: into a web`, back2([...FLAT.slice(0, 7), at(E, 14, 'ww'), line('#')]), px(150), 120, [settle, [6, d], [40, d + 'D'], [10, d + 'DA'], [20, d]]);
}
s('duck, crawl, stand', FLAT, 300, 120, [settle, [5, 'D'], [30, 'DL'], [30, 'DR'], [5, '']]);
s('jump from ducking', FLAT, 300, 120, [settle, [5, 'D'], [3, 'DA'], [30, '']]);
s('look up, walk', FLAT, 300, 120, [settle, [5, 'U'], [10, 'UR'], [5, 'U'], [5, '']]);
for (const h of [1, 2, 3, 4]) for (const x of [200, 216, 218, 219]) for (const n of [2, 5, 10]) for (const k of ['R', 'RB']) s(`wall ${h} high from x ${x}, ${k}, jump held ${n}`, WALL(h), x, 152, [settle, [3, k], [n, k + 'A'], [25, k], [2, k + 'A'], [25, k]]);
for (const [n, end] of [['jump up', [3, 'RA']], ['jump away', [3, 'LA']], ['let go down', [3, 'DA']], ['jump without direction', [6, 'A']]]) s(`hang, then ${n}`, WALL(2), 210, 152, [settle, [6, 'RA'], [20, 'R'], [10, ''], end, [30, end[1].replace('A', '')]]);
for (let x = 200; x < 212; x++) s(`crawl to a hang from ${x}`, LEDGE, x - 6, 72, [settle, [5, 'D'], [30, 'DR'], [25, ''], [10, 'U'], [3, 'A'], [20, '']]);
s('crawl to a hang, left', LEDGE.map(r => [...r].reverse().join('')), 440, 72, [settle, [5, 'D'], [40, 'DL'], [25, ''], [3, 'A'], [20, '']]);
const LAD = [line('#'), E, E, at(at(E, 6, line('#', 12)), 10, 'T'), ...Array(5).fill(at(E, 10, 'H')), line('#')]; // ladder at x 160..175
for (const x of [155, 156, 157, 158, 159, 177, 178, 179, 180, 181]) s(`looks up beside a ladder at ${x}`, LAD, x, 136, [settle, [5, 'U'], [5, '']]); // it is 14 pixels wide
for (let x = 160; x <= 176; x++) { s(`ladder from ${x}: up, jump off, grab`, LAD, x, 136, [settle, [30, 'U'], [2, 'RA'], [10, 'R'], [10, 'UL'], [20, 'U']]); s(`ladder from the top at ${x}: down`, LAD, x, 40, [settle, [5, 'D'], [60, 'D'], [5, ''], [3, 'A'], [20, 'U']]); s(`jump up at the ladder ${x}`, LAD, x, 136, [settle, [3, 'A'], [30, 'UA']]); }
for (let dx = -6; dx <= 6; dx++) s(`looks up beside a rope, ${dx}`, FLAT, 168 + dx, 120, [settle, [5, 'U'], [5, '']], m => rope(m, 168, 60, 8)); // LOOKING_UP only where he does not touch it, isCollisionLadder.gml
s('climb to the top and stand', LAD, 168, 136, [settle, [90, 'U'], [10, ''], [10, 'R']]);
s('climb, let go at the bottom', LAD, 168, 136, [settle, [20, 'U'], [60, 'D'], [5, '']]);
const FREE = [line('#'), E, E, at(E, 10, 'T'), at(E, 10, 'H'), at(E, 10, 'H'), E, E, line('#')]; // a ladder with free ends
for (const x of [154, 156, 158, 160, 164, 168, 172, 175, 177, 180]) { s(`free ladder top at ${x}: stand, down`, FREE, x, 40, [settle, [30, 'D'], [20, '']]); s(`free ladder top at ${x}: walk off, jump`, FREE, x, 40, [settle, [4, 'R'], [3, 'RA'], [30, 'R']]); }
s('from below through a ladder top', FREE, 168, 120, [settle, [12, 'A'], [40, '']]);
const WEBS = [...FLAT.slice(0, 5), at(E, 10, 'www'), at(E, 10, 'www'), at(E, 10, 'www'), line('#')];
s('webs: walk in, jump out', WEBS, 130, 120, [settle, [40, 'R'], [3, 'RA'], [6, 'R'], [3, 'RA'], [30, 'R']]);
s('webs: many jumps', WEBS, 170, 100, [[4, ''], ...Array(16).fill([[2, 'A'], [2, '']]).flat(), [20, '']]);
const PUSH = [...FLAT.slice(0, 7), at(at(E, 10, 'O'), 14, '#'), line('#')];
s('push a block', PUSH, 130, 120, [settle, [40, 'R'], [5, ''], [20, 'R']]);
s('push a block to a wall and go on', PUSH, 130, 120, [settle, [150, 'R'], [20, '']]);
s('push a block, jump at it', PUSH, 130, 120, [settle, [20, 'R'], [5, 'RA'], [30, 'R']]);
s('run into a block', PUSH, 30, 120, [settle, [60, 'RB'], [20, 'R']]);
s('stairs of blocks', [...FLAT.slice(0, 6), at(E, 12, 'O'), at(E, 12, 'OO'), line('#')], 130, 120, [settle, [40, 'R'], [10, 'RA'], [40, 'R'], [10, 'RA'], [40, 'R'], [20, 'L']]);
for (const n of [0, 4, 8]) s(`jump ${n} steps into the whip`, FLAT, 200, 120, [settle, [n, 'B'], [6, 'BA'], [30, 'B']]);
const arrow = (m, x, y) => { const side = m.point(x + 4, y) ? 1 : -1; (m.arrows ||= []).push({ x, y, side, stuck: true }); };
for (const n of [1, 2, 3, 6]) for (const [from, dx] of [[100, 0], [96, 0], [92, 2], [88, -3], [84, 4], [80, -4], [76, 5]]) for (const j of [1, 5, 10])
  s(`rope of ${n} pieces that ends at ${from}, ${dx} beside it, jump ${j}`, FLAT, 168 + dx, 120, [settle, [j, 'UA'], [30, 'U'], [12, 'D'], [2, 'RA'], [6, 'R'], [20, 'UL'], [30, 'D']], m => rope(m, 168, from - 8 * n, n));
for (const [side, D, Q] of [['right', 'R', 'L'], ['left', 'L', 'R']]) for (const off of [0, 1, 2, 3]) for (let y = 40; y < 48; y++) for (const k of ['', D, Q, D + 'A']) {
  const rows = WALL(9), x = side === 'left' ? 421 + off : 219 - off; // his box touches the wall if `off` is 0
  s(`falls past an arrow in the wall, ${side}, ${off} off, from ${y}, ${k || '-'}`, side === 'left' ? rows.map(q => [...q].reverse().join('')) : rows, x, y, [[1, D], [16, k], [8, ''], [3, 'A'], [20, D], [3, 'DA'], [10, '']], m => arrow(m, side === 'left' ? 420 : 220, 84));
}
const DEEP = n => [line('#'), at(E, 1, line('#', 12)), ...Array(n).fill(E), line('#')];
for (const n of [4, 8, 12, 16, 24]) s(`fall of ${n} cells, landing, jump`, DEEP(n), 220, 40, [[16, ''], ...Array(12).fill([[4, 'A'], [4, '']]).flat(), [90, '']]);

// stunned in the air: the last Down before it stays, so he falls into ladder tops (moveTo.gml 101, kDown)
// And where his feet are inside the top cell he bounces (oPlayer1.gml 628: isCollisionPlatformBottom looks at all its 16 lines).
for (const keys of ['', 'D']) for (const vx of [0, 1.5]) if (mine()) {
  scenes++; let through = 0;
  for (const body of ['      ', 'HHHHHH']) for (let y = 36; y < 52; y++) for (const up of [0, -9]) {   // over nothing, and over the ladder's lower cells
    const p = pair(room([line('#'), E, E, E, E, E, at(E, 8, 'TTTTTT'), at(E, 8, body), at(E, 8, body), at(E, 8, body), line('#')]), 168, up ? y + 90 : y, MODE), go = (n, k) => { for (let i = 0; i < n; i++) check(p, k, () => `stunned over ladder tops after '${keys}', from ${y}, step ${i}`); };
    go(5, keys); Object.assign(p.o.hero, { stunned: 1, stunTimer: 30, xVel: vx, yVel: up || p.o.hero.yVel }); sync(p); go(30, '');
    if (!up && p.o.hero.y > 88) through++;
  }
  if (through > 0 !== (keys === 'D')) failed.set('stunned over ladder tops: into them ' + through, { n: 1, example: keys });
}

// a jump from a hang toward the ledge ends on top of it, whatever the start time and however long the button is held
for (const [side, D] of [['right', 'R'], ['left', 'L']]) if (mine()) {
  scenes++; let tries = 0, original = 0, ours = 0;
  const flip = r => side === 'left' ? r.map(q => [...q].reverse().join('')) : r;
  for (let time = 1; time <= 60; time++) for (const n of [1, 30]) {
    const p = pair(room(flip(WALL(2))), side === 'left' ? 430 : 210, 152, { ...MODE, time }); let t = 0; tries++;
    const go = (n, keys) => { for (let i = 0; i < n; i++, t++) check(p, keys, () => `hang ${side}, start time ${time}, step ${t}`); };
    go(4, ''); go(6, D + 'A'); go(20, D); go(10, '');
    if (p.o.hero.state !== G.STATE.HANGING || p.h.state !== G.STATE.HANGING) throw Error('he does not hang: ' + show(p));
    go(n, D + 'A'); let top = [0, 0];
    for (let i = n; i < 45; i++) { go(1, D); if (p.o.hero.y === 120 && p.o.hero.state < G.STATE.CLIMBING) top[0] = 1; if (p.h.y === 120 && G.ground(p.h)) top[1] = 1; }
    original += top[0]; ours += top[1];
  }
  console.log(`hang ${side}, jump toward the ledge: on top of it in the original ${original}, in ours ${ours} of ${tries}`);
  if (original !== tries || ours !== tries) failed.set('hang ' + side + ', jump toward the ledge', { n: tries - Math.min(ours, original), example: 'not always on top' });
}

// random pads over random rooms
const at0 = arg.indexOf('--seeds'), more = at0 >= 0, runs = more ? Number(arg[at0 + 1] || 200) : 100, seed0 = more ? Number(arg[at0 + 2] || Date.now() % 1e9) : 4242;
for (let k = 0; k < runs; k++) {
  if (!mine()) continue;
  let q = (seed0 + k * 7919) >>> 0 || 1; const rnd = n => { q ^= q << 13; q >>>= 0; q ^= q >>> 17; q ^= q << 5; q >>>= 0; return q % n; };
  const cols = 30, rows = [line('#', cols)]; for (let i = 1; i < 21; i++) rows.push('#' + line(' ', cols - 2) + '#'); rows.push(line('#', cols));
  const put = (r, c, ch) => { if (r > 0 && r < 21 && c > 0 && c < cols - 1) rows[r] = at(rows[r], c, ch); };
  for (let i = 0; i < 16; i++) { const r = 3 + rnd(18), c = rnd(cols), n = 1 + rnd(9); for (let j = 0; j < n; j++) put(r, c + j, '#'); }
  for (let i = 0; i < 5; i++) { const r = 3 + rnd(12), c = 1 + rnd(cols - 2), n = 2 + rnd(6); put(r, c, 'T'); for (let j = 1; j < n; j++) put(r + j, c, 'H'); }
  for (let i = 0; i < 5; i++) put(2 + rnd(19), 1 + rnd(cols - 2), 'w');
  for (let i = 0; i < 6; i++) { const c = 1 + rnd(cols - 2); for (let r = 2 + rnd(16); r < 21; r++) if (rows[r][c] === ' ' && rows[r + 1][c] === '#') { put(r, c, 'O'); break; } }
  let x, y; do { x = 24 + rnd(cols * 16 - 48); y = 24 + rnd(300); } while ([[-8, -8], [7, -8], [-8, 7], [7, 7]].some(([a, b]) => '#O'.includes(rows[y + b >> 4][x + a >> 4])));
  const map = room(rows);
  for (let i = 0; i < 3; i++) { const c = 1 + rnd(cols - 2), r = 1 + rnd(14), n = 1 + rnd(12); let k = 0; while (k < n && !map.point(c * 16 + 8, r * 16 + 8 * k + 11)) k++; rope(map, c * 16 + 8, r * 16 + 4, k); }
  for (let i = 0; i < 40; i++) { const c = 1 + rnd(cols - 2), r = 1 + rnd(19), y = r * 16 + 4 + rnd(8), side = rnd(2) ? 1 : -1; if (!(map.flags(c, r) & SOLID) && map.flags(c + side, r) & SOLID) arrow(map, c * 16 + (side > 0 ? 12 : 4), y); }
  const p = pair(map, x, y, { ...MODE, time: 1 + rnd(1000) }); sync(p);
  let keys = '', left = 0;
  for (let t = 0; t < 900 && !p.o.hero.dead; t++) {
    if (!left--) { left = rnd(rnd(3) ? 14 : 40); keys = ['', 'L', 'R', 'L', 'R', 'U', 'D', 'LD', 'RD', 'UL', 'UR'][rnd(11)] + (rnd(3) ? '' : 'A') + (rnd(3) ? '' : 'B'); }
    check(p, keys, () => `room of seed ${seed0 + k * 7919}, step ${t}`);
  }
}
for (const [id, e] of accepted) console.log(`accepted ${e.n} x ${id}${LIST ? '; ' + e.example : ''}`);
for (const [id, e] of [...failed].sort((a, b) => b[1].n - a[1].n)) console.log(`${e.n} x ${id}; ${e.example}`);
console.log(`${failed.size ? 'FAIL' : 'PASS'} ${part ? 'part ' + part + ', ' : ''}${scenes} scenes, ${Math.ceil(runs / PARTS)} rooms from seed ${seed0}, ${steps} steps`);
process.exitCode = failed.size ? 1 : 0;
