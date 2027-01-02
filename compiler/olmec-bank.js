#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// Level 16's banks behind a finished game, for forth/olmec-bank.sh: 90 the renderer of the high room, 91 its step (forth/forth/game-olmec.fth).
//   olmec-bank.js link GAME OUT        OUT/tall-link.fth, OUT/tall-fixed.fth, OUT/body-header.fth, OUT/body-prep.fth, OUT/link-a000.js for bank 90; OUT/olmec-link.fth for bank 91
//   olmec-bank.js room GAME OUT        OUT/olmec-room.fth: bank 90's door, for bank 91
//   olmec-bank.js join OUT AREAS.nes   both banks into the ROM
const fs = require('fs'), path = require('path');
const { assemble } = require('../forth/tools/asm');
const { olmecSprites } = require('../forth/tools/olmec-sprites');
const { olmecVines } = require('./olmec-vines');
const { olmecEffects, olmecThings } = require('../forth/tools/olmec-effects');
const K8 = 0x2000, TALL = 90, GAME = 91, EFFECTS = 93, SPRITES = 118, FREE = 0x5E5, SCRATCH = 0x5F8;    // FREE: Olmec's RAM begins here; the game's variables must end below
const FAST_ROW = 0xDB00;
const MOB_BOUNDS = 0xBD00;
const MOB_LOOKS = 0xBE00;
const MOB_OFFGRID = 0xBD80;
const ITEM_SCAN = 0xBE60;
const fail = s => { throw Error('olmec-bank: ' + s); }, hex = n => n.toString(16).toUpperCase();
const lines = f => fs.readFileSync(f, 'latin1').trim().split('\n');
const symbols = f => new Map(lines(f).map(l => [l.slice(5), parseInt(l, 16)]));
const word = (source, name) => (new RegExp('^CODE ' + name + '\\b[^]*?^END-CODE', 'm').exec(source) ?? fail('no ' + name))[0];
// words of the game: where they lie, or their way in, which finds the bank itself
function words(game) {
  const parts = new Map(lines(path.join(game, 'game.parts')).map(l => { const [p, a, n] = l.split(' '); return [n, { part: +p, at: parseInt(a, 16) }]; })), ways = new Map(lines(path.join(game, 'game.ways')).map(l => [l.split(' ')[1], parseInt(l, 16)]));
  const need = n => parts.get(n) ?? fail('the game has no word ' + n);
  return { fixed: n => need(n).part ? fail(n + ' is not on the fixed side') : need(n).at,
    native: n => need(n).at,
    from21: n => { const w = need(n); return w.part === 0 || w.part === 3 ? w.at : ways.get(n) ?? fail(n + ' has no way in from bank 21'); } };
}
const PLAIN = ['CELL_PTR', 'LOOK_PTR', 'LIGHT-PIECES', 'MAY-WRITE', 'ADVANCE-CAMERA', 'SEND_STAGE', 'SEND_COMMIT', 'WAIT-READY', 'WAIT_SPARE',
  'OLMEC_DOOR', 'L_CALL', 'EFFECT', 'SHAKE', 'MUSIC_START', 'BLOCKS_REBUILD', 'GRID_DIRTY', 'CHANGE-CELL', 'CREATURE_MAKE', 'IG_FAR'];
const FROM21 = ['BUTTONS', 'HERO_LATER', 'CAMERA', 'STEP-WORLD', 'SHOW-CREATURES', 'STEP-RESULT', 'SAY_CHANGES', 'TURN_THINGS', 'DRAW-SPRITES'];
const TALLS = ['MOD30', 'CELL_PTR', 'LOOK_PTR', 'QUEUE_RECORD', 'PUT_COL', 'SCROLL_REGS', 'SELECT_DATA'];
const INTERRUPTS = ['NMI', 'IRQ', 'EVERY-PICTURE', 'SOUND_TICK', 'MUSIC_TICK', 'SPRITE_CHR_SEND', 'NMI_CALL', 'PUT_COL', 'PUT_ROW', 'PUT_DIRTY'];          // while A000 is not the game's

