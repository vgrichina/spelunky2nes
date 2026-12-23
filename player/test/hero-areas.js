// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The hero in the later areas: water, lava, vines, trees, ice, thin ice, spring traps, and with cape, jetpack, parachute, spring shoes, gloves, spike shoes.
// The original's own text beside our rules, as in hero-oracle.js.
//   node player/test/hero-areas.js [rooms] [first seed]
'use strict';
const T = require('./hero-oracle'), O = require('../../reference/gml-oracle'), G = require('../../reference/gml-hero'), { WEB, TOP, SOLID } = require('../../reference/hero-map'),
  Z = require('../../reference/area-ice'), { heroBox } = require('../../reference/area-jungle'), { KIND } = require('../../compiler/kinds');
const GLOBAL = { capePickup: 'hasCape', jetpack: 'hasJetpack', paraPickup: 'hasParachute', springShoes: 'hasSpringShoes', gloves: 'hasGloves', spikeShoes: 'hasSpikeShoes' };
const LIVE = ['oCape', 'oParachute', 'oSpringTrap', 'oThinIce', 'oDarkFall'];
const meet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const line = (c, n = 40) => c.repeat(n), E = '#' + line(' ', 38) + '#', at = (row, col, s) => row.slice(0, col) + s + row.slice(col + s.length), settle = [4, ''];

// The rules of the cells are those of reference/area-ice.js, run here in a world with nothing else in it, in the order of world.js:
// what falls, the hero, thin ice, platforms and springs. Our hero counts in floating point here, area-ice.js in 1/256.
const KINDS = { oThinIce: KIND.thinIce, oDarkFall: KIND.darkFall, oSpringTrap: KIND.springTrap, oIce: KIND.ice };
function world(p) {
  const map = p.map, kind = new Uint8Array(map.cellFlags.length), hero = new Proxy(p.h, { get: (h, k) => k === 'vx' || k === 'vy' ? h[k] * 256 : h[k], set: (h, k, v) => { h[k] = k === 'vx' || k === 'vy' ? v / 256 : v; return true; } });
  for (const [n, x, y] of map.later || []) if (KINDS[n]) kind[(y >> 4) * map.cols + (x >> 4)] = KINDS[n];
  const w = { map, kind, hero, cols: map.cols, rows: map.rows, level: 9, objects: [], changes: [], equipment: {}, stats: {}, time: 0, viewX: 0, viewY: 0, roll: () => 0,
    setKind(c, r, k) { const i = r * map.cols + c; kind[i] = k; map.cellFlags[i] = map.cellExtra[i] = map.low[i] = 0; w.changes.push(i); },
    spawn(type, x, y) { const o = { type, x, y, vx: 0, vy: 0, ...Z.init(type, () => 0) }; w.objects.push(o); return o; }, remove(o) { o.dead = true; } };
  Z.setUp(w);
  for (const b of map.blocks) if (b.type) { b.vx = b.vy = 0; w.objects.push(b); }
  return w;
}

