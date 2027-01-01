#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// The creatures of levels 5-16 on the NES, PRG banks 40-55 and 88. Forth: forth/forth/area-*.fth, build: forth/areas-mobs.sh.
//   area-mobs.js tables out.fth bank   tables as CODE words of .byte lines; what the masks mean: compiler/mobs-tables.js
//   area-mobs.js pack dir bank         dir/area-<bank>.bank becomes the 8 KB dir/area-<bank>.bin, with jumps at the end
//   area-mobs.js data dir mines-data out   the data file of the test ROM: the mines' banks and ours
const fs = require('fs'), path = require('path'), K8 = 0x2000;
const { kinds, kindFlags, kindLiquid, KIND } = require('./kinds').romKinds(true), { things, THING: LISTED } = require('./things').romThings(true);
const MADE = { alien: 0xC0, alienEject: 0xC1, laser: 0xC2, ufoCrash: 0xC3, psychicWave: 0xC4, magma: 0xC5, magmaMan: 0xC6, fly: 0xC7, psychicWaveP: 0xC8 }, EFFECTS = ['alienEject', 'laser', 'ufoCrash', 'psychicWave', 'magma', 'fly', 'psychicWaveP'], THING = { ...LISTED, ...MADE };       // made in play only; an effect is nothing that can be hit or found
const liquid = kindLiquid || require('./kinds').kindLiquid;
const COLS = 42, ROWS = 55;
// [x offset, y offset, width, height] of the boxes that meet walls, and those of the pictures, that meet the hero: `specs` in reference/area-*.js
const iceRules = require('../reference/area-ice');
const specs = { ...require('../reference/area-jungle').specs, ...iceRules.specs, ...require('../reference/area-temple').specs };
const FIRST = LISTED.crystalSkull + 1, LAST = 0xDF;             // every creature of ours has a type in between; $C0-$DF are those that no level's list has
const BANKS = {
  40: { boxes: ['frog'], pictures: ['frog', 'fireFrog', 'zombie'], common: true,
    jumps: [['AMEETS', 0x1FE4], ['AREA_BODIES', 0x1FEB], ['AREA_INIT', 0x1FEE], ['AREA_MAKE', 0x1FF1], ['AREA_NEW', 0x1FF4], ['AREA_HIT', 0x1FF7], ['AREA_FIND', 0x1FFA], ['AREA_ONE', 0x1FFD]] },
  41: { boxes: ['monkey'], pictures: ['monkey'], cells: true, extra: ['ALADDER', 'AITEMS'], jumps: [['AREA_LADY_SPEAR', 0x1FF7], ['AMONKEY_LATE', 0x1FFA], ['AMONKEY', 0x1FFD]] },
  42: { boxes: ['manTrap', 'thrown'], pictures: ['manTrap'], jumps: [['ATRAP_LATE', 0x1FFA], ['AMANTRAP', 0x1FFD]] },
  43: { boxes: ['vampire', 'thrown'], pictures: ['vampire'], extra: ['MOCT'], jumps: [['AVAMPIRE_RESTORE', 0x1FFA], ['AVAMPIRE', 0x1FFD]] },
  45: { boxes: ['frog'], pictures: [], cells: true, finds: true, jumps: [['AREA_UNDER', 0x1FE2], ['ATHAWS', 0x1FE5], ['ACOLD', 0x1FE8], ['ACOLDNEW', 0x1FEB], ['AREA_LEVEL', 0x1FEE], ['AREA_LEFT', 0x1FF1], ['AREA_BEFORE', 0x1FF4], ['AREA_STRUCK', 0x1FF7], ['AREA_LATE', 0x1FFA], ['AREA_SPEARED', 0x1FFD]] },
  46: { boxes: ['yeti', 'thrown'], pictures: ['yeti', 'alien'], jumps: [['AYETI_RESTORE', 0x1FFA], ['AICE', 0x1FFD]] },
  47: { boxes: ['ufo'], pictures: ['ufo', 'laser', 'ufoCrash', 'psychicWave', 'psychicWaveP'], finds: true, extra: ['MOCT'], jumps: [['ASAUCERS', 0x1FFD]] },
  48: { boxes: ['yetiKing', 'alienBoss'], pictures: ['yetiKing', 'alienBoss', 'alienEject'], tall: true, jumps: [['AWAVES', 0x1FFA], ['AKINGS', 0x1FFD]] },
  50: { boxes: ['hawkman', 'thrown'], pictures: ['hawkman'], jumps: [['ARISES', 0x1FF7], ['AHAWK_RESTORE', 0x1FFA], ['AHAWKMAN', 0x1FFD]] },
  51: { boxes: ['tombLord'], pictures: ['tombLord', 'fly'], finds: true, tall: true, jumps: [['ALORDS', 0x1FFD]] },
  52: { boxes: ['whole', 'magmaMan'], pictures: ['magma', 'magmaMan'], finds: true, jumps: [['ALAVA', 0x1FF1], ['ASPURTS', 0x1FF4], ['AFIREHIT', 0x1FF7], ['AMAGMAS', 0x1FFA], ['AFIRES', 0x1FFD]] },
  44: { boxes: ['piranha'], pictures: ['piranha', 'deadFish', 'jaws'], extra: ['MOCT'], jumps: [['ASWIMMERS', 0x1FFD]] },
};
const JAWS = [0, 0, 64, 32], BEHIND = [-48, 0, 64, 32];            // the mega mouth's body: to the right of its place, to the left
const THROWN = [2, 6, 12, 10];                                  // the box of a man trap or vampire from the first time that it is thrown
const firstPic = {};                                           // of a creature's pictures in its own bank: bits 0-3 of OEXTRA
for (const b of Object.values(BANKS)) b.pictures.reduce((n, t) => { firstPic[t] = n; if (n + specs[t][6].length > 16) throw Error('pictures'); return n + specs[t][6].length; }, 0);
const NAME = n => Object.keys(THING).find(k => THING[k] === n);
const byte = (name, n) => { if (!Number.isInteger(n) || n < -128 || n > 255) throw Error(name + ': ' + n); return n & 255; };

