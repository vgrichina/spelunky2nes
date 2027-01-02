#!/usr/bin/env node
'use strict';
// node compiler/game-link.js src out: what forth/game.sh needs to link the items' code into the game. src = folder with one state of the sources.
//   out/items/*.fth  the parts of items.fth and the tables of names and kinds, as forth/item-game.sh makes them for its own test
//   out/items/hero-near.fth, hero-far.fth  hero.fth in two parts, for the fixed side and for bank 25, where his tables are too
//   out/link.js      forth/tools/cross.js with eleven banks at C000 instead of one: --bank 21, --bank2 18, --bank3 19, --bank4 20, --bank5 25, --bank6 26, --bank7 27,
//                   --bank8 5, --bank9 28, --bank10 29, --bank11 7, there between the tables of the frames of sprites
// node compiler/game-link.js --banks out: out/items-18.bin, -19, -20, -25, -26, -27 from what link.js wrote, with the jumps at their ends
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
engine = swap(engine, 'CODE SETUP\n', 'AF20 CONSTANT LEVEL_PALETTE \\ PRG-RAM bank 3, after the ghost gem index\nCODE SETUP\n');
// Game callers already switch rendering off in vblank before SETUP.
engine = swap(engine, '  sta LOADMASK\n  sta $2001\n  sta $4010', '  sta LOADMASK\n  sta $4010');
engine = swap(engine, 'CODE SPRITE_CHR_SEND', '7CBF CONSTANT XOC_INK \\ bit 0 queued, bit 7 blue is in the PPU\nCODE SPRITE_CHR_SEND');
// Lady Xoc's eyes borrow two sprite inks, in the NMI that takes their OAM: city-ink.asm. The bank at 8000 was full, so the
// call takes the room and the cycles of loads that were made twice, here and in the pads and the camera.
engine = swap(engine, `  beq legacy_dma
  jsr SPRITE_CHR_SEND
legacy_dma:
  lda #0
  sta $2003
  lda #2
  sta $4014
  lda #0
  sta OAMREADY`, `  beq legacy_dma
  lda XOC_INK
  beq plain_chr
  ldx MAPPER_BANK
  lda #CITY_LEVEL_BANK
  sta $5116
  jsr CITY_INK_ENTRY
  stx $5116
plain_chr: jsr SPRITE_CHR_SEND
legacy_dma:
  ldx #0
  stx $2003
  lda #2
  sta $4014
  stx OAMREADY`);
engine = swap(engine, `  and #$40
  bne stage
  lda ATOMIC
  beq commit
  lda READY
  bpl late
commit:`, `  asl a                \\ C = bit 7, N = bit 6
  bmi stage
  lda ATOMIC
  beq commit
  bcc late
commit:`);
engine = swap(engine, `hud: lda #0
  sta $5104
  lda #$55
  sta $5105
  lda SPRITE_WINDOW
  sta $512B
  lda #0
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  lda #$A0`, `hud: lda #0
  sta $5104
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  sta IRQPHASE
  lda #$55
  sta $5105
  lda SPRITE_WINDOW
  sta $512B
  lda #$A0`);
engine = swap(engine, `  sta $5204
  lda #0
  sta IRQPHASE
  inc FRAMES`, `  sta $5204
  inc FRAMES`);
engine = swap(engine, '  sta PAD\n  lda PAD\n', '  sta PAD\n');
engine = swap(engine, `back: cmp #$FF
  bne farback
  lda TEMP
  lda CAMSTEP
  eor #$FF
  clc
  adc #1
  cmp TEMP
  bcc nearback
  beq nearback
  bcs sub
nearback: lda TEMP
  bne sub
farback: lda CAMSTEP
  eor #$FF
  clc
  adc #1
sub:`, `back: tay
  lda CAMSTEP
  eor #$FF
  clc
  adc #1
  cpy #$FF
  bne sub
  cmp TEMP
  bcs sub              \\ the nearer of the target and one step
  lda TEMP
sub:`);
engine = swap(engine, '  sta OAMREADY\n  sta ATOMIC', '  sta OAMREADY\n  sta XOC_INK\n  sta ATOMIC');
engine = swap(engine, 'CODE PREPARE_DIRTY', `HEX
05E9 CONSTANT REST_RASTER
68C0 CONSTANT REST_TILE_COL
68C1 CONSTANT REST_TILE_ROW
68C2 CONSTANT REST_TILE_IDS
68C6 CONSTANT REST_TILE_ATTR
68C7 CONSTANT REST_TILE_READY
68C8 CONSTANT REST_TILE_SLOT
68C9 CONSTANT REST_TILE_CANDIDATE
68CA CONSTANT REST_LIST_INDEX
68CB CONSTANT REST_CACHE_WARM
68CC CONSTANT REST_LOOK_PTR
68CE CONSTANT REST_TILE_TYPE
68D0 CONSTANT REST_UNDER
68E8 CONSTANT KING_ITEMS
68F0 CONSTANT KING_GROUPS
68F8 CONSTANT KING_GROUPS_USED
68F9 CONSTANT KING_WAIST
68FA CONSTANT KING_MASK
68FB CONSTANT KING_TEMP
CODE PREPARE_DIRTY`);
engine = swap(engine, '  lda QCOUNT\n  beq done', '  lda QCOUNT\n  bne work\n  lda REST_RASTER\n  cmp #2\n  beq work\n  jmp done\nwork:');
engine = swap(engine, '  and #$0A\n  beq cell\ntwocells: lda #2\n  sta ROWLEFT\ncell:', `  and #$0A
  beq restore
twocells: lda #2
  sta ROWLEFT
restore: lda REST_RASTER
  cmp #2
  beq departing
  cmp #1
  bne ordinary
  \\ $68CB belongs to the temple's trap table outside an active mine overlay.
  lda #0
  sta REST_CACHE_WARM
ordinary:
  jmp cell
departing:
  lda #0
  sta REST_RASTER
  lda REST_LOOK_PTR
  sta PTR
  lda REST_LOOK_PTR+1
  sta PTR+1
  ldy #0
  lda (PTR),y
  cmp REST_UNDER+16
  bne fresh
  lda REST_CACHE_WARM
  bne cached
${Array.from({ length: 16 }, (_, i) => `  lda REST_UNDER+${i}\n  sta DIRTY+${i}`).join('\n')}
cached: lda #16
  sta QREADY
  jmp next
fresh:
  lda REST_TILE_COL
  sta QX
  lda REST_TILE_ROW
  and #$FE
  sta QY
  jmp first
cell:`);
engine = swap(engine, '  dec QCOUNT\n  lda #0\n  sta QINDEX', '  dec QCOUNT\nfirst: lda #0\n  sta QINDEX');
engine = swap(engine, '  lda EXBYTE\n  sta DIRTY+3,x\n  inx', `  lda EXBYTE
  sta DIRTY+3,x
  lda REST_RASTER
  cmp #1
  bne ground
  lda WROW
  ora #1
  cmp REST_TILE_ROW
  bne ground
  lda WCOL
  and #$FE
  cmp REST_TILE_COL
  bne ground
  lda REST_TILE_READY
  bne paint
  lda QINDEX
  asl a
  asl a
  tay
  lda DIRTY,x
  sta REST_UNDER,y
  lda DIRTY+1,x
  sta REST_UNDER+1,y
  lda DIRTY+2,x
  sta REST_UNDER+2,y
  lda DIRTY+3,x
  sta REST_UNDER+3,y
  lda QINDEX
  cmp #3
  bne paint
  lda #1
  sta REST_TILE_READY
paint: ldy QINDEX
  lda REST_TILE_IDS,y
  sta DIRTY+2,x
  lda REST_TILE_ATTR
  sta DIRTY+3,x
ground: inx`);
engine = swap(engine, '  bne loop\n  dec ROWLEFT\n  beq done\n  lda QCOUNT\n  bne cell', '  beq next\n  jmp loop\nnext: dec ROWLEFT\n  beq done\n  lda QCOUNT\n  bne more\n  jmp done\nmore: jmp cell');
const restDirty = /^CODE PREPARE_DIRTY\n([^]*?)^END-CODE/m.exec(engine);
if (!restDirty) throw Error('game-link: no dirty preparation for the gameplay renderer');
const fetchTile = /^CODE FETCH_TILE[^\n]*\n([^]*?)^END-CODE/m.exec(engine);
if (!fetchTile) throw Error('game-link: no tile reader for the gameplay renderer');
write('rest-dirty.asm', restDirty[1] + '\nFETCH_TILE:\n' + fetchTile[1]);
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
engine = swap(engine, 'lda #$08       \\ HUD uses background only, including the very first visible line', 'lda #$18       \\ the HUD heart uses sprites');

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
write('collide.fth', swap(flags(read('forth/forth/collide.fth')), '  cpy ROWS\n  bcs solid', '  cpy MOTION_ROWS\n  bcs solid'));
{ // the light of dark levels: its bytes for the interrupt, and what sends its runs. Before the changed cells: those may have changed after the light was made. The rest is compiler/light-bank.js
  execFileSync(process.execPath, [path.resolve(src, 'forth/tools/room-light.js'), path.resolve(dir)], { cwd: src });
  const light = fs.readFileSync(path.join(src, 'forth/forth/light-hooks.fth'), 'latin1'), put = /^CODE LIGHT_PUT\n[^]*?^END-CODE\n/m.exec(light)[0];
  const names = [...light.matchAll(/^[0-9A-F]+ CONSTANT (\S+)\n/gm)].filter(m => new RegExp(`\\b${m[1]}\\b`).test(put)).map(m => m[0]).join('');
  const own = Object.entries({ LIGHT_HIDES: 0x5FA, LIGHT_GIVEN: 0x5FB, L_RUNS: 0x5FC, L_TOTAL: 0x5FD, L_ENABLED: 0x5FE, L_TILE_ROWS: 0x5FF }).map(([n, a]) => `${a.toString(16)} CONSTANT ${n}\n`).join('');   // after the last variable
  engine = swap(engine, '\nCODE NMI\n', '\nHEX\n' + own + names + put + 'CODE NMI\n');
  write('engine.fth', swap(engine, 'norow: jsr PUT_DIRTY\n', 'norow: jsr LIGHT_PUT\n  jsr PUT_DIRTY\n'));
}
const itemScanRam = fs.readFileSync('forth/forth/game-olmec-scan.fth', 'latin1').split(/^CODE /m)[0];
let itemSource = flags(read('forth/forth/items.fth'));
itemSource = swap(itemSource, 'broad: jsr ITEM_BOX\n  jsr ITEM_MOTION_SMALL_GRID',
  'broad: jsr ITEM_BOX\n  lda IG_LEVEL\n  cmp #16\n  bne small_grid\n' +
  '  lda #$D9\n  sta $5115\n  jsr $BE60\n  lda #$81\n  sta $5115\n  lda DYN_NEAR_COUNT\n  jmp candidates\nsmall_grid: jsr ITEM_MOTION_SMALL_GRID');
