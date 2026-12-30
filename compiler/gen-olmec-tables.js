#!/usr/bin/env node
'use strict';
// node compiler/gen-olmec-tables.js build/orig build/art out.fth
// The tables of forth/forth/gen-olmec.fth, level 16, out of the original's decoded files and the art's numbers.
const fs = require('fs'), path = require('path');
const { loadData } = require('../reference/gen'), { KIND } = require('./kinds'), { things } = require('./things');
const [orig, art, out] = process.argv.slice(2), looks = JSON.parse(fs.readFileSync(path.join(art, 'olmec/looks.json')));
const data = loadData(orig, looks), { odds: O, olmecRoom: room, areas: { olmec: { rooms, patches } } } = data, lines = ['\\ Made by compiler/gen-olmec-tables.js. Do not edit.', 'HEX'];
const constant = (name, v) => { if (!(v >= 0 && v < 65536)) throw Error(`${name} = ${v}`); lines.push(`${v.toString(16).toUpperCase()} CONSTANT ${name}`); };
const table = (name, list) => { lines.push('CODE ' + name); for (let i = 0; i < list.length; i += 24) lines.push('  .byte ' + list.slice(i, i + 24).join(' ')); lines.push('END-CODE'); };
const must = (ok, what) => { if (!ok) throw Error(what); }, equal = (a, b, what) => must(JSON.stringify(a) === JSON.stringify(b), what + ' differ');
const look = n => { must(looks[n] !== undefined, 'no look ' + n); return looks[n]; };
const golden = n => looks[n] ?? look('sBlock');                 // as lookOf of gen.js, until the art has the City of Gold's walls here
const thing = (object, x = 8, y = 8) => { const t = things.find(t => t.object === object && t.dx === (x & 15) && t.dy === (y & 15)); must(t, `no thing ${object} ${x},${y}`); return t.id; };

for (const n of ['brick', 'border', 'block', 'pushBlock', 'lava', 'lavaTop', 'lavaSpurt', 'solidLava']) constant('K_' + n, KIND[n]);
for (const n of ['sTemple', 'sTempleGold', 'sTempleGoldBig', 'sBlock', 'sLava', 'sLavaTop']) constant('L_' + n, look(n));
for (const n of ['sGTemple', 'sGoldBlock']) constant('L_' + n, golden(n));
const T = [n => look('sTemple' + n), n => golden('sGTemple' + n)];
table('TEMPLE_UP', T.flatMap(f => ['', 2, 4, 8, 3, 7, 5, 6].map(n => f('Up' + n))));   // 1 none below, 2 none right, 4 none left
table('TEMPLE_DOWN', T.map(f => f('Down'))); table('COVER_TEMPLE', [0, 1].map(n => look(`bgCaveTop4_${n}_0`)));
table('CAVE', [0, 1].flatMap(r => [0, 1].map(c => look(`bgTemple_${c}_${r}`))));
table('SPECK', [0, 2].flatMap(s => [0, 1].flatMap(r => [0, 1].map(c => look(`bgExtras_${s + c}_${r}`)))));

// ---- odds, as in gen-areas-tables.js
const odds = [], chance = (name, n, k = 1) => { constant(name, odds.length); odds.push(Math.ceil(k * 65536 / n)); };
const line = (name, script, l) => { const [a, b, op, v] = O[script][l][0]; must(op === '==' && v === a, `${script}:${l}`); chance(name, b - a + 1); };
equal(O.oTemple[7], [[1, 100]], 'gold in walls'); chance('GOLD', 100, 19); chance('GOLDBIG', 100, 29);
[14, 15, 16, 17].forEach((l, i) => line('O_gem' + i, 'oTemple', l));
const R = 'scrRoomGen5', W = 'scrSetupWalls';
for (const l of [142, 148, 150, 179, 180, 181, 182, 183, 184, 185]) line('O_' + l, R, l);
for (const l of [250, 251, 413, 466]) line('O_W' + l, W, l);
equal(O[W][215], O[W][250], 'plants'); equal(O[W][216], O[W][251], 'plants');
equal(O.scrInitLevel[237] ?? O.scrInitLevel[233], [[0, 1], [1, 42], [1, 33]], 'the specks'); equal(O.oOlmec[18], [[0, 1]], 'Olmec');
table('ODDS_LOW', odds.map(o => o & 255)); table('ODDS_HIGH', odds.map(o => o >> 8));
table('GEMS', ['oSapphireBig', 'oEmeraldBig', 'oRubyBig'].map(o => thing(o)));
table('PRIZES_T', [thing('oChest'), thing('oGoldBars'), thing('oEmeraldBig', 8, 12), thing('oSapphireBig', 8, 12), thing('oRubyBig', 8, 12), thing('oCrate')]);
for (const t of things) constant('T_' + t.name, t.id);

