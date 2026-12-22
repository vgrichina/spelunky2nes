// A small 6502 assembler for CODE words, used by cross.js. One instruction a line:
//   loop:  lda (P),y      \ comment
//          sta $5C00+I*32,x
//          bne loop
// Numbers: 12 $0C %1100 'c'. Names: labels of this word, constants and variables of the
// Forth source, and CODE words. < and > take the low or high byte of the rest.
// A branch that is too far becomes the opposite branch over a jmp. .rep 30 ... .end repeats lines, I counts from 0. .byte a b c puts bytes.
const T = {};
// mode order: imp acc imm zp zpx zpy abs abx aby inx iny ind rel
const M = ['imp', 'acc', 'imm', 'zp', 'zpx', 'zpy', 'abs', 'abx', 'aby', 'inx', 'iny', 'ind', 'rel'];
const LEN = { imp: 1, acc: 1, imm: 2, zp: 2, zpx: 2, zpy: 2, abs: 3, abx: 3, aby: 3, inx: 2, iny: 2, ind: 3, rel: 2 };
`adc -- -- 69 65 75 -- 6D 7D 79 61 71|and -- -- 29 25 35 -- 2D 3D 39 21 31|asl -- 0A -- 06 16 -- 0E 1E
bcc .. .. .. .. .. .. .. .. .. .. .. .. 90|bcs .. .. .. .. .. .. .. .. .. .. .. .. B0|beq .. .. .. .. .. .. .. .. .. .. .. .. F0
bit -- -- -- 24 -- -- 2C|bmi .. .. .. .. .. .. .. .. .. .. .. .. 30|bne .. .. .. .. .. .. .. .. .. .. .. .. D0
bpl .. .. .. .. .. .. .. .. .. .. .. .. 10|bvc .. .. .. .. .. .. .. .. .. .. .. .. 50|bvs .. .. .. .. .. .. .. .. .. .. .. .. 70
brk 00|clc 18|cld D8|cli 58|clv B8|cmp -- -- C9 C5 D5 -- CD DD D9 C1 D1|cpx -- -- E0 E4 -- -- EC|cpy -- -- C0 C4 -- -- CC
dec -- -- -- C6 D6 -- CE DE|dex CA|dey 88|eor -- -- 49 45 55 -- 4D 5D 59 41 51|inc -- -- -- E6 F6 -- EE FE|inx E8|iny C8
jmp -- -- -- -- -- -- 4C -- -- -- -- 6C|jsr -- -- -- -- -- -- 20|lda -- -- A9 A5 B5 -- AD BD B9 A1 B1
ldx -- -- A2 A6 -- B6 AE -- BE|ldy -- -- A0 A4 B4 -- AC BC|lsr -- 4A -- 46 56 -- 4E 5E|nop EA
ora -- -- 09 05 15 -- 0D 1D 19 01 11|pha 48|php 08|pla 68|plp 28|rol -- 2A -- 26 36 -- 2E 3E|ror -- 6A -- 66 76 -- 6E 7E
rti 40|rts 60|sbc -- -- E9 E5 F5 -- ED FD F9 E1 F1|sec 38|sed F8|sei 78|sta -- -- -- 85 95 -- 8D 9D 99 81 91
stx -- -- -- 86 -- 96 8E|sty -- -- -- 84 94 -- 8C|tax AA|tay A8|tsx BA|txa 8A|txs 9A|tya 98`.split(/[|\n]/).forEach(l => {
  const [op, ...c] = l.split(' ');
  T[op] = {};
  c.forEach((h, i) => { if (/^[0-9A-F]{2}$/.test(h)) T[op][M[i]] = parseInt(h, 16); });
});