const items = swap(swap(swap(itemSource, '  cmp ROWS\n  bcs solid\n  lda FIRSTPERP\n  cmp ROWS\n  bcs solid',
  '  cmp ROWS\n  bcs offscreen\n  lda FIRSTPERP\n  cmp ROWS\n  bcs offscreen'),
  '  cpy ROWS\n  bcs solid\n  lda #0\n  jsr CELL_PTR', '  cpy ROWS\n  bcs offscreen\n  lda #0\n  jsr CELL_PTR'),
  'solid: ldx AX\n  lda #1\n  rts\nEND-CODE\nCODE ITEM_LINE',
  'solid: ldx AX\n  lda #1\n  rts\noffscreen: jsr EDGE_SOLID\n  ldx AX\n  cmp #0\n  rts\nEND-CODE\nCODE ITEM_LINE'), marks = ['CODE ITEM_BOX', 'CODE ITEM_MOTION', '\\ Lifecycle primitives', 'CODE ITEM_STOP_SLOT'].map(m => items.indexOf(m));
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
const [ballHis, ballOwn, ballNew, ballThere] = fs.readFileSync('forth/forth/game-ball.fth', 'latin1').split(/^\\ --- .* ---\n/m);   // ball and chain
write('ball.fth', ballHis);
hook('item-call.fth', ['CODE SHOP-INIT\n  ldy #$FC\n  lda #$9B\n', 'CODE SHOP-INIT\n  ldy #$96\n  lda #$FC\n']);   // once in a level: bank 124 has room
hook('item-rules.fth', ["  jsr IG_CARRY\n", "  lda #$FC\n  ldy #$99             \\ IG_CARRY\n  jsr IG_FAR\n"], ["  pha\n  jsr IG_STICK_ARROW\n  pla\n", "  pha\n  lda #$FC\n  ldy #$B7             \\ IG_STICK_ARROW\n  jsr IG_FAR\n  pla\n"], ["  beq free\n  ldx IG_NEW_SLOT\n  lda #$9A", "  beq free\n  lda IG_LEVEL\n  cmp #16\n  bne sunk\n  lda #$93\n  ldy #$F3\n  jsr IG_FAR\n  bcc sunk\n  lda #7\n  rts\nsunk: ldx IG_NEW_SLOT\n  lda #$9A"], ['explosion: jsr IG_BLAST_BORN\n  lda #24\n', 'explosion: jsr IG_BLAST_BORN\n  lsr OEXTRA,x         \\ ABLAST of area-base.fth has begun to shake\n  bcs shaken\n  lda #5\n  cmp SHAKE_COUNT\n  bcc shaken\n  sta SHAKE_COUNT\nshaken: lda #24\n'],
  // Moving smash traps, ceilings and doors are still terrain for burial.
  ['  jsr IG_POINT_STACK\n  ldy 0,x\n  pla\n  tax\n  tya\n  beq free\n', '  ldy H_BLOCKCOUNT\n  lda IG_LEVEL\n  cmp #13\n  bcc terrain\n  cmp #16\n  bcs terrain\n  ldy LOOSE\nterrain: jsr IG_POINT_FROM\n  ldy 0,x\n  pla\n  tax\n  tya\n  beq free\n'],
  ['CODE IG_TREASURE_MOTION\n', 'HEX\n' + ballOwn + 'DECIMAL\nCODE IG_TREASURE_MOTION\n'], ['profile: jsr IG_PROFILE_OFFSET\n', '  lda IG_TYPE\n  cmp #IT_BALL\n  bne profile\n  jsr BALL_STEP\n  jmp handled\nprofile: jsr IG_PROFILE_OFFSET\n'],
  ['  sta IG_REMOVED\n  lda OTYPE,x\n  cmp #IT_BOMB\n', '  sta IG_REMOVED\n  lda OTYPE,x\n  cmp #IT_SKULL\n  bne bomb\n  lda #$FB\n  ldy #$A5             \\ FX_IMPACT in bank 123\n  jsr IG_FAR\n  jmp classification\nbomb: cmp #IT_BOMB\n'],
  // the fire frog's bomb goes off when its timer is at 0 and lies as a bomb that burns
  ['decay:\n', 'decay: lda IG_TYPE\n  cmp #IT_FROGBOMB\n  bne ticks\n  lda #$FB\n  ldy #$B7            \\ FX_BOMB_WATER\n  jsr IG_FAR\nticks:\n'],
  ['  inc IG_COUNT\n  lda OFL,x\n  ora #16\n', '  inc IG_COUNT\n  lda #0\n  sta OFACE,x          \\ a gun or bow lies as it is made\n  lda OFL,x\n  ora #16\n'], ['  sta IG_ARROWS\n  sta IG_ARROWS+1\n', ''], ['  ldx #0\nloop:\n  .fast LISTED', '  ldx #63              \\ slots are given from the highest down: in the order in which they were made\nloop:\n  .fast LISTED'], ['next: inx\n  cpx #64\n  bcc loop\n  lda IG_SCAN_KIND\n', 'next: dex\n  bpl loop\n  lda IG_SCAN_KIND\n'], ['CODE IG_RECONCILE_DIAMONDS', '\\ --- bank 27 ---\nCODE IG_RECONCILE_DIAMONDS'], [': IG-TRY-NEW ', '\\ --- bank 18 ---\n: IG-TRY-NEW '], ['CODE IG_MOVE \\', move + 'CODE IG_MOVE \\'], ['CODE IG_LOOP ', hits + 'CODE IG_LOOP '], ['  jsr IG_FAST_ITEM\n  cmp #0\n', '  jsr HIT_BEFORE\n  jsr IG_FAST_ITEM\n  jsr HIT_AFTER\n']);
{ // what is seldom needed goes into bank 27; the search for what a thing hits comes to those that call it
  const [a, b, c] = fs.readFileSync(path.join(dir, 'item-rules.fth'), 'latin1').split(/^\\ --- bank \d+ ---\n/m);
  write('item-rules.fth', a); write('item-adopt.fth', 'DECIMAL\n' + b);
  let start = '';
  write('item-rules-2.fth', 'DECIMAL\n' + c.replace(/^(?:CODE (?:IG-QUEUE-INIT|IG_ALTAR_OFF|IG_FRESH|IG_FRESH_VIEW)\b[^]*?^END-CODE|: IG-INIT[^]*?;[ \t]*$)\n/gm, t => { start += t; return ''; }) + '\n' + fs.readFileSync('forth/forth/game-olmec-contact.fth', 'latin1'));
  if (!start.includes('CODE IG-Q') || !start.includes(': IG-INIT')) throw Error('game-link: IG-INIT has changed');
  write('item-start.fth', 'DECIMAL\n' + start);
}

