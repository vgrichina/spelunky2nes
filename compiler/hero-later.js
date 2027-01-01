// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
// Unofficial mod, not for sale. Terms: COPYING.txt.
// The hero of levels 5-16 out of forth/forth/hero.fth, and his own table of what a cell is.
const { kinds, KIND, kindLiquid } = require('./kinds'), { extraOf, WATER, LAVA, ICE, TREE, VINE, BRANCH, LEAVES } = require('../reference/hero-map');
// see the head of hero.fth
const later = text => {
  const out = text.replace(/^[ \t]*\\ L-\[\n[^]*?^[ \t]*\\ L-\]\n/gm, '').replace(/^.*\\ L-\n/gm, '').replace(/^([ \t]*)\\ L\+ /gm, '$1');
  if (/\\ L[-+]/.test(out.replace(/^.*`.*$/gm, ''))) throw Error('hero-later: a mark is left');
  return out;
};
// Both game builds use the leash after friction and before moving. Keep the
// original low velocity bytes for H_LEASH when H_SNAP_TINY clears them.
function withBallAndChain(text) {
  const edits = [
    ['  jsr H_SNAP_TINY\n  sta H_VX\n', '  sta ORIG\n  jsr H_SNAP_TINY\n  sta H_VX\n'],
    ['  jsr H_SNAP_TINY\n  sta H_VY\n', '  sta ORIG+2\n  jsr H_SNAP_TINY\n  sta H_VY\n'],
    ['CODE H_INTEGRATE\n  jsr H_APPLY\n', 'CODE H_INTEGRATE\n  jsr H_APPLY\n  lda BALLS\n  beq loose\n  jsr BALL_LEASH\nloose:\n'],
  ];
  for (const [before, after] of edits) {
    if (text.split(before).length !== 2) throw Error('hero: ball-and-chain hook changed: ' + before.trim());
    text = text.replace(before, after);
  }
  return text;
}
const bare = t => t.replace(/\\ .*$/gm, '').replace(/[ \t]+$/gm, '');
// The names that the rule of a word uses (.fast), without the words that the rule itself defines.
const ruled = t => t.replace(/^\s*\.fast \S+ (\S+).*$/gm, (m, f) => {
  const rule = bare(require('fs').readFileSync(require('path').join(__dirname, '../forth/stitch', f), 'latin1')), own = new Set([...rule.matchAll(/^: (\S+)/gm)].map(x => x[1]));
  return rule.split(/\s+/).filter(x => !own.has(x)).join(' ');
});
// The words of hero-later.fth, each before the first that calls it: the assembler knows no words that come later.
const join = (hero, extra) => {
  const words = new Map(), head = extra.replace(/^CODE (\S+)[^]*?^END-CODE\n/gm, (t, name) => { words.set(name, t); return ''; });
  const calls = t => (ruled(bare(t)).match(/\bHL_\w+/g) || []).filter(n => words.has(n));
  const take = n => { const t = words.get(n); words.delete(n); return t ? calls(t.replace(/^CODE \S+/, '')).map(take).join('') + t : ''; };
  const text = head + hero.replace(/^CODE \S+[^]*?^END-CODE\n/gm, t => { const own = calls(t).map(take).join(''); return own + t; });
  const ice = take('HL_ICEBLOCK');
  if (words.size) throw Error('hero-later: nobody calls ' + [...words.keys()]);
  return text + ice;
};
// Solid 1, ladder 4, top 8 and web 32 as in kinds.js. 2: ice, or with 16 lava. 16: water or lava. 64: not of the usual shape: thin ice and
// falling platforms (solid), vines (ladder), branches and leaves (top). 128: a tree (solid) or a branch (top).
const LOW = new Set(['oThinIce', 'oDarkFall']);
const cellFlags = Uint8Array.from(kinds, k => {
  const e = extraOf(k.object) | (kindLiquid[k.id] === 1 ? WATER : 0);       // water behind a wall too, as in reference/world.js
  return k.flags & (1 | 4 | 8 | 32) | (e & (ICE | LAVA) ? 2 : 0) | (e & (WATER | LAVA) ? 16 : 0) |
    (e & (VINE | BRANCH | LEAVES) || LOW.has(k.object) ? 64 : 0) | (e & (TREE | BRANCH) ? 128 : 0);
});
// 13 times the root of 0-125: how far he went up a step of up to 5 (HL_LIFTED). With 13 the division is exact for up to 10 pixels to the side
const ROOTS = cellFlags.length, roots = Uint8Array.from({ length: 126 }, (_, s) => Math.round(13 * Math.sqrt(s)));
const table = Buffer.alloc(ROOTS + roots.length); table.set(cellFlags); table.set(roots, ROOTS);
module.exports = { bare, ruled, table, ROOTS, later, withBallAndChain, join, cellFlags, LOW };
if (require.main === module) {
  const fs = require('fs'), [, , src, extra, out, data, at] = process.argv, read = f => fs.readFileSync(f, 'latin1');   // hero.fth hero-later.fth out.fth [data.bin place]
  // machine code can only call names without a hyphen: the same word once more
  const change = /^CODE CHANGE-CELL[^]*?^END-CODE\n/m.exec(read(require('path').join(__dirname, '../forth/forth/engine.fth')))[0].replace('CHANGE-CELL', 'CHANGE_CELL');
  fs.writeFileSync(out, `DECIMAL\n${KIND.springTrap} CONSTANT K_SPRING\n${KIND.thinIce} CONSTANT K_THIN\n${KIND.darkFall} CONSTANT K_FALL\n${KIND.ice} CONSTANT K_ICE\n213 CONSTANT L_THIN\n50576 CONSTANT L_CAVE\n${change}` + join(later(read(src)), read(extra)), 'latin1');
  if (data) { const d = fs.readFileSync(data); Buffer.from(cellFlags).copy(d, Number(at)); Buffer.from(roots).copy(d, 0x1200); fs.writeFileSync(data, d); }
}
