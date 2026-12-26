// Generate the opt-in A000 tall-room renderer from the normal engine.
// Only its map accesses differ. The source and normal entry points remain
// independent of the extra bank, so short rooms execute the usual code.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = process.argv[2],overlay=process.argv.includes('--overlay');
if (!out) throw Error('usage: node forth/tools/tall-map.js OUTPUT_DIRECTORY');
const source = fs.readFileSync(path.join(root, 'forth/engine.fth'), 'utf8');
const names = [
  'BACKDROP_TILE', 'FETCH_TILE', 'LOAD_COL', 'LOAD_ROW', 'LOAD_COL2', 'LOAD_ROW2',
  'STREAM', 'CHANGE-CELL', 'PREPARE_DIRTY',
  'PREPARE_STAGE_DIRTY', 'INIT_SCREEN'
];
const renamed = new Map(names.map(name => [name, 'TALL_' + name.replace('-', '_')]));
renamed.set('CELL_PTR', 'TALL_CELL_PTR');
const callPattern = new RegExp('\\b(jsr|jmp) (' + [...renamed.keys()].join('|') + ')(?![A-Z_0-9-])', 'g');
// The strip readers already have DATA_BANK selected and consume A into Y.
// Avoid the general fixed helper's save/restore and scratch traffic here.
// A000 remains executable while C000 holds RAM bank 2.
const renderRead = `CODE TALL_RENDER_LOOK
  lda #2
  sta MAPPER_BANK
  sta $5116
  lda (PTR),y
  tay
  lda DATA_BANK
  sta MAPPER_BANK
  sta $5116
  tya
  rts
END-CODE`;
const words = names.map(name => {
  const match = source.match(new RegExp('^CODE ' + name + '(?= |\\n)[^]*?^END-CODE$', 'm'));
  if (!match) throw Error('tall map: missing ' + name);
  let body = match[0].replace('CODE ' + name, 'CODE ' + renamed.get(name))
    .replace(callPattern, (_, op, target) => op + ' ' + renamed.get(target));
  if (overlay && name === 'BACKDROP_TILE') body = body.replace('$C400', '$D800');
  if (/^(FETCH_TILE|LOAD_COL2?|LOAD_ROW2?)$/.test(name)) {
    if (!body.includes('adc #$69') || !body.includes('lda (PTR),y'))
      throw Error('tall map: LOOK access changed in ' + name);
    body = body.replace('adc #$69', 'adc #$C9');
    if(overlay){
      // The combined room caches the five LOOK planes at D400..D8FF
      // in map RAM. Keep RAM 2 mapped for the whole strip/read batch.
      body=body.replace(/\$C([0-4])00/g,(_,n)=>'$D'+(Number(n)+4)+'00')
        .replaceAll('ora #$C0','ora #$D4');
    }else body=body.replace('lda (PTR),y','jsr TALL_RENDER_LOOK');
  } else if (name === 'CHANGE-CELL') {
    const before = 'lda 6,x\n  cmp (PTR),y\n  beq same_kind\n  sta (PTR),y';
    if (!body.includes(before) || (body.match(/sta \(PTR\),y/g) || []).length !== 3)
      throw Error('tall map: CHANGE-CELL access changed');
    if(!overlay)body = body.replace(before, 'jsr TALL_READ\n  cmp 6,x\n  beq same_kind\n  lda 6,x\n  sta (PTR),y')
      .replaceAll('sta (PTR),y', 'jsr TALL_WRITE');
  }
  if(overlay&&name==='INIT_SCREEN')body=body.replace('  jsr SELECT_DATA\n','');
  if(overlay&&name==='PREPARE_DIRTY'){
    // Both planes and their LOOK cache already share the same RAM bank.
    // Decode the cell's tile quadruple once; its four dirty quadrants only
    // need indexing, and the body predicate skips covered quadrants.
    const start='  dec QCOUNT\n  lda #0\n  sta QINDEX';
    if(!body.includes(start)||!body.includes('  jsr TALL_FETCH_TILE'))throw Error('tall map: dirty fetch changed');
    body=body.replace(start,`  dec QCOUNT
  jsr BG_CELL_OCCLUDED
  bcs next_cell
  lda QY
  lsr a
  sta $5205
  lda COLS
  sta $5206
  lda QX
  lsr a
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #$C9
  sta PTR+1
  lda PTR
  clc
  adc #$10
  sta PTR
  bcc read_cell
  inc PTR+1
read_cell: ldy #0
  lda (PTR),y
  tay
  lda $D400,y
  sta QADDR
  lda $D500,y
  sta QADDR+1
  lda $D600,y
  sta QADDR+2
  lda $D700,y
  sta QADDR+3
  lda $D800,y
  sta QLOOK
  lda #0
  sta QINDEX`)
      .replace('  jsr TALL_FETCH_TILE', `  jsr BG_OCCLUDED
  bcs skip
  ldy QINDEX
  lda QADDR,y
  cmp #$FF
  bne lit_quarter
  lda $DD80
  cmp #$E3
  bne plain_ff
  jsr TALL_BACKDROP_TILE
  sta TILE
  jmp prepared_quarter
plain_ff: lda #$FF
lit_quarter: sta TILE
  lda QLOOK
  sta EXBYTE
prepared_quarter:`)
      .replace('  dec ROWLEFT','next_cell: dec ROWLEFT');
  }
  return body;
});
// Cache the active LOOK planes and backdrop packet before initializing the combined room.
// D400..D8FF lies in the unused tail of the 55-row map's RAM bank.
const cache = `CODE TALL_CACHE_LOOKS
  stx XS
  lda #0
  sta DEST
  sta PTR
  lda #$C0
  sta DEST+1
  lda #$D4
  sta PTR+1
  ldx #5
page: ldy #0
byte: lda (DEST),y
  jsr TALL_WRITE
  iny
  bne byte
  inc DEST+1
  inc PTR+1
  dex
  bne page
  lda #$DD
  sta PTR+1
  ldy #0
backdrop: lda $DD00,y
  jsr TALL_WRITE
  iny
  cpy #129
  bne backdrop
  ldx XS
  rts
END-CODE`;
const dispatch = [
  'CODE TALL_DISPATCH',
  '  lda MAPPER_BANK', '  pha',
  ...(overlay?['  cpy #5','  bne mapped','  jsr SELECT_DATA','  jsr TALL_CACHE_LOOKS','  jmp restore','mapped: lda #2','  sta MAPPER_BANK','  sta $5116']:['  jsr SELECT_DATA']),
  ...['INIT_SCREEN', 'STREAM', 'PREPARE_DIRTY', 'CHANGE-CELL', 'PREPARE_STAGE_DIRTY'].flatMap((name, i) =>
    ['  cpy #' + i, '  bne next' + i, '  jsr ' + renamed.get(name), '  jmp restore', 'next' + i + ':']),
  'restore: pla', ...(overlay?['  sta MAPPER_BANK','  sta $5116','  rts']:['  jmp RAM_ALIAS']), 'END-CODE'
].join('\n');
fs.writeFileSync(path.join(out, 'tall-render.fth'), 'HEX HIDE\n' + (overlay?cache:renderRead) + '\n\n' + words.join('\n\n') + '\n\n' + dispatch + '\nDECIMAL\n');
