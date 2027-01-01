#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// The hero of levels 5-16 in the game's ROM, PRG banks 121, 122 and 125. For forth/hero-later-bank.sh.
//   hero-later-bank.js words GAME OUT       OUT/hero-a.fth, hero-b.fth, hero-c.fth with their OUT/hero-?-main.fth, from this tree's hero.fth and hero-later.fth
//   hero-later-bank.js join GAME OUT ROM    puts the banks into ROM
// Each bank starts with the hero's tables, as bank 25 does, so what the fixed side has of him serves here too; behind them his table of cells.
// Bank 121 has the step, what he touches and his way; bank 122 what he makes of the buttons, falls, turning over, and the cells around him;
// bank 125 the thin ice and falling platforms.
// A word that is the same as in the mines, with all that it calls, is taken from the fixed side; the others are here, some in more than one bank.
const fs = require('fs'), path = require('path'), L = require('./hero-later');
const BANK = [121, 122, 125], K8 = 0x2000, HERO_TABLES = 0x4D0, CELLS = 0xC000 + HERO_TABLES, START = [HERO_TABLES + L.table.length, HERO_TABLES + L.ROOTS, HERO_TABLES + L.ROOTS];   // the roots are for his way only
// The first two entries of bank 125 release an ice cell and finish the platform step.
const FAR = ['H_FALL_DAMAGE_NATIVE', 'H_FLIP_MOVE', 'H_MIND', 'H_WINDOW_REFILL', 'H_NEARBY'], ICE = ['HL_ICEBLOCK', 'HL_LAST', 'HL_SINK', 'HL_TOUCH', 'HL_LEAN'];
const DOORS = [['HERO-STEP'], FAR, ICE], far = n => [1, 2].find(b => DOORS[b].includes(n));
const MIND = ['H_SAVE_PREV', 'H_AXES', 'H_LADDER_INPUT', 'H_LAND', 'H_JUMP_INPUT_NATIVE', 'H_HANG_INPUT', 'H_DUCK_INPUT', 'H_FRICTION'];
const WORD = /^CODE (\S+)[^]*?^END-CODE.*\n/gm, fail = s => { throw Error('hero-later-bank: ' + s); };
const bare = t => t.replace(/\\ .*$/gm, '').replace(/[ \t]+$/gm, ''), ruled = t => t.replace(/^\s*\.fast \S+ (\S+).*$/gm, (m, f) => {       // the names that its rule uses, without the words that the rule itself defines
  const rule = bare(fs.readFileSync(path.join('forth/stitch', f), 'latin1')), own = new Set([...rule.matchAll(/^: (\S+)/gm)].map(x => x[1]));
  return rule.split(/\s+/).filter(x => !own.has(x)).join(' ');
}),
  body = t => ruled(bare(t)).replace(/^CODE \S+/, '').replace(/^END-CODE/m, ''), names = t => t.match(/[A-Za-z_]\w*(?:-[A-Za-z]\w*)*/g) || [];
const wordsOf = t => new Map([...t.matchAll(WORD)].map(m => [m[1], m[0]]));
const hex = v => v.toString(16).toUpperCase(), lines = f => fs.readFileSync(f, 'latin1').trim().split('\n');

