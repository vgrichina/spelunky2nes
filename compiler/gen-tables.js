#!/usr/bin/env node
'use strict';
// node compiler/gen-tables.js build/orig build/art/mines/looks.json out.fth
// The tables of the NES generator (forth/forth/gen.fth), taken from the original's decoded files:
// room templates and patches, odds, and the numbers of kinds, looks and things by name.
// It is a Forth file: constants, and CODE words that hold nothing but bytes.
const fs = require('fs');
const { loadData } = require('../reference/gen');
const { KIND, kindFlags } = require('./kinds').romKinds(), { things, THING } = require('./things').romThings();
const [orig, looksFile, out] = process.argv.slice(2);
const looks = JSON.parse(fs.readFileSync(looksFile)), data = loadData(orig, looks), lines = [];
const constant = (name, value) => lines.push(`${value.toString(16).toUpperCase()} CONSTANT ${name}`);
const bytes = list => { const l = []; for (let i = 0; i < list.length; i += 24) l.push('  .byte ' + list.slice(i, i + 24).join(' ')); return l; };
const table = (name, list) => lines.push(`CODE ${name}`, ...bytes(list), 'END-CODE');
const look = name => looks[name] ?? (() => { throw Error('no look ' + name); })();

lines.push('\\ Made by compiler/gen-tables.js. Do not edit.', 'HEX');
// While a level is made, a solid kind has bit 7 set.
for (const [name, id] of Object.entries(KIND)) constant('K_' + name, id | (kindFlags[id] & 1 ? 128 : 0));
for (const t of things) constant('T_' + t.name, t.id);
for (const s of ['sBrick', 'sBrick2', 'sBrickGold', 'sBrickGoldBig', 'sBrickDown', 'sCaveUp', 'sCaveUp2', 'sBlock',
  'sEntrance', 'sExit', 'sLadder', 'sLadderTop', 'sSpikes', 'sWeb', 'sAltarLeft', 'sAltarRight', 'sSacAltarLeft', 'sSacAltarRight',
  'sArrowTrapLeft', 'sArrowTrapRight', 'sArrowTrapLeftLit', 'sArrowTrapRightLit', 'sIceBlock']) constant('L_' + s, look(s));
constant('L_sPushBlock', look(data.objects.oPushBlock[0]));
constant('L_sSmooth', look(data.objects.oBrickSmooth[0]));
// Pictures of the background as blocks of numbers in a row, as the code counts on
const block = (name, w, h, stride) => {
  const first = look(name + '_0_0');
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (look(`${name}_${c}_${r}`) !== first + r * stride + c) throw Error(name + ' is not in order');
  constant('L_' + name, first);
};
block('bgCave', 4, 4, 4); block('bgExtras', 4, 2, 4); block('bgCaveTop', 2, 1, 2); block('bgWanted', 6, 2, 6);
block('bgDiceSign', 3, 2, 3); block('bgKaliBody', 4, 4, 4); block('bgTiki', 2, 4, 2); block('bgTikiArms', 3, 2, 3);
if (look('bgExtras_0_0') !== look('bgCave_0_0') + 16) throw Error('bgExtras must follow bgCave');
constant('L_PLAIN', look('bgExtras_0_0') + 8);                   // from here on: something that extras do not cover
table('SHOPSIGN', ['General', 'General', 'Bomb', 'Weapon', 'Rare', 'Clothing', 'Craps', 'Kissing'].map(s => look('sSign' + s)));