function start(rows, x, y, gear = [], time = 1) {
  const map = T.room(rows), own = Object.fromEntries(gear.map(g => [g, true]));
  const p = T.pair(map, x, y, { downToRun: true, withBreak: 'outer', time, live: LIVE, random: () => 0.5, globals: Object.fromEntries(gear.map(g => [GLOBAL[g], 1])), gear: own });
  p.options = true;
  const list = p.o.R.list, w = p.w = world(p), eye = () => { const a = p.o.hero, x = Math.max(0, Math.min(map.cols * 16 - 320, a.x - 160)), y = Math.max(0, Math.min(map.rows * 16 - 240, a.y - 120)); p.o.view(x, y); w.viewX = x; w.viewY = y; };
  p.early = () => { eye(); w.time++; w.changes.length = 0; Z.solids(w); };
  p.after = () => { // the things that act on him come after his own step
    const a = p.o.hero, all = p.o.R.list;
    for (const i of all) if (i.object === 'oSpringTrap' && !i.gone && meet(p.o.box(i), a.touches)) p.o.event(i, '4_319', a);
    for (const i of all) if (i.object === 'oDarkFall' && !i.gone && i.yVel && all.some(q => q !== i && !q.gone && SOLIDS.has(q.object) && meet(p.o.box(q), p.o.box(i)))) p.o.event(i, '4_126', a);
    Z.before(w); Z.after(w);
  };
  return p;
}
const SOLIDS = new Set(Object.keys(O.objects).filter(n => O.objects[n].kin.has(O.objects.oSolid.id))), F = v => Math.round(v * 256);
const theirs = (p, n) => p.o.R.list.filter(i => i.object === n && !i.gone), text = (a, f) => a.map(f).sort().join(' ');
function more(p) { // what hero-oracle.js does not compare
  const a = p.o.hero, h = p.h, d = [];
  if (!a.dead && h.fallTimer !== a.fallTimer) d.push('fall timer');
  if (!!h.swimming !== !!a.swimming) d.push('swimming');
  if (!!h.dead !== !!a.dead) d.push('dead');
  if (!!h.stunned !== !!a.stunned) d.push('stunned');
  if (!a.dead && h.hp !== p.o.R.glob.plife) d.push('life');
  if (p.gear.capePickup && !!h.capeOpen !== !!p.o.R.list.find(i => i.object === 'oCape' && !i.gone)?.open) d.push('cape');
  if (!!h.parachuteOpen !== p.o.R.list.some(i => i.object === 'oParachute' && !i.gone)) d.push('parachute');
  if (p.gear.jetpack && h.jetpackFuel !== undefined && h.jetpackFuel !== a.jetpackFuel) d.push('fuel');
  const w = p.w, at = i => (i % w.cols) * 16 + ',' + (i / w.cols | 0) * 16, eq = (n, a, b) => { if (a === b) return; const x = a.split(' '), y = b.split(' '); d.push(n + ': ' + x.filter(e => !y.includes(e)).join(' ') + ' / ' + y.filter(e => !x.includes(e)).join(' ')); }; // ours / the original's
  eq('springs', text(w.springs, q => at(q.i) + ':' + q.counter), text(theirs(p, 'oSpringTrap'), q => q.x + ',' + q.y + ':' + q.counter));
  eq('thin ice', text(w.thin, t => at(t.i) + ':' + t.left + ':' + w.map.low[t.i]), text(theirs(p, 'oThinIce'), t => { const m = p.o.box(t); return t.x + ',' + t.y + ':' + t.thickness + ':' + (m[3] - m[1] + 1); }));
  const falls = []; w.kind.forEach((k, i) => { if (k === KIND.darkFall) falls.push(at(i) + ':' + (w.falls.find(f => f.i === i)?.left ?? 20)); }); for (const q of w.objects) if (q.type === 'darkFall' && !q.dead) falls.push(q.x + ',' + q.y + ':falls ' + q.vy);
  eq('platforms', falls.sort().join(' '), text(theirs(p, 'oDarkFall'), q => q.x + ',' + q.y + ':' + (q.yAcc ? 'falls ' + F(q.yVel + q.yAcc) : q.timeFall)));
  eq('ice blocks', text(w.objects.filter(q => q.type === 'iceBlock'), q => q.x + ',' + q.y + ':' + q.vy), text(theirs(p, 'oIceBlock'), q => q.x + ',' + q.y + ':' + F(q.yVel)));
  return d;
}
module.exports = { start, more };
if (require.main !== module) return;

