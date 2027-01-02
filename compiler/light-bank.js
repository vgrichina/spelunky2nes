#!/usr/bin/env node
'use strict';
// node compiler/light-bank.js src out: the light of dark levels as the game has it, bank 11 at A000 with its tables in bank 22 at CE00.
// src: the state of the engine's files that the game is built from; out: folder with game.sym (cross.js) of the game itself.
// The lighting is that of forth/tools/room-light.js, unchanged but for its tables, which move to its RAM, and for the words
// that only its test needs. Its strips and map edits are copies of the engine's words with the masks in them, so a level
// with light runs the engine's own code. The doors are at BFE8, three bytes each: LIT_BEGIN, LIT_STEP, LIT_SEEN, PREPARE_STAGE_DIRTY, PREPARE_DIRTY.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const TABLES = 0xCE00, COPIED = 0xC500, END = 0xD580, EXTRA = 0xDC40, EXTRA_SIZE = 0xC0;   // in bank 22, and where they come to be in PRG-RAM bank 2
const DOORS = ['LIT_BEGIN', 'LIT_STEP', 'LIT_SEEN', 'PREPARE_STAGE_DIRTY', 'PREPARE_DIRTY'];
module.exports = { TABLES, COPIED, END, DOORS };
if (require.main !== module) return;
const [src, out] = process.argv.slice(2), dir = path.join(out, 'light'), at = f => path.join(dir, f), F = 'forth/forth/';
fs.mkdirSync(dir, { recursive: true });
execFileSync(process.execPath, [path.resolve(src, 'forth/tools/room-light.js'), path.resolve(dir)], { cwd: src });
const read = f => fs.readFileSync(f, 'latin1');
const { assemble } = require(path.resolve(src, 'forth/tools/asm'));
const { THING } = require('./things').romThings();
const game = new Map(read(path.join(out, 'game.sym')).trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
// CODE words, and lists and colon words: those have no body for the assembler
const words = text => [...text.matchAll(/^CODE (\S+)[^\n]*\n([^]*?)^END-CODE\n?|^(?:LIST:|:) (\S+)\s[^]*?(?<=\s);[ \t]*(?:\\[^\n]*)?(?:\n|$)/gm)].map(m => ({ name: m[1] ?? m[3], text: m[0], body: m[2] }));
const hooks = read(path.join(src, F, 'light-hooks.fth')), engine = read(at('engine-light.fth')), light = read(path.join(src, F, 'light.fth')), own = read(F + 'game-light.fth');

// --- the tables ---
const PLACES = { L_REACH_TABLE: 0xCD00, L_STATIC_LO: 0xCDA0, L_STATIC_REACH_FIXED: 0xCE00, L_BITS: 0xCED0, L_NIB0: 0xCED8, L_NIB1: 0xCEE8, L_STATIC_HI: 0xCF00, L_LOOK_LO: 0xCF54, L_LOOK_HI: 0xCFA8,
  L_NIB3: 0xC500, L_PREFIX: 0xC510, L_ROW_RING: 0xD000, L_NT_PAGE: 0xD054, L_NT_LOW: 0xD0A8, L_BIT_COL: 0xD100, L_BYTE_COL: 0xD158, L_NIB2: 0xD1B0 };
const ram = Buffer.alloc(END - COPIED + EXTRA_SIZE);
const own0 = new Map([...hooks.matchAll(/^([0-9A-F]+) CONSTANT (\S+)/gm)].map(m => [m[2], parseInt(m[1], 16)]));
const hook = words(hooks), taken = [];
function reserve(name, start, end) {
  for (const [low, high, other] of taken) {
    if (start < high && end > low) throw Error(`${name} lies over ${other}`);
  }
  taken.push([start, end, name]);
}
for (const [name, a] of Object.entries(PLACES)) {
  const w = hook.find(w => w.name === name); if (!w) throw Error('no table ' + name);
  const bytes = assemble(name, w.body.split('\n').map((l, i) => [l, i + 1]), a, n => own0.get(n) ?? game.get(n));
  reserve(name, a, a + bytes.length);
  Buffer.from(bytes).copy(ram, a - COPIED);
}
// rings and radii, as forth/room-light-test.sh makes them
const radii2 = [-1, 1, 4, 9, 16, 20, 25, 36, 42, 49], put = (a, n) => { ram[a - COPIED] = n; };
for (const [shape, r2] of radii2.entries()) for (let dy = 0; dy < 16; dy++) put(0xC800 + shape * 16 + dy, r2 < dy * dy ? 255 : Math.floor(Math.sqrt(r2 - dy * dy)));
let ring = 0xC900;
for (let r = 1; r <= 12; r++) {
  const points = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r && (r === 1 || x * x + y * y > (r - 1) * (r - 1))) points.push([x, y]);
  points.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1] || a[1] - b[1] || a[0] - b[0]);
  const i = 176 + r;
  put(0xC500 + i, ring & 255); put(0xC600 + i, ring >> 8); put(0xC700 + i, points.length);
  for (const [x, y] of points) { put(ring++, x + 16); put(ring++, y + 16); }
}
if (ring > 0xCD00) throw Error('too many rings');
for (const page of [0xC500, 0xC600, 0xC700]) reserve('ring descriptors', page + 177, page + 189);
reserve('shape and distance tables', 0xC800, 0xC8B1);
reserve('ring points', 0xC900, ring);
reserve('object light types', 0xD1C0, 0xD2C0);
reserve('live lighting state', 0xD2C0, 0xD400);
for (let dy = 0; dy <= 12; dy++) put(0xC800 + dy, Math.floor(Math.sqrt(144 - dy * dy)));
for (let d = 0; d <= 160; d++) {
  const r = (96 - 64 * Math.min(.9, d / 160)) / 8; let best = 1;
  for (let i = 2; i < 10; i++) if (Math.abs(Math.sqrt(radii2[i]) - r) < Math.abs(Math.sqrt(radii2[best]) - r)) best = i;
  put(0xC810 + d, best);
}
const type = (name, n) => { const t = name === 'ghost' ? 0xE3 : THING[name] ?? game.get(name); if (t === undefined) throw Error('no type ' + name); put(0xD1C0 + t, n); };
for (const [name, n] of [['IT_FLARE', 1], ['flareCrate', 2], ['IT_EXPLOSION', 3], ['ghost', 4], ['IT_LAMPITEM', 5], ['scarab', 6]]) type(name, n);
for (let t = 0xEA; t < 0xEE; t++) put(0xD1C0 + t, 6);     // ropes: they are long