// Odds: k in n is won when the random word is below k * 65536 / n, rounded up. No product needed.
const odds = [];
const chance = (name, n, k = 1) => { constant(name, odds.length); odds.push(Math.ceil(k * 65536 / n)); };
for (const n of [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 20, 25, 40, 50, 60, 80, 100, 800]) chance('IN' + n, n);
chance('GOLD', 100, 19); chance('GOLDBIG', 100, 29); chance('TWO_THIRDS', 3, 2);
chance('DARKNESS', data.probs.probDarkLevel); chance('PITS', data.probs.probSnakePit);
for (const [name, f] of [['BONES_ALCOVE', l => 40 - 2 * l], ['BONES_TUNNEL', l => 80 - l], ['BONES_OPEN', l => 140 - 2 * l]]) {
  constant(name, odds.length - 1 | 128);                         // bit 7: add the level, 1-4
  for (let l = 1; l <= 4; l++) odds.push(Math.ceil(65536 / f(l)));
}
for (const n of [100, 120, 140, 1200]) chance('GEM' + n, n);         // one after the other, as INSIDE of gen-rules.fth counts
table('WALL_LOOK', ['sBrick', 'sBrickGold', 'sBrickGoldBig'].map(look)); table('WALL_ODDS', ['GEM100']);
table('ODDS_LOW', odds.map(o => o & 255)); table('ODDS_HIGH', odds.map(o => o >> 8));

// What a block may carry (scrTreasureGen): odds and thing, in the original's order
const chains = [], chain = (name, list) => { constant(name, chains.length); chains.push(...list, ['255', '0']); };
chain('IN_ALCOVE', [['IN10', 'T_crate'], ['IN15', 'T_chest'], ['IN8', 'T_damsel'], ['BONES_ALCOVE', 'T_bones'], ['IN3', 'T_goldBar'],
  ['IN6', 'T_goldBars'], ['IN6', 'T_emeraldBig'], ['IN8', 'T_sapphireBig'], ['IN10', 'T_rubyBig']]);
chain('IN_TUNNEL', [['IN4', 'T_goldBar'], ['IN8', 'T_goldBars'], ['BONES_TUNNEL', 'T_bones'], ['IN8', 'T_emeraldBig'],
  ['IN9', 'T_sapphireBig'], ['IN10', 'T_rubyBig']]);
chain('IN_OPEN', [['IN40', 'T_goldBar'], ['IN50', 'T_goldBars'], ['BONES_OPEN', 'T_bones']]);
table('CHAIN_ODDS', chains.map(c => c[0])); table('CHAIN_THING', chains.map(c => c[1]));

// Goods: scrGenerateItem. The offset within the cell tells which type byte it is.
const type = (object, dx, dy) => (things.find(t => t.object === object && t.dx === dx && t.made === dy) ?? (() => { throw Error(`no thing ${object},${dx},${dy}`); })()).id;
const high = [[40, 'oJetpack'], [25, 'oCapePickup'], [20, 'oShotgun'], [10, 'oGloves'], [10, 'oTeleporter'], [8, 'oMattock'], [8, 'oPaste'],
  [8, 'oSpringShoes'], [8, 'oSpikeShoes'], [8, 'oCompass'], [8, 'oPistol'], [8, 'oMachete']];
table('PRIZE_ODDS', high.map(h => 'IN' + h[0])); table('PRIZE', [...high.map(h => h[1]), 'oBombBox'].map(o => type(o, 8, 8)));
constant('PRIZES', high.length);
table('BURIED', [['oJetpack', 8, 6], ['oCapePickup', 8, 8], ['oShotgun', 8, 8], ['oMattock', 8, 8], ['oTeleporter', 8, 11], ['oGloves', 8, 7],
  ['oSpectacles', 8, 8], ['oWebCannon', 6, 8], ['oPistol', 8, 8], ['oMitt', 8, 7], ['oPaste', 8, 8], ['oSpringShoes', 8, 8], ['oSpikeShoes', 8, 8],
  ['oMachete', 8, 8], ['oBombBox', 8, 6], ['oBow', 8, 8], ['oCompass', 8, 8], ['oParaPickup', 8, 8], ['oRopePile', 8, 8]].map(t => type(...t)));
// Shops: what number n of a shop's list is
table('GOODS', ['none', 'pistol', 'machete', 'none', 'bow', 'springShoes', 'spectacles', 'gloves', 'mitt', 'capePickup', 'spikeShoes',
  'springShoes', 'compass', 'mattock', 'spectacles', 'jetpack', 'gloves', 'mitt', 'webCannon', 'capePickup', 'teleporter', 'spikeShoes'].map(n => THING[n]));