// ---- the room file, in its order: runs of col, row, step right, step down, count; 0 ends them
const cells = o => room.filter(q => q[2] === o).map(([x, y]) => [x / 16, y / 16]);
const runs = (name, list) => {
  const l = [];
  for (let i = 0; i < list.length;) {
    const [c, r] = list[i], [dc, dr] = i + 1 < list.length ? [list[i + 1][0] - c, list[i + 1][1] - r] : [0, 0];
    let n = 1;
    while (i + n < list.length && list[i + n][0] === c + n * dc && list[i + n][1] === r + n * dr) n++;
    l.push(c, r, dc & 255, dr & 255, n);
    i += n;
  }
  table(name, [...l, 0, 0, 0, 0, 0]);
};
runs('STONES_AT', cells('oTemple')); runs('LAVAS_AT', cells('oLava')); runs('DEEP_AT', cells('oLavaSolid'));
const doors = cells('oEntrance'), lava = cells('oLava').map(([, r]) => r); must(doors.length === 2, 'two doors');
table('DOORS', doors.flatMap(([c, r], i) => [c, r, KIND[i ? 'lastDoor' : 'entrance'], look('sEntrance')]));
constant('LAVAROW', Math.min(...lava)); constant('LAVAEND', Math.max(...lava) + 1);
const actors = room.filter(([, , o]) => /^o(Olmec|\w+Worship)$/.test(o));
const maxThings = (0x737c - 0x7220) / 4 - 1;                   // leave the zero record before lower LOOK
must(actors.length <= maxThings, 'too many fixed Olmec actors');
constant('MAXTHINGS', maxThings);
table('ACTORS', actors.flatMap(([x, y, o]) => [thing(o, x, y), x >> 4, y >> 4, 0])); constant('ACTORBYTES', 4 * actors.length); constant('OLMECEXTRA', 4 * actors.findIndex(q => q[2] === 'oOlmec') + 3);
const at = cells('oRoom');
table('ROOMS_AT', at.flat()); constant('ROOMCOUNT', at.length); constant('AIRROWS', 480 / 16);
// what gen-olmec.fth does not ask, as it is so: the file's cells are all different, no room covers one, no lava is below a wall
const used = new Set(), put = (c, r, what) => { must(!used.has(c + ',' + r), `two things at ${c},${r}: ${what}`); used.add(c + ',' + r); };
for (const o of ['oEntrance', 'oTemple', 'oLava', 'oLavaSolid']) for (const [c, r] of cells(o)) put(c, r, o);
for (const [c, r] of at) for (let i = 0; i < 80; i++) put(c + i % 10, r + (i / 10 | 0), 'room');
for (const [c, r] of cells('oLava')) must(r > Math.max(...at.map(q => q[1])) + 9, 'lava near a room');

must(![...used].some(c => c.endsWith(',45')), 'row 45 is not empty');   // where BANKNOW lies

// ---- templates: a byte for each run of equal cells, its cell in bits 0-2, how many more in bits 3-7
const code = c => { const i = '012T6'.indexOf(c); must(i >= 0, 'no code for ' + c); return i; };
const all = [];
for (const [set, l] of [['air', 51], ['ground', 63]]) {
  equal(O[R][l], [[1, 6]], 'the rooms'); constant('T_' + set, all.length / 80);
  for (let i = 1; i <= 6; i++) { must(rooms[set][i].length === 1 && rooms[set][i][0].length === 80, set + i); all.push(...[...rooms[set][i][0]].map(code)); }
}
const pack = t => { const l = []; for (let i = 0; i < t.length;) { let n = 1; while (n < 32 && t[i + n] === t[i]) n++; l.push(t[i] | n - 1 << 3); i += n; } return l; };
for (let i = 0; i < all.length / 80; i++) table('ROOM' + i, pack(all.slice(80 * i, 80 * i + 80)));
table('ROOMLOW', [...Array(12).keys()].map(i => '<ROOM' + i)); table('ROOMHIGH', [...Array(12).keys()].map(i => '>ROOM' + i));
equal(O[R][108], [[1, 8]], 'the patches');
table('PATCH', [...Array(8).keys()].flatMap(i => { const p = patches[6][i + 1] ?? '0'.repeat(15); must(!p.includes('6'), 'a patch in a patch'); return [...p].map(code); }));   // O1
lines.push('DECIMAL');
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log(`${out}: ${odds.length} odds`);