function fixed(_src, out) {
  const engine = fs.readFileSync(path.join(out, 'items/engine.fth'), 'latin1');
  const body = fs.readFileSync('forth/forth/olmec-draw.fth', 'latin1');
  const calls = fs.readFileSync('forth/forth/olmec-call.fth', 'latin1');
  const sprites = fs.readFileSync('forth/forth/game-olmec-sprite-entry.fth', 'latin1');
  const hook = 'bottomdone: lda READY';
  if (!engine.includes(hook)) fail('engine bottom IRQ has changed');
  const constants = body.slice(body.indexOf('HEX'), body.indexOf('CODE BG_OCCLUDED'));
  const enabled = code => code.replace(/(CODE [^\n]*\n)/, '$1  lda OLMEC_RASTER\n  beq done\n');
  const irq = enabled(word(body, 'BG_BOTTOM'));
  fs.writeFileSync(path.join(out, 'game-engine.fth'), engine.replace('CODE IRQ\n', constants + irq + '\nHEX\nCODE IRQ\n')
    .replace(hook, 'bottomdone: jsr BG_BOTTOM\n  lda READY'));
  fs.writeFileSync(path.join(out, 'olmec-nmi.fth'), 'HEX\n' + enabled(word(body, 'BG_NMI')) + '\nDECIMAL\n');
  // These bytes are separate from the compiler allocations shared with the other links.
  fs.writeFileSync(path.join(out, 'olmec-ram.fth'), `HEX\n${hex(FREE)} CONSTANT OLMEC_RASTER\n${hex(FREE + 1)} CONSTANT OLMEC_SPRITE_INDEX\n${hex(FREE + 2)} CONSTANT OLMEC_GOLD_SIZE\n${hex(FREE + 3)} CONSTANT OLMEC_CALL_TARGET\nDECIMAL\n`);
  fs.writeFileSync(path.join(out, 'olmec-fixed.fth'), ['HEX', word(calls, 'OLMEC_DOOR'), sprites].join('\n'));
}

