#!/usr/bin/env node
'use strict';
// node forth/stitch/test.js [steps = 200000] [seed]: the trial creature compiled for both processors and written by hand for both,
// against a plain model, from random states; then random expressions. Prints cycles and bytes.
const fs = require('fs'), path = require('path'), assert = require('assert'), os = require('os'), { execFileSync } = require('child_process');
const { compile } = require('./compiler'), sim = require('./sim'), { assemble } = require('../tools/asm');
const file = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), N = Number(process.argv[2] ?? 200000);
let seed = Number(process.argv[3] ?? 12345); const rnd = n => { seed = Math.imul(seed ^ seed >>> 15, 0x2C1B3C6D) + 0x9E3779B9 | 0; let x = seed ^ seed >>> 13; x = Math.imul(x, 0x297A2D39); return ((x ^ x >>> 16) >>> 0) % n; };
const hand = f => file(f).split('\n').map(l => l.replace(/;.*/, '').trim()).filter(Boolean);
const source = file('walker.fth'), prims = file('words.fth'), quick = prims + file('walker-prims.fth'), order = compile(source, 'WALKER', 'nes').fields;
const wall = (x, y) => (Math.imul(x >> 8, 73) + Math.imul(y >> 8, 151) & 7) < 3;

function model(s, v, calls) {
  const solid = (x, y) => { x &= 65535; y &= 65535; calls.push(x, y); return wall(x, y); };
  s.vy = Math.min(96, s.vy + 6); s.y = s.y + s.vy & 65535;
  if (solid(s.x, s.y + 128)) { s.y &= 0xFF80; s.vy = 0; }
  const out = () => !(s.timer = s.timer - 1 & 255);
  if (s.state === 0) { if (out()) { s.state = 1; s.timer = (v.random & 31) + 30; if (v.random & 128) s.facing ^= 1; } }
  else if (s.state === 1) { const d = s.facing ? -1 : 1; s.x = s.x + 12 * d & 65535; if (solid(s.x + 96 * d, s.y)) s.facing ^= 1; if (out()) { s.state = 0; s.timer = 40; } }
  else if (out()) { s.state = 1; s.timer = 60; }
  if ((s.x - v.hx + 80 & 65535) < 160 && (s.y - v.hy + 80 & 65535) < 160) v.hurt = 1;
}
const ways = [['first compiler', source, { better: false }], ['improved', source, {}], ['first + prims', quick, { better: false }], ['improved + prims', quick, {}]];
const routines = ['nes', 'gbc'].flatMap(target => [...(target === 'nes' ? [['released compiler', null]] : []), ...ways.map(([name, text, how]) => [name, compile(text, 'WALKER', target, how).lines]), ['by hand', hand(target === 'nes' ? 'walker-hand.6502' : 'walker-hand.gbc')]]
  .map(([name, lines]) => ({ target, name, lines: lines && sim.relax(lines, target), now: lines ? null : require('./now')(source, 'WALKER', order), total: 0, most: 0, ran: new Map() })));
