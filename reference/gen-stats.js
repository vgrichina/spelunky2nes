'use strict';
// node reference/gen-stats.js [levels per number = 10000] [processes = 4] [seconds = 170] [--area jungle, ice, temple or olmec]
// In the jungle every second run takes the door to the black market as soon as a level has it.
// Whole runs of the area's levels (four; three in the temple, one at Olmec's), each handing its state to the next, as in the game.
//
// MOVES of the path check (no bombs, ropes or digging; creatures and traps ignored).
// From the hero's figures in DESIGN.md section 3, on whole blocks and rather too strict:
//  - walk; fit through one block of height; fall any distance, but never onto spikes;
//  - jump 23-26 px: over 1 block. With the hands on a ledge: up 2 blocks (32 px, he reaches 39-42);
//  - 11-17 steps in the air at 6 px (running): 3 columns to a landing or ledge above the start,
//    6 columns (a gap of 5: 72 px between the edges he stands on, and 17 steps give 102 less a short
//    start; the lava pits of the temple are made for it) at the same height, 1 more for 2 blocks of fall;
//  - hang from a ledge with free air above it, climb up, jump off or drop;
//  - ladders up and down, jump on and off; webs only slow him;
//  - ice that melts and the false floor lets him through, down (level 11 can need it);
//  - lava kills, so he never enters it;
//  - smash traps move away, so they are no walls; one can rest on the exit;
//  - below the last row is the abyss of the ice caves: nobody comes back. Slipping on ice is ignored;
//  - hold on to the side of a tree at any height (characterStepEvent 420-435) and jump on from there;
//  - in water: swim to any side, jump out at the surface;
//  - with `push`: walk into a push block if the cell behind it is free. The map stays as it was, so
//    this is a little too kind, while the check without it is too strict.
const { KIND, kinds, kindFlags, kindLiquid, flags } = require('../compiler/kinds');
const { things } = require('../compiler/things');

// Returns the cells [column, row] of a way from the entrance to the exit, or null. With `flight`
// the cells he flies through are in it too, for drawing.
function findPath(g, push, flight) {
  const { cols, rows, kind } = g, at = (c, r) => r * cols + c;
  const solid = i => kindFlags[kind[i]] & flags.solid && kind[i] !== KIND.smashTrap, ladder = i => kindFlags[kind[i]] & flags.ladder;
  const top = i => kindFlags[kind[i]] & flags.top, spikes = i => kind[i] === KIND.spikes;
  const lava = i => kindLiquid[kind[i]] === 2, melts = i => kind[i] === KIND.thinIce || kind[i] === KIND.darkFall;
  const water = i => kindLiquid[kind[i]] === 1 && !solid(i);
  const holds = i => solid(i + cols) || top(i + cols) || ladder(i) || water(i);
  const cling = i => kind[i - 1] === KIND.tree || kind[i + 1] === KIND.tree;
  const from = new Int32Array(cols * rows).fill(-1), start = at(g.start.col, g.start.row), goal = at(g.end.col, g.end.row);
  const queue = [start], air = [], used = new Int8Array(cols * rows), last = flight && new Int32Array(cols * rows), via = [];
  from[start] = start;
  const reach = (i, by, flown) => {
    if (from[i] >= 0 || lava(i)) return;
    from[i] = by; queue.push(i);
    if (flown) { via[i] = []; for (let j = last[i]; j >= 0; j = last[j]) via[i].unshift(j); }
  };
  // Fly from cell i in row r0 (the row he left) with `limit` columns to spend on that row and above.
  function fly(i, r0, by, limit) {
    const touched = [];
    const go = (j, h, before) => {
      const r = Math.floor(j / cols);
      if (r >= rows || h > limit + Math.max(0, r - r0 >> 1) || solid(j) && !(j === i && melts(j)) || lava(j) || used[j] && used[j] <= h + 1) return;
      used[j] = h + 1; touched.push(j); air.push(j);
      if (flight) last[j] = before;
    };
    go(i, 0, -1);
    for (let j; (j = air.pop()) !== undefined;) {
      const h = used[j] - 1, r = Math.floor(j / cols), near = r >= r0 || h <= 3;
      if (spikes(j) && r > r0) continue;                         // he falls onto them
      if (near && (holds(j) || cling(j))) reach(j, by, flight);
      if (near && !solid(j - cols)) for (const d of [-1, 1]) if (solid(j + d) && !solid(j + d - cols)) reach(j, by, flight);   // a ledge
      if (!solid(j + cols) && !top(j + cols)) go(j + cols, h, j);
      go(j - 1, h + 1, j); go(j + 1, h + 1, j);
    }
    for (const j of touched) used[j] = 0;
  }
  for (let q = 0; q < queue.length && from[goal] < 0; q++) {
    const i = queue[q], r = Math.floor(i / cols);
    if (ladder(i) || top(i + cols)) for (const j of [i - cols, i + cols]) if (!solid(j) && (ladder(j) || j < i)) reach(j, i);
    if (water(i)) for (const j of [i - cols, i + cols]) if (water(j)) reach(j, i);
    for (const d of [-1, 1]) if (!solid(i + d) || push && kind[i + d] === KIND.pushBlock && !solid(i + 2 * d)) { if (holds(i + d)) reach(i + d, i); else fly(i + d, r, i, 0); }
    if (!solid(i + cols) && !holds(i)) fly(i + cols, r + 1, i, 0);  // let go of a ledge
    if (melts(i + cols)) fly(i + cols, r + 1, i, 0);
    if (!solid(i - cols)) fly(i - cols, r, i, 6);
  }
  g.reached = from;
  if (from[goal] < 0) return null;
  const path = [goal];
  for (let i = goal; i !== start; i = from[i]) path.unshift(from[i], ...via[i] ?? []);
  return path.map(i => [i % cols, Math.floor(i / cols)]);
}
module.exports = { findPath };