{ // Keep the wake scan together in bank 19; keep bank 26's existing door as a restoring call.
  const wake = read('forth/forth/item-wake.fth');
  const [watch, move] = wake.split('CODE IG_SPAN ');
  if (!move || !watch.includes('CODE IG_LOOK')) throw Error('game-link: item-wake.fth has changed');
  const scan = '  cpy #28\n  bcs over\n  tya';
  const bodyScan = '  cpy #28\n  bcs over\n  cpy LOOSE\n  bne individual\n  jsr OL_ITEM_WAKE\n  bcc individual\n  jmp over\nindividual: tya';
  const wakeBody = fs.readFileSync('forth/forth/game-olmec-wake.fth', 'latin1');
  write('item-watch.fth', swap(swap(watch, scan, bodyScan), 'CODE IG_LOOK ', wakeBody + '\nCODE IG_LOOK '));
  const ordinary = '  sta IG_TMP\n  ldx IG_ROW+1\nblock: lda IG_COL';
  const body = ['  sta IG_TMP', '  ldx IG_ROW+1', '  lda #255', '  sta IG_R+1', '  lda IG_LEVEL', '  cmp #16',
    '  bne block', '  jsr OL_ITEM_WAY', '  lda IG_R', '  beq out', '  lda DYN_NEAR_COUNT', '  bmi use_all',
    '  beq out', '  sta IG_TMP', '  sta IG_R+1', 'cached: ldy IG_TMP', '  lda DYN_NEAR_LIST-1,y', '  ora IG_ROW+1', '  tax',
    'use_all: lda IG_TMP', '  beq out', 'block: lda IG_COL'].join('\n');
  const inside = '  lda IG_X0\n  ldy IG_X1\n  jsr SOLID_AT';
  const bodyInside = '  lda IG_LEVEL\n  cmp #16\n  bne tiles\n  jsr OL_ITEM_INSIDE\n  bcs yes\ntiles:' + inside.slice(1);
  const middle = '  sta IG_TMP\n  ldy #0\nblock: lda OXL,x';
  const bodyMiddle = '  sta IG_TMP\n  lda IG_LEVEL\n  cmp #16\n  bne middle_blocks\n  jsr OL_ITEM_POINT\n  bcs yes\n  lda IG_TMP\n  beq no\nmiddle_blocks: ldy #0\nblock: lda OXL,x';
  const insideBlocks = 'blocks: lda H_BLOCKCOUNT\n  beq no\n  sta IG_TMP\n  ldx #0\nblock: ldy #0';
  const insideNear = ['blocks: lda #255', '  sta IG_R+1', '  lda H_BLOCKCOUNT', '  beq no', '  sta IG_TMP',
    '  ldx #0', '  lda IG_LEVEL', '  cmp #16', '  bne block',
    '  jsr OL_ITEM_BODY', '  bcc block', '  lda DYN_NEAR_COUNT', '  bmi all_loose', '  beq no',
    '  sta IG_TMP', '  sta IG_R+1', 'cached: ldy IG_TMP', '  ldx DYN_NEAR_LIST-1,y',
    'all_loose: lda IG_TMP', '  beq no', 'block: ldy #0'].join('\n');
  let motion = swap(swap(swap(swap(move, ordinary, body), inside, bodyInside), insideBlocks, insideNear), middle, bodyMiddle);
  motion = swap(motion, 'next: inx\n  inx\n  inx\n  inx\n  dec IG_TMP\n  bne block\nno: lda #0',
    'next: dec IG_TMP\n  beq no\n  bit IG_R+1\n  bpl cached\n  inx\n  inx\n  inx\n  inx\n  bne block\nno: lda #0');

  motion = swap(motion, 'next: inx\n  inx\n  inx\n  inx\n  dec IG_TMP\n  bne block\nout: lda IG_R',
    'next: dec IG_TMP\n  beq out\n  bit IG_R+1\n  bpl cached\n  inx\n  inx\n  inx\n  inx\n  bne block\nout: lda IG_R');
  motion = swap(motion, '  jsr ITEM_BOX\n  lda H_BLOCKCOUNT',
    '  jsr ITEM_BOX\n  lda #255\n  sta DYN_NEAR_COUNT\n  lda H_BLOCKCOUNT');
  motion = swap(motion, '    IG-VXY DUP IF IG_PIXELS THEN',
    '    IG_LEVEL C@ 16 = IF OL_NEAR_FOR_CONTACT THEN\n    IG-VXY DUP IF IG_PIXELS THEN');
  motion = swap(motion, ': IG_SUNK ( -- ) \\ IG_CONTACT = 255: it is free, or else what it touches after its step\n',
    ': IG_SUNK ( -- ) \\ IG_CONTACT = 255: it is free, or else what it touches after its step\n' +
    '  IG_LEVEL C@ 16 = IF OL_SUNK EXIT THEN\n');
  const speeds = /^: IG-SPEEDS [^]*?;[ \t]*$/m;
  const ordinarySpeeds = speeds.exec(motion)?.[0];
  if (!ordinarySpeeds) throw Error('game-link: IG-SPEEDS changed');
  fs.appendFileSync(path.join(dir, 'item-adopt.fth'), '\n' + read('forth/forth/item-speeds.fth'));
  motion = swap(motion, ordinarySpeeds,
    'CODE IG-SPEEDS\n  lda IG_BLOCK_AT\n  pha\n  lda #$FC\n  ldy #$F3\n  jsr IG_FAR\n  pla\n  sta IG_BLOCK_AT\n  rts\nEND-CODE');
  for (const [from, to] of [['IG-WITHIN?', 'IG_WITHIN'], ['IG-OUT', 'IG_OUT'], ['IG-LIFT', 'IG_LIFT'], ['IG-SPEEDS', 'IG_SPEEDS']])
    motion = motion.replaceAll(from, to);
  const lift = /^CODE IG_LIFT\b[^]*?^END-CODE/m.exec(motion)?.[0];
  if (!lift) throw Error('game-link: IG_LIFT changed');
  let trialLift = swap(lift, '  txa\n  pha\n', '  txa\n  pha\n  lda IG_BLOCK_AT+1\n  pha\n');
  trialLift = swap(trialLift, '  sta IG_CONTACT+1\n  pla\n', '  sta IG_CONTACT+1\n  pla\n  pla\n');
  trialLift = swap(trialLift, '  bmi done\n  ldx #2\n  lda #1',
    '  bmi done\n  lda IG_LEVEL\n  cmp #16\n  bne probe\n  lda IG_CONTACT\n  and #2\n  bne probe\n' +
    '  pla\n  pha\n  cmp IG_BLOCK_AT+1\n  beq done\nprobe: ldx #2\n  lda #1');
  motion = swap(motion, lift, trialLift);
  const entry = fs.readFileSync('forth/forth/game-olmec-sunk.fth', 'latin1');
  motion = swap(motion, ': IG_SUNK ( -- )', entry + '\n: IG_SUNK ( -- )');
  write('item-wake.fth', 'DECIMAL\nCODE OL_NEAR_FOR_CONTACT\n  lda #$93\n  ldy #$EA\n  jmp IG_FAR\nEND-CODE\nCODE IG_SPAN ' + motion +
    '\n' + itemScanRam + '\nHEX\nCODE IG_LOOK_HOME\n  lda #$93\n  ldy #$ED\n  jmp IG_FAR\nEND-CODE\nDECIMAL\n');
}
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
hook('item-shop.fth', ['99 MIN SWAP ! IG-MARK-DEAD ;', '99 MIN SWAP ! ITEMS_GET ;'], ['  .end\n  rts\nEND-CODE\nCODE SHOP-PRICED? ', '  .end\n  jmp PAID\nEND-CODE\nCODE SHOP-PRICED? ']);   // what he spends does not lessen what he found
hook('item-profile.fth', ['  lda OTYPE,x\n  cmp #IT_EMERALDBIG\n  bcc fail', '  lda OTYPE,x\n  cmp #$E3\n  bne gem\n  jmp GHOST_GEMS\ngem: cmp #IT_EMERALDBIG\n  bcc fail'], ['CODE ITEM-GAME-DETACH', 'CODE ITEM_GAME_DETACH'],
  // the fire frog's bomb is heavy, from 4 above its middle to 8 below it: oFireFrogBomb.gml
  ['  lda OHEIGHT,x\n  cmp #13 ', '  cmp #IT_FROGBOMB\n  beq frog\n  lda OHEIGHT,x\n  cmp #13 '], ['low: lda #254\n', 'frog: lda #252\n  bne save\nlow: lda #254\n'],
  [/CODE IG_HEAVY_REG [^]*?END-CODE/.exec(read('forth/forth/item-profile.fth'))[0], 'CODE IG_HEAVY_REG \\ A=type, carry set for carried heavy items. Y is lost\n  ldy #11\nl: cmp heavy-1,y\n  beq yes\n  dey\n  bne l\n  clc\nyes: rts\nheavy: .byte IT_CHEST IT_CRATE IT_FLARECRATE IT_LOCKEDCHEST IT_BOMBBOX IT_DICE IT_DAMSEL IT_GOLDIDOL IT_FROGBOMB IT_LAMPITEM IT_LAMPREDITEM\nEND-CODE'],
  ['  beq cup\n', '  beq cup\n  cmp #IT_UDJATEYE\n  beq eye\n  cmp #IT_CROWN\n  bcs last\n'], ['paste: lda #HG_PASTE\n', 'eye: lda #8            \\ in H_GEAR_HI, next to the kapala: it does nothing in the mines\n  bne high\nlast: beq helmet       \\ no other bits of that byte are in use\n  lda #16\n  bne high\nhelmet: lda #32\n  bne high\npaste: lda #HG_PASTE\n']);   // machine code calls it
