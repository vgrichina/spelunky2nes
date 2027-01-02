#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// What the banks of levels 5-16 take from the mines' Forth files; for forth/areas-mobs.sh. No file of the mines is changed.
//   area-mobs-cut.js mines dir            dir is a copy of the project's sources: forth/mobs.sh there takes the shared words from the copy, not from git
//   area-mobs-cut.js words dir ours out   dir as before, ours = forth/forth: shared movement, overlap and calling words
const fs = require('fs'), path = require('path'), [, , what, dir, ours, out] = process.argv;
const read = f => fs.readFileSync(f, 'latin1'), write = (f, s) => fs.writeFileSync(f, s, 'latin1');
const swap = (s, a, b, name) => { const n = s.replace(a, b); if (n === s) throw Error('not found: ' + (name || a)); return n; };
const find = name => new RegExp(`^CODE ${name}(?: .*)?\\n[^]*?^END-CODE.*\\n`, 'm');
const definitions = /^(?:CODE|LIST:|FAST:|:) (\S+)/gm;
const word = (s, name) => { const m = find(name).exec(s); if (!m) throw Error('no word ' + name); return m[0]; };
const without = (s, names) => names.reduce((t, n) => swap(t, find(n), '', n), s);
if (what === 'mines') {
  const edit = (f, a, b) => write(path.join(dir, f), swap(read(path.join(dir, f)), a, b));
  const F = 'forth/forth/';
  // The game reaches what the touch of a creature does through stubs that compiler/area-beasts.js fills.
  if (ours === 'game') {
    const body = read(path.join(dir, F + 'mobs.fth'));
    const bridge = name => '\nCODE ' + name + '\n  rts\n  .rep 6\n  .byte 0\n  .end\nEND-CODE\n';
    write(path.join(dir, F + 'mobs-order.fth'), swap(body, find('MTOUCH'), bridge('MCONTACT') + word(body, 'MTOUCH').replace(/  lda H_STATE\n[^]*?END-CODE/m,
      '  jmp MCONTACT\nfar: rts\nEND-CODE')));
    edit('forth/mobs.sh', /^(node forth\/tools\/cross.js --release --bank .*mobs\.img.*\n.*)$/m,
      match => match.replaceAll('forth/forth/mobs.fth', 'forth/forth/mobs-order.fth'));
    edit('forth/mobs.sh', 'MOBS_NEW MOBS_STEP MTABLES', 'MOBS_NEW MOBS_STEP MSTOMP MHURT MTABLES');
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
    edit('forth/mobs.sh', 'MOBS_ONE MOBS_MAKE MTABLES', 'MOBS_ONE MOBS_MAKE MGHOST_MEETS MGIANT_MEETS MTABLES');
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
    edit(F + 'mobs-shop.fth', /cw: lda MSTAT,x[^]*?  sec\n  rts\n/,
      'cw: jmp MCV_BLOW\n');
    edit(F + 'mobs-shop.fth', find('BLOW_CAVE'), match =>
      "CODE MCV_BLOW\n  clc\n  rts\n  .rep 5\n  .byte 0\n  .end\nEND-CODE\n" + match);
  }
} else {
  const f = n => read(path.join(dir, 'forth/forth', n)), mobs = f('mobs.fth'), shop = f('mobs-shop.fth');
  let base = mobs.slice(0, mobs.indexOf('\\ === bank 15 only ==='));
  base = without(base, ['MBESIDE', 'MCUT', 'MMORE', 'MSLIDE', 'MMOVE', 'MSTEPS', 'MCENTRE', 'MHURT', 'MOVERLAP', 'MTOUCH', 'MMEET', 'MFEET', 'MDIST']);
  const clip = word(base, 'MCLIPX');
  base = base.replace(clip, () => swap(clip, /MKH/g, 'AKH'));      // sideways only below the 5th line of the box
  write(path.join(out, 'base.fth'), base);
  // banks 41 and 42: those of the mines that monkey, man trap and vampire use
  write(path.join(out, 'more.fth'), word(f('mobs-big.fth'), 'MTHIRD') + word(f('mobs-drop.fth'), 'MLOSE') + word(mobs, 'MFEET') + ['MHERE', 'MREMOVE'].map(n => word(shop, n)).join(''));
  write(path.join(out, 'aims.fth'), word(mobs, 'MDIRECTION') + word(mobs, 'MNEARER'));    // vampire and fishes; how near only the vampire
  write(path.join(out, 'slow.fth'), word(f('mobs-big.fth'), 'MSLOW'));   // yeti
  let finds = swap(swap(word(shop, 'MFINDS'), 'MFINDS', 'AFINDS'), /  lda OTYPE,x\n[^]*?t: cmp #MT_BONES[^]*?  sty MT2\n  tay\n/,
    // Most creatures are too far away. Preserve the full difference for the exact box.
    '  sec\n  lda MC0\n  sbc OXL,x\n  sta MT\n  lda MC1\n  sbc OXH,x\n  beq right\n  cmp #$FF\n  bne loop\n  sta MI\n  lda MT\n  cmp #AB_LEFT\n  bcc loop\n  bcs near\nright: sta MI\n  lda MT\n  sbc #AB_RIGHT\n  bcc near\n  cmp MP4\n  bcs loop\nnear: ' +
    'sty MT2\n  lda OTYPE,x\n  tay\n  lda ABOX,y           \\ 0: gone in this step, or no creature\n  beq no\n  bpl t\n  jsr ALOWER\nt: tay\n');
  finds = swap(finds, '  sec\n  lda MC0\n  sbc OXL,x\n  sta MT\n  lda MC1\n  sbc OXH,x\n  sta MI\n', '');
  const common = read(path.join(ours, 'area-common.fth')), at = common.indexOf('CODE AREA_NEW ');
  const boxes = word(common, 'ALOWER') + swap(word(shop, 'MBOXES'), '  sbc #5\n', '  sbc #7\n');
  write(path.join(out, 'finds.fth'), boxes + finds);
  // A fly has no hitbox. Check its type before subtracting either position in the tomb lord's crowded searches.
  write(path.join(out, 'finds-lord.fth'), boxes + swap(finds, '  iny\n  sec\n',
    '  iny\n  lda OTYPE,x\n  cmp #AT_FLY\n  beq loop\n  sec\n'));
  write(path.join(out, 'common.fth'), without(common.slice(0, at), ['ALOWER']) + word(f('mobs-big.fth'), 'MTHIRD') + ['MCOMES', 'MGOES', 'MSWEEP', 'MREMOVE'].map(n => word(shop, n)).join('') +
    swap(swap(word(mobs, 'MNEW'), /MNEW/g, 'ANEW'), /MADOPT/g, 'AADOPT') + common.slice(at));
  write(path.join(out, 'comes.fth'), ['MCOMES', 'MGOES', 'MSWEEP'].map(n => word(shop, n)).join(''));   // bank 52
  write(path.join(out, 'born.fth'), 'HEX\n' + ['ABORN', 'ASEEN', 'APUT', 'AFLIES', 'AHITS'].map(n => word(read(path.join(ours, 'area-ufo.fth')), n)).join(''));   // bank 48
  write(path.join(out, 'toward.fth'), ['AAIM', 'ATOWARDS'].map(n => word(read(path.join(ours, 'area-fish.fth')), n)).join(''));   // bank 47
  write(path.join(out, 'brother.fth'), ['AICEWAITS', 'ASIDES', 'AGOES', 'AFARTURN', 'ALETGO'].map(n => word(read(path.join(ours, 'area-ice.fth')), n)).join('') + word(read(path.join(ours, 'area-cells.fth')), 'TIMES16'));   // banks 42 and 50: man trap and hawkman have them of the yeti; TIMES16 is for AWAKES
  const parts = (f, ...names) => names.map(n => word(read(path.join(ours, f)), n)).join('');   // bank 51: the tomb lord has them of the kings, of ray and UFO, and of the hawkman
  write(path.join(out, 'lord.fth'), 'HEX\n' + parts('area-king.fth', 'ABIGGAPS', 'AOUT', 'ATALL', 'AMEETBIG', 'ABITEUP', 'ALOOK4') + parts('area-ufo.fth', 'ABORN', 'ASEEN', 'APUT', 'AFLIES', 'AHITS', 'ASEARCH').replace(/^  sta AY[AB],x\n(?=[^]*?CODE ASEEN)/gm, '').replace('GLIDE-Y', 'GLIDE-FLY') + parts('area-hawk.fth', 'ADROWNS') + 'DECIMAL\n');
  // the test ROM has four commands more, 15: LAVA-SPURTS, 14: LAVA-INIT, 13: MAGMA-STEP, 12: CREATURE_RISES. MT_SLOT = slot, and what comes out; the type lies in 7210
  const asks = '  DUP 5 = IF MT-MAKE THEN\n', test = f('mobs-test.fth');
  if (!test.includes(asks) || !test.includes(': MT-DO\n')) throw Error('mobs-test.fth has changed');
  write(path.join(out, 'test.fth'), test.replace(asks, asks + '  DUP 12 = IF MT-RISES THEN\n  DUP 13 = IF MAGMA-STEP THEN\n  DUP 14 = IF LAVA-INIT THEN\n  DUP 15 = IF LAVA-SPURTS THEN\n  DUP 16 = IF MT-WAVE THEN\n').replace(': MT-DO\n', 'CODE MT-WAVE\n  lda #$B0\n  jsr MOBS_BANK\n  jsr $DFFA\n  lda MOBS_HOME\n  jmp MOBS_BANK\nEND-CODE\nCODE MT-RISES\n  stx MT_X\n  ldx MT_SLOT\n  lda $7210\n  jsr CREATURE_RISES\n  stx MT_SLOT\n  ldx MT_X\n  rts\nEND-CODE\n: MT-DO\n'));
  const call = read(path.join(ours, 'area-call.fth')), names = [...call.matchAll(definitions)].map(m => m[1]), mines = f('mobs-call.fth');
  write(path.join(out, 'call.fth'), without(mines, names.filter(n => find(n).test(mines))) + call);
}