const only = (d, ...names) => d.every(k => names.includes(k));
const ACCEPTED = [...T.ACCEPTED,
  { name: 'a jump between webs in water', why: 'as in hero-oracle.js: the web that breaks is another one, so the water slows him or not',
    is: ({ d, web }) => web && only(d, 'x', 'y', 'vx', 'vy', 'state', 'swimming') },
  { name: 'a spring throws him into a ceiling: the original crushes him, or lifts him on when he walks', why: 'crushing is a rule of world.js; the generator leaves 4 cells free above a spring, scrEntityGen.gml 369',
    is: ({ a, d, p, x, y }) => p.map.springs?.length > 0 && (only(d, 'vy', 'dead', 'life') && p.map.point(a.x, a.y) || only(d, 'x', 'y') && a.xVel !== 0 && !!p.map.hit(x - 5, y - 8, 10, 16)) },
  { name: 'the side of his picture touches a brick of thin ice, or not: 2 of its 60', why: 'the original takes the picture of the moment, area-ice.js one box for each way to stand',
    is: ({ d, p }) => d.every(k => k.startsWith('thin ice: ')) && touch(p, (brick, his) => his.bottom === his.ownBottom && his.top === his.ownTop && (Math.abs(his.left - brick.right) <= 2 || Math.abs(brick.left - his.right) <= 2)) },
  { name: 'his picture is not as high as his state says, so a brick beside his head is touched, or not: 2 of its 60', why: 'ducking at a speed of 3 or more he has the running picture, and falling after a crawl still the low one',
    is: ({ d, p }) => [G.STATE.DUCKING, G.STATE.FALLING].includes(p.h.state) && d.every(k => k.startsWith('thin ice: ')) && touch(p, (brick, his) => his.top !== his.ownTop && [8, 15].includes(his.bottom - his.top)) },
  { name: 'a speed of 0.4 or 1.4 as he pushes a block of ice: a pixel every 2nd step in the original, every 3rd in ours', why: 'as in hero-oracle.js; 1.078 is 1.4 after friction',
    is: ({ a, h, d }) => d.every(k => k === 'x' || k === 'block' || k.startsWith('ice blocks')) && Math.abs(a.x - h.x) <= 1 && [0.4, 1.4, 1.078].some(v => Math.abs(Math.abs(a.xVel) - v) < 1e-6) },
  { name: 'inside a platform, a block or a wall: the original crushes him', why: 'oPlayer1.gml 1761-1783; death by crushing is a rule of world.js',
    is: ({ a, d, p }) => only(d, 'vy', 'dead', 'life') && p.o.R.glob.plife <= 0 && a.yVel === -3 && inside(p) },
  { name: 'over the edge onto a ladder: the platform under him counts one step longer', why: 'the end of the picture comes after the platforms\' step in the original, before it in ours',
    is: ({ d, before }) => before === G.STATE.DUCKTOHANG && d.every(k => k.startsWith('platforms')) },
  { name: 'from hanging to a vine and off it at once: a step without gravity', why: 'grav is still 0 from hanging, characterStepEvent.gml 380',
    is: ({ a, h, d, weight }) => only(d, 'vy', 'y') && weight === 0 && Math.abs(a.yVel - h.vy) < 0.11 && Math.abs(a.y - h.y) < 2 },
];
function take(p) { // the cells take over the original's state, too
  const w = p.w, i = q => (q.y >> 4) * w.cols + (q.x >> 4), clear = k => { w.kind[k] = p.map.cellFlags[k] = p.map.cellExtra[k] = p.map.low[k] = 0; };
  const left = new Set(p.o.R.list.filter(q => !q.gone && KINDS[q.object] && !q.yVel).map(q => i(q) + ' ' + KINDS[q.object]));
  w.kind.forEach((k, n) => { if (k && !left.has(n + ' ' + k)) clear(n); });
  w.thin = theirs(p, 'oThinIce').map(q => { const m = p.o.box(q); p.map.low[i(q)] = m[3] - m[1] + 1; return { i: i(q), left: q.thickness }; });
  w.springs = theirs(p, 'oSpringTrap').map(q => ({ i: i(q), counter: q.counter }));
  for (const q of w.objects) if (q.type === 'darkFall') q.dead = true;
  w.falls = [];
  for (const q of theirs(p, 'oDarkFall')) if (q.yAcc) { if (w.kind[i(q)] === KIND.darkFall && !q.yVel) clear(i(q)); const o = w.spawn('darkFall', q.x, q.y); o.vy = F(q.yVel + q.yAcc); p.map.blocks.push(o); } else if (q.timeFall < 20) w.falls.push({ i: i(q), left: q.timeFall });
  p.map.blocks.forEach((b, k) => { if (b.type === 'iceBlock') b.vy = F(p.blocks[k].yVel); });
}
const inside = p => p.o.R.list.some(q => !q.gone && SOLIDS.has(q.object) && meet(p.o.box(q), [p.o.hero.x, p.o.hero.y, p.o.hero.x, p.o.hero.y]));
// Bricks that wore in one of the two only: the original's box of him says so for the original, area-ice.js' box for ours, and `cause` holds for each.
function touch(p, cause) {
  const w = p.w, [left, top, right, bottom] = p.o.hero.wears, own = heroBox(p.h), all = new Map(theirs(p, 'oThinIce').map(q => [(q.y >> 4) * w.cols + (q.x >> 4), q]));
  const his = { left, top, right, bottom, ownTop: own.y, ownBottom: own.y + own.h - 1 };
  const mine = new Map(w.thin.map(t => [t.i, t.left]));   // one that is gone in one of the two has 2 left in the other
  return [...new Set([...mine.keys(), ...all.keys()])].every(i => {
    const q = all.get(i), a = mine.get(i) ?? 0, b = q ? q.thickness : 0, x = (i % w.cols) * 16, y = (i / w.cols | 0) * 16;
    if (a === b) { const [, t, , u] = p.o.box(q); return p.map.low[i] === u - t + 1; }
    const brick = { left: x, right: x + 16, top: y - 1, bottom: y + 1 };
    const original = left <= brick.right && right >= brick.left && top <= brick.bottom && bottom >= brick.top, ours = own.x <= brick.right && own.x + own.w > brick.left && own.y <= brick.bottom && own.y + own.h > brick.top;
    return original !== ours && a - b === (original ? 2 : -2) && cause(brick, his);
  });
}
const failed = new Map(), accepted = new Map(), seen = {}; let steps = 0, scenes = 0;
function check(p, keys, where) {
  const a = p.o.hero, before = a.state, x = a.x, y = a.y, was = { swimming: a.swimming, vy: a.yVel }, weight = a.gravityIntensity, web = T.near(p, x, y, WEB);
  const d = [...(T.step(p, keys) || []), ...more(p)]; steps++;
  const see = k => { seen[k] = (seen[k] || 0) + 1; };
  if (a.swimming) see('swims'); if (a.swimming && !was.swimming) see('dives'); if (a.swimming && a.yVel < was.vy - 4) see('strokes'); if (a.dead) see('dead'); if (a.state === 14) see('climbs'); if (a.state === 23) see('hangs');
  if (p.h.capeOpen) see('cape open'); if (p.h.parachuteOpen) see('parachute'); if (a.yVel < -11) see('sprung'); if (p.map.extra(a.x, a.y + 8, 1, 1, 4)) see('on ice');
  const under = p.w.objects.find(q => !q.dead && q.type === 'darkFall' && Math.abs(q.x + 8 - a.x) < 13 && q.vy > 256); if (under) see(under.y > a.y ? 'goes down with a platform' : 'platform over his head'); if (p.map.blocks.some(b => b.type === 'iceBlock' && Math.abs(b.x + 8 - a.x) < 15 && Math.abs(b.y + 8 - a.y) < 9)) see('beside ice blocks');
  if (before <= G.STATE.LOOKING_UP && a.xVel !== 0 && a.y < y && a.yVel === 0) see('lifted out or up a step');
  if (!d.length) return true;
  const known = ACCEPTED.find(e => e.is({ a, h: p.h, before, x, y, d, keys, p, web, weight }));
  const id = (known ? known.name : `${T.NAME[before]} -> ${T.NAME[a.state]} / ${T.NAME[p.h.state]}: ${d.join(',')}`), to = known ? accepted : failed;
  const e = to.get(id) || { n: 0, example: `${where()} keys ${keys || '-'}: ${T.show(p)} from ${x},${y}` }; e.n++; to.set(id, e); T.sync(p);
  take(p);
  return !!known;
}
function s(name, rows, x, y, script, gear) {
  scenes++; let bad = 0;
  for (const time of [1, 27]) {
    const p = start(rows, x, y, gear, time); let t = 0, good = true;
    for (const [n, keys] of script) for (let i = 0; i < n; i++, t++) good = check(p, keys, () => `${name}, start time ${time}, step ${t}`) && good;
    if (!good) bad++;
  }
  if (bad) console.log(`DIFF ${name}: ${bad} of 2`);
}
const FLAT = [line('#'), E, E, E, E, E, E, E, line('#')];
const POOL = [line('#'), E, E, E, at(E, 1, line('#', 12)), ...Array(6).fill(at(at(E, 1, line('#', 12)), 13, line('~', 26))), line('#')];  // the bank ends at x 208, y 64; water from y 80 to 176
for (const keys of ['R', 'RB']) s('falls into the pool, ' + keys, POOL, 180, 56, [settle, [60, keys], [20, '']]);
for (let n = 1; n <= 12; n++) s(`under water, a stroke held ${n}`, POOL, 300, 160, [settle, [n, 'A'], [40, '']]);
for (const n of [3, 5, 8, 12]) for (const k of ['', 'L', 'R', 'RB']) s(`strokes every ${n} steps, ${k || 'up'}`, POOL, 300, 160, [settle, ...Array(14).fill([[2, k + 'A'], [n - 2, k]]).flat(), [30, '']]);
for (let n = 0; n < 14; n++) s(`strokes to the bank and out, ${n}`, POOL, 230, 150, [settle, ...Array(8).fill([[2, 'LA'], [4 + (n >> 1), 'L']]).flat(), [6 + n % 2, 'LA'], [40, 'L']]);
s('walks on the ground of the pool', POOL, 300, 168, [settle, [30, 'R'], [30, 'LB'], [10, 'D'], [10, 'DL'], [10, 'U']]);
for (const g of ['capePickup', 'jetpack', 'paraPickup', 'springShoes', 'gloves']) s('pool with ' + g, POOL, 190, 56, [settle, [10, 'R'], [2, 'RA'], [3, 'R'], [12, 'RA'], [20, 'R'], [2, 'A'], [4, ''], [10, 'A'], [20, 'L'], ...Array(10).fill([[2, 'LA'], [5, 'L']]).flat(), [20, 'L']], [g]);
const LAVA = [...FLAT.slice(0, 6), at(E, 1, line('#', 12)), at(at(E, 1, line('#', 12)), 13, line('l', 26)), line('#')];
s('into lava', LAVA, 180, 88, [settle, [60, 'R'], [20, '']]);
s('jumps into lava', LAVA, 180, 88, [settle, [6, 'R'], [8, 'RA'], [60, 'R']]);
const VINE = [line('#'), E, E, at(E, 10, 'V'), ...Array(4).fill(at(E, 10, 'v')), line('#')];
for (let x = 156; x <= 180; x++) s(`vine from ${x}`, VINE, x, 120, [settle, [5, 'U'], [40, 'U'], [10, 'D'], [2, 'RA'], [12, 'R'], [12, 'UL'], [20, 'U'], [40, 'D']]);
const TREES = [line('#'), E, E, at(E, 14, 'b'), ...Array(4).fill(at(E, 14, 'tb')), line('#')].map((r, i) => i > 2 && i < 8 ? at(r, 13, i === 3 ? ' ' : 'b') : r);
const TRUNK = [line('#'), E, E, ...Array(5).fill(at(E, 14, 't')), line('#')];
for (const n of [2, 5, 10]) for (const k of ['R', 'RB']) for (const x of [190, 200, 212]) { s(`tree from ${x}, ${k}, jump ${n}`, TRUNK, x, 120, [settle, [3, k], [n, k + 'A'], [15, k], [2, k + 'A'], [12, k], [3, k + 'A'], [12, k], [3, 'LA'], [20, '']]); s(`tree with branches from ${x}, ${k}, jump ${n}`, TREES, x, 120, [settle, [3, k], [n, k + 'A'], [15, k], [2, k + 'A'], [30, k], [6, 'D']]); }
s('tree with gloves', TRUNK, 200, 120, [settle, [3, 'R'], [10, 'RA'], [30, 'R'], [3, 'RA'], [30, 'R']], ['gloves']);
for (const c of ['i', 'n']) { const ICE = [...FLAT.slice(0, 8), at(line('#'), 8, line(c, 20)), E, line('#')], HIGH = [...FLAT.slice(0, 5), at(E, 8, line(c, 20)), E, E, line('#')], n = c === 'i' ? 'ice' : 'thin ice';
  for (const g of [[], ['spikeShoes']]) for (const k of ['R', 'RB', 'RD']) for (const l of [1, 2, 3, 4, 6, 10, 25]) s(`${n}: ${k} for ${l}, then stop, turn ${g}`, ICE, 160, 120, [settle, [l, k], [40, ''], [10, 'L'], [30, k], [6, k + 'A'], [30, ''], [10, 'D'], [10, 'DL']], g);
  for (const l of [0, 4, 8]) s(`${n} from below and beside, ${l}`, HIGH, 100 + l, 120, [settle, [12, 'R'], [10, 'RA'], [30, 'R'], [10, 'A'], [20, 'L'], [10, 'RA'], [40, 'R']]);
  s(`${n}: stands and falls through`, HIGH, 200, 72, [settle, [50, ''], [30, 'R']]); }
