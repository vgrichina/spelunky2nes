'use strict';
// The same source without forth/stitch, on the console (player/nes.js): 'vm' as lists that the VM at F000 runs, 'cross' as tools/cross.js
// compiles colon words, 'fast' with FAST: for each. machine(way, common, programs, fields) builds one ROM with all programs; programs: [text, word]. run(i, state) gives the
// cycles, less those of an empty program, and leaves the results in state: { f, v } by the names that forth/stitch uses (X_L, X_H ..), fields of creature 5.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '../..'), F = path.join(root, 'forth/forth'), TABLES = 0x500, SLOT = 5, hex = n => n.toString(16).toUpperCase().padStart(4, '0');
// The VM with a shorter way to machine code: a cell below 8000 (code in ROM, less 8000) is called at once. 18 bytes, colon calls 2 cycles dearer
const directVM = vm => {
  const at = a => a - 0xF000, put = (a, was, now) => { const i = at(a); if (vm.subarray(i, i + was.length).some((v, k) => v !== was[k])) throw Error('the VM has changed at ' + hex(a)); Buffer.from(now).copy(vm, i); };
  const end = 0xF000 + vm.length;
  put(0xF094, [0xD0, 0xCA], [0xD0, 0xC8]);             // dispatch: bne call - 2
  put(0xF05E, [0, 0], [0x10, 0x7A]);                   // bpl F0DA
  put(0xF0DA, [0, 0, 0], [0x4C, end & 255, end >> 8]); // jmp direct
  return Buffer.concat([vm, Buffer.of(0x09, 0x80, 0x85, 0xF3, 0xA9, 0xF0, 0x48, 0xA9, 0x7B, 0x48, 0x6C, 0xF2, 0x00)]);   // direct: ora #80; sta W+1; push next - 1; jmp (W)
};
module.exports = (way, common, programs, fields, { code = '', watch, page = true } = {}) => {
  programs = [...programs, [': NOTHING ;', 'NOTHING']];   // its cycles are the cost of getting there
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'forth-')), at = f => path.join(d, f), node = (...a) => execFileSync(process.execPath, a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  fs.writeFileSync(at('base.fth'), `HEX\n${fields.map((n, i) => `${hex(TABLES + 16 * i)} CONSTANT ${n}\n`).join('')}${[0, 1, 2, 3].map(i => `${hex(0x40 + i)} CONSTANT P${i}\n`).join('')}${(page ? [...Array(16)] : []).map((_, i) => `${hex(0x44 + i)} CONSTANT T${i}\n${hex(0x54 + i)} CONSTANT Q${i}\n${hex(0x64 + i)} CONSTANT S${i >> 1}${'LH'[i & 1]}\n`).join('')}DECIMAL\nVARIABLE THIS\nVARIABLE WHICH\nVARIABLE GO
CODE BEGINS\n  rts\nEND-CODE\nCODE ENDS\n  rts\nEND-CODE\nCODE READY\n  sei\n  lda #$40\n  sta $4017\n  lda #0\n  sta $2000\n  sta $2001\n  rts\nEND-CODE\n${code}`);
  if (way === 'fast') programs = programs.map(([t, w]) => [t.replace(/^: /gm, 'FAST: '), w]);
  fs.writeFileSync(at('text.fth'), common + '\n' + programs.map(([text, word], i) => `${text}\n: PROGRAM${i} ${word} ;\n`).join(''));
  fs.writeFileSync(at('main.fth'), programs.map((_, i) => `: RUN${i} PROGRAM${i} ;\n`).join('') + `: MAIN COLD READY ${programs.map((_, i) => `['] RUN${i} DROP`).join(' ')} 0 GO C! BEGIN GO C@ IF WHICH @ BEGINS EXECUTE ENDS 0 GO C! THEN AGAIN ;\n`);
  fs.writeFileSync(at('chr'), Buffer.alloc(8192));
  node('forth/tools/hex.js', 'forth/vm/6502.hex', at('vm.bin'), 'F000');
  if (way === 'direct' || way === 'inline') fs.writeFileSync(at('vm.bin'), directVM(fs.readFileSync(at('vm.bin'))));
  node('forth/tools/cross.js', '--release', ...['vm', 'direct', 'inline'].includes(way) ? ['--threaded', at('text.fth')] : [], ...way === 'direct' || way === 'inline' ? ['--' + way] : [], 'forth/vm/6502.hex', at('vm.bin'), at('a.img'), path.join(F, 'core.fth'), path.join(F, 'lang.fth'), at('base.fth'), at('text.fth'), at('main.fth'));
  node('forth/tools/nes.js', at('a.nes'), at('vm.bin'), at('a.img'), at('chr'));
  const sym = Object.fromEntries(fs.readFileSync(at('a.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)])), rom = fs.readFileSync(at('a.nes')); fs.rmSync(d, { recursive: true });
  let start = 0, spent = null; const seen = watch && sym[watch.word];
  const n = require('../../player/nes')(rom, { fast: true, watch: [sym.BEGINS, sym.ENDS, ...seen ? [seen] : []], onExec(pc) { if (pc === sym.BEGINS) start = n.cycles; else if (pc === sym.ENDS) spent = n.cycles - start; else watch.go(n.ram); } });
  for (let i = 0; i < 5; i++) n.frame();
  const place = k => { const [, name, slot] = /^(.*?)(?:@(\d+))?$/.exec(k); if (slot !== undefined) { const i = fields.indexOf(name); return i >= 0 ? TABLES + 16 * i + Number(slot) : sym[name] + Number(slot); } const i = fields.indexOf(k); if (i >= 0) return TABLES + 16 * i + SLOT; const m = /^(.*)_([LH])$/.exec(k); return sym[k] ?? (m && sym[m[1]] !== undefined ? sym[m[1]] + (m[2] === 'H') : (() => { throw Error('no place for ' + k); })()); };
  const go = (i, state) => {
    n.ram[sym.THIS] = SLOT; for (const part of ['f', 'v']) for (const [k, v] of Object.entries(state[part])) n.ram[place(k)] = v;
    spent = null; const xt = sym['RUN' + i] - 2; n.ram[sym.WHICH + 1] = xt >> 8; n.ram[sym.WHICH] = xt & 255; n.ram[sym.GO] = 1;   // a single byte says go
    for (let guard = 0; spent === null || n.ram[sym.GO]; guard++) { n.instruction(); if (guard > 3e5) throw Error('no end'); }
    for (const part of ['f', 'v']) for (const k of Object.keys(state[part])) state[part][k] = n.ram[place(k)];
    return spent;
  };
  const base = go(programs.length - 1, { f: {}, v: {} });
  return Object.assign((i, state) => go(i, state) - base, { sym });
};
module.exports.directVM = directVM;
