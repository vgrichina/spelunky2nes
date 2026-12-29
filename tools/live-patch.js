'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { assemble } = require('../forth/tools/asm');
const { build } = require('./live-machine');

const near = address => address < 0xC000 || address >= 0xE000;
const jump = address => [0x4C, address & 255, address >> 8];
const gateway = [
  // Only the switching code uses these two development registers. No value
  // has to survive a JSR in either register, so calls can nest.
  'sta $401A', 'php', 'pla', 'sta $401B', 'lda $06CE', 'pha',
  'lda #BANK', 'sta $06CE', 'sta $5116',
  'lda $401B', 'pha', 'lda $401A', 'plp', 'jsr TARGET',
  'sta $401A', 'php', 'pla', 'sta $401B', 'pla', 'sta $06CE', 'sta $5116',
  'lda $401B', 'pha', 'lda $401A', 'plp', 'rts',
].map((line, i) => [line, i + 1]);

// marker ':' or 'FAST:' compiles the words that way, whatever the file says
function install(machine, file, requested, marker) {
  if (path.extname(file ?? '') !== '.fth' || !requested.length) throw Error('use | fast | slow FILE.fth WORD...');
  const names = [...new Set(requested.map(name => name.toUpperCase()))];
  const { words, constants, meta } = machine;
  for (const name of names) {
    if (name === 'MAIN') throw Error('MAIN owns the live step boundary');
    if (meta.protectedWords.includes(name)) throw Error(`${name} runs in NMI or IRQ`);
    if (!Object.hasOwn(words, name)) throw Error(`${name} has no linked body. Inlined words cannot be replaced`);
  }
  const directory = fs.mkdtempSync(path.join(build, 'live', 'compile-'));
  const config = path.join(directory, 'overlay.json');
  if (marker) {
    let text = fs.readFileSync(file, 'latin1');
    for (const name of names) {
      const start = new RegExp(`^(FAST:|:)(?=\\s+${name.replace(/\W/g, '\\$&')}\\s)`, 'mi');
      if (!start.test(text)) throw Error(`${file} has no colon word ${name}`);
      text = text.replace(start, marker);
    }
    file = path.join(directory, 'words.fth');
    fs.writeFileSync(file, text, 'latin1');
  }
  const image = path.join(directory, 'word.img');
  const bytes = path.join(directory, 'word.bank');
  const references = path.join(directory, 'word.refs');
  const imports = Object.fromEntries(Object.entries(constants).map(([name, value]) => [name, ['const', value]]));
  const active = machine.patches.flat();
  const planned = [];
  const created = new Map();
  const summary = [];
  let nextCode = 0xC000;
  for (const change of active) {
    if (change.allocation === 'code') nextCode = Math.max(nextCode, change.address + change.bytes.length);
  }

  function write(address, bank, data, allocation, name) {
    const banks = bank === 3 && address >= 0xE000 ? new Set([3, 31, meta.prgBanks - 1]) : [bank];
    for (const page of banks) {
      const old = Array.from(data, (_, i) => machine.read(address + i, 1, page));
      planned.push({ address, bank: page, old, bytes: Array.from(data), allocation, name });
    }
  }

  function gate(word) {
    const id = `${word.bank}:${word.address}`;
    if (created.has(id)) return created.get(id);
    for (const [low, high] of meta.gateRanges) {
      let address = low;
      for (const change of [...active, ...planned]) {
        if (change.allocation === 'gate' && change.address >= low && change.address < high) {
          address = Math.max(address, change.address + change.bytes.length);
        }
      }
      const body = assemble('live far call', gateway, address + 2,
        name => ({ BANK: word.bank | 128, TARGET: word.address })[name]);
      if (address + 2 + body.length > high) continue;
      write(address, 3, Buffer.concat([Buffer.of(5, 0), body]), 'gate');
      created.set(id, address + 2);
      return address + 2;
    }
    throw Error('development far-call space is full. Undo an earlier change');
  }

  function compile(name, origin, bank, binding = {}) {
    const symbols = { ...imports };
    for (const [key, word] of Object.entries(words)) {
      const address = near(word.address) || word.bank === bank ? word.address : binding[key] ?? 0xE002;
      symbols[key] = ['code', address];
    }
    const end = origin < 0xC000 ? 0xC000 : origin < 0xE000 ? 0xE000 : 0xFFFA;
    fs.writeFileSync(config, JSON.stringify({ origin, end, select: name, imports: symbols }));
    const result = spawnSync(process.execPath, ['forth/tools/cross.js', '--release', '--overlay', config, 'forth/vm/6502.hex',
      'build/live/game/vm.bin', image, 'forth/forth/core.fth', 'forth/forth/lang.fth', file], { encoding: 'utf8', timeout: 2000 });
    if (result.status !== 0) throw Error(result.stderr?.match(/^Error: (.*)$/m)?.[1] ?? result.error?.message ?? result.stderr?.trim() ?? 'cross compiler failed');
    const binary = fs.readFileSync(bytes);
    if (binary.length < 3 || binary.readUInt16LE() !== 5) throw Error(`${file} does not define ${name}`);
    return { binary, refs: JSON.parse(fs.readFileSync(references)) };
  }

  try {
    for (const name of names) {
      const original = words[name];
      // Size once at the expansion origin to avoid crossing the end of a
      // crowded bank during the trial compile. Compile again at the final PC.
      const trial = compile(name, nextCode, meta.patchBank);
      const expanded = trial.binary.length - 2 > original.size;
      if (expanded && original.size < 3) throw Error(`${name} is too short for a far jump`);
      const origin = expanded ? nextCode : original.address - 2;
      const bank = expanded ? meta.patchBank : original.bank;
      const binding = {};
      for (const ref of trial.refs) {
        const target = words[ref];
        if (target && !near(target.address) && target.bank !== bank) binding[ref] = gate(target);
      }
      const { binary } = compile(name, origin, bank, binding);
      if (expanded) {
        write(origin, bank, binary, 'code', name);
        write(original.address, original.bank, jump(gate({ address: origin + 2, bank })));
        nextCode += binary.length;
      } else {
        if (binary.length - 2 > original.size) throw Error(`${name} grew after relocation`);
        write(original.address, original.bank, binary.subarray(2));
      }
      summary.push(`${name}: ${binary.length - 2} bytes ${expanded ? 'in bank ' + bank : 'in place'}`);
    }
    machine.patch(planned);
    return summary.join('\n');
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

module.exports = { install };
