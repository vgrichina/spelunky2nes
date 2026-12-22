#!/usr/bin/env node
'use strict';
// node compiler/game-link.js src out: what forth/game.sh needs to link the items' code into the game. src = folder with one state of the sources.
//   out/items/*.fth  the parts of items.fth and the tables of names and kinds, as forth/item-game.sh makes them for its own test
//   out/items/hero-near.fth, hero-far.fth  hero.fth in two parts, for the fixed side and for bank 25, where his tables are too
//   out/link.js      forth/tools/cross.js with seven banks at C000 instead of one: --bank 21, --bank2 18, --bank3 19, --bank4 20, --bank5 25, --bank6 26, --bank7 27
// node compiler/game-link.js --banks out: out/items-18.bin, -19, -20, -25, -26, -27 from what link.js wrote, with the jumps at their ends
// The items' words get a way in that puts the caller's bank back; those of bank 21 the short one (HOME), unless items call them.
const fs = require('fs'), path = require('path');
const [first, second] = process.argv.slice(2), K8 = 0x2000, HERO_TABLES = 0x4D0;   // bytes for the hero's tables at the start of bank 25
const swap = (s, from, to) => { if (!s.includes(from)) throw Error('game-link: the source has changed: ' + from.slice(0, 80)); return s.replace(from, () => to); };

