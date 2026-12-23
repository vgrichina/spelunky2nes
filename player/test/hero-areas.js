// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The hero in the later areas: water, lava, vines, trees, ice, thin ice, spring traps, and with cape, jetpack, parachute, spring shoes, gloves, spike shoes.
// The original's own text beside our rules, as in hero-oracle.js.
//   node player/test/hero-areas.js [rooms] [first seed]
'use strict';
const T = require('./hero-oracle'), G = require('../../reference/gml-hero'), { WEB, TOP } = require('../../reference/hero-map');
const GLOBAL = { capePickup: 'hasCape', jetpack: 'hasJetpack', paraPickup: 'hasParachute', springShoes: 'hasSpringShoes', gloves: 'hasGloves', spikeShoes: 'hasSpikeShoes' };
const LIVE = ['oCape', 'oParachute', 'oSpringTrap', 'oThinIce'];
const meet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const line = (c, n = 40) => c.repeat(n), E = '#' + line(' ', 38) + '#', at = (row, col, s) => row.slice(0, col) + s + row.slice(col + s.length), settle = [4, ''];

// oSpringTrap 3_0 and 4_319, for each of map.springs {x,y}: his middle within 5 pixels of its middle, and not in the air by his own will
// (falling, jumping, climbing, hanging). `count`: it is out for 10 steps. Without ground under it it goes away.
function springs(h,m,box){
    for(const s of m.springs||=(m.later||[]).filter(l=>l[0]==='oSpringTrap').map(([,x,y])=>({x,y}))){
        if(s.gone)continue;
        if(s.count>0)s.count--;
        if(!m.point(s.x,s.y+16)){s.gone=true;m.cellExtra[(s.y>>4)*m.cols+(s.x>>4)]=0;continue;}
        const [,,t,b]=box;
        if(!s.count&&h.state<=G.STATE.LOOKING_UP&&Math.abs(h.x-s.x-8)<6&&h.y+b>=s.y+12&&h.y+t<=s.y+15){h.y-=16;h.vy=-16;s.count=10;}
    }
}
// oThinIce 3_0: a brick he touches from above, below or the side holds for 30 steps. As area-ice.js does it; here so that this test needs no world.
function thinIce(h,m,box){
    if(!m.low)return;const life=m.thinLeft||={};
    const [l,rr,t,b]=box;
    for(let r=(h.y+t-1)>>4;r<=(h.y+b+1)>>4;r++)for(let c=(h.x+l-16)>>4;c<=(h.x+rr)>>4;c++){
        const i=r*m.cols+c;if(r<0||c<0||c>=m.cols||r>=m.rows||!m.low[i])continue;
        const x=c*16,y=r*16;if(h.x+l>x+16||h.x+rr<x||h.y+t>y+1||h.y+b<y-1)continue;
        const n=(life[i]??60)-2;life[i]=n;m.low[i]=n>30?9:n>20?7:n>10?6:5;
        if(n<=0){m.cellFlags[i]=m.low[i]=0;delete life[i];}
    }
}

function start(rows, x, y, gear = [], time = 1) {
  const map = T.room(rows), own = Object.fromEntries(gear.map(g => [g, true]));
  const p = T.pair(map, x, y, { downToRun: true, withBreak: 'outer', time, live: LIVE, viewWidth: 2000, viewHeight: 2000, random: () => 0.5, globals: Object.fromEntries(gear.map(g => [GLOBAL[g], 1])), gear: own });
  p.options = true;
  p.after = () => { // the things that act on him come after his own step
    const a = p.o.hero, [l, u, r, b] = a.touches, box = [l - a.x, r - a.x, u - a.y, b - a.y];
    for (const i of p.o.R.list) if (i.object === 'oSpringTrap' && !i.gone && meet(p.o.box(i), a.touches)) p.o.event(i, '4_319', a);
    springs(p.h, map, box);
    thinIce(p.h, map, box);
  };
  return p;
}
const bricks = p => p.o.R.list.filter(i => i.object === 'oThinIce' && !i.gone).length;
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
  if (p.o.R.list.filter(i => i.object === 'oSpringTrap' && !i.gone).length !== (p.map.springs || []).filter(s => !s.gone).length) d.push('springs');
  for (const i of p.o.R.list) if (i.object === 'oThinIce' && !i.gone) { const k = (i.y >> 4) * p.map.cols + (i.x >> 4), v = p.map.thinLeft?.[k] ?? 60; if (v !== i.thickness) d.push(`thickness ${i.x - a.x},${i.y - a.y} ${i.thickness} ${v} ${p.o.sprite(i)}`); }
  if (bricks(p) !== [...p.map.low || []].filter(k => k).length) d.push('thin ice');
  return d;
}
module.exports = { start, more };
if (require.main !== module) return;

