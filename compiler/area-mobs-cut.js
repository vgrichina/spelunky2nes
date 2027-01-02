#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// What the banks of levels 5-16 take from the mines' Forth files; for forth/areas-mobs.sh. No file of the mines is changed.
//   area-mobs-cut.js mines dir            dir is a copy of the project's sources: forth/mobs.sh there takes the shared words from the copy, not from git
const fs = require('fs'), path = require('path'), [, , what, dir, ours, out] = process.argv;
const read = f => fs.readFileSync(f, 'latin1'), write = (f, s) => fs.writeFileSync(f, s, 'latin1');
const swap = (s, a, b, name) => { const n = s.replace(a, b); if (n === s) throw Error('not found: ' + (name || a)); return n; };
const find = name => new RegExp(`^CODE ${name}(?: .*)?\\n[^]*?^END-CODE.*\\n`, 'm');
const word = (s, name) => { const m = find(name).exec(s); if (!m) throw Error('no word ' + name); return m[0]; };
if (what === 'mines') {
  const edit = (f, a, b) => write(path.join(dir, f), swap(read(path.join(dir, f)), a, b));
  const F = 'forth/forth/';
  // The game reaches what the touch of a creature does through stubs that compiler/area-beasts.js fills.
  if (ours === 'game') {
    const body = read(path.join(dir, F + 'mobs.fth'));
    const bridge = name => '\nCODE ' + name + '\n  rts\n  .rep 6\n  .byte 0\n  .end\nEND-CODE\n';
    write(path.join(dir, F + 'mobs-order.fth'), swap(body, find('MTOUCH'), bridge('MCONTACT') + word(body, 'MTOUCH').replace(/  lda H_STATE\n[^]*?END-CODE/m,
      '  jmp MCONTACT\nfar: rts\nEND-CODE')));
    edit('forth/creatures.fth', 'INCLUDE forth/forth/mobs.fth\nINCLUDE forth/forth/mobs-common.fth\nINCLUDE forth/forth/mobs-loop.fth', 'INCLUDE forth/forth/mobs-order.fth\nINCLUDE forth/forth/mobs-common.fth\nINCLUDE forth/forth/mobs-loop.fth');   // bank 15
    const giants = read(path.join(dir, F + 'mobs-giant.fth'));
    const giantMeets = `CODE MGIANT_NEAR
  sta MBOX
  jsr MOVERLAP
  bcc out
  lda MDXL
  cmp #33
  bcs out
  sec
  rts
out: clc
  rts
END-CODE
CODE MGIANT_MEETS
  lda OTYPE,x
  cmp #MT_GIANT
  bne hangs
  jsr MLOWER
  lda #0
  beq box
hangs: lda #$30
box: sta MBOX
  jsr MDIST
  lda MBOX
  jmp MGIANT_NEAR
END-CODE
`;
    edit(F + 'mobs-giant.fth', find('MGTOUCH'), bridge('MGCONTACT') + giantMeets +
      'CODE MGTOUCH\n  tya\n  .rep 4\n  asl a\n  .end\n  jsr MGIANT_NEAR\n  bcc out\n  jmp MGCONTACT\nout: rts\nEND-CODE\n');
    edit(F + 'mobs-giant.fth', '  jmp MGHOST_HIT\n', '  jmp MGCONTACT\n');
    edit('forth/creatures.fth', '$1FFA DOOR MOBS_MAKE', '$1FF4 DOOR MGIANT_MEETS\n$1FF7 DOOR MGHOST_MEETS\n$1FFA DOOR MOBS_MAKE');
    const shop = read(path.join(dir, F + 'mobs-shop.fth'));
    edit(F + 'mobs-shop.fth', find('MKTOUCH'), bridge('MKCONTACT') + word(shop, 'MKTOUCH')
      .replace('jmp MBLOW', 'jmp MOBS_HIT').replace('jmp MAWAY', 'jmp $DFE8'));
    edit('forth/stitch/keeper.fth', /MKTOUCH/g, 'MKCONTACT');   // his rule
    const humans = read(path.join(dir, F + 'mobs-big.fth'));
    // Skeletons use the same overlap and reach as the small Mines animals.
    edit(F + 'mobs-big.fth', find('MRATTLES'),
      'CODE MRATTLES\n  jsr MOVERLAP\n  bcc out\n  lda MDXL\n  clc\n  adc #4\n  cmp #25\n  bcs out\n  jmp CCONTACT\nout: rts\nEND-CODE\n');
    edit(F + 'mobs-big.fth', find('MHUMAN'), bridge('CCONTACT') + word(humans, 'MHUMAN').replace(/  lda H_STATE\n[^]*?END-CODE/m,
      '  jmp CCONTACT\nfar: rts\nEND-CODE'));
  }
  if (ours === 'game') {
    edit('forth/creatures.fth', '$1FB5 DOOR MKTOUCH', '$1FAC LIMIT             \\ FX_LAVA_KEEPER: forks() of compiler/area-beasts.js\n$1FB5 DOOR MKTOUCH');
    edit(F + 'mobs-shop.fth', /cw: lda MSTAT,x[^]*?  sec\n  rts\n/,
      'cw: jmp MCV_BLOW\n');
    edit(F + 'mobs-shop.fth', find('BLOW_CAVE'), match =>
      "CODE MCV_BLOW\n  clc\n  rts\n  .rep 5\n  .byte 0\n  .end\nEND-CODE\n" + match);
  }
}
