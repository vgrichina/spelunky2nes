'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { assemble } = require('../forth/tools/asm');

const [game, release] = process.argv.slice(2);
const out = path.dirname(game);
const prompt = path.join(out, 'prompt');
const bankSize = 0x2000, nesHeader = 16, promptBank = 30;
const promptRam = 0xDC00, dictionary = 0xDD00;
const symbols = file => Object.fromEntries(fs.readFileSync(file, 'latin1').trimEnd().split('\n')
  .map(line => [line.slice(5), parseInt(line, 16)]));
const offset = (bank, address) => nesHeader + bank * bankSize + (address & 0x1FFF);
const rom = fs.readFileSync(release);
const gameSymbols = symbols(path.join(game, 'game.sym'));
const parts = fs.readFileSync(path.join(game, 'game.parts'), 'latin1').trimEnd().split('\n')
  .map(line => { const [part, address, ...name] = line.split(' '); return [name.join(' '), +part, parseInt(address, 16)]; });
const banks = [null, null, null, 21, 18, 19, 20, 25, 26, 27, 5, 28, 29, 7];
const sizes = JSON.parse(fs.readFileSync(path.join(game, 'game.sizes')));
const words = Object.fromEntries(parts.map(([name, part, address]) => [name, {
  address, bank: banks[part] ?? (address < 0xC000 ? address >> 13 & 1 : 3), size: sizes[name],
}]));
const constants = Object.fromEntries(Object.entries(gameSymbols).filter(([name]) => !Object.hasOwn(words, name)));
const creatureLabels = Object.fromEntries([[15, 'mobs'], [16, 'mobs-big'], [17, 'mobs-giant'],
  [23, 'mobs-shop'], [24, 'mobs-boulder']].map(([bank, file]) => {
  const labels = [];
  for (const line of fs.readFileSync(path.join(game, 'mobs', file + '.mlb'), 'latin1').split('\n')) {
    const match = /^NesPrgRom:([\dA-F]+):[^:]+:(.+)$/.exec(line);
    if (!match) continue;
    const at = parseInt(match[1], 16) - promptBank * bankSize;
    if (at >= 0 && at < bankSize) labels.push([0xC000 + at, match[2]]);
  }
  return [bank, labels.sort((a, b) => b[0] - a[0])];
}));

fs.writeFileSync(prompt + '.json', JSON.stringify({
  origin: 0xC000, end: promptRam, ram: promptRam, ramEnd: dictionary, dictionary, headers: true, entry: 'LIVE_POLL',
  roots: ": ; ON-ERROR . U. ? .S WORDS DUMP HEX DECIMAL DEPTH BASE HERE FIND EXECUTE +! < > MIN MAX NEGATE NIP ROT 2DUP 2DROP * CONSTANT BUFFER VARIABLE RUN".split(' '),
}));
execFileSync(process.execPath, ['forth/tools/cross.js', '--overlay', prompt + '.json', 'forth/vm/6502.hex',
  path.join(game, 'vm.bin'), prompt + '.img', ...['core', 'lang', 'prompt', 'live'].map(name => 'forth/forth/' + name + '.fth')], { stdio: 'inherit' });
const resident = fs.readFileSync(prompt + '.bank');
const residentSymbols = symbols(prompt + '.sym');
const pos = offset(promptBank, 0xC000);
if (rom.subarray(pos, pos + bankSize).some(Boolean)) throw Error('PRG bank 30 is occupied');
resident.copy(rom, pos);
rom[offset(promptBank, residentSymbols.LIVE_X)] = 0x80;

const cold = fs.readFileSync(prompt + '.img');
// VP, DP, LATEST and the error handler are the only game header entries the prompt needs.
for (const at of [0, 4, 6, 22]) cold.copy(rom, nesHeader + at, at, at + 2);
const fixedStart = 0xE000 + fs.statSync(path.join(game, 'game.high')).size;
const main = words.MAIN;
const mainStart = offset(main.bank, main.address);
const play = words['PLAY-STEP'].address;
const playCall = Buffer.from([0x20, play & 255, play >> 8]);
const patchAt = rom.subarray(mainStart, mainStart + main.size).indexOf(playCall);
if (patchAt < 0 || rom[mainStart + patchAt + 3] !== 0x4C) {
  throw Error('MAIN no longer calls PLAY-STEP at the end of its loop');
}
const stub = [
  'lda $06CE', 'pha', 'lda #$9E', 'sta $06CE', 'sta $5116', 'jsr POLL',
  'pla', 'sta $06CE', 'sta $5116', 'jmp PLAY',
];
const code = assemble('live poll bridge', stub.map((line, index) => [line, index + 1]), fixedStart,
  name => ({ POLL: residentSymbols.LIVE_POLL, PLAY: play })[name]);
if (fixedStart + code.length >= 0xFFFA) throw Error('no room for the live prompt bridge');
const prgBanks = rom[4] * 2;
const patchBank = [126, 125, 124, 123].find(bank => bank < prgBanks - 1 &&
  !rom.subarray(offset(bank, 0xC000), offset(bank, 0xC000) + bankSize).some(Boolean));
if (patchBank === undefined) throw Error('no empty development PRG bank');
const interrupt = JSON.parse(fs.readFileSync(path.join(game, 'game.interrupts')));
const gateRanges = [[fixedStart + code.length + 1, 0xFFFA], [interrupt.highEnd, 0xF000]];
const protectedWords = interrupt.words;
for (const bank of new Set([3, 31, prgBanks - 1])) code.copy(rom, offset(bank, fixedStart));
for (const bank of main.bank === 3 ? new Set([3, 31, prgBanks - 1]) : [main.bank]) {
  rom.writeUInt16LE(fixedStart, offset(bank, main.address + patchAt + 1));
}

const title = Buffer.alloc(32);
title.write('MINES DEVELOPMENT');
fs.writeFileSync('build/mines-dev.nes', Buffer.concat([rom, title]));
fs.writeFileSync('build/mines-dev.json', JSON.stringify({
  constants, words, creatureLabels, boundary: fixedStart, afterPoll: fixedStart + 15, callable: fixedStart + code.length,
  promptRam, promptBank, patchBank, gateRanges, protectedWords, prgBanks, rom: require('node:crypto').createHash('sha256').update(rom).digest('hex'),
}));
