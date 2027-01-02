#!/usr/bin/env node
'use strict';
// node compiler/game-link.js src out: what forth/game.sh needs to link the items' code into the game. src = folder with one state of the sources.
//   out/items/*.fth  the parts of items.fth and the tables of names and kinds, as forth/item-game.sh makes them for its own test
//   out/items/hero-near.fth, hero-far.fth  hero.fth in two parts, for the fixed side and for bank 25, where his tables are too
//   out/link.banks, out/link.options   the banks at C000 and what lies in them, for --banks of forth/tools/cross.js
// node compiler/game-link.js --banks out: out/items-18.bin, -19, -20, -25, -26, -27 from what the linker wrote, with the jumps at their ends
// The items' words get a way in that puts the caller's bank back; those of bank 21 the short one (HOME), unless items call them.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const liveBridge = require('../tools/live-bridge');
const { withBallAndChain } = require('./hero-later');
const [first, second] = process.argv.slice(2), K8 = 0x2000, HERO_TABLES = 0x4D0;   // bytes for the hero's tables at the start of bank 25
const COLD = 123, COLD_STEP = 124;
const COLD_STEP_DOORS = [
  [0x1F82, 'FX_CATCHES'],
  [0x1F85, 'GB_REVIVE'],   // only with the ankh; bank 67 is full
  [0x1F88, 'GHOST_GEMS_INIT'], [0x1F8B, 'GHOST_GEMS'],   // bank 7 is full
  [0x1F8E, 'CAMERA_MOVES'],   // once a step; bank 21 is full
  [0x1F91, 'MOBS-BLAST-BOX'],   // only when something explodes; bank 123 is full
  [0x1F94, 'NOISE'],   // once a step; bank 21 is full
  [0x1F97, 'SHOP_INIT'],
  [0x1F9A, 'IG_CARRY'], [0x1F9D, 'FX_HERO_RED'], [0x1FA0, 'FX_BLOODY'],
  [0x1FA3, 'LEVEL-FADE-OUT'], [0x1FA6, 'LEVEL-PUBLISH'],
  [0x1FA9, 'FX_CAVE_BLOW'], [0x1FAC, 'FX_COUNT_BEAST'], [0x1FAF, 'FX_LAVA_KEEPER'],
  [0x1FB2, 'RARE_SHOW_BODY'],
  [0x1FB5, 'FX_HERO_BURN'], [0x1FB8, 'IG_STICK_ARROW'], [0x1FBB, 'IG-TERRAIN-BREAK'], [0x1FBE, 'FX_SCENE'], [0x1FC1, 'CONTACT_QUEUE'],
  [0x1FC4, 'FX_CELL'], [0x1FC7, 'FX_MANTRAP'], [0x1FCA, 'FX_LAVA_ACTOR'], [0x1FCD, 'FX_MANTRAP_END'], [0x1FD0, 'CONTACT_FLUSH'],
  [0x1FD3, 'FX_ICE_DRIP'],
  [0x1FD6, 'GONE_BODY'], [0x1FD9, 'FIND-HEADS'], [0x1FDC, 'PRACTICE_ROUTE'], [0x1FDF, 'AT_EXIT'],
  [0x1FE2, 'CLEAR-RAM'], [0x1FE5, 'NEW-GAME'], [0x1FE8, 'SIZES'], [0x1FEB, 'RUBBLE'], [0x1FEE, 'IG-BRICK-VALUES'],
  [0x1FF1, 'FLARES-OUT'], [0x1FF4, 'TOUCH_SPEEDS'], [0x1FF7, 'GOES_OUT'], [0x1FFA, 'BLOCK_OUT'], [0x1FFD, 'FX_ITEMS_GET'],
];
const COLD_GAME = [
  [0x1FA6, 'FX_IMPACT'],
  [0x1FA9, 'FX-JAR'],
  // Level transitions and loot transactions use the existing C000 cold calls.
  [0x1FAC, 'FX_LANDS'], [0x1FAF, 'FX_SPILL'], [0x1FB2, 'FX_ROPE_FIRE'], [0x1FB5, 'FX_AREA_ACTOR'], [0x1FB8, 'FX_BOMB_WATER'], [0x1FBB, 'FX_GIFT'], [0x1FBE, 'FX_AREA'], [0x1FC1, 'FX_JET'], [0x1FC4, 'IG-INIT'], [0x1FCA, 'BLOCKS-START'], [0x1FCD, 'LEAVE-WITH'], [0x1FD0, 'NEW-CAVE'], [0x1FD3, 'FX_ICON'], [0x1FD6, 'IG-VALUE'],
  [0x1FD9, 'FX_FLARE'], [0x1FDC, 'IMPALED'], [0x1FDF, 'SQUASHED'], [0x1FE2, 'CLIMBS'], [0x1FE5, 'FX_SWIM_FRAME'], [0x1FE8, 'FX_CREATURE_HIT'], [0x1FEB, 'NEW_SEED'], [0x1FF1, 'HUD_KIT'], [0x1FF4, 'HUD_SEED'], [0x1FF7, 'IG-FREE'], [0x1FFD, 'MOBS-ITEM-SPAWN']],
  COLD_DRAW = [[0x0FE8, 'PUT_SIGNS'], [0x0FEB, 'PUT_SPEARS'], [0x0FEE, 'PUT_COMPASS'], [0x0FF1, 'JET_ORIGIN'], [0x0FF4, 'H_LEASH'], [0x0FF7, 'BALL_PULLS'], [0x0FFA, 'PUT_CHAIN'], [0x0FFD, 'EFFECTS_FROM']];
const swap = (s, from, to) => { if (!s.includes(from)) throw Error('game-link: the source has changed: ' + from.slice(0, 80)); return s.replace(from, () => to); };

