#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// What the banks of levels 5-16 take from the mines' Forth files; for forth/areas-mobs.sh. No file of the mines is changed.
//   area-mobs-cut.js mines dir            dir is a copy of the project's sources: eight tables of solid kinds, one for each bit,
//                                         do not fit with the kinds of all areas; one table and an AND do
//   area-mobs-cut.js words dir ours out   dir as before, ours = forth/forth: the shared words for bank 40, and the calling words
const fs = require('fs'), path = require('path'), [, , what, dir, ours, out] = process.argv;
const read = f => fs.readFileSync(f, 'latin1'), write = (f, s) => fs.writeFileSync(f, s, 'latin1');
const swap = (s, a, b, name) => { const n = s.replace(a, b); if (n === s) throw Error('not found: ' + (name || a)); return n; };
const find = name => new RegExp(`^CODE ${name}(?: .*)?\\n[^]*?^END-CODE.*\\n`, 'm');
const word = (s, name) => { const m = find(name).exec(s); if (!m) throw Error('no word ' + name); return m[0]; };
const without = (s, names) => names.reduce((t, n) => swap(t, find(n), '', n), s);
if (what === 'mines') {
  const edit = (f, a, b) => write(path.join(dir, f), swap(read(path.join(dir, f)), a, b));
  edit('forth/forth/mobs.fth', /  lda MS([0-7]),x\n/g, (_, n) => `  lda MSOLID,x\n  and #$${(1 << n).toString(16)}\n`);
  edit('forth/forth/mobs-traps.fth', /lda MS0,x/g, 'lda MSOLID,x');
  edit('compiler/mobs-tables.js', /^.*table\('MS' \+ .*$/m, "table('MSOLID', kinds.map(k => k.flags & 1 ? 255 : 0));");
  edit('forth/mobs.sh', /^for f in core lang.*done$/m, 'for f in core lang engine collide objects hero; do cp "forth/forth/$f.fth" "$SRC/$f.fth"; done');
} else {
  const f = n => read(path.join(dir, 'forth/forth', n)), mobs = f('mobs.fth'), shop = f('mobs-shop.fth');
  let base = mobs.slice(0, mobs.indexOf('\\ === bank 15 only ==='));
  base = without(base, ['MBESIDE', 'MMOVE', 'MSTEPS', 'MCENTRE', 'MHURT', 'MOVERLAP', 'MTOUCH', 'MMEET', 'MFEET', 'MDIST']);
  const clip = word(base, 'MCLIPX');
  base = base.replace(clip, () => swap(clip, /MKH/g, 'AKH'));      // sideways only below the 5th line of the box
  write(path.join(out, 'base.fth'), base);
  // banks 41 and 42: those of the mines that monkey, man trap and vampire use
  write(path.join(out, 'more.fth'), word(f('mobs-big.fth'), 'MTHIRD') + word(f('mobs-drop.fth'), 'MLOSE') + word(mobs, 'MFEET') + ['MHERE', 'MREMOVE'].map(n => word(shop, n)).join(''));
  write(path.join(out, 'aims.fth'), word(mobs, 'MDIRECTION'));    // vampire and fishes
  const finds = swap(swap(word(shop, 'MFINDS'), 'MFINDS', 'AFINDS'), /  lda OTYPE,x\n[^]*?t: sty MT2\n  tay\n/,
    '  sty MT2\n  lda OTYPE,x\n  tay\n  lda ABOX,y           \\ 0: gone in this step, or no creature\n  beq no\n  bpl t\n  jsr ALOWER\nt: tay\n');
  const common = read(path.join(ours, 'area-common.fth')), at = common.indexOf('CODE AREA_NEW ');
  write(path.join(out, 'common.fth'), common.slice(0, at) + word(f('mobs-big.fth'), 'MTHIRD') + ['MCOMES', 'MGOES', 'MBOXES', 'MSWEEP'].map(n => word(shop, n)).join('') +
    swap(swap(word(mobs, 'MNEW'), /MNEW/g, 'ANEW'), /MADOPT/g, 'AADOPT') + finds + common.slice(at));
  const call = read(path.join(ours, 'area-call.fth')), names = [...call.matchAll(/^CODE (\S+)/gm)].map(m => m[1]), mines = f('mobs-call.fth');
  write(path.join(out, 'call.fth'), without(mines, names.filter(n => find(n).test(mines))) + call);
}