if (first === '--banks') {
  const out = second, sym = new Map(fs.readFileSync(path.join(out, 'game.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
  const banks = [['2', 18, [[0x1FF4, 'IG_ACTION_PHASE'], [0x1FF7, 'IG_MOTION_PHASE'], [0x1FFD, 'IG-STEP']]],
    ['3', 19, [[0x1FF7, 'IG-SPECIAL-TICK'], [0x1FFA, 'IG-ACTIONS'], [0x1FFD, 'IG-POST-STEP']]], ['4', 20, [[0x1FFA, 'IG_ROPE_CELL'], [0x1FFD, 'IG-FLUSH-DEBRIS']]], ['5', 25, []], ['6', 26, [[0x1FD6, 'SHOP_SETTLE'], [0x1FD9, 'SHOP_STEAL'], [0x1FDC, 'SHOP_COST'], [0x1FDF, 'SHOP_INIT'], [0x1FE2, 'SHOP_SKIP_DEBRIS'], [0x1FE5, 'SHOP_PICK'], [0x1FE8, 'SHOP_WALL'], [0x1FEB, 'SHOP_DIE'], [0x1FEE, 'SHOP_PAY'], [0x1FF1, 'SHOP_END'], [0x1FF4, 'SHOP_BEFORE'], [0x1FF7, 'SHOP_AFTER'], [0x1FFA, 'IG_SUNK'], [0x1FFD, 'IG_LOOK']]], ['7', 27, []]];
  const said = [];
  for (const [n, bank, doors] of banks) {
    const file = path.join(out, 'game.bank' + n), code = fs.readFileSync(file), all = Buffer.alloc(K8);
    const room = doors[0]?.[0] ?? K8, start = bank === 25 ? HERO_TABLES : 0;
    if (start + code.length > room) throw Error(`bank ${bank} is too full: ${start + code.length}`);
    code.copy(all, start);
    if (start) fs.readFileSync(path.join(out, 'items/hero-tables.bin')).copy(all);
    for (const [at, name] of doors) {
      const a = sym.get(name);
      if (!(a >= 0xC000 && a < 0xE000)) throw Error('no door ' + name);
      all.set([0x4C, a & 255, a >> 8], at);
    }
    fs.writeFileSync(path.join(out, `items-${bank}.bin`), all);
    fs.rmSync(file);
    said.push(`bank ${bank}: ${start + code.length} of ${room}`);
  }
  console.log(said.join(', '));
  return;
}

const src = first, out = second, dir = path.join(out, 'items'), read = f => fs.readFileSync(path.join(src, f), 'latin1');
const write = (f, s) => fs.writeFileSync(path.join(dir, f), s, 'latin1');
fs.mkdirSync(dir, { recursive: true });

// --- the parts of the items' sources ---
const { THING, things } = require('./things'), { KIND, kindFlags } = require('./kinds');
const looks = JSON.parse(fs.readFileSync(path.join(out, 'art/looks.json'), 'utf8')), name = (p, n) => `${p}_${n.toUpperCase()}`;
const RUNTIME = { SPIDER: 0xE0, GOLDCHUNK: 0xE7, BOMB: 0xE8, EXPLOSION: 0xE9, ROPETHROW: 0xEA, ROPEEND: 0xEB, ROPETOP: 0xEC, ROPE: 0xED, ARROW: 0xEE, EMERALD: 0xEF, SAPPHIRE: 0xF0, RUBY: 0xF1, DIAMOND: 0xF2 };
write('item-types.fth', ['DECIMAL', ...Object.entries(THING).map(([n, v]) => `${v} CONSTANT ${name('IT', n)}`), ...Object.entries(KIND).map(([n, v]) => `${v} CONSTANT ${name('IK', n)}`),
  `${things.length} CONSTANT IT_THING_COUNT`, `${looks.sBrickGold} CONSTANT IT_BRICK_GOLD_LOOK`, `${looks.sBrickGoldBig} CONSTANT IT_BRICK_BIG_LOOK`,
  ...Object.entries(RUNTIME).map(([n, v]) => `${v} CONSTANT IT_${n}`),
  `CODE IG_CANONICAL\n  cmp #${things.length}\n  bcs done\n  tay\n  lda aliases,y\ndone: rts\naliases: .byte ${things.map(t => things.find(u => u.object === t.object).id).join(' ')}\nEND-CODE`, ''].join('\n'));
write('kind-flags.fth', `DECIMAL\nCODE IG_KIND_FLAGS\n  .byte ${Array.from(kindFlags).join(' ')}\nEND-CODE\n`);
const flags = s => s.replace(/\$C540/g, 'IG_KIND_FLAGS');
write('collide.fth', flags(read('forth/forth/collide.fth')));
const items = flags(read('forth/forth/items.fth')), marks = ['CODE ITEM_BOX', 'CODE ITEM_MOTION', '\\ Lifecycle primitives', ': ITEM-STOP'].map(m => items.indexOf(m));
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
const hits = fs.readFileSync('forth/forth/game-hits.fth', 'latin1');
hook('item-rules.fth', ['CODE IG_RECONCILE_DIAMONDS', '\\ --- bank 27 ---\nCODE IG_RECONCILE_DIAMONDS'], [': IG-TRY-NEW ', '\\ --- bank 18 ---\n: IG-TRY-NEW '], ['CODE IG_MOVE \\', move + 'CODE IG_MOVE \\'], ['CODE IG_LOOP ', hits + 'CODE IG_LOOP '], ['  jsr IG_FAST_ITEM\n  cmp #0\n', '  jsr HIT_BEFORE\n  jsr IG_FAST_ITEM\n  jsr HIT_AFTER\n']);
{ // what is seldom needed goes into bank 27; the search for what a thing hits comes to those that call it
  const [a, b, c] = fs.readFileSync(path.join(dir, 'item-rules.fth'), 'latin1').split(/^\\ --- bank \d+ ---\n/m);
  write('item-rules.fth', a); write('item-adopt.fth', 'DECIMAL\n' + b);
  let start = '';
  write('item-rules-2.fth', 'DECIMAL\n' + c.replace(/^(?:CODE IG-QUEUE-INIT[^]*?^END-CODE|: IG-INIT[^]*?;[ \t]*$)\n/gm, t => { start += t; return ''; }));
  if (!start.includes('CODE IG-Q') || !start.includes(': IG-INIT')) throw Error('game-link: IG-INIT has changed');
  write('item-start.fth', 'DECIMAL\n' + start);
}
hook('mobs-items.fth', ['  jsr CREATURE_HIT\n', '  jsr CREATURE_HIT\n  jsr HIT_GONE\n'], ['  jsr CREATURE_MAKE\n', '  jsr CREATURE_MAKE\n  jsr MADE\n']);
hook('item-loot.fth', ['  IG_BEST @ IG-MARK-DEAD ;', '  IG_BEST @ DUP COUNT-LOOT IG-MARK-DEAD ;']);
hook('item-step.fth', ['DUP IG-TYPE@ IG-REST-LOOK IF', 'DUP LIES-RIGHT IF']);
hook('item-actions.fth', ['  DUP IG-ALIVE? 0= IF DROP EXIT THEN\n  DUP IG-MARK-DEAD\n', '  DUP IG-ALIVE? 0= IF DROP EXIT THEN\n  DUP IG-MARK-DEAD 12 OLDNOISE C!\n']);
{
  const s = fs.readFileSync(path.join(dir, 'item-actions.fth'), 'latin1'), found = /^CODE IG_CREATURE_FIND_PROJECTILE[^]*?^END-CODE\n/m.exec(s)[0];
  const [pick, throws] = s.replace(found, '').split(/^(?=: HERO-THROW )/m);
  write('item-gear.fth', pick); write('item-actions.fth', 'DECIMAL\n' + throws); write('item-projectile.fth', 'DECIMAL\n' + found);
}

// The search for what wakes runs in each step in which the picture moves: far things leave it at once, by their cell. Wanted in objects.fth itself.
// What wakes lies less than 36 pixels (20 and its offset in the cell, 16 at most) left of or above the window and less than 336, 256 from its edge
if (things.some(t => t.dx < 0 || t.dx > 16 || t.dy < 0 || t.dy > 16)) throw Error('game-link: a thing lies outside of its cell');
hook('objects.fth', ['start: sta THIDX\n', `start: sta THIDX
  lda LOGICX
  ldy LOGICX+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta WALKPROBE
  lda LOGICY
  ldy LOGICY+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta AXISDELTA
`], ['  lda CREATED,y\n  bne next\n  lda WAKEFULL\n', `  lda CREATED,y
  bne away
  ldy #1
  lda (THPTR),y
  sec
  sbc WALKPROBE
  cmp #25
  bcs away
  iny
  lda (THPTR),y
  sec
  sbc AXISDELTA
  cmp #20
  bcc close
away: jmp next
close: lda WAKEFULL
`]);

// --- the reference for player/test/game.js: the order of a step in the ROM. The original has no fixed order of its instances.
// Things move and are collected first, then the creatures step; the bodies of creatures cannot be picked up (the items' code has no such rule yet).
let world = read('reference/world.js');
for (const [a, b] of [
  ['return n=>{x=(x^(x<<7))', 'const draw=n=>{x=(x^(x<<7))'],
  ['*n/65536);};\n}', '*n/65536);};\n    draw.state=()=>[x,w];return draw;\n}'],
  ['for(const o of objects.slice())stepObject(o);\n        collectItems();', 'for(const o of objects.slice())if(!C.has(o.type))stepObject(o);\n        collectItems();\n        for(const o of objects.slice())if(C.has(o.type))stepObject(o);'],
  ["category:values[type]?'treasure':'item'", "category:C.has(type)?'creature':values[type]?'treasure':'item'"],   // a snake out of a jar can be hit like the others
  ["(!C.has(o.type)||o.type==='damsel'&&o.status!==4)", "(!C.has(o.type)||o.type==='damsel'&&o.status!==4)"],
  // The reference counts 64 things in the whole level, the console those that are loaded: game.js says whether it has a slot.
  ['const freeSlot=()=>', 'const freeSlot=()=>world.hasSlot?world.hasSlot():'],
  // A creature outside the window where things wake is not there yet, as in the original. A thing in flight can reach one only while the picture is
  // on its way after game.js has put the hero elsewhere: game.js sets world.missed only for these steps, and prints how often it happened.
  ["overlaps(bounds(o),bounds(p))){\n                C.hit(p,world,1,'projectile'", "overlaps(bounds(o),bounds(p))&&!world.missed?.(p)){\n                C.hit(p,world,1,'projectile'"],
]) world = swap(world, a, b);
fs.writeFileSync(path.join(src, 'reference/world.js'), world);

// --- the hero: near stays what others call, and the lower half of his questions to the map ---
const hero = flags(read('forth/forth/hero.fth')), from = hero.indexOf('CODE H_TILEXY'), to = hero.indexOf('CODE H_COLS_FAST'), near = ['H_ABS', 'H_IS_GROUND', 'H_SCAN_BLOCKS', 'H_PIXELS'];
if (from < 0 || to < from) throw Error('game-link: hero.fth has changed');
const isFar = [];
let nearText = '';
const head = hero.slice(0, hero.indexOf('CODE H_ABS')), isNear = (at, n) => (at >= from && at < to) || near.includes(n);
hero.slice(head.length).replace(/^(?:CODE (\S+)[^]*?^END-CODE|: (\S+)[^]*?;[ \t]*(?:\\.*)?$|(?:HEX|DECIMAL)$)\n?/gm, (t, code, colon, at) => { if (isNear(at + head.length, code)) nearText += t; else if (code || colon) isFar.push(t); else { nearText += t; isFar.push(t); } });
write('hero-near.fth', head + nearText);
// the equipment, the webs and his start, which are seldom called, go into bank 27
const seldom = t => /^(CODE H_BREAK_WEB|CODE H_CLEAR|: HERO-INIT)\s/.test(t), web = isFar.filter(seldom).join(''), far = isFar.filter(t => !seldom(t)).join(''), gear = far.indexOf('CODE H_GEAR_DISARM'), rest = far.indexOf('CODE H_LADDER_INPUT');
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
const ROOTS = ['IG_ACTION_PHASE', 'IG_MOTION_PHASE', 'IG-STEP', 'IG-SPECIAL-TICK', 'IG-ACTIONS', 'IG-POST-STEP', 'IG_ROPE_CELL', 'IG-FLUSH-DEBRIS', 'IG_LOOK', 'IG_SUNK', 'SHOP_SETTLE', 'SHOP_STEAL', 'SHOP_COST', 'SHOP_INIT', 'SHOP_SKIP_DEBRIS', 'SHOP_PICK', 'SHOP_WALL', 'SHOP_DIE', 'SHOP_PAY', 'SHOP_END', 'SHOP_BEFORE', 'SHOP_AFTER', 'HOME_21'];
let s = read('forth/tools/cross.js').replace(/^#!.*\n/, '');
s = swap(s, "require('./asm')", `require(${JSON.stringify(path.resolve(src, 'forth/tools/asm'))})`);
s = swap(s, 'const high = [], top = [], bank = [];', 'const high = [], top = [], bank = [], bank2 = [], bank3 = [], bank4 = [], bank5 = [], bank6 = [], bank7 = [];');
s = swap(s, "else if (a === '--bank') bank.push(args.shift());", "else if (a === '--bank') bank.push(args.shift());\n  else if (a === '--bank2') bank2.push(args.shift());\n  else if (a === '--bank3') bank3.push(args.shift());\n  else if (a === '--bank4') bank4.push(args.shift());\n  else if (a === '--bank5') bank5.push(args.shift());\n  else if (a === '--bank6') bank6.push(args.shift());\n  else if (a === '--bank7') bank7.push(args.shift());");
s = swap(s, 'const img = Buffer.alloc(0x8000);', 'const img = Buffer.alloc(0x20000);');
s = swap(s, "{ at: 0x4000, end: 0x6000, name: '8 KB at C000' }]", `...[21, 18, 19, 20, 25, 26, 27].map((n, i) => ({ at: 0x4000 * (i + 1) + (n === 25 ? ${HERO_TABLES} : 0), end: 0x4000 * (i + 1) + 0x2000, name: \`bank \${n} at C000\` }))]`);
s = swap(s, 'const org = () => ORG + here;', 'const moved = () => Math.max(0, now - 3) * 0x4000;\nconst org = () => ORG + here - moved();');
s = swap(s, 'const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);', 'const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + moved());');
s = swap(s, "const xtOf = w => w.kind === 'op' ? w.value : ((now !== 3 && w.far) || w.xt)", `const partOf = w => bank7.includes(w.source) ? 9 : bank6.includes(w.source) ? 8 : bank5.includes(w.source) ? 7 : bank4.includes(w.source) ? 6 : bank3.includes(w.source) ? 5 : bank2.includes(w.source) ? 4 : bank.includes(w.source) ? 3 : 0;
const farShort = new Set(), farBack = new Set(), KEEP = new Set(['H_GEAR_JUMP', 'CELLFLAGS', 'IG_CANONICAL', 'IG_CREATURE_FIND_PROJECTILE']);   // KEEP: takes and gives back A. words called from another bank: their way in at 8000
const calls = w => (w.kind === 'colon' ? w.steps.map(s => s.w ?? (s.v?.kind && s.v)) : w.kind === 'code' ? names(w).map(n => dict.get(n)) : []).filter(Boolean);
// fixed words that a bank other than 21 calls: if they call one of 21, the caller's bank has to come back
const fromBanks = new Set(), follow = w => { for (const t of calls(w)) if (!partOf(t) && !fromBanks.has(t)) { fromBanks.add(t); follow(t); } };
for (const w of used) if (partOf(w) > 3) follow(w);
for (const w of used) for (const t of calls(w)) {
  if (!t || t.kind === 'op' || t.kind === 'const' || partOf(t) < 3 || partOf(t) === partOf(w)) continue;
  (partOf(t) === 3 && !partOf(w) && !KEEP.has(t.name) && !fromBanks.has(w) ? farShort : farBack).add(t);
}
const xtOf = w => w.kind === 'op' ? w.value : ((now !== partOf(w) && w.far) || w.xt)`);
s = swap(s, `  const far = bank.includes(w.source);
  if (far && w.kind !== 'const' && !w.hidden) {
    const home = xtOf(dict.get('HOME')) + 2;
    goTo(0); w.far = org(); cell(5); b(0x20); cell(home); b(0x4C); cell(0);   // jsr HOME; jmp word
  }
  goTo(high.includes(w.source) ? 1 : top.includes(w.source) ? 2 : far ? 3 : 0);`, `  const place = partOf(w), back = farBack.has(w);
  if (back || farShort.has(w)) {
    const bankNumber = [21, 18, 19, 20, 25, 26, 27][place - 3] | 128;
    goTo(0); w.far = org(); cell(5);
    if (back) { if (KEEP.has(w.name)) b(0x8D, 0xDB, 0x7F); b(0xAD, 0xCE, 6, 0x48, 0xA9, bankNumber, 0x8D, 0xCE, 6, 0x8D, 0x16, 0x51); if (KEEP.has(w.name)) b(0xAD, 0xDB, 0x7F); b(0x20); cell(0); if (KEEP.has(w.name)) { b(0x8D, 0xDB, 0x7F, 0x68, 0x8D, 0xCE, 6, 0x8D, 0x16, 0x51, 0xAD, 0xDB, 0x7F, 0x60); } else b(0x68, 0x8D, 0xCE, 6, 0x8D, 0x16, 0x51, 0x60); }
    else { b(0x20); cell(xtOf(dict.get('HOME_21')) + 2); b(0x4C); cell(0); }
  }
  goTo(high.includes(w.source) ? 1 : top.includes(w.source) ? 2 : place);`);
s = swap(s, 'if (w.far) cellAt(w.far + 6, w.xt + 2);', 'if (w.far) img.writeUInt16LE(w.xt + 2, w.far - ORG + (back ? KEEP.has(w.name) ? 21 : 15 : 6));');
s = swap(s, 'else fs.rmSync(bankFile, { force: true });', `else fs.rmSync(bankFile, { force: true });\nfor (let i = 1; i < 7; i++) fs.writeFileSync(bankFile + (i + 1), img.subarray(0x4000 * (i + 1) + (i === 4 ? ${HERO_TABLES} : 0), part[3 + i].at));`);
s = swap(s, 'w.xt < 0xE000 ? 0xC000 - 30 * 0x2000', 'w.xt < 0xE000 ? 0xC000 - ([21, 18, 19, 20, 25, 26, 27][partOf(w) - 3]) * 0x2000');
s = swap(s, "const seen = new Set();", "fs.writeFileSync(stem + '.parts', code.map(w => `${partOf(w)} ${hex(w.xt + 2)} ${w.name}`).join('\\n'));\nconst seen = new Set();");   // for a profile: which bank
s = swap(s, '[main, ...vectors].forEach(mark);', `[main, ...vectors, ...${JSON.stringify(ROOTS)}.map(n => dict.get(n) ?? (() => { throw Error('no ' + n); })())].forEach(mark);`);
if (process.env.SIZES) {                                // for a look at what fills the banks: bytes of each file, limits lifted
  s = swap(s, 'if (here >= part[now].end)', 'if (false)');
  s += `\nconst sum = {}; let old; const order = words.filter(w => w.xt && w.kind !== 'op').sort((a, b) => partOf(a) - partOf(b) || a.xt - b.xt);
order.forEach((w, i) => { const n = order[i + 1]; const k = path.basename(w.source) + ' ' + (partOf(w) || (w.xt >= 0xE000 ? w.xt >= 0xF000 ? 'vm' : 'E000' : '8000')); const d = n ? n.xt - w.xt : 0; sum[k] = (sum[k] ?? 0) + (d > 0 && d < 3000 ? d : 0); });
console.log(Object.entries(sum).map(([k, n]) => n + '\\t' + k).join('\\n'));`;
  s = "const path = require('path');\n" + s;
}
fs.writeFileSync(path.join(out, 'link.js'), s);