if (first === '--cold') {
  const file = process.argv[4], rom = fs.readFileSync(file);
  for (const [bank, name] of [[COLD, `cold-${COLD}.bin`], [COLD_STEP, `items-${COLD_STEP}.bin`]]) {
    const at = 16 + bank * K8, page = rom.subarray(at, at + K8), bytes = fs.readFileSync(path.join(second, name));
    if (page.length !== K8 || page.some(Boolean) || bytes.length !== K8) throw Error(`bank ${bank} unavailable`);
    bytes.copy(page);
  }
  fs.writeFileSync(file, rom);
  return;
}

if (first === '--banks') {
  const out = second, sym = new Map(fs.readFileSync(path.join(out, 'game.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
  const banks = [['2', 18, [[0x1FEE, 'OL_CONTACT_PIXELS'], [0x1FF1, 'IG_REGISTER_SLOT'], [0x1FF4, 'IG_ACTION_PHASE'], [0x1FF7, 'IG_MOTION_PHASE'], [0x1FFA, 'OL_SCALE_CONTACT'], [0x1FFD, 'IG-STEP']]],
    ['3', 19, [[0x1FEB, 'OL_CONTACT_NEAR'], [0x1FEE, 'IG_LOOK'], [0x1FF1, 'OL-GOLD'], [0x1FF4, 'OL_ITEM_EMBEDDED'], [0x1FF7, 'IG-SPECIAL-TICK'], [0x1FFA, 'IG-ACTIONS'], [0x1FFD, 'IG-POST-STEP']]], ['4', 20, [[0x1FF7, 'KEY-WORK'], [0x1FFA, 'IG_ROPE_CELL'], [0x1FFD, 'IG-FLUSH-DEBRIS']]], ['5', 25, []], ['9', 28, [[0x1FE2, 'IDOL_OUT'], [0x1FE8, 'KEY_FITS'], [0x1FEB, 'RARE_STEP'], [0x1FEE, 'RARE_SHOW'], [0x1FF1, 'RARE_LIST'], [0x1FF4, 'ARMS-BUSY'], [0x1FF7, 'BOW_FIRE'], [0x1FFA, 'ARMS_USE'], [0x1FFD, 'ARMS_STEP']]], ['10', 29, [[0x1FDF, 'SHOP_SKIP_DEBRIS'], [0x1FE2, 'BLAST_WAKE'], [0x1FE8, 'GHOST-COMES'], [0x1FEB, 'ALTAR-WALL'], [0x1FEE, 'TELEPORT'], [0x1FF1, 'ALTAR-WORK'], [0x1FF4, 'ALTAR_DROP'], [0x1FF7, 'ALTAR_BREAK'], [0x1FFA, 'ALTAR_BLAST'], [0x1FFD, 'ALTAR_STEP']]], ['6', 26, [[0x1FD3, 'SHOP-ANGER'], [0x1FD6, 'SHOP_SETTLE'], [0x1FD9, 'SHOP_STEAL'], [0x1FDC, 'SHOP_COST'], [0x1FE2, 'BULLET_FIRST'], [0x1FE5, 'SHOP_PICK'], [0x1FE8, 'SHOP_WALL'], [0x1FEB, 'SHOP_DIE'], [0x1FEE, 'SHOP_PAY'], [0x1FF1, 'SHOP_END'], [0x1FF4, 'SHOP_BEFORE'], [0x1FF7, 'SHOP_AFTER'], [0x1FFA, 'IG_SUNK'], [0x1FFD, 'IG_LOOK_HOME']]], ['7', 27, [[0x1FF4, 'KEEP_LIST']]], ['11', 7, []], ['14', COLD_STEP, COLD_STEP_DOORS]];
  const tables = banks.map(([, bank, doors]) => [bank, doors]);
  tables.push([COLD, [...COLD_GAME, ...COLD_DRAW]]);
  for (const [bank, doors] of tables) {
    const sorted = [...doors].sort(([a], [b]) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      const [previous, other] = sorted[i - 1], [at, name] = sorted[i];
      if (at < previous + 3) throw Error('bank ' + bank + ' door overlap at $' + at.toString(16).toUpperCase() + ': ' + other + ' and ' + name);
    }
  }
  const said = [];
  const door = (all, at, name, lo, hi) => {
    const a = sym.get(name);
    if (!(a >= lo && a < hi)) throw Error('no door ' + name);
    all.set([0x4C, a & 255, a >> 8], at);
  };
  fs.renameSync(path.join(out, 'game.bank8'), path.join(out, 'draw-5.bin')); said.push(`bank 5: ${fs.statSync(path.join(out, 'draw-5.bin')).size} of 3328`);
  for (const [n, bank, doors] of banks) {
    const file = path.join(out, 'game.bank' + n), code = fs.readFileSync(file), all = Buffer.alloc(K8);
    const room = doors[0]?.[0] ?? K8, start = bank === 25 ? HERO_TABLES : 0;
    if (start + code.length > room) throw Error(`bank ${bank} is too full: ${start + code.length}`);
    code.copy(all, start);
    if (start) fs.readFileSync(path.join(out, 'items/hero-tables.bin')).copy(all);
    for (const [at, name] of doors) door(all, at, name, 0xC000, 0xE000);
    fs.writeFileSync(path.join(out, `items-${bank}.bin`), all);
    fs.rmSync(file);
    said.push(`bank ${bank}: ${start + code.length} of ${room}`);
  }
  // The lower half is mapped at A000 to draw with the regular C000 frames still in place.
  // The upper half is mapped at C000 for the blast and spawn routines.
  const cold = Buffer.alloc(K8);
  for (const [suffix, offset, doors, lo, hi] of [[12, 0x1000, COLD_GAME, 0xD000, 0xE000], [13, 0, COLD_DRAW, 0xA000, 0xB000]]) {
    const code = fs.readFileSync(path.join(out, `game.bank${suffix}`));
    if (offset + code.length > doors[0][0]) throw Error(`bank ${COLD} overflows at ${lo.toString(16)}`);
    code.copy(cold, offset);
    for (const [at, name] of doors) door(cold, at, name, lo, hi);
    said.push(`bank ${COLD} at ${lo.toString(16)}: ${code.length} bytes plus doors`);
  }
  fs.writeFileSync(path.join(out, `cold-${COLD}.bin`), cold);
  console.log(said.join(', '));
  return;
}

const src = first, out = second, DRAW = 0xF00, DRAW_END = 0x1C00, dir = path.join(out, 'items'), read = f => fs.readFileSync(path.join(src, f), 'latin1');
const write = (f, s) => fs.writeFileSync(path.join(dir, f), s, 'latin1');
fs.mkdirSync(dir, { recursive: true });
// The game supplies the palette pointer and draws the mine heart in the HUD.
// Hold the level's palette in PRG-RAM bank 3 until the first vblank of VIEW.
let engine = swap(read('forth/forth/engine.fth'), `  lda #$3F
  sta $2006
  lda #0
  sta $2006
  ldy #0
pal: lda $C500,y
  sta $2007
  iny
  cpy #32
  bne pal`, `  lda #3
  sta $5115
  ldy #0
pal: lda (PTR),y
  sta LEVEL_PALETTE,y
  iny
  cpy #32
  bne pal
  lda #$81
  sta $5115`);
// Game callers already switch rendering off in vblank before SETUP.
engine = swap(engine, '  sta LOADMASK\n  sta $2001\n  sta $4010', '  sta LOADMASK\n  sta $4010');
// Lady Xoc's eyes borrow two sprite inks, in the NMI that takes their OAM: city-ink.asm. The bank at 8000 was full, so the
// call takes the room and the cycles of loads that were made twice, here and in the pads and the camera.
engine = swap(engine, `  beq legacy_dma
  jsr SPRITE_CHR_SEND
legacy_dma:
`, `  beq legacy_dma
  lda XOC_INK
  beq plain_chr
  ldx MAPPER_BANK
  lda #CITY_LEVEL_BANK
  sta $5116
  jsr CITY_INK_ENTRY
  stx $5116
plain_chr: jsr SPRITE_CHR_SEND
legacy_dma:
`);
engine = swap(engine, '  sta OAMREADY\n  sta ATOMIC', '  sta OAMREADY\n  sta XOC_INK\n  sta ATOMIC');
const restDirty = /^CODE PREPARE_DIRTY\n([^]*?)^END-CODE/m.exec(engine);
if (!restDirty) throw Error('game-link: no dirty preparation for the gameplay renderer');
const fetchTile = /^CODE FETCH_TILE[^\n]*\n([^]*?)^END-CODE/m.exec(engine);
if (!fetchTile) throw Error('game-link: no tile reader for the gameplay renderer');
write('rest-dirty.asm', fs.readFileSync('forth/forth/rest-dirty.asm', 'latin1') + '\nFETCH_TILE:\n' + fetchTile[1]);
const iceArt = name => fs.readFileSync(path.join('build/art/ice/window', name));
const iceBlock = JSON.parse(iceArt('sprites.json')).sBlock;
const blockPage = iceBlock.page ? '-' + iceBlock.page : '';
const blockFrames = iceArt('frames' + blockPage + '.bin');
const blockFrame = iceBlock.frames[0];
const blockAt = blockFrames.readUInt16LE(1 + 2 * blockFrame);
const blockCount = blockFrames[blockAt];
const blockMask = iceArt('frame-masks' + blockPage + '.bin')[blockFrame] & 0x60;
const fixedBlock = iceArt('frame-banks' + blockPage + '.bin')[blockFrame] === 255;
const blockPieces = Array.from({length: blockCount}, (_, i) => [...blockFrames.subarray(blockAt + 1 + i * 4, blockAt + 5 + i * 4)]);
const blockStores = (offset, first = 0, step = 1) => blockPieces
  .map((_, i) => i >= first && (i - first) % step === 0 ? `  sta OAM+${4 * i + offset},x` : '')
  .filter(Boolean).join('\n');
const blockCode = blockPieces.flatMap(([, tile, attr], i) => [
  `  lda #${tile}\n  sta OAM+${4 * i + 1},x`, `  lda #${attr}\n  sta OAM+${4 * i + 2},x`
]).join('\n');
const kingCalls = fs.readFileSync('forth/forth/king-sprite-calls.fth', 'latin1').replace(
  /CODE KING_ICE_BLOCK[^]*?END-CODE/, code => (blockCount === 2 || blockCount === 4) && fixedBlock &&
    blockPieces.every(([y,,,x], i) => y === 0 && x === (i & 1) * 8)
    ? code.replace('BLOCK_MASK', String(blockMask)).replace('BLOCK_ART', blockCode)
      .replace('BLOCK_TOP', blockStores(0)).replace('BLOCK_LEFT', blockStores(3, 0, 2))
      .replace('BLOCK_RIGHT', blockStores(3, 1, 2)).replace('BLOCK_LIMIT', String(256 - 4 * blockCount))
      .replace('BLOCK_SIZE', String(4 * blockCount))
    : 'CODE KING_ICE_BLOCK\n  jmp $FFF5\nEND-CODE');
engine = swap(engine, restDirty[0], `${kingCalls}
CODE PREPARE_DIRTY
  lda QCOUNT
  ora REST_RASTER
  bne work
  sta QREADY
  rts
work:
  lda #$B7
  sta $5115
  jsr $A000
  lda #$81
  sta $5115
  rts
END-CODE`);

// --- the parts of the items' sources ---
const { THING, things } = require('./things').romThings(), { KIND, kindFlags } = require('./kinds').romKinds();
const looks = JSON.parse(fs.readFileSync(path.join(out, 'art/looks.json'), 'utf8')), name = (p, n) => `${p}_${n.toUpperCase()}`;
const RUNTIME = { SPIDER: 0xE0, GOLDCHUNK: 0xE7, BOMB: 0xE8, EXPLOSION: 0xE9, ROPETHROW: 0xEA, ROPEEND: 0xEB, ROPETOP: 0xEC, ROPE: 0xED, ARROW: 0xEE, EMERALD: 0xEF, SAPPHIRE: 0xF0, RUBY: 0xF1, DIAMOND: 0xF2, MATTOCKHEAD: 0xF3, KAPALA: 0xF4, FLARE: 0xF5, UDJATEYE: 0xF6, BALL: 0xF7, LOOSEROPE: 0xF8, FROGBOMB: 0xF9, LAMPITEM: 0xFA, LAMPREDITEM: 0xFB, FISHBONE: 0xFC, SCEPTRE: 0xFD, CROWN: 0xFE, ANKH: 0xFF };   // also those of the last three that lie in a level: KNOWN-ONLY of game-start.fth
write('item-types.fth', ['DECIMAL', ...Object.entries(THING).filter(([n]) => !(n.toUpperCase() in RUNTIME)).map(([n, v]) => `${v} CONSTANT ${name('IT', n)}`), ...Object.entries(KIND).map(([n, v]) => `${v} CONSTANT ${name('IK', n)}`),
  `${things.length} CONSTANT IT_THING_COUNT`, `${looks.sBrickGold} CONSTANT IT_BRICK_GOLD_LOOK`, `${looks.sBrickGoldBig} CONSTANT IT_BRICK_BIG_LOOK`,
  ...Object.entries(RUNTIME).map(([n, v]) => `${v} CONSTANT IT_${n}`),
  `CODE IG_CANONICAL\n  cmp #${things.length}\n  bcs done\n  tay\n  lda aliases,y\ndone: rts\naliases: .byte ${things.map(t => things.find(u => u.object === t.object).id).join(' ')}\nEND-CODE`, ''].join('\n'));
write('kind-flags.fth', `DECIMAL\n${require('./game-areas').TABLES} CONSTANT IG_KIND_FLAGS\n`);   // in RAM, see game-areas.js
const flags = s => s.replace(/\$C540/g, 'IG_KIND_FLAGS');
// Entity motion can read below the visible grid. CELL_PTR remains bounded by the visible rows.
write('collide.fth', flags(read('forth/forth/collide.fth')));
{ // the light of dark levels: its bytes for the interrupt, and what sends its runs. Before the changed cells: those may have changed after the light was made. The rest is compiler/light-bank.js
  execFileSync(process.execPath, [path.resolve(src, 'forth/tools/room-light.js'), path.resolve(dir)], { cwd: src });
  const light = fs.readFileSync(path.join(src, 'forth/forth/light-hooks.fth'), 'latin1'), put = /^CODE LIGHT_PUT\n[^]*?^END-CODE\n/m.exec(light)[0];
  const names = [...light.matchAll(/^[0-9A-F]+ CONSTANT (\S+)\n/gm)].filter(m => new RegExp(`\\b${m[1]}\\b`).test(put)).map(m => m[0]).join('');
  const own = Object.entries({ LIGHT_HIDES: 0x5FA, LIGHT_GIVEN: 0x5FB, L_RUNS: 0x5FC, L_TOTAL: 0x5FD, L_ENABLED: 0x5FE, L_TILE_ROWS: 0x5FF }).map(([n, a]) => `${a.toString(16)} CONSTANT ${n}\n`).join('');   // after the last variable
  engine = swap(engine, '\nCODE NMI\n', '\nHEX\n' + own + names + put + 'CODE NMI\n');
  write('engine.fth', swap(engine, 'norow: jsr PUT_DIRTY\n', 'norow: jsr LIGHT_PUT\n  jsr PUT_DIRTY\n'));
}
let itemSource = flags(read('forth/forth/items.fth'));
itemSource = swap(itemSource, 'broad: jsr ITEM_BOX\n  jsr ITEM_MOTION_SMALL_GRID',
  'broad: jsr ITEM_BOX\n  lda IG_LEVEL\n  cmp #16\n  bne small_grid\n' +
  '  lda #$D9\n  sta $5115\n  jsr $BE60\n  lda #$81\n  sta $5115\n  lda DYN_NEAR_COUNT\n  jmp candidates\nsmall_grid: jsr ITEM_MOTION_SMALL_GRID');
const items = itemSource, marks = ['CODE ITEM_BOX', 'CODE ITEM_MOTION', '\\ Lifecycle primitives', 'CODE ITEM_STOP_SLOT'].map(m => items.indexOf(m));
if (marks.some((m, i) => m < 0 || (i && m <= marks[i - 1]))) throw Error('game-link: items.fth has changed');
// words that hand over numbers in A stay on one side with those that call them: a call into another bank loses A
let scales = '';
['item-clock', 'item-motion', 'item-motion-bank', 'item-lifecycle-basic', 'item-lifecycle'].forEach((f, i) => write(f + '.fth', (i ? 'HEX\n' : '') + (i === 2 ? scales : '') + items.slice(marks[i - 1] ?? 0, marks[i]).replace(/^CODE ITEM_SCALE_[XY]\b[^]*?^END-CODE\n/gm, t => { scales += t; return ''; })));
const call = read('forth/forth/item-call.fth'), call2 = call.replace(/^CODE (IG_MOVE_NATIVE|ITEM-GAME-INIT)\b[^]*?^END-CODE\n/gm, '');   // the game calls IG-INIT where it lies
if (call2.split('END-CODE').length !== call.split('END-CODE').length - 2 || scales.split('END-CODE').length !== 3) throw Error('game-link: item-call.fth or items.fth has changed');
write('item-call.fth', call2);
const move = 'CODE IG_MOVE_NATIVE \\ X = slot, A = contact bits; all of it is in this bank\n  jmp ITEM_MOTION\nEND-CODE\n';

// what the game must hear from the items: a thrown one that hits a creature, treasure for the count after the level, sounds; and only what lies
// where the picture of its cell shows it becomes part of the background
const hook = (f, ...changes) => write(f, changes.reduce((s, [a, b]) => swap(s, a, b), read('forth/forth/' + f)));
hook('mobs-call.fth', ['CODE CREATURE_HIT ', 'CODE CREATURE_HIT_BODY '],
  ['  lda #$8F\n  jsr MOBS_BANK\n  jsr $DFFD\n  beq done', '  lda #0\n  sta CONTACT_HEAD\n  lda #$8F\n  jsr MOBS_BANK\n  jsr $DFFD\n  beq done'],
  ['done: lda $702E', 'done: lda CONTACT_HEAD\n  beq swept\n  lda #$FC\n  jsr MOBS_BANK\n  jsr $DFD0\nswept: lda $702E']);
const finds = fs.readFileSync(path.join(out, 'mobs/mobs-boxes.fth'), 'latin1');   // the boxes of the creatures, as MFINDS of mobs-shop.fth has them
const hits = ['FX', 'FY', 'FW', 'FH'].map(n => { const t = new RegExp(`^CODE ${n}\n[^]*?^END-CODE\n`, 'm').exec(finds); if (!t) throw Error('game-link: no table ' + n); return t[0].replace(n, 'HIT_' + n).replace(/\.byte \S+/, '.byte ' + { FX: 4, FY: 16, FW: 15, FH: 15 }[n]); }).join('') + fs.readFileSync('forth/forth/game-hits.fth', 'latin1');
hook('item-call.fth', ['CODE SHOP-INIT\n  ldy #$FC\n  lda #$9B\n', 'CODE SHOP-INIT\n  ldy #$96\n  lda #$FC\n']);   // once in a level: bank 124 has room

// MFINDS can only accept origins inside these bounds, expressed modulo 256.
const hitBoxes = Object.fromEntries(['FX', 'FY', 'FW', 'FH'].map(name => {
  const body = new RegExp(`^CODE ${name}\\n([^]*?)^END-CODE`, 'm').exec(finds)[1];
  return [name, [...body.matchAll(/\d+/g)].map(([value]) => Number(value))];
}));
const { FX, FY, FW, FH } = hitBoxes;
const blastLeft = 4 + Math.max(...FW.map((width, i) => width - FX[i]));
const blastTop = 16 + Math.max(...FH.map((height, i) => height - FY[i]));
const blastBounds = [
  'DECIMAL',
  blastLeft + ' CONSTANT BLAST_LEFT',
  blastTop + ' CONSTANT BLAST_TOP',
  blastLeft + Math.max(...FX) - 4 + ' CONSTANT BLAST_WIDE',
  blastTop + Math.max(...FY) - 16 + ' CONSTANT BLAST_HIGH',
  '',
].join('\n');
hook('mobs-items.fth', ["DECIMAL\n31 CONSTANT BLAST_LEFT\n31 CONSTANT BLAST_TOP\n35 CONSTANT BLAST_WIDE\n35 CONSTANT BLAST_HIGH\n", blastBounds], ['  ldx #$3B\nl: lda 0,x\n  sta MI_KEEP,x\n  dex\n', '  ldx #$0E\nl:\n  .rep 4\n  lda I*15,x\n  sta MI_KEEP+I*15,x\n  .end\n  dex\n'], ['  ldx #$3B\nl: lda MI_KEEP,x\n  sta 0,x\n  dex\n', '  ldx #$0E\nl:\n  .rep 4\n  lda MI_KEEP+I*15,x\n  sta I*15,x\n  .end\n  dex\n'], ['  jsr CREATURE_HIT\n', '  jsr CREATURE_HIT\n  jsr HIT_GONE\n'], ['  jsr CREATURE_MAKE\n', '  jsr CREATURE_MAKE\n  jsr MADE\n']);
// Before a blast or the mattock breaks blocks: smash traps of the temple that rest in its box are none yet. TR_LIFTS of game-smash.fth
// Cheaper: only treasure and supplies that he could take send the step on to IG-COLLECT, and one look finds the push block that a blast touches

// What wakes: forth/forth/game-wake.fth has it. What it looks at lies less than 36 pixels (20 and its offset in the cell, 16 at most) left of or
// above the window and less than 336, 256 from its edge
if (things.some(t => t.dx < 0 || t.dx > 16 || t.dy < 0 || t.dy > 16)) throw Error('game-link: a thing lies outside of its cell');
{
  const s = read('forth/forth/objects.fth'), old = /^CODE WAKE_THINGS [^]*?^END-CODE\n/m;
  if (!old.test(s)) throw Error('game-link: WAKE_THINGS has changed');
  write('objects.fth', s.replace(old, () => fs.readFileSync('forth/forth/game-wake.fth', 'latin1') + 'HEX\n'));
}
// The multiplier of the MMC5 (nothing in an interrupt uses it: player/test/game.js) instead of a loop over 16 bits
hook('lang.fth', [': *       UM* DROP ;\n', `CODE *
  lda 0,x
  sta $5205
  lda 3,x
  sta $5206
  lda $5205
  pha
  lda 1,x
  sta $5205
  lda 2,x
  sta $5206
  pla
  clc
  adc $5205
  tay
  lda 0,x
  sta $5205
  lda $5205
  sta 2,x
  tya
  clc
  adc $5206
  sta 3,x
  inx
  inx
  rts
END-CODE
`]);

// --- the reference for player/test/game.js: the order of a step in the ROM. The original has no fixed order of its instances.
// Things move and are collected first, then the creatures step; the bodies of creatures cannot be picked up (the items' code has no such rule yet).
let world = read('reference/world.js');
for (const [a, b] of [
  // The game test models the console's shared drop pool with the other effects.
  ['if(!world.equipment.kapala)return;', 'if(options.managedBlood||!world.equipment.kapala)return;'],
  // A and B that were down with Select are not for the hero until they are let go: else he jumps when Select goes up first
  ['const pressed=pad&~previousPad;previousPad=pad;', 'const pressed=pad&~previousPad;previousPad=pad;world.barred=((world.barred||0)|(pad&SELECT?A|B:0))&pad;'],
  ['if(pad&SELECT)motion&=~(A|B);', 'motion&=~world.barred;'],
  ['h.pad=pad&SELECT?pad&~(A|B):pad;', 'h.pad=pad&~world.barred;'],
  // push blocks move with the hero and the picture, before what is thrown
  ["o.type==='ball'));camera();\n","o.type==='ball'));camera();\n        for(const o of objects.slice())if(o.type==='pushBlock')stepObject(o);\n"],
  ["&&overlaps(bounds(p),beam)","&&overlaps(C.trapBox?.(p)??bounds(p),beam)"],   // creatures of levels 5-15: their picture's box, as in the original, see player/test/game-areas.js
  // what walls and push blocks of the temple leave, see player/test/game-areas.js; the console lets the gems out before the gold
  ['setKind(c,r,KIND.empty);\n        const gold=goldCells[i];', 'const broken=kind[i];setKind(c,r,KIND.empty);\n        for(const t of C.gems?.(broken)??[])queueLoot(t,c*16+8,r*16+8);\n        const gold=goldCells[i];'],
  ["else if(p.type==='pushBlock')remove(p);", "else if(p.type==='pushBlock'){C.blockGold?.(p,world,queueLoot);remove(p);}"],
  // the shaking picture: oExplosion.gml 7, oSacAltarLeft.gml 25, oEnemy.gml 222 and oDamsel.gml 393, oPlayer1.gml 1500; game.js counts it down
  ["spawn('explosion',o.x,o.y,{static:true", "world.shake=Math.max(world.shake||0,5);spawn('explosion',o.x,o.y,{static:true"],
  ["message('Kali punishes you!',200);", "message('Kali punishes you!',200);world.shake=Math.max(world.shake||0,10);"],
  ['world.say=favorGift(', 'world.shake=10;world.say=favorGift('],
  ['world.stats.idolsGrabbed++;', 'world.stats.idolsGrabbed++;if(!area)world.shake=Math.max(world.shake||0,100);'],
  ['return n=>{x=(x^(x<<7))', 'const draw=n=>{x=(x^(x<<7))'],
  ['*n/65536);};\n}', '*n/65536);};\n    draw.state=()=>[x,w];return draw;\n}'],
  ['for(const o of objects.slice())stepObject(o);C.resolveContacts(world);if(area)C.after?.(world);\n        collectItems();', 'for(const o of objects.slice())if(!C.has(o.type)&&o.type!=="pushBlock")stepObject(o);\n        collectItems();\n        for(const o of objects.slice())if(C.has(o.type))stepObject(o);\n        C.resolveContacts(world);if(area)C.after?.(world);'],
  ["category:values[type]?'treasure':'item'", "category:C.has(type)?'creature':values[type]?'treasure':'item'"],   // a snake out of a jar can be hit like the others
  ["(!C.has(o.type)||o.type==='damsel'&&o.status!==4)", "(!C.has(o.type)||o.type==='damsel'&&o.status!==4)"],
  // a snake or spider out of a jar that a blast breaks is hit by the same picture of the blast, as in the ROM; the original's order is not known
  ["for(const p of objects.slice()){\n            if(p===o||p.dead||o.hit.has(p.id)", "const then=objects.slice().sort((a,b)=>C.has(a.type)-C.has(b.type));   // the things, then the creatures: what a dead shopkeeper leaves takes its random numbers last\n        for(const p of (function*(){yield* then;for(const q of objects.slice())if(C.has(q.type)&&!then.includes(q))yield q;})()){\n            if(p===o||p.dead||o.hit.has(p.id)"],
  // The reference counts 64 things in the whole level, the console those that are loaded: game.js says whether it has a slot.
  ['const freeSlot=()=>', 'const freeSlot=()=>world.hasSlot?world.hasSlot():'],
  // A creature outside the window where things wake is not there yet, as in the original. A thing in flight can reach one only while the picture is
  // on its way after game.js has put the hero elsewhere, or outside the picture: game.js answers world.missed only for these cases, and prints how often.
  ["overlaps(bounds(o),bounds(p))){\n                C.hit(p,world,1,'projectile'", "overlaps(bounds(o),bounds(p))&&!world.missed?.(p)){\n                C.hit(p,world,1,'projectile'"],
  // the same for a bomb with paste
  ["C.foe(p)&&overlaps(bounds(o),bounds(p)));\n                if(target){o.attachedId", "C.foe(p)&&overlaps(bounds(o),bounds(p))&&!world.missed?.(p));\n                if(target){o.attachedId"],
]) world = swap(world, a, b);
fs.writeFileSync(path.join(src, 'reference/world.js'), world);

// --- the hero: near stays what others call, and the lower half of his questions to the map ---
const hero = swap(withBallAndChain(flags(read('forth/forth/hero.fth'))), '  dec H_FUEL\n', '  dec H_FUEL\n  jsr FX_JET\n');
const from = hero.indexOf('CODE H_TILEXY'), to = hero.indexOf('CODE H_COLS_FAST'), near = ['H_ABS', 'H_IS_GROUND', 'H_SCAN_BLOCKS', 'H_PIXELS'];
if (from < 0 || to < from) throw Error('game-link: hero.fth has changed');
const isFar = [];
let nearText = '';
const head = hero.slice(0, hero.indexOf('CODE H_ABS')), isNear = (at, n) => (at >= from && at < to) || near.includes(n);
hero.slice(head.length).replace(/^(?:CODE (\S+)[^]*?^END-CODE|: (\S+)[^]*?;[ \t]*(?:\\.*)?$|(?:HEX|DECIMAL)$)\n?/gm, (t, code, colon, at) => { if (isNear(at + head.length, code)) nearText += t; else if (code || colon) isFar.push(t); else { nearText += t; isFar.push(t); } });
write('hero-near.fth', head + nearText);
// the equipment, the webs and his start, which are seldom called, go into bank 27
const seldom = t => /^(CODE H_BREAK_WEB|CODE H_CLEAR|: HERO-INIT)\s/.test(t), web = swap(isFar.filter(seldom).join(''), '  H_SCAN_BLOCKS HERO-DIRTY ;', '  0 32569 C! 0 32619 C! H_SCAN_BLOCKS HERO-DIRTY ;')   /* a new life: he does not swim (7F39) and is in no man trap (7F6B) */, far = isFar.filter(t => !seldom(t)).join(''), gear = far.indexOf('CODE H_GEAR_DISARM'), rest = far.indexOf('CODE H_LADDER_INPUT');
if (!web || gear < 0 || rest < gear) throw Error('game-link: the equipment in hero.fth has changed');
write('hero-far.fth', 'DECIMAL\n' + far.slice(0, gear)); write('hero-gear.fth', 'DECIMAL\n' + far.slice(gear, rest) + web); write('hero-far-2.fth', 'DECIMAL\n' + far.slice(rest));
// his tables come to the start of the bank; six of them hold the high bytes of addresses
const tables = fs.readFileSync(path.join(out, 'hero-tables.fth'), 'latin1'), back = 0x600, bytes = Buffer.from(fs.readFileSync(path.join(out, 'hero-tables.bin')).subarray(back, back + HERO_TABLES));
const place = n => +new RegExp('^(\\d+) CONSTANT ' + n + '$', 'm').exec(tables)[1];
for (let i = 0; i < 6; i++) bytes[place('H_COEF_HI') - 0xC000 - back + i] -= back >> 8;
if (place('H_ROUND') + 6 > 0xC000 + back + HERO_TABLES) throw Error('game-link: too many tables of the hero');
write('hero-tables.fth', tables.replace(/^(\d{5}) (CONSTANT)/gm, (_, a, c) => a - back + ' ' + c)); fs.writeFileSync(path.join(dir, 'hero-tables.bin'), bytes);

// --- the linker ---
// only their banks' doors lead to these, or bank 22
const ROOTS = ['GB_REVIVE', 'LEVEL-FADE-OUT', 'LEVEL-PUBLISH', 'OL_CONTACT_PIXELS', 'TOUCH_SPEEDS', 'OL_SCALE_CONTACT', 'OL_CONTACT_NEAR', 'IDOL_OUT', 'KEEP_LIST', 'GOES_OUT', 'BLOCK_OUT', 'IG_ACTION_PHASE', 'IG_MOTION_PHASE', 'IG-STEP', 'IG-SPECIAL-TICK', 'IG-ACTIONS', 'IG-POST-STEP', 'IG_ROPE_CELL', 'IG-FLUSH-DEBRIS', 'IG_LOOK', 'IG_LOOK_HOME', 'IG_SUNK', 'BULLET_FIRST', 'SHOP_SETTLE', 'SHOP_STEAL', 'SHOP_COST', 'SHOP_INIT', 'SHOP_SKIP_DEBRIS', 'SHOP_PICK', 'SHOP_WALL', 'SHOP_DIE', 'SHOP_PAY', 'SHOP_END', 'SHOP_BEFORE', 'SHOP_AFTER', 'SHOP-ANGER', 'ARMS-BUSY', 'BOW_FIRE', 'ARMS_USE', 'ARMS_STEP', 'ALTAR-WALL', 'TELEPORT', 'BLAST_WAKE', 'ALTAR-WORK', 'ALTAR_DROP', 'ALTAR_BREAK', 'ALTAR_BLAST', 'ALTAR_STEP', 'HOME_21', 'RARE_STEP', 'RARE_SHOW', 'RARE_LIST', 'GHOST-COMES', 'KEY-WORK', 'KEY_FITS', 'FLARES-OUT', 'OLMEC_DOOR', 'L_CALL', 'OLMEC_IN_TALL', 'OLMEC_GOLD_DROP', 'OL-GOLD', 'OL_ITEM_EMBEDDED', 'SHAKE'];
if (process.env.OLMEC_WORSHIPPERS !== '0') ROOTS.push('CREATURE_RISES');
ROOTS.push('STEP-WORLD');         // the Olmec room calls this entry directly
ROOTS.push('IG_CARRY', 'IG_STICK_ARROW', 'IG-TERRAIN-BREAK');   // cold item doors
ROOTS.push('CONTACT_QUEUE', 'CONTACT_FLUSH');
ROOTS.push('GONE_BODY');          // native doorway from game-gone.fth
ROOTS.push(...COLD_GAME.map(([, n]) => n).filter(n => !ROOTS.includes(n)));   // a word with a door is called from other banks, which the linker does not see
ROOTS.push('DRAW_PRIMARY_HERO');   // called at its native address from the hero-only frame banks
ROOTS.push('DRAW_OLMEC', 'DRAW_OLMEC_EFFECTS');   // linked into the fixed ice sprite bridges at packaging
ROOTS.push('CAMERA_MOVES', 'BLINK_MARK', 'RARE_SHOW_BODY', 'FX_IMPACT', 'FX_CREATURE_HIT', 'FX_BLOODY', 'FX_HERO_RED', 'FX_CAVE_BLOW', 'FX_COUNT_BEAST', 'FX_LAVA_KEEPER', 'FX_LANDS', 'FX_SPILL', 'FX_CELL', 'FX_SCENE', 'FX_MANTRAP', 'FX_MANTRAP_END', 'FX_HERO_BURN', 'FX_ITEMS_GET', 'FX_LAVA_ACTOR', 'FX_ROPE_FIRE', 'FX_AREA_ACTOR', 'FX_GIFT', 'FX_BOMB_WATER', ...COLD_DRAW.map(([, n]) => n));   // cold bank doorways
const LINK_BANKS = [21, 18, 19, 20, 25, 26, 27, 5, 28, 29, 7, COLD, COLD, COLD_STEP];
const list = (name, words) => `${name} ${words.join(' ')} ;`, doors = all => all.map(([at, n]) => `$${at.toString(16).toUpperCase().padStart(4, '0')} DOOR ${n}`).join('\n'), x = n => '$' + n.toString(16).toUpperCase();
const inBanks = {                                       // words that lie elsewhere than their file
  7: 'H_KEYS H_FALL_DAMAGE_NATIVE H_LANDS_HARD IG_CREDIT', 25: 'SETUP_MACHINE PADS_INIT', 27: 'HERO-COLOURS WOKEN_SCAN' };
const ofBank = n => inBanks[n] ? `  WORDS ${inBanks[n]} ;` : '';
fs.writeFileSync(path.join(out, 'link.banks'), ['\\ Made by compiler/game-link.js for --banks of forth/tools/cross.js', '$06CE MAPPER  $7FDB SPARE  RETURN HOME_21',
  ...LINK_BANKS.slice(0, 11).map(n => `${n} BANK${n === 25 ? `  ${x(HERO_TABLES)} FROM` : n === 5 ? `  ${x(DRAW)} FROM  ${x(DRAW_END)} LIMIT` : ''}${ofBank(n)}`),
  `${COLD} BANK  $1000 FROM  ${x(COLD_GAME[0][0])} LIMIT  CALL IG_FAR`, doors(COLD_GAME),
  'WORDS HUNDREDS FX_BUBBLES LOOT_GEMS ON_ROPE KIT_PUT KIT_WORN KIT_ROLL LIGHT_THING TAKES_ALONG ;',
  `${COLD} BANK  $A000 AT  5 BESIDE  ${x(COLD_DRAW[0][0])} LIMIT`, doors(COLD_DRAW), 'WORDS COMPASS_AIMS COMPASS_DRAWS ;',
  `${COLD_STEP} BANK  ${x(COLD_STEP_DOORS[0][0])} LIMIT  CALL IG_FAR`, doors(COLD_STEP_DOORS),
  'WORDS GHOST_CELL GHOST_RECORD FX_DRINK CAM_LOW CAM_HIGH CAM_OFFSET CAM_SLACK CAM_AXIS BIGGER LOOK_AROUND SPEEDS_SCALE SPEEDS_FALL X_HALF X_SLOWS Y_HALF Y_FIFTHS BLOW_COUNTS BLOW_MISSES REDDEN_UNDER PUFF_OUT TALLY SOUNDS IN_AIR FX_REDDEN IG-SKULL-ROLLS FX_SCENE_POINT SCENE_ROOM SCENE_PUT FX_SCENE_PART FX_SCENE_SEND FX_CELL_MIDDLE LEAF SHOP_THING SHOP_ONWARD SHOP_QUARTER SHOP_STOREY SHOP_OPENS DRIP_CELL DRIP_UNDER DRIP_FALLS FX_SPIKED FX_REDDENS COUNT_ONE EXIT_AXIS EXIT_ROW EXIT_COLUMN SECOND_DOOR HE_LEAVES HE_STAYS ;',
  list('KEEPS-A', ['H_GEAR_JUMP', 'H_POINT_REG', 'H_MUL_CORE', 'CELLFLAGS', 'BLOCK_CELL', 'CAVE_LOOK', 'IG_CANONICAL', 'IG_CREATURE_FIND_PROJECTILE']),
  list('LOW', ['ALLOC_OBJ', 'REST-REMOVE']), list('TOP', ['COLD', 'SETUP', 'INIT_SCREEN', 'PREPARE_STAGE_DIRTY', 'WAIT-READY', 'NMI-HOOK!', 'LESS', '<', 'SHAKE', 'SHAKE!', 'SHAKE_TICK', 'SHAKE_Y']),   // TOP: leaves room after the VM for the live prompt's bridge
  'INTERRUPT EVERY-PICTURE ;  INTERRUPT-FILES sound.fth music.fth ;', list('STAYS', ['DRAW_COLD_CHAIN', 'DRAW_COLD_EFFECTS', 'BALL_LEASH', 'BALL_TUG']), ''].join('\n'));
// 05E5 on is fixed game state; the live prompt's bridge lies behind the VM's header
const bad = ROOTS.find(n => !/^[\w-]+$/.test(n)); if (bad) throw Error('game-link: this root cannot be an option: ' + bad);
fs.writeFileSync(path.join(out, 'link.options'), ['--ram-end 5E5', '--start ' + (liveBridge.origin + liveBridge.bytes).toString(16), ...ROOTS.map(n => '--root ' + n)].join('\n') + '\n');
