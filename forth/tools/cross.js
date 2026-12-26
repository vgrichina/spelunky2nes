#!/usr/bin/env node
// Compiles Forth files on the Mac to 6502 code in ROM at 8000:
//   cross.js [--release] [--high file.fth] [--top file.fth] [--bank file.fth] vm.hex vm.bin out.img a.fth b.fth ...
// --high, once or more: those files' words go to the 4 KB at E000 below the VM, in out.high
// --top: those files' words go behind the VM, up to the vectors, also in out.high
// --bank: those files' words and headers go to a bank of their own at C000, in out.bank, which nes.js
//   puts at bank 30. Each named word also gets 8 bytes at 8000 that map that bank and jump to it, so any
//   word can call it. A word that does EXECUTE there, or looks names up, needs HOME after it (core.fth)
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
while (args[0]?.startsWith('--')) {
  const a = args.shift();
  if (a === '--release') release = true;
  else if (a === '--overlay') overlay = JSON.parse(fs.readFileSync(args.shift(), 'utf8'));
  else if (a === '--high') high.push(args.shift());
  else if (a === '--top') top.push(args.shift());
  else if (a === '--bank') bank.push(args.shift());
  else throw Error('unknown option ' + a);
}
const [vmHex, vmFile, outFile, ...files] = args;
const vm = fs.readFileSync(vmFile), VM = 0xF000;
const at = /^.*# ([0-9A-F]{4})  run:/m.exec(fs.readFileSync(vmHex, 'latin1'));   // VM's EXECUTE for machine code
const RUN = parseInt(at[1], 16);
const ORG = 0x8000, SIZE = 0x4000, DICT = overlay?.dictionary ?? 0x7AA0;      // 8000..BFFF; the prompt's words go to PRG-RAM
let ram = overlay?.ram ?? 0x320;                                       // variables: console RAM, up to 05FF
const RAM_END = overlay?.ramEnd ?? 0x600;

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
const constant = (name, value, isVar) => add({ kind: 'const', name, value: value & 0xFFFF, isVar });

for (const file of files) {
  source = file; hidden = false;
  const lines = fs.readFileSync(file, 'latin1').split('\n');
  let row = 0, rest = '';
  const fail = s => { throw Error(`${file}:${row}: ${s}`); };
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
    if (!/^-?[0-9A-Fa-f]+$/.test(t)) return;
    const digits = t.replace('-', '');
    if (base === 10 && /[A-Fa-f]/.test(digits)) return;
    return (t[0] === '-' ? -1 : 1) * parseInt(digits, base);
  };
  const find = t => dict.get(t) ?? dict.get(t.toUpperCase());

  const colon = () => {
    const name = next(), steps = [], ctl = [];
    let labels = 0;
    const w = { kind: 'colon', name, steps };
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
      const x = find(t);
      if (x) { call(x); continue; }
      const n = number(t);
      if (n === undefined) fail(`undefined word: ${t} in ${name}`);
      lit(n & 0xFFFF);
    }
    if (ctl.length) fail('unbalanced control flow in ' + name);
    steps.push({ t: 'exit' });
    latest = add(w);
  };

  for (let t; (t = word()) !== null;) {
    if (t === ':') colon();
    else if (t === 'CODE') {
      const name = next(), body = [];
      while (row < lines.length && lines[row].trim() !== 'END-CODE') body.push([lines[row], ++row]);
      if (row >= lines.length) fail('no END-CODE'); row++;
      rest = '';
      latest = add({ kind: 'code', name, body, file });
    } else if (t === 'OPCODES') for (let n = 0; (t = word()) !== 'END-OPCODES'; n++) { opcode[t] = n; add({ kind: 'op', name: t, value: n }); }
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
    if (ram > RAM_END) fail('variables over 05FF');
  }
}
if (stack.length) throw Error('numbers left over');

// --- what is needed ---
const main = dict.get(overlay?.entry ?? 'MAIN');
if (!main && !overlay) throw Error('no MAIN');
const vectors = ['NMI', 'IRQ'].map(n => dict.get(n));
const names = w => w.body.flatMap(([s]) => s.replace(/(^|\s)\\(\s.*)?$/, '').match(/[A-Za-z_]\w*\??/g) ?? []);
const used = new Set();
const mark = (w, result = used) => {
  if (!w || result.has(w)) return;
  result.add(w);
  if (w.kind === 'colon') for (const s of w.steps) mark(s.w ?? (s.v?.kind && s.v), result);
  if (w.kind === 'code' && w.body) for (const n of names(w)) {
    if (dict.get(n)?.kind === 'code' || overlay && dict.get(n)?.kind === 'colon') mark(dict.get(n), result);
  }
};
[main, ...vectors].forEach(w => mark(w));
if (overlay?.roots) for (const w of words) if (overlay.roots.includes(w.name) || w.immediate) mark(w);