// Before a blast or the mattock breaks blocks: smash traps of the temple that rest in its box are none yet. TR_LIFTS of game-smash.fth
const lifts = name => `CODE ${name}
  lda #$B5
  ldy #$F9
  jmp IG_FAR
END-CODE
`;
hook('item-arms.fth', ['  jsr CREATURE_HIT\n', '  jsr CREATURE_HIT\n  jsr HIT_GONE\n'], [': ARMS-DIG \\', lifts('ARMS_LIFTS') + ': ARMS-DIG \\'], ['  1 ARMS-SQUARE\n', '  1 ARMS-SQUARE ARMS_LIFTS\n']);
hook('item-altar.fth', [': KA-GIVES ( type -- 20 )', `HEX
CODE KA_GIFT_POOFS
  lda #$FB
  ldy #$BA            \\ FX_GIFT
  jmp IG_FAR
END-CODE
DECIMAL
: KA-GIVES ( type -- 20 )
  KALI_GIFT C@ 1 = IF KA_GIFT_POOFS THEN`], [': KA-PUNISHES \\ oSacAltarLeft.gml:19-77. The second time it is ball and chain, which the hero does not have yet\n', ballNew + ': KA-PUNISHES \\ oSacAltarLeft.gml:19-77\n'], ['    1 = 0= IF 1 KALI_DARK C!', '    1 = IF BALL-NEW ELSE 1 KALI_DARK C!'],
  [': TELEPORT ( -- )\n', ballThere + ': TELEPORT ( -- )\n'], ['14 IG_SAY C!', '14 IG_SAY C! 10 SHAKE'], ['OR IG_SAY C! KA-AWAY', 'OR IG_SAY C! 14 OLDNOISE C! 10 SHAKE! KA-AWAY'], ['KA-MOVED 100 HEAD_TIME C!', 'KA-MOVED 100 HEAD_TIME C! IG_AREA C@ IF 1 26542 C! KA-SKULL? IF KA-GHOST? 0= IF KA-GHOST THEN THEN ELSE 100 SHAKE THEN'], ['IG_Y @ H_Y ! H_FALLING', 'IG_Y @ H_Y ! TP_BALL H_FALLING'],
  ['  jsr CREATURE_HIT\n', '  jsr CREATURE_HIT\n  jsr HIT_GONE\n'], ['DUP ITEM-GAME-DETACH KA-OUT', 'DUP ITEM_GAME_DETACH KA-OUT'],
  // sounds, the hole that Kali's head leaves, the ghost, the key at the locked chest, idols for the count
  ['  R> IF KA-SPIDERS THEN', '  R> IF KA-SPIDERS HEADS_F 1+ C@ IF F_HOLE HEADS_F 1+ C! 33 OLDNOISE C! THEN THEN'], ['0= IF BL-MAKE BLOCKS-REBUILD', '0= IF BL-MAKE F_HOLE HEADS_F C! 0 BOULDERAT ! 33 OLDNOISE C! BLOCKS-REBUILD'],
  ['  jsr $DFEB            \\ ALTAR-WALL\n', '  jsr $DFEB            \\ ALTAR-WALL\n  lda IG_AREA            \\ only a boulder crunches: no melting ice, no falling tree, no ray\n  bne quiet\n  lda #34\n  sta OLDNOISE\nquiet:\n'],
  [': KA-PAID ( slot -- )\n', ': KA-PAID ( slot -- )\n  1 XCOUNTS 1+ +! 6 OLDNOISE C!\n'],
  ['HEX\nCODE ALTAR_STEP ', ': GHOST-COMES KA-GHOST? 0= IF KA-GHOST THEN ;\nHEX\nCODE ALTAR_STEP '],
  ['shop: lda IG_SHOP\n  bmi none\n', 'shop: ldy IG_HELD\n  bmi goods\n  lda OTYPE,y\n  cmp #IT_KEY\n  bne goods\n  lda #$9C             \\ KEY_FITS\n  ldy #$E7\n  jsr IG_FAR\n  lda IG_REMOVED\n  beq goods\n  dex\n  dex\n  lda #0\n  sta 1,x\n  lda #11\n  sta 0,x\n  jsr KA_BANK19\ngoods: lda IG_SHOP\n  bmi none\n']);