const only = (d, ...names) => d.every(k => names.includes(k));
const ACCEPTED = [...T.ACCEPTED,
  { name: 'stunned in the air while Down was held: the original lets him fall through branches, leaves and ladder tops', why: 'kDown keeps its value, as characterStepEvent does not run; oPlayer1.gml 654',
    is: ({ a, d, p, x, y }) => a.stunned && only(d, 'y', 'vy') && T.near(p, x, y, TOP) },
  { name: 'a jump between webs in water', why: 'as in hero-oracle.js: the web that breaks is another one, so the water slows him or not',
    is: ({ d, web }) => web && only(d, 'x', 'y', 'vx', 'vy', 'state', 'swimming') },
  { name: 'his feet inside thin ice that melts: the original lifts him onto it', why: 'its rule for slopes, characterStepEvent.gml 942-977',
    is: ({ a, h, d, p, x, y }) => only(d, 'x', 'y') && a.xVel !== 0 && Math.abs(a.y - h.y) <= 5 && !!p.map.lowAt(x - 9, y - 9, 18, 19) },
  { name: 'a spring throws him into a ceiling: the original crushes him, or lifts him on when he walks', why: 'crushing is a rule of world.js; the generator leaves 4 cells free above a spring, scrEntityGen.gml 369',
    is: ({ a, d, p, x, y }) => p.map.springs?.length > 0 && (only(d, 'vy', 'dead', 'life') && p.map.point(a.x, a.y) || only(d, 'x', 'y') && a.xVel !== 0 && !!p.map.hit(x - 5, y - 8, 10, 16)) },
  { name: 'from hanging to a vine and off it at once: a step without gravity', why: 'grav is still 0 from hanging, characterStepEvent.gml 380',
    is: ({ a, h, d, weight }) => only(d, 'vy', 'y') && weight === 0 && Math.abs(a.yVel - h.vy) < 0.11 && Math.abs(a.y - h.y) < 2 },
];
const failed = new Map(), accepted = new Map(), seen = {}; let steps = 0, scenes = 0;
function check(p, keys, where) {
  const a = p.o.hero, before = a.state, x = a.x, y = a.y, was = { swimming: a.swimming, vy: a.yVel }, weight = a.gravityIntensity, web = T.near(p, x, y, WEB);
  const d = [...(T.step(p, keys) || []), ...more(p)]; steps++;
  const see = k => { seen[k] = (seen[k] || 0) + 1; };
  if (a.swimming) see('swims'); if (a.swimming && !was.swimming) see('dives'); if (a.swimming && a.yVel < was.vy - 4) see('strokes'); if (a.dead) see('dead'); if (a.state === 14) see('climbs'); if (a.state === 23) see('hangs');
  if (p.h.capeOpen) see('cape open'); if (p.h.parachuteOpen) see('parachute'); if (a.yVel < -11) see('sprung'); if (p.map.extra(a.x, a.y + 8, 1, 1, 4)) see('on ice');
  if (!d.length) return true;
  const known = ACCEPTED.find(e => e.is({ a, h: p.h, before, x, y, d, keys, p, web, weight }));
  const id = (known ? known.name : `${T.NAME[before]} -> ${T.NAME[a.state]} / ${T.NAME[p.h.state]}: ${d.join(',')}`), to = known ? accepted : failed;
  const e = to.get(id) || { n: 0, example: `${where()} keys ${keys || '-'}: ${T.show(p)} from ${x},${y}` }; e.n++; to.set(id, e); T.sync(p);
  for (const i of p.o.R.list) if (i.object === 'oThinIce') { const k = (i.y >> 4) * p.map.cols + (i.x >> 4); (p.map.thinLeft ||= {})[k] = i.thickness; const n = i.thickness; p.map.low[k] = i.gone ? 0 : n > 30 ? 9 : n > 20 ? 7 : n > 10 ? 6 : 5; if (i.gone) p.map.cellFlags[k] = 0; }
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
  for (let i = 0; i < 16; i++) { const r = 3 + rnd(18), c = rnd(cols), n = 1 + rnd(9), m = '##iint'[rnd(6)]; for (let j = 0; j < n; j++) put(r, c + j, m); }
  for (let i = 0; i < 4; i++) { const r = 3 + rnd(12), c = 1 + rnd(cols - 2), n = 2 + rnd(6), v = i > 1; 
    put(r, c, v ? 'V' : 't'); for (let j = 1; j < n; j++) put(r + j, c, v ? 'v' : 't'); if (!v) { put(r + 1, c - 1, 'b'); put(r + 2, c + 1, 'b'); put(r + 3, c - 1, 'f'); } }
  for (let i = 0; i < 3; i++) put(2 + rnd(19), 1 + rnd(cols - 2), 'w');
  if (rnd(3) === 0) for (let c = 1; c < cols - 1; c++) if (rows[20][c] !== '#') put(20, c, 'l');
  for (let i = 0; i < 4; i++) { const r = 3 + rnd(18), c = 1 + rnd(cols - 2); if (rows[r][c] === ' ' && rows[r + 1][c] === '#') put(r, c, 's'); }
  let x, y; do { x = 24 + rnd(cols * 16 - 48); y = 24 + rnd(280); } while ([[-8, -8], [7, -8], [-8, 7], [7, 7]].some(([a, b]) => '#int'.includes(rows[y + b >> 4][x + a >> 4])));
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