// --- writing ---
const img = Buffer.alloc(0x8000);                      // 8000..FFFF, though only two parts are ours
const HIGH = 0xE000 - ORG, TOP = VM - ORG + vm.length;  // and after the VM, to the vectors
const part = [{ at: 32, end: SIZE, name: '16 KB at 8000' }, { at: HIGH, end: HIGH + 0x1000, name: '4 KB at E000' }, { at: TOP, end: 0xFFFA - ORG, name: 'the rest of the bank after the VM' }, { at: 0x4000, end: 0x6000, name: '8 KB at C000' }];
if (overlay) {
  part[3].at = overlay.origin - ORG;
  part[3].end = overlay.end - ORG;
}
let here = 32, link = 0, now = 0;                      // the header is 32 bytes
const goTo = n => { part[now].at = here; now = n; here = part[n].at; };
const org = () => ORG + here;
const b = (...bytes) => { for (const n of bytes) { if (here >= part[now].end) throw Error('over ' + part[now].name); img[here++] = n & 255; } };
const cell = n => b(n, n >> 8);
const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);
const imported = w => {
  const binding = imports.get(w.name);
  if (binding?.kind === 'code') { references.add(w.name); return binding.native; }
};
const xtOf = w => w.kind === 'op' ? w.value : ((now !== 3 && w.far) || w.xt) ?? imported(w) ?? (() => { throw Error('used before it is there: ' + w.name); })();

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
const lookup = n => { const w = dict.get(n); return w?.kind === 'const' ? w.value : (w?.kind === 'code' || overlay && w?.kind === 'colon') ? xtOf(w) + 2 : undefined; };
let interpreter = 0;
for (const w of words) {
  if (overlay?.select && w.name !== overlay.select) continue;
  if (overlay?.roots && !used.has(w) && w.kind !== 'op' && w.kind !== 'const') continue;
  if (!overlay && release && (!used.has(w) || w.kind === 'op' || w.kind === 'const')) continue;
  if (w.hidden && w.kind === 'const') continue;
  const far = bank.includes(w.source);
  if (far && w.kind !== 'const' && !w.hidden) {
    const home = xtOf(dict.get('HOME')) + 2;
    goTo(0); w.far = org(); cell(5); b(0x20); cell(home); b(0x4C); cell(0);   // jsr HOME; jmp word
  }
  goTo(overlay ? 3 : high.includes(w.source) ? 1 : top.includes(w.source) ? 2 : far ? 3 : 0);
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
    cell(5);
    if (w.kind === 'code') b(...assemble(`${w.file} ${w.name}`, w.body, org(), lookup)); else colonCode(w);
  }
  if (w.far) cellAt(w.far + 6, w.xt + 2);
  if (xtAt) cellAt(xtAt, w.far ?? w.xt);
  w.size = here - from - (xtAt ? 5 + w.name.length : 0) - 2;
  if (!used.has(w)) interpreter += here - from;
}

goTo(0);
// The header is the first 16 system variables, as COLD copies it to SYS
const err = dict.get('ON-ERROR') ?? dict.get('HANG');
[ram, main?.xt ?? 0, DICT, link, 0, 0, 3, 8, 0, 0, 10, release || !err ? 0 : xtOf(err)].forEach((n, i) => cellAt(ORG + 2 * i, n));
fs.writeFileSync(outFile, img.subarray(0, here));
fs.writeFileSync(outFile.replace(/\.img$/, '.high'), img.subarray(HIGH, part[2].at > TOP ? part[2].at : part[1].at));

const bankFile = outFile.replace(/\.img$/, '.bank');
if (part[3].at > 0x4000 || overlay) fs.writeFileSync(bankFile, img.subarray(overlay ? overlay.origin - ORG : 0x4000, part[3].at)); else fs.rmSync(bankFile, { force: true });

// name=address for tests, and labels for MesenCE's debugger (.mlb, see EMULATOR.md)
const stem = outFile.replace(/\.img$/, ''), hex = n => n.toString(16).toUpperCase().padStart(4, '0');
const code = words.filter(w => (w.kind === 'colon' || w.kind === 'code') && w.xt), vars = words.filter(w => w.isVar);
fs.writeFileSync(stem + '.sym', [...code.map(w => hex(w.xt + 2) + ' ' + w.name), ...words.filter(w => w.kind === 'const').map(w => hex(w.value) + ' ' + w.name)].join('\n') + '\n');
if (overlay) {
  fs.writeFileSync(stem + '.sizes', JSON.stringify(Object.fromEntries(code.map(w => [w.name, w.size]))));
  fs.writeFileSync(stem + '.refs', JSON.stringify([...references]));
}
const seen = new Set();
const label = n => { let l = n.replace(/\W/g, c => '_' + c.charCodeAt(0).toString(16)); if (/^\d/.test(l)) l = '_' + l; while (seen.has(l)) l += '_'; seen.add(l); return l; };
fs.writeFileSync(stem + '.mlb', [...code.map(w => `NesPrgRom:${hex(w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))}:${label(w.name)}:${w.name}`), ...vars.map(w => `NesInternalRam:${hex(w.value)}:${label(w.name)}:${w.name}`)].join('\n') + '\n');
console.log(`${outFile}: ${here} of ${SIZE} bytes${part[1].at > HIGH ? ` and ${part[1].at - HIGH} at E000` : ''}${part[2].at > TOP ? `, ${part[2].at - TOP} after the VM of ${part[2].end - TOP}` : ''}${part[3].at > 0x4000 ? `, ${part[3].at - 0x4000} in bank 30` : ''}, ${release ? used.size + ' words, no headers' : words.length + ' words, ' + interpreter + ' bytes only for development'}; variables to ${hex(ram)}`);