// --- the code ---
const fixed = ['MOD30', 'SCROLL_REGS', 'PUT_COL', 'BACKDROP_TILE'];
const copies = ['FETCH_TILE', 'LOAD_COL', 'LOAD_ROW', 'LOAD_COL2', 'LOAD_ROW2', 'STREAM', 'PREPARE_DIRTY', 'PREPARE_STAGE_DIRTY', 'INIT_SCREEN'];
const drop = new Set([...Object.keys(PLACES), 'LIGHT_PUT', 'LIGHT_ENTER', 'LIGHT_LEAVE', 'LIGHT_LOAD_TABLES', 'LIGHT_COMMIT_DIRTY', 'LIGHT-SOURCE', 'LIGHT-HERO-RADIUS', 'LIGHT-LAMP', 'LIGHT-SETTLE', 'LIGHT-REMOVE', 'LIGHT_PREPARE', 'LIGHT-OFF', 'L_SOURCE_ROWS', 'L_FREE_LAMP', 'L-POINT?', 'L-TRIPLE', 'L-RECORD!']);
const keep = text => words(text).filter(w => !drop.has(w.name)).map(w => w.text).join('');
const engineWords = words(engine), engineText = copies.map(n => (engineWords.find(w => w.name === n) ?? (() => { throw Error('no ' + n); })()).text).join('');
const unused = "CODE L_STRIP_CLEAR \\ a strip without light: never here\n  rts\nEND-CODE\n";
const lightWords = keep(light)
  .replace('CODE LIGHT-CLEAR-SOURCES', 'CODE LIGHT_CLEAR_SOURCES')
  .replace(/(\.fast )(KEEP|RESTART)-SCAN\b/g, '$1$2-REVISIT');
