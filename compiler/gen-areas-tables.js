#!/usr/bin/env node
'use strict';
// node compiler/gen-areas-tables.js build/orig build/art AREA out.fth
// The tables of the NES generator for levels 5-16 (forth/forth/gen-areas.fth and gen-AREA.fth), out of the
// original's decoded files and the art's numbers. Like gen-tables.js: constants, and CODE words of bytes only.
const fs = require('fs'), path = require('path');
const { loadData } = require('../reference/gen');
const { KIND } = require('./kinds'), { things } = require('./things');
const [orig, art, AREA, out] = process.argv.slice(2);
const looks = JSON.parse(fs.readFileSync(path.join(art, AREA, 'looks.json'))), data = loadData(orig, looks), lines = [];
const constant = (name, value) => { if (!(value >= 0 && value < 65536)) throw Error(`${name} = ${value}`); lines.push(`${value.toString(16).toUpperCase()} CONSTANT ${name}`); };
const bytes = list => { const l = []; for (let i = 0; i < list.length; i += 24) l.push('  .byte ' + list.slice(i, i + 24).join(' ')); return l; };
const table = (name, list) => { if (!list.length) throw Error(name + ' is empty'); lines.push(`CODE ${name}`, ...bytes(list), 'END-CODE'); };
const look = name => looks[name] ?? (() => { throw Error('no look ' + name); })();

// ---- what an area needs. softs: in the order of CELL_ORDER in gen.js, the first is the one that is seen.
// solids: name, kind, kind with water behind it. The walls come first, plain, unbreakable, of a shop.
const AREAS = {
  jungle: {
    softs: ['entrance', 'exit', 'ladderTop', 'ladder', 'vine', 'spikes', 'web', 'leaves', 'leavesRight', 'treeBranch', 'water'],
    solids: [['lush', 'brick', 'brickWet'], ['lushB', 'border'], ['lushS', 'shopBrick'], ['temple', 'brick', 'brickWet'], ['templeB', 'border'],
      ['tree', 'tree'], ['grave', 'grave', 'graveWet'], ['spearBottom', 'spearBottom', 'spearBottomWet'], ['spearTop', 'spearTop', 'spearTopWet'],
      ['pushBlock', 'pushBlock'], ['trapBlock', 'trapBlock'], ['sacAltarLeft', 'sacAltarLeft'], ['sacAltarRight', 'sacAltarRight'],
      ['shopSolid', 'shopSolid'], ['shopSmooth', 'shopSmooth'], ['sign', 'sign']],
    looks: `sLush sLushUp sLushUp2 sLushDown sLushSmooth sTemple sTempleDown sEntrance sExit sLadder sLadderTop sVine sVineSource sVineBottom sSpikes sWeb sIceBlock
      sWater sTreeTrunk sTreeTop sTreeTopDead sTreeBranchLeft sTreeBranchRight sTreeBranchDeadL sTreeBranchDeadR sLeaves sLeavesRight sLeavesDead sLeavesDeadR
      sSkullBlock sSpearTrap1 sSpearTrap2 sSpearTrapLit sGraveAsh sSacAltarLeft sSacAltarRight`,
    codes: '0127w,3.vGtrLHs49BT', rare: 'bKkilWQqxICuDpAJ+z568V',
    sets: [['jungle', ['start', 'end', 'landing', 'drop', 'side', 'main', 'shopL', 'shopR', 'lakeBottom', 'lakeTop', 'mouth']],
      ['market', ['start', 'end', 'landing', 'drop', 'main', 'ankh', 'shopL', 'shopR']]],
    marks: '568V',
    levels: [5, 6, 7, 8], moreBones: [1, 11], extras: ['bgExtras', 'bgExtrasLush'],
  },
}[AREA];