function words(game, out) {
  const read = f => fs.readFileSync(f, 'latin1'), source = read('forth/forth/hero.fth');
  if (source !== read(path.join(game, 'src/forth/forth/hero.fth'))) fail("the game was made with another hero.fth");
  let text = L.withBallAndChain(L.join(L.later(source), read('forth/forth/hero-later.fth')));
  const swap = (from, to) => { if (text.split(from).length !== 2) fail('the source has changed: ' + from); text = text.replace(from, to); };
  swap('$C540', '$' + hex(CELLS)); swap(/^D200 CONSTANT HL_ROOTS/m.exec(text)?.[0] ?? '?', `${hex(CELLS + L.ROOTS)} CONSTANT HL_ROOTS`);
  swap(MIND.map(n => `  jsr ${n}\n`).join(''), '  jsr H_MIND\n');
  swap('  jsr HL_LEAN\n  jsr HL_LAST\n', '  jsr HL_LEAN\n');                          // ICE_LAST of game-step.fth calls it, after the things and creatures
  swap('CODE H_NORMAL\n', `CODE H_MIND\n${MIND.map((n, i) => `  ${i < MIND.length - 1 ? 'jsr' : 'jmp'} ${n}\n`).join('')}END-CODE\nCODE H_NORMAL\n`);
  const mine = wordsOf(text), mines = wordsOf(source), sym = new Map(lines(path.join(game, 'game.sym')).map(l => [l.slice(5), parseInt(l, 16)]));
  const parts = new Map(lines(path.join(game, 'game.parts')).map(l => { const [p, a, n] = l.split(' '); return [n, { fixed: p === '0', at: parseInt(a, 16) }]; }));
  const calls = n => [...new Set(names(body(mine.get(n))))].filter(x => x !== n && (mine.has(x) || parts.has(x)));
  const memo = new Map(), same = n => {
    if (!memo.has(n)) { memo.set(n, false); memo.set(n, !!parts.get(n)?.fixed && (!mine.has(n) || bare(mine.get(n)) === bare(mines.get(n) ?? '') && calls(n).every(same))); }
    return memo.get(n);
  };
  const constants = new Map([...text.matchAll(/^(?:(?:HEX|DECIMAL)$|(\w+) CONSTANT (\S+))/gm)].reduce(([base, all], m) => m[1] ? [base, [...all, [m[2], parseInt(m[1], base)]]] : [m[0] === 'HEX' ? 16 : 10, all], [10, []])[1]);
  for (const l of lines(path.join(game, 'items/hero-tables.fth'))) { const m = /^(\w+) CONSTANT (\S+)/.exec(l); if (m) constants.set(m[2], +m[1]); }
  constants.set('K_SPRING', require('./kinds').KIND.springTrap);
  const { KIND } = require('./kinds');
  constants.set('K_THIN', KIND.thinIce); constants.set('K_FALL', KIND.darkFall); constants.set('K_ICE', KIND.ice);
  constants.set('CHANGE_CELL', parts.get('CHANGE-CELL')?.fixed ? parts.get('CHANGE-CELL').at : fail('CHANGE-CELL is not on the fixed side'));
  const looks = JSON.parse(fs.readFileSync('build/art/ice/looks.json')); constants.set('L_THIN', looks.sThinIce1);
  for (let i = 1; i < 7; i++) if (looks['sThinIce' + i] !== looks.sThinIce1 + i - 1) fail('the pictures of thin ice are not in a row');
  const part = (roots, away, start) => {
    const own = new Set(), used = new Map(), go = n => {
      if (own.has(n) || away.includes(n)) return;
      if (!mine.has(n)) fail(`${n} is not on the fixed side`);
      own.add(n);
      for (const x of names(body(mine.get(n)))) if (constants.has(x)) used.set(x, constants.get(x)); else if (!mine.has(x) && sym.has(x) && !parts.has(x)) used.set(x, sym.get(x));
      for (const c of calls(n)) if (same(c)) used.set(c, parts.get(c).at); else go(c);
    };
    roots.forEach(go);
    const code = [...mine].filter(([n]) => own.has(n)).map(([, t]) => t).join('');
    // the calls into another bank: IG_FAR keeps X, and puts the caller's bank back
    const doors = away.map(n => `CODE ${n}\n  lda #${BANK[far(n)] | 128}\n  ldy #${door(DOORS[far(n)].indexOf(n))}\n  jmp $${hex(sym.get('IG_FAR'))}\nEND-CODE\n`).join('');
    return `\\ Made by compiler/hero-later-bank.js\nHEX\n${[...used].map(([n, v]) => `${hex(v)} CONSTANT ${n}\n`).join('')}DECIMAL\nCODE H_PAD_OUT\n  .rep ${start - 2}\n  .byte 0\n  .end\nEND-CODE\n${doors}${code}`;
  };
  if (!parts.get('IG_FAR')?.fixed) fail('IG_FAR is not on the fixed side');
  // levels 9-12 have no floor below the last row, and thin ice
  const top = 'CODE HERO-STEP ( pad -- )\n', step = mine.get('HERO-STEP');
  if (!step?.startsWith(top)) fail('HERO-STEP begins in another way');
  mine.set('HERO-STEP', `${top}  ldy #0\n  lda $${hex(sym.get('AREA_NUMBER'))}\n  cmp #2\n  bne closed\n  iny\nclosed: sty HL_OPEN\n${step.slice(top.length)}`);
  const write = (f, t) => fs.writeFileSync(path.join(out, f), t, 'latin1');
  write('hero-a.fth', part(DOORS[0], [...FAR, ...ICE.slice(2)], START[0])); write('hero-a-main.fth', ': MAIN HOME H_PAD_OUT HERO-STEP ;\n');
  for (const [i, x] of [[1, 'b'], [2, 'c']]) { write(`hero-${x}.fth`, part(DOORS[i], [], START[i])); write(`hero-${x}-main.fth`, `: MAIN HOME H_PAD_OUT ${DOORS[i].join(' ')} ;\n`); }
}
const door = i => 0xFD - 3 * i - 1;                                       // for IG_FAR: the low byte less 1

function join(game, out, rom) {
  const bytes = fs.readFileSync(rom), tables = fs.readFileSync(path.join(game, 'items/hero-tables.bin'));
  if (tables.length !== HERO_TABLES) fail("the hero's tables have another length");
  ['a', 'b', 'c'].forEach((x, i) => {
    const code = fs.readFileSync(path.join(out, `hero-${x}.bank`)), at = 16 + BANK[i] * K8, to = bytes.subarray(at, at + K8), roots = DOORS[i];
    if (to.some(b => b && b !== 255)) fail(`bank ${BANK[i]} is in use`);
    if (code.length > K8 - 3 * roots.length) fail(`bank ${BANK[i]} is too full: ${code.length}`);
    to.fill(0); code.copy(to); tables.copy(to); L.table.copy(to, HERO_TABLES, 0, START[i] - HERO_TABLES);
    const sym = new Map(lines(path.join(out, `hero-${x}.sym`)).map(l => [l.slice(5), parseInt(l, 16)]));
    roots.forEach((n, j) => { const a = sym.get(n); to.set([0x4C, a & 255, a >> 8], door(j) + 1 + 0x1F00); });
    console.log(`bank ${BANK[i]}, hero of levels 5-16: ${code.length} of ${K8 - 3 * roots.length} bytes`);
  });
  fs.writeFileSync(rom, bytes);
}
module.exports = { BANK };
if (require.main === module) { const [what, ...args] = process.argv.slice(2); ({ words, join })[what](...args); }