// The same number for all types of one object
const objects = [...new Set(things.map(t => t.object))];
table('SAME_AS', things.map(t => objects.indexOf(t.object)));
// 1: treasure that lies on a floor, 2: treasure in the middle of a cell
table('TREASURE', things.map(t => t.category !== 'treasure' ? 0 : t.dy === 8 && t.object !== 'oGoldBars' ? 2 : 1));

// Templates: a byte is a code (5 bits) and how often it follows, less 1 (3 bits)
const CODES = '012LP74.b9ABxIlWkKiQ+qdDsSTM568';
[...CODES].forEach((c, i) => constant('C_' + ({ '.': 'wall', '+': 'ice' }[c] ?? (/[a-z]/.test(c) ? c + '_' : c)), i));
const pack = t => { const l = []; for (let i = 0; i < 80;) { let n = 1; while (n < 8 && i + n < 80 && t[i + n] === t[i]) n++; l.push(code(t[i]) | n - 1 << 5); i += n; } return l; };
const code = c => { const i = CODES.indexOf(c); if (i < 0) throw Error('no code for ' + c); return i; };
const low = [], hi = [], body = [], bases = [];
for (const [set, first] of [['start', 1], ['end', 1], ['side', 1], ['main', 1], ['landing', 1], ['shopL', 0], ['shopR', 0], ['pit', 1], ['pitEnd', 1], ['drop', 1]]) {
  bases.push(low.length - first & 255);
  data.rooms[set].forEach((versions, n) => {
    if (n < first) throw Error('template 0 of ' + set);
    const label = 't' + low.length;
    low.push('<' + label);
    hi.push(versions.length > 1 ? `>${label}-$2000` : '>' + label);   // C0-DF is ours; less $20: two versions, one behind the other
    versions.forEach((v, i) => body.push(...bytes(pack(v)).map((l, j) => i + j ? l : `${label}: ${l.trim()}`)));
  });
}
lines.push('CODE ROOMS', ...bytes(low), ...bytes(hi), ...body, 'END-CODE');
constant('ROOMSHIGH', low.length);
table('SETBASE', bases);
const patches = [], from = [], count = [];
for (const p of [5, 6, 8]) { const l = data.patches[p]; from.push(patches.length); count.push(l.length - 1); for (let i = 1; i < l.length; i++) patches.push([...l[i]].map(code)); }
table('PATCH_FROM', from); table('PATCH_COUNT', count); table('PATCHES', patches.flat());

// Blocks too near to a door or the idol to carry anything: rows up, and per row the columns from and to.
const box = o => data.sprites[data.objects[o][0]];
const near = (name, object, ox, oy, far) => {
  const [l, t, r, b] = box(object), rows = [];
  for (let y = -8; y <= 8; y++) {
    const x = [];
    for (let c = -8; c <= 8; c++) {
      const X = c * 16, Y = y * 16;
      if (Math.hypot(Math.max(0, ox + l - X - 15, X - ox - r), Math.max(0, oy + t - Y - 15, Y - oy - b)) < far) x.push(c);
    }
    if (x.length) rows.push([y, x[0], x.length]);
  }
  constant(name + '_ROWS', rows.length);
  constant(name + '_UP', -rows[0][0]);
  table(name + '_LEFT', rows.map(r => -r[1])); table(name + '_WIDE', rows.map(r => r[2]));
  return rows;
};
const door = near('DOOR', 'oExit', 0, 0, 32); near('IDOL', 'oGoldIdol', 0, 12, 64);
if (door.length !== 5 || door.some(r => r[1] !== -2 || r[2] !== 5)) throw Error('a door is expected to clear 5x5');
lines.push('DECIMAL');
fs.writeFileSync(out, lines.join('\n') + '\n');
console.log(`${out}: ${low.length} templates, ${body.join(' ').split(/\s+/).filter(b => /^\d+$/.test(b)).length} bytes packed; ${patches.length} patches; ${odds.length} odds`);
