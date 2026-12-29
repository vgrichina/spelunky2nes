'use strict';
// The same source through tools/cross.js, the compiler of the released game (NES only): the stack stays, whole words are called.
// Fields are a record at THIS; a byte is a cell. Returns a routine that runs the real bytes and counts cycles, like sim.js.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process'), { T } = require('../tools/asm');
const root = path.join(__dirname, '../..'), THIS = 0x7400;
const COST = { imm: [2, 2], zp: [3, 2], zpx: [4, 2], abs: [4, 3], abx: [4, 3], aby: [4, 3], inx: [6, 2], iny: [5, 2], rel: [2, 2] };
module.exports = (source, entry, order) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'now-')), run = (...a) => execFileSync('node', a, { cwd: root, stdio: 'pipe' }); let at = 0;
  const text = source.replace(/PRIM .*/, '').replace(/([BW])FIELD\s+(\S+)/g, (_, k, n) => { const s = `: ${n} THIS @ ${at} + ;\n`; at += k === 'W' ? 2 : 1; return s; }).replace(/[BW]VAR\s+(\S+)/g, 'VARIABLE $1\n')
    .replace(/\$([0-9A-F]+)/g, (_, h) => parseInt(h, 16)).replace(/1 CXOR/g, '1 SWAP -').replace(/RANDOM C@ 0</g, 'RANDOM C@ 128 AND')
    .replace(/(?<=\s)(C\+|C-|CAND|C=|CU<|&&)(?=\s)/g, w => ({ 'C+': '+', 'C-': '-', CAND: 'AND', 'C=': '=', 'CU<': 'U<', '&&': 'AND' })[w]);
  fs.writeFileSync(d + '/a.fth', `VARIABLE THIS\nCODE SOLID?\n  rts\nEND-CODE\n${text}\n: MAIN ${entry} ;\n`);
  run('forth/tools/hex.js', 'forth/vm/6502.hex', d + '/vm.bin', 'F000'); run('forth/tools/cross.js', '--release', 'forth/vm/6502.hex', d + '/vm.bin', d + '/a.img', 'forth/forth/core.fth', 'forth/forth/lang.fth', d + '/a.fth');
  const img = fs.readFileSync(d + '/a.img'), sym = new Map(fs.readFileSync(d + '/a.sym', 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l.slice(0, 4), 16)])); fs.rmSync(d, { recursive: true });
  const table = new Map(); for (const [op, modes] of Object.entries(T)) if (typeof modes === 'object') for (const [m, n] of Object.entries(modes)) table.set(n, [op, m]);
  // where our words begin: after the shared ones, which are not counted in the size
  const first = Math.min(...[...source.matchAll(/^: (\S+)|FIELD\s+(\S+)/gm)].map(m => sym.get(m[1] ?? m[2])).filter(a => a >= 0x8000)), size = 0x8000 + img.length - (first - 2);
  const go = (m, prims) => {
    const M = new Uint8Array(65536); M.set(img, 0x8000); const names = Object.keys(m.v).filter(n => !/^P\d$/.test(n)), place = n => sym.get(n.replace(/_[LH]$/, '')) + (n.endsWith('_H') ? 1 : 0);
    M[sym.get('THIS')] = THIS & 255; M[sym.get('THIS') + 1] = THIS >> 8; order.forEach((n, i) => M[THIS + i] = m.f[n]); names.forEach(n => M[place(n)] = m.v[n]);
    let a = 0, x = 0x80, y = 0, c = 0, z = 0, n = 0, pc = sym.get(entry), cycles = 0; const st = [], nz = v => { v &= 255; z = +!v; n = v >> 7; return v; }, w = p => M[p & 255] | M[p + 1 & 255] << 8, add = v => { const s = a + v + c; c = +(s > 255); a = nz(s); };
    for (let guard = 0; guard++ < 1e5;) {
      const o = M[pc], l = M[pc + 1], v = l | M[pc + 2] << 8;
      if (pc === sym.get('SOLID?')) { const p = { P2: M[x], P3: M[x + 1], P0: M[x + 2], P1: M[x + 3] }; x += 2; M[x] = M[x + 1] = prims.SOLID_(p); cycles += 6; pc = st.pop(); continue; }
      if (o === 0x20) { st.push(pc + 3); pc = v; cycles += 6; continue; } if (o === 0x4C) { pc = v; cycles += 3; continue; }
      if (o === 0x60) { cycles += 6; if (!st.length) { order.forEach((k, i) => m.f[k] = M[THIS + i]); names.forEach(k => m.v[k] = M[place(k)]); return cycles; } pc = st.pop(); continue; }
      const e = table.get(o); if (!e) throw Error('opcode ' + o.toString(16)); const [op, mode] = e, cost = COST[mode];
      if (!cost) { const plain = { dex: () => { x = nz(x - 1); }, inx: () => { x = nz(x + 1); }, dey: () => { y = nz(y - 1); }, iny: () => { y = nz(y + 1); }, clc: () => { c = 0; }, sec: () => { c = 1; }, tya: () => { a = nz(y); }, tay: () => { y = nz(a); }, txa: () => { a = nz(x); }, tax: () => { x = nz(a); }, pha: () => { st.push(a); cycles++; }, pla: () => { a = nz(st.pop()); cycles += 2; } }[op]; if (!plain) throw Error(op + ' ' + mode); plain(); cycles += 2; pc++; continue; }
      cycles += cost[0]; pc += cost[1];
      const ad = { zp: l, zpx: l + x & 255, abs: v, abx: v + x, aby: v + y, inx: mode === 'inx' ? w(l + x) : 0, iny: mode === 'iny' ? w(l) + y : 0 }[mode], g = mode === 'imm' ? l : M[ad];
      const br = f => { if (f) { cycles++; pc += l << 24 >> 24; } };
      switch (op) {
        case 'lda': a = nz(g); break; case 'ldy': y = nz(g); break; case 'ldx': x = nz(g); break; case 'sta': M[ad] = a; if (mode === 'abx' || mode === 'aby' || mode === 'iny') cycles++; break; case 'sty': M[ad] = y; break; case 'stx': M[ad] = x; break;
        case 'adc': add(g); break; case 'sbc': add(g ^ 255); break; case 'and': a = nz(a & g); break; case 'ora': a = nz(a | g); break; case 'eor': a = nz(a ^ g); break; case 'cmp': c = +(a >= g); nz(a - g); break;
        case 'inc': M[ad] = nz(g + 1); cycles += 2; break; case 'dec': M[ad] = nz(g - 1); cycles += 2; break;
        case 'beq': br(z); break; case 'bne': br(!z); break; case 'bcc': br(!c); break; case 'bcs': br(c); break; case 'bmi': br(n); break; case 'bpl': br(!n); break; default: throw Error(op);
      }
    }
    throw Error('no end');
  };
  return { go, size };
};
