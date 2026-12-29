#!/usr/bin/env node
'use strict';
// node forth/stitch/tasks.js [states = 60]: the walker in small words, one creature after another, against tasks.fth: words as large as a task, for the
// group. In the VM, in the VM with shorter native calls, through cross.js and as FAST:, with 1, 4 and 16. All results must be the same. For forth/PLAN.md.
const fs = require('fs'), path = require('path'), assert = require('assert'), machine = require('./vm'), file = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const N = Number(process.argv[2] || 60), fields = ['STATE', 'TIMER', 'FACING', 'X_L', 'X_H', 'Y_L', 'Y_H', 'VY'], globals = ['HEROX_L', 'HEROX_H', 'HEROY_L', 'HEROY_H', 'RANDOM', 'HURT'];
const SOLID = 'CODE SOLID_\n  sec\n  lda P1\n  sbc P3\n  and #7\n  cmp #3\n  lda #0\n  bcs no\n  lda #$FF\nno: rts\nEND-CODE\n';
const each = '\n17 BUFFER ALL\n : EACH ALL C@ BEGIN DUP IF DUP ALL + C@ THIS C! WALKER 1- 0 ELSE 1 THEN UNTIL DROP ;\n', plain = file('walker.fth').trimEnd() + each, quick = file('walker-prims.fth').trimEnd() + each, one = file('tasks-one.fth').trimEnd() + each, group = file('tasks.fth');
const small = file('words.fth');
const rows = [['small words, VM', 'vm', '', plain, 'EACH'], ['small words, cross.js', 'cross', '', plain, 'EACH'], ['FAST: for each, cross.js loop', 'fast', small, quick, 'EACH'],
  ['task words for each, VM', 'vm', '', one, 'EACH'], ['.. native calls at once', 'direct', '', one, 'EACH'], ['.. and numbers in the list', 'inline', '', one, 'EACH'], ['task words for each, cross.js', 'cross', '', one, 'EACH'], ['task words for each, FAST:', 'fast', '', one, 'EACH'],
  ['task words for all, VM', 'vm', '', group, 'WALKERS'], ['.. native calls at once', 'direct', '', group, 'WALKERS'], ['.. and numbers in the list', 'inline', '', group, 'WALKERS'], ['task words for all, cross.js', 'cross', '', group, 'WALKERS'], ['task words for all, FAST:', 'fast', '', group, 'WALKERS']];
const go = rows.map(([, way, common, text, word]) => machine(way, common, [[text, word]], fields, { code: SOLID }));
let s = 5; const rnd = n => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % n; };
const table = rows.map(() => []);
for (const n of [1, 4, 16]) {
  const sum = rows.map(() => 0), most = rows.map(() => 0);
  for (let t = 0; t < N; t++) {
    const f = {}, v = { 'ALL@0': n }, hx = rnd(4096), hy = rnd(4096);
    for (let i = 0; i < n; i++) { v[`ALL@${i + 1}`] = i; const near = !rnd(4), x = near ? hx + rnd(300) - 150 & 4095 : rnd(4096), y = near ? hy + rnd(300) - 150 & 4095 : rnd(4096);
      Object.assign(f, { [`STATE@${i}`]: rnd(3), [`TIMER@${i}`]: rnd(4) ? 2 + rnd(60) : 1, [`FACING@${i}`]: rnd(2), [`X_L@${i}`]: x & 255, [`X_H@${i}`]: x >> 8, [`Y_L@${i}`]: y & 255, [`Y_H@${i}`]: y >> 8, [`VY@${i}`]: rnd(97) }); }
    Object.assign(v, { HEROX_L: hx & 255, HEROX_H: hx >> 8, HEROY_L: hy & 255, HEROY_H: hy >> 8, RANDOM: rnd(256), HURT: 0 });
    let first;
    go.forEach((g, k) => { const m = { f: { ...f }, v: { ...v } }, c = g(0, m); sum[k] += c; most[k] = Math.max(most[k], c); first ??= m; assert.deepEqual(m, first, `${rows[k][0]}, ${n}`); });
  }
  rows.forEach((_, k) => table[k].push(Math.round(sum[k] / N), Math.round(most[k])));
}
const sizes = (g, names) => { const at = [...new Set(Object.values(g.sym))].sort((a, b) => a - b); return names.reduce((t, n) => { if (g.sym[n] === undefined) return t; const next = at.find(a => a > g.sym[n]); return t + next - g.sym[n]; }, 0); };
console.log(''.padEnd(32) + ['1: mean', 'most', '4: mean', 'most', '16: mean', 'most'].map(h => h.padStart(9)).join('') + '  bytes: rule, native words');
const natives = ['G_NEXT', 'EVERYONE', 'WHO_WAS', 'TIMED_OUT', 'BECOME', 'GO_RANDOM', 'FALL_ALL', 'WALK_ALL', 'HURT_ALL', 'TIME_OVER', 'IN_STATE', 'FALL', 'WALK', 'HURT_NEAR'];
rows.forEach(([name, , , text, word], k) => { const own = Object.keys(go[k].sym).filter(w => /^FORTH_/.test(w) || new RegExp(`^ ?(:|FAST:) ${w.replace(/\W/g, '\\$&')}\\s`, 'm').test(text + (k < 2 ? '' : k < 3 ? small : '')));
  console.log(name.padEnd(32) + table[k].map(c => String(c).padStart(9)).join('') + String(sizes(go[k], own)).padStart(13) + String(k < 3 ? 0 : sizes(go[k], natives)).padStart(14)); });
console.log(`all equal, ${3 * N} states`);
