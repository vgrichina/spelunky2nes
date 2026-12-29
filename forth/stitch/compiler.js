'use strict';
// Forth to 6502 and to the Game Boy's processor from one source. Words are pasted into their callers and the data stack
// exists only while compiling: an entry is a tree (a number, a field, a sum ..) and code is written where a value is used.
// See README.md beside this file for the language. compile(source, word, 'nes' | 'gbc') gives { lines, text, fields }.
const isC = l => l.k === 'c', C = v => ({ k: 'c', v: v & 255 }), key = l => l.k + ':' + (l.k === 'c' ? l.v : l.name);
const num = v => ({ leaf: [C(v), C(v >> 8)], n: v & 0xFFFF });
const BIN = { 'C+': 'add', 'C-': 'sub', CAND: 'and', COR: 'or', CXOR: 'xor' }, WBIN = { '+': ['add', 'adc'], '-': ['sub', 'sbc'], AND: ['and', 'and'], OR: ['or', 'or'] };
const COMMUTES = new Set(['add', 'and', 'or', 'xor']);

function parse(source) {
  const tokens = source.split('\n').flatMap(l => l.replace(/(^|\s)\\(\s.*)?$/, '').replace(/(^|\s)\(\s[^)]*\)/g, ' ').trim().split(/\s+/).filter(Boolean));
  const words = new Map(), names = new Map(), fields = []; let at = 0;
  for (let t; (t = tokens[at++]) !== undefined;) {
    if (t === ':') { const name = tokens[at++], body = []; while ((t = tokens[at++]) !== ';') { if (t === undefined) throw Error('no ; in ' + name); body.push(t); } words.set(name, body); }
    else if (/^[BW](FIELD|VAR)$/.test(t)) {
      const name = tokens[at++], k = t.endsWith('VAR') ? 'v' : 'f', leaf = t[0] === 'B' ? [{ k, name }] : [{ k, name: name + '_L' }, { k, name: name + '_H' }];
      names.set(name, { ref: leaf }); if (k === 'f') fields.push(...leaf.map(l => l.name));
    } else if (t === 'PRIM') { const name = tokens[at++], sig = tokens[at++]; names.set(name, { prim: name, args: sig.split('-')[0], out: sig.split('-')[1] }); }   // PRIM SOLID? WW-B
    else throw Error('unexpected ' + t);
  }
  return { words, names, fields };
}

