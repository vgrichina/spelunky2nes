// Generate the opt-in A000 tall-room renderer from the normal engine.
// Only its map accesses differ. The source and normal entry points remain
// independent of the extra bank, so short rooms execute the usual code.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = process.argv[2];
if (!out) throw Error('usage: node forth/tools/tall-map.js OUTPUT_DIRECTORY');
const source = fs.readFileSync(path.join(root, 'forth/engine.fth'), 'utf8');
const names = [
  'FETCH_TILE', 'LOAD_COL', 'LOAD_ROW', 'LOAD_COL2', 'LOAD_ROW2',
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
  if (/^(FETCH_TILE|LOAD_COL2?|LOAD_ROW2?)$/.test(name)) {
    if (!body.includes('adc #$69') || !body.includes('lda (PTR),y'))
      throw Error('tall map: LOOK access changed in ' + name);
    body = body.replace('adc #$69', 'adc #$C9').replace('lda (PTR),y', 'jsr TALL_RENDER_LOOK');
  } else if (name === 'CHANGE-CELL') {
    const before = 'lda 6,x\n  cmp (PTR),y\n  beq same_kind\n  sta (PTR),y';
    if (!body.includes(before) || (body.match(/sta \(PTR\),y/g) || []).length !== 3)
      throw Error('tall map: CHANGE-CELL access changed');
    body = body.replace(before, 'jsr TALL_READ\n  cmp 6,x\n  beq same_kind\n  lda 6,x\n  sta (PTR),y')
      .replaceAll('sta (PTR),y', 'jsr TALL_WRITE');
  }
  return body;
});
const dispatch = [
  'CODE TALL_DISPATCH',
  '  lda MAPPER_BANK', '  pha', '  jsr SELECT_DATA',
  ...['INIT_SCREEN', 'STREAM', 'PREPARE_DIRTY', 'CHANGE-CELL', 'PREPARE_STAGE_DIRTY'].flatMap((name, i) =>
    ['  cpy #' + i, '  bne next' + i, '  jsr ' + renamed.get(name), '  jmp restore', 'next' + i + ':']),
  'restore: pla', '  jmp RAM_ALIAS', 'END-CODE'
].join('\n');
fs.writeFileSync(path.join(out, 'tall-render.fth'), 'HEX HIDE\n' + renderRead + '\n\n' + words.join('\n\n') + '\n\n' + dispatch + '\nDECIMAL\n');