function tables(file, number) {
  const { boxes, pictures, common, cells, finds, tall, extra = [] } = BANKS[number], BOXES = boxes.map(t => t === 'thrown' ? THROWN : t === 'whole' ? [0, 0, 16, 16] : specs[t].slice(1, 5)), out = [];
  let size = 0;
  const table = (name, values) => {
    const v = Array.from(values, n => byte(name, n));
    out.push(`CODE ${name}`);
    for (let i = 0; i < v.length; i += 16) out.push('  .byte ' + v.slice(i, i + 16).join(' '));
    out.push('END-CODE');
    size += v.length;
  };
  const col = k => k < -1 || k > 2 ? 0 : (8 >> k + 1) * 0x11, row = k => k < -1 || k > 2 ? 0 : [0xF000, 0x0F00, 0x00F0, 0x000F][k + 1];
  const span = (f, a, n) => { let m = 0; for (let k = a >> 4; k <= a + n - 1 >> 4; k++) m |= f(k); return m; };
  const each = f => BOXES.flatMap(b => Array.from({ length: 16 }, (_, i) => f(i, ...b)));
  const both = (name, f) => { table(name + '0', each((...a) => f(...a) >> 8)); table(name + '1', each((...a) => f(...a) & 255)); };
  table('MCM', each((i, x, y, w) => span(col, i + x, w)));
  table('MLM', each((i, x) => col(i + x - 1 >> 4))); table('MLN', each((i, x) => col((i + x - 1 >> 4) - 1))); table('MDL', each((i, x) => (i + x - 1 & 15) + 1));
  table('MRM', each((i, x, y, w) => col(i + x + w >> 4))); table('MRN', each((i, x, y, w) => col((i + x + w >> 4) + 1))); table('MDR', each((i, x, y, w) => 16 - (i + x + w & 15)));
  both('MRB', (i, x, y, w, h) => span(row, i + y, h));
  both('AMB', (i, x, y, w, h) => span(row, i + y + 5, h - 5));           // sideways it looks only below the 5th line of the box
  both('MRU', (i, x, y) => row(i + y - 1 >> 4)); table('MRV', each((i, x, y) => row((i + y - 1 >> 4) - 1) >> 8)); table('MDU', each((i, x, y) => (i + y - 1 & 15) + 1));
  both('MRD', (i, x, y, w, h) => row(i + y + h >> 4)); table('MRE', each((i, x, y, w, h) => row((i + y + h >> 4) + 1) & 255)); table('MDD', each((i, x, y, w, h) => 16 - (i + y + h & 15)));
  each((i, x, y, w, h) => { if (row((i + y - 1 >> 4) - 1) & 255 || row((i + y + h >> 4) + 1) & 0xFF00) throw Error('a row in the wrong byte'); });
  for (const [name, f] of Object.entries({
    MKB: (x, y, w, h) => y + h - 1, MKH: (x, y, w, h) => h + 15, AKH: (x, y, w, h) => h + 10, MKR: (x, y, w) => x + w, MKL: x => x - 16,
    MKC: (x, y, w) => x + w - 1, MKW: (x, y, w) => w + 15, MKD: (x, y, w, h) => y + h, MKU: (x, y) => y - 16 })) table(name, BOXES.map(b => f(...b)));

  // whole pixels of a speed, as in compiler/mobs-tables.js
  const periods = [...new Set(Array.from({ length: 255 }, (_, i) => Math.round(256 / (i + 1))))].sort((a, b) => a - b), odds = [3, 5, 7, 9, 11, 13, 17, 23, 37, 43];
  const factors = periods.map(p => {
    const two = p & -p, odd = p / two;
    if (odd === 1) return [two - 1, 255, 255];
    if (odds.includes(odd)) return [two - 1, odds.indexOf(odd), 255];
    const a = odds.find(q => odd % q === 0 && odds.includes(odd / q));
    if (!a || a === odd / a) throw Error('period ' + p);
    return [two - 1, odds.indexOf(a), odds.indexOf(odd / a)];
  });
  table('MCLASS', [0, ...Array.from({ length: 255 }, (_, i) => periods.indexOf(Math.round(256 / (i + 1))))]);
  table('MCMASK', factors.map(f => f[0])); table('MCODD', factors.map(f => f[1])); table('MCODD2', factors.map(f => f[2]));

  // map
  table('MROWLO', Array.from({ length: ROWS }, (_, r) => 0x6000 + r * COLS - COLS - 1 & 255)); table('MROWHI', Array.from({ length: ROWS }, (_, r) => 0x6000 + r * COLS - COLS - 1 >> 8));
  table('MSOLID', kinds.map(k => k.flags & 1 ? 255 : 0)); table('MLETHAL', kinds.map(k => k.flags & 16));
  table('ALIQ', kinds.map((k, i) => liquid[i] === 1 ? 1 : liquid[i] === 2 ? k.name === 'lava' ? 0x82 : 2 : 0));   // 1 water, also in solid cells; 2 lava, bit 7: from its first line on
  table('MSIXTEEN', [0, 16, 32, 48]); table('MBIT', [1, 2, 4, 8, 16, 32, 64, 128]);

  // the hero's box by what he does: 0 stands or looks up, 1 anything else, 2 ducks or lies stunned; HERO in reference/area-jungle.js. Its lowest line is always y + 7
  const HERO = [[-6, -8, 12, 16], [-7, -8, 14, 16], [-7, -1, 15, 9]];
  for (const h of HERO) if (h[1] + h[3] !== 8) throw Error('the hero\'s lowest line');
  table('AHR', HERO.map(h => h[0] + h[2] - 1)); table('AHW', HERO.map(h => h[2])); table('AHH', HERO.map(h => h[3]));
  // a picture's box, by the number in OEXTRA: see AGAPS
  const pics = pictures.flatMap(t => specs[t][6].map(([x, y, ...b]) => [x + (['alienEject', 'magma'].includes(t) ? 8 : 0), y + (t === 'magma' ? 8 : 0), ...b]));   // their place is their middle: see AFALLER, and area-magma.fth
  table('APX', pics.map(b => b[0])); table('APY', pics.map(b => b[1] - 7)); table('APW', pics.map(b => b[2] - 2)); table('APH', pics.map(b => b[3] - 2));

  if (common || finds) {   // where a creature can be hit or found, by type
    const mines = [[THING.snake, 2, 0, 12, 16], [THING.bat, 2, 2, 12, 12], [THING.spiderHang, 4, 0, 8, 12], [THING.giantSpiderHang, 0, 0, 32, 16], [THING.caveman, 2, 0, 12, 16],
      [THING.scarab, 4, 4, 8, 8], [THING.shopkeeper, 2, 0, 12, 16], [THING.fakeBones, 0, 0, 16, 16], [THING.damsel, -4, -4, 8, 12], [0xE0, 1, 5, 14, 11], [0xE1, 2, 16, 28, 16], [0xE2, 2, 0, 12, 16], [0xE3, 4, 0, 8, 16]];
    const ours = Object.entries(BANKS).flatMap(([n, b]) => b.pictures.map(t => [t, Number(n)])), all = [...mines, ...ours.filter(([t]) => !EFFECTS.includes(t)).map(([t]) => [THING[t], ...t === 'jaws' ? JAWS : specs[t].slice(1, 5)]), [0, ...THROWN], [0, ...BEHIND]];
    const list = [...new Set(all.map(b => b.slice(1).join()))].map(b => b.split(',').map(Number)), place = Array(256).fill(0), at = b => 1 + list.findIndex(l => l.join() === b.join());
    for (const b of all) if (b[0]) place[b[0]] = at(b.slice(1)) | (['manTrap', 'vampire', 'jaws', 'yeti', 'hawkman'].includes(NAME(b[0])) ? 128 : 0);   // bit 7: see ALOWER
    out.push(`${at(THROWN)} CONSTANT AB_THROWN`, `${at(BEHIND)} CONSTANT AB_BEHIND`);
    if (cells) for (const [i, b] of list.entries()) if ((b[0] > 9 || b[0] + b[2] < 7) && ![at(BEHIND), place[THING.damsel]].includes(i + 1)) throw Error('a box that a spring near him may miss, area-cold.fth looks only at its rows: ' + all.filter(a => a.slice(1).join() === b.join()).map(a => NAME(a[0]) + ' ' + a));
    if (list.some(b => b[0] > 6 || b[1] > 16)) throw Error('a box begins too far right or low for AFINDS');
    out.push(`${256 - Math.max(...list.map(b => 6 - b[0]))} CONSTANT AB_LEFT`, `${Math.max(0, ...list.map(b => b[2] - 1 - (6 - b[0])))} CONSTANT AB_RIGHT`);   // how far AFINDS looks
    if (number === 51 && place[THING.fly]) throw Error('the tomb lord search skips flies without a hitbox');
    place[THING.fakeBones] = 0;   // nothing finds them: oFakeBones.gml is no oEnemy
    table('ABOX', place);
    table('FX', [0, ...list.map(b => 6 - b[0])]); table('FY', [0, ...list.map(b => 16 - b[1])]); table('FW', [0, ...list.map(b => b[2] - 1)]); table('FH', [0, ...list.map(b => b[3] - 1)]);
    if (finds) table('ABREAKS', kinds.map(k => k.flags & 2));
    const life = Array(LAST - FIRST + 1).fill(0), pic = life.slice(), where = life.slice();
    for (const [t, bank] of ours) { life[THING[t] - FIRST] = specs[t][0]; pic[THING[t] - FIRST] = firstPic[t]; where[THING[t] - FIRST] = bank === 40 ? 0 : 0x80 + bank; }
    const n = life.findLastIndex(v => v) + 1;
    if (common) table('ALIFE', life.slice(0, n)); if (common) table('APICS', pic.slice(0, n)); if (common) table('AWHERE', where.slice(0, n));   // the PRG bank of its step, 0: here
    out.push(`${FIRST + n} CONSTANT AT_END`);
  }
  if (extra.includes('MOCT')) {   // MDIRECTION, see the end of compiler/mobs-tables.js: but further
    const octant = Uint8Array.from({ length: 257 }, (_, i) => Math.round(Math.atan(i / 256) * 64 / Math.PI)), recip = Array.from({ length: 176 }, (_, max) => max < 2 ? 0 : Math.ceil(65536 / max));
    const least = Array.from({ length: 17 }, (_, i) => octant.indexOf(i));      // up to 175: the vampire measures 160 from its picture
    for (let max = 1; max < 176; max++) for (let n = 0; n < max; n++) { let i = octant[n * recip[max] >> 8]; if (n * 256 < least[i] * max) i--; if (i !== octant[Math.floor(n * 256 / max)]) throw Error('direction ' + n + '/' + max); }
    table('MAL', recip.map(r => r & 255)); table('MAH', recip.map(r => r >> 8)); table('MAT', least); table('MOCT', octant.subarray(0, 256));
    for (const [name, f] of [['MUX', Math.cos], ['MUY', Math.sin]]) { const v = Array.from({ length: 17 }, (_, i) => Math.round(256 * f(i * Math.PI / 64))); table(name + 'L', v.map(n => n & 255)); table(name + 'H', v.map(n => n >> 8)); }
  }
  // what one can climb: 1 all of the cell, 128 a vine
  if (extra.includes('ALADDER')) table('ALADDER', kinds.map(k => k.object === 'oVine' ? 128 : k.flags & 4 && !['oTreeBranch', 'oLeaves'].includes(k.object) ? 1 : 0));
  // a bit for each type that is a thing of the items' code to pick up: isItem() in reference/area-jungle.js
  if (extra.includes('AITEMS')) { const is = Array(32).fill(0), RUN = [0xE8, 0xEE, 0xF3, 0xF4, 0xF5, 0xF6, 0xF8, 0xF9, 0xFA, 0xFB, 0xFC, 0xFD, 0xFE, 0xFF]; things.forEach((t, i) => { if (t.category === 'item') RUN.push(i); }); for (const n of RUN) is[n >> 3] |= 1 << (n & 7); table('AITEMS', is); }
  if (cells) {   // see area-cells.fth
    const LOOKS = require('../build/art/jungle/looks.json'), names = kinds.map(k => k.name), dry = names.map(n => n.endsWith('Wet') ? KIND[n.slice(0, -3)] : 0), is = (n, ...l) => l.includes(names[dry[n] || n]);
    const HOLD = { tree: 1, grave: 1, treeBranch: 2, leaves: 3, leavesRight: 4, leavesTop: 5 };
    // bits 0-3 what holds it, 16 water, 32 tree or leaves, 64 spear trap, 128 solid
    table('ACLASS', names.map((n, i) => (HOLD[names[dry[i] || i]] || 0) | (liquid[i] === 1 ? 16 : 0) | (is(i, 'tree', 'leaves', 'leavesRight', 'leavesTop') ? 32 : 0) | (is(i, 'spearTop', 'spearBottom') ? 64 : 0) | (kinds[i].flags & 1 ? 128 : 0)));
    table('ADRY', dry);
    if (finds) {
      const ice = require('../build/art/ice/looks.json');
      const made = { 0xE0:'spider', 0xE1:'giantSpider', 0xE2:'skeleton', 0xE8:'bomb', 0xEE:'arrow',
        0xF3:'mattockHead', 0xF5:'flare', 0xF7:'ball' };
      table('ASPRING_RANK', Array.from({ length: 256 }, (_, i) => iceRules.springRank(made[i] ?? NAME(i))));
      table('ACAVE', Array.from({ length: 16 }, (_, i) => ice[`bgCave_${i & 3}_${i >> 2}`]));
      table('ASPRING_LOOKS', [ice.sSpringTrap, ice.sSpringTrap, ...Array.from({ length: 8 }, (_, i) => ice['sSpringFrame' + (8 - i)]), ice.sSpringTrap]);
    }
    table('ACAVEJ', Array.from({ length: 16 }, (_, i) => LOOKS[`bgCave_${i & 3}_${i >> 2}`]));
    table('ALOOKS', names.map(n => LOOKS[{ water: 'sWater', waterTop: 'sWaterTop', vine: 'sVine', spikes: 'sSpikes', treeBranch: 'sTreeBranchLeft', web: 'sWeb' }[n]] ?? 0));
    // 1 what a spear trap aims at as an enemy, 2 as a thing; 8 what spears hurt, 4 and throw
    const target = Array(256).fill(0), RUN = [0xE8, 0xEE, 0xF3, 0xF4, 0xF5, 0xF6, 0xF8, 0xF9, 0xFA, 0xFB, 0xFC, 0xFD, 0xFE, 0xFF];
    things.forEach((t, i) => { if (t.category === 'item') RUN.push(i); else if (t.category === 'creature' && !['damsel', 'fakeBones'].includes(NAME(i))) target[i] = 1; });
    for (const i of RUN) target[i] = 2; for (let i = 0xE0; i < 0xE3; i++) target[i] = 1;   // not E3, the ghost: oGhost.gml is no oEnemy
    target[THING.magmaMan] = 1;
    for (const t of ['frog', 'fireFrog', 'zombie', 'monkey', 'manTrap', 'vampire', 'hawkman', 'caveman', 'shopkeeper', 'tombLord']) target[THING[t]] |= ['manTrap', 'vampire', 'hawkman', 'caveman', 'shopkeeper'].includes(t) ? 12 : 8;
    table('ATARGET', target);
    out.push(...Object.entries({ HIDDEN: THING.hiddenCell, MT_IDOL: THING.goldIdol, K_WATER: KIND.water, K_WATERTOP: KIND.waterTop, K_TREE: KIND.tree, K_BRANCH: KIND.treeBranch, K_TRAPBLOCK: KIND.trapBlock, MT_BAT: THING.bat, K_SPRING: KIND.springTrap, K_EMITTER: KIND.barrierEmitter, K_BARRIER: KIND.barrier, K_ICE: KIND.ice, T_FROZEN: THING.frozenCaveman,
      K_LEAVES_TOP: KIND.leavesTop, L_BRANCHLEFT: LOOKS.sTreeBranchLeft, L_BRANCHRIGHT: LOOKS.sTreeBranchRight, L_DEAD: LOOKS.sLeavesDead }).map(([n, v]) => `${v} CONSTANT ${n}`));
    if (LOOKS.sTreeBranchDeadL !== LOOKS.sTreeBranchLeft + 2 || LOOKS.sTreeBranchDeadR !== LOOKS.sTreeBranchRight + 2 || LOOKS.sLeavesDeadR !== LOOKS.sLeavesDead + 1) throw Error('looks');
  }
  if (pictures.includes('magma')) table('ALIMIT', Array.from({ length: 240 }, (_, y) => { let x = 0; while ((x + 1) ** 2 + y * y < 240 ** 2) x++; return x; }));   // spurts in reference/area-temple.js: how far to the side, by the distance up or down
  // how far AMOVE goes in one piece to the right and down: 12 and 10; those 32 high or wide know no second row or column there. And how far MNEAR looks for blocks
  const consts = { ...pictures.includes('magma') && { HIDDEN: THING.hiddenCell, K_LAVASPURT: KIND.lavaSpurt, K_SMASH: KIND.smashTrap }, MNXLO: 28, MNXW: tall ? 74 : 56, MNYHI: tall ? 45 : 27, AMOST: tall ? 1 : 12, ADROP: tall ? 1 : 10, AT_YETIKING: THING.yetiKing, AT_TOMBLORD: THING.tombLord, AT_FLY: THING.fly, AT_MAGMA: THING.magma, AT_MAGMAMAN: THING.magmaMan, AT_ALIENBOSS: THING.alienBoss, AT_PSYCHICWAVE: THING.psychicWave, AT_PSYCHICWAVEP: THING.psychicWaveP, MT_FAKEBONES: THING.fakeBones, AQ_WAVE: firstPic.psychicWave, K_ICE: KIND.ice, MT_SPIKESHOES: THING.spikeShoes, MT_SAPPHIRE: THING.sapphireBig, MT_EMERALD: THING.emeraldBig, MT_RUBY: THING.rubyBig, MT_ROPEPILE: THING.ropePile, AT_FIRST: FIRST, AT_LAST: LAST, AT_FROG: THING.frog, AT_FIREFROG: THING.fireFrog, AT_ZOMBIE: THING.zombie, AT_MONKEY: THING.monkey, AT_MANTRAP: THING.manTrap,
    AT_VAMPIRE: THING.vampire, AT_PIRANHA: THING.piranha, AT_DEADFISH: THING.deadFish, AT_YETI: THING.yeti, AT_ALIEN: THING.alien, AT_UFO: THING.ufo, AT_ALIENEJECT: THING.alienEject, AT_LASER: THING.laser, AT_WRECK: THING.ufoCrash, AQ_ALIEN: firstPic.alien, AQ_WAVEP: firstPic.psychicWaveP, AQ_MAGMAMAN: firstPic.magmaMan, AP_BOSS: firstPic.alienBoss, AT_JAWS: THING.jaws, AT_HAWKMAN: THING.hawkman, MT_SKULL: THING.skull, MT_CAVEMAN: THING.caveman, MT_DAMSEL: THING.damsel, MT_GOLDIDOL: THING.goldIdol, MT_SHOPKEEPER: THING.shopkeeper, MT_NUGGET: THING.goldNugget, MT_SHOTGUN: THING.shotgun, MT_CRATE: THING.crate, MT_CAPE: THING.capePickup,
    ...Object.fromEntries(Object.entries(firstPic).filter(([t]) => pictures.includes(t)).map(([t, n]) => ['AP_' + t.toUpperCase(), n])) };
  fs.writeFileSync(file, ['\\ made by compiler/area-mobs.js', 'DECIMAL', ...Object.entries(consts).map(([n, v]) => `${v} CONSTANT ${n}`), ...out].join('\n') + '\n');
  console.log(`bank ${number}: ${size} bytes of tables`);
}