lines.push('\\ Made by compiler/gen-areas-tables.js. Do not edit.', 'HEX');
for (const t of things) constant('T_' + t.name, t.id);
// ---- while a level is made its cells have numbers of their own: softs from 1, solids from 128
const { softs, solids } = AREAS;
softs.forEach((n, i) => constant('Q_' + n, i + 1));
solids.forEach(([n], i) => constant('Q_' + n, 128 + i));
if (softs.length > 14) throw Error('a class has 4 bits');
const dry = Array(128 + solids.length).fill(0), wet = dry.slice(), rank = [0];
const kind = n => KIND[n] ?? (() => { throw Error('no kind ' + n); })();
softs.forEach((n, i) => { dry[i + 1] = wet[i + 1] = kind(n); rank.push(n === 'leavesRight' ? rank[i] : i + 1); });
wet[softs.indexOf('web') + 1] = kind('water');               // gone after its first step
solids.forEach(([, d, w], i) => { dry[128 + i] = kind(d); wet[128 + i] = kind(w ?? d); });
table('DRY', dry); table('WET', wet); table('RANK', rank);
constant('K_water', KIND.water); constant('K_border', KIND.border); constant('K_waterTop', KIND.waterTop); constant('WETKINDS', KIND.spearTopWet - KIND.water + 1);
['water', 'waterTop', 'brickWet', 'graveWet', 'spearBottomWet', 'spearTopWet'].forEach((n, i) => { if (KIND[n] !== KIND.water + i) throw Error('the wet kinds are not in a row'); });

