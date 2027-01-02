#!/usr/bin/env node
'use strict';
// node compiler/ram-check.js GAME AREAS: no two names of the game's RAM may have the same byte, but for those listed here. Part of forth/game.sh.
// Looks at $0200-$07FF and $6000-$7FFF of all that runs in a level: the game, bank 22, the light, the creatures' banks and those of the later areas.
// A name counts if code reads or writes memory by it. Its length is what the code says: NAME+3 are four bytes, NAME @ two. Of a table that is only read with
// an index just the first bytes are known, so a name inside of a table is not found; nor are the zero page and the rooms between the levels looked at.
const fs = require('fs'), path = require('path');
const SHARED = [   // on purpose: [why, 'NAME NAME', ...]
  ['two names of the same, one for each bank or author', 'EXIT2_C MEXIT2', 'MEXIT2 EXIT2_R', 'MEXIT2 EXIT2_V', 'SYS VP', 'MAPPER_BANK SOUND_BANK_SHADOW', 'ARMS_AT ARMS_WHAT', 'FX_ORIGIN FX_LOWER', 'HL_LAVA FX_IN_LAVA', 'MP3 HIT_BY', 'FX_ORIGIN FX_DOWN', 'FX_ORIGIN DRIP_ON', 'FX_DOWN DRIP_ON', 'HELD IG_HELD', 'HELD MHOLDS', 'IG_HELD MHOLDS', 'IG_CORDER MORDER', 'IG_CREATURES MCOUNT', 'MDIRTY IG_MDIRTY', 'MRANDOM IG_RANDOM',
    'IG_TRAP_COUNT TCOUNT', 'IG_TRAP_COL TCOL', 'IG_TRAP_ROW TROW', 'IG_TRAP_STATE TSTATE', 'IG_LADY MFORSALE', 'IG_KEEPERS MKALL', 'IG_KEPT MKSHOP', 'IG_ANGRY MKANGRY', 'IG_THIEF MTHIEF', 'IG_MURDER MMURDER', 'IG_COST MCOST', 'IG_VOID MVOID',
    'IG_GEMWAY MGEMWAY', 'OBJECTS OTYPE', 'HEND KA_EXIT', 'SOLID_SOURCE_COUNT H_BLOCKCOUNT', 'SOLID_SOURCE H_BLOCKS', 'DEFILED KA_DEFILED', 'ALTARCOL KA_COL', 'ALTARROW KA_ROW', 'ALTARFALL KA_FALL', 'DYN_GRID RKBINS', 'DYN_GRID_VALID RKVALID',
    'GRID_EPOCH RKEPOCH', 'OFFGRID_COUNT RKCOUNT', 'OFFGRID_BITS MCROOKED', 'BLINK MG_BLINK', 'IG_CREATURES MI_COUNT', 'MI_COUNT MCOUNT', 'MONEY MONEY_TOP'],
  ['what Olmec\'s body needs inside one question about an item: nothing it calls writes there, no caller keeps anything there', 'BOX2 OL_ITEM_ORIGIN_X', 'DYN_NEAR_BITS OL_ITEM_ORIGIN_X', 'SIZE2 OL_ITEM_MATCH', 'COLOUR_SCRATCH OL_WAKE_HANDLED', 'DYN_LEFT OL_WAKE_HANDLED'],
  ['what MP0 to MP5 hold while game-hits.fth looks for the creature a thing has hit', 'FLIGHT_X MP0', 'FLIGHT_AREA_X MP1', 'FLIGHT_Y MP2', 'FLIGHT_AREA_Y MP3', 'FLIGHT_AREA_Y HIT_BY', 'FLIGHT_W MP4', 'FLIGHT_H MP5'],
  ['fields of a slot that creatures use in another way than things', 'OTIMERL MTIME', 'OTIMERH CWAIT', 'OANIM CPIC', 'OXF MSTAT', 'OYF CAT', 'OWIDTH MWIN0', 'OHEIGHT MWIN1'],
  ['parts of a longer one', 'H_GEAR_LO H_GEAR_HI', 'KALI_FAVOR FAVOUR_LO', 'KALI_FAVOR FAVOUR_HI'],
  ['hero contacts finish before the sprite list is drawn', 'CONTACT_HEAD DRAW_BOUNDS'],
  ['four tables of 64 behind each other, one loop over them in area-king.fth', 'OVXL OVXH', 'OVXL OVYL', 'OVXL OVYH'],
  ['scratch of the engine and of collide.fth, never at the same time', 'BOX2 DYN_NEAR_BITS', 'ORIG DYN_MIN', 'ORIG EDGE', 'DYN_MIN EDGE', 'END_EDGE DYN_MAX', 'DYN_MAX CELL', 'DYN_MAX LASTCELL'],
  ['scratch of collide.fth, for the edge above a broken cell after all movement: game-block.fth', 'CELL LEDGE_LOOK', 'LASTCELL LEDGE_AT', 'DYN_MAX LEDGE_LOOK', 'DYN_MAX LEDGE_AT'],
  ['collision and object-search scratch is available while offering sprite colours',
    ...'AX DELTA ORIG DYN_MIN EDGE END_EDGE DYN_MAX CELL LASTCELL LEDGE_LOOK LEDGE_AT FIRSTPERP LASTPERP PERP DIRECTION HIT ACTUAL DYN_INDEX DYN_BIT DYN_RECORD DYN_LEFT DYN_NEAR_COUNT OBJECT_TYPE OBJECT_FLAGS POINTX POINTY VIEWX VIEWY'.split(' ').map(n => 'COLOUR_SCRATCH ' + n)],
  ['IG-INIT sets both to 0', 'IG_PREV IG_DEBRIS_BUDGET', 'IG_REMOVED IG_DEBRIS_HEAD', 'IG_TREASURES IG_DEBRIS_TAIL', 'IG_DIRTY IG_AREA'],
  ['level 16 has no shopkeeper, the others no Olmec', 'BG_TILE_BASE MKTURN'],
  ['mine raster state and the Olmec call pointer are used in disjoint levels', 'REST_RASTER OLMEC_CALL_TARGET'],
  ['one between the levels, the other in play', 'TSLOT IG_BOUGHT'],
];
const [game, areas] = process.argv.slice(2), at = f => path.join(game, f);
const symbols = [at('game.sym'), at('more.sym'), at('light/light.sym'), ...['', '-big', '-giant', '-shop', '-boulder'].map(n => at(`mobs/mobs${n}.sym`)), path.join(areas, 'area-bank.sym')];
const ram = a => a >= 0x200 && a < 0x800 || a >= 0x6000 && a < 0x8000, places = new Map();
for (const f of symbols) for (const l of fs.readFileSync(f, 'latin1').trim().split('\n')) {
  const a = parseInt(l, 16), key = `${a} ${l.slice(5)}`;
  if (ram(a)) places.set(key, { a, name: l.slice(5), files: [...places.get(key)?.files ?? [], path.basename(f)] });
}
const inPlay = f => /^(rest-(dirty|raster)|king-sprites)\.asm$/.test(f) || f.endsWith('.fth') && !/test|demo|title|scores|credits|ending|between|totals/.test(f);
const sources = [at('src/forth/forth'), at('items'), at('mobs'), game, 'forth/forth'].flatMap(d => fs.readdirSync(d).filter(inPlay).map(f => path.join(d, f)));
const text = sources.map(f => fs.readFileSync(f, 'latin1').replace(/(^|\s)\\ .*$/gm, '').replace(/\( [^)]*\)/g, '')).join('\n'), length = new Map();
const uses = (name, n) => length.set(name, Math.max(length.get(name) ?? 0, n));
for (const m of text.matchAll(/^\s*(?:\w+:)?\s*(?:lda|ldx|ldy|sta|stx|sty|adc|sbc|cmp|cpx|cpy|and|ora|eor|inc|dec|asl|lsr|rol|ror|bit)\s+\(?([A-Za-z_]\w*)(?:\+(\d+))?/gm)) uses(m[1], +(m[2] ?? 0) + 1);
for (const m of text.matchAll(/#[<>]\(?([A-Za-z_]\w*)/g)) uses(m[1], 1);
const known = new Set([...places.values()].map(p => p.name)), words = text.split(/\s+/);
words.forEach((w, i) => { if (known.has(w)) if (/^(@|!|\+!)$/.test(words[i + 1])) uses(w, 2); else if (/^(C@|C!|\+|1\+|OVER|FILL|MOVE)$/.test(words[i + 1])) uses(w, 1); });
const list = [...places.values()].filter(p => length.has(p.name)).sort((p, q) => p.a - q.a), hex = a => '$' + a.toString(16).toUpperCase().padStart(4, '0');
const pair = (a, b) => [a, b].sort().join(' '), allowed = new Set(SHARED.flatMap(([, ...pairs]) => pairs.map(p => pair(...p.split(' '))))), met = new Set(), bad = [];
list.forEach((p, i) => { for (let j = i + 1; list[j]?.a < p.a + length.get(p.name); j++) {
  const q = list[j], key = pair(p.name, q.name);
  if (p.name === q.name) continue;
  met.add(key);
  if (!allowed.has(key)) bad.push(`${p.name} at ${hex(p.a)}, ${length.get(p.name)} bytes (${p.files}), and ${q.name} at ${hex(q.a)} (${q.files})`);
} });
if (list.length < 500) throw Error(`ram-check: only ${list.length} names found: the sources or .sym files have changed`);
if (bad.length) { console.error('Two names for the same RAM. Move one, or list them in compiler/ram-check.js if it is on purpose:\n  ' + bad.join('\n  ')); process.exit(1); }
const old = [...allowed].filter(p => !met.has(p));
console.log(`RAM: ${list.length} names, ${met.size} pairs share bytes on purpose${old.length ? `; no longer so, take them out of compiler/ram-check.js: ${old.join(', ')}` : ''}`);