// ---------------------------------------------------------------- one share of the runs
class Table {
  constructor() { this.rows = {}; }
  add(name, value, where) {
    const r = this.rows[name] ??= { n: 0, sum: 0, max: -1, where: '', hist: {} };
    r.n++; r.sum += value; r.hist[value] = (r.hist[value] ?? 0) + 1;
    if (value > r.max) { r.max = value; r.where = where; }
  }
  merge(rows) {
    for (const k in rows) {
      const a = this.rows[k] ??= { n: 0, sum: 0, max: -1, where: '', hist: {} }, b = rows[k];
      a.n += b.n; a.sum += b.sum;
      if (b.max > a.max) { a.max = b.max; a.where = b.where; }
      for (const v in b.hist) a.hist[v] = (a.hist[v] ?? 0) + b.hist[v];
    }
  }
}
// The most points in any 320x240 window plus its margins. The best window can always slide right
// and down until it is about to lose its first point, so only those places are tried.
function mostIn(points, left, right, above, below, lowest) {
  let best = 0;
  for (const x of new Set(points.map(p => Math.min(352, p[0] + left - 1)))) {
    const ys = points.filter(p => p[0] > x - left && p[0] < x + 320 + right).map(p => p[1]);
    if (ys.length <= best) continue;
    for (const v of new Set(ys)) {
      const y = Math.min(lowest, v + above - 1);
      let n = 0;
      for (const p of ys) if (p > y - above && p < y + 240 + below) n++;
      if (n > best) best = n;
    }
  }
  return best;
}
function mostOnRow(list, width) {                                // of things in one row of blocks, `width` columns wide
  let most = 0, kindsMost = 0;
  const rows = new Map();
  for (const t of list) rows.has(t.row) ? rows.get(t.row).push(t) : rows.set(t.row, [t]);
  for (const row of rows.values()) for (const a of row) {
    const inside = row.filter(t => t.col >= a.col && t.col < a.col + width);
    most = Math.max(most, inside.length); kindsMost = Math.max(kindsMost, new Set(inside.map(t => t.object)).size);
  }
  return [most, kindsMost];
}
const FIRST = { mines: 1, jungle: 5, ice: 9, temple: 13, olmec: 16 }, LEVELS = { temple: 3, olmec: 1 };   // first level of each area; how many, if not four
function share(first, count, area) {
  const { generate } = require('./gen'), levels = LEVELS[area] ?? 4, tables = Array.from({ length: levels }, () => new Table()), noPath = tables.map(() => []), extra = {};
  const note = k => { extra[k] = (extra[k] ?? 0) + 1; };
  for (let run = first; run < first + count; run++) {
    const seed = Math.imul(run + 1, 0x9E3779B1) >>> 0;
    let state = {};
    for (let l = 0; l < levels; l++) {
      const level = FIRST[area] + l, g = generate(seed, level, state), T = tables[l], where = `${seed}`, lowest = g.rows * 16 - 240, add = (n, v) => T.add(n, v, where);
      state = { ...g.state };
      if (g.flags.marketEntrance && run % 2) state.genBlackMarket = true;
      if (g.flags.goldDoor && run % 2) state.cityOfGold = true;   // every second run has crown and sceptre
      const walk = +!!findPath(g), pushing = walk || +!!findPath(g, true);
      add('path without pushing', walk); add('path', pushing);
      if (!pushing) noPath[l].push(seed);
      const nk = new Uint16Array(kinds.length);
      for (const k of g.kind) nk[k]++;
      kinds.forEach(k => { if (k.id && k.id !== KIND.border) add('kind ' + k.name, nk[k.id]); });
      const list = [];
      for (let i = 0; i < g.things.length - 4; i += 4) {
        const t = things[g.things[i]], col = g.things[i + 1], row = g.things[i + 2];
        list.push({ ...t, col, row, x: col * 16 + t.dx, y: row * 16 + t.dy, buried: !!(kindFlags[g.kind[row * 42 + col]] & flags.solid) });
      }
      const nt = {}, nc = {};
      for (const t of things) if (t.object) nt[t.object] = 0;
      for (const t of list) { nt[t.object]++; const c = t.buried ? 'in the wall' : t.category; nc[c] = (nc[c] ?? 0) + 1; }
      for (const o in nt) add('thing ' + o, nt[o]);
      for (const c of ['creature', 'treasure', 'item', 'decoration', 'in the wall']) add('all ' + c, nc[c] ?? 0);
      add('things in the list', list.length);
      const open = list.filter(t => !t.buried), points = f => open.filter(f).map(t => [t.x, t.y]);
      const beast = t => t.category === 'creature' && t.object !== 'oDamsel', loose = t => t.category === 'item' || t.object === 'oDamsel';
      add('view creatures', mostIn(points(beast), 20, 4, 20, 4, lowest));
      add('view items', mostIn(points(loose), 16, 16, 16, 16, lowest));
      add('view items and treasure', mostIn(points(t => loose(t) || t.category === 'treasure'), 16, 16, 16, 16, lowest));
      const pushed = []; g.kind.forEach((k, i) => { if (k === KIND.pushBlock) pushed.push([i % 42 * 16, Math.floor(i / 42) * 16]); });
      add('view push blocks', mostIn(pushed, 16, 16, 16, 16, lowest));
      const real = open.filter(t => t.category !== 'decoration');
      const [a, b] = mostOnRow(real, 16), [c] = mostOnRow(real.filter(t => t.category === 'creature'), 16);
      add('row things', a); add('row kinds of thing', b); add('row creatures', c);
      add('rolls', g.rolls); add('rolls not needed', g.idleRolls);
      for (const f of ['dark', 'snakePit', 'idol', 'altar', 'damsel', 'giantSpider', 'lockedChest', 'key', ...area === 'jungle' ? ['lake', 'cemetery', 'blackMarket', 'marketEntrance'] : [], ...area === 'ice' ? ['moai', 'alienCraft', 'yetiLair'] : [], ...area === 'temple' ? ['sacrificePit', 'goldDoor', 'cityOfGold'] : []]) add('has ' + f, +g.flags[f]);
      add('has shop', +!!g.flags.shop);
      if (g.flags.shop) note('shop ' + g.flags.shop);
      g.path.flat().forEach(p => note(`room ${p}`));
      g.outside.forEach(o => { if (o !== 'oBrick' && o !== 'oLush' && o !== 'oDark' && o !== 'oTemple') note('outside ' + o); });
      g.hidden.forEach(h => note('cell shared: ' + h));
      g.missingThings.forEach(h => note('things.js lacks ' + h)); g.missingLooks.forEach(h => note('looks.json lacks ' + h));
    }
  }
  return { tables: tables.map(t => t.rows), noPath, extra };
}