const body = 'HEX\nCODE RAM_ALIAS\n  sta MAPPER_BANK\n  sta $5116\n  rts\nEND-CODE\n' + keep(hooks).replace(/^CODE L_STRIP_CLEAR\n[^]*?^END-CODE\n/m, () => unused) + engineText + keep(read(path.join(src, F, 'room-light-banks.fth'))) + 'HEX\n' + [...light.matchAll(/^CAM[XY] 1 \+ CONSTANT L_CAM[XY]_HI$/gm)].map(m => m[0] + '\n').join('') + lightWords + 'DECIMAL\n' + own;
// These words share the copied table space. Link their Forth and assembler together.
const HOLES = {
  GL_SLOT_COVER: 0xC520, GL_WAY: 0xC600, GL_CHECK_COVER: 0xC680, GL_SMASH_LIGHT: 0xC6BD,
  GL_DROP: 0xC701, L_BACKDROP_TILE: 0xC780, GL_COVER: 0xC7BD, L_DARK_COLUMN: 0xC7E0, GL_QUARTER: 0xC7F1,
  GL_LEVEL_ITEMS: 0xCC74, L_SET_LIST: 0xCCD4, L_CHUNK_RESULT: 0xCCEE,
  GL_SCAN_CELLS: 0xD400, L_SCAN_CIRCLE_ROW: 0xD500, L_VISIBLE: 0xD54B, GL_BEGIN_EVENTS: 0xD567,
  GL_ADD: EXTRA, GL_FIND: EXTRA + 0x54,
};
const made = new Set([...words(body).map(w => w.name), ...[...body.matchAll(/\bCONSTANT (\S+)/g)].map(m => m[1])]);
const rules = [...new Set([...body.matchAll(/^\s*\.fast \S+ (\S+)/gm)].map(m => m[1]))];
const source = body + '\n' + rules.map(f => read(path.join('forth/stitch', f))).join('\n');
const numbers = [...own0].filter(([n]) => !made.has(n)), names = new Set(source.replace(/\\ .*$/gm, '').match(/[A-Za-z_]\w*/g));
const consts = new Map([...numbers, ...Object.entries(PLACES)]);
for (const n of names) if (n.length > 1 && !made.has(n) && !consts.has(n) && game.has(n)) consts.set(n, game.get(n));
for (const [n, t] of [['IT_LAMP', 'lamp'], ['IT_LAMPRED', 'lampRed'], ['IT_FLARECRATE', 'flareCrate']]) consts.set(n, THING[t]);
const { KIND } = require('./kinds').romKinds(true);
const templeLooks = require('../build/art/temple/looks.json');
for (const [name, value] of Object.entries({
  GL_SPEAR: KIND.spearTop, GL_SMASH: KIND.smashTrap, GL_LAVA: KIND.lavaTop, GL_SPURT: KIND.lavaSpurt,
  GL_LIT_SPEAR: templeLooks.sSpearTrapLit, GL_LIT_SMASH: templeLooks.sSmashTrapLit,
})) consts.set(name, value);
consts.set('L_BACKDROP_READY', 0xDD80).set('L_SAVED_BANK', 0xD3F5).set('LIGHT_DATA', 128 | require('./game-bank').PRG.more)
  .set('LIGHT_TABLES', TABLES).set('LIGHT_CHUNKS', (0xD2C0 - COPIED) / 64)
  .set('LIGHT_CODE_SRC', TABLES + 0xD400 - COPIED).set('LIGHT_CODE_DST', 0xD400).set('LIGHT_CODE_CHUNKS', (END - 0xD400) / 64)
  .set('LIGHT_EXTRA_SRC', TABLES + END - COPIED).set('LIGHT_EXTRA_DST', EXTRA).set('LIGHT_EXTRA_CHUNKS', EXTRA_SIZE / 64);
