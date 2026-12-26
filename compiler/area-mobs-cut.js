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
const word = (s, name) => { const m = find(name).exec(s); if (!m) throw Error('no word ' + name); return m[0]; };
const without = (s, names) => names.reduce((t, n) => swap(t, find(n), '', n), s);
if (what === 'mines') {
  const edit = (f, a, b) => write(path.join(dir, f), swap(read(path.join(dir, f)), a, b));
  edit('forth/mobs.sh', /^for f in core lang.*done$/m, 'for f in core lang engine collide objects hero; do cp "forth/forth/$f.fth" "$SRC/$f.fth"; done');
  // the game's own way to the creatures of banks 40-45: bank 15 names their bank, 45 first if a spear is out ($7F77); bodies that fly are theirs in all of levels 5-16
  const F = 'forth/forth/', types = '  lda OTYPE,x\n  cmp #85\n  bcc mines\n  cmp #$E0\n  bcs mines\n';
  edit(F + 'mobs.fth', '\nb: lda #$91\n  rts\nb23:', `\nb:${types.slice(1)}  lda $7F77\n  bne spear\n  lda #$A8\n  rts\nspear: lda #$AD\n  rts\nmines: lda #$91\n  rts\nb23:`);
  edit(F + 'mobs-shop.fth', /^(CODE MBODIES .*\n)  jsr MCOMES\n/m, '$1  lda AREA_NUMBER\n  beq mines\n  rts\nmines: jsr MCOMES\n');
  // an arrow trap asks bank 67, GB_TRAP, for the box of a creature of types 85-DF; there is no room for more tables in bank 16. DFF0: compiler/area-beasts.js
  edit(F + 'mobs-traps.fth', '  cmp #$E0\n  bcc low\n  sbc #$C0\nlow: tay\n', '  cmp #85\n  bcc low\n  cmp #$E0\n  bcc area\n  sbc #$C0\nlow: tay\n');
  edit(F + 'mobs-traps.fth', 'item: jsr TITEM\n  jmp TTEST\nout: rts\n', 'area: jsr $DFF0\n  bcs out\n  jmp TTEST\nitem: jsr TITEM\n  jmp TTEST\nout: rts\n');
  // a bullet asks bank 67, GB_BULLET, whom it hits: carry clear nobody, X = its own slot: one of banks 40-45, all is done. DFB8: compiler/area-beasts.js
  edit(F + 'mobs-shop.fth', 'him: jsr MBOXES\n  stx MOWN\n', 'him: stx MOWN\n  lda AREA_NUMBER\n  beq mines\n  jsr $DFB8\n  bcc nobody\n  cpx MOWN\n  bne hits\n  beq done\nmines: jsr MBOXES\n');
} else {
  const f = n => read(path.join(dir, 'forth/forth', n)), mobs = f('mobs.fth'), shop = f('mobs-shop.fth');
  let base = mobs.slice(0, mobs.indexOf('\\ === bank 15 only ==='));
  base = without(base, ['MBESIDE', 'MMOVE', 'MSTEPS', 'MCENTRE', 'MHURT', 'MOVERLAP', 'MTOUCH', 'MMEET', 'MFEET', 'MDIST']);
  const clip = word(base, 'MCLIPX');
  base = base.replace(clip, () => swap(clip, /MKH/g, 'AKH'));      // sideways only below the 5th line of the box
  base = swap(base, '  cmp #62\n', '  cmp #ABELOW\n');           // how far below MNEAR looks for blocks: more for those 32 high
  write(path.join(out, 'base.fth'), base);
  // banks 41 and 42: those of the mines that monkey, man trap and vampire use
  write(path.join(out, 'more.fth'), word(f('mobs-big.fth'), 'MTHIRD') + word(f('mobs-drop.fth'), 'MLOSE') + word(mobs, 'MFEET') + ['MHERE', 'MREMOVE'].map(n => word(shop, n)).join(''));
  write(path.join(out, 'aims.fth'), word(mobs, 'MDIRECTION'));    // vampire and fishes
  write(path.join(out, 'slow.fth'), word(f('mobs-big.fth'), 'MSLOW'));   // yeti
  const finds = swap(swap(word(shop, 'MFINDS'), 'MFINDS', 'AFINDS'), /  lda OTYPE,x\n[^]*?t: sty MT2\n  tay\n/,
    // most are far away: first by the widest of all boxes, before looking for its own. Carry is set at right:
    '  sec\n  lda MC0\n  sbc OXL,x\n  sta MT\n  lda MC1\n  sbc OXH,x\n  beq right\n  cmp #$FF\n  bne loop\n  lda MT\n  cmp #AB_LEFT\n  bcc loop\n  bcs near\nright: lda MT\n  sbc #AB_RIGHT\n  bcc near\n  cmp MP4\n  bcs loop\nnear: ' +
    'sty MT2\n  lda OTYPE,x\n  tay\n  lda ABOX,y           \\ 0: gone in this step, or no creature\n  beq no\n  bpl t\n  jsr ALOWER\nt: tay\n');
  const common = read(path.join(ours, 'area-common.fth')), at = common.indexOf('CODE AREA_NEW ');
  write(path.join(out, 'finds.fth'), word(common, 'ALOWER') + swap(word(shop, 'MBOXES'), '  sbc #5\n', '  sbc #7\n') + finds);   // banks 40 and 47
  write(path.join(out, 'common.fth'), without(common.slice(0, at), ['ALOWER']) + word(f('mobs-big.fth'), 'MTHIRD') + ['MCOMES', 'MGOES', 'MSWEEP', 'MREMOVE'].map(n => word(shop, n)).join('') +
    swap(swap(word(mobs, 'MNEW'), /MNEW/g, 'ANEW'), /MADOPT/g, 'AADOPT') + common.slice(at));
  write(path.join(out, 'born.fth'), word(read(path.join(ours, 'area-ufo.fth')), 'ABORN'));   // bank 48
  write(path.join(out, 'toward.fth'), ['AAIM', 'ATOWARDS'].map(n => word(read(path.join(ours, 'area-fish.fth')), n)).join(''));   // bank 47
  const call = read(path.join(ours, 'area-call.fth')), names = [...call.matchAll(/^CODE (\S+)/gm)].map(m => m[1]), mines = f('mobs-call.fth');
  write(path.join(out, 'call.fth'), without(mines, names.filter(n => find(n).test(mines))) + call);
}