// Falling platforms: he stands, walks over them, jumps off as they fall, is under one, goes down with it, onto things below.
for (const n of [1, 2, 5]) for (const deep of [2, 5, 12]) { const D = [line('#'), E, E, E, E, at(E, 10, line('d', n)), ...Array(deep).fill(E), line('#')];
  for (const x of [156, 168, 164 + 8 * n]) { s(`${n} platforms over ${deep}: stands from ${x}`, D, x, 72, [settle, [60, '']]);
    for (const k of ['R', 'RB', 'LB', 'D']) for (const l of [2, 10, 20]) s(`${n} platforms over ${deep}, from ${x}: ${k} for ${l}`, D, x, 72, [settle, [l, k], [12, ''], [l, k], [40, '']]);
    for (let t = 14; t < 40; t += 2) s(`${n} platforms over ${deep}, from ${x}: jumps after ${t}`, D, x, 72, [[t, ''], [8, 'A'], [12, 'R'], [30, '']]); }
  for (let y = 120; y < 72 + deep * 16 + 24; y += 24) for (const k of ['', 'R', 'D']) { // one falls on him from above: another hero cannot start it, so it falls by itself
    const p = start(D, 168, y); for (const q of theirs(p, 'oDarkFall')) q.yAcc = 1; take(p); scenes++; for (let i = 0; i < 40; i++) check(p, i < 9 ? '' : k, () => `under ${n} platforms over ${deep}, ${k}, from ${y}, step ${i}`); } }