hook('item-loot.fth', ['R> ! IG-MARK-DEAD ;', 'R> ! ITEMS_GET ;'], ['  IG_BEST @ IG-MARK-DEAD ;', '  IG_BEST @ DUP COUNT-LOOT IG-MARK-DEAD ;']);
const { rubbleOf } = require('./rubble'), rows = a => Array.from({ length: Math.ceil(a.length / 16) }, (_, i) => '  .byte ' + a.slice(16 * i, 16 * i + 16).join(' ')).join('\n');
hook('item-step.fth', [": IG-SPECIAL-TICK ( .. reason -- )", "CODE IG-BREAK-FRAGILE ( slot -- )\n  lda #$FC\n  ldy #$BA             \\ IG-TERRAIN-BREAK\n  jmp IG_FAR\nEND-CODE\n: IG-SPECIAL-TICK ( .. reason -- )"], ["DROP IG_SLOT @ IG-TERRAIN-BREAK EXIT THEN", "DROP IG_SLOT @ IG-BREAK-FRAGILE EXIT THEN"], ['    IG-SKULL-ROLLS IG-MARK-DEAD\n', '    IG-SKULL-ROLLS IG-MARK-DEAD 12 OLDNOISE C!\n'], [': IG-POST-STEP\n  IG_TREASURES C@ IF', ': IG-POST-STEP ( collect -- )\n  IF'], [': IG-BREAK-CELL ', `CODE RUBBLE \\ out of the cell that breaks, one big piece and two small ones, as many as find a place: objects/oBrick.gml 1_0. game-rare.fth lets them fall
  ldy IG_SCAN_KIND
  lda of,y
  beq fx
  bpl have
  ldy AREA_NUMBER      \\ the area's own wall
  lda wall,y
have: sta IG_R
  stx IG_TMP
  lda #3
  sta IG_R+1
  ldx #7
find: lda EFF_T,x
  beq free
  cmp #32
  bcs free
next: dex
  cpx #3
  bne find
done: ldx IG_TMP
none: rts
fx: cpy #${KIND.treeBranch}
  bcc none
  cpy #${KIND.leavesTop + 1}
  bcc leaf
  cpy #${KIND.water}
  beq drip
  cpy #${KIND.waterTop}
  bne none
drip: lda #33
  bne cell
leaf: lda #32
cell: jmp FX_CELL
free: lda #0               \\ also where a leaf or a drip was
  sta EFF_A,x
  lda EFF_ANY
  bne known
  lda #$80             \\ drawn from the first step on that has the time
  sta EFF_ANY
known: lda EFF_SEEN
  ora #$80
  sta EFF_SEEN
  lda IG_R
  sta EFF_T,x
  ora #1
  sta IG_R
  lda IG_COL
  jsr times
  clc
  adc dx-4,x
  sta EFF_XL,x
  tya
  adc #0
  sta EFF_XH,x
  lda IG_ROW
  jsr times
  clc
  adc dy-4,x
  sta EFF_YL,x
  tya
  adc #0
  sta EFF_YH,x
  dec IG_R+1
  bne next
  beq done
times: pha
  .rep 4
  lsr a
  .end
  tay
  pla
  .rep 4
  asl a
  .end
  rts
dx: .byte 19 12 21 11 \\ 8 too many, as the other small pictures
dy: .byte 6 10 3 8
wall: .byte ${rubbleOf.wall.join(' ')}
of:
${rows(rubbleOf.kinds(KIND))}
END-CODE
CODE CELL_WORTH \\ GB_WORTH of game-beasts.fth: the gems in a wall, the gold of the City
  lda #$C3
  ldy #$DB
  jmp IG_FAR
END-CODE
: LAMP-FALLS \\ objects/oSolid.gml:35-43
  LAMP? DUP IF IG_COL C@ IG-CENTRE IG_ROW C@ 1+ IG-CENTRE 4 + 0 0 IG-LOOT-NEW  IG_COL C@ IG_ROW C@ 1+ IG-CHANGE THEN DROP ;
: IG-BREAK-CELL `], ['SHOP-WALL IG-BREAK-TRAP IG-GOLD-BRICK THEN', 'RUBBLE SHOP-WALL IG-BREAK-TRAP LAMP-FALLS CELL_WORTH IG-GOLD-BRICK THEN'],
  ['  sta IG_ORDER-1,y\n  dec IG_END\n', '  sta IG_ORDER-1,y\n  lda #157              \\ BLAST_WAKE\n  ldy #$E1\n  jsr IG_FAR\n  dec IG_END\n'],
  ['    MOBS-BLAST-BOX BL_ON C@ IF', '    MOBS-BLAST-BOX IG_END @ IG_ADOPT IG_END ! BL_ON C@ IF'],   // what a dead shopkeeper leaves is listed before the next bomb goes off
  ['reset: jsr IG_BLAST_BORN\n  lda #IT_EXPLOSION\n', 'reset: lda OTYPE,x\n  cmp #IT_FROGBOMB\n  bne blast\n  lda #33              \\ oFireFrogBomb.gml:14-19\n  sta FX_ORIGIN\n  lda #0\n  sta FX_ORIGIN+1\n  lda #$FB\n  ldy #$B4             \\ FX_AREA_ACTOR\n  jsr IG_FAR\nblast: jsr IG_BLAST_BORN\n  lda #5           \\ oExplosion.gml 7: the picture shakes\n  cmp SHAKE_COUNT\n  bcc shaken\n  sta SHAKE_COUNT\nshaken: lda #IT_EXPLOSION\n'],
  ['DUP IG-TYPE@ IG-REST-LOOK IF', 'DUP LIES-RIGHT IF'],
  [`: IG-GOLD-BRICK
  IG_SIDE C@ DUP IT_BRICK_GOLD_LOOK = OVER IT_BRICK_BIG_LOOK = OR IF
    IT_BRICK_BIG_LOOK = IF IG_BRICK_BIG ELSE IG_BRICK_SMALL THEN
    IG-QUEUE-BRICK-FAST IG-FLUSH-DEBRIS
  ELSE DROP THEN ;`, `CODE IG-GOLD-LOOK ( -- flag )
  lda IG_SIDE
  cmp L_GOLD+1
  beq big
  cmp L_GOLD+3
  beq big
  cmp L_GOLD
  beq small
  cmp L_GOLD+2
  bne empty
small: jsr IG_BRICK_SMALL
  jmp found
big: jsr IG_BRICK_BIG
found: lda #255
  bne result
empty: lda #0
result: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
: IG-GOLD-BRICK
  IG-GOLD-LOOK IF IG-QUEUE-BRICK-FAST IG-FLUSH-DEBRIS THEN ;`],
  [': IG-CHANGE ( c r -- ok ) >R >R 0 0 R> R> IG-EDIT\n  DUP IF HERO-DIRTY 1 IG_DIRTY C! 1 IG_MDIRTY C! ELSE 1 IG_FAILED C! THEN ;\n', ''],   // game-block.fth has the game's
  [': IG-BLAST-BLOCKS\n', `CODE BLOCK_WORTH \\ GB_BLOCKWORTH: push block IG_J breaks
  lda #$C3
  ldy #$D8
  jmp IG_FAR
END-CODE
CODE BLASTED ( -- f ) \\ the first push block from IG_J on that touches BOX2, SIZE2: IG_J, BOX
  lda IG_J
  asl a
  asl a
  tay
loop: lda IG_J
  cmp LOOSE            \\ not the parts of the boulder and of Olmec
  bcc one
  cmp H_BLOCKCOUNT
  bcs none
  sty EDGE
  tay
  lda BFALL,y
  ldy EDGE
  and #64              \\ but the falling platforms of the ice caves
  beq none
one: sec
  lda H_BLOCKS,y
  sta BOX
  sbc BOX2
  sta BOXSIZE
  lda H_BLOCKS+1,y
  sta BOX+1
  sbc BOX2+1
  sta BOXSIZE+1
  lda BOXSIZE
  clc
  adc #15
  sta BOXSIZE
  lda BOXSIZE+1
  adc #0
  bne no
  lda SIZE2
  clc
  adc #14
  cmp BOXSIZE
  bcc no
  sec
  lda H_BLOCKS+2,y
  sta BOX+2
  sbc BOX2+2
  sta BOXSIZE
  lda H_BLOCKS+3,y
  sta BOX+3
  sbc BOX2+3
  sta BOXSIZE+1
  lda BOXSIZE
  clc
  adc #15
  sta BOXSIZE
  lda BOXSIZE+1
  adc #0
  bne no
  lda SIZE2+2
  clc
  adc #14
  cmp BOXSIZE
  bcc no
  lda #1
  bne out
none: lda #0
out: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
no: iny
  iny
  iny
  iny
  inc IG_J
  bne loop
END-CODE
${lifts('BLAST_LIFTS')}: IG-BLAST-BLOCKS
  BLAST_LIFTS
`],
  // The block search keeps the caller's box, also when a boulder or mattock supplied it.
  [`0 IG_J ! BEGIN IG_J C@ H_BLOCKCOUNT C@ BL_ON C@ - U< WHILE
    IG_J C@ 4 * H_BLOCKS + DUP @ BOX ! 2 + @ BOX 2 + !
    16 BOXSIZE ! 16 BOXSIZE 2 + !
    TOUCH? IF BOX`, '0 IG_J ! BEGIN BLASTED WHILE BOX'], ['IG_J C@ LEVEL-BLOCK-REMOVE ELSE IG_J C@ 1+ IG_J C! THEN', 'BLOCK_WORTH IG_J C@ LEVEL-BLOCK-REMOVE'],
  ['  stx IG_TMP\n  lda 0,x\n  tax\n  lda OTYPE,x\n  cmp #IT_BOMB\n  bne release\n', '  lda #13\n  sta OLDNOISE\n  stx IG_TMP\n  lda 0,x\n  tax\n  lda OTYPE,x\n  cmp #IT_BOMB\n  bne release\n']);