function compile(source, entry, target) {
  const { words, names, fields } = parse(source), out = [], marks = new Map();
  let stack = [], temps = 0, labels = 0, live = true, L = null, A = new Set(), zero = null, flags = false;
  const gb = target === 'gbc', fail = s => { throw Error(s); };
  const emit = (text, leaf, rw) => { zero = null; out.push({ text, leaf, rw }); };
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
    if (gb) { if (leaf.k === 'f') { setL(leaf); emit('ld [hl],a'); } else emit(leaf.k === 't' ? 'ld @,a' : 'ldh [@],a', leaf, 'w'); } else emit('sta @', leaf, 'w');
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
  const same = (a, b) => key(a) === key(b), reads = (t, k) => t.leaf ? t.leaf.some(l => key(l) === k) : reads(t.a, k) || !!t.b && reads(t.b, k);
  const byte = t => t.leaf ? t.leaf[0] : fromByte(t);
  const fromByte = t => { if (wide(t)) return bytes(t)[0]; const d = temp(); genA(t); st(d); return d; };
  const wide = t => t.leaf ? t.leaf.length > 1 && t.n === undefined : t.w || false;
  const sum = (t, d) => {                                                // a two-byte operation, a byte at a time
    const [f, g] = WBIN[t.o]; let a = [...bytes(t.a)], b = [...bytes(t.b)];
    if (COMMUTES.has(f) && isC(a[0]) && isC(a[1])) [a, b] = [b, a];
    b = b.map(prep);
    if (f === 'and' || f === 'or') { [0, 1].forEach(i => isC(b[i]) && b[i].v === (f === 'and' ? 255 : 0) ? copy(a[i], d[i]) : f === 'and' && isC(b[i]) && !b[i].v ? put(d[i], 0) : (ld(a[i]), op(f, b[i]), st(d[i]))); return; }
    if (isC(b[0]) && !b[0].v) { copy(a[0], d[0]); ld(a[1]); op(f, b[1]); st(d[1]); return; }
    ld(a[0]); op(f, b[0]); st(d[0]);
    if (f === 'add' && isC(a[1])) [a[1], b[1]] = [b[1], a[1]];
    ld(a[1], true); op(g, b[1]); st(d[1]);
  };
  const copy = (a, d) => { if (same(a, d)) return; if (isC(a)) put(d, a.v); else { ld(a); st(d); } };
  const bytes = t => {
    if (t.leaf) return t.leaf.length > 1 ? t.leaf : [t.leaf[0], C(0)];
    if (t.o === 'sext') {
      const lo = byte(t.a), hi = temp(); ld(lo);
      if (gb) { emit('add a,a'); emit('sbc a,a'); } else { emit('asl a'); emit('lda #0'); emit('adc #255'); emit('eor #255'); }
      A = new Set(); flags = true; st(hi); return [lo, hi];
    }
    if (WBIN[t.o]) { const d = [temp(), temp()]; sum(t, d); return d; }
    return [fromByte(t), C(0)];
  };
  const genA = t => {
    if (t.leaf) return ld(t.leaf[0]);
    if (BIN[t.o]) {
      let { a, b } = t; const o = BIN[t.o];
      if (COMMUTES.has(o) && (!b.leaf && a.leaf || a.leaf && isC(a.leaf[0]))) [a, b] = [b, a];
      const r = prep(byte(b)); genA(a); op(o, r); return;
    }
    if (wide(t)) return ld(bytes(t)[0]);
    const no = label(), end = label(), d = temp();                       // a truth value as a byte
    branch(t, no, false); put(d, 255); jump(null, end); place(no); put(d, 0); place(end); ld(d);
  };
  const branch = (t, to, when) => {                                      // go there if the truth of t is `when`
    const z = when ? 'z' : 'nz', nz = when ? 'nz' : 'z', lt = when ? 'lt' : 'ge';
    if (t.o === '&&' || t.o === '||') {
      if ((t.o === '&&') !== when) { branch(t.a, to, when); branch(t.b, to, when); } else { const skip = label(); branch(t.a, skip, !when); branch(t.b, to, when); place(skip); }
    } else if (t.o === '0=') branch(t.a, to, !when);
    else if (t.o === 'C=') {
      let { a, b } = t; if (a.leaf && isC(a.leaf[0])) [a, b] = [b, a];
      if (b.leaf && isC(b.leaf[0]) && !b.leaf[0].v) return branch({ o: 'nz', a }, to, !when);
      const r = prep(byte(b)); genA(a); op('cmp', r); jump(z, to);
    } else if (t.o === 'CU<') { const r = prep(byte(t.b)); genA(t.a); op('cmp', r); jump(lt, to); }
    else if (t.o === '=') {
      const a = bytes(t.a), b = bytes(t.b).map(prep), skip = label();
      ld(a[0]); op('cmp', b[0]); jump('nz', when ? skip : to); ld(a[1]); op('cmp', b[1]); jump(z, to); place(skip);
    } else if (t.o === 'U<') { const a = bytes(t.a), b = bytes(t.b).map(prep); ld(a[0]); op('cmp', b[0]); ld(a[1], true); op('sbc', b[1]); jump(lt, to); }
    else if (t.o === '0<') {
      if (wide(t.a)) ld(bytes(t.a)[1]); else genA(t.a);
      if (!gb && !flags) op('cmp', C(0));
      jump(when ? 'neg' : 'pos', to);
    } else {
      const x = t.o === 'nz' ? t.a : t;
      if (wide(x)) { const v = bytes(x); const r = prep(v[1]); ld(v[0]); op('or', r); }
      else if (!(x.leaf && zero === key(x.leaf[0]))) { genA(x); if (!flags) { if (gb) emit('or a'); else op('cmp', C(0)); flags = true; } }
      jump(nz, to);
    }
  };
  const settle = (t, d) => {                                             // a value into given places
    if (t.leaf) return d.forEach((x, i) => copy(t.leaf[i] ?? C(0), x));
    if (d.length > 1) { if (WBIN[t.o]) return sum(t, d); return bytes(t).forEach((x, i) => copy(x, d[i])); }
    genA(t); st(d[0]);
  };
  const keep = t => { const d = wide(t) || t.n > 255 ? [temp(), temp()] : [temp()]; settle(t, d); return { leaf: d }; };
  const flush = () => {                                                  // where ways meet, entry i lies in place i
    const d = stack.map((t, i) => (wide(t) || t.n !== undefined ? ['L', 'H'] : ['L']).map(h => ({ k: 's', name: `S${i}${h}` })));
    const todo = stack.map((t, i) => i).filter(i => !(stack[i].leaf && stack[i].leaf.every((l, j) => d[i][j] && same(l, d[i][j]))));
    for (const i of todo) if (todo.some(j => j !== i && d[j].some(l => reads(stack[i], key(l))))) stack[i] = keep(stack[i]);
    for (const i of todo) settle(stack[i], d[i]);
    stack = d.map(leaf => ({ leaf }));
  };
  const usesPlace = t => t.leaf ? t.leaf.some(l => l.k === 's') : usesPlace(t.a) || !!t.b && usesPlace(t.b);
  const split = (t, to) => { stack = stack.map(x => x.leaf || x.ref ? x : keep(x)); branch(t, to, false); };   // IF: what is on the stack may stay where it is
  const again = (t, to) => { if (stack.length && usesPlace(t)) t = keep(t); flush(); branch(t, to, false); };   // UNTIL: the start of the loop wants it in its places
  const equal = (a, b) => a.length === b.length && a.every((x, i) => x === b[i] || x.leaf && b[i].leaf && x.leaf.length === b[i].leaf.length && x.leaf.every((l, k) => same(l, b[i].leaf[k])));
  const shape = s => s.map(t => t.leaf.length).join();

  // --- the words ---
  const run = (name, depth = 0) => {
    if (depth > 20) fail('words call each other in a circle: ' + name);
    const ctl = [], end = label(); let left = null;
    const pop = () => stack.pop() ?? fail('stack empty in ' + name), pair = () => { const b = pop(), a = pop(); return { a, b }; };
    const fit = to => { stack = stack.map((x, i) => x.n !== undefined && x.n < 256 && to?.[i]?.leaf.length === 1 ? { leaf: [x.leaf[0]] } : x); };   // a small number is as wide as the other way wants it
    const meet = saved => { if (live) { if (saved?.length === stack.length) fit(saved); flush(); if (saved?.length === stack.length) stack = stack.map((x, i) => { if (saved[i].leaf.length <= x.leaf.length) return x; put(saved[i].leaf[1], 0); return saved[i]; });   // the narrower value gets a high byte
      if (saved && shape(saved) !== shape(stack)) fail('IF and ELSE leave different stacks (or a byte and then a word) in ' + name); } else stack = saved; };
    const body = words.get(name) ?? fail('no word ' + name);
    for (const t of body) {
      const n = names.get(t);
      if (!live && !['ELSE', 'THEN', 'REPEAT', 'UNTIL'].includes(t)) fail(`code after EXIT in ${name}: ${t}`);
      if (n?.ref) stack.push({ ref: n.ref });
      else if (n?.prim) {
        const args = [...n.args].map(() => pop()).reverse(); let p = 0;
        flush(); args.forEach((x, i) => { const d = n.args[i] === 'W' ? [{ k: 'v', name: 'P' + p++ }, { k: 'v', name: 'P' + p++ }] : [{ k: 'v', name: 'P' + p++ }]; settle(x, d); });
        emit((gb ? 'call ' : 'jsr ') + n.prim.replace(/\W/g, '_')); A = new Set(); L = null; flags = false;
        if (n.out) { const d = temp(); st(d); stack.push({ leaf: [d] }); }
      } else if (words.has(t)) run(t, depth + 1);
      else if (t === '@' || t === 'C@') { const r = pop().ref ?? fail(t + ' needs a field or variable in ' + name); stack.push({ leaf: t === '@' ? r : [r[0]] }); }
      else if (t === '!' || t === 'C!') {
        const d = pop().ref ?? fail(t + ' needs a field or variable in ' + name), v = pop();
        stack = stack.map(x => x.leaf || x.o ? (d.some(l => reads(x, key(l))) ? keep(x) : x) : x);
        const by1 = v.o && BIN[v.o] && d.length === 1 && d[0].k === 'f' && v.a.leaf && same(v.a.leaf[0], d[0]) && v.b.n === 1 ? v.o : null;
        if (by1 === 'C+' || by1 === 'C-') step(d[0], by1 === 'C+');
        else if (v.leaf && d.length === 1) copy(v.leaf[0], d[0]);
        else if (v.leaf && d.some((l, i) => i === 0 && v.leaf[1] && same(l, v.leaf[1]))) settle(keep(v), d);
        else settle(v, d);
      } else if (BIN[t]) stack.push({ o: t, ...pair() });
      else if (WBIN[t]) { const p = pair(); stack.push(p.a.n !== undefined && p.b.n !== undefined && t !== 'OR' ? num(t === '+' ? p.a.n + p.b.n : t === '-' ? p.a.n - p.b.n : p.a.n & p.b.n) : { o: t, w: true, ...p }); }
      else if (['C=', 'CU<', '=', 'U<', '&&', '||'].includes(t)) stack.push({ o: t, ...pair() });
      else if (t === '0=' || t === '0<') stack.push({ o: t, a: pop() });
      else if (t === 'C>S') stack.push({ o: 'sext', w: true, a: pop() });
      else if (t === 'DUP') { let x = pop(); if (!x.leaf) x = keep(x); stack.push(x, x); }
      else if (t === 'DROP') pop();
      else if (t === 'SWAP') { const { a, b } = pair(); stack.push(b, a); }
      else if (t === 'OVER') { let { a, b } = pair(); if (!a.leaf) { a = keep(a); } stack.push(a, b, a); }
      else if (t === 'IF') { const to = label(); split(pop(), to); ctl.push({ to, saved: [...stack] }); }
      else if (t === 'ELSE') { const c = ctl.pop(), over = label(); let kept = null; if (live) { flush(); kept = stack; jump(null, over); } ctl.push({ to: over, saved: kept, both: true }); stack = [...c.saved]; live = false; place(c.to); }
      else if (t === 'THEN') { const c = ctl.pop(); if (c.both && !c.saved) { place(c.to); } 
        else if (c.both || !live || equal(stack, c.saved)) { if (c.both || !live) meet(c.saved); place(c.to); }
        else { const over = label(); flush(); const kept = stack; jump(null, over); stack = c.saved; live = false; place(c.to); meet(kept); place(over); } }
      else if (t === 'BEGIN') { flush(); const to = label(); loop(to); ctl.push({ to, saved: [...stack] }); }
      else if (t === 'UNTIL') { const c = ctl.pop(); again(pop(), c.to); if (shape(c.saved) !== shape(stack)) fail('a loop changes the stack in ' + name); }
      else if (t === 'WHILE') { const c = ctl.pop(), to = label(); split(pop(), to); ctl.push({ to, saved: [...stack] }, c); }
      else if (t === 'REPEAT') { const c = ctl.pop(), w = ctl.pop(); flush(); if (shape(c.saved) !== shape(stack)) fail('a loop changes the stack in ' + name); jump(null, c.to); stack = w.saved; place(w.to); }
      else if (t === 'EXIT') { flush(); if (left && shape(left) !== shape(stack)) fail('EXIT with different stacks in ' + name); left = stack; jump(null, end); }
      else if (/^(-?\d+|\$[0-9A-Fa-f]+)$/.test(t)) stack.push(num(t[0] === '$' ? parseInt(t.slice(1), 16) : +t));
      else fail(`undefined word: ${t} in ${name}`);
    }
    if (ctl.length) fail('unbalanced IF or BEGIN in ' + name);
    if (left) { meet(left); place(end); }
  };
  run(entry);
  if (stack.length) fail('numbers left over by ' + entry);
  emit(gb ? 'ret' : 'rts');

  // --- places for the temporaries: nothing is kept that nobody reads; then registers b c d e, or bytes of page zero ---
  const isT = l => l && (l.k === 't' || l.k === 's'), read = new Set(out.filter(x => isT(x.leaf) && x.rw !== 'w').map(x => key(x.leaf)));
  let code = out.filter(x => !(isT(x.leaf) && x.rw === 'w' && !read.has(key(x.leaf))));
  for (let i = 0; i + 1 < code.length; i++) { const m = /^(?:jmp|jr) (\w+)$/.exec(code[i].text); if (m && code[i + 1].text === m[1] + ':') code.splice(i--, 1); }
  const last = new Map(); code.forEach((x, i) => { if (x.leaf?.k === 't') last.set(x.leaf.name, i); });
  const free = gb ? ['b', 'c', 'd', 'e'] : Array.from({ length: 16 }, (_, i) => 'T' + i), home = new Map(); let most = 0;
  code.forEach((x, i) => {
    if (x.leaf?.k !== 't') return; const n = x.leaf.name;
    if (!home.has(n)) { if (!free.length) fail(`${entry} needs more registers than there are`); home.set(n, free.shift()); most = Math.max(most, home.size && [...home.keys()].filter(m => last.get(m) >= i).length); }
    if (last.get(n) === i) { free.unshift(home.get(n)); }
  });
  const show = l => l.k === 'c' ? (gb ? '' : '#') + l.v : l.k === 't' ? home.get(l.name) : l.k === 'f' ? l.name + ',x' : l.name;
  const lines = code.map(x => x.leaf ? x.text.replace('@', show(x.leaf)) : x.text);
  return { lines, fields, temporaries: most, text: lines.map(l => l.endsWith(':') ? l : '  ' + l).join('\n') + '\n' };
}
module.exports = { compile, parse };