function link(game, out, title) {
  const w = words(game), engine = fs.readFileSync(path.join(game, 'src/forth/forth/engine.fth'), 'latin1'), body = fs.readFileSync('forth/forth/olmec-draw.fth', 'latin1');
  const gameSymbols = symbols(path.join(game, 'game.sym'));
  for (const n of [...TALLS, ...INTERRUPTS]) { const a = w.fixed(n); if (a >= 0xA000 && a < 0xC000) fail(`${n} lies at ${hex(a)}, where level 16 maps other banks`); }
  const top = fs.readFileSync(path.join(game, 'game.img')).readUInt16LE(0); if (!(top > 0x320 && top <= FREE)) fail(`the game's variables end at ${hex(top)}, level 16 wants its RAM from ${hex(FREE)} on`);   // the image begins with that address
  const alias = /^CODE RAM_ALIAS\n[^]*?^END-CODE\n/m.exec(engine) ?? fail('no RAM_ALIAS');
  fs.writeFileSync(path.join(out, 'tall-link.fth'), ['\\ Made by compiler/olmec-bank.js', 'HEX', ...TALLS.map(n => `${hex(w.fixed(n))} CONSTANT ${n}`), `${hex(SCRATCH)} CONSTANT TALL_VALUE`, 'DECIMAL', ''].join('\n'));
  const tall = fs.readFileSync('forth/forth/tall-map.fth', 'latin1'); if (!tall.includes('VARIABLE TALL_VALUE\n')) fail('tall-map.fth has changed');
  fs.writeFileSync(path.join(out, 'tall-fixed.fth'), 'HIDE\n' + alias[0] + tall.replace('VARIABLE TALL_VALUE\n', ''));
  // the moving background's part, as forth/olmec-tall-test.sh changes it for this room
  const header = body.indexOf('\\ The fixed instruction bytes'), fixed = body.indexOf('\\ Fixed entry points:'); if (header < 0 || fixed < header) fail('olmec-draw.fth has changed');
  let prep = body.slice(header, fixed);
  for (const [a, b] of [['jsr FETCH_TILE', 'jsr TALL_FETCH_TILE'], ['oldpart: jsr SELECT_DATA', 'oldpart: lda #2\n  sta MAPPER_BANK\n  sta $5116'], ['adc #$69', 'adc #$C9'], ['ora #$C0', 'ora #$D4'], ['lda $C400,y', 'lda $D800,y']]) { if (!prep.includes(a)) fail('olmec-draw.fth has no ' + a); prep = prep.replace(a, () => b); }
  const directRows = fs.readFileSync('forth/forth/olmec-row-direct.fth', 'latin1');
  for (const name of ['BG_ROW_VISIBLE', 'BG_ROW_POINTERS', 'BG_READ_TILE_RECORD']) {
    const definition = new RegExp('^CODE ' + name + '\\b[^]*?^END-CODE', 'm');
    if (!definition.test(prep) || !definition.test(directRows)) fail('no row decoder ' + name);
    prep = prep.replace(definition, () => directRows.match(definition)[0]);
  }
  const decodeRow = /^  ldx #0\nfastrow:[^]*?^  stx BG_ROW_COUNT$/m;
  const loadDictionary = '  lda BG_DICT_BASE\n  sta QADDR\n  lda BG_DICT_BASE+1\n  sta QADDR+1\n';
  if (!decodeRow.test(prep) || !prep.includes(loadDictionary)) fail('the packed row decoder changed');
  prep = prep.replace(decodeRow, '  jsr BG_READ_PHASE_ROW').replace(loadDictionary, '');
  prep = prep.replace('CODE BG_BUILD_PART\n', () =>
    `${hex(FAST_ROW)} CONSTANT BG_FAST_ROW\n` +
    directRows.slice(directRows.indexOf('CODE BG_READ_PHASE_ROW')) + '\nCODE BG_BUILD_PART\n');
  // With the same position and phase, only a new scroll stripe can need paint.
  const same = '  inc BG_SAME\nchanged:';
  if (!prep.includes(same)) fail('the unchanged body check moved');
  prep = prep.replace(same, `  inc BG_SAME
  lda PEND
  and #$1E
  bne changed
  lda #0
  sta BG_COUNT
  sta BG_WRITES
  lda BG_SAVE_BANK
  sta MAPPER_BANK
  sta $5116
  jmp busy
changed:`);
  fs.writeFileSync(path.join(out, 'body-header.fth'), 'HIDE\n' + body.slice(0, header)); fs.writeFileSync(path.join(out, 'body-prep.fth'), 'HEX HIDE\n' + prep + '\nDECIMAL\n');
  const art = JSON.parse(fs.readFileSync('build/art/olmec/area-layout.json'));
  const vineArt = olmecVines(JSON.parse(fs.readFileSync('build/art/olmec/window/sprite-window-layout.json')));
  fs.writeFileSync(path.join(out, 'vine-chr.bin'), vineArt.chr);
  fs.writeFileSync(path.join(out, 'vines.json'), JSON.stringify({ spriteClass: 3, page: vineArt.page, pairs: vineArt.pairs, poseStarts: vineArt.starts }));
  const fauna = process.env.OLMEC_WORSHIPPERS !== '0';
  const { page, spritesOf } = require('./area-beasts');
  const { at } = page('olmec'), worshipArt = spritesOf('olmec');
  const worshipFrames = name => worshipArt[name].frames.map(f => at[worshipArt[name].page + ':' + f]);
  if (worshipFrames('sCavemanWorshipR').length !== 9) fail('the worship animation has changed');
  const sprites = olmecSprites().source.replace(/^VARIABLE OLMEC_AT[^]*?^VARIABLE OLMEC_PIC[^\n]*\n/m,
    `7210 CONSTANT OLMEC_AT\n7212 CONSTANT OLMEC_AT2\n${hex(gameSymbols.get('OLMEC_SPRITE_INDEX'))} CONSTANT OLMEC_N\n`)
    .replace('  lda OLMEC_AT2+2\n', '  lda $7215\n  and #1\n').replace('  jsr WINDOW_RESERVE', '  ora WINDOW_USED\n  sta WINDOW_USED')
    .replaceAll('WINDOW_DRAW_FRAME', 'L_DRAW_FRAME');
  fs.writeFileSync(path.join(out, 'tall-sprites.fth'), ['HEX',
    `${hex(w.fixed('OLMEC_IN_TALL'))} CONSTANT OLMEC_IN_TALL`, `${hex(w.native('DRAW_FRAME'))} CONSTANT L_DRAW_FRAME`,
    `${hex(w.native('PUT_SLOT'))} CONSTANT L_PUT_SLOT`,
    `${hex(art.prgFrameBankStart + 2 | 0x80)} CONSTANT L_WORSHIP_PAGE`,
    `${hex(worshipFrames('sHawkLeft')[0])} CONSTANT L_HAWK_WORSHIP`,
    'CODE L_WORSHIP_FRAMES\n  .byte ' + worshipFrames('sCavemanWorshipR').join(' ') + '\nEND-CODE',
    `${hex(0x80 | SPRITES)} CONSTANT L_SPRITE_PAGE`, 'D6 CONSTANT WINDOW_USED',
    '5FA CONSTANT VINE_RESTORE_SLOT', '5FB CONSTANT VINE_RESTORE_BANK',
    '666 CONSTANT BASEY', 'CODE OLMEC_BALL\n  ldy #11\n  jmp OLMEC_IN_TALL\nEND-CODE',
    sprites, fs.readFileSync('forth/forth/game-olmec-sprite-page.fth', 'latin1'),
    vineArt.source, fs.readFileSync('forth/forth/game-olmec-vines.fth', 'latin1')].join('\n'));
  fs.writeFileSync(path.join(out, 'effects-code.fth'), [
    `HEX ${hex(w.fixed('RAM_ALIAS'))} CONSTANT RAM_ALIAS`,
    ...['PUT_ITEM', 'PUT_BEAST', 'PUT_ROPE', 'FIRST_FRAMES', 'AT_SLOT'].map(n => `${hex(w.native(n))} CONSTANT L_${n}`),
    'DECIMAL', olmecEffects('build/art/olmec/'), olmecThings('build/art/olmec/window/'),
    fs.readFileSync('forth/forth/game-olmec-effects.fth', 'latin1'),
    fs.readFileSync('forth/forth/game-olmec-things.fth', 'latin1')].join('\n'));
  fs.writeFileSync(path.join(out, 'effects-main.fth'), ': MAIN HOME OLMEC_EFFECTS OLMEC_THINGS ;\n');
  fs.writeFileSync(path.join(out, 'tall-main.fth'), ': MAIN HOME TALL_DISPATCH BG_RESET_IMPL BG_BEGIN_IMPL BG_PART_IMPL BG_ARM_IMPL OLMEC_SPRITES OLMEC_VINES ;\n');
  let linker = fs.readFileSync('forth/tools/cross.js', 'utf8');            // a bank at A000 in the place of the one at C000
  for (const [a, b] of [["require('./asm')", `require(${JSON.stringify(path.resolve('forth/tools/asm'))})`], ['const org = () => ORG + here;', 'const org = () => ORG + here - (now === 3 ? 0x2000 : 0);'], ['const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);', 'const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + (now === 3 ? 0x2000 : 0));']]) { if (!linker.includes(a)) fail('cross.js has no ' + a); linker = linker.replace(a, () => b); }
  if (linker.split("__dirname, '../stitch'").length !== 3) fail('cross.js has changed: stitch');
  fs.writeFileSync(path.join(out, 'link-a000.js'), linker.replaceAll("__dirname, '../stitch'", JSON.stringify(path.resolve('forth/stitch'))));
  const old = fs.readFileSync(path.join(title, 'title-link.fth'), 'latin1'), jump = (n, code) => { if (!old.includes(`CODE ${n}\n`)) out2.push(`CODE ${n}\n${code}END-CODE`); }, out2 = ['\\ Made by compiler/olmec-bank.js', 'HEX HIDE', `${hex(TALL | 128)} CONSTANT TALL_BANK`, `${hex(GAME | 128)} CONSTANT OLMEC_BANK`];
  for (const [n, v] of gameSymbols) {
    if (/^(?:OLMEC_RASTER|BG_(?:MAP_BANK|PHASE_TABLE|TILE_BASE|INDEX_BASE|DICT_BASE|CHR_BASE|PHASE_SHIFT|FORCE|STATE|ERR))$/.test(n) &&
      !old.includes(` CONSTANT ${n}\n`)) out2.push(`${hex(v)} CONSTANT ${n}`);
  }
  const layout = JSON.parse(fs.readFileSync(path.join(out, 'pack/overlay-layout.json'))).frames[0];
  if (!Number.isInteger(layout.attributeOffset)) fail('the game needs the direct ExRAM plane');
  for (const [name, value] of Object.entries({ L_TILE_BASE: 0xc000 + layout.tileOffset,
    L_ATTR_BASE: 0xc000 + layout.attributeOffset })) {
    out2.push(`${hex(value)} CONSTANT ${name}`);
  }
  const riser = fauna ? w.fixed('CREATURE_RISES') : 0;
  out2.push(`${hex(w.fixed('WAIT_SPARE'))} CONSTANT L_WAIT_SPARE`,
    `${hex(w.fixed('CREATURE_MAKE'))} CONSTANT L_MAKER`, `${hex(riser)} CONSTANT L_RISER`,
    `${hex(w.fixed('OLMEC_GOLD_DROP'))} CONSTANT L_GOLD_DROP`);
  const calls = fs.readFileSync('forth/forth/olmec-call.fth', 'latin1');
  fs.writeFileSync(path.join(out, 'olmec-ops.fth'), calls.replace(/^CODE OLMEC_DOOR\b[^]*?^END-CODE\n/m, ''));
  for (const [n, v] of [['COLD_BANK', 21 | 128], ['START_BANK', 27 | 128]]) if (!old.includes(` CONSTANT ${n}\n`)) out2.push(`${hex(v)} CONSTANT ${n}`);
  for (const n of PLAIN) jump(n, `  jmp $${hex(w.fixed(n))}\n`);
  const lava = (name, body) => `CODE ${name}\n${fauna ? body : '  rts'}\nEND-CODE`;
  out2.push(lava('L-LAVA-INIT', '  lda #$A8\n  ldy #$ED\n  jsr IG_FAR\n  lda #$B4\n  ldy #$F0\n  jmp IG_FAR'),
    lava('L-LAVA-SPURTS', '  lda #$B4\n  ldy #$F3\n  jmp IG_FAR'),
    lava('L-MAGMA-STEP', '  lda #$B4\n  ldy #$F9\n  jmp IG_FAR'));
  fs.writeFileSync(path.join(out, 'olmec-link.fth'), out2.join('\n') + '\nDECIMAL\n');
  fs.writeFileSync(path.join(out, 'olmec-far.fth'), ['\\ Made by compiler/olmec-bank.js', 'HEX HIDE', ...FROM21.map(n => { const a = w.from21(n); return `CODE ${n}\n  lda #$${hex(a & 255)}\n  ldy #$${hex(a >> 8)}\n  jmp L_CALL\nEND-CODE`; }), 'DECIMAL', ''].join('\n'));
}
function room(game, out) {
  const s = symbols(path.join(out, 'tall.sym')); fs.appendFileSync(path.join(out, 'olmec-link.fth'), `HEX\n${hex(s.get('TALL_DISPATCH') ?? fail('no TALL_DISPATCH'))} CONSTANT TALL_DISPATCH\nDECIMAL\n`);
  const wrappers = ['BG_RESET_IMPL', 'BG_BEGIN_IMPL', 'BG_PART_IMPL', 'BG_ARM_IMPL', 'OLMEC_VINES'].map(name =>
    `CODE ${name.replace('_IMPL', '')}\n  lda #TALL_BANK\n  sta $5115\n  jsr $${hex(s.get(name) ?? fail('no ' + name))}\n  jmp L_ROM\nEND-CODE`);
  fs.writeFileSync(path.join(out, 'olmec-overlay.fth'), ['HEX', ...wrappers, 'DECIMAL', ''].join('\n'));
}
function join(out, file) {
  const rom = fs.readFileSync(file), put = (n, bytes, main) => { const to = rom.subarray(16 + n * K8, 16 + (n + 1) * K8); if (to.some(b => b && b !== 255)) fail(`bank ${n} is in use`); if (bytes.length > K8 - (main ? 3 : 0)) fail(`bank ${n} is too full`); bytes.copy(to); if (main) to.set([0x4C, main & 255, main >> 8], K8 - 3); };
  // Only these switchable banks are installed. MAIN and HOME are linker roots.
  for (const [name, base] of [['tall', 0xa000], ['olmec-game', 0xc000], ['effects', 0xa000]]) {
    for (const line of lines(path.join(out, `${name}.sym`))) {
      const word = line.slice(5), at = parseInt(line, 16);
      if (word === 'IMG') break;
      if (!['MAIN', 'HOME'].includes(word) && (at < base || at >= base + K8)) fail(`${word} in ${name} requires an uninstalled fixed word`);
    }
  }
  put(88, fs.readFileSync(path.join(out, 'olmec-88.bin')));
  const layout = JSON.parse(fs.readFileSync(path.join(out, 'pack/overlay-layout.json')));
  const map = fs.readFileSync(path.join(out, 'pack/overlay-map-89.bin'));
  const gameDir = process.env.GAME || 'build/levels/game';
  const tallSymbols = symbols(path.join(out, 'tall.sym'));
  const fast = word(fs.readFileSync('forth/forth/olmec-row-fast.fth', 'latin1'), 'BG_FAST_ROW')
    .trimEnd().split('\n').slice(1, -1).map((line, i) => [line, i + 2]);
  const program = assemble('BG_FAST_ROW', fast, FAST_ROW, name => tallSymbols.get(name));
  const atFast = FAST_ROW - 0xc000;
  const atBounds = MOB_BOUNDS - 0xa000;
  if (layout.sizes.mapBytes > atFast || atFast + program.length > atBounds) fail('fast rows do not fit after the phase maps');
  Buffer.from(program).copy(map, atFast);
  const mobCode = ['olmec-mob-bounds', 'game-olmec-scan'].map(n => fs.readFileSync('forth/forth/' + n + '.fth', 'latin1')).join('\n');
  const mobSymbols = symbols(path.join(gameDir, 'mobs/mobs.sym')), gameSymbols = symbols(path.join(gameDir, 'game.sym'));
  for (const [name, start, end] of [['OLMEC_MOBS_MISS', MOB_BOUNDS, MOB_OFFGRID], ['M_BODY_OFFGRID', MOB_OFFGRID, MOB_LOOKS], ['M_BODY_LOOKS', MOB_LOOKS, ITEM_SCAN], ['OL_ITEM_SCAN', ITEM_SCAN, 0xC000]]) {
    const source = word(mobCode, name).trimEnd().split('\n').slice(1, -1).map((line, i) => [line, i + 2]);
    const code = assemble(name, source, start, n => mobSymbols.get(n) ?? gameSymbols.get(n));
    if (start + code.length > end) fail(name + ' does not fit');
    Buffer.from(code).copy(map, start - 0xA000);
  }
  put(89, map);
  const spriteArt = 'build/art/olmec/';
  const area = JSON.parse(fs.readFileSync(spriteArt + 'area-layout.json'));
  const { page: olPage } = olmecSprites();
  const framePage = name => fs.readFileSync(path.join(spriteArt, 'window', `${name}-${olPage}.bin`));
  const { packFrames } = require('../forth/tools/pack-frames');
  const sprites = packFrames(framePage('frames'), { base: area.windowBankBase1K, banks: framePage('frame-banks'),
    slots: framePage('frame-slots'), masks: framePage('frame-masks') });
  fs.readFileSync(path.join(gameDir, 'draw-5.bin')).copy(sprites, 0xF00);
  put(SPRITES, sprites);
  const art = fs.readFileSync(path.join(out, 'pack/olmec-area.chr')), chr = 16 + 128 * K8;
  for (const [bank, use] of Object.entries(layout.chrBanks)) {
    if (use !== 'olmec') continue;
    const at = chr + bank * 4096;
    if (rom.subarray(at, at + 4096).some(byte => byte !== 0)) fail('Olmec CHR bank ' + bank + ' is already in use');
    art.copy(rom, at, (bank - 128) * 4096, (bank - 127) * 4096);
  }
  const { page } = JSON.parse(fs.readFileSync(path.join(out, 'vines.json')));
  const vineOffset = chr + (area.physicalBase4K * 4 + area.windowBankBase1K + page) * 1024;
  const vineChr = fs.readFileSync(path.join(out, 'vine-chr.bin'));
  if (rom.subarray(vineOffset, vineOffset + 1024).some(Boolean)) fail('Olmec vine CHR padding is already in use');
  vineChr.copy(rom, vineOffset);
  const tall = fs.readFileSync(path.join(out, 'tall.bank')), game = fs.readFileSync(path.join(out, 'olmec-game.bank'));
  put(TALL, tall, tallSymbols.get('OLMEC_SPRITES'));
  const effects = fs.readFileSync(path.join(out, 'effects.bank')), fx = symbols(path.join(out, 'effects.sym'));
  if (effects.length > K8 - 6) fail('Olmec sprite doors overlap the effects bank');
  put(EFFECTS, effects, fx.get('OLMEC_EFFECTS'));
  const things = fx.get('OLMEC_THINGS');
  rom.set([0x4C, things & 255, things >> 8], 16 + (EFFECTS + 1) * K8 - 6);
  put(GAME, game, symbols(path.join(out, 'olmec-game.sym')).get('OLMEC-GAME'));
  fs.writeFileSync(file, rom); console.log(`level 16: bank ${TALL} ${tall.length} bytes, bank ${GAME} ${game.length} bytes`);
}
if (require.main === module) { const [what, ...args] = process.argv.slice(2); ({ fixed, link, room, join })[what](...args); }