// Cheaper: only treasure and supplies that he could take send the step on to IG-COLLECT, and one look finds the push block that a blast touches
hook('item-dispatch.fth', ['  cmp #41\n  bcs near\n  ldx IG_TMP\n  jmp post\n', `  cmp #41
  bcs near
  lda OFL,x
  and #32
  beq seen
  lda OSTATUS,x
  lsr a
  bcs near
seen: lda OTYPE,x
  jsr IG_TREASURE_REG
  bcs take
  cmp #IT_BOMBBAG
  beq take
  cmp #IT_BOMBBOX
  beq take
  cmp #IT_ROPEPILE
  bne near
take: ldx IG_TMP
  jmp post
`], ['post:\n  jsr IG_POST_NATIVE\n', `  lda #0
  beq runpost
post: lda IG_TREASURES
runpost: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  jsr IG_POST_NATIVE
`]);
hook('item-native.fth', ['other: iny\n  cmp #IT_CRATE\n  bne loop\n', 'other: iny\n  cmp #IT_CRATE\n  beq near\n  iny\n  cmp #IT_FLARECRATE\n  bne loop\n'],
  ['BY-HIM? IF\n', 'BY-HIM? IT_BALL IT? 0= AND IF\n'], ['  IT_GOLDIDOL IT? IF EXIT THEN\n', '  IT_GOLDIDOL IT? IF EXIT THEN\n      IT_KEY IT? IF EXIT THEN  IT_LOCKEDCHEST IT? IF EXIT THEN  IT_FLARECRATE IT? IF EXIT THEN\n']);   // what he can lift
