#!/usr/bin/env node
// Compiles Forth files on the Mac to 6502 code in ROM at 8000:
//   cross.js [--release] [--high file.fth] [--top file.fth] [--bank file.fth] vm.hex vm.bin out.img a.fth b.fth ...
// --high, once or more: those files' words go to the 4 KB at E000 below the VM, in out.high
// --top: those files' words go behind the VM, up to the vectors, also in out.high
// --bank: those files' words and headers go to a bank of their own at C000, in out.bank, which nes.js
//   puts at bank 30. Each named word also gets 8 bytes at 8000 that map that bank and jump to it, so any
//   word can call it. A word that does EXECUTE there, or looks names up, needs HOME after it (core.fth)
// --threaded file.fth: the colon words of that file stay lists of addresses, which the VM runs: small and slow (forth/PLAN.md)
// --direct: only with a VM that takes a cell below 8000 as machine code to call, see directVM() in forth/stitch/vm.js. --inline: the same, and
//   numbers before a PRIM that wants bytes (B) lie in the list behind it, not on the stack. Trials for forth/PLAN.md
// LIST: name .. ; does the same for one word
// cross.js --load game.fth vm.hex vm.bin dir: one file says what lies in which bank; each bank becomes dir/bank-N.bin of 8 KB at C000.
//   INCLUDE file      before the first BANK: what all banks can name. After it: what lies in this bank. A file may be in several banks
//   15 BANK           what follows belongs to PRG bank 15
//   $1FF7 DOOR NAME   a jmp to NAME at that place of the bank; NAME+3 goes in 3 bytes later. What no DOOR or KEEP needs is left out
//                     A source file may have such a line too, between its words: the other file's lines stand there
//   KEEP NAME         is needed though no door leads to it        $1FF0 LIMIT   the code ends before this place, otherwise before the first door
// FAST: name .. ; is compiled by forth/stitch instead, into close to what one writes by hand: only bytes, words and flags of
//   forth/stitch/README.md, nothing left on the stack. FAST-WORDS file names what such words can use. In a CODE word the line
//   .fast NAME file.fth jmp THERE    puts the word NAME of forth/stitch/file.fth there, which goes on at THERE
// --origin A000 1FE8: the image starts there and has so many bytes, instead of 16 KB at 8000.
// --ram-end 5E5: variables end before this address. --start 8100: code begins there, what is before it stays free.
// --bank-at A000: what --bank names is linked for that address instead of C000.
// --place NAME=C520: this word is linked for that address, say in RAM that it is copied to. Its bytes go to the .placed file, not into the image.
// --few-marks: the two bytes before machine code, which say so to the VM, only where a list calls the word by its address
// Grown from forth-os's tools/cross.js and forth/stitch.fth: a colon word becomes the VM's
// own code for each opcode, pasted one after another; a call is jsr. Also CODE words, by asm.js.
//
//   development   every word has a header (link, xt, flags+length, name), so the prompt on
//                 the NES finds it, and the interpreter is in the image
//   --release     only the words MAIN needs, no headers. DEV[ .. ]DEV is left out
//
// In both, xt: NATIVE | code that ends with rts. A CONSTANT is LIT n EXIT.
// Understands what our files use: : ; CONSTANT VARIABLE BUFFER CODE IMMEDIATE HEX DECIMAL,
// + - * on the numbers between definitions, and in words the control flow, FOR NEXT S" ['] [CHAR]
// COMPILE [COMPILE]. HIDE .. SHOW: words without a header, which the prompt does not know. An undefined word is an error here, not on the NES.
const fs = require('fs');
const { assemble } = require('./asm');
const args = process.argv.slice(2);
let release = false, overlay;
const high = [], top = [], bank = [];
const threaded = [], dialect = new Map();
let direct = false, numbers = false;
const roots = [], places = new Map(), inBank = new Map();
let layout = null;
let bankAt = 0xC000, ramEnd = 0x600, start = 32, origin = 0x8000, size = 0x4000, fewMarks = false;
// --banks FILE: several banks in one link, each seen at C000, and the calls between them. --in 18 FILE: that source lies in bank 18 (123:A000: in its half there)
//   18 BANK           what follows is about PRG bank 18. The first bank is the usual one: see RETURN
//   $A000 AT          it is seen at A000   5 BESIDE   while bank 5 is at C000        $4D0 FROM   $1FA6 LIMIT   code lies between these places
//   $1FA9 DOOR NAME   NAME lies here and is called through that door by the word after CALL: A = bank, Y = low byte of the door less 1
//   WORDS a b ;       lie here wherever their source does     LOW a b ;  TOP a b ;   the same for 8000 and for the place after the VM
//   RETURN NAME       fixed words that no other bank needs call the first bank with this before: nothing is restored
//   $6CE MAPPER       where the number of the bank is kept    $7FDB SPARE   a byte for A     KEEPS-A a b ;   take and give back A
//   DIRECT a b ;      machine code that calls these has brought their bank itself: no way in for it
//   INTERRUPT a b ;   INTERRUPT-FILES a b ;   run in the interrupt    STAYS a b ;   run while another bank is at A000: none of them may lie there
function readBanks(file) {
  const banks = [], all = { banks, mapper: 0, spare: 0, back: null }, lists = { LOW: 'low', TOP: 'top', 'KEEPS-A': 'keepsA', DIRECT: 'direct', INTERRUPT: 'interrupt', 'INTERRUPT-FILES': 'interruptFiles', STAYS: 'stays' };
  for (const k of Object.values(lists)) all[k] = new Set();
  const t = fs.readFileSync(file, 'latin1').split('\n').flatMap(l => l.replace(/(^|\s)\\(\s.*)?$/, '').trim().split(/\s+/)).filter(Boolean);
  const fail = x => { throw Error(`${file}: ${x}`); }, next = () => t.shift() ?? fail('it ends too early'), number = x => /^\$[0-9A-F]+$/.test(x) ? parseInt(x.slice(1), 16) : /^\d+$/.test(x) ? +x : fail('not a word of a bank list: ' + x);
  const now = () => banks.at(-1) ?? fail('no BANK yet'), until = set => { for (let x; (x = next()) !== ';';) set.add(x); };
  while (t.length) {
    const a = next();
    if (lists[a]) until(all[lists[a]]);
    else if (a === 'WORDS') until(now().words);
    else if (a === 'RETURN') all.back = next();
    else if (a === 'CALL') now().call = next();
    else {
      const n = number(a), what = next();
      if (what === 'BANK') banks.push({ n, base: 0xC000, from: 0, limit: 0x2000, beside: null, call: null, words: new Set(), doors: new Map() });
      else if (what === 'AT') now().base = n;
      else if (what === 'FROM') now().from = n;
      else if (what === 'LIMIT') now().limit = n;
      else if (what === 'BESIDE') now().beside = n;
      else if (what === 'DOOR') { const w = next(); if (now().doors.has(w)) fail('two doors for ' + w); now().doors.set(w, n); now().words.add(w); }
      else if (what === 'MAPPER') all.mapper = n;
      else if (what === 'SPARE') all.spare = n;
      else fail('not a word of a bank list: ' + what);
    }
  }
  const where = new Map();
  banks.forEach((b, i) => { for (const w of b.words) { if (where.has(w)) fail(w + ' lies in two banks'); where.set(w, i + 3); } });
  return Object.assign(all, { where });
}
function load(file, hex, vmBin, dir) {
  const common = [], banks = []; let now = null, row = 0;
  const fail = s => { throw Error(`${file}:${row}: ${s}`); }, path = require('path');
  for (const line of fs.readFileSync(file, 'latin1').split('\n')) {
    row++; const t = line.replace(/(^|\s)\\(\s.*)?$/, '').trim().split(/\s+/).filter(Boolean), number = x => /^\$[0-9A-F]+$/.test(x) ? parseInt(x.slice(1), 16) : /^\d+$/.test(x) ? +x : fail('a number is needed, not ' + x);
    const here = () => now ?? fail('no BANK yet');
    while (t.length) {
      const a = t.shift();
      if (a === 'INCLUDE') { const f = t.shift() ?? fail('INCLUDE needs a file'); if (!fs.existsSync(f)) fail('no file ' + f); (now?.files ?? common).push(f); }
      else if (a === 'KEEP') here().keep.push(t.shift() ?? fail('KEEP needs a name'));
      else if (t[0] === 'BANK') { t.shift(); const n = number(a); if (banks.some(x => x.n === n)) fail('BANK ' + n + ' again'); banks.push(now = { n, files: [], doors: [], keep: [], limit: null }); }
      else if (t[0] === 'LIMIT') { t.shift(); here().limit = number(a); }
      else if (t[0] === 'DOOR') { t.shift(); const m = /^(.+?)(?:\+(\d+))?$/.exec(t.shift() ?? fail('DOOR needs a name')), at = number(a); if (at > 0x1FFD || here().doors.some(d => Math.abs(d.at - at) < 3)) fail('no room for a door at ' + a); now.doors.push({ at, name: m[1], more: +(m[2] ?? 0) }); }
      else fail('not a word of a load file: ' + a);
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  for (const { n, files: own, doors, keep, limit } of banks) {
    const img = path.join(dir, `bank-${n}.img`), sym = img.replace(/img$/, 'sym'), needed = [...new Set(['HOME', ...doors.map(d => d.name), ...keep])];
    require('child_process').execFileSync(process.execPath, [__filename, '--release', ...needed.flatMap(x => ['--root', x]), ...own.flatMap(f => ['--bank', f]), hex, vmBin, img, ...common, ...own], { stdio: ['ignore', 'ignore', 'inherit'] });
    const code = fs.readFileSync(img.replace(/img$/, 'bank')), room = limit ?? Math.min(0x2000, ...doors.map(d => d.at)), at = new Map(fs.readFileSync(sym, 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
    if (code.length > room) throw Error(`bank ${n}: ${code.length} bytes, ${code.length - room} more than the ${room} there are`);
    const bin = Buffer.alloc(0x2000); code.copy(bin);
    for (const d of doors) { const to = at.get(d.name) + d.more; if (!(to >= 0xC000 && to < 0xE000)) throw Error(`bank ${n}: ${d.name} does not lie in it`); bin.set([0x4C, to & 255, to >> 8], d.at); }
    fs.writeFileSync(path.join(dir, `bank-${n}.bin`), bin);
    console.log(`bank ${n}: ${code.length} of ${room} bytes, ${doors.length} doors`);
  }
}
while (args[0]?.startsWith('--') && args[0] !== '--load') {
  const a = args.shift();
  if (a === '--release') release = true;
  else if (a === '--overlay') overlay = JSON.parse(fs.readFileSync(args.shift(), 'utf8'));
  else if (a === '--high') high.push(args.shift());
  else if (a === '--top') top.push(args.shift());
  else if (a === '--bank') bank.push(args.shift());
  else if (a === '--banks') layout = readBanks(args.shift());
  else if (a === '--in') { const [n, base] = args.shift().split(':'), f = args.shift(), i = layout ? layout.banks.findIndex(x => x.n === +n && x.base === parseInt(base ?? 'C000', 16)) : -1; if (i < 0 || inBank.has(f)) throw Error(`--in ${n} ${f}: ${i < 0 ? 'there is no such bank' : 'it lies in a bank already'}`); inBank.set(f, i + 3); }
  else if (a === '--threaded') threaded.push(args.shift());
  else if (a === '--origin') { origin = parseInt(args.shift(), 16); size = parseInt(args.shift(), 16); if (!(origin >= 0x8000 && origin + size <= 0x10000)) throw Error('--origin needs two hexadecimal numbers'); }
  else if (a === '--place') { const m = /^(\S+)=([0-9A-F]{4})$/.exec(args.shift()); if (!m || parseInt(m[2], 16) < origin) throw Error('--place needs NAME=ADDRESS behind the origin'); places.set(m[1], parseInt(m[2], 16)); }
  else if (a === '--bank-at') { bankAt = parseInt(args.shift(), 16); if (!(bankAt >= 0x8000 && bankAt <= 0xC000)) throw Error('--bank-at needs an address from 8000 to C000'); }
  else if (a === '--ram-end') { ramEnd = parseInt(args.shift(), 16); if (!(ramEnd > 0x320 && ramEnd <= 0x600)) throw Error('--ram-end needs an address up to 600'); }
  else if (a === '--start') { start = parseInt(args.shift(), 16) - origin; if (!(start >= 32 && start < size)) throw Error('--start needs an address in the image'); }
  else if (a === '--few-marks') fewMarks = true;
  else if (a === '--root') roots.push(args.shift());     // needed, as what MAIN names is
  else if (a === '--direct' || a === '--inline') { direct = true; numbers ||= a === '--inline'; }
  else throw Error('unknown option ' + a);
}
if (args[0] === '--load') { load(...args.slice(1)); process.exit(); }
const [vmHex, vmFile, outFile, ...files] = args;
const vm = fs.readFileSync(vmFile), VM = 0xF000;
const at = /^.*# ([0-9A-F]{4})  run:/m.exec(fs.readFileSync(vmHex, 'latin1'));   // VM's EXECUTE for machine code
const RUN = parseInt(at[1], 16);
const ORG = origin, SIZE = size, DICT = overlay?.dictionary ?? 0x7AA0;      // 8000..BFFF; the prompt's words go to PRG-RAM
let ram = overlay?.ram ?? 0x320;                                       // variables: console RAM, up to 05FF
const RAM_END = overlay?.ramEnd ?? ramEnd;

// --- reading: every word becomes a list of steps, no addresses yet ---
const words = [], dict = new Map();                    // the newest word of a name counts
let source, hidden = false;                            // HIDE .. SHOW: no names of these at the prompt
const add = w => { w.source = source; w.hidden = hidden; words.push(w); dict.set(w.name, w); return w; };
const opcode = {};
let base = 10, latest;
const stack = [];
const imports = new Map(), references = new Set();
for (const [name, entry] of Object.entries(overlay?.imports ?? {})) {
  const [kind, value] = entry;
  const word = kind === "const" ? { name, kind, value } : { name, kind, native: value - 2 };
  imports.set(name, word);
  dict.set(name, word);
}
// forth/stitch: the text of a word for the assembler
const ruleFile = f => fs.readFileSync(require('path').join(__dirname, '../stitch', f), 'utf8');
// The creature banks have three bytes for unfinished values. A rule that names one of them itself, by any name, gets the others
const spareBytes = text => {
  const all = ['MSX', 'MP', 'MP+1'], place = n => { const [, name, more] = /^(\w+?)(\+1)?$/.exec(n), half = /^(\w+)_([LH])$/.exec(name), w = dict.get(name) ?? dict.get(half?.[1]); return w?.kind === 'const' ? w.value + (more || !dict.has(name) && half?.[2] === 'H' ? 1 : 0) : null; };
  const made = text(all.map((_, i) => '@' + i)), named = new Set([...made.matchAll(/^ +\w{3} ([A-Za-z]\w*(?:\+1)?)$/gm)].map(m => place(m[1])));
  return all.some((n, i) => made.includes('@' + i) && named.has(place(n))) ? all.filter(n => !named.has(place(n))) : all;
};
const stitched = (files, own, entry, end, open = false) => {
  const folder = require('path').join(__dirname, '../stitch'), { compile } = require(folder + '/compiler');
  const text = [...files.map(f => fs.readFileSync(folder + '/' + f, 'utf8')), own].join('\n');
  const spare = dict.has('T0') || !dict.has('MSX') ? undefined : spareBytes(temps => compile(text, entry, 'nes', { end, open, temps }).text);
  const made = compile(text, entry, 'nes', { end, open, temps: spare }), known = n => imports.has(n) || dict.has(n), lines = made.text.trimEnd().split('\n')
    .map(l => l.replace(/\b(\w+)_([LH])\b/g, (all, n, half) => known(all) || !known(n) ? all : half === 'L' ? n : n + '+1'));   // a cell that has one name
  // Without creature and calls, X stays the data stack: arguments, results and what is kept meanwhile lie there, not in page zero
  if (open && !dict.has('Q0') && !lines.some(l => /,x$|^\s*(jsr|jmp) [^L]|\b(tax|tay|tsx|inx|dex|ldx)\b/.test(l))) {
    const { args: n, results: m } = made, cells = Math.max(n, m), kept = [...new Set(made.text.match(/\b(T\d+|S\d+[LH])\b/g) ?? [])], down = 2 * (cells - n) + kept.length, step = (k, w) => Array(k).fill('  ' + w);
    const put = lines.map(l => l.endsWith(':') ? l : l.replace(/\b(?:Q(\d+)|(T\d+|S\d+[LH]))\b/, (all, q, t) => (t ? kept.indexOf(t) : kept.length + 2 * (cells - 1 - (q >> 1)) + (q & 1)) + ',x'));
    if (put.at(-1).trim() === 'rts') return Object.assign([...step(down, 'dex'), ...put.slice(0, -1).map(l => l.trim() === 'rts' ? '  jmp L0end' : l), 'L0end:', ...step(kept.length + 2 * (cells - m), 'inx'), '  rts'], { args: 0, results: 0, whole: true });
  }
  for (const l of lines) { const m = /\b([STQ]\d+[LH]?)\b/.exec(l); if (m && !l.endsWith(':') && !dict.has(m[1])) throw Error(`${entry} needs a byte in page zero for a value: .. CONSTANT ${m[1]}`); }
  return Object.assign(lines, { args: made.args, results: made.results });
};
const VOCABULARY = ['words.fth', 'world-nes.fth'];     // what every fast word can use
const constant = (name, value, isVar) => add({ kind: 'const', name, value: value & 0xFFFF, isVar });

for (const file of files) {
  source = file; hidden = false;
  let fast = '', fastFiles = VOCABULARY;
  const lines = [], places = [];
  const take = (f, from = []) => fs.readFileSync(f, 'latin1').split('\n').forEach((l, i) => {   // INCLUDE file on a line of its own: that file's lines stand here
    const m = /^INCLUDE (\S+)\s*(?:\\ .*)?$/.exec(l);
    if (!m) { lines.push(l); places.push(`${f}:${i + 1}`); return; }
    if (!fs.existsSync(m[1]) || [...from, f].includes(m[1])) throw Error(`${f}:${i + 1}: ${fs.existsSync(m[1]) ? 'includes itself' : 'no file'}: ${m[1]}`);
    take(m[1], [...from, f]);
  });
  take(file);
  let row = 0, rest = '';
  const fail = s => { throw Error(`${places[row - 1] ?? file + ':' + row}: ${s}`); };
  const next = () => {                                 // the next word of the file, over line ends
    for (;;) {
      const m = /^\s*(\S+)(\s?)/.exec(rest);
      if (m) { rest = rest.slice(m[0].length); return m[1]; }
      if (row >= lines.length) return null;
      rest = lines[row++];
    }
  };
  const until = c => {                                 // text up to c, on this line
    const i = rest.indexOf(c);
    if (i < 0) fail('no ' + c);
    const s = rest.slice(0, i); rest = rest.slice(i + 1); return s;
  };
  const comment = t => {
    if (t === '\\') { rest = ''; return true; }
    if (t === '(') { while (!rest.includes(')')) { if (row >= lines.length) fail('no )'); rest = lines[row++]; } until(')'); return true; }
    return false;
  };
  const word = () => {
    for (let t; ;) {
      t = next();
      if (t === null) return t;
      if (comment(t) || t === ']DEV') continue;
      if (t !== 'DEV[') return t;
      if (release) while ((t = next()) !== ']DEV') if (t === null) fail('no ]DEV');
    }
  };
  const number = t => {
    if (/^-?\$[0-9A-Fa-f]+$/.test(t)) return (t[0] === '-' ? -1 : 1) * parseInt(t.replace(/^-?\$/, ''), 16);   // $ is hex in any base
    if (!/^-?[0-9A-Fa-f]+$/.test(t)) return;
    const digits = t.replace('-', '');
    if (base === 10 && /[A-Fa-f]/.test(digits)) return;
    return (t[0] === '-' ? -1 : 1) * parseInt(digits, base);
  };
  const find = t => dict.get(t) ?? dict.get(t.toUpperCase());

  // What a creature has and asks, forth/DIALECT.md, for words that keep their stack: THIS is the creature's number, a field is an array.
  // The address of an array and a routine's own name stay what they are for CODE words.
  const small = (name, lines) => { const w = add({ kind: 'code', name: 'FORTH_' + name.replace(/\W/g, '_'), body: lines.map(l => [l, row]), file }); return { t: 'call', w }; };
  const table = n => { if (find(n)?.kind !== 'const') fail(`${n} needs its address first: .. CONSTANT ${n}`); return n; };
  const field = name => { table(name); return small(name, ['dex', 'dex', 'clc', 'lda THIS', `adc #<${name}`, 'sta 0,x', `lda #>${name}`, 'adc #0', 'sta 1,x', 'rts']); };
  const wide = name => {
    const [l, h] = [table(name + '_L'), table(name + '_H')], change = (n, op, first) => small(name + n, ['ldy THIS', ...first ? [first] : [], 'lda 0,x', op && `${op} ${l},y`, `sta ${l},y`, 'lda 1,x', op && `${op} ${h},y`, `sta ${h},y`, 'inx', 'inx', 'rts'].filter(Boolean));
    return { '@': small(name + '_GET', ['dex', 'dex', 'ldy THIS', `lda ${l},y`, 'sta 0,x', `lda ${h},y`, 'sta 1,x', 'rts']), '!': change('_PUT'), '+!': change('_ADD', 'adc', 'clc'),
      '-!': small(name + '_TAKE', ['ldy THIS', 'sec', `lda ${l},y`, 'sbc 0,x', `sta ${l},y`, `lda ${h},y`, 'sbc 1,x', `sta ${h},y`, 'inx', 'inx', 'rts']) };
  };
  const routine = (name, sig) => {                       // from the stack to where the routine wants it, and its answer back
    const [args, out] = sig.split('-'), n = args.length, body = []; let p = 0;
    [...args].forEach((k, i) => { const at = 2 * (n - 1 - i); if (k === 'W' || k === 'B') for (const h of k === 'W' ? [0, 1] : [0]) body.push(`lda ${at + h},x`, `sta P${p++}`); if (k === 'Y') body.push(`ldy ${at},x`); });
    body.push('txa', 'pha', ...args.includes('A') ? [`lda ${2 * (n - 1 - args.indexOf('A'))},x`] : [], ...find('THIS') ? ['ldx THIS'] : [], 'jsr ' + name.replace(/\W/g, '_'));
    const flag = { T: 'beq no', C: 'bcc no', N: 'bcs no' }[out];
    if (flag) body.push(flag, 'ldy #$FF', 'bne got', 'no: ldy #0', 'got:'); else if (out) body.push('tay');
    body.push('pla', 'tax'); for (let k = n - (out ? 1 : 0); k > 0; k--) body.push('inx', 'inx'); if (out && !n) body.push('dex', 'dex');
    if (out) body.push('sty 0,x', ...flag ? [] : ['ldy #0'], 'sty 1,x');
    const word = small(name, [...body, 'rts']);
    if (numbers && n && !out && /^B+$/.test(args)) word.w.inline = small(name + '_N', [...[...args].flatMap((_, i) => [i ? 'iny' : 'ldy #0', 'lda ($F0),y', 'sta P' + i]), 'lda $F0', 'clc', `adc #${n + 1 & ~1}`, 'sta $F0', 'bcc same', 'inc $F1', 'same: txa', 'pha', ...find('THIS') ? ['ldx THIS'] : [], 'jsr ' + name.replace(/\W/g, '_'), 'pla', 'tax', 'rts']).w, word.w.takes = n;
    return word;
  };
  const colon = asList => {
    const name = next(), steps = [], ctl = [];
    let labels = 0;
    const w = { kind: 'colon', name, steps, asList };
    const lit = v => steps.push({ t: 'lit', v }), op = n => steps.push({ t: 'op', n: opcode[n] });
    const call = x => {
      if (!x) fail('undefined word');
      if (x.kind === 'op') steps.push(x.value ? { t: 'op', n: x.value } : { t: 'exit' });
      else if (x.kind === 'const') lit(x.value);
      else steps.push({ t: 'call', w: x });
    };
    const need = t => find(t) ?? fail('undefined word: ' + t);
    const fwd = t => { const l = labels++; steps.push({ t, l }); ctl.push(l); };
    const label = l => steps.push({ t: 'label', l });
    const back = t => steps.push({ t, l: ctl.pop() });
    const swap = () => ctl.push(...ctl.splice(-2).reverse());
    const control = {
      IF: () => fwd('0br'), THEN: () => label(ctl.pop()),
      ELSE: () => { fwd('br'); swap(); label(ctl.pop()); },
      BEGIN: () => { const l = labels++; label(l); ctl.push(l); },
      UNTIL: () => back('0br'), AGAIN: () => back('br'),
      WHILE: () => { fwd('0br'); swap(); }, REPEAT: () => { back('br'); label(ctl.pop()); },
      FOR: () => { op('>R'); control.BEGIN(); op('R@'); control.WHILE(); },
      NEXT: () => { op('R>'); lit(1); op('-'); op('>R'); control.REPEAT(); op('R>'); op('DROP'); },
      RECURSE: () => call(w),
      "[']": () => lit(need(next())), '[CHAR]': () => lit(next().charCodeAt(0)),
      'S"': () => { const s = until('"'); lit({ text: s }); lit(s.length); },
      COMPILE: () => { lit(need(next())); call(need(',')); }, '[COMPILE]': () => call(need(next())),
    };
    for (let t; (t = word()) !== ';';) {
      if (t === null) fail('no ; in ' + name);
      if (Object.hasOwn(control, t)) { control[t](); continue; }
      const d = dialect.get(t) ?? dialect.get(t.toUpperCase());
      if (d) { const s = d.t ? d : d[t = word()]; if (!s) fail(`${t} cannot follow a word field`); steps.push({ ...s }); continue; }
      const x = find(t);
      if (x) { call(x); continue; }
      const n = number(t);
      if (n === undefined) fail(`undefined word: ${t} in ${name}`);
      lit(n & 0xFFFF);
    }
    if (ctl.length) fail('unbalanced control flow in ' + name);
    steps.push({ t: 'exit' });
    if (numbers && (asList || threaded.includes(file))) for (let i = 0; i < steps.length; i++) {
      const n = steps[i].w?.takes; if (!n || i < n) continue;
      const given = steps.slice(i - n, i); if (!given.every(s => s.t === 'lit' && s.v >= 0 && s.v < 256)) continue;
      steps.splice(i - n, n + 1, { t: 'call', w: steps[i].w.inline, given: given.map(s => s.v) }); i -= n;
    }
    latest = add(w);
  };

  // the constants of this file that a rule of forth/stitch names without declaring them, as IT_ARROW
  const constantsOf = files => {
    const text = files.map(ruleFile).join('\n').replace(/(^|\s)\\ .*/g, '');
    const declared = new Set(text.match(/(?<=(?:^|\s)(?::|INLINE|PRIM|[BW](?:VAR|FIELD)|PAIR|VARIABLE)\s+)\S+/g) ?? []);
    const names = new Set([...text.matchAll(/^: \S+\s([^]*?)\s;/gm)].flatMap(m => m[1].split(/\s+/)));
    return [...names].filter(w => /^[A-Z]+_\w+$/.test(w) && !declared.has(w) && dict.get(w)?.kind === 'const' && !dict.get(w).isVar).map(w => `: ${w} ${dict.get(w).value} ;`).join('\n');
  };

  for (let t; (t = word()) !== null;) {
    if (/^([BW](VAR|FIELD)|PRIM|PAIR|CALLED\??|VARIABLE)$/.test(t)) fast += `${t} ${rest.trim().split(/\s+/).slice(0, { PAIR: 3, PRIM: 2 }[t] ?? 1).join(' ')}\n`;   // FAST words know them too
    if (t === ':' || t === 'LIST:') colon(t !== ':');
    else if (t === 'CODE') {
      const name = next(), body = [];
      while (row < lines.length && lines[row].trim() !== 'END-CODE') {
        const m = /^\s*\.fast\s+(\S+)\s+(\S+)\s+(.*)$/.exec(lines[row++].replace(/\s\\\s.*$/, ''));
        if (m) {   // a second rule in the same word gets labels of its own
          const nth = body.rules = (body.rules ?? 0) + 1, own = l => nth === 1 ? l : l.replace(/\bL(\d+)(?=\b|end\b)/g, `L${nth}_$1`);
          for (const l of stitched([...fastFiles, m[2]], constantsOf([...fastFiles, m[2]]), m[1], m[3].trim())) body.push([own(l), row]);
        }
        else body.push([lines[row - 1], row]);
      }
      if (row >= lines.length) fail('no END-CODE'); row++;
      rest = '';
      latest = add({ kind: 'code', name, body, file });
    } else if (t === 'FAST-WORDS') fastFiles = [...fastFiles, next()];
    else if (t === 'FAST:') {
      const name = next(), from = row, body = [];
      if (dict.get(name)?.kind === 'colon' && dict.get(name).source.endsWith('words.fth')) fail(name + ' is in the dictionary already');
      for (let w; (w = word()) !== ';';) { if (w === null) fail('no ; in ' + name); body.push(/^[0-9A-Fa-f]+$/.test(w) && !find(w) && !dialect.has(w) ? '' + number(w) : w); }
      const vocabulary = fastFiles.map(ruleFile).join('\n');
      body.forEach((w, i) => {                         // names of other files: how they are used says what they are
        const x = find(w); if (x?.kind !== 'const' || new RegExp(`(VAR|FIELD|VARIABLE|PAIR|PRIM) ${w.replace(/\W/g, '\\$&')}(\\s|$)`, 'm').test(fast) || new RegExp(`^(: |INLINE |.*\\b[BW](VAR|FIELD) |.*\\bPRIM )${w.replace(/\W/g, '\\$&')}(\\s|$)`, 'm').test(vocabulary)) return;   // the words of forth/stitch come first
        const then = body[i + 1], how = /^C[@!]$/.test(then) ? 'BVAR' : /^([@!]|[+-]!)$/.test(then) ? 'WVAR' : '';
        if (how) fast += `${how} ${w}\n`; else body[i] = '' + x.value;
      });
      fast += `: ${name} ${body.join(' ')} ;\n`;
      const declared = new Set((vocabulary + '\n' + fast).split('\n').flatMap(l => l.match(/(?<=(?:^|\s)(?::|INLINE|PRIM|[BW](?:VAR|FIELD)|PAIR|VARIABLE) )\S+/g) ?? []));
      const numbers = new Set(fastFiles.length > VOCABULARY.length ? [...vocabulary.replace(/(^|\s)\\ .*/g, '').matchAll(/^: \S+ ([^]*?) ;/gm)].flatMap(m => m[1].split(/\s+/)).filter(w => dict.get(w)?.kind === 'const' && !declared.has(w)) : []);   // and the constants that a vocabulary's words name
      const lines = stitched(fastFiles, [...[...numbers].map(w => `: ${w} ${dict.get(w).value} ;`), fast].join('\n'), name, 'rts', true), { args: n, results: m, whole } = lines, own = whole ? name : name.replace(/\W/g, '_');
      latest = add({ kind: 'code', name: own, body: lines.map(l => [l, from]), file });
      const touch = !whole && lines.some(l => /,x$|^\s*j(sr|mp) [^L]/.test(l)) && find('THIS');   // from colon words: arguments and results on the stack, and X is the creature
      if (touch || n || m) dialect.set(name, small(name, [...Array.from({ length: 2 * n }, (_, i) => [`lda ${2 * (n - 1 - (i >> 1)) + (i & 1)},x`, 'sta Q' + i]).flat(), ...touch ? ['txa', 'pha', 'ldx THIS'] : [], 'jsr ' + own, ...touch ? ['pla', 'tax'] : [],
        ...Array(2 * Math.abs(n - m)).fill(n > m ? 'inx' : 'dex'), ...Array.from({ length: 2 * m }, (_, i) => ['lda Q' + i, `sta ${2 * (m - 1 - (i >> 1)) + (i & 1)},x`]).flat(), 'rts']));
      else { dialect.delete(name); dict.set(name, latest); }
    } else if (t === 'OPCODES') for (let n = 0; (t = word()) !== 'END-OPCODES'; n++) { opcode[t] = n; add({ kind: 'op', name: t, value: n }); }
    else if (t === 'INLINE') { rest = ''; row += 2; }       // texts for forth/stitch; the colon definition is beside it
    else if (t === 'CALLED' || t === 'CALLED?') next();                       // every word is called here
    else if (/^[BW]VAR$/.test(t)) { const name = next(); if (!find(name)) { constant(name, ram, true); ram += t === 'WVAR' ? 2 : 1; } }   // a place that has this name already, or a new one
    else if (t === 'PAIR') { const name = next(), l = find(next()), h = find(next()); if (h?.value !== l?.value + 1) fail(name + ': the two bytes must lie one after the other'); constant(name, l.value, l.isVar); }
    else if (t === 'BFIELD') { const name = next(); dialect.set(name, field(name)); }
    else if (t === 'WFIELD') { const name = next(); dialect.set(name, wide(name)); }
    else if (t === 'PRIM') { const name = next(); dialect.set(name, routine(name, next())); }
    else if (t === 'IMMEDIATE') latest.immediate = true;
    else if (t === 'HIDE' || t === 'SHOW') hidden = t === 'HIDE';
    else if (t === 'HEX') base = 16;
    else if (t === 'DECIMAL') base = 10;
    else if (t === 'CONSTANT') latest = constant(next(), stack.pop());
    else if (t === 'VARIABLE') { latest = constant(next(), ram, true); ram += 2; }
    else if (t === 'BUFFER') { latest = constant(next(), ram, true); ram += stack.pop(); }
    else if ('+-*'.includes(t)) { const b = stack.pop(), a = stack.pop(); stack.push(t === '+' ? a + b : t === '-' ? a - b : a * b); }
    else {
      const x = find(t), n = x?.kind === 'const' ? x.value : number(t);
      if (n === undefined) fail('unexpected between definitions: ' + t);
      stack.push(n);
    }
    if (ram > RAM_END) fail('variables over ' + (RAM_END - 1).toString(16));
  }
}
if (stack.length) throw Error('numbers left over');

// --- what is needed ---
const main = dict.get(overlay?.entry ?? 'MAIN');
if (!main && !overlay && !roots.length) throw Error('no MAIN');
const vectors = ['NMI', 'IRQ'].map(n => dict.get(n));
const names = w => w.body.flatMap(([s]) => s.replace(/(^|\s)\\(\s.*)?$/, '').match(/[A-Za-z_]\w*\??/g) ?? []);
// assembly cannot write a hyphen in a name: CHANGE_CELL there is the CODE word CHANGE-CELL, if nothing is called CHANGE_CELL
for (const w of words) if (w.kind === 'code' && w.body) for (const n of names(w)) {
  const t = !dict.has(n) && n.includes('_') && dict.get(n.replace(/_/g, '-'));
  if (t?.kind === 'code') dict.set(n, t);
}
const used = new Set();
const mark = (w, result = used) => {
  if (!w || result.has(w)) return;
  result.add(w);
  if (w.kind === 'colon') for (const s of w.steps) mark(s.w ?? (s.v?.kind && s.v), result);
  if (w.kind === 'code' && w.body) for (const n of names(w)) {
    if (dict.get(n)?.kind === 'code' || overlay && dict.get(n)?.kind === 'colon') mark(dict.get(n), result);
  }
  // a Forth word that assembler calls; a label may have the name of one
  if (w.kind === 'code' && w.body) for (const [l] of w.body) { const n = /\b(?:jsr|jmp)\s+([A-Za-z_]\w*\??)/.exec(l.replace(/(^|\s)\\(\s.*)?$/, ''))?.[1]; if (n && dict.get(n)?.kind === 'colon') mark(dict.get(n), result); }
};
[main, ...vectors].forEach(w => mark(w));
for (const n of roots) mark(dict.get(n) ?? (() => { throw Error('no word ' + n); })());
if (overlay?.roots) for (const w of words) if (overlay.roots.includes(w.name) || w.immediate) mark(w);


// --- writing ---
const img = Buffer.alloc(Math.max(0x8000, 0x4000 * ((layout?.banks.length ?? 0) + 1)));                      // 8000..FFFF, though only two parts are ours
const HIGH = 0xE000 - ORG, TOP = VM - ORG + vm.length;  // and after the VM, to the vectors
const part = [{ at: start, end: SIZE, name: '16 KB at 8000' }, { at: HIGH, end: HIGH + 0x1000, name: '4 KB at E000' }, { at: TOP, end: 0xFFFA - ORG, name: 'the rest of the bank after the VM' }, { at: 0x4000, end: 0x6000, name: '8 KB at C000' }];
if (layout) part.splice(3, 1, ...layout.banks.map((x, i) => ({ at: 0x4000 * (i + 1) + x.from, end: 0x4000 * (i + 1) + x.limit, name: `bank ${x.n} at ${x.base.toString(16).toUpperCase()}` })));
if (overlay) {
  part[3].at = overlay.origin - ORG;
  part[3].end = overlay.end - ORG;
}
let here = start, link = 0, now = 0;                   // the header is 32 bytes
let spotEnd;                                           // while a word with a --place is written
const goTo = n => { part[now].at = here; now = n; here = part[n].at; };
const moved = () => now < 3 ? 0 : (now - 3) * 0x4000 + 0xC000 - (layout ? layout.banks[now - 3].base : bankAt);   // the --bank files lie at C000 in the image, whatever they are linked for
const org = () => ORG + here - moved();
const b = (...bytes) => { for (const n of bytes) { if (here >= (spotEnd ?? part[now].end)) throw Error('over ' + part[now].name); img[here++] = n & 255; } };
const cell = n => b(n, n >> 8);
const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + moved());
const imported = w => {
  const binding = imports.get(w.name);
  if (binding?.kind === 'code') { references.add(w.name); return binding.native; }
};
// the part a word belongs to, and whether code in one part sees another
const partOf = w => layout ? layout.where.get(w.name) ?? inBank.get(w.source) ?? 0 : bank.includes(w.source) ? 3 : 0;
const bankOf = p => layout?.banks[p - 3], sees = (from, to) => from === to || from > 3 && to >= 3 && bankOf(from)?.beside != null && bankOf(from).beside === bankOf(to).n;
// words called from another bank get a way in at 8000: back = it restores the caller's bank, short = it only brings the usual one
const back = new Set(), short = new Set();
if (layout) {
  const calls = w => (w.kind === 'colon' ? w.steps.map(s => s.w ?? (s.v?.kind && s.v)) : w.kind === 'code' ? names(w).map(n => dict.get(n)) : []).filter(Boolean);
  const fromBanks = new Set(), follow = w => { for (const t of calls(w)) if (!partOf(t) && !fromBanks.has(t)) { fromBanks.add(t); follow(t); } };   // fixed words that other banks than the first call
  for (const w of used) if (partOf(w) > 3) follow(w);
  for (const w of used) for (const t of calls(w)) {
    if (t.kind === 'op' || t.kind === 'const' || partOf(t) < 3 || sees(partOf(w), partOf(t)) || w.kind === 'code' && layout.direct.has(t.name)) continue;
    if (bankOf(partOf(t)).base !== 0xC000) throw Error(`${w.name} cannot call ${t.name}: it is not at C000`);
    (layout.back && partOf(t) === 3 && !partOf(w) && !layout.keepsA.has(t.name) && !fromBanks.has(w) ? short : back).add(t);
  }
}
const store = a => [0x8D, a & 255, a >> 8], fetch = a => [0xAD, a & 255, a >> 8];
// writes the way in and gives the place in it where the word's address comes later, if it needs that
function wayIn(w, place) {
  const { mapper, spare } = layout, { n, call, doors } = bankOf(place), to = [...store(mapper), ...store(0x5116)], a = layout.keepsA.has(w.name);
  goTo(0); w.far = org(); cell(5);
  if (call) {
    const door = doors.get(w.name); if (door === undefined) throw Error(`no door in bank ${n} for ${w.name}`);
    b(0xA9, n | 128, 0xA0, door - 1 & 255, 0x4C); cell(xtOf(dict.get(call)) + 2); return 0;
  }
  if (short.has(w) && !back.has(w)) { b(0x20); cell(xtOf(dict.get(layout.back)) + 2); b(0x4C); cell(0); return 6; }
  if (a) b(...store(spare));
  b(...fetch(mapper), 0x48, 0xA9, n | 128, ...to); if (a) b(...fetch(spare));
  b(0x20); cell(0); if (a) b(...store(spare));
  b(0x68, ...to); if (a) b(...fetch(spare));
  b(0x60); return a ? 21 : 15;
}
const xtOf = w => w.kind === 'op' ? w.value : ((!sees(now, partOf(w)) && w.far) || w.xt) ?? imported(w) ?? (() => { throw Error('used before it is there: ' + w.name); })();

const slot = n => {                                    // the VM's code of an opcode, without its jmp next
  const from = (vm[0xC0 + n] | vm[0xE0 + n] << 8) - VM;
  let end = from;
  while (!(vm[end] === 0x4C && vm[end + 1] === 0x7C && vm[end + 2] === 0xF0)) if (++end - from > 64) throw Error('no jmp next in opcode ' + n);
  return vm.subarray(from, end);
};
const { '@': FETCH, '!': STORE, 'C@': CFETCH, 'C!': CSTORE, '+': PLUS, '-': MINUS, '=': EQUAL, EXECUTE, AND } = opcode;
// A constant and the opcode after it, as one piece (forth-os's #PIECE)
const pair = (n, op) => {
  const l = n & 255, h = n >> 8, l1 = n + 1 & 255, h1 = n + 1 >> 8 & 255;
  switch (op) {
    case FETCH: b(0xCA, 0xCA, 0xAD, l, h, 0x95, 0, 0xAD, l1, h1, 0x95, 1); break;          // dex dex; lda n; sta 0,x; lda n+1; sta 1,x
    case STORE: b(0xB5, 0, 0x8D, l, h, 0xB5, 1, 0x8D, l1, h1, 0xE8, 0xE8); break;          // lda 0,x; sta n; lda 1,x; sta n+1; inx inx
    case CFETCH: b(0xCA, 0xCA, 0xAD, l, h, 0x95, 0, 0xA9, 0, 0x95, 1); break;              // .. lda #0; sta 1,x
    case CSTORE: b(0xB5, 0, 0x8D, l, h, 0xE8, 0xE8); break;
    case PLUS: b(0x18, 0xB5, 0, 0x69, l, 0x95, 0, 0xB5, 1, 0x69, h, 0x95, 1); break;       // clc; lda 0,x; adc #; sta 0,x ..
    case MINUS: b(0x38, 0xB5, 0, 0xE9, l, 0x95, 0, 0xB5, 1, 0xE9, h, 0x95, 1); break;
    case AND: b(0xB5, 0, 0x29, l, 0x95, 0, 0xB5, 1, 0x29, h, 0x95, 1); break;
    case EQUAL: b(0xA0, 0, 0xB5, 0, 0xC9, l, 0xD0, 7, 0xB5, 1, 0xC9, h, 0xD0, 1, 0x88, 0x94, 0, 0x94, 1); break; // as the VM's =
    default: return false;
  }
  return true;
};
function colonCode(w) {
  const labels = new Map(), fix = [], texts = [];
  let jsr = -1;
  for (let i = 0; i < w.steps.length; i++) {
    const s = w.steps[i], n = w.steps[i + 1];
    if (s.t === 'label') { labels.set(s.l, org()); jsr = -1; }
    else if (s.t === 'exit') { if (jsr >= 0 && jsr === here - 3) { img[jsr] = 0x4C; jsr = -1; } else b(0x60); }   // the last call: jmp
    else if (s.t === 'br') { b(0x4C); fix.push([org(), s.l]); cell(0); }
    else if (s.t === '0br') { b(0xE8, 0xE8, 0xB5, 0xFE, 0x15, 0xFF, 0xD0, 3, 0x4C); fix.push([org(), s.l]); cell(0); }
    else if (s.t === 'call') { jsr = here; b(0x20); cell(s.w === w ? w.xt + 2 : xtOf(s.w) + 2); }
    else if (s.t === 'op') { if (s.n === EXECUTE) { jsr = here; b(0x20); cell(RUN); } else b(...slot(s.n)); }
    else {
      let v = s.v;
      if (typeof v === 'number') { if (n.t === 'op' && pair(v, n.n)) { i++; continue; } } else if (v.kind) v = xtOf(v);
      b(0xCA, 0xCA, 0xA9);                             // dex dex; lda #; sta 0,x; lda #; sta 1,x
      if (v.text !== undefined) { texts.push([here, v.text]); v = 0; }
      b(v, 0x95, 0, 0xA9, v >> 8, 0x95, 1);
    }
  }
  for (const [a, l] of fix) cellAt(a, labels.get(l));
  for (const [a, text] of texts) { img[a] = org(); img[a + 4] = org() >> 8; b(...Buffer.from(text, 'latin1')); }
}
const marked = w => !fewMarks || w.byNumber;            // has the two bytes before its code
const lookup = n => { const w = dict.get(n); return w?.kind === 'const' ? w.value : (w?.kind === 'code' || w?.kind === 'colon') ? (places.has(n) && !w.xt ? places.get(n) + (marked(w) ? 2 : 0) : xtOf(w) + 2) : undefined; };
// A threaded word: a way in for machine code, then the list. Its address in other lists is w.list
function threadedCode(w) {
  const labels = new Map(), fix = [], texts = [];
  if (w.native) { const at = here; b(0xCA, 0xCA, 0xA9, 0, 0x95, 0, 0xA9, 0, 0x95, 1, 0x4C); cell(RUN); img[at + 3] = org(); img[at + 7] = org() >> 8; }
  w.list = org(); w.part = now;
  const to = l => { fix.push([org(), l]); cell(0); }, of = x => x.list !== undefined && x.part === now ? x.list : xtOf(x);   // a list in another bank is called through its door
  for (const s of w.steps) {
    if (s.t === 'label') labels.set(s.l, org());
    else if (s.t === 'exit') cell(opcode.EXIT);
    else if (s.t === 'br') { cell(opcode.BRANCH); to(s.l); }
    else if (s.t === '0br') { cell(opcode['0BRANCH']); to(s.l); }
    else if (s.t === 'op') cell(s.n);
    else if (s.t === 'call') { cell(direct && s.w !== w && s.w.list === undefined && xtOf(s.w) >= 0x80FE ? xtOf(s.w) + 2 & 0x7FFF : of(s.w)); if (s.given) b(...s.given, ...s.given.length & 1 ? [0] : []); }
    else { cell(opcode.LIT); if (s.v.text !== undefined) texts.push([org(), s.v.text]); cell(typeof s.v === 'number' ? s.v : s.v.kind ? of(s.v) : 0); }
  }
  for (const [a, l] of fix) cellAt(a, labels.get(l));
  for (const [a, text] of texts) { cellAt(a, org()); b(...Buffer.from(text, 'latin1')); }
}
const isThreaded = w => w.kind === 'colon' && (w.asList || threaded.includes(w.source));
const lists = words.some(isThreaded);
for (const w of words) if (w.asList) w.native = true;   // its callers may be in another bank
if (main) main.native = true;
// Machine code calls it if a word that is not threaded does, or if it is a root
if (lists) for (const w of words) for (const s of w.steps ?? []) { const x = s.w ?? s.v; if (!isThreaded(w) && x?.kind) x.native = true; }
if (lists) for (const w of words) if (w.kind === 'code' && w.body) for (const n of names(w)) if (dict.get(n)) dict.get(n).native = true;
if (fewMarks) for (const w of words) if (isThreaded(w)) { w.byNumber = true; for (const s of w.steps) { const x = s.w ?? s.v; if (x?.kind) x.byNumber = true; } }
const placed = {};
let interpreter = 0;
for (const w of words) {
  if (overlay?.select && w.name !== overlay.select) continue;
  if (overlay?.roots && !used.has(w) && w.kind !== 'op' && w.kind !== 'const') continue;
  if (!overlay && release && (!used.has(w) || w.kind === 'op' || w.kind === 'const')) continue;
  if (w.hidden && w.kind === 'const') continue;
  const far = bank.includes(w.source), place = partOf(w);
  let later = 6;
  if (layout) { if (back.has(w) || short.has(w)) later = wayIn(w, place); }
  else if (far && w.kind !== 'const' && !w.hidden) {
    const home = xtOf(dict.get('HOME')) + 2;
    goTo(0); w.far = org(); cell(5); b(0x20); cell(home); b(0x4C); cell(0);   // jsr HOME; jmp word
  }
  goTo(overlay ? 3 : layout?.low.has(w.name) ? 0 : high.includes(w.source) ? 1 : top.includes(w.source) || layout?.top.has(w.name) ? 2 : place);
  const resume = here, spot = places.get(w.name);
  if (spot) { here = spot - ORG; spotEnd = img.length; }
  const from = here;
  let xtAt;
  if (!release && !w.hidden && (!overlay || overlay.headers && (!overlay.roots || w.kind === "op" || w.immediate || overlay.roots.includes(w.name)))) {
    const entry = org();
    cell(link); xtAt = org(); cell(0); b(w.name.length | (w.immediate ? 128 : 0), ...Buffer.from(w.name, 'latin1'));
    link = entry;
  }
  w.xt = w.kind === 'op' ? w.value : org();
  if (w.kind === 'const') { cell(1); cell(w.value); cell(0); }
  else if (w.kind !== 'op') {
    if (marked(w)) cell(5); else w.xt -= 2;
    if (w.kind === 'code') b(...assemble(`${w.file} ${w.name}`, w.body, org(), lookup)); else if (isThreaded(w)) threadedCode(w); else colonCode(w);
  }
  if (w.far && later) img.writeUInt16LE(w.xt + 2, w.far - ORG + later);
  if (xtAt) cellAt(xtAt, w.far ?? w.xt);
  w.size = here - from - (xtAt ? 5 + w.name.length : 0) - 2;
  if (spot) {
    for (const [n, x] of Object.entries(placed)) if (spot < x.at + x.bytes.length / 2 && org() > x.at) throw Error(`${w.name} lies over ${n}`);
    placed[w.name] = { at: spot, bytes: img.subarray(from, here).toString('hex') };
    here = resume; spotEnd = undefined;
  }
  if (!used.has(w)) interpreter += here - from;
}

goTo(0);
// The header is the first 16 system variables, as COLD copies it to SYS
const err = dict.get('ON-ERROR') ?? dict.get('HANG');
[ram, main?.xt ?? 0, DICT, link, 0, 0, 3, 8, 0, 0, 10, release || !err ? 0 : xtOf(err)].forEach((n, i) => cellAt(ORG + 2 * i, n));
fs.writeFileSync(outFile, img.subarray(0, here));
if (places.size) fs.writeFileSync(outFile.replace(/\.img$/, '.placed'), JSON.stringify(placed));
fs.writeFileSync(outFile.replace(/\.img$/, '.high'), img.subarray(HIGH, part[2].at > TOP ? part[2].at : part[1].at));

const bankFile = outFile.replace(/\.img$/, '.bank');
if (part[3].at > 0x4000 || overlay) fs.writeFileSync(bankFile, img.subarray(overlay ? overlay.origin - ORG : 0x4000, part[3].at)); else fs.rmSync(bankFile, { force: true });
layout?.banks.forEach((x, i) => fs.writeFileSync(bankFile + (i ? i + 1 : ''), img.subarray(0x4000 * (i + 1) + x.from, part[3 + i].at)));

// name=address for tests, and labels for MesenCE's debugger (.mlb, see EMULATOR.md)
const stem = outFile.replace(/\.img$/, ''), hex = n => n.toString(16).toUpperCase().padStart(4, '0');
const code = words.filter(w => (w.kind === 'colon' || w.kind === 'code') && w.xt), vars = words.filter(w => w.isVar);
fs.writeFileSync(stem + '.sym', [...code.map(w => hex(w.xt + 2) + ' ' + w.name), ...words.filter(w => w.kind === 'const').map(w => hex(w.value) + ' ' + w.name)].join('\n') + '\n');
if (overlay) {
  fs.writeFileSync(stem + '.sizes', JSON.stringify(Object.fromEntries(code.map(w => [w.name, w.size]))));
  fs.writeFileSync(stem + '.refs', JSON.stringify([...references]));
}
if (layout) {
  fs.writeFileSync(stem + '.parts', code.map(w => `${partOf(w)} ${hex(w.xt + 2)} ${w.name}`).join('\n'));       // for a profile: which bank
  fs.writeFileSync(stem + '.ways', code.filter(w => w.far).map(w => `${hex(w.far + 2)} ${w.name}`).join('\n'));
  fs.writeFileSync(stem + '.sizes', JSON.stringify(Object.fromEntries(code.map(w => [w.name, w.size]))));
}
const seen = new Set();
const label = n => { let l = n.replace(/\W/g, c => '_' + c.charCodeAt(0).toString(16)); if (/^\d/.test(l)) l = '_' + l; while (seen.has(l)) l += '_'; seen.add(l); return l; };
fs.writeFileSync(stem + '.mlb', [...code.map(w => `NesPrgRom:${hex(w.xt + 2 - (layout && partOf(w) >= 3 ? bankOf(partOf(w)).base - bankOf(partOf(w)).n * 0x2000 : w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))}:${label(w.name)}:${w.name}`), ...vars.map(w => `NesInternalRam:${hex(w.value)}:${label(w.name)}:${w.name}`)].join('\n') + '\n');
console.log(`${outFile}: ${here} of ${SIZE} bytes${part[1].at > HIGH ? ` and ${part[1].at - HIGH} at E000` : ''}${part[2].at > TOP ? `, ${part[2].at - TOP} after the VM of ${part[2].end - TOP}` : ''}${part[3].at > 0x4000 ? `, ${part[3].at - 0x4000} in bank 30` : ''}, ${release ? used.size + ' words, no headers' : words.length + ' words, ' + interpreter + ' bytes only for development'}; variables to ${hex(ram)}`);
if (layout) {
  const at8000 = w => partOf(w) === 0 && w.xt >= 0xA000 && w.xt < 0xC000, half = p => p >= 3 && bankOf(p).base === 0xA000, interrupts = new Set();
  for (const w of [...vectors, ...[...layout.interrupt].map(n => dict.get(n) ?? (() => { throw Error('no ' + n); })())]) mark(w, interrupts);
  for (const w of code) if ([...layout.interruptFiles].some(f => w.source.endsWith(f))) interrupts.add(w);
  layout.banks.forEach((x, i) => {
    if (!half(i + 3)) return;
    const there = new Set(); for (const n of x.doors.keys()) mark(dict.get(n), there);
    for (const w of there) if (w.kind !== 'const' && (at8000(w) || partOf(w) >= 3 && !sees(i + 3, partOf(w)))) throw Error(`bank ${x.n} at A000 cannot use ${w.name}`);
  });
  for (const w of interrupts) if (at8000(w) || half(partOf(w))) throw Error(`the interrupt cannot use ${w.name}: another bank may be at A000`);
  for (const n of layout.stays) if (at8000(dict.get(n))) throw Error(n + ' must run while another bank is at A000');
  fs.writeFileSync(stem + '.interrupts', JSON.stringify({ words: [...interrupts].map(w => w.name), highEnd: ORG + part[1].at }));
  console.log(`${code.filter(w => w.far).length} words are called from other banks`);
}
