'use strict';
// Forth to 6502 and to the Game Boy's processor from one source. Words are pasted into their callers and the data stack
// exists only while compiling: an entry is a tree (a number, a field, a sum ..) and code is written where a value is used.
// The language is forth/DIALECT.md: 16-bit cells and true is -1, as in the VM. Where only a byte of a value matters, only that
// byte is worked out. Inside, C+ C- CAND COR CXOR C= CU< are the operations on bytes, && and || those on truth values. compile(source, word, 'nes' | 'gbc') gives { lines, text, fields }.
// A last argument { better: false } leaves out the later improvements, to compare: numbers on the right of a comparison, carries
// into a high byte by a branch, results that stay in the accumulator after THEN, dead code, and the Game Boy's spare registers in HRAM. { end: 'jmp X' } goes on at X instead of returning; { temps: [..] } names the
// NES bytes for unfinished values. { open: true }: the word may take values and leave some, in Q0 Q1, Q2 Q3 .., the deepest first; the result
// says how many, { args, results }.
const isC = l => l.k === 'c', C = v => ({ k: 'c', v: v & 255 }), key = l => l.k + ':' + (l.k === 'c' ? l.v : l.name);
const num = v => ({ leaf: [C(v), C(v >> 8)], n: v & 0xFFFF });
const BIN = { 'C+': 'add', 'C-': 'sub', CAND: 'and', COR: 'or', CXOR: 'xor' }, WBIN = { '+': ['add', 'adc'], '-': ['sub', 'sbc'], AND: ['and', 'and'], OR: ['or', 'or'], XOR: ['xor', 'xor'] };
const BYTES = { '+': 'C+', '-': 'C-', AND: 'CAND', OR: 'COR', XOR: 'CXOR' }, FLAGS = new Set(['ask', 'inline', '0=', '0<', 'neg', 'C=', 'CU<', '=', 'U<']);
const CALC = { '+': (a, b) => a + b, '-': (a, b) => a - b, AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b };
const SHORT = { '0<>': '0= 0=', '1+': '1 +', '1-': '1 -', NEGATE: '0 SWAP -', INVERT: '65535 XOR', NIP: 'SWAP DROP', '2DROP': 'DROP DROP', '2DUP': 'OVER OVER' };   // as in lang.fth
const COMMUTES = new Set(['add', 'and', 'or', 'xor']);

function parse(source) {
  const inline = new Map();
  source = source.replace(/^INLINE (\S+) (\S*)-(\S*).*\nNES: (.*)\nGBC: (.*)$/gm, (_, name, args, res, nes, gbc) => { inline.set(name, { args, res, nes: nes.split('|').map(s => s.trim()), gbc: gbc.split('|').map(s => s.trim()) }); return ''; });
  const tokens = source.split('\n').flatMap(l => l.replace(/(^|\s)\\(\s.*)?$/, '').replace(/(^|\s)\(\s[^)]*\)/g, ' ').trim().split(/\s+/).filter(Boolean));
  const words = new Map(), names = new Map(), fields = [], called = new Set(), answers = new Set(); let at = 0, base = 10, again = 0;
  const number = t => { const m = /^(-?)(\$?)([0-9A-Fa-f]+)$/.exec(t), b = m?.[2] ? 16 : base; return m && (b === 16 || !/[A-F]/i.test(m[3])) ? (m[1] ? -1 : 1) * parseInt(m[3], b) & 65535 : undefined; };
  // As everywhere in Forth, a word keeps what a name meant when it was defined: a later file may declare the name with another size
  const declare = (name, ref) => {
    const old = names.get(name)?.ref;
    if (old && old.length !== ref.length) {
      const kept = name + "'" + ++again; names.set(kept, { ref: old });
      for (const w of words.values()) { const body = w.body ?? w; body.forEach((x, i) => { if (x === name) body[i] = kept; }); }
    }
    names.set(name, { ref });
  };
  for (let t; (t = tokens[at++]) !== undefined;) {
    if (t === ':') { const name = tokens[at++], body = []; while ((t = tokens[at++]) !== ';') { if (t === undefined) throw Error('no ; in ' + name); { const n = names.has(t) || words.has(t) ? undefined : number(t); if (SHORT[t]) body.push(...SHORT[t].split(' ')); else body.push(n === undefined ? t : '' + n); } } words.set(name, body); }
    else if (t === 'HEX' || t === 'DECIMAL') base = t === 'HEX' ? 16 : 10;
    else if (/^([BW](FIELD|VAR)|RFIELD|VARIABLE)$/.test(t)) {
      const name = tokens[at++], k = t === 'RFIELD' ? 'r' : t.endsWith('FIELD') ? 'f' : 'v', leaf = /^[BR]/.test(t) ? [{ k, name }] : [{ k, name: name + '_L' }, { k, name: name + '_H' }];
      words.delete(name); if (inline.has(name) || SHORT[name] || /^(MIN|MAX|DUP|DROP|SWAP|OVER|AND|OR|XOR)$/.test(name)) throw Error(name + ' is a word already');
      declare(name, leaf); if (k === 'f') fields.push(...leaf.map(l => l.name));
    } else if (t === 'PRIM') { const name = tokens[at++], sig = tokens[at++]; names.set(name, { prim: name, args: sig.split('-')[0], out: sig.split('-')[1] }); }   // PRIM SOLID? WW-B
    else if (t === 'PAIR') { const name = tokens[at++]; declare(name, [tokens[at++], tokens[at++]].flatMap(n => names.get(n)?.ref ?? (() => { throw Error('PAIR of an unknown ' + n); })())); }   // two bytes as a word
    else if (t === 'CALLED') called.add(tokens[at++]);
    else if (t === 'CALLED?') { called.add(tokens[at]); answers.add(tokens[at++]); }   // it leaves one truth value
    else throw Error('unexpected ' + t);
  }
  return { words, names, fields, inline, called, answers };
}