// One comes down on his head while he climbs, hangs, or sinks under an open cape: it pushes him down.
for (const [what, below, keys] of [['ladder', 'H', 'U'], ['vine', 'v', 'U'], ['ladder', 'H', ''], ['cape', ' ', 'A'], ['parachute', ' ', '']]) for (let y = 150; y < 230; y += 8) {
  const p = start([line('#'), E, E, E, E, at(E, 10, 'd'), ...Array(3).fill(E), ...Array(12).fill(at(E, 10, below)), line('#')], 168, y, what === 'cape' ? ['capePickup'] : what === 'parachute' ? ['paraPickup'] : []); scenes++;
  for (let i = 0; i < 70; i++) { if (i === 12) { for (const q of theirs(p, 'oDarkFall')) q.yAcc = 1; take(p); } check(p, i < 12 ? below === ' ' ? i % 2 ? 'A' : '' : 'U' : keys, () => `a platform on his head, ${what}, ${keys}, from ${y}, step ${i}`); }
}
for (const under of ['s', '~', 'n', 'd', 'j', '#', 'H']) s('a platform falls onto ' + under, [line('#'), E, E, at(E, 10, 'dd'), E, E, E, at(E, 10, line(under, 2)), at(E, 8, line('#', 6)), E, line('#')], 172, 40, [settle, [90, '']]);
// Blocks of ice: pushed over a floor, over an edge, onto thin ice, under his feet.
const PUSH = [line('#'), E, E, at(E, 14, 'j'), at(E, 1, line('i', 20)), E, E, E, at(E, 1, line('n', 30)), E, line('#')];
for (const k of ['R', 'RB']) for (const x of [180, 200]) { s(`ice block, ${k} from ${x}`, PUSH, x, 56, [settle, [120, k], [40, '']]); s(`ice block: on it from ${x}, ${k}`, PUSH, x, 56, [settle, [4, k], [8, k + 'A'], [20, k], [10, ''], [30, 'L'], [60, k]]); s(`ice block, pushed and left, ${k} from ${x}`, PUSH, x, 56, [settle, ...Array(6).fill([[14, k], [5, '']]).flat(), [20, 'L'], [30, k]]); }
const SPRING = [...Array(6).fill(E), ...FLAT.slice(1, 7), at(E, 12, 's'), line('#')].map((r, i) => i ? r : line('#'));
for (let x = 184; x <= 216; x += 2) s(`spring trap from ${x}`, SPRING, x, 200, [settle, [6, ''], [2, 'L'], [30, ''], [20, 'R'], [60, 'L'], [40, 'R']]);
const HIGH = n => [line('#'), at(E, 1, line('#', 12)), ...Array(n).fill(E), line('#')];
for (const g of ['capePickup', 'jetpack', 'paraPickup', 'springShoes', 'gloves']) for (const h of [4, 12, 24]) {
  s(`${g}: from ${h} cells, jumps`, HIGH(h), 190, 8 + 0 * h, [], [g]);
  for (const n of [1, 4, 10, 60]) s(`${g}: off the edge of ${h}, held ${n}`, [line('#'), E, E, at(E, 1, line('#', 12)), ...Array(h).fill(E), line('#')], 180, 40, [settle, [12, 'R'], [2, 'RA'], [6, 'R'], [n, 'RA'], [9, 'R'], [n, 'LA'], [40, ''], [3, 'A'], [3, ''], [n, 'A'], [60, '']], [g]);
}
const GEAR = Object.keys(GLOBAL), runs = Number(process.argv[2] ?? 120), seed0 = Number(process.argv[3] || 77);
for (let k = 0; k < runs; k++) {
  let q = (seed0 + k * 7919) >>> 0 || 1; const rnd = n => { q ^= q << 13; q >>>= 0; q ^= q >>> 17; q ^= q << 5; q >>>= 0; return q % n; };
  const cols = 30, rows = [line('#', cols)]; for (let i = 1; i < 21; i++) rows.push('#' + line(' ', cols - 2) + '#'); rows.push(line('#', cols), line(' ', cols), line(' ', cols)); // the parachute looks two cells down, and outside the map ours sees walls
  const put = (r, c, ch) => { if (r > 0 && r < 21 && c > 0 && c < cols - 1) rows[r] = at(rows[r], c, ch); };
  if (rnd(3)) for (let r = 6 + rnd(14); r < 21; r++) for (let c = 1; c < cols - 1; c++) put(r, c, '~');
  for (let i = 0; i < 16; i++) { const r = 3 + rnd(18), c = rnd(cols), n = 1 + rnd(9), m = '##iintdd'[rnd(8)]; for (let j = 0; j < n; j++) put(r, c + j, m); }
  for (let i = 0; i < 4; i++) { const r = 3 + rnd(12), c = 1 + rnd(cols - 2), n = 2 + rnd(6), v = i > 1; 
    put(r, c, v ? 'V' : 't'); for (let j = 1; j < n; j++) put(r + j, c, v ? 'v' : 't'); if (!v) { put(r + 1, c - 1, 'b'); put(r + 2, c + 1, 'b'); put(r + 3, c - 1, 'f'); } }
  for (let i = 0; i < 3; i++) put(2 + rnd(19), 1 + rnd(cols - 2), 'w');
  if (rnd(3) === 0) for (let c = 1; c < cols - 1; c++) if (rows[20][c] !== '#') put(20, c, 'l');
  for (let i = 0; i < 4; i++) { const r = 3 + rnd(18), c = 1 + rnd(cols - 2); if (rows[r][c] === ' ' && rows[r + 1][c] === '#') put(r, c, 's'); }
  for (let i = 0; i < 4; i++) { const r = 2 + rnd(17), c = 1 + rnd(cols - 2); if (rows[r][c] === ' ') put(r, c, 'j'); }
  let x, y; do { x = 24 + rnd(cols * 16 - 48); y = 24 + rnd(280); } while ([[-8, -8], [7, -8], [-8, 7], [7, 7]].some(([a, b]) => '#intdj'.includes(rows[y + b >> 4][x + a >> 4])));
  const gear = []; for (const g of GEAR) if (rnd(4) === 0) gear.push(g);
  const p = start(rows, x, y, gear, 1 + rnd(1000)); T.sync(p);
  let keys = '', left = 0;
  for (let t = 0; t < 900 && !p.o.hero.dead; t++) {
    if (!left--) { left = rnd(rnd(3) ? 14 : 40); keys = ['', 'L', 'R', 'L', 'R', 'U', 'D', 'LD', 'RD', 'UL', 'UR'][rnd(11)] + (rnd(2) ? '' : 'A') + (rnd(3) ? '' : 'B'); }
    check(p, keys, () => `room of seed ${seed0 + k * 7919}, ${gear}, step ${t}`);
  }
}
for (const [id, e] of accepted) console.log(`accepted ${e.n} x ${id}`);
for (const [id, e] of [...failed].sort((a, b) => b[1].n - a[1].n)) console.log(`${e.n} x ${id}; ${e.example}`);
console.log(`${failed.size ? 'FAIL' : 'PASS'} ${scenes} scenes, ${runs} rooms from seed ${seed0}, ${steps} steps; ${JSON.stringify(seen)}`);
process.exitCode = failed.size ? 1 : 0;