// ---------------------------------------------------------------- all shares together
async function main() {
  const { fork } = require('child_process'), a = process.argv.slice(2), at = a.indexOf('--area'), area = at < 0 ? 'mines' : a.splice(at, 2)[1];
  if (!FIRST[area]) throw Error('no area ' + area);
  const [n = 10000, procs = 4, limit = 170] = a.map(Number);
  const t = Date.now(), levels = LEVELS[area] ?? 4, tables = Array.from({ length: levels }, () => new Table()), noPath = tables.map(() => []), extra = {};
  await Promise.all(Array.from({ length: procs }, (_, i) => new Promise((ok, fail) => {
    const a = Math.floor(n * i / procs), b = Math.floor(n * (i + 1) / procs);
    const child = fork(__filename, ['--share', a, b - a, area], { timeout: limit * 1000 });
    let got = false;
    child.on('message', m => {
      got = true;
      m.tables.forEach((r, l) => tables[l].merge(r)); m.noPath.forEach((s, l) => noPath[l].push(...s));
      for (const k in m.extra) extra[k] = (extra[k] ?? 0) + m.extra[k];
    });
    child.on('exit', code => got ? ok() : fail(Error(`share ${i} ended without a result (code ${code}; the time limit is ${limit} s)`)));
  })));
  console.log(`${n} runs of ${levels} levels, ${procs} processes, ${((Date.now() - t) / 1000).toFixed(1)} s\n`);
  const cell = s => String(s).padStart(9), num = v => v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(3);
  const quantile = (r, q) => { let left = q * r.n; for (const v of Object.keys(r.hist).map(Number).sort((a, b) => a - b)) if ((left -= r.hist[v]) <= 0) return v; return r.max; };
  console.log(`average of levels ${FIRST[area]}-${FIRST[area] + levels - 1}, then 99.9 in 100 levels at most, maximum, seed and level of the maximum`);
  console.log(''.padEnd(28) + [...tables.map((_, l) => 'L' + (FIRST[area] + l)), '99.9%', 'max'].map(cell).join('') + '  seed:level');
  for (const k in tables[0].rows) {
    const rs = tables.map(t => t.rows[k]), all = new Table();
    rs.forEach((r, l) => all.merge({ [k]: { ...r, where: `${r.where}:${FIRST[area] + l}` } }));
    const r = all.rows[k];
    if (!r.max) continue;
    console.log(k.padEnd(28) + rs.map(r => cell(num(r.sum / r.n))).join('') + cell(quantile(r, 0.999)) + cell(r.max) + (/^(has|path)/.test(k) ? '' : '  ' + r.where));
  }
  console.log('\nno path: ' + noPath.map((s, l) => `L${FIRST[area] + l} ${s.length} (${s.slice(0, 5).join(' ')})`).join(', '));
  for (const k of Object.keys(extra).sort()) console.log(k.padEnd(48) + extra[k]);
}
if (typeof process !== 'undefined' && require.main === module) {
  if (process.argv[2] === '--share') process.send(share(+process.argv[3], +process.argv[4], process.argv[5]), () => process.disconnect());
  else main().catch(e => { console.error(e.message); process.exitCode = 1; });
}