// lines: [text, line number]. org: where the code will be. lookup(name): a number or undefined
function assemble(name, lines, org, lookup) {
  const src = [];
  for (let i = 0; i < lines.length; i++) {               // .rep
    const m = /^\s*\.rep\s+(\d+)/.exec(lines[i][0]);
    if (!m) { src.push([...lines[i], 0]); continue; }
    let end = i + 1;
    while (!/^\s*\.end/.test(lines[end]?.[0] ?? '.end')) end++;
    for (let k = 0; k < +m[1]; k++) for (let j = i + 1; j < end; j++) src.push([...lines[j], k]);
    i = end;
  }
  const labels = new Map(), out = [], far = new Set();
  let was = -1;
  // pass 1 finds the labels. Then again until no branch had to grow; the last one is pass 3
  for (let pass = 1; pass < 4; pass = pass === 1 ? 2 : pass === 3 ? 4 : far.size === was ? 3 : 2) {
    was = far.size;
    out.length = 0;
    for (const [k, [raw, n, I]] of src.entries()) {
      const fail = s => { throw Error(`${name}, line ${n}: ${s}: ${raw.trim()}`); };
      let s = raw.replace(/(^|\s)\\(\s.*)?$/, '').trim();
      const lab = /^([A-Za-z_]\w*):\s*/.exec(s);
      if (lab) {
        if (pass === 1 && labels.has(lab[1])) fail('label twice');
        labels.set(lab[1], org + out.length); s = s.slice(lab[0].length);
      }
      if (!s) continue;
      const term = t => {
        if (/^\$[0-9A-Fa-f]+$/.test(t)) return parseInt(t.slice(1), 16);
        if (/^%[01]+$/.test(t)) return parseInt(t.slice(1), 2);
        if (/^\d+$/.test(t)) return +t;
        if (/^'.'$/.test(t)) return t.charCodeAt(1);
        if (t === 'I') return I;
        if (labels.has(t)) return labels.get(t);
        const v = lookup(t);
        if (v !== undefined) return v;
        if (pass === 1) return 0xFFFF;                   // a label further on: never zero page
        return fail('unknown name ' + t);
      };
      const expr = e => {
        if (e[0] === '<') return expr(e.slice(1)) & 255;
        if (e[0] === '>') return expr(e.slice(1)) >> 8 & 255;
        const p = e.match(/'.'|[$%]?\w+\??|[-+*|]/g);
        if (!p || p.join('') !== e) fail('bad operand');
        const prod = [];                                 // * first, then + - | from the left
        for (let i = 0; i < p.length; i++) prod.push(p[i] === '*' ? prod.pop() * term(p[++i]) : /^[-+|]$/.test(p[i]) ? p[i] : term(p[i]));
        let v = prod[0];
        for (let i = 1; i < prod.length; i += 2) v = prod[i] === '+' ? v + prod[i + 1] : prod[i] === '-' ? v - prod[i + 1] : v | prod[i + 1];
        return v;
      };
      const [, op, rest = ''] = /^(\S+)\s*(.*)$/.exec(s);
      if (op === '.byte') { for (const e of rest.split(/\s+/)) out.push(expr(e) & 255); continue; }
      const modes = T[op];
      if (!modes) fail('no such instruction');
      const a = rest.replace(/\s+/g, '');
      let mode, v = 0, m;
      if (a === '') mode = 'imp';
      else if (a === 'a') mode = 'acc';
      else if (modes.rel !== undefined) {
        mode = 'rel'; v = expr(a) - (org + out.length + 2);
        if (pass === 2 && (v < -128 || v > 127)) far.add(k);
        if (far.has(k)) { const to = expr(a); out.push(modes.rel ^ 0x20, 3, 0x4C, to & 255, to >> 8 & 255); continue; }
        if (pass === 3 && (v < -128 || v > 127)) fail('branch too far');
      } else if (a[0] === '#') { mode = 'imm'; v = expr(a.slice(1)); if (pass === 3 && (v > 255 || v < -128)) fail('over a byte'); }
      else if ((m = /^\((.*),x\)$/.exec(a))) { mode = 'inx'; v = expr(m[1]); }
      else if ((m = /^\((.*)\),y$/.exec(a))) { mode = 'iny'; v = expr(m[1]); }
      else if ((m = /^\((.*)\)$/.exec(a))) { mode = 'ind'; v = expr(m[1]); }
      else {
        m = /^(.*?)(,[xy])?$/.exec(a); v = expr(m[1]);
        const ix = m[2] ? m[2][1] : '', zp = 'zp' + ix, ab = ix ? 'ab' + ix : 'abs';
        mode = v < 256 && modes[zp] !== undefined ? zp : ab;
      }
      if (/^in[xy]$/.test(mode) && pass === 3 && v > 255) fail('not in zero page');
      if (modes[mode] === undefined) fail('no such mode');
      out.push(modes[mode], ...(LEN[mode] > 1 ? [v & 255] : []), ...(LEN[mode] > 2 ? [v >> 8 & 255] : []));
    }
  }
  return Buffer.from(out);
}
module.exports = { assemble, T };