hook('item-actions.fth', ['IG-SET-GEAR IG-MARK-DEAD ;', 'IG-SET-GEAR ITEMS_GET ;'], ['  DUP IG-ALIVE? 0= IF DROP EXIT THEN\n  DUP IG-MARK-DEAD\n', '  DUP IG-ALIVE? 0= IF DROP EXIT THEN\n  DUP FX-JAR\n  DUP IG-MARK-DEAD 12 OLDNOISE C!\n'],
  // a chest that opens is no picture of the background any more; the sounds
  [': IG-OPEN-CHEST ( slot -- )\n', ': IG-OPEN-CHEST ( slot -- )\n  IG-WAKE-ITEM 23 OLDNOISE C!\n'], ['  12 IG-ROLL 0= IF IT_BOMB', '  12 IG-ROLL 0= IF 30 OLDNOISE C! IT_BOMB'], [': IG-OPEN-CRATE ( slot -- )\n', ': IG-OPEN-CRATE ( slot -- )\n  5 OLDNOISE C! IG_SHOWS\n'], [': IG-OPEN-NEAR ( -- flag )\n', fs.readFileSync('forth/forth/game-open.fth', 'latin1') + ': IG-OPEN-NEAR ( -- flag )\n'],
  ['  DUP IG-TYPE@ IT_CHEST = IF', '  DUP IG-TYPE@ IT_FLARECRATE = IF IG_SHOWS IG-OPEN-FLARES -1 EXIT THEN\n  DUP IG-TYPE@ IT_CHEST = IF'], [': IG-SCATTER-SLOT', `CODE IG_SHOWS ( slot -- slot ) \\ RARE_SHOW: a poof
  stx IG_TMP
  lda 0,x
  tax
  lda #$9C
  ldy #$ED
  jsr IG_FAR
  ldx IG_TMP
  rts
END-CODE
: IG-SCATTER-SLOT`]);
{
  const s = fs.readFileSync(path.join(dir, 'item-actions.fth'), 'latin1'), found = /^CODE IG_CREATURE_FIND_PROJECTILE[^]*?^END-CODE\n/m.exec(s)[0];
  const [pick, throws] = s.replace(found, '').split(/^(?=: HERO-THROW )/m);
  write('item-gear.fth', pick); write('item-actions.fth', 'DECIMAL\n' + throws); write('item-projectile.fth', 'DECIMAL\n' + found);
}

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
let s = read('forth/tools/cross.js').replace(/^#!.*\n/, '');
s = swap(s, "require('./asm')", `require(${JSON.stringify(path.resolve(src, 'forth/tools/asm'))})`);
for (let i = 0; i < 2; i++) s = swap(s, "__dirname, '../stitch'", JSON.stringify(path.resolve('forth/stitch')));   // .fast and FAST: in the items' files
s = swap(s, 'const high = [], top = [], bank = [];', 'const high = [], top = [], bank = [], bank2 = [], bank3 = [], bank4 = [], bank5 = [], bank6 = [], bank7 = [], bank8 = [], bank9 = [], bank10 = [], bank11 = [];');
s = swap(s, "else if (a === '--bank') bank.push(args.shift());", "else if (a === '--bank') bank.push(args.shift());\n  else if (a === '--bank2') bank2.push(args.shift());\n  else if (a === '--bank3') bank3.push(args.shift());\n  else if (a === '--bank4') bank4.push(args.shift());\n  else if (a === '--bank5') bank5.push(args.shift());\n  else if (a === '--bank6') bank6.push(args.shift());\n  else if (a === '--bank7') bank7.push(args.shift());\n  else if (a === '--bank8') bank8.push(args.shift());\n  else if (a === '--bank9') bank9.push(args.shift());\n  else if (a === '--bank10') bank10.push(args.shift());\n  else if (a === '--bank11') bank11.push(args.shift());");
s = swap(s, 'const img = Buffer.alloc(0x8000);', 'const img = Buffer.alloc(0x3C000);');
s = swap(s, 'const RAM_END = overlay?.ramEnd ?? 0x600;', 'const RAM_END = overlay?.ramEnd ?? 0x05E5;');
s = swap(s, "fail('variables over 05FF')", "fail('variables overlap fixed game state at $05E5')");
s = swap(s, 'let here = 32, link = 0, now = 0;', `let here = ${liveBridge.origin - 0x8000 + liveBridge.bytes}, link = 0, now = 0;`);
s = swap(s, "name: '16 KB at 8000'", `name: '16 KB at 8000 (including ${liveBridge.bytes} bytes reserved for the live prompt bridge)'`);
s = swap(s, "{ at: 0x4000, end: 0x6000, name: '8 KB at C000' }]", `...${JSON.stringify(LINK_BANKS)}.map((n, i) => {
  const at = 0x4000 * (i + 1), start = n === 25 ? ${HERO_TABLES} : n === 5 ? ${DRAW} : i === 11 ? 0x1000 : 0;
  const end = n === 5 ? ${DRAW_END} : i === 11 ? ${COLD_GAME[0][0]} : i === 12 ? ${COLD_DRAW[0][0]} : n === ${COLD_STEP} ? ${COLD_STEP_DOORS[0][0]} : 0x2000;
  return { at: at + start, end: at + end, name: 'bank ' + n + (i === 12 ? ' at A000' : ' at C000') };
})]`);
s = swap(s, 'const org = () => ORG + here;', 'const moved = () => Math.max(0, now - 3) * 0x4000 + (now === 15 ? 0x2000 : 0);\nconst org = () => ORG + here - moved();');
s = swap(s, 'const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);', 'const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + moved());');
s = swap(s, '  const from = here;\n  let xtAt;', `  const from = here;
  let xtAt;`);
s = swap(s, "const xtOf = w => w.kind === 'op' ? w.value : ((now !== 3 && w.far) || w.xt)", `const startIn25 = new Set(['SETUP_MACHINE', 'PADS_INIT']);
const startIn27 = new Set(['HERO-COLOURS', 'WOKEN_SCAN']);
const coldIn7 = new Set(['H_KEYS', 'H_FALL_DAMAGE_NATIVE', 'H_LANDS_HARD', 'IG_CREDIT']);   // keep these out of banks 25 and 18
const coldGame = new Map(${JSON.stringify(COLD_GAME.map(([at, n]) => [n, (at - 1) & 255]))}), coldDraw = new Set(${JSON.stringify(COLD_DRAW.map(([, n]) => n))});
const coldStep = new Map(${JSON.stringify(COLD_STEP_DOORS.map(([at, n]) => [n, (at - 1) & 255]))});
const stepPrivate = new Set(['GHOST_CELL', 'GHOST_RECORD', 'FX_DRINK', 'CAM_LOW', 'CAM_HIGH', 'CAM_OFFSET', 'CAM_SLACK', 'CAM_AXIS', 'BIGGER', 'LOOK_AROUND', 'SPEEDS_SCALE', 'SPEEDS_FALL', 'X_HALF', 'X_SLOWS', 'Y_HALF', 'Y_FIFTHS', 'BLOW_COUNTS', 'BLOW_MISSES', 'REDDEN_UNDER', 'PUFF_OUT', 'TALLY', 'SOUNDS', 'IN_AIR', 'FX_REDDEN', 'IG-SKULL-ROLLS', 'FX_SCENE_POINT', 'SCENE_ROOM', 'SCENE_PUT', 'FX_SCENE_PART', 'FX_SCENE_SEND', 'FX_CELL_MIDDLE', 'LEAF', 'SHOP_THING', 'SHOP_ONWARD', 'SHOP_QUARTER', 'SHOP_STOREY', 'SHOP_OPENS', 'DRIP_CELL', 'DRIP_UNDER', 'DRIP_FALLS', 'FX_SPIKED', 'FX_REDDENS', 'COUNT_ONE', 'EXIT_AXIS', 'EXIT_ROW', 'EXIT_COLUMN', 'SECOND_DOOR', 'HE_LEAVES', 'HE_STAYS']);
const coldPrivate = new Set(['HUNDREDS', 'FX_BUBBLES', 'LOOT_GEMS', 'ON_ROPE', 'KIT_PUT', 'KIT_WORN', 'KIT_ROLL', 'LIGHT_THING', 'TAKES_ALONG']);   // helpers of words in bank 123, called only there: no doors
const drawPrivate = new Set(['COMPASS_AIMS', 'COMPASS_DRAWS']);   // the same at A000 of bank 123
const partOf = w => startIn27.has(w.name) ? 9 : /\\/(game-fade|fade-palette)\\.fth$/.test(w.source) || coldStep.has(w.name) || stepPrivate.has(w.name) ? 16 : coldDraw.has(w.name) || drawPrivate.has(w.name) || w.source.endsWith('/ball.fth') ? 15 : (coldGame.has(w.name) || coldPrivate.has(w.name) || /\\/(game-particles|item-start)\\.fth$/.test(w.source)) ? 14 : startIn25.has(w.name) ? 7 : (bank11.includes(w.source) || coldIn7.has(w.name)) ? 13 : bank10.includes(w.source) ? 12 : bank9.includes(w.source) ? 11 : bank8.includes(w.source) ? 10 : bank7.includes(w.source) ? 9 : bank6.includes(w.source) ? 8 : bank5.includes(w.source) ? 7 : bank4.includes(w.source) ? 6 : bank3.includes(w.source) ? 5 : bank2.includes(w.source) ? 4 : bank.includes(w.source) ? 3 : 0;
const sameMapping = (from, to) => from === to || from === 15 && to === 10;
const farShort = new Set(), farBack = new Set(), KEEP = new Set(['H_GEAR_JUMP', 'H_POINT_REG', 'H_MUL_CORE', 'CELLFLAGS', 'BLOCK_CELL', 'CAVE_LOOK', 'IG_CANONICAL', 'IG_CREATURE_FIND_PROJECTILE']);   // KEEP: takes and gives back A. words called from another bank: their way in at 8000
const calls = w => (w.kind === 'colon' ? w.steps.map(s => s.w ?? (s.v?.kind && s.v)) : w.kind === 'code' ? names(w).map(n => dict.get(n)) : []).filter(Boolean);
// fixed words that a bank other than 21 calls: if they call one of 21, the caller's bank has to come back
const fromBanks = new Set(), follow = w => { for (const t of calls(w)) if (!partOf(t) && !fromBanks.has(t)) { fromBanks.add(t); follow(t); } };
for (const w of used) if (partOf(w) > 3) follow(w);
for (const w of used) for (const t of calls(w)) {
  if (!t || t.kind === 'op' || t.kind === 'const' || partOf(t) < 3 || sameMapping(partOf(w), partOf(t))) continue;
  if (partOf(t) === 15) throw Error('use an A000 doorway for ' + t.name);
  (partOf(t) === 3 && !partOf(w) && !KEEP.has(t.name) && !fromBanks.has(w) ? farShort : farBack).add(t);
}
const xtOf = w => w.kind === 'op' ? w.value : ((!sameMapping(now, partOf(w)) && w.far) || w.xt)`);
s = swap(s, `  const far = bank.includes(w.source);
  if (far && w.kind !== 'const' && !w.hidden) {
    const home = xtOf(dict.get('HOME')) + 2;
    goTo(0); w.far = org(); cell(5); b(0x20); cell(home); b(0x4C); cell(0);   // jsr HOME; jmp word
  }
  goTo(overlay ? 3 : high.includes(w.source) ? 1 : top.includes(w.source) ? 2 : far ? 3 : 0);`, `  const place = partOf(w), back = farBack.has(w);
  if (back || farShort.has(w)) {
    const bankNumber = ${JSON.stringify(LINK_BANKS)}[place - 3] | 128;
    goTo(0); w.far = org(); cell(5);
    if (place === 14 || place === 16) { const door = (place === 14 ? coldGame : coldStep).get(w.name); if (door === undefined) throw Error('no door in bank 123 or 124 for ' + w.name); b(0xA9, bankNumber, 0xA0, door, 0x4C); cell(xtOf(dict.get('IG_FAR')) + 2); }
    else if (back) { if (KEEP.has(w.name)) b(0x8D, 0xDB, 0x7F); b(0xAD, 0xCE, 6, 0x48, 0xA9, bankNumber, 0x8D, 0xCE, 6, 0x8D, 0x16, 0x51); if (KEEP.has(w.name)) b(0xAD, 0xDB, 0x7F); b(0x20); cell(0); if (KEEP.has(w.name)) { b(0x8D, 0xDB, 0x7F, 0x68, 0x8D, 0xCE, 6, 0x8D, 0x16, 0x51, 0xAD, 0xDB, 0x7F, 0x60); } else b(0x68, 0x8D, 0xCE, 6, 0x8D, 0x16, 0x51, 0x60); }
    else { b(0x20); cell(xtOf(dict.get('HOME_21')) + 2); b(0x4C); cell(0); }
  }
  // Leave room after the VM for the live prompt's bridge.
  goTo(['ALLOC_OBJ', 'REST-REMOVE'].includes(w.name) ? 0 : high.includes(w.source) ? 1 : top.includes(w.source) || ['COLD', 'SETUP', 'INIT_SCREEN', 'PREPARE_STAGE_DIRTY', 'WAIT-READY', 'NMI-HOOK!', 'LESS', '<', 'SHAKE', 'SHAKE!', 'SHAKE_TICK', 'SHAKE_Y'].includes(w.name) ? 2 : place);`);
s = swap(s, 'if (w.far) cellAt(w.far + 6, w.xt + 2);', 'if (w.far && place !== 14 && place !== 16) img.writeUInt16LE(w.xt + 2, w.far - ORG + (back ? KEEP.has(w.name) ? 21 : 15 : 6));');
s = swap(s, 'else fs.rmSync(bankFile, { force: true });', `else fs.rmSync(bankFile, { force: true });\nfor (let i = 1; i < ${LINK_BANKS.length}; i++) fs.writeFileSync(bankFile + (i + 1), img.subarray(0x4000 * (i + 1) + (i === 4 ? ${HERO_TABLES} : i === 7 ? ${DRAW} : i === 11 ? 0x1000 : 0), part[3 + i].at));`);
s = swap(s, 'w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000', `partOf(w) === 15 ? 0xA000 - ${COLD} * 0x2000 : w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - ${JSON.stringify(LINK_BANKS)}[partOf(w) - 3] * 0x2000`);
s = swap(s, "const seen = new Set();", "fs.writeFileSync(stem + '.parts', code.map(w => `${partOf(w)} ${hex(w.xt + 2)} ${w.name}`).join('\\n'));\nfs.writeFileSync(stem + '.ways', code.filter(w => w.far).map(w => `${hex(w.far + 2)} ${w.name}`).join('\\n'));\nconst seen = new Set();");   // for a profile: which bank
s = swap(s, '[main, ...vectors].forEach(w => mark(w));', `[main, ...vectors, ...${JSON.stringify(ROOTS)}.map(n => dict.get(n) ?? (() => { throw Error('no ' + n); })())].forEach(w => mark(w));`);
s += "\nfs.writeFileSync(stem + '.sizes', JSON.stringify(Object.fromEntries(code.map(w => [w.name, w.size]))));";
s += `
const interruptWords = new Set();
for (const w of [...vectors, dict.get('EVERY-PICTURE')]) mark(w, interruptWords);
for (const w of code) if (/(?:sound|music)\\.fth$/.test(w.source)) interruptWords.add(w);
const inBank1 = w => partOf(w) === 0 && w.xt >= 0xA000 && w.xt < 0xC000;
const drawingWords = new Set();
for (const n of coldDraw) mark(dict.get(n), drawingWords);
for (const w of drawingWords) if (w.kind !== 'const' && (inBank1(w) || partOf(w) >= 3 && !sameMapping(15, partOf(w))))
  throw Error('the lower half of the cold bank cannot use ' + w.name);
for (const w of interruptWords) if (inBank1(w) || partOf(w) === 15) throw Error('interrupt cannot use ' + w.name + ' while drawing maps A000');
for (const n of ['DRAW_COLD_CHAIN', 'DRAW_COLD_EFFECTS', 'BALL_LEASH', 'BALL_TUG']) if (inBank1(dict.get(n))) throw Error(n + ' must keep running while A000 is mapped');
fs.writeFileSync(stem + '.interrupts', JSON.stringify({ words: [...interruptWords].map(w => w.name), highEnd: ORG + part[1].at }));`;
if (process.env.SIZES) {                                // for a look at what fills the banks: bytes of each file, limits lifted
  s = swap(s, 'if (here >= (spotEnd ?? part[now].end))', 'if (false)');
  s += `\nconst sum = {}; let old; const order = words.filter(w => w.xt && w.kind !== 'op').sort((a, b) => partOf(a) - partOf(b) || a.xt - b.xt);
order.forEach((w, i) => { const n = order[i + 1]; const k = path.basename(w.source) + ' ' + (partOf(w) || (w.xt >= 0xE000 ? w.xt >= 0xF000 ? 'vm' : 'E000' : '8000')); const d = n ? n.xt - w.xt : 0; sum[k] = (sum[k] ?? 0) + (d > 0 && d < 3000 ? d : 0); });
console.log(Object.entries(sum).map(([k, n]) => n + '\\t' + k).join('\\n'));`;
  s = "const path = require('path');\n" + s;
}
fs.writeFileSync(path.join(out, 'link.js'), s);
