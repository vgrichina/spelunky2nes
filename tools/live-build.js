'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { assemble } = require('../forth/tools/asm');
const bridge = require('./live-bridge');

const args = process.argv.slice(2);
const checkOnly = args[0] === '--check';
const [game, release, olmec] = checkOnly ? args.slice(1) : args;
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
const banks = [null, null, null, 21, 18, 19, 20, 25, 26, 27, 5, 28, 29, 7, 123, 123, 124];
const sizes = JSON.parse(fs.readFileSync(path.join(game, 'game.sizes')));
const words = Object.fromEntries(parts.map(([name, part, address]) => [name, {
  address, bank: banks[part] ?? (address < 0xC000 ? address >> 13 & 1 : 3), size: sizes[name],
}]));
for (const [name, door] of [['PUT_CHAIN', 'DRAW_COLD_CHAIN'], ['EFFECTS_FROM', 'DRAW_COLD_EFFECTS'], ['H_LEASH', 'BALL_LEASH'], ['BALL_PULLS', 'BALL_TUG']]) {
  if (words[door]) words[name].entry = words[door].address;
}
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
  path.join(game, 'vm.bin'), prompt + '.img', ...['core', 'lang', 'prompt', 'live'].map(name => 'forth/forth/' + name + '.fth')],
{ stdio: checkOnly ? ['ignore', 'pipe', 'inherit'] : 'inherit' });
const resident = fs.readFileSync(prompt + '.bank');
const residentSymbols = symbols(prompt + '.sym');
const pos = offset(promptBank, 0xC000);
if (rom.subarray(pos, pos + bankSize).some(Boolean)) throw Error('PRG bank 30 is occupied');
resident.copy(rom, pos);
rom[offset(promptBank, residentSymbols.LIVE_X)] = 0x80;

const cold = fs.readFileSync(prompt + '.img');
// VP, DP, LATEST and the error handler are the only game header entries the prompt needs.
for (const at of [0, 4, 6, 22]) cold.copy(rom, nesHeader + at, at, at + 2);
const fixedEnd = 0xE000 + fs.statSync(path.join(game, 'game.high')).size;
const play = words['PLAY-STEP'].address;
const prgBanks = rom[4] * 2;
const fixedBanks = new Set([3, 31, prgBanks - 1]);
function redirectStep(bank, loop, end, step, name) {
  const start = offset(bank, loop);
  const call = Buffer.from([0x20, step & 255, step >> 8]);
  const at = rom.subarray(start, offset(bank, end)).indexOf(call);
  if (at < 0 || rom[start + at + 3] !== 0x4C) throw Error(`${name} no longer calls its step at the end of its loop`);
  for (const page of bank === 3 ? fixedBanks : [bank]) rom.writeUInt16LE(bridge.origin, offset(page, loop + at + 1));
}
const main = words.MAIN;
redirectStep(main.bank, main.address, main.address + main.size, play, 'MAIN');
const olmecBank = 91;
const fight = olmec ? symbols(path.join(olmec, 'olmec-game.sym')) : null;
if (fight) redirectStep(olmecBank, fight['L-PLAY'], fight['OLMEC-GAME'], fight['L-STEP'], 'L-PLAY');
const mirror = constants.MAPPER_BANK;
const mapperCode = Buffer.of(0x8D, mirror & 255, mirror >> 8, 0x8D, 0x16, 0x51, 0x60);
const mapper = [words.MOBS_BANK, words.RAM_ALIAS].find(w => {
  if (!w || !(w.address < 0xA000 && w.bank === 0 || w.address >= 0xE000 && w.bank === 3)) return false;
  const start = offset(w.bank === 3 ? prgBanks - 1 : 0, w.address);
  return rom.subarray(start, start + mapperCode.length).equals(mapperCode);
});
if (!mapper) throw Error('live prompt needs a fixed C000 mapper that preserves Y');
const compile = (name, lines, origin, names) => assemble(name,
  lines.map((line, i) => [line, i + 1]), origin, n => names[n]);
const residentEntry = 0xC000 + resident.length;
const poll = compile('live poll', ['tya', 'pha', 'jsr POLL'], residentEntry, { POLL: residentSymbols.LIVE_POLL });
const afterPoll = residentEntry + poll.length;
// RTS from the fixed mapper restores the bank and enters the native step. The
// original caller's return address stays below the step address on the stack.
const resume = compile('resume game step', [
  'pla', 'tay',
  ...(fight ? [`cmp #${olmecBank | 128}`, 'bne mines', 'lda #>FIGHT', 'pha', 'lda #<FIGHT', 'jmp next', 'mines:'] : []),
  'lda #>PLAY', 'pha', 'lda #<PLAY', 'next: pha', 'tya', 'jmp MAP',
], afterPoll, { PLAY: play - 1, FIGHT: fight && fight['L-STEP'] - 1, MAP: mapper.address });
const code = compile('live poll bridge', ['ldy MIRROR', 'lda #PROMPT', 'jsr MAP', 'jmp RESIDENT'], bridge.origin,
  { MIRROR: mirror, PROMPT: promptBank | 128, MAP: mapper.address, RESIDENT: residentEntry });
const at = offset(0, bridge.origin), reserved = rom.subarray(at, at + bridge.bytes);
const occupied = reserved.findIndex(Boolean), room = occupied < 0 ? reserved.length : occupied;
if (code.length > room) throw Error(`live prompt bridge needs ${code.length} fixed bytes, ${room} reserved bytes are free`);
const used = resident.length + poll.length + resume.length;
if (used > promptRam - 0xC000) throw Error(`live prompt needs ${used} code bytes, bank ${promptBank} has ${promptRam - 0xC000}`);
poll.copy(rom, offset(promptBank, residentEntry));
resume.copy(rom, offset(promptBank, afterPoll));
code.copy(rom, at);
const patchBank = [126, 125, 124, 123].find(bank => bank < prgBanks - 1 &&
  !rom.subarray(offset(bank, 0xC000), offset(bank, 0xC000) + bankSize).some(Boolean));
if (patchBank === undefined) throw Error('no empty development PRG bank');
const interrupt = JSON.parse(fs.readFileSync(path.join(game, 'game.interrupts')));
const gateRanges = [[0x4800, 0x4C00]]; // memory that only the development emulator has: player/nes.js
const protectedWords = interrupt.words;
console.log(`Live prompt bridge: ${code.length} of ${room} reserved fixed bytes; bank ${promptBank}: ${used} of ${promptRam - 0xC000} code bytes`);
if (checkOnly) return;

const title = Buffer.alloc(32);
title.write('MINES DEVELOPMENT');
fs.writeFileSync('build/mines-dev.nes', Buffer.concat([rom, title]));
fs.writeFileSync('build/mines-dev.json', JSON.stringify({
  constants, words, creatureLabels, boundary: bridge.origin, afterPoll, callable: 0x0200, // host calls stop at the OAM buffer address
  steps: { game: play, olmec: fight?.['L-STEP'] },
  promptRam, promptBank, patchBank, gateRanges, protectedWords, prgBanks, olmecBank: fight ? olmecBank : undefined,
  rom: require('node:crypto').createHash('sha256').update(rom).digest('hex'),
}));
