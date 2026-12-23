#!/usr/bin/env node
// An NES 2.0 file for MMC5: nes.js [--prg 256|1024] [--ram 8|32] [--battery] out.nes vm.bin forth.img chr.bin [data.bin]
//   PRG ROM, 8 KB banks: 0 and 1 the image (8000), 2 what data.bin starts with (C000),
//   3 the image's high part (E000), the VM (F000) and the vectors, 4.. the rest of data.bin. Filled up to a power of two,
//   and the last bank is bank 3 again, as the MMC5 starts with its last bank at E000. Bank 30 holds the optional prompt.
//   Large data files keep the slots for banks 30/31 empty; bank 31 and the last bank mirror 3.
//   CHR ROM: chr.bin, filled up to a power of two. PRG-RAM 8 or 32 KB, volatile or, with --battery, kept by one: 6000
// NMI and IRQ go to the words of these names in forth.sym, or to the VM's rti.
const fs = require('fs');
const args = process.argv.slice(2), files = [];
let prgKB, ramKB = 8, battery = false;
while (args.length) {
  const arg = args.shift();
  if (arg === '--prg') {
    prgKB = Number(args.shift());
    if (![256, 1024].includes(prgKB)) throw Error('--prg must be 256 or 1024 KB');
  } else if (arg === '--ram') {
    ramKB = Number(args.shift());
    if (![8, 32].includes(ramKB)) throw Error('--ram must be 8 or 32 KB');
  } else if (arg === '--battery') battery = true;
  else if (arg.startsWith('--')) throw Error('unknown option ' + arg);
  else files.push(arg);
}
if (files.length < 4 || files.length > 5) throw Error('usage: nes.js [--prg 256|1024] [--ram 8|32] [--battery] out.nes vm.bin forth.img chr.bin [data.bin]');
const [outFile, vmFile, imgFile, chrFile, dataFile] = files;
const vm = fs.readFileSync(vmFile), img = fs.readFileSync(imgFile), chr = fs.readFileSync(chrFile);
const data = dataFile ? fs.readFileSync(dataFile) : Buffer.alloc(0), K8 = 0x2000;
if (img.length > 2 * K8) throw Error('image over 16 KB');
if (vm.length > 0xFFA) throw Error('VM over F000..FFF9');
const sym = Object.fromEntries(fs.readFileSync(imgFile.replace(/\.img$/, '.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const pow2 = n => 2 ** Math.ceil(Math.log2(n));

const extra = Math.ceil(Math.max(0, data.length - K8) / K8);
const PROMPT = 30;
const banks = (prgKB ?? (dataFile ? 256 : 32)) / 8;
if (4 + extra > (banks === 128 ? banks - 1 : PROMPT)) throw Error("data exceeds available banks");
if (banks === 128) {
  const reserved = data.subarray((PROMPT - 3) * K8, (PROMPT - 1) * K8);
  if (reserved.some(byte => byte !== 0)) throw Error('data overlaps reserved PRG banks 30/31');
}
const prg = Buffer.alloc(banks * K8);
img.copy(prg, 0);
data.copy(prg, 2 * K8, 0, K8);
if (extra) data.copy(prg, 4 * K8, K8);
const bankFile = imgFile.replace(/\.img$/, '.bank');
if (fs.existsSync(bankFile)) {
  if (banks <= PROMPT) throw Error('no bank 30 in 32 KB');
  const prompt = fs.readFileSync(bankFile);
  if (prompt.length > K8) throw Error('prompt over 8 KB');
  prompt.copy(prg, PROMPT * K8);
}
const fixed = prg.subarray(3 * K8, 4 * K8);
fs.readFileSync(imgFile.replace(/\.img$/, '.high')).copy(fixed, 0);
vm.copy(fixed, 0x1000);
fixed.writeUInt16LE(sym.NMI ?? 0xF000, 0x1FFA);
fixed.writeUInt16LE(0xF001, 0x1FFC);
fixed.writeUInt16LE(sym.IRQ ?? 0xF000, 0x1FFE);
if (banks > 32) fixed.copy(prg, 31 * K8);
fixed.copy(prg, prg.length - K8);
const chrRom = Buffer.alloc(pow2(Math.max(1, Math.ceil(chr.length / K8))) * K8);
chr.copy(chrRom);

const head = Buffer.alloc(16);
head.write('NES\x1A', 0, 'latin1');
head[4] = prg.length / 0x4000;    // PRG ROM, 16 KB units
head[5] = chrRom.length / K8;     // CHR ROM, 8 KB units
if (prg.length / 0x4000 > 64 || chrRom.length / K8 > 128) throw Error('over 1 MB of PRG or CHR, the most an MMC5 has');
head[6] = battery ? 0x52 : 0x50;  // mapper 5, low nibble
head[7] = 0x08;                   // NES 2.0; mapper high nibble 0
head[10] = (ramKB === 32 ? 9 : 7) << (battery ? 4 : 0); // PRG-RAM, 64 << shift: low half volatile, high half with a battery
head[12] = 0;                     // NTSC
head[15] = 0x01;                  // standard NES controllers
fs.writeFileSync(outFile, Buffer.concat([head, prg, chrRom]));
fs.copyFileSync(imgFile.replace(/\.img$/, '.mlb'), outFile.replace(/\.nes$/, '.mlb'));
console.log(`${outFile}: PRG ${prg.length >> 10} KB, CHR ${chrRom.length >> 10} KB, image ${img.length} bytes, data ${data.length}`);
