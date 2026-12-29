#!/usr/bin/env node
'use strict';
// node forth/stitch/order.js [levels = 40] [steps = 600]: can creatures be stepped in groups and still do the same? For forth/PLAN.md.
// The reference steps one creature after another, in the order in which they were made. Here its text is loaded a second time, changed in
// memory, and both play the same levels: "kind" steps all of one kind, then the next kind; "moves" moves snakes, bats and spiders first and
// lets them decide afterwards in the old order; "moves, no actor" does so only while all who are awake are snakes, bats and spiders, and no thing moves. "unchanged" is the second copy as it is: the control.
// Also: how many awake creatures there are, and how many of a kind stand next to each other in the order.
const fs = require('fs'), path = require('path'), Module = require('module'), dir = path.join(__dirname, '../../reference');
const LEVELS = Number(process.argv[2] || 40), STEPS = Number(process.argv[3] || 600), files = ['world.js', 'creatures.js'].map(f => path.join(dir, f));
const once = (s, a, b) => { if (s.split(a).length !== 2) throw Error('the reference has changed: ' + a); return s.replace(a, () => b); };
const LOOP = 'for(const o of objects.slice())stepObject(o);', MOVE = "const c=motion(o,w,o.type==='bat'||o.type==='scarab'?0:";
const RANK = 'const order=objects.slice(),at=order.flatMap((o,i)=>C.has(o.type)?[i]:[]),kinds=[...new Set(at.map(i=>order[i].type))],sorted=at.map(i=>order[i]).sort((a,b)=>kinds.indexOf(a.type)-kinds.indexOf(b.type));at.forEach((i,k)=>order[i]=sorted[k]);for(const o of order)stepObject(o);';
function load(change) {
  const kept = files.map(f => require.cache[f]); files.forEach(f => delete require.cache[f]);
  const old = Module._extensions['.js'];
  Module._extensions['.js'] = (m, f) => files.includes(f) ? m._compile(change(path.basename(f), fs.readFileSync(f, 'utf8')), f) : old(m, f);
  try { return require(files[0]); } finally { Module._extensions['.js'] = old; files.forEach((f, i) => { delete require.cache[f]; if (kept[i]) require.cache[f] = kept[i]; }); }
}
const moves = careful => (f, s) => f === 'world.js' ? once(s, LOOP, `C.first(world,${careful});` + LOOP)
  : once(s, MOVE, 'const early=o.early;o.early=null;const c=early||motion(o,w,o.type===\'bat\'||o.type===\'scarab\'?0:') + `
module.exports.first=(w,careful)=>{const C=module.exports,awake=o=>o.x>w.viewX-20&&o.x<w.viewX+324&&o.y>w.viewY-20&&o.y<w.viewY+244;
  if(careful&&w.objects.some(o=>!o.dead&&(o.held||!['snake','bat','spider','spiderHang'].includes(o.type)&&(C.has(o.type)&&awake(o)||o.vx||o.vy))))return;
  for(const o of w.objects)if(!o.dead&&!o.held&&['snake','bat','spider'].includes(o.type)&&awake(o))o.early=motion(o,w,o.type==='bat'?0:o.type==='spider'?F(0.2):F(0.6),F(10));};`;
const plain = load((f, s) => s), ways = { unchanged: load((f, s) => s), kind: load((f, s) => f === 'world.js' ? once(s, LOOP, RANK) : s), moves: load(moves(false)), 'moves, no actor': load(moves(true)) };
const C = require('../../reference/creatures'), state = w => JSON.stringify([w.hero.x, w.hero.y, w.hero.hp, w.objects.filter(o => C.has(o.type)).map(o => [o.type, o.x, o.y, o.vx, o.vy, o.status, o.counter, o.facing, o.hp])]);
const awakeOf = w => w.objects.filter(o => !o.dead && o.active && C.has(o.type)), runs = {}, count = {}, seen = {};
for (const [name, W] of [['', plain], ...Object.entries(ways)]) {
  let steps = 0, apart = 0, first = [];
  for (let i = 0; i < LEVELS; i++) {
    const level = 1 + i % 15;
    let r = i * 7919 + 1; const rand = n => (r = Math.imul(r, 1103515245) + 12345 >>> 0, (r >>> 8) % n);
    const a = plain.createWorld(level, 1000 + i), b = name && W.createWorld(level, 1000 + i); let pad = 0;
    for (let t = 0; t < STEPS; t++) {
      if (t % 12 === 0) pad = [0, 1, 2, 1, 2, 64, 65, 66][rand(8)];
      const near = a.objects.filter(o => !o.dead && C.has(o.type)), to = t % 90 === 0 && near.length ? near[rand(near.length)] : null, dx = rand(100) - 50, dy = -rand(40), tx = to && to.x + dx, ty = to && to.y + dy;
      const put = to && !a.map.hit(tx - 5, ty - 8, 10, 16);
      for (const w of name ? [a, b] : [a]) {
        w.hero.hp = 50; w.hero.dead = false;
        if (to && put) { w.hero.x = tx; w.hero.y = ty; w.hero.vx = w.hero.vy = 0; }
        w.step(pad);
      }
      steps++;
      if (name) { if (state(a) !== state(b)) { apart++; first.push(t); break; } continue; }
      const list = awakeOf(a).map(o => o.type === 'spiderHang' ? 'spider' : o.type); count[Math.min(16, list.length)] = (count[Math.min(16, list.length)] || 0) + 1;
      const spiders = list.filter(k => k === 'spider').length; seen[spiders] = (seen[spiders] || 0) + 1;
      for (let j = 0; j < list.length;) { let k = j; while (list[k] === list[j]) k++; runs[k - j] = (runs[k - j] || 0) + 1; j = k; }
    }
  }
  if (name) console.log(`${name}: ${apart} of ${LEVELS} levels come apart, after ${first.sort((p, q) => p - q)[first.length >> 1] ?? '-'} steps (median)`);
  else { const show = o => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', '); console.log(`${steps} steps. Awake creatures a step: ${show(count)}\nspiders of both sorts a step: ${show(seen)}\nof one kind in a row: ${show(runs)}`); }
}
