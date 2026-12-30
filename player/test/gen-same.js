#!/usr/bin/env node
'use strict';
// node player/test/gen-same.js record|check [seeds = 1000] [areas = mines,jungle,ice,temple,olmec] [processes = 3] [dir = build/gen-same]
// Does a changed generator still make the same levels as an older build of it? `record` keeps a hash of each level and its time,
// `check` compares. Finer than gen.js and gen-areas.js: also the state of the random numbers after the level, and so how many were drawn.
// In the hash: KIND, LOOK, the things, both level heads and the 4 bytes of the random numbers.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { fork } = require('child_process');
const root = path.join(__dirname, '../..'), [mode, SEEDS = 1000, AREAS = 'mines,jungle,ice,temple,olmec', JOBS = 3, DIR = 'build/gen-same'] = process.argv.slice(2);
const LEVELS = { mines: [1, 2, 3, 4], jungle: [5, 6, 7, 8], ice: [9, 10, 11, 12], temple: [13, 14, 15], olmec: [16] };
const seedOf = i => Math.imul(i + 1, 0x9E3779B1) >>> 0, FRAME = 29780.5;
function levels(area, from, to) {
  const mines = area === 'mines', { machine, stateFor } = mines ? require('./gen') : require('./gen-areas'), make = machine(), out = [];
  for (let i = from; i < to; i++) for (const level of LEVELS[area]) {
    // the mines: all 64 things a run can remember, and the three heroes. The others: as gen-areas.js
    const n = i * LEVELS[area].length + level, r = mines ? make(seedOf(i), level, n * 5 & 63, i % 3) : make(seedOf(i), level, stateFor(n, level)), m = r.m;
    let end = 0x1220; while (m[end]) end += 4;
    const rows = mines ? 34 : m[0x1EE3], h = crypto.createHash('sha1');
    for (const [a, b] of [[0, rows * 42], [0x910, 0x910 + rows * 42], [0x1220, end + 4], [0x1AA8, 0x1AC2], [0x1AA5, 0x1AA6], ...mines ? [] : [[0x1EE0, 0x1EE8]]]) h.update(m.subarray(a, b));
    out.push([h.update(r.ram.subarray(0x90, 0x94)).digest('hex').slice(0, 16), r.cycles]);
  }
  return out;
}
if (process.send) process.on('message', a => process.send(levels(...a), () => process.disconnect()));
else (async () => {
  if (!/^(record|check)$/.test(mode)) throw Error('record or check?');
  fs.mkdirSync(path.join(root, DIR), { recursive: true });
  const part = (...a) => new Promise((ok, no) => { const p = fork(__filename, process.argv.slice(2)); let r; p.on('message', m => { r = m; }); p.on('exit', c => r ? ok(r) : no(Error('a process ended with ' + c))); p.send(a); });
  for (const area of AREAS.split(',')) {
    const J = +JOBS, now = (await Promise.all(Array.from({ length: J }, (_, j) => part(area, Math.floor(SEEDS * j / J), Math.floor(SEEDS * (j + 1) / J))))).flat();
    const file = path.join(root, DIR, area + '.json'), L = LEVELS[area], time = a => { const t = a.map(x => x[1]); return `${(t.reduce((s, n) => s + n) / t.length / FRAME).toFixed(1)} frames, longest ${(t.reduce((s, n) => Math.max(s, n)) / FRAME).toFixed(1)}`; };
    if (mode === 'record') { fs.writeFileSync(file, JSON.stringify(now)); console.log(`${area}: ${now.length} levels kept, ${time(now)}`); continue; }
    const all = JSON.parse(fs.readFileSync(file)); if (all.length < now.length) throw Error(`only ${all.length} levels of ${area} were recorded`);
    const was = all.slice(0, now.length), bad = now.flatMap((x, i) => x[0] === was[i][0] ? [] : [i]), more = now.reduce((s, x, i) => Math.max(s, x[1] - was[i][1]), -Infinity);
    console.log(`${bad.length ? 'FAIL' : 'ok  '} ${area}: ${now.length - bad.length}/${now.length} levels the same; before ${time(was)}; now ${time(now)}; at most ${(more / FRAME).toFixed(1)} frames more`);
    for (const i of bad.slice(0, 5)) console.log(`     seed ${seedOf(Math.floor(i / L.length))} level ${L[i % L.length]} (number ${Math.floor(i / L.length)})`);
    if (bad.length) process.exitCode = 1;
  }
})();
