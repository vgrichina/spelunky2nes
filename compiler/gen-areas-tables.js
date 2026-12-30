#!/usr/bin/env node
'use strict';
// node compiler/gen-areas-tables.js build/orig build/art AREA|way|plan out.fth
// The tables of the NES generator for levels 5-16 (forth/forth/gen-areas.fth and gen-AREA.fth), out of the
// original's decoded files and the art's numbers. Like gen-tables.js: constants, and CODE words of bytes only.
const fs = require('fs'), path = require('path');
const { loadData } = require('../reference/gen');
const { KIND } = require('./kinds'), { things } = require('./things');
const [orig, art, PART, out] = process.argv.slice(2), WAY = PART === 'way', PLAN = PART === 'plan', AREA = WAY || PLAN ? 'jungle' : PART;   // way, plan: banks 32 and 34, for all areas
const looksOf = area => JSON.parse(fs.readFileSync(path.join(art, area, 'looks.json'))), looks = looksOf(AREA), data = loadData(orig, looks), lines = [];
const constant = (name, value) => { if (!(value >= 0 && value < 65536)) throw Error(`${name} = ${value}`); lines.push(`${value.toString(16).toUpperCase()} CONSTANT ${name}`); };
const bytes = list => { const l = []; for (let i = 0; i < list.length; i += 24) l.push('  .byte ' + list.slice(i, i + 24).join(' ')); return l; };
const table = (name, list) => { if (!list.length) throw Error(name + ' is empty'); lines.push(`CODE ${name}`, ...bytes(list), 'END-CODE'); };
const look = name => looks[name] ?? (() => { throw Error('no look ' + name); })();