for (let i = 0; i < N; i++) {
  const s = { state: rnd(3), timer: rnd(4) ? rnd(256) : 1, facing: rnd(2), x: rnd(65536), y: rnd(65536), vy: rnd(97) }, v = { random: rnd(256), hurt: 0 };
  v.hx = rnd(3) ? s.x + rnd(400) - 200 & 65535 : rnd(65536); v.hy = rnd(3) ? s.y + rnd(400) - 200 & 65535 : rnd(65536);
  const f = { STATE: s.state, TIMER: s.timer, FACING: s.facing, X_L: s.x & 255, X_H: s.x >> 8, Y_L: s.y & 255, Y_H: s.y >> 8, VY: s.vy };
  const g = { RANDOM: v.random, HURT: 0, HEROX_L: v.hx & 255, HEROX_H: v.hx >> 8, HEROY_L: v.hy & 255, HEROY_H: v.hy >> 8 }, want = []; model(s, v, want);
  const after = JSON.stringify([s.state, s.timer, s.facing, s.x & 255, s.x >> 8, s.y & 255, s.y >> 8, s.vy, v.hurt, want]);
  for (const r of routines) {
    const m = { f: { ...f }, v: { ...g }, order }, calls = [], prims = { SOLID_: p => { const x = p.P0 | p.P1 << 8, y = p.P2 | p.P3 << 8; calls.push(x, y); return wall(x, y) ? 255 : 0; } };
    const c = r.now ? r.now.go(m, prims) : sim[r.target](r.lines, m, prims, r.ran); r.total += c; r.most = Math.max(r.most, c);
    const got = JSON.stringify([...order.map(n => m.f[n]), m.v.HURT, calls]); if (got !== after) assert.fail(`${r.target} ${r.name}, trial ${i}: ${JSON.stringify(f)} ${JSON.stringify(g)}\nwant ${after}\ngot  ${got}`);
  }
}
// The same text through the project's assembler and rgbasm: is every instruction real, and is the size right?
const names = new Map([...order, 'P0', 'P1', 'P2', 'P3', 'T0', 'T1', 'T2', 'T3', 'S0L', 'S0H', 'S1L', 'S1H', 'RANDOM', 'HURT', ...Array.from({ length: 16 }, (_, i) => 'U' + i), 'HEROX_L', 'HEROX_H', 'HEROY_L', 'HEROY_H', 'SOLID_'].map((n, i) => [n, order.includes(n) ? 0x7400 + i * 64 : n === 'SOLID_' ? 0x9000 : 0x40 + i]));
for (const r of routines) {
  if (r.now) { r.size = r.now.size; continue; }
  r.size = sim.size(r.lines, r.target); let real;
  if (r.target === 'nes') real = assemble(r.name, r.lines.map((l, i) => [l, i + 1]), 0x8000, n => names.get(n)).length;
  else {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stitch-')), text = 'SECTION "a",ROM0[0]\n' + [...names].filter(([n]) => !order.includes(n)).map(([n, v]) => `DEF ${n} EQU $${(n === 'SOLID_' ? v : 0xFF00 + v).toString(16)}\n`).join('') + r.lines.map(l => l.endsWith(':') ? l : '  ' + l).join('\n') + '\nEND_:\nASSERT END_ == ' + r.size + '\n';
    fs.writeFileSync(d + '/a.asm', text); execFileSync('rgbasm', ['-o', d + '/a.o', d + '/a.asm'], { stdio: 'pipe' }); fs.rmSync(d, { recursive: true }); real = r.size;
  }
  assert.equal(real, r.size, `${r.target} ${r.name}: size`);
  const all = r.lines.filter(l => !l.endsWith(':')).length; assert.equal(r.ran.size, all, `${r.target} ${r.name}: ${all - r.ran.size} instructions never ran`);
}
// Numbers whose low byte is 0 are not 0
for (const target of ['nes', 'gbc']) for (const better of [false, true]) for (const [e, want] of [['10752 0=', 0], ['0 0=', 1], ['10752', 1], ['256 0= 0=', 1], ['10752 A2 @ =', 1], ['A2 @ 10752 AND 0=', 0], ['10752 0<', 0], ['32768 0<', 1]]) {
  const c = compile(`BFIELD A1 WFIELD A2\n: T ${e} IF 1 A1 C! THEN ;`, 'T', target, { better }), f = { A1: 0, A2_L: 0, A2_H: 42 };
  sim[target](sim.relax(c.lines, target), { f, v: {}, order: c.fields }, {}); assert.equal(f.A1, want, `${target} better ${better}: ${e}\n${c.text}`);
}
// Questions: the answer of a routine is a flag. Each is asked where it is needed, once, in the order of the text, and not when && or || has decided before
const asked = [], answer = { T: v => v | sim.ASKED, C: v => sim.ASKED | (v ? 512 : 0), N: v => sim.ASKED | (v ? 0 : 512) }, wild = v => (v * 167 ^ v >> 3) & 255;
const QUESTIONS = { ASK_T: ['A-T', 1], ASK_C: ['A-C', 1], ASK_N: ['A-N', 1], TWO_C: ['BA-C', 2], TWO_T: ['AB-T', 2], WIDE_N: ['WB-N', 3] };
const ask = (name, ...v) => { asked.push(name, ...v); return wild(v.reduce((s, x) => s * 3 + x, name.length)) % 3 === 0; };   // the model's side
const routes = Object.fromEntries(Object.entries(QUESTIONS).map(([name, [sig]]) => [name, (v, a) => { let p = 0; const args = [...sig.split('-')[0]].map(k => k === 'A' ? a : k === 'W' ? v['P' + p++] | v['P' + p++] << 8 : v['P' + p++]); return answer[sig.at(-1)](+ask(name, ...args)); }]));
const questions = Object.entries(QUESTIONS).map(([n, [sig]]) => `PRIM ${n} ${sig}\n`).join('');
// Things that a creature needs, one by one: a word that is CALLED, a PAIR, an argument in Y, numbers worked out here, and what is left of them
for (const target of ['nes', 'gbc']) {
  const go = (text, f, v = {}, p = {}, how = {}) => { const c = compile(prims + text, 'T', target, how), m = { f, v, order: c.fields }; c.lines = sim.relax(c.lines, target); m.cycles = sim[target](c.lines, m, p); m.lines = c.lines; return m; };
  const twice = 'BFIELD A1 BFIELD B1\n: INNER B1 C@ 1 C+ B1 C! ;\nCALLED INNER\n: MORE A1 C@ 3 C+ A1 C! INNER ;\nCALLED MORE\n: T MORE B1 C@ 9 CU< IF MORE THEN INNER ;';
  for (const b of [1, 20]) for (const better of [false, true]) { const { f } = go(twice, { A1: 5, B1: b }, {}, {}, { better }); assert.deepEqual(f, b === 1 ? { A1: 11, B1: 4 } : { A1: 8, B1: 22 }, `${target}: CALLED`); }
  assert.throws(() => go('BFIELD A1\n: MORE 1 A1 C! ;\nCALLED MORE\n: T A1 C@ MORE A1 C! ;', { A1: 1 }), /stack must be empty/); assert.throws(() => go('PAIR X Y Z\n: T ;', {}), /unknown/);
  { const { f } = go('BFIELD LO BFIELD GAP BFIELD HI PAIR WD LO HI\n: T WD @ 300 + WD ! ;', { LO: 250, GAP: 7, HI: 3 }); assert.deepEqual(f, { LO: 38, GAP: 7, HI: 5 }, `${target}: PAIR`); }
  { const { f, lines } = go('BFIELD A1\n: T 90 10 C+ 3 C- A1 C! ;', { A1: 0 }); assert.equal(f.A1, 97); assert.ok(lines.length <= 4, `${target}: numbers are worked out here`); }
  for (const c of [0, 1, 254, 255]) for (const n of [0, 1, 77, 255]) assert.equal(go(`BFIELD A1\n: T ${c} A1 C@ C- A1 C! ;`, { A1: n }).f.A1, c - n & 255, `${target}: ${c} - ${n}`);
  for (let n = 0; n < 256; n++) assert.equal(go('BFIELD A1\n: T A1 C@ TOP2BITS A1 C! ;', { A1: n }).f.A1, n >> 6);
  { const { f, lines } = go('BFIELD A1 PRIM OUT -\n: T A1 C@ IF OUT ELSE 7 A1 C! THEN ;', { A1: 1 }, {}, { OUT: (v, a, y, f) => { f.A1 = 99; return 0; } }); assert.equal(f.A1, 99); assert.ok(lines.includes(target === 'nes' ? 'jmp OUT' : 'jp OUT'), `${target}: the last call is a jump`); }
  { const same = '3 A1 C! 4 B1 C! 5 C1 C!', { lines } = go(`BFIELD A1 BFIELD B1 BFIELD C1 BFIELD D1\n: T D1 C@ IF 1 D1 C! ${same} ELSE 2 D1 C! ${same} THEN ;`, { A1: 0, B1: 0, C1: 0, D1: 0 }); assert.equal(lines.filter(l => l === (target === 'nes' ? 'sta C1,x' : 'ld [hl],5')).length, 1, `${target}: what ends alike is there once`); }
}
{ const c = compile('PRIM AT AY-C BFIELD A1\n: T 8 -16 AT IF 1 A1 C! THEN ;', 'T', 'nes'), got = [], f = { A1: 0 }; sim.nes(c.lines, { f, v: {} }, { AT: (v, a, y) => { got.push(a, y); return sim.ASKED | 512; } }); assert.deepEqual([...got, f.A1], [8, 240, 1]); }
// Random words: expressions, IF ELSE, stores and loops, against the same thing in JavaScript.
let programs = 0; const tooBig = { nes: 0, gbc: 0, nesFirst: 0, gbcFirst: 0 };
for (let i = 0; i < Math.max(300, N / 50); i++) {
  const B = ['A1', 'B1', 'V1'], W = ['A2', 'B2', 'V2'], pick = a => a[rnd(a.length)];
  const eb = d => { if (!d || !rnd(4)) { if (rnd(3)) { const n = pick(B); return [n + ' C@', m => m[n]]; } const v = rnd(256); return ['' + v, () => v]; } if (!rnd(6)) { const a = eb(d - 1); if (rnd(2)) return pick([[a[0] + ' CABS', m => Math.abs(a[1](m) << 24 >> 24)], [a[0] + ' CNEGATE', m => -a[1](m) & 255], [a[0] + ' TOPBIT', m => a[1](m) >> 7], [a[0] + ' YES SIDE', m => a[1](m) ? 1 : 255], [a[0] + ' YES', m => +!!a[1](m)], [a[0] + ' COLUMN', m => a[1](m) ? 68 : 136]]); const b = eb(d - 1), c = eb(0); return [`${a[0]} ${b[0]} ${c[0]} CLAMP`, m => Math.min(Math.max(a[1](m), b[1](m)), c[1](m))]; } const [o, f] = pick([['C+', (a, b) => a + b & 255], ['C-', (a, b) => a - b & 255], ['CAND', (a, b) => a & b], ['COR', (a, b) => a | b], ['CXOR', (a, b) => a ^ b], ['CMIN', Math.min], ['CMAX', Math.max]]), a = eb(d - 1), b = eb(d - 1); return [`${a[0]} ${b[0]} ${o}`, m => f(a[1](m), b[1](m))]; };
  const ew = d => { if (!d || !rnd(4)) { if (rnd(3)) { const n = pick(W); return [n + ' @', m => m[n]]; } if (rnd(2)) { const x = eb(0); return [x[0] + ' C>S', m => x[1](m) << 24 >> 24 & 65535]; } const v = rnd(65536); return ['' + v, () => v]; } const [o, f] = pick([['+', (a, b) => a + b & 65535], ['-', (a, b) => a - b & 65535], ['AND', (a, b) => a & b], ['OR', (a, b) => a | b]]), a = ew(d - 1), b = ew(d - 1); return [`${a[0]} ${b[0]} ${o}`, m => f(a[1](m), b[1](m))]; };
  const ef = d => { if (d && !rnd(3)) { const a = ef(d - 1), b = ef(d - 1), and = rnd(2); return [`${a[0]} ${b[0]} ${and ? '&&' : '||'}`, m => and ? a[1](m) && b[1](m) : a[1](m) || b[1](m)]; } if (!rnd(3)) {
      const name = pick(Object.keys(QUESTIONS)), args = [...QUESTIONS[name][0].split('-')[0]].map(k => k === 'W' ? ew(1) : eb(1)); return [`${args.map(a => a[0]).join(' ')} ${name}`, m => ask(name, ...args.map(a => a[1](m)))]; }
    const w = rnd(2), a = w ? ew(1) : eb(1), b = w ? ew(1) : eb(1); if (w && !rnd(3)) { const k = 1 + rnd(127); return [`${a[0]} ${b[0]} ${k} NEAR?`, m => (a[1](m) - b[1](m) + k & 65535) < 2 * k]; } switch (rnd(4)) { case 0: return [`${a[0]} ${b[0]} ${w ? 'U<' : 'CU<'}`, m => a[1](m) < b[1](m)]; case 1: return [`${a[0]} ${b[0]} ${w ? '=' : 'C='}`, m => a[1](m) === b[1](m)]; case 2: return [`${a[0]} 0=`, m => !a[1](m)]; default: return w ? [`${pick(W)} @ 0<`.replace(/^(\S+)/, n => (a.n = n)), m => m[a.n] > 32767] : [`${(a.n = pick(B))} C@ 0<`, m => m[a.n] > 127]; } };
  const line = d => { if (!rnd(5)) { const n = pick(['A2', 'B2']), e = eb(2), up = rnd(2); return [`${e[0]} ${n} ${up ? '+C!' : '-C!'}`, m => { m[n] = m[n] + (up ? 1 : -1) * e[1](m) & 65535; }]; } const w = rnd(2), n = pick(w ? W : B), k = rnd(d ? 6 : 2), e = w ? ew(2) : eb(2), put = w ? '!' : 'C!'; if (k < 2) return [`${e[0]} ${n} ${put}`, m => { m[n] = e[1](m); }]; const f = ef(1), a = line(d - 1), b = line(d - 1), e2 = w ? ew(1) : eb(1);
    if (k === 2) return [`${f[0]} IF ${a[0]} ELSE ${b[0]} THEN`, m => f[1](m) ? a[1](m) : b[1](m)]; if (k === 3) return [`${f[0]} IF ${a[0]} THEN ${b[0]}`, m => { if (f[1](m)) a[1](m); b[1](m); }];
    if (k === 4) return [`${e[0]} ${f[0]} IF DROP ${a[0]} ${e2[0]} THEN ${n} ${put}`, m => { let v = e[1](m); if (f[1](m)) { a[1](m); v = e2[1](m); } m[n] = v; }];
    return [`${e[0]} DUP ${a[0]} ${n} ${put} ${w ? '1 + ' : '1 C+ '}${n} ${put}`, m => { const v = e[1](m); a[1](m); m[n] = v; m[n] = v + 1 & (w ? 65535 : 255); }]; };
  const parts = [line(2), line(1), line(1)], loops = 1 + rnd(3), later = line(2), text = prims + questions + `BFIELD A1 BFIELD B1 WFIELD A2 WFIELD B2 BVAR V1 WVAR V2 BVAR N\n: LATER ${later[0]} ;\nCALLED LATER\n: T ${loops} N C! BEGIN ${parts.map(p => p[0]).join('\n LATER ')} LATER N C@ 1 C- N C! N C@ 0= UNTIL ;`;
  const start = { A1: rnd(256), B1: rnd(256), V1: rnd(256), A2: rnd(65536), B2: rnd(65536), V2: rnd(65536) }, m = { ...start }; asked.length = 0; for (let k = 0; k < loops; k++) for (const p of parts) { p[1](m); later[1](m); } const wanted = asked.splice(0).join();
  for (const target of ['nes', 'gbc']) for (const better of [false, true]) {
    let c; try { c = compile(text, 'T', target, { better }); } catch (e) { if (!/registers/.test(e.message)) throw Error(e.message + '\n' + text); tooBig[target + (better ? '' : 'First')]++; continue; }
    const f = { A1: start.A1, B1: start.B1, A2_L: start.A2 & 255, A2_H: start.A2 >> 8, B2_L: start.B2 & 255, B2_H: start.B2 >> 8 }, v = { V1: start.V1, V2_L: start.V2 & 255, V2_H: start.V2 >> 8 }, mem = { f, v, order: c.fields };
    asked.length = 0; sim[target](sim.relax(c.lines, target), mem, routes); assert.equal(asked.join(), wanted, `${target} better ${better}: questions\n${text.slice(prims.length)}\n${JSON.stringify(start)}\n${c.text}`); const got = { A1: f.A1, B1: f.B1, V1: v.V1, A2: f.A2_L | f.A2_H << 8, B2: f.B2_L | f.B2_H << 8, V2: v.V2_L | v.V2_H << 8 };
    assert.deepEqual(got, m, `${target} better ${better}\n${text.slice(prims.length)}\n${JSON.stringify(start)}\n${c.text}`); programs++;
  }
}
console.log(`${N} steps of the walker equal to the model in all ${routines.length}; ${programs} random programs equal; not compiled for want of registers: first compiler ${tooBig.nesFirst} nes ${tooBig.gbcFirst} gbc, improved ${tooBig.nes} nes ${tooBig.gbc} gbc`);
for (const r of routines) { const h = routines.find(x => x.target === r.target && x.name === 'by hand'); console.log(`${r.target}  ${r.name.padEnd(17)} ${(r.total / N).toFixed(1).padStart(7)} cycles on average, ${String(r.most).padStart(4)} at most, ${String(r.size).padStart(4)} bytes; to by hand ${(r.total / h.total).toFixed(2)} time, ${(r.size / h.size).toFixed(2)} size`); }