for (const s of AREAS.looks.trim().split(/\s+/)) constant('L_' + s, look(s));
constant('L_sPushBlock', look(data.objects.oPushBlock[0]));
table('SHOPSIGN', ['General', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing', 'Craps', 'Kissing'].map(s => look('sSign' + s)));
table('WALL_LOOK', ['sLush', 'sLushGold', 'sLushGoldBig', 'sTemple', 'sTempleGold', 'sTempleGoldBig'].map(look));
table('TEMPLE_UP', [['', 2], [4, 8], [3, 7], [5, 6]].flat().map(n => look('sTempleUp' + n)));      // 1 none below, 2 none right, 4 none left
table('GRAVE_LOOK', [2, 3, 4, 5, 6].map(n => look('sGrave' + n)));
table('WATER_LOOK', ['', 'Top', 'Bottom', 'Bottom2', 'Bottom3', 'Bottom4', 'BottomTall1', 'BottomTall2'].map(n => look('sWater' + n)));
table('COVER_LUSH', [0, 1, 2, 3, 4].map(n => look(`bgCaveTop2_${n}_0`)));
table('COVER_TEMPLE', [0, 1].map(n => look(`bgCaveTop4_${n}_0`)));
table('CAVE', [...Array(16).keys()].map(i => look(`bgCave_${i & 3}_${i >> 2}`)));

// ---- pictures behind everything: width, height, how near (0 far), looks. A nearer one covers another.
const pics = [], near = Array(256).fill(0), backs = new Set();
const picture = (name, bg, sx, w, h, depth) => {
  constant(name, pics.length); pics.push(w, h, depth);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) pics.push(look(`${bg}_${sx + c}_${r}`));
};
for (let i = 0; i < 16; i++) backs.add(look(`bgCave_${i & 3}_${i >> 2}`));
AREAS.extras.forEach((bg, i) => [0, 2].forEach(sx => { constant('SPECK' + (2 * i + sx / 2), pics.length); pics.push(2, 2, 0); for (const n of ['0_0', '1_0', '0_1', '1_1']) { const [c, r] = n.split('_').map(Number), l = look(`${bg}_${sx + c}_${r}`); pics.push(l); backs.add(l); } }));
if (pics.length !== 28) throw Error('specks are 7 bytes each');
const layer = (depth, names) => names.forEach(n => { const l = look(n); if (backs.has(l)) throw Error(`${n} looks like the wall behind it`); near[l] = depth; });
picture('P_KALI', 'bgKaliBody', 0, 4, 4, 1);                   // two of its cells look like the wall: it is drawn again after the specks
Object.keys(looks).filter(n => /^bgKaliBody_\d/.test(n) && !backs.has(looks[n])).forEach(n => { near[looks[n]] = 1; });
picture('P_TREES', 'bgTrees', 0, 1, 3, 2); layer(2, ['bgTrees_0_0', 'bgTrees_0_1', 'bgTrees_0_2']);
picture('P_DICE', 'bgDiceSign', 0, 3, 2, 3); for (const h of [0, 1, 2]) picture('P_WANTED' + h, 'bgWanted', 2 * h, 2, 2, 3);
if (AREAS) { layer(3, Object.keys(looks).filter(n => /^bg(DiceSign|Wanted)_[0-5]_[01]$/.test(n))); layer(4, [0, 1, 2, 3, 4].map(n => `bgCaveTop2_${n}_0`).concat('bgCaveTop4_0_0', 'bgCaveTop4_1_0')); }
if (pics.length > 255) throw Error(pics.length + ' bytes of pictures');
table('PICS', pics); table('NEARER', near);

// ---- odds: won when the random word is below k * 65536 / n, rounded up
const odds = [];
const chance = (name, n, k = 1) => { constant(name, odds.length); odds.push(Math.ceil(k * 65536 / n)); };
// a test in a line of the GML, which must be won by the low results
const line = (name, script, l, vars = {}, i = 0) => {
  const [a, b, op, value] = data.odds[script][l][i].map(v => typeof v === 'string' && v in vars ? vars[v] : v);
  const k = op === '==' && value === a ? 1 : op === '<=' ? value - a + 1 : op === '<' ? value - a : NaN;
  if (!(k > 0 && k <= b - a + 1)) throw Error(`${script}:${l}: ${[a, op, value]}`);
  chance(name, b - a + 1, k);
};
const range = (name, script, l, i = 0) => { const [a, b, op] = data.odds[script][l][i]; if (op || !(b >= a)) throw Error(`${script}:${l} is a test`); constant(name + 'A', a); constant(name + 'Z', b); };
const equal = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(what + ' differ'); };
for (const n of [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 20, 25, 40, 50, 60, 80, 100]) chance('IN' + n, n);
const walls = [['oLush', 13, 7], ['oTemple', 14, 7]], wallOdds = [];
equal(data.odds.oLush[7], data.odds.oTemple[7], 'gold in walls'); equal(data.odds.oLush[7], [[1, 100]], 'gold in walls');
chance('GOLD', 100, 19); chance('GOLDBIG', 100, 29);
for (const [o, first] of walls) { wallOdds.push(odds.length, 0, 0); for (let i = 0; i < 4; i++) line(`O_${o}${i}`, o, first + i); }
table('WALL_ODDS', wallOdds);
for (const [name, f] of [['BONES_ALCOVE', l => 40 - 2 * l], ['BONES_TUNNEL', l => 80 - l], ['BONES_OPEN', l => 140 - 2 * l]]) {
  constant(name, odds.length | 128);                             // bit 7: add BOFF
  for (const more of AREAS.moreBones) for (const l of AREAS.levels) chance(`${name}_${l}_${more}`, f(l), more);
}
chance('DARKNESS', data.probs.probDarkLevel);
if (AREA === 'jungle') {
  const J = 'scrRoomGen2', M = 'scrRoomGenMarket', E = 'scrEntityGen', W = 'scrSetupWalls', I = 'scrInitLevel';
  chance('LAKES', data.probs.probLake); chance('CEMETERIES', data.probs.probCemetary);
  for (const l of [54, 55, 67, 68, 69, 145, 231, 232, 88, 92, 121, 164, 179, 192, 207, 209, 224, 417, 492]) range('J' + l, J, l);
  for (const l of [79, 81, 130, 341, 388]) line('O_J' + l, J, l);
  for (const l of [54, 55, 67, 68, 79, 97, 123, 149, 150]) range('M' + l, M, l);
  for (const [j, m, name] of [[331, 249, 'O_two'], [346, 259, 'O_three'], [351, 266, 'O_seven'], [518, 401, 'O_right'], [524, 407, 'O_left']]) { equal(data.odds[J][j], data.odds[M][m], name); line(name, J, j); }
  // the marks of patches: 5 has one roll for a rare set, and then one in either set
  for (const [j, m] of [[259, 177], [267, 185], [268, 186], [280, 198], [291, 209], [417, 312], [505, 388]]) equal(data.odds[J][j], data.odds[M][m], `lines ${j} and ${m}`);
  line('O_rare5', J, 267); range('RARE5', J, 267, 1); range('MARK5', J, 268); range('MARK8', J, 259); range('MARK6', J, 280); range('MARKV', J, 291);
  equal(data.odds[J][505], [[0, 'm', '>', 2]], 'the trunk'); constant('TRUNK', data.odds[J][505][0][3] + 1);
  for (const l of [184, 188, 198, 199, 200, 201, 210, 235, 239, 271, 282, 283, 290, 291, 292, 294, 295, 323, 330]) line('O_E' + l, E, l);
  line('O_E272', E, 272, { n: 80 }); line('O_E272C', E, 272, { n: 60 }); line('O_E289', E, 289, { n: 1 });
  for (const l of [87, 88, 100, 101, 250, 251, 378]) line('O_W' + l, W, l);
  equal(data.odds[W][386], [[1, 4]], 'the floor of the water');
  for (const l of [189, 190, 232]) line('O_I' + l, I, l);
  constant('SPECKODDS', odds.length - 1);
  equal(data.odds[I][233], [[0, 1], [1, 42], [1, 33]], 'the specks');
  for (const [o, l] of [['oZombie', 20], ['oFrog', 22], ['oFireFrog', 22], ['oMonkey', 20]]) equal(data.odds[o][l], [[0, 1]], o);
  line('O_piranha', 'oPiranha', 15); equal(data.odds.oGrave[5], [[1, 5]], 'graves');
  constant('MARKETCHANCE', data.marketChance);
  table('MARKETWAY', [0, 1, 2, 3].flatMap(y => data.market.map(column => column[y])));
}
if (odds.length > 127) throw Error(odds.length + ' odds');
table('ODDS_LOW', odds.map(o => o & 255)); table('ODDS_HIGH', odds.map(o => o >> 8));