for (const n of [...fixed, 'SHOW-CREATURES']) { const a = game.get(n); if (fixed.includes(n) && !(a >= 0x8000 && a < 0xA000 || a >= 0xE000)) throw Error(n + ' is not where the light can call it: ' + a?.toString(16)); }
fs.writeFileSync(at('all.fth'), 'HEX\n' + [...consts].map(([n, v]) => v.toString(16).toUpperCase().padStart(4, '0') + ' CONSTANT ' + n + '\n').join('') + [...hooks.matchAll(/^L_(?:FAST_TEMP|WANTED|ACTIVE)(?: [0-9] \+)? CONSTANT \w+$/gm)].map(m => m[0] + '\n').join('') + body + 'HEX\nCODE MAIN\n' + DOORS.map(n => '  jmp ' + n + '\n').join('') + 'END-CODE\n');
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw Error('cross.js has changed: ' + a); return s.replace(a, () => b); };
let link = read(path.join(src, 'forth/tools/cross.js')).replace(/^#!.*\n/, '');
link = swap(link, "require('./asm')", `require(${JSON.stringify(path.resolve(src, 'forth/tools/asm'))})`);
link = swap(link, 'const ORG = 0x8000, SIZE = 0x4000', 'const ORG = 0xA000, SIZE = 0x1FE8');
link = swap(link, 'Buffer.alloc(0x8000)', 'Buffer.alloc(0x10000)');
link = swap(link, "    cell(5);\n    if (w.kind === 'code')", "    if (w.byNumber) cell(5); else w.xt -= 2;\n    if (w.kind === 'code')");   // a mark before the code only where a list calls it by its number
link = swap(link, 'let interpreter = 0;', 'for (const w of words) if (isThreaded(w)) { w.byNumber = true; for (const s of w.steps) { const x = s.w ?? s.v; if (x?.kind) x.byNumber = true; } }\nlet interpreter = 0;');
if (link.split("__dirname, '../stitch'").length !== 3) throw Error('cross.js has changed: stitch');
link = link.replaceAll("__dirname, '../stitch'", JSON.stringify(path.resolve('forth/stitch')));
const ramWords = JSON.stringify(HOLES);
link = swap(link, 'let interpreter = 0;', `const ramWords = ${ramWords}, ramCode = {};
let interpreter = 0;`);
link = swap(link, 'xtOf(w) + 2 : undefined;', '(ramWords[n] ? ramWords[n] + (w.byNumber ? 2 : 0) : xtOf(w) + 2) : undefined;');
link = swap(link, 'const b = (...bytes)', 'let ramLimit;\nconst b = (...bytes)');
link = swap(link, 'if (here >= part[now].end)', 'if (here >= (ramLimit ?? part[now].end))');
link = swap(link, '  const from = here;\n  let xtAt;', `  const romCursor = here, inRam = ramWords[w.name];
  if (inRam) {
    here = inRam - ORG;
    ramLimit = (inRam < ${EXTRA} ? ${END} : ${EXTRA + EXTRA_SIZE}) - ORG;
  }
  const from = here;
  let xtAt;`);
link = swap(link, '  if (!used.has(w)) interpreter += here - from;', `  if (inRam) {
    ramCode[w.name] = [inRam, org()];
    here = romCursor;
    ramLimit = undefined;
  }
  if (!used.has(w)) interpreter += here - from;`);
link = swap(link, 'fs.writeFileSync(outFile, img.subarray(0, here));', `fs.writeFileSync(outFile, img.subarray(0, here));
fs.writeFileSync(${JSON.stringify(at('ram-code.bin'))}, img.subarray(${COPIED} - ORG, ${EXTRA + EXTRA_SIZE} - ORG));
fs.writeFileSync(${JSON.stringify(at('ram-code.json'))}, JSON.stringify(ramCode));`);
fs.writeFileSync(at('link.js'), link);
execFileSync(process.execPath, [at('link.js'), '--release', path.join(src, 'forth/vm/6502.hex'), path.join(out, 'vm.bin'), at('light.img'), ...['core', 'lang'].map(n => path.resolve(F, n + '.fth')), at('all.fth')], { stdio: 'inherit' });
const sym = new Map(read(at('light.sym')).trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const ramCode = fs.readFileSync(at('ram-code.bin'));
for (const [name, [a, end]] of Object.entries(JSON.parse(read(at('ram-code.json'))))) {
  const offset = a < EXTRA ? a - COPIED : END - COPIED + a - EXTRA;
  reserve(name, a, end);
  ramCode.copy(ram, offset, a - COPIED, end - COPIED);
}
fs.writeFileSync(at('tables.bin'), ram);
const bank = Buffer.alloc(0x2000), image = fs.readFileSync(at('light.img')); image.copy(bank);
DOORS.forEach((n, i) => { bank[0x1FE8 + 3 * i] = 0x4C; bank.writeUInt16LE(sym.get(n), 0x1FE9 + 3 * i); });
fs.writeFileSync(at('bank.bin'), bank);
