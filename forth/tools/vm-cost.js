#!/usr/bin/env node
'use strict';
// node forth/tools/vm-cost.js: what a Forth word costs on the NES, in cycles and bytes, measured in player/nes.js. Three ways:
//   pasted     what tools/cross.js makes of a colon word: the VM's code for each opcode, a call is jsr
//   threaded   cross.js --threaded: a list of addresses that the VM at F000 runs
//   direct     the same with a VM that enters machine code at once (directVM of forth/stitch/vm.js, a trial; the game has the VM of forth/vm)
// Files go to build/vm-cost. The numbers in forth/PLAN.md are from here.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '../..'), out = path.join(root, 'build/vm-cost'), at = f => path.join(out, f), F = path.join(root, 'forth');
const CASES = [['call of an empty colon word', 'EMPTY'], ['call of an empty native word', 'NOTHING'], ['.. in another bank, as cross.js --bank does it', 'OTHER'], ['.. in another bank and back, IG_FAR', 'FAR'], ['a number, and DROP', '1234 DROP'], ['DROP', 'DROP', '1234'],
  ['VAR @ and DROP', 'VAR @ DROP'], ['address on the stack: @', '@', 'VAR'], ['7 VAR C!', '7 VAR C!'], ['+', '+', '1 2'], ['=', '=', '1 2'], ['DUP', 'DUP', '1'],
  ['0 IF .. THEN, jumps', 'IF THEN', '0'], ['1 IF .. THEN, goes on', 'IF THEN', '1'], ['VAR @ 1 + VAR !', 'VAR @ 1 + VAR !'], ['VAR C@ 2 = IF 5 VAR C! THEN, no', 'VAR C@ 2 = IF 5 VAR C! THEN', '0 VAR !'],
  ['one turn of FOR NEXT, 10 turns / 10', '10 FOR NEXT']];
fs.mkdirSync(out, { recursive: true });
const words = CASES.map(([, text, before = ''], i) => `: T${i}  MARK ${before} MARK ${text} MARK ;\n`).join('') + ': BARE MARK MARK ;\n';
const far = fs.readFileSync(path.join(root, 'forth/forth/item-call.fth'), 'latin1'), code = n => new RegExp(`^CODE ${n}\\b[^]*?^END-CODE\\n`, 'm').exec(far)[0];   // the game's far call; its door is NOTHING, the bank stays
fs.writeFileSync(at('base.fth'), 'CODE PAD\n  .rep 255\n  nop\n  .end\n  rts\nEND-CODE\nVARIABLE VAR\nCODE MARK\n  rts\nEND-CODE\nCODE NOTHING\n  rts\nEND-CODE\nCODE READY\n  jsr PAD\n  sei\n  lda #$40\n  sta $4017\n  lda #0\n  sta $2000\n  sta $2001\n  rts\nEND-CODE\n: HANG BEGIN AGAIN ;\n' +
  'VARIABLE MAPPER_BANK\nVARIABLE IG_BLOCK_AT\nCODE HOME\n  lda #$82\n  sta MAPPER_BANK\n  sta $5116\n  rts\nEND-CODE\nCODE OTHER\n  jsr HOME\n  jmp NOTHING\nEND-CODE\n' + code('IG_BANK') +
  code('IG_FAR').replace('lda #$DF', 'lda #>NOTHING').replace('tya', 'lda #<NOTHING-1') + 'CODE FAR\n  lda #$82\n  ldy #0\n  jmp IG_FAR\nEND-CODE\n');
fs.writeFileSync(at('cases.fth'), ': EMPTY ;\n' + words + `: MAIN COLD READY ${CASES.map((_, i) => 'T' + i).join(' ')} BARE HANG ;\n`);
const node = (...a) => execFileSync(process.execPath, a, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
node('forth/tools/hex.js', 'forth/vm/6502.hex', at('vm.bin'), 'F000');
const plainVM = fs.readFileSync(at('vm.bin'));
function run(name, flags) {
  fs.writeFileSync(at('vm.bin'), name === 'direct' ? require('../stitch/vm').directVM(plainVM) : plainVM);
  node('forth/tools/cross.js', '--release', ...flags, 'forth/vm/6502.hex', at('vm.bin'), at(name + '.img'), 'forth/forth/core.fth', 'forth/forth/lang.fth', at('base.fth'), at('cases.fth'));
  fs.writeFileSync(at('empty.chr'), Buffer.alloc(8192));
  node('forth/tools/nes.js', at(name + '.nes'), at('vm.bin'), at(name + '.img'), at('empty.chr'));
  const sym = Object.fromEntries(fs.readFileSync(at(name + '.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)])), marks = [];
  const n = require('../../player/nes')(fs.readFileSync(at(name + '.nes')), { fast: true, watch: [sym.MARK], onExec() { marks.push(n.cycles); } });
  for (let i = 0; i < 20; i++) n.frame();
  if (marks.length !== 3 * CASES.length + 2) throw Error(`${name}: ${marks.length} marks`);
  const bare = marks.at(-1) - marks.at(-2);
  return CASES.map((c, i) => marks[3 * i + 2] - marks[3 * i + 1] - bare);
}
const pasted = run('pasted', []), threaded = run('threaded', ['--threaded', at('cases.fth')]), direct = run('direct', ['--direct', '--threaded', at('cases.fth')]);
console.log('cycles'.padEnd(44) + 'pasted'.padStart(9) + 'threaded'.padStart(10) + 'direct'.padStart(9));
CASES.forEach(([name], i) => { const d = /\/ 10$/.test(name) ? 10 : 1; console.log(name.padEnd(44) + String(pasted[i] / d).padStart(9) + String(threaded[i] / d).padStart(10) + String(direct[i] / d).padStart(9)); });