// A small number that IF leaves for THEN takes one byte; if the ELSE side then leaves a word, all is compiled again with that one wide.
function compile(source, entry, target, how = {}) {
  if (target === 'gbc') source = source.replace(/\bRFIELD\b/g, 'BFIELD');
  if (how.open && how.args === undefined) for (let args = 0; ; args++) try { return compile(source, entry, target, { ...how, args }); } catch (e) { if (!/^stack empty/.test(e.message) || args === 4) throw e; }
  for (const wideAt = new Set(); ;) try { return translate(source, entry, target, how, wideAt); } catch (e) { if (e.wideAt === undefined || wideAt.has(e.wideAt)) throw e; wideAt.add(e.wideAt); }
}
function translate(source, entry, target, { better = true, end = null, temps: bytesFor = null, open = false, args: given = 0 }, wideAt) {
  const { words, names, fields, inline, called, answers } = parse(source), out = [], marks = new Map();
  const subs = new Map(); let elses = 0, stack = [], temps = 0, labels = 0, live = true, L = null, A = new Set(), zero = null, flags = false;
  const isT = l => l && (l.k === 't' || l.k === 's');
  const gb = target === 'gbc', fail = s => { throw Error(s); };
  let Y = false;                                                         // NES: Y holds AREC, the number of the creature's record, for its RFIELDs
  const emit = (text, leaf, rw) => {
    zero = null;
    if (leaf?.k === 'r') { if (/^(ldy|inc|dec)/.test(text)) fail('no ' + text + ' with an RFIELD'); if (!Y) out.push({ text: 'ldy @', leaf: { k: 'v', name: 'AREC' }, rw: 'r' }); Y = true; } else if (/^(jsr|ldy)|:$/.test(text)) Y = false;
    out.push({ text, leaf, rw });
  };
  const temp = () => ({ k: 't', name: ++temps }), label = () => 'L' + ++labels;

  // --- the two processors: load, operate, store on one byte; A is what the accumulator holds ---
  const setL = leaf => {
    const n = fields.indexOf(leaf.name); if (L === n) return;
    if (L !== null && Math.abs(L - n) === 1) { emit(L < n ? 'inc l' : 'dec l'); flags = false; } else emit(`ld l,${n}`);
    L = n;
  };
  const ld = (leaf, carry) => {                                          // carry: it is needed after this
    if (A.has(key(leaf))) return;
    if (!gb) { emit('lda @', leaf, 'r'); flags = true; }
    else {
      flags = false;
      if (leaf.k === 'f') { setL(leaf); emit('ld a,[hl]'); } else if (leaf.k === 'c' && !leaf.v && !carry) { emit('xor a'); flags = true; }
      else emit(leaf.k === 'v' || leaf.k === 's' ? 'ldh a,[@]' : 'ld a,@', leaf, 'r');
    }
    A = new Set([key(leaf)]);
  };
  // On the Game Boy a variable cannot be the second operand: it goes to a register first. Before A is in use.
  const prep = leaf => { if (!gb || leaf.k !== 'v' && leaf.k !== 's') return leaf; const t = temp(); ld(leaf); st(t); return t; };
  const NES = { add: ['clc', 'adc'], adc: ['adc'], sub: ['sec', 'sbc'], sbc: ['sbc'], and: ['and'], or: ['ora'], xor: ['eor'], cmp: ['cmp'] };
  const GB = { add: 'add a,', adc: 'adc a,', sub: 'sub ', sbc: 'sbc a,', and: 'and ', or: 'or ', xor: 'xor ', cmp: 'cp ' };
  const op = (o, leaf) => {
    if (gb) { if (leaf.k === 'f') { setL(leaf); emit(GB[o] + '[hl]'); } else emit(GB[o] + '@', leaf, 'r'); }
    else NES[o].forEach((s, i, all) => i === all.length - 1 ? emit(s + ' @', leaf, 'r') : emit(s));
    if (o !== 'cmp') { A = new Set(); flags = true; } else flags = false;
  };
  const st = leaf => {
    if (gb) { if (leaf.k === 'f') { setL(leaf); emit('ld [hl],a'); } else emit(leaf.k === 't' ? 'ld @,a' : 'ldh [@],a', leaf, 'w'); } else { emit('sta @', leaf, 'w'); if (leaf.k === 'r') flags = false; }
    A.add(key(leaf));
  };
  const put = (leaf, v) => {                                             // a number into a byte
    if (gb && leaf.k === 'f' && !A.has('c:' + v)) { setL(leaf); emit('ld [hl],' + v); A.delete(key(leaf)); return; }
    if (gb && leaf.k === 't') { emit('ld @,' + v, leaf, 'w'); A.delete(key(leaf)); return; }
    ld(C(v)); st(leaf);
  };
  const step = (leaf, up) => {                                           // one more or one less in memory
    A.delete(key(leaf));
    if (gb) { setL(leaf); emit(up ? 'inc [hl]' : 'dec [hl]'); } else emit(up ? 'inc @' : 'dec @', leaf, 'rw');
    flags = false; zero = key(leaf);
  };
  const jump = (cond, to) => {                                           // null, 'z', 'nz', 'lt', 'ge', 'neg', 'pos' (these two from A)
    if (gb && (cond === 'neg' || cond === 'pos')) { emit('bit 7,a'); flags = false; cond = cond === 'neg' ? 'nz' : 'z'; }
    const seen = marks.get(to), now = { A: new Set(A), L };
    if (!seen) marks.set(to, now); else { seen.A = new Set([...seen.A].filter(x => A.has(x))); if (seen.L !== L) seen.L = null; }
    const z = zero;
    emit(gb ? (cond ? `jr ${{ z: 'z', nz: 'nz', lt: 'c', ge: 'nc' }[cond]},${to}` : 'jr ' + to) : ({ z: 'beq ', nz: 'bne ', lt: 'bcc ', ge: 'bcs ', neg: 'bmi ', pos: 'bpl ' }[cond] ?? 'jmp ') + to);
    zero = z; if (!cond) live = false;
  };
  const place = to => {
    const m = marks.get(to);
    if (!m) return;                                                      // nothing jumps here
    A = live ? new Set([...A].filter(x => m.A.has(x))) : m.A; if (!live) L = m.L; else if (L !== m.L) L = null;
    live = true; flags = false; emit(to + ':');
  };
  const loop = to => { A = new Set(); L = null; flags = false; marks.set(to, { A, L }); emit(to + ':'); };

  // --- values ---
  const same = (a, b) => key(a) === key(b), kids = t => t.o === 'ask' ? [] : t.args ?? (t.b ? [t.a, t.b] : [t.a]), reads = (t, k) => t.o === 'ask' ? true : t.leaf ? t.leaf.some(l => key(l) === k) : kids(t).some(x => reads(x, k));
  const isFlag = t => FLAGS.has(t.o) || (t.o === '&&' || t.o === '||') && isFlag(t.a) && isFlag(t.b);   // -1 or 0
  const plain = t => (t.o === '&&' || t.o === '||') && !isFlag(t) ? make(t.o === '&&' ? 'AND' : 'OR', t.a, t.b) : t;   // a flag and a value, as a value
  const most = t => {                                                    // no value of t is larger
    if (t.n !== undefined) return t.n; if (t.leaf) return t.leaf.length > 1 ? 65535 : 255; if (BIN[t.o]) return 255;
    if (!isFlag(t) && (t.o === '&&' || t.o === '||')) return most(plain(t)); if (!WBIN[t.o]) return 65535; const a = most(t.a), b = most(t.b);
    return t.o === '+' ? Math.min(65535, a + b) : t.o === '-' ? (t.a.n >= b ? a : 65535) : t.o === 'AND' ? Math.min(a, b) : 2 ** (32 - Math.clz32(a | b)) - 1;
  };
  const small = t => most(t) < 256;
  const low = t => {                                                     // its low byte
    t = plain(t); if (t.n !== undefined) return num(t.n & 255); if (t.leaf) return t.leaf.length > 1 ? { leaf: [t.leaf[0]] } : t; if (t.o === 'sext') return low(t.a); if (!WBIN[t.o]) return t;
    const a = low(t.a), b = low(t.b), none = t.o === 'AND' ? 255 : 0, as = x => isFlag(x) ? { o: 'CAND', a: x, b: num(255) } : x;   // 255, not -1
    if (b.n === none) return as(a); if (a.n === none && t.o !== '-') return as(b); return a.n !== undefined && b.n !== undefined ? num(CALC[t.o](a.n, b.n) & 255) : { o: BYTES[t.o], a, b };
  };
  const make = (o, a, b) => { a = plain(a); b = plain(b); if (a.n !== undefined && b.n !== undefined) return num(CALC[o](a.n, b.n)); const t = { o, w: true, a, b }; return small(t) ? low(t) : t; };
  const byte = t => t.leaf ? t.leaf[0] : fromByte(t);
  const fromByte = t => { t = plain(t); if (wide(t)) return bytes(t)[0]; const d = temp(); genA(t); st(d); return d; };
  const wide = t => t.o === '&&' || t.o === '||' ? !isFlag(t) && wide(plain(t)) : t.leaf ? t.leaf.length > 1 && t.n === undefined : t.w || false;
  const sum = (t, d) => {                                                // a two-byte operation, a byte at a time
    const [f, g] = WBIN[t.o]; let a = [...bytes(t.a)], b = [...bytes(t.b)];
    if (COMMUTES.has(f) && isC(a[0]) && isC(a[1])) [a, b] = [b, a];
    b = b.map(prep);
    if (better && f === 'add' && same(b[1], d[1]) && isC(a[1]) && !a[1].v) [a, b] = [b, a.map(prep)];
    if (f === 'and' || f === 'or') { [0, 1].forEach(i => isC(b[i]) && b[i].v === (f === 'and' ? 255 : 0) ? copy(a[i], d[i]) : f === 'and' && isC(b[i]) && !b[i].v ? put(d[i], 0) : (ld(a[i]), op(f, b[i]), st(d[i]))); return; }
    if (isC(b[0]) && !b[0].v) { copy(a[0], d[0]); ld(a[1]); op(f, b[1]); st(d[1]); return; }
    ld(a[0]); op(f, b[0]); st(d[0]);
    if (better && (f === 'add' || f === 'sub') && isC(b[1]) && !b[1].v && same(a[1], d[1]) && !isC(a[1]) && (!gb || d[1].k === 'f')) {
      const l = label(); if (gb) setL(d[1]); jump(f === 'add' ? (gb ? 'ge' : 'lt') : (gb ? 'ge' : 'ge'), l); step(d[1], f === 'add'); place(l); return;
    }
    if (f === 'add' && isC(a[1])) [a[1], b[1]] = [b[1], a[1]];
    ld(a[1], true); op(g, b[1]); st(d[1]);
  };
  const copy = (a, d) => { if (same(a, d)) return; if (isC(a)) put(d, a.v); else { ld(a); st(d); } };
  const bytes = t => {
    t = plain(t);
    if (t.leaf) return t.leaf.length > 1 ? t.leaf : [t.leaf[0], C(0)];
    if (t.o === 'sext') {
      const lo = byte(t.a), hi = temp(); ld(lo);
      if (gb) { emit('add a,a'); emit('sbc a,a'); } else { emit('asl a'); emit('lda #0'); emit('adc #255'); emit('eor #255'); }
      A = new Set(); flags = true; st(hi); return [lo, hi];
    }
    if (WBIN[t.o]) { const d = [temp(), temp()]; sum(t, d); return d; }
    const d = fromByte(t); return [d, isFlag(t) ? d : C(0)];
  };
  const invoke = (n, args) => {                                          // a routine in assembly: arguments into P0, P1 .., or A and Y; the Game Boy has L for Y
    args = args.map(x => reads(x, null) ? keep(x) : x); let p = 0, inA = null, inY = null;
    args.forEach((x, i) => { const k = n.args[i]; if (k !== 'W') x = low(x); if (k === 'A') inA = x; else if (k === 'Y') { if (!x.leaf) fail(n.prim + ': Y takes a number or a byte in memory'); inY = prep(x.leaf[0]); } else settle(x, k === 'W' ? [{ k: 'v', name: 'P' + p++ }, { k: 'v', name: 'P' + p++ }] : [{ k: 'v', name: 'P' + p++ }]); });
    if (inA) genA(inA);
    if (inY && !gb) emit('ldy @', inY, 'r'); else if (inY?.k === 'f') { setL(inY); emit('ld l,[hl]'); } else if (inY) emit('ld l,@', inY, 'r');
    emit((gb ? 'call ' : 'jsr ') + n.prim.replace(/\W/g, '_')); A = new Set(); L = null; flags = false;
  };
  const ask = t => { invoke(t.q, t.args); return { T: 'nz', C: gb ? 'lt' : 'ge', N: gb ? 'ge' : 'lt' }[t.q.out]; };   // on the Game Boy lt means carry set, on the NES carry clear
  const paste = (p, args, no) => {                                       // an INLINE word; no: where its F goes when it is false. a and b: as A and B, but of a cell they take the low byte, as C! does
    let first = null; const v = args.map((x, i) => {
      switch (p.args[i].toUpperCase()) { case 'A': first = x; return null; case 'B': return [prep(byte(x))]; case 'W': return bytes(x); case 'N': if (!(x.n > 0 && x.n < 128)) fail('a number from 1 to 127 is needed'); return [C(x.n)]; default: return x.ref; }
    }), t = temp(), own = new Map(), from = new Map(); let last = null;
    v.forEach((x, i) => { if (p.args[i] === 'W' && !(i === 0)) v[i] = x.map(prep); });
    const ready = new Map();                                             // Game Boy: a variable that is the second operand, in a register before A is in use
    if (gb) for (const s of p[target]) { const m = /^(?:add a,|adc a,|sub |sbc a,|and |or |xor |cp )@(\d)([LH]?)$/.exec(s), l = m && v[m[1] - 1]?.[m[2] === 'H' ? 1 : 0]; if (l && (l.k === 'v' || l.k === 's') && !ready.has(key(l))) ready.set(key(l), prep(l)); }
    if (first) genA(first);
    for (const s of p[target]) {
      const m = /@(\d)([LH]?)|(?<=[ ,])t(?=$|,)/.exec(s), leaf = !m ? null : m[1] ? v[m[1] - 1][m[2] === 'H' ? 1 : 0] : t;
      if (/^(lt|ge|z|nz)$/.test(s)) { last = s; continue; }
      if (s.startsWith('at ')) { if (leaf.k === 'f') setL(leaf); continue; }
      if (s.endsWith(':')) { if (from.has(s) && from.get(s) !== L) L = null; A = new Set(); emit(own.get(s) + ':'); continue; }
      const j = /^(b\w\w|jr \w+,) ?(\w+)$/.exec(s);
      if (j && j[2] === 'no') { jump({ bcs: 'ge', bcc: 'lt', bne: 'nz', beq: 'z', 'jr nc,': 'ge' }[j[1]] ?? fail('jump to no: ' + s), no); continue; }
      if (j) { const l = j[2] + ':'; if (!own.has(l)) own.set(l, label()); from.set(l, L); emit(j[1] + (gb ? '' : ' ') + own.get(l)); continue; }
      if (leaf && /^(lda |ld a,)[^,]*$/.test(s)) { ld(leaf, true); continue; }                  // not `lda @2,y`: a place in a table
      if (leaf && /^(sta [^,]*$|ld .*,a$)/.test(s)) { st(leaf); continue; }
      const rw = /^(inc|dec)/.test(s) ? 'rw' : 'r';
      if (gb && leaf?.k === 'f') { setL(leaf); emit(s.replace(m[0], '[hl]')); } else if (gb && leaf && (leaf.k === 'v' || leaf.k === 's')) {
        if (rw === 'rw') { A = new Set(); ld(leaf); emit(s.slice(0, 3) + ' a'); st(leaf); } else if (ready.has(key(leaf))) emit(s.replace(m[0], '@'), ready.get(key(leaf)), 'r'); else fail('a field is needed: ' + s);
      } else emit(leaf ? s.replace(m[0], '@') : s, leaf, leaf && rw);
      if (rw === 'rw' && leaf) A.delete(key(leaf)); else if (!/^(cmp|cp|bit)/.test(s)) A = new Set();
    }
    flags = false; return last;
  };
  const genA = t => {
    t = plain(t);
    if (t.leaf) return ld(t.leaf[0]);
    if (BIN[t.o]) {
      let { a, b } = t; const o = BIN[t.o];
      if (COMMUTES.has(o) && (!b.leaf && a.leaf || a.leaf && isC(a.leaf[0]))) [a, b] = [b, a];
      if (better && o === 'sub' && a.leaf && isC(a.leaf[0]) && !(b.leaf && isC(b.leaf[0]))) {   // 9 - n = 10 + not n
        genA(b); if (gb) { emit('cpl'); A = new Set(); flags = false; } else op('xor', C(255)); if (a.leaf[0].v !== 255) op('add', C(a.leaf[0].v + 1)); return;
      }
      const r = prep(byte(b)); genA(a); op(o, r); return;
    }
    if (wide(t)) return ld(bytes(t)[0]);
    const no = label(), end = label(), d = temp();                       // a truth value as a byte
    branch(t, no, false); put(d, 255); jump(null, end); place(no); put(d, 0); place(end); ld(d);
  };
  const branch = (t, to, when) => {                                      // go there if the truth of t is `when`
    const z = when ? 'z' : 'nz', nz = when ? 'nz' : 'z', lt = when ? 'lt' : 'ge';
    if (t.o === 'ask') { const c = ask(t); jump(when ? c : { lt: 'ge', ge: 'lt', nz: 'z' }[c], to); }
    else if (t.o === 'inline') { const no = when ? label() : to; const c = paste(t.p, t.args, no); jump(when ? c : { lt: 'ge', ge: 'lt', z: 'nz', nz: 'z' }[c], to); if (when) place(no); }
    else if (t.o === '&&' || t.o === '||') {
      if ((t.o === '&&') !== when) { branch(t.a, to, when); branch(t.b, to, when); } else { const skip = label(); branch(t.a, skip, !when); branch(t.b, to, when); place(skip); }
    } else if (t.o === '0=') branch(t.a, to, !when);
    else if (t.o === 'C=') {
      let { a, b } = t; if (a.leaf && isC(a.leaf[0])) [a, b] = [b, a];
      if (b.leaf && isC(b.leaf[0]) && !b.leaf[0].v) return branch({ o: 'nz', a }, to, !when);
      const r = prep(byte(b)); genA(a); op('cmp', r); jump(z, to);
    } else if (better && t.o === 'CU<' && t.a.leaf && isC(t.a.leaf[0]) && t.a.leaf[0].v < 255 && !(t.b.leaf && isC(t.b.leaf[0]))) branch({ o: 'CU<', a: t.b, b: num(t.a.leaf[0].v + 1) }, to, !when);
    else if (t.o === 'CU<') { const r = prep(byte(t.b)); genA(t.a); op('cmp', r); jump(lt, to); }
    else if (t.o === '=') {
      const a = bytes(t.a), b = bytes(t.b).map(prep), skip = label();
      ld(a[0]); op('cmp', b[0]); jump('nz', when ? skip : to); ld(a[1]); op('cmp', b[1]); jump(z, to); place(skip);
    } else if (t.o === 'neg') { genA(t.a); if (!gb && !flags) op('cmp', C(0)); jump(when ? 'neg' : 'pos', to); }
    else if (better && !gb && t.o === 'U<' && t.b.n < 256 && wide(t.a)) {      // below a small number: the high byte is worked out last, and must be 0
      const a = bytes(t.a), skip = label(); ld(a[1]); if (!flags) op('cmp', C(0)); jump('nz', when ? skip : to); ld(a[0]); op('cmp', C(t.b.n)); jump(lt, to); place(skip);
    }
    else if (t.o === 'U<') { const a = bytes(t.a), b = bytes(t.b).map(prep); ld(a[0]); op('cmp', b[0]); ld(a[1], true); op('sbc', b[1]); jump(lt, to); }
    else if (t.o === '0<') {
      ld(bytes(t.a)[1]);
      if (!gb && !flags) op('cmp', C(0));
      jump(when ? 'neg' : 'pos', to);
    } else {
      let x = t.o === 'nz' ? t.a : t; if (x.ref) fail('an address where a value is wanted: @ or C@ is missing'); if (x.n !== undefined) x = num(x.n & 65535 ? 1 : 0);   // a number of 256 or more is true too when its low byte is 0
      if (x.leaf?.length > 1 && x.n === undefined && same(x.leaf[0], x.leaf[1])) x = { leaf: [x.leaf[0]] };   // a truth value that was kept
      if (wide(x)) { const v = bytes(x); const r = prep(v[1]); ld(v[0]); op('or', r); }
      else if (!(x.leaf && zero === key(x.leaf[0]))) { genA(x); if (!flags) { if (gb) emit('or a'); else op('cmp', C(0)); flags = true; } }
      jump(nz, to);
    }
  };
  const settle = (t, d) => {                                             // a value into given places
    t = plain(t);
    if (t.leaf) return d.forEach((x, i) => copy(t.leaf[i] ?? C(0), x));
    if (d.length > 1) { if (WBIN[t.o]) return sum(t, d); return bytes(t).forEach((x, i) => copy(x, d[i])); }
    genA(t); st(d[0]);
  };
  const keep = t => { t = plain(t); if (isFlag(t)) { const d = temp(); settle(t, [d]); return { leaf: [d, d] }; } const d = wide(t) || t.n > 255 ? [temp(), temp()] : [temp()]; settle(t, d); return { leaf: d }; };
  const flush = () => {                                                  // where ways meet, entry i lies in place i
    const d = stack.map((t, i) => (wide(t) || isFlag(t) || t.n !== undefined ? ['L', 'H'] : ['L']).map(h => ({ k: 's', name: `S${i}${h}` })));
    const todo = stack.map((t, i) => i).filter(i => !(stack[i].leaf && stack[i].leaf.every((l, j) => d[i][j] && same(l, d[i][j]))));
    for (const i of todo) if (todo.some(j => j !== i && d[j].some(l => reads(stack[i], key(l))))) stack[i] = keep(stack[i]);
    for (const i of todo) settle(stack[i], d[i]);
    stack = d.map(leaf => ({ leaf }));
  };
  const cell = t => wide(t) || isFlag(t) || t.n !== undefined || t.ref;   // takes two places, or can
  const widen = t => { if (cell(t)) return t; t = keep(t); return { leaf: [t.leaf[0], C(0)] }; };
  const likeSaved = saved => { if (saved?.length === stack.length) stack = stack.map((x, i) => saved[i].leaf?.length > 1 || saved[i].o && cell(saved[i]) ? widen(x) : x); };
  const usesPlace = t => t.leaf ? t.leaf.some(l => l.k === 's') : kids(t).some(usesPlace);
  const split = (t, to) => { stack = stack.map(x => x.leaf || x.ref ? x : keep(x)); branch(t, to, false); };   // IF: what is on the stack may stay where it is
  const sameLoop = (c, name) => { if (shape(c.saved) === shape(stack)) return; if (c.saved.length === stack.length && !wideAt.has(c.id)) throw Object.assign(Error('wide'), { wideAt: c.id }); fail('a loop changes the stack in ' + name); };
  const again = (t, to) => { if (stack.length && usesPlace(t)) t = keep(t); flush(); branch(t, to, false); };   // UNTIL: the start of the loop wants it in its places
  const equal = (a, b) => a.length === b.length && a.every((x, i) => x === b[i] || x.leaf && b[i].leaf && x.leaf.length === b[i].leaf.length && x.leaf.every((l, k) => same(l, b[i].leaf[k])));
  const shape = s => s.map(t => t.leaf.length).join();

  const shift = (t, n, up, byteOnly) => {                                 // by a fixed number of bits; byteOnly: nobody wants the high byte
    if (t.n !== undefined) return num(up ? t.n << n : t.n >>> n); if (!n) return t;
    const times = (k, f) => { for (let i = 0; i < k; i++) f(); }, one = () => { emit(up ? (gb ? 'add a,a' : 'asl a') : gb ? 'srl a' : 'lsr a'); A = new Set(); flags = true; };
    const done = () => { const d = temp(); st(d); return d; }, alone = (leaf, k) => { ld(leaf); times(k, one); return done(); };   // one byte
    if (up ? byteOnly || most(t) << n < 256 : small(t)) { if (n > 7) return num(0); const x = low(t); genA(x); times(n, one); return { leaf: [done()] }; }
    const [lo, hi] = bytes(isFlag(t) ? keep(t) : t);
    if (n > 7) return up ? { leaf: [C(0), alone(lo, n - 8)] } : { leaf: [alone(hi, n - 8)] };
    const d = temp(); copy(up ? hi : lo, d); ld(up ? lo : hi);            // the byte that gets bits lies in d, the other in A
    times(n, () => { one(); emit((up ? (gb ? 'rl @' : 'rol @') : gb ? 'rr @' : 'ror @'), d, 'rw'); flags = false; });
    const e = done(); return { leaf: up ? [e, d] : [d, e] };
  };

  // --- the words ---
  const run = (name, depth = 0) => {
    if (depth > 20) fail('words call each other in a circle: ' + name);
    const ctl = [], end = label(); let left = null;
    const pop = () => stack.pop() ?? fail('stack empty in ' + name), pair = (as = x => x) => { const b = as(pop()), a = as(pop()); return { a, b }; };
    const fit = to => { stack = stack.map((x, i) => x.n !== undefined && x.n < 256 && to?.[i]?.leaf.length === 1 ? { leaf: [x.leaf[0]] } : x); };   // a small number is as wide as the other way wants it
    const meet = saved => { if (live) { if (saved?.length === stack.length) fit(saved); flush(); if (saved?.length === stack.length) stack = stack.map((x, i) => { if (saved[i].leaf.length <= x.leaf.length) return x; put(saved[i].leaf[1], 0); return saved[i]; });   // the narrower value gets a high byte
      if (saved && shape(saved) !== shape(stack)) fail('IF and ELSE leave different stacks (or a byte and then a word) in ' + name); } else stack = saved; };
    const body = words.get(name) ?? fail('no word ' + name);
    for (const [nth, t] of body.entries()) {
      const n = names.get(t);
      if (!live && !['ELSE', 'THEN', 'REPEAT', 'UNTIL'].includes(t)) fail(`code after EXIT in ${name}: ${t}`);
      if (n?.ref) stack.push({ ref: n.ref });
      else if (n?.prim) {
        const args = [...n.args].map(() => pop()).reverse();
        if (/[TCN]/.test(n.out)) { stack.push({ o: 'ask', q: n, args }); continue; }                            // a question is asked where its answer is needed
        if (better) stack = stack.map(x => x.ref || x.leaf?.every(l => isC(l) || isT(l)) ? x : keep(x)); else flush();   // it may change variables and fields, not numbers and temporaries
        invoke(n, args);
        if (n.out) { const d = temp(); st(d); stack.push({ leaf: [d] }); }
      } else if (inline.has(t) && !((t === '+!' || t === '-!') && !small(stack.at(-2) ?? fail('stack empty in ' + name)))) {
        const p = inline.get(t), args = [...p.args].map(() => pop()).reverse(); [...p.args].forEach((k, i) => { if (k === 'R' && args[i].ref?.length !== 2) fail(t + ' needs a word field'); if (k === 'a' || k === 'b') args[i] = low(args[i]); if (k === 'A' || k === 'B') { if (t === 'YES' && isFlag(args[i])) { const x = args[i]; args[i] = x.o === '0=' && x.a.o === '0=' && small(x.a.a) ? x.a.a : low(x); return; } if (!small(args[i])) fail(`${t} takes bytes here, in ${name}: 255 AND makes one`); args[i] = low(args[i]); } });
        const at = p.args.indexOf('R'); if (at >= 0) stack = stack.map(x => !x.ref && args[at].ref.some(l => reads(x, key(l))) ? keep(x) : x);
        if (p.res === 'F') stack.push({ o: 'inline', p, args }); else { paste(p, args); if (p.res) { const d = temp(); st(d); stack.push({ leaf: [d] }); } }
      } else if (called.has(t)) {
        if (stack.length) fail(t + ' is CALLED: the stack must be empty there'); if (!subs.has(t)) subs.set(t, label());
        emit((gb ? 'call ' : 'jsr ') + subs.get(t)); A = new Set(); L = null; flags = false;
        if (answers.has(t)) { const d = temp(); flags = true; st(d); stack.push({ leaf: [d, d] }); }   // the answer is in A, and the zero flag tells it
      } else if (words.has(t)) run(t, depth + 1);
      else if (t === '@' || t === 'C@') { const r = pop().ref ?? fail(t + ' needs a field or variable in ' + name); stack.push({ leaf: t === '@' ? r : [r[0]] }); }
      else if (['!', 'C!', '+!', '-!'].includes(t)) {
        let d = pop().ref ?? fail(t + ' needs a field or variable in ' + name), v = pop(); if (t !== 'C!' && d.length < 2) fail(`${t} on a byte in ${name}`);
        if (t === 'C!') { d = [d[0]]; v = low(v); } else if (t !== '!') v = make(t[0], { leaf: d }, v);
        stack = stack.map(x => x.leaf || x.o ? (d.some(l => reads(x, key(l))) ? keep(x) : x) : x);
        const by1 = v.o && BIN[v.o] && d.length === 1 && d[0].k !== 'r' && (d[0].k === 'f' || !gb) && v.a.leaf && same(v.a.leaf[0], d[0]) && v.b.n === 1 ? v.o : null;
        if (by1 === 'C+' || by1 === 'C-') step(d[0], by1 === 'C+');
        else if (v.leaf && d.length === 1) copy(v.leaf[0], d[0]);
        else if (v.leaf && d.some((l, i) => i === 0 && v.leaf[1] && same(l, v.leaf[1]))) settle(keep(v), d);
        else settle(v, d);
      } else if (t === 'AND' || t === 'OR') { const { a, b } = pair(); stack.push(isFlag(a) || isFlag(b) ? { o: t === 'AND' ? '&&' : '||', a, b } : make(t, a, b)); }   // a truth value on one side: the other side only if it matters
      else if (WBIN[t]) { const { a, b } = pair(); stack.push(make(t, a, b)); }
      else if (t === '=' || t === 'U<') { const { a, b } = pair(plain); stack.push(small(a) && small(b) ? { o: 'C' + (t === '=' ? '=' : 'U<'), a: low(a), b: low(b) } : { o: t, a, b }); }
      else if (t === '0=') stack.push({ o: t, a: pop() });
      else if (t === '0<') { const a = plain(pop()); stack.push(a.o === 'sext' ? { o: 'neg', a: a.a } : isFlag(a) ? a : { o: t, a }); }
      else if (t === 'C>S') { const a = plain(pop()); if (!small(a)) fail('C>S takes a byte, in ' + name); stack.push({ o: 'sext', w: true, a: low(a) }); }
      else if (t === 'LSHIFT' || t === 'RSHIFT') {
        const by = pop(), a = plain(pop()); if (by.n === undefined || by.n > 15) fail(t + ' needs a number from 0 to 15 before it, in ' + name);
        const byteOnly = names.get(body[nth + 1])?.ref && body[nth + 2] === 'C!' || body[nth + 1] === '255' && body[nth + 2] === 'AND';
        stack.push(shift(a, by.n, t === 'LSHIFT', byteOnly));
      }
      else if (t === 'ROT') { const c = pop(), { a, b } = pair(); stack.push(b, c, a); }
      else if (t === 'DUP') { let x = pop(); if (!x.leaf) x = keep(x); stack.push(x, x); }
      else if (t === 'DROP') { const asks = x => !!x && typeof x === 'object' && (x.o === 'ask' || asks(x.a) || asks(x.b)); if (asks(pop())) fail('DROP would leave out the question whose answer it drops: use IF, in ' + name); }
      else if (t === 'SWAP') { const { a, b } = pair(); stack.push(b, a); }
      else if (t === 'OVER') { let { a, b } = pair(); if (!a.leaf) { a = keep(a); } stack.push(a, b, a); }
      else if (t === 'IF') { const to = label(); split(pop(), to); ctl.push({ to, saved: [...stack] }); }
      else if (t === 'ELSE') { const c = ctl.pop(), over = label(); const id = ++elses; let kept = null; if (live) { if (wideAt.has(id)) stack = stack.map(widen); else if (better) stack = stack.map(x => x.n !== undefined && x.n < 256 ? { leaf: [x.leaf[0]] } : x); flush(); kept = stack; jump(null, over); } ctl.push({ to: over, saved: kept, both: true, id }); stack = [...c.saved]; live = false; place(c.to); }
      else if (t === 'THEN') { const c = ctl.pop(); if (c.both && !c.saved) { place(c.to); } 
        else if (c.both || !live || equal(stack, c.saved)) { if (c.both && live && c.saved?.length === stack.length && !wideAt.has(c.id) && stack.some((x, i) => c.saved[i].leaf.length === 1 && (x.n > 255 || wide(x) || isFlag(x)))) throw Object.assign(Error('wide'), { wideAt: c.id }); if (c.both || !live) meet(c.saved); place(c.to); }
        else { const over = label(); if (better) fit(c.saved); likeSaved(c.saved); flush(); const kept = stack; jump(null, over); stack = c.saved; live = false; place(c.to); meet(kept); place(over); } }
      else if (t === 'BEGIN') { const id = ++elses; if (wideAt.has(id)) stack = stack.map(widen); flush(); const to = label(); loop(to); ctl.push({ to, saved: [...stack], id }); }
      else if (t === 'UNTIL') { const c = ctl.pop(); const q = pop(); likeSaved(c.saved); again(q, c.to); sameLoop(c, name); }
      else if (t === 'WHILE') { const c = ctl.pop(), to = label(); split(pop(), to); ctl.push({ to, saved: [...stack] }, c); }
      else if (t === 'REPEAT') { const c = ctl.pop(), w = ctl.pop(); likeSaved(c.saved); flush(); sameLoop(c, name); jump(null, c.to); stack = w.saved; place(w.to); }
      else if (t === 'EXIT') { flush(); if (left && shape(left) !== shape(stack)) fail('EXIT with different stacks in ' + name); left = stack; jump(null, end); }
      else if (/^\d+$/.test(t)) stack.push(num(+t));
      else fail(`undefined word: ${t} in ${name}`);
    }
    if (ctl.length) fail('unbalanced IF or BEGIN in ' + name);
    if (left) { meet(left); place(end); }
  };
  const Q = i => [{ k: 'v', name: 'Q' + 2 * i }, { k: 'v', name: 'Q' + (2 * i + 1) }]; stack = Array.from({ length: given }, (_, i) => ({ leaf: Q(i) }));
  run(entry); const results = stack.length;
  if (open) { stack = stack.map((x, i) => x.ref ? fail('a field without @ is left over by ' + entry) : x.leaf && x.leaf.every(l => l.k !== 'v') || x.leaf && x.leaf.length > 1 && x.leaf.every((l, k) => same(l, Q(i)[k])) ? x : keep(x)); stack.forEach((x, i) => settle(x, Q(i))); stack = []; }
  if (stack.length) fail('numbers left over by ' + entry);
  const back = gb ? 'ret' : 'rts'; emit(end ?? back);
  if (subs.size && !/^(rts|ret|jmp|jp)\b/.test(end ?? back)) fail(`${entry} has words that are CALLED behind it, so it must end in ${back} or a jump, not: ${end}`);
  for (const [name, l] of subs) {                                        // the words that are CALLED, behind the rest; they may call others
    A = new Set(); L = null; flags = false; live = true; emit(l + ':'); run(name);
    if (answers.has(name)) {                                             // true or false in A, with the zero flag set by it
      if (stack.length !== 1) fail(name + ' is CALLED? and must leave one truth value');
      const no = label(), told = v => { ld(C(v)); if (!flags) { if (gb) emit('or a'); else op('cmp', C(0)); } emit(back); };
      branch(stack.pop(), no, false); if (live) told(255); live = false;
      if (marks.has(no)) { place(no); told(0); } continue;
    }
    if (stack.length) fail('numbers left over by ' + name); emit(back);
  }

  // --- places for the temporaries: nothing is kept that nobody reads; then registers b c d e, or bytes of page zero ---
  const read = new Set(out.filter(x => isT(x.leaf) && x.rw !== 'w').map(x => key(x.leaf)));
  let code = out.filter(x => !(isT(x.leaf) && x.rw === 'w' && !read.has(key(x.leaf))));
  if (better) for (let before = -1; before !== code.length;) {            // what is written and not read on any way from there; then loads for nothing
    before = code.length; const at = new Map(code.flatMap((x, i) => x.text.endsWith(':') ? [[x.text.slice(0, -1), i]] : [])), need = code.map(() => new Set());
    const target = x => /^(?:jmp|jr|b(?:eq|ne|cc|cs|mi|pl)) (?:\w+,)?(\w+)$/.exec(x.text)?.[1], always = x => /^(jmp|jp|jr \w+$|rts|ret)/.test(x.text);
    for (let change = true; change;) {
      change = false;
      for (let i = code.length - 1; i >= 0; i--) {
        const x = code[i], s = new Set(always(x) ? [] : need[i + 1] ?? []), to = target(x); if (to && at.has(to)) for (const k of need[at.get(to)]) s.add(k);
        if (isT(x.leaf)) { if (x.rw === 'w') s.delete(key(x.leaf)); else s.add(key(x.leaf)); }
        if (s.size !== need[i].size) { need[i] = s; change = true; }
      }
    }
    code = code.filter((x, i) => !(isT(x.leaf) && x.rw === 'w' && !need[i + 1].has(key(x.leaf))));
    const load = x => x && /^(lda |ld a,|ldh a,|xor a$)/.test(x.text); code = code.filter((x, i) => !(load(x) && load(code[i + 1])));
    code = code.filter((x, i) => { const to = /^(?:jmp|jr) (\w+)$/.exec(x.text)?.[1]; for (let k = i + 1; to && code[k]?.text.endsWith(':'); k++) if (code[k].text === to + ':') return false; return true; });
  }
  if (better) {
    code = code.filter((x, i) => !(/^(cmp|cp) /.test(x.text) && i > 1 && /^(b(eq|ne|cc|cs)|jr \w+,)/.test(code[i - 1].text) && code[i - 2].text === x.text && (!x.leaf || same(x.leaf, code[i - 2].leaf))));   // the same comparison again
    const at = new Map(code.flatMap((x, i) => x.text.endsWith(':') ? [[x.text.slice(0, -1), i]] : []));          // a jump to a jump goes to the end of the way
    for (const x of code) for (let n = 0; n < 9; n++) { const m = /^(jmp|jr) (\w+)$/.exec(x.text), k = m && at.has(m[2]) && code.findIndex((y, i) => i > at.get(m[2]) && !y.text.endsWith(':')); if (!k || k < 0 || !/^(jmp|jp|jr) \w+$/.test(code[k].text)) break; x.text = code[k].text; }
  }
  if (better) {
    const goes = x => /^(?:jmp|jr) (L\d+)$/.exec(x.text)?.[1], leaves = x => /^(jmp|jp|jr \w+$|rts|ret$)/.test(x.text), alike = (a, b) => a.text === b.text && (!a.leaf ? !b.leaf : !!b.leaf && !isT(a.leaf) && same(a.leaf, b.leaf));
    const spot = l => code.findIndex(x => x.text === l + ':'), next = k => { while (code[k]?.text.endsWith(':')) k++; return k; };
    for (let i = 0, extra = 0; i < code.length; i++) {                    // two ways to one place that end alike: the first goes into the other sooner. It costs no time
      const to = goes(code[i]); if (!to || i && code[i - 1].text.endsWith(':')) continue;
      const at = code.findIndex(x => x.text === to + ':'), ways = code.flatMap((x, j) => j !== i && goes(x) === to ? [j - 1] : []); if (at < 0) continue;
      let q = at - 1; while (code[q]?.text.endsWith(':')) q--; if (q >= 0 && !leaves(code[q])) ways.push(q);
      let most = 0, where = -1;
      for (const way of ways) {
        let n = 0, k = way, place = -1;
        for (; ;) { while (code[k]?.text.endsWith(':')) k--; const x = code[i - 1 - n]; if (k < 0 || !x || k <= i && k > i - 1 - n || x.text.endsWith(':') || leaves(x) || !alike(x, code[k])) break; n++; place = k--; }
        if (n > most && !(place < i && way >= i - n)) { most = n; where = place; }
      }
      if (!most) continue;
      const mark = { text: 'L' + (5000 + ++extra) + ':' }, jump = { text: code[i].text.replace(to, mark.text.slice(0, -1)) };
      code[i] = jump; code.splice(where, 0, mark); const j = code.indexOf(jump); code.splice(j - most, most); i = -1;
    }
    for (const x of code) { const to = goes(x); if (to && code[next(spot(to))]?.text === back) x.text = back; }                // a jump to the way back
    for (let i = 0; i < code.length; i++) {                              // a test of a byte that has just been tested: its answer is known there
      const m = /^(?:beq|bne|jr z,|jr nz,) ?(L\d+)$/.exec(code[i].text), zero = /^(beq|jr z,)/.test(code[i].text); let k = i - 1; if (gb && code[k]?.text === 'or a') k--;
      const load = code[k]; if (!m || !load || !/^(lda @|ldh a,\[@\])$/.test(load.text)) continue;
      let j = next(spot(m[1])); if (!code[j] || !alike(code[j], load)) continue; j++; if (gb && code[j]?.text === 'or a') j++;
      const n = /^(?:beq|bne|jr z,|jr nz,) ?(L\d+)$/.exec(code[j]?.text), is = /^(beq|jr z,)/.test(code[j]?.text); if (!n) continue;
      let to = n[1]; if (zero !== is) { to = label(); code.splice(j + 1, 0, { text: to + ':' }); }
      const x = code[j < i && zero !== is ? i + 1 : i]; x.text = x.text.replace(m[1], to);
    }
    for (let i = 0; i + 1 < code.length; i++) {                          // a call and then the way back: go there instead
      const m = /^(?:jsr|call) (\w+)$/.exec(code[i].text); let k = i + 1; while (code[k]?.text.endsWith(':')) k++;
      if (m && code[k]?.text === back) { code[i] = { text: (gb ? 'jp ' : 'jmp ') + m[1] }; if (k === i + 1) code.splice(k, 1); }
    }
    for (let gone = true; gone;) {                                       // labels that nothing uses, and what no way leads to
      const used = new Set(code.map(x => /^(?:jmp|jsr|jp|jr|call|b\w\w) (?:\w+,)?(L\d+)$/.exec(x.text)?.[1])), n = code.length;
      code = code.filter(x => !/^L\d+:$/.test(x.text) || used.has(x.text.slice(0, -1))); code = code.filter((x, i) => !i || x.text.endsWith(':') || !leaves(code[i - 1])); gone = code.length < n;
    }
  }
  if (better && !gb) {
    const prune = () => { const used = new Set(code.map(x => /^(?:jmp|jsr|b\w\w) (L\d+)$/.exec(x.text)?.[1])); code = code.filter(x => !/^L\d+:$/.test(x.text) || used.has(x.text.slice(0, -1))); };
    const far = (i, j) => code.slice(Math.min(i, j), Math.max(i, j)).reduce((n, x) => n + (x.text.endsWith(':') ? 0 : /^b\w\w /.test(x.text) || x.leaf?.k === 'c' ? 2 : /^[fr]$/.test(x.leaf?.k) || /^j/.test(x.text) ? 3 : x.leaf ? 2 : 1), 0) > 110;
    const at = new Map(code.flatMap((x, i) => x.text.endsWith(':') ? [[x.text.slice(0, -1), i]] : []));          // a branch to a jump too, if it is near
    for (const x of code) for (let n = 0; n < 9; n++) { const m = /^(b(?:eq|ne|cc|cs|mi|pl)) (L\d+)$/.exec(x.text), i = m && at.get(m[2]), j = m && code.slice(i).find(y => !y.text.endsWith(':')), to = j && /^jmp (L\d+)$/.exec(j.text); if (!to || to[1] === m[2] || !at.has(to[1]) || far(code.indexOf(x), at.get(to[1]))) break; x.text = m[1] + ' ' + to[1]; }
    prune();
    const inA = /^(lda|and|ora|eor|adc|sbc|asl|lsr|rol|ror)\b/;              // after bne has not gone, A is 0 already
    code = code.filter((x, i) => { let k = i - 1; if (x.text !== 'lda @' || !isC(x.leaf) || x.leaf.v || !/^bne /.test(code[k]?.text)) return true; for (k--; code[k]?.text === 'sta @'; k--); return !inA.test(code[k]?.text ?? ''); });
    const known = i => { let k = i - 1; const i0 = k; while (code[k]?.text === 'sta @') k--; return code[k]?.text === 'lda @' && isC(code[k].leaf) ? (code[k].leaf.v ? 'bne ' : 'beq ') : /^bne /.test(code[k]?.text) && k < i0 ? 'beq ' : null; };
    const tail = end && code.findLastIndex(x => x.text === end);              // the way out: one for all that are near, reached by a branch
    if (tail > 0) for (let i = tail - 1; i >= 0; i--) {
      if (code[i].text !== end || !known(i) || far(i, tail)) continue;
      code.splice(code.findLastIndex(x => x.text === end), 0, { text: 'L0:' }); code[i] = { text: known(i) + 'L0' }; break;
    }
    if (code.some(x => x.text === 'L0:')) { const out0 = new Set(); code.forEach((x, i) => { for (let k = i; code[k]?.text.endsWith(':'); k++) if (code[k + 1]?.text.endsWith(' L0')) out0.add(x.text.slice(0, -1)); }); for (const x of code) { const m = /^(b\w\w) (L\d+)$/.exec(x.text); if (m && out0.has(m[2]) && !far(code.indexOf(x), code.findIndex(y => y.text === 'L0:'))) x.text = m[1] + ' L0'; } prune(); }
  }
  if (better && !gb) code.forEach((x, i) => {                             // a jmp after a known number: a branch is a byte shorter
    let k = i - 1; while (code[k]?.text === 'sta @') k--;
    if (!/^jmp L\d+$/.test(x.text)) return;
    if (code[k]?.text === 'lda @' && isC(code[k].leaf)) x.text = (code[k].leaf.v ? 'bne' : 'beq') + x.text.slice(3);
    else if (/^bne /.test(code[k]?.text)) x.text = 'beq' + x.text.slice(3);
  });
  if (better && !gb) {
    const turned = { beq: 'bne', bne: 'beq', bcc: 'bcs', bcs: 'bcc', bmi: 'bpl', bpl: 'bmi' }, isL = x => !x || x.text.endsWith(':'), like = (a, b) => a.text === b.text && (!a.leaf ? !b.leaf : !!b.leaf && !isT(a.leaf) && same(a.leaf, b.leaf));
    const way = x => /^(b\w\w) (L\d+)$/.exec(x?.text ?? ''), size = x => isL(x) ? 0 : /^b\w\w /.test(x.text) || x.leaf?.k === 'c' ? 2 : /^j/.test(x.text) || x.leaf ? 3 : 1, room = (i, j) => code.slice(Math.min(i, j), Math.max(i, j)).reduce((n, x) => n + size(x), 0) < 110;
    const after = i => { while (code[i] && isL(code[i])) i++; return code[i]?.text ?? ''; }, users = l => code.filter(x => x.text.endsWith(' ' + l)).length;
    let made = 0;
    for (let i = 0; i < code.length; i++) {
      const m = way(code[i]); if (!m) continue;
      const to = code.findIndex(x => x.text === m[2] + ':');
      const over = to === i + 2 && /^jmp (L\d+)$/.exec(code[i + 1].text)?.[1];                                    // over a jmp: the assembler makes that itself where it is needed
      if (over) { code[i].text = turned[m[1]] + ' ' + over; code.splice(i + 1, 1); i = -1; continue; }
      if (way(code[i + 1])?.[1] === turned[m[1]] && to === i + 2) { code.splice(i, 1); i--; continue; }          // over a branch that always goes: only that one
      if (/^and @$/.test(code[i - 1]?.text) && code[i - 1].leaf.k === 'c' && code[i - 1].leaf.v === 64 && /^b(eq|ne)$/.test(m[1]) && /^lda /.test(after(i + 1)) && /^lda /.test(after(to))) {   // bit 6 alone, and A is not wanted after
        code[i - 1] = { text: 'asl a' }; code[i].text = (m[1] === 'beq' ? 'bpl ' : 'bmi ') + m[2]; continue;
      }
      if (to > i + 1) {                                                   // over a few steps and out, that are written elsewhere too: go there instead
        const block = code.slice(i + 1, to), n = block.length;
        if (n > 1 && !block.some(isL) && block.at(-1).text === 'rts' && !block.some(x => way(x) || isT(x.leaf))) {
          const other = code.findIndex((x, j) => (j > to || j + n <= i) && block.every((y, k) => code[j + k] && like(y, code[j + k])));
          if (other >= 0 && room(i, other)) {
            const l = 'L' + (6000 + ++made); code[i].text = turned[m[1]] + ' ' + l; const target = code[other]; code.splice(i + 1, n); code.splice(code.indexOf(target), 0, { text: l + ':' }); i = -1; continue;
          }
        }
      }
      if (/^b(cc|cs)$/.test(m[1]) && to > i + 1 && users(m[2]) === 1) {   // one of two values by the carry: the second first, then the other over it
        const one = code.slice(i + 1, to - 1), out = /^(?:bne|beq|jmp) (L\d+)$/.exec(code[to - 1].text), end2 = out && code.findIndex(x => x.text === out[1] + ':'), two = out && code.slice(to + 1, end2), plainA = l => l.length && l[0].text === 'lda @' && l.every(x => /^(lda|and|ora|eor) @$/.test(x.text));
        if (out && end2 > to && plainA(one) && plainA(two) && (code[to - 1].text[0] === 'j' || one.length === 1)) {
          code.splice(i, end2 - i, ...two, { text: m[1] + ' ' + out[1] }, ...one); i = -1; continue;
        }
      }
    }
    const used = new Set(code.map(x => /^(?:jmp|jsr|b\w\w) (L\d+)$/.exec(x.text)?.[1])); code = code.filter(x => !/^L\d+:$/.test(x.text) || used.has(x.text.slice(0, -1)));
  }
  for (let i = 0; i + 1 < code.length; i++) { const m = /^(?:jmp|jr) (\w+)$/.exec(code[i].text); if (m && code[i + 1].text === m[1] + ':') code.splice(i--, 1); }
  const last = new Map(); code.forEach((x, i) => { if (x.leaf?.k === 't') last.set(x.leaf.name, i); });
  const free = gb ? ['b', 'c', 'd', 'e'] : bytesFor ? [...bytesFor] : Array.from({ length: 16 }, (_, i) => 'T' + i), home = new Map(); let peak = 0, spilled = 0;
  const fixed = new Set(code.filter(x => x.leaf?.k === 't' && !/^(ld @,a|ld a,@)$/.test(x.text)).map(x => x.leaf.name));   // used by arithmetic: only a register will do
  code.forEach((x, i) => {
    if (x.leaf?.k !== 't') return; const n = x.leaf.name;
    if (!home.has(n)) { if (gb && better && !free.length) {
        const live = [n, ...home.keys()].filter(m => !fixed.has(m) && last.get(m) >= i && !home.get(m)?.startsWith('[')).sort((a, b) => last.get(b) - last.get(a))[0];
        if (live !== undefined && spilled < 16) { if (live !== n) free.unshift(home.get(live)); home.set(live, `[U${spilled++}]`); }
      }
      if (home.has(n)) return; if (!free.length) fail(`${entry} needs more registers than there are`); home.set(n, free.shift()); peak = Math.max(peak, home.size && [...home.keys()].filter(m => last.get(m) >= i).length); }
    if (last.get(n) === i && !home.get(n).startsWith('[')) { free.unshift(home.get(n)); }
  });
  const show = l => l.k === 'c' ? (gb ? '' : '#') + l.v : l.k === 't' ? home.get(l.name) : l.k === 'f' ? l.name + ',x' : l.k === 'r' ? l.name + ',y' : l.name;
  const lines = code.map(x => x.leaf ? x.text.replace('@', show(x.leaf)) : x.text).map(l => /^ld .*\[U/.test(l) ? 'ldh' + l.slice(2) : l);
  return { lines, fields, temporaries: peak, args: given, results, text: lines.map(l => l.endsWith(':') ? l : '  ' + l).join('\n') + '\n' };
}
module.exports = { compile, parse };