const STUBS = { 40: 0x1FC0, 52: 0x1FCC };   // forks() of compiler/area-beasts.js writes from here on when the game is joined
function pack(dir, number) {
  const { jumps } = BANKS[number], code = fs.readFileSync(path.join(dir, `area-${number}.bank`)), sym = fs.readFileSync(path.join(dir, `area-${number}.sym`), 'latin1');
  const room = STUBS[number] ?? jumps[0][1]; if (code.length > room) throw Error(`bank ${number}: ${code.length} bytes, ${code.length - room} more than the ${room} before its ${STUBS[number] ? 'stubs of compiler/area-beasts.js' : 'doors'}`);
  const bank = Buffer.alloc(K8);
  code.copy(bank);
  for (const [word, where] of jumps) {
    const at = parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(sym)?.[1], 16);
    if (!(at >= 0xC000 && at < 0xE000)) throw Error(word + ' is not in the bank');
    bank.set([0x4C, at & 255, at >> 8], where);
  }
  fs.writeFileSync(path.join(dir, `area-${number}.bin`), bank);
  console.log(`bank ${number}: ${code.length} of ${room} bytes`);
}

function data(dir, minesFile, file) {   // banks 2, 4 .. 24 as compiler/mobs-bank.js made them, then 25 .. 55
  const mines = fs.readFileSync(minesFile), all = Buffer.alloc(K8 * (55 - 4 + 2));
  mines.copy(all);
  all.set(Uint8Array.from({ length: 256 }, (_, k) => kindFlags[k] || 0), 0x540);
  things.forEach((t, i) => { if (t.object) { all[0x1400 + i] = t.dx; all[0x1500 + i] = t.dy; all[0x1600 + i] = t.category === 'creature' ? 2 : 0; } });
  for (const n of Object.keys(BANKS)) fs.readFileSync(path.join(dir, `area-${n}.bin`)).copy(all, (n - 3) * K8);
  const at = (sym, word) => parseInt(new RegExp(`^([0-9A-F]{4}) ${word}$`, 'm').exec(fs.readFileSync(sym, 'latin1'))[1], 16);
  const lady = (17 - 3) * K8 + at(path.join(path.dirname(minesFile), 'mobs-giant.sym'), 'MLADY_SPEAR') - 0xC000, call = at(path.join(dir, 'area-mobs.sym'), 'IG_FAR');
  if (all[lady] !== 0x18 || all[lady + 1] !== 0x60) throw Error('MLADY_SPEAR is not where bank 17 has it');
  all.set([0xA9, 0xA9, 0xA0, 0xF6, 0x4C, call & 255, call >> 8], lady);   // as compiler/area-beasts.js does in the game
  const anger = (23 - 3) * K8 + at(path.join(path.dirname(minesFile), 'mobs-shop.sym'), 'MANGER_FAR') - 0xC000;
  if (all[anger] !== 0x60 || all[anger + 1] !== 0) throw Error('MANGER_FAR is not where bank 23 has it');
  all.set([0xA9, 0x98, 0xA0, 0xED, 0x4C, call & 255, call >> 8], anger);
  fs.writeFileSync(file, all);
}
module.exports = { specs, firstPic };
if (require.main === module) { const [, , what, a, b, c] = process.argv; ({ tables: () => tables(a, Number(b)), pack: () => pack(a, Number(b)), data: () => data(a, b, c) })[what](); }
