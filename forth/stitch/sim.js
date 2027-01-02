'use strict';
// Runs the text of a routine and counts its cycles and bytes. Memory has names, not addresses: f for the creature, v for the rest.
// Not a whole processor: only the instructions that compiler.js and the hand-written routines use; another one is an error.
const ASKED = 256;                                                         // prims: result + 256, + 512 for a set carry, when the flags answer too
const nesCost = (op, arg) => {
  if (!arg) return op === 'rts' ? [6, 1] : op === 'pha' ? [3, 1] : op === 'pla' ? [4, 1] : [2, 1];
  if (op === 'jsr') return [6, 3]; if (op === 'jmp') return [3, 3]; if (op[0] === 'b' && op !== 'bit') return [2, 2];
  if (arg === 'a') return [2, 1]; if (arg[0] === '#') return [2, 2];
  const x = /,[xy]$/.test(arg), rmw = /^(inc|dec|asl|lsr|rol|ror)$/.test(op);
  return x ? [rmw ? 7 : op === 'sta' ? 5 : 4, 3] : [rmw ? 5 : 3, 2];
};
function nes(lines, m, prims, count) {
  const at = new Map(lines.flatMap((l, i) => l.endsWith(':') ? [[l.slice(0, -1), i]] : [])), calls = []; let a = 0, y = 0, c = 0, z = 0, n = 0, pc = 0, cycles = 0;
  const field = s => { if (s.endsWith(',y') && y !== m.v.AREC) throw Error('Y is not AREC: ' + s); return /,[xy]$/.test(s); };
  const get = s => { if (s[0] === '#') return +s.slice(1) & 255; const f = field(s), k = f ? s.slice(0, -2) : s, r = (f ? m.f : m.v)[k]; if (r === undefined) throw Error('read of ' + s); return r; };
  const set = (s, v) => { if (field(s)) m.f[s.slice(0, -2)] = v; else m.v[s] = v; }, nz = v => { z = +(v === 0); n = v >> 7; return v; };
  for (let guard = 0; guard++ < 1e5;) {
    const l = lines[pc++]; if (l.endsWith(':')) continue;
    const [op, arg] = l.split(' '); cycles += nesCost(op, arg)[0]; count?.set(pc - 1, 1);
    const go = f => { if (f) { cycles++; pc = at.get(arg); if (pc === undefined) throw Error('no label ' + arg); } };
    const add = v => { const s = a + v + c; c = +(s > 255); a = nz(s & 255); };
    const go2 = name => { const v = prims[name](m.v, a, y, m.f); a = v & 255; y = 99; cycles += 6; if (v & ASKED) { c = v >> 9 & 1; nz(a); } else { c = 1; z = n = 1; } };   // a routine outside; its answer may be a flag
    switch (op) {
      case 'lda': a = nz(get(arg)); break; case 'sta': set(arg, a); break; case 'ldy': y = nz(get(arg)); break; case 'clc': c = 0; break; case 'sec': c = 1; break;
      case 'adc': add(get(arg)); break; case 'sbc': add(get(arg) ^ 255); break; case 'and': a = nz(a & get(arg)); break; case 'ora': a = nz(a | get(arg)); break; case 'eor': a = nz(a ^ get(arg)); break;
      case 'cmp': { const v = get(arg); c = +(a >= v); nz(a - v & 255); break; } case 'asl': case 'rol': case 'lsr': case 'ror': {                   // of A, or of a byte in memory
        const inA = !arg || arg === 'a', x = inA ? a : get(arg), o = op[0] === 'r' ? c : 0, left = op[2] === 'l'; c = left ? x >> 7 : x & 1;
        const r = nz(left ? x << 1 & 255 | o : x >> 1 | o << 7); if (inA) a = r; else set(arg, r); break; }
      case 'inc': set(arg, nz(get(arg) + 1 & 255)); break; case 'dec': set(arg, nz(get(arg) - 1 & 255)); break;
      case 'beq': go(z); break; case 'bne': go(!z); break; case 'bcc': go(!c); break; case 'bcs': go(c); break; case 'bmi': go(n); break; case 'bpl': go(!n); break;
      case 'jmp': if (at.has(arg)) { pc = at.get(arg); break; } go2(arg); if (!calls.length) return cycles; pc = calls.pop(); break;
      case 'jsr': if (at.has(arg)) { calls.push(pc); pc = at.get(arg); } else go2(arg); break; case 'rts': if (!calls.length) return cycles; pc = calls.pop(); break;
      default: throw Error('6502? ' + l);
    }
  }
  throw Error('no end');
}
const gbCost = l => {                                                      // machine cycles (4 clocks), bytes
  const [op, rest = ''] = l.split(/ (.*)/), a = rest.split(',');
  if (op === 'jr') return [2, 2]; if (op === 'jp') return [3, 3]; if (op === 'call') return [6, 3]; if (op === 'ret') return [4, 1]; if (op === 'ldh') return [3, 2]; if (op === 'bit') return [2, 2]; if (/^(srl|rl|rr)$/.test(op)) return [2, 2];
  if (op === 'inc' || op === 'dec') return [a[0] === '[hl]' ? 3 : 1, 1];
  const number = a.some(x => /^\d+$/.test(x)), mem = rest.includes('[hl'); return [1 + number + mem, 1 + number];
};
function gbc(lines, m, prims, count) {
  const at = new Map(lines.flatMap((l, i) => l.endsWith(':') ? [[l.slice(0, -1), i]] : [])), calls = [], r = { a: 0, b: 0, c: 0, d: 0, e: 0, l: 0 }; let cy = 0, z = 0, pc = 0, cycles = 0;
  const get = s => {
    if (/^\d+$/.test(s)) return +s & 255; if (s === '[hl]' || s === '[hl+]' || s === '[hl-]') { const v = m.f[m.order[r.l]]; if (v === undefined) throw Error('read at ' + r.l); if (s === '[hl+]') r.l++; if (s === '[hl-]') r.l--; return v; }
    if (s in r) return r[s]; const v = m.v[s.slice(1, -1)]; if (v === undefined) throw Error('read of ' + s); return v;
  };
  const set = (s, v) => { if (s.startsWith('[hl')) { m.f[m.order[r.l]] = v; if (s === '[hl+]') r.l++; if (s === '[hl-]') r.l--; } else if (s in r) r[s] = v; else m.v[s.slice(1, -1)] = v; };
  for (let guard = 0; guard++ < 1e5;) {
    const l = lines[pc++]; if (l.endsWith(':')) continue;
    const [op, rest = ''] = l.split(/ (.*)/), a = rest.split(','), v = a[a.length - 1]; cycles += gbCost(l)[0]; count?.set(pc - 1, 1);
    const add = (x, k) => { const s = r.a + x + k; cy = +(s > 255); r.a = s & 255; z = +!r.a; }, sub = (x, k, store = true) => { const s = r.a - x - k; cy = +(s < 0); z = +!(s & 255); if (store) r.a = s & 255; };
    const go2 = name => { const v = prims[name](m.v, r.a, r.l, m.f); r.a = v & 255; r.l = 99; cycles += 4; if (v & ASKED) { cy = v >> 9 & 1; z = +!r.a; } else { cy = 1; z = 1; } };
    switch (op) {
      case 'ld': case 'ldh': set(a[0], get(a[1])); break; case 'add': add(get(v), 0); break; case 'adc': add(get(v), cy); break; case 'sub': sub(get(v), 0); break; case 'sbc': sub(get(v), cy); break; case 'cp': sub(get(v), 0, false); break;
      case 'and': r.a &= get(v); cy = 0; z = +!r.a; break; case 'or': r.a |= get(v); cy = 0; z = +!r.a; break; case 'xor': r.a ^= get(v); cy = 0; z = +!r.a; break;
      case 'inc': case 'dec': { const x = get(a[0]) + (op === 'inc' ? 1 : -1) & 255; set(a[0], x); z = +!x; break; } case 'srl': case 'rl': case 'rr': { const x = get(v), o = op === 'srl' ? 0 : cy; cy = op === 'rl' ? x >> 7 : x & 1; const s = op === 'rl' ? x << 1 & 255 | o : x >> 1 | o << 7; set(v, s); z = +!s; break; } case 'cpl': r.a ^= 255; break; case 'rlca': cy = r.a >> 7; r.a = (r.a << 1 | cy) & 255; z = 0; break; case 'bit': z = +!(get(v) >> +a[0] & 1); break;
      case 'jp': if (!at.has(v)) { go2(v); if (!calls.length) return cycles; pc = calls.pop(); break; }
      case 'jr': if (a.length === 1 || { z, nz: !z, c: cy, nc: !cy }[a[0]]) { cycles++; pc = at.get(v); if (pc === undefined) throw Error('no label ' + v); } break;
      case 'call': if (at.has(v)) { calls.push(pc); pc = at.get(v); } else go2(v); break; case 'ret': if (!calls.length) return cycles; pc = calls.pop(); break; default: throw Error('gbc? ' + l);
    }
  }
  throw Error('no end');
}
const size = (lines, target) => lines.filter(l => !l.endsWith(':')).reduce((s, l) => s + (target === 'nes' ? nesCost(...l.split(' ')) : gbCost(l))[1], 0);
// A branch that is too far becomes the opposite one over a jump (6502, as tools/asm.js does) or a jp (Game Boy).
const OPPOSITE = { beq: 'bne', bne: 'beq', bcc: 'bcs', bcs: 'bcc', bmi: 'bpl', bpl: 'bmi' };
function relax(lines, target) {
  for (let extra = 0; ;) {
    const at = new Map(); let pc = 0, far = -1;
    for (const l of lines) if (l.endsWith(':')) at.set(l.slice(0, -1), pc); else pc += size([l], target);
    pc = 0;
    for (const [i, l] of lines.entries()) {
      if (l.endsWith(':')) continue; const [op, arg = ''] = l.split(' '), n = size([l], target); pc += n;
      if (target === 'nes' ? OPPOSITE[op] : op === 'jr') { const d = at.get(arg.split(',').pop()) - pc; if (d < -128 || d > 127) { far = i; break; } }
    }
    if (far < 0) return lines;
    const [op, arg] = lines[far].split(' '), over = 'far' + ++extra;
    lines = target === 'nes' ? lines.toSpliced(far, 1, `${OPPOSITE[op]} ${over}`, 'jmp ' + arg, over + ':') : lines.toSpliced(far, 1, 'jp ' + arg);
  }
}
module.exports = { ASKED, nes, gbc, size, relax };