const objects = [...new Set(things.map(t => t.object))];
table('SAME_AS', things.map(t => objects.indexOf(t.object)));
table('TREASURE', things.map(t => t.category === 'treasure' ? 1 : 0));

// ---- templates: a byte is a code (5 bits) and how often it follows, less 1. Code 31: the next byte is the code.
const CODES = AREAS.codes + AREAS.rare, code = c => { const i = CODES.indexOf(c); if (i < 0) throw Error('no code for ' + c); return i; };
[...CODES].forEach((c, i) => constant('C_' + ({ '.': 'wall', '+': 'ice', ',': 'pool' }[c] ?? (/[a-z]/.test(c) ? c + '_' : c)), i));
constant('FAST', AREAS.codes.length);
const pack = t => { const l = []; for (let i = 0; i < 80;) { let n = 1; while (n < 8 && i + n < 80 && t[i + n] === t[i]) n++; const c = code(t[i]); l.push(Math.min(c, 31) | n - 1 << 5, ...c > 30 ? [c] : []); i += n; } return l; };
const low = [], hi = [], body = [], bases = [];
let packed = 0;
for (const [area, sets] of AREAS.sets) for (const set of sets) {
  constant(`S_${area === AREA ? '' : area + '_'}${set}`, bases.length);
  const list = data.areas[area].rooms[set], first = list.findIndex(Boolean);
  bases.push(low.length - first & 255);
  list.forEach((versions, n) => {
    const label = 't' + low.length;
    low.push('<' + label);
    hi.push(versions.length > 1 ? `>${label}-$2000` : '>' + label);
    versions.forEach((v, i) => { const p = pack(v); packed += p.length; body.push(...bytes(p).map((l, j) => i + j ? l : `${label}: ${l.trim()}`)); });
  });
}
lines.push('CODE ROOMS', ...bytes(low), ...bytes(hi), ...body, 'END-CODE');
constant('ROOMSHIGH', low.length); table('SETBASE', bases);
// Patches: raw. FROM: where the first of a mark is, in cells; the numbers of the rare ones for 5 follow the common ones.
const cells = [], fromLow = [], fromHigh = [], seen = new Map(), rows = [];
for (const [area] of AREAS.sets) for (const m of AREAS.marks) {
  const list = Object.values(data.areas[area].patches[m]), flat = list.flatMap(p => [...p].map(code)), key = flat.join();
  if (!seen.has(key)) { seen.set(key, cells.length); cells.push(...flat); }
  fromLow.push(`<PATCHES+${seen.get(key)}`); fromHigh.push(`>PATCHES+${seen.get(key)}`);
  if (area === AREA) rows.push(list[0].length);
}
if (rows.slice(0, 3).some(n => n !== 15)) throw Error('patches of 5x3 expected');
constant('PATCHKINDS', AREAS.marks.length);
table('PATCHES', cells); table('PATCH_SIZE', rows); table('PATCH_LOW', fromLow); table('PATCH_HIGH', fromHigh);
lines.push('DECIMAL');
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log(`${out}: ${low.length} templates, ${packed} bytes packed; ${cells.length} bytes of patches; ${odds.length} odds`);