// ---- what an area needs. softs: in the order of CELL_ORDER in gen.js, the first is the one that is seen.
// solids: name, kind, kind with water behind it. The walls come first, plain, unbreakable, of a shop.
// walls: object, its look, first line of its odds. codes: letters of the templates, those that FILL jumps on first.
// sets: templates; map: other letters that a set has for the same thing. names: letters whose C_ is called otherwise.
const ALL = {
  jungle: {
    softs: ['entrance', 'exit', 'ladderTop', 'ladder', 'vine', 'spikes', 'web', 'leaves', 'leavesRight', 'treeBranch', 'water'],
    solids: [['lush', 'brick', 'brickWet'], ['lushB', 'border'], ['lushS', 'shopBrick'], ['temple', 'brick', 'brickWet'], ['templeB', 'border'],
      ['tree', 'tree'], ['grave', 'grave', 'graveWet'], ['spearBottom', 'spearBottom', 'spearBottomWet'], ['spearTop', 'spearTop', 'spearTopWet'],
      ['pushBlock', 'pushBlock'], ['trapBlock', 'trapBlock'], ['sacAltarLeft', 'sacAltarLeft'], ['sacAltarRight', 'sacAltarRight'],
      ['shopSolid', 'shopSolid'], ['shopSmooth', 'shopSmooth'], ['sign', 'sign']],
    looks: `sLush sLushUp sLushUp2 sLushDown sLushSmooth sTemple sTempleDown sEntrance sExit sLadder sLadderTop sVine sVineSource sVineBottom sSpikes sWeb sIceBlock
      sWater sTreeTrunk sTreeTop sTreeTopDead sTreeBranchLeft sTreeBranchRight sTreeBranchDeadL sTreeBranchDeadR sLeaves sLeavesRight sLeavesDead sLeavesDeadR
      sSkullBlock sSpearTrap1 sSpearTrap2 sSpearTrapLit sGraveAsh sSacAltarLeft sSacAltarRight`,
    codes: '0127w,3.vGtrLHs49BTb', rare: 'KkilWQqxICuDpAJ+z', names: { '.': 'wall', '+': 'ice', ',': 'pool' },
    sets: [['jungle', ['start', 'end', 'landing', 'drop', 'side', 'main', 'shopL', 'shopR', 'lakeBottom', 'lakeTop', 'mouth']],
      ['market', ['start', 'end', 'landing', 'drop', 'main', 'ankh', 'shopL', 'shopR']]],
    marks: '568V', walls: [['oLush', 'sLush', 13], ['oTemple', 'sTemple', 14]],
    levels: [5, 6, 7, 8], moreBones: [1, 11], extras: ['bgExtras', 'bgExtrasLush'],
    covers: ['bgCaveTop2', 'bgCaveTop4'], pictures: [['P_TREES', 'bgTrees', 0, 1, 3, 2]],
  },
  ice: {
    softs: ['entrance', 'exit', 'spikes', 'springTrap', 'barrierEmitter', 'barrier', 'iceBottom'],
    solids: [['dark', 'brick'], ['darkB', 'border'], ['darkS', 'shopBrick'], ['ice', 'ice'], ['thinIce', 'thinIce'], ['darkFall', 'darkFall'],
      ['ship', 'brick'], ['moai', 'border'], ['moaiInside', 'moaiInside'], ['moaiIce', 'moaiIce'], ['moaiExit', 'moaiExit'],
      ['pushBlock', 'pushBlock'], ['sacAltarLeft', 'sacAltarLeft'], ['sacAltarRight', 'sacAltarRight'],
      ['shopSolid', 'shopSolid'], ['shopSmooth', 'shopSmooth'], ['sign', 'sign']],
    looks: `sDark sDarkUp sDarkUp2 sDarkDown sDarkSmooth sDarkFall sIce sIceBlock sFrozenIce sIceBottom2 sThinIce1 sEntrance sExit sSpikes sWeb sSpringTrap
      sAlienTop sAlienFloor sAlienFront sAlienFront2 sAlienFront3 sMoai2 sBarrierEmitter sBarrier_0_0 sBarrier_0_1 sBarrier_0_2 sSacAltarLeft sSacAltarRight`,
    codes: '012jif.:cm7r49ABb', rare: 'WkK$Q+qu!lIxDEGCtXTMYy', names: { '.': 'wall', '+': 'ice', ':': 'floor', '$': 'i_', '!': 'D', i: 'icy', D: 'front3' },
    sets: [['ice', ['start', 'end', 'side', 'main', 'shopL', 'shopR', 'moai', 'bow', 'hull', 'stern', 'rest']],
      ['yeti', ['start', 'end', 'side', 'main', 'landing', 'shopL', 'shopR', 'rest'], { b: ':', d: 'u', D: '!', t: 'c', s: '7', 7: 'r' }]],
    marks: '568F', walls: [['oDark', 'sDark', 13]],
    levels: [9, 10, 11, 12], moreBones: [1], extras: ['bgExtras', 'bgExtrasIce'],
    covers: ['bgCaveTop3'], pictures: [['P_SHIPA', 'bgAlienShip', 0, 2, 4, 2], ['P_SHIPB', 'bgAlienShip', 2, 2, 4, 2], ['P_SHIP2', 'bgAlienShip2', 0, 2, 3, 2]],
  },
  temple: {
    softs: ['entrance', 'exit', 'ladderTop', 'ladder', 'spikes', 'web', 'leaves', 'leavesRight', 'treeBranch', 'lava', 'goldDoor', 'stoneDoor', 'stoneDoorLow'],
    solids: [['temple', 'brick'], ['templeB', 'border'], ['templeS', 'shopBrick'], ['ruby', 'rubyBrick'], ['rubyB', 'rubyBrick'], ['lush', 'brick'], ['lushB', 'border'],
      ['block', 'block'], ['blockB', 'border'], ['tree', 'tree'], ['pushBlock', 'pushBlock'], ['arrowLeft', 'arrowLeft'], ['arrowRight', 'arrowRight'],
      ['spearBottom', 'spearBottom'], ['spearTop', 'spearTop'], ['trapBlock', 'trapBlock'], ['ceilingTrap', 'ceilingTrap'], ['smashTrap', 'smashTrap'],
      ['xoc', 'xoc'], ['xocDiamond', 'xocDiamond'], ['xocSapphire', 'xocSapphire'], ['xocEmerald', 'xocEmerald'], ['xocRuby', 'xocRuby'],
      ['sacAltarLeft', 'sacAltarLeft'], ['sacAltarRight', 'sacAltarRight'], ['shopSolid', 'shopSolid'], ['sign', 'sign']],
    looks: `sTemple sGTemple sGoldBlock sGoldDoor sLushUp sLushUp2 sLushDown sEntrance sExit sLadder sLadderTop sSpikes sWeb sIceBlock sLava
      sTreeTrunk sTreeTop sTreeTopDead sTreeBranchLeft sTreeBranchRight sTreeBranchDeadL sTreeBranchDeadR sLeaves sLeavesRight sLeavesDead sLeavesDeadR
      sSkullBlock sSpearTrap1 sSpearTrap2 sSpearTrapLit sSmashTrap sSmashTrapLit sArrowTrapLeft sArrowTrapRight sArrowTrapLeftLit sArrowTrapRightLit sSacAltarLeft sSacAltarRight`,
    codes: '0123RLP749.bwdTB', rare: 'KkiWQq+upAlctxXI;CD?', marks: '568r',
    names: { '.': 'wall', '+': 'ice', ';': 'both', '?': 'lord', D: 'door', A: 'D' },
    sets: [['temple', ['start', 'end', 'side', 'main', 'landing', 'drop', 'shopL', 'shopR', 'xoc', 'pitTop', 'pit', 'pitEnd']]],
    walls: [['oTemple', 'sTemple', 14], ['oLush', 'sLush', 13]],
    levels: [13, 14, 15], moreBones: [1], extras: ['bgExtras', 'bgExtrasTemple'], cave: ['bgTemple', 1],
    covers: ['bgCaveTop2', 'bgCaveTop4'], pictures: [['P_STATUES', 'bgStatues', 0, 1, 3, 2]],
  },
};
const AREAS = ALL[AREA];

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
if (softs.includes('web')) wet[softs.indexOf('web') + 1] = kind(softs.includes('lava') ? 'lava' : 'water');   // gone after its first step
const LAVA = softs.includes('lava');                            // it takes the place of the water
if (LAVA) constant('Q_water', softs.indexOf('lava') + 1);
for (const n of ['web', 'water', 'stoneDoor', 'stoneDoorLow', 'rubyB', 'grave']) if (!lines.some(l => l.endsWith(' Q_' + n))) constant('Q_' + n, 0x7F);
solids.forEach(([, d, w], i) => { dry[128 + i] = kind(d); wet[128 + i] = kind(w ?? d); });
table('DRY', dry); table('WET', wet); table('RANK', rank);
constant('K_border', KIND.border); constant('K_lavaSpurt', KIND.lavaSpurt); constant('SPURT', LAVA ? 1 : 0);   // the mark of a surface that throws up magma
constant('K_water', LAVA ? KIND.lava : KIND.water); constant('K_waterTop', LAVA ? KIND.lavaTop : KIND.waterTop); constant('WETKINDS', LAVA ? KIND.lavaSpurt - KIND.lava + 1 : KIND.spearTopWet - KIND.water + 1);
if (KIND.lavaTop !== KIND.lava + 1 || KIND.lavaSpurt !== KIND.lava + 2) throw Error('the kinds of lava are not in a row');
['water', 'waterTop', 'brickWet', 'graveWet', 'spearBottomWet', 'spearTopWet'].forEach((n, i) => { if (KIND[n] !== KIND.water + i) throw Error('the wet kinds are not in a row'); });

for (const s of AREAS.looks.trim().split(/\s+/)) constant('L_' + s, look(s));
constant('L_sPushBlock', look(data.objects.oPushBlock[0]));
table('SHOPSIGN', ['General', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing', 'Craps', 'Kissing'].map(s => look('sSign' + s)));
table('WALL_LOOK', AREAS.walls.flatMap(([, s]) => [s, s + 'Gold', s + 'GoldBig'].map(look)));
// what is a wall of the same sort: so many numbers from Q_lush, Q_temple
constant('LUSHES', solids.filter(([n]) => n.startsWith('lush')).length); constant('STONES', solids.filter(([n]) => /^(temple|ruby)/.test(n)).length);
if (AREA === 'jungle' || AREA === 'temple') {
  const T = AREA === 'temple' ? ['sTemple', 'sGTemple'] : ['sTemple', 'sTemple'];   // the second for the City of Gold
  table('TEMPLE_UP', T.flatMap(t => [['', 2], [4, 8], [3, 7], [5, 6]].flat().map(n => look(t + 'Up' + n))));      // 1 none below, 2 none right, 4 none left
  table('TEMPLE_DOWN', T.map(t => look(t + 'Down')));
  table('COVER_LUSH', [0, 1, 2, 3, 4].map(n => look(`bgCaveTop2_${n}_0`)));
  table('COVER_TEMPLE', [0, 1].map(n => look(`bgCaveTop4_${n}_0`)));
}
if (AREA === 'jungle') {
  table('GRAVE_LOOK', [2, 3, 4, 5, 6].map(n => look('sGrave' + n)));
  table('WATER_LOOK', ['', 'Top', 'Bottom', 'Bottom2', 'Bottom3', 'Bottom4', 'BottomTall1', 'BottomTall2'].map(n => look('sWater' + n)));
} else table('WATER_LOOK', LAVA ? ['sLava', 'sLavaTop'].map(look) : Array(8).fill(0));
if (AREA === 'ice') {
  table('ICE_LOOK', ['', 'Up', 'Down', 'Up2', 'Left', 'UL', 'DL', 'UDL', 'Right', 'UR', 'DR', 'UDR', 'LR', 'ULR', 'DLR', 'Block'].map(n => look('sIce' + n)));   // 1 none above, 2 below, 4 left, 8 right
  table('COVER_DARK', [0, 1].map(n => look(`bgCaveTop3_${n}_0`)));
  table('MOAI_NUMBER', ['moai', 'moaiInside', 'moai', 'moai', 'moaiIce', 'moai', 'moai', 'moaiExit', 'moai'].map(n => 'Q_' + n));
  table('MOAI_LOOK', [1, 2, 3].flatMap(v => [`sMoai_0_${v}`, `sMoaiInside_0_${v - 1}`, `sMoai3_0_${v}`]).map(look));
  constant('L_moaiLeft', look('sMoai_0_0')); constant('L_moaiRight', look('sMoai3_0_0'));
}
// the wall behind everything; bank 32 has that of all areas, 16 each
const caveOf = (area, bg, n) => [...Array(16).keys()].map(i => looksOf(area)[`${bg}_${i & n}_${i >> 2 & n}`] ?? (() => { throw Error('no ' + bg); })());
if (WAY) {
  const walls = [['jungle', 'sLush', 'bgCave', 3], ['ice', 'sDark', 'bgCave', 3], ['temple', 'sTemple', 'bgTemple', 1], ['olmec', 'sTemple', 'bgTemple', 1]];
  table('CAVE', walls.flatMap(([a, , bg, n]) => caveOf(a, bg, n))); table('BORDERLOOK', [...walls.map(([a, s]) => looksOf(a)[s]), looksOf('temple').sGTemple]);
  table('VOIDLOOK', ['sBlackFadeUp', 'sBlack'].map(n => looksOf('ice')[n]));
} else table('CAVE', caveOf(AREA, ...AREAS.cave ?? ['bgCave', 3]));

// ---- pictures behind everything: width, height, how near (0 far), looks. A nearer one covers another.
const pics = [], near = Array(256).fill(0), backs = new Set();
const picture = (name, bg, sx, w, h, depth) => {
  constant(name, pics.length); pics.push(w, h, depth);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) pics.push(look(`${bg}_${sx + c}_${r}`));
};
caveOf(AREA, ...AREAS.cave ?? ['bgCave', 3]).forEach(l => backs.add(l));
AREAS.extras.forEach((bg, i) => [0, 2].forEach(sx => { constant('SPECK' + (2 * i + sx / 2), pics.length); pics.push(2, 2, 0); for (const n of ['0_0', '1_0', '0_1', '1_1']) { const [c, r] = n.split('_').map(Number), l = look(`${bg}_${sx + c}_${r}`); pics.push(l); backs.add(l); } }));
if (pics.length !== 28) throw Error('specks are 7 bytes each');
const layer = (depth, names) => names.forEach(n => { const l = look(n); if (backs.has(l)) throw Error(`${n} looks like the wall behind it`); near[l] = depth; });
picture('P_KALI', 'bgKaliBody', 0, 4, 4, 1);                   // two of its cells look like the wall: it is drawn again after the specks
Object.keys(looks).filter(n => /^bgKaliBody_\d/.test(n) && !backs.has(looks[n])).forEach(n => { near[looks[n]] = 1; });
for (const [name, bg, sx, w, h, depth] of AREAS.pictures) { picture(name, bg, sx, w, h, depth); layer(depth, Array.from({ length: w * h }, (_, i) => `${bg}_${sx + i % w}_${i / w | 0}`)); }
picture('P_DICE', 'bgDiceSign', 0, 3, 2, 3); for (const h of [0, 1, 2]) picture('P_WANTED' + h, 'bgWanted', 2 * h, 2, 2, 3);
layer(3, Object.keys(looks).filter(n => /^bg(DiceSign|Wanted)_[0-5]_[01]$/.test(n))); layer(4, Object.keys(looks).filter(n => AREAS.covers.includes(n.split('_')[0])));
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
const wallOdds = [];
for (const [o] of AREAS.walls) equal(data.odds[o][o === 'oDark' ? 5 : 7], [[1, 100]], 'gold in walls');
chance('GOLD', 100, 19); chance('GOLDBIG', 100, 29);
for (const [o, , first] of AREAS.walls) { wallOdds.push(odds.length, 0, 0); for (let i = 0; i < 4; i++) line(`O_${o}${i}`, o, first + i); }
table('WALL_ODDS', wallOdds);
for (const [name, f] of [['BONES_ALCOVE', l => 40 - 2 * l], ['BONES_TUNNEL', l => 80 - l], ['BONES_OPEN', l => 140 - 2 * l]]) {
  constant(name, odds.length | 128);                             // bit 7: add BOFF
  for (const more of AREAS.moreBones) for (const l of AREAS.levels) chance(`${name}_${l}_${more}`, f(l), more);
}
chance('DARKNESS', data.probs.probDarkLevel);
if (WAY) {
  const L = 'scrLevelGen';
  chance('LAKES', data.probs.probLake); chance('CEMETERIES', data.probs.probCemetary);
  for (const l of [215, 216, 217]) line('O_L' + l, L, l);
  range('L220', L, 220); range('L220B', L, 220, 1); range('L224', L, 224); range('L225', L, 225);
  line('O_L222', L, 222, { 'global.probAlien': data.probs.probAlien }); line('O_L234', L, 234, { 'global.probYetiLair': data.probs.probYetiLair });
  table('MARKETWAY', [0, 1, 2, 3].flatMap(y => data.market.map(column => column[y])));
  chance('PITS', data.probs.probSacPit); equal(data.odds[L][136], [[0, 3]], 'the room of Lady Xoc');
  constant('SPECKODDS', 0);
}
if (PLAN) {
  const J = 'scrRoomGen2', G = 'scrRoomGen3', Y = 'scrRoomGenYeti', T = 'scrRoomGen4', M = 'scrRoomGenMarket';
  constant('SPECKODDS', 0);
  for (const l of [79, 81]) line('O_J' + l, J, l);
  for (const l of [68, 70, 104]) line('O_G' + l, G, l);
  for (const l of [80, 107, 108]) line('O_Y' + l, Y, l);
  line('O_T75', T, 75); equal(data.odds[T][68], [[1, 4, '>', 1]], 'sides of the temple'); chance('O_NOSIDE', 4);
  equal(data.odds[J][130], data.odds[T][105], 'versions'); line('O_version', J, 130);
  // the numbers of the marks: 5 has one roll for a rare set in the jungle, and then one in either set
  line('O_rare5', J, 267);
  const [a, b] = data.odds[J][267][1], [c, d] = data.odds[J][268][0];
  if (c !== 1 || Object.keys(data.areas.jungle.patches[5]).join() !== [...Array(d).keys()].map(i => i + 1).concat([...Array(b - a + 1).keys()].map(i => i + a)).join()) throw Error('the rare patches for 5'); constant('RARE5N', b - a + 1); constant('MARK5N', d);
  const { LINES } = require('../reference/gen-ice');
  for (const [s, area, l] of [[J, 'jungle', { 6: 280, 8: 259, V: 291 }], [M, 'market', { 6: 198, 8: 177, V: 209 }], [G, 'ice', { 5: LINES.ice.ground, 6: LINES.ice.air, 8: LINES.ice.plinth, F: LINES.ice.plates }],
    [Y, 'yeti', { 5: LINES.yeti.ground, 6: LINES.yeti.air, 8: LINES.yeti.plinth }], [T, 'temple', { 5: 240, 6: 254, 8: 233, r: 270 }], ['scrRoomGen5', 'olmec', { 6: 108 }]]) for (const m in l) {
    const [[from, to]] = data.odds[s][l[m]], n = Object.keys(data.areas[area].patches[m]).length;
    if (from !== 1 || to !== n && area !== 'olmec') throw Error(`${area} has ${n} patches for ${m}, ${from}..${to}`);
  }
}
if (AREA === 'jungle' && !WAY && !PLAN) {
  const J = 'scrRoomGen2', M = 'scrRoomGenMarket', E = 'scrEntityGen', W = 'scrSetupWalls', I = 'scrInitLevel';
  range('J492', J, 492); for (const l of [341, 388]) line('O_J' + l, J, l);
  for (const [j, m, name] of [[331, 249, 'O_two'], [346, 259, 'O_three'], [351, 266, 'O_seven'], [518, 401, 'O_right'], [524, 407, 'O_left']]) { equal(data.odds[J][j], data.odds[M][m], name); line(name, J, j); }
  // the marks of patches: 5 has one roll for a rare set, and then one in either set
  for (const [j, m] of [[259, 177], [267, 185], [268, 186], [280, 198], [291, 209], [417, 312], [505, 388]]) equal(data.odds[J][j], data.odds[M][m], `lines ${j} and ${m}`);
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
  range('PRIZE', J, 417);
}
if (AREA === 'ice') {
  const G = 'scrRoomGen3', Y = 'scrRoomGenYeti', E = 'scrEntityGen', W = 'scrSetupWalls', I = 'scrInitLevel', { LINES } = require('../reference/gen-ice');
  for (const l of [421, 453]) line('O_G' + l, G, l);
  line('O_Y317', Y, 317);
  const a = LINES.ice, b = LINES.yeti;
  for (const n of ['two', 'push', 'half', 'prize']) equal(data.odds[G][a[n]], data.odds[Y][b[n]], n);
  for (const n of ['one', 'twoOther']) { equal(data.odds[G][a[n]], data.odds[G][423], n); equal(data.odds[Y][b[n]], data.odds[Y][b.one], n); }
  line('O_other', G, a.one); line('O_yother', Y, b.one); line('O_two', G, a.two); line('O_push', G, a.push); line('O_half', G, a.half);
  range('PRIZE', G, a.prize);
  line('O_frozen', 'oIce', 5); line('O_E358', E, 358, { n: 30 }); line('O_E358Y', E, 358, { n: 90 });
  for (const l of [369, 370]) line('O_E' + l, E, l);
  equal(data.odds.oUFO[29], [[0, 1]], 'ufo');
  for (const l of [125, 170]) line('O_W' + l, W, l);
  line('SPECKODDS', I, 234); equal(data.odds[I][235], [[0, 1], [1, 42], [1, 33]], 'the specks');
  constant('T_shipJetpack', things.find(t => t.object === 'oJetpack' && t.dx === 8 && t.dy === 8).id);
}
if (AREA === 'temple') {
  const T = 'scrRoomGen4', E = 'scrEntityGen', W = 'scrSetupWalls';
  for (const l of [319, 320, 323, 325, 330, 340, 341, 361, 366, 367, 368]) line('O_T' + l, T, l);
  equal(data.odds[T][408], [[1, 1, '==', 1]], 'trap blocks'); range('PRIZE', T, 444);
  equal(data.odds[T][523], [[0, 'm', '>', 2]], 'the trunk'); constant('TRUNK', data.odds[T][523][0][3] + 1); line('O_right', T, 536); line('O_left', T, 542);
  for (const l of [385, 394, 420, 449, 460, 465, 466, 467, 504]) line('O_E' + l, E, l);
  equal(data.odds[E][402], [[1, 'global.goldChance', '==', 1]], 'the golden door'); constant('GOLDCHANCE', data.goldChance);
  for (const l of [87, 88, 100, 101, 250, 251, 413, 466]) line('O_W' + l, W, l);
  for (const [l, m] of [[215, 250], [216, 251], [299, 250], [300, 251]]) equal(data.odds[W][l], data.odds[W][m], 'plants on the temple');
  line('SPECKODDS', 'scrInitLevel', 236); equal(data.odds.scrInitLevel[237], [[0, 1], [1, 42], [1, 33]], 'the specks');
  for (const o of ['oSmashTrap', 'oSmashTrapLit']) equal(data.odds[o][27], [[0, 3]], o);
  // Lady Xoc's blocks, row by row
  const { XOC } = require('../reference/gen-temple');
  table('XOC_NUMBER', [...Array(30).keys()].map(i => 'Q_' + (XOC[[i % 5, i / 5 | 0]] ?? 'xoc')));
  table('XOC_LOOK', [...Array(30).keys()].map(i => look(`bgLadyXoc_${i % 5}_${i / 5 | 0}`)));
}
// ---- blocks too near to an idol, as in gen-tables.js: at the edge of two cells, and in the middle of one
if (!WAY && !PLAN) {
  const [l, t, r, b] = data.sprites[data.objects.oGoldIdol[0]], left = [], wide = [];
  for (const ox of [0, 8]) for (let y = -8; y <= 8; y++) {
    const x = [...Array(17).keys()].map(i => i - 8).filter(c => Math.hypot(Math.max(0, ox + l - c * 16 - 15, c * 16 - ox - r), Math.max(0, 12 + t - y * 16 - 15, y * 16 - 12 - b)) < 64);
    if (x.length) { left.push(-x[0]); wide.push(x.length); }
  }
  constant('IDOL_MIDDLE', left.length / 2); table('IDOLS_LEFT', left); table('IDOLS_WIDE', wide);
}
if (odds.length > 127) throw Error(odds.length + ' odds');
table('ODDS_LOW', odds.map(o => o & 255)); table('ODDS_HIGH', odds.map(o => o >> 8));

const objects = [...new Set(things.map(t => t.object))];
table('SAME_AS', things.map(t => objects.indexOf(t.object)));
table('TREASURE', things.map(t => t.category === 'treasure' ? 1 : 0));

// ---- templates: a byte is a code (5 bits) and how often it follows, less 1. Code 31: the next byte is the code.
// Each area has its own codes; the marks of patches have the same four in all.
const MARKCODE = 56, coder = ({ codes, rare, marks }, map = {}) => c => {
  c = map[c] ?? c;
  const m = marks.indexOf(c), i = (codes + rare).indexOf(c);
  if (m < 0 && !(i >= 0 && i < MARKCODE)) throw Error('no code for ' + c);
  return m < 0 ? i : MARKCODE + m;
};
[...AREAS.codes + AREAS.rare].forEach((c, i) => constant('C_' + (AREAS.names[c] ?? (/[a-z]/.test(c) ? c + '_' : c)), i));
constant('FIRST_RARE', AREAS.codes.length);
if (PLAN) {
  const pack = t => { const l = []; for (let i = 0; i < t.length;) { let n = 1; while (n < 8 && t[i + n] === t[i]) n++; l.push(Math.min(t[i], 31) | n - 1 << 5, ...t[i] > 30 ? [t[i]] : []); i += n; } return l; };
  const once = new Map(), body = [];                           // the same cells are there only once
  let packed = 0;
  const label = texts => {
    const key = texts.join('/');
    if (!once.has(key)) {
      const name = 't' + once.size;
      once.set(key, name);
      texts.forEach((v, i) => { const p = pack(v); packed += p.length; body.push(...bytes(p).map((l, j) => i + j ? l : `${name}: ${l.trim()}`)); });
    }
    return once.get(key);
  };
  const low = [], hi = [], bases = [], sets = {}, count = [], first = [], wide = [], cells = [], patches = [];
  for (const area of Object.values(ALL)) for (const [name, list, map] of area.sets) {
    const code = coder(area, map);
    for (const set of list) {
      const versions = data.areas[name].rooms[set];
      sets[`${name}_${set}`] = bases.length;
      bases.push(low.length - versions.findIndex(Boolean) & 255);
      versions.forEach(v => { const l = label(v.map(t => [...t].map(code))); low.push('<' + l); hi.push(v.length > 1 ? `>${l}-$2000` : '>' + l); });
    }
    for (const m of area.marks) {
      const list = data.areas[name].patches[m] ?? { 1: '0' }, keys = Object.keys(list).map(Number), n = Math.max(...keys.filter(k => k < 100)), length = Object.values(list)[0].length;
      first.push(patches.length); count.push(n); cells.push(length); wide.push(m === 'F' ? 3 : m === 'r' ? 4 : 5);
      for (const i of [...Array(n).keys()].map(i => i + 1).concat(keys.filter(k => k >= 100))) patches.push(label([[...list[i] ?? '0'.repeat(length)].map(code)]));   // O1: Olmec's lacks two
    }
  }
  if (low.length > 255 || patches.length > 255) throw Error(`${low.length} templates, ${patches.length} patches`);
  lines.push('CODE ROOMS', ...bytes(low), ...bytes(hi), ...bytes(patches.map(p => '<' + p)), ...bytes(patches.map(p => '>' + p)), ...body, 'END-CODE');
  constant('ROOMSHIGH', low.length); constant('PATCH_LOW', 2 * low.length); constant('PATCH_HIGH', 2 * low.length + patches.length);
  table('SETBASE', bases); constant('S_side', sets.jungle_side); constant('MARKCODE', MARKCODE);
  table('PATCH_FIRST', first); table('PATCH_COUNT', count); table('PATCH_WIDE', wide); table('PATCH_CELLS', cells);
  // ---- rules: which numbers of a set a line of the GML gives; no line: always `n`
  const J = 'scrRoomGen2', M = 'scrRoomGenMarket', G = 'scrRoomGen3', Y = 'scrRoomGenYeti', T = 'scrRoomGen4', rules = [], names = {};
  const rule = (name, set, script, l) => {
    const [from, to] = script ? data.odds[script][l][0] : [l, l];
    names[name] = rules.length / 3;
    constant('R_' + name, rules.length / 3);
    rules.push(sets[set] ?? (() => { throw Error('no set ' + set); })(), from, script ? to - from + 1 : 0);
  };
  const both = (name, set, script, a, b) => { rule(name, set, script, a); rule(name + '2', set, script, b); };
  both('start', 'jungle_start', J, 54, 55); both('mstart', 'market_start', M, 54, 55); both('istart', 'ice_start', G, 51, 52); both('ystart', 'yeti_start', Y, 54, 55); both('tstart', 'temple_start', T, 51, 52);
  both('end', 'jungle_end', J, 68, 69); both('mend', 'market_end', M, 67, 68); both('iend', 'ice_end', G, 62, 62); both('yend', 'yeti_end', Y, 67, 68); both('tend', 'temple_end', T, 62, 62);
  rule('lakeend', 'jungle_end', J, 67);
  rule('jaltar', 'jungle_side', null, 10); rule('jsideless', 'jungle_side', J, 88); rule('jside', 'jungle_side', J, 92);
  rule('jmain', 'jungle_main', J, 121); rule('jlanding', 'jungle_landing', J, 145); rule('jshopL', 'jungle_shopL', J, 164); rule('jshopR', 'jungle_shopR', J, 179);
  rule('lakeBottom', 'jungle_lakeBottom', J, 192); both('lakeTop', 'jungle_lakeTop', J, 207, 209); rule('mouth', 'jungle_mouth', J, 224); both('jdrop', 'jungle_drop', J, 232, 231);
  rule('mankh', 'market_ankh', null, 0); rule('mshop', 'market_shopL', M, 123); rule('mshopR', 'market_shopR', null, 0);
  rule('mmain', 'market_main', M, 79); rule('mlanding', 'market_landing', M, 97); both('mdrop', 'market_drop', M, 150, 149);
  rule('ialtar', 'ice_side', null, 10); rule('isideless', 'ice_side', G, 77); rule('iside', 'ice_side', G, 81); rule('imain', 'ice_main', G, 106);
  rule('ishopL', 'ice_shopL', G, 126); rule('ishopR', 'ice_shopR', G, 142); rule('moai', 'ice_moai', G, 155); rule('bow', 'ice_bow', G, 163); rule('hull', 'ice_hull', G, 170); rule('stern', 'ice_stern', G, 177); rule('irest', 'ice_rest', G, 184);
  rule('yside', 'yeti_side', Y, 86); rule('ysideless', 'yeti_side', Y, 83); rule('ymain', 'yeti_main', Y, 105); rule('ycalm', 'yeti_main', Y, 110); rule('ylanding', 'yeti_landing', Y, 132);
  rule('yshopL', 'yeti_shopL', Y, 154); rule('yshopR', 'yeti_shopR', Y, 171); both('yrest', 'yeti_rest', Y, 200, 199);
  rule('taltar', 'temple_side', null, 16); rule('tsideless', 'temple_side', T, 82); rule('tside', 'temple_side', T, 86); rule('tcityside', 'temple_side', T, 72);
  rule('tmain', 'temple_main', T, 123); rule('tcitymain', 'temple_main', T, 122); rule('tlanding', 'temple_landing', T, 145); rule('tdrop', 'temple_drop', T, 207);
  both('tshopL', 'temple_shopL', T, 159, 160); both('tshopR', 'temple_shopR', T, 176, 177);
  ['xoc', 'pitTop', 'pit', 'pitEnd'].forEach(n => rule(n, 'temple_' + n, null, 0));
  table('RULES', rules);
  table('TYPERULES', [['jmain', 'jmain', 'jdrop+', 'jlanding', 'jshopL', 'jshopR', 'jdrop+', 'lakeBottom', 'lakeTop+', 'mouth'],
    ['mdrop+', 'mmain', 'mdrop+', 'mlanding', 'mankh', 'mshopR', 'mdrop+', 'mdrop+', 'mdrop+', 'mdrop+'],
    ['irest', 'irest', 'irest', 'irest', 'ishopL', 'ishopR', 'moai', 'bow', 'hull', 'stern'],
    ['ymain', 'ymain', 'yrest+', 'ylanding', 'yshopL', 'yshopR', 'yrest+', 'yrest+', 'yrest+', 'yrest+'],
    ['tmain', 'tmain', 'tdrop', 'tlanding', 'tshopL', 'tshopR', 'xoc', 'pitTop', 'pit', 'pitEnd']].flat().map(n => names[n.replace('+', '')] | (n.endsWith('+') ? 128 : 0)));
  console.log(`${out}: ${low.length} templates, ${patches.length} patches, ${packed} bytes packed`);
}
lines.push('DECIMAL');
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log(`${out}: ${odds.length} odds`);
