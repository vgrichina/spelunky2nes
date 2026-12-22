#!/usr/bin/env node
// An NES 2.0 file for MMC5: nes.js out.nes vm.bin forth.img chr.bin [data.bin]
//   PRG ROM, 8 KB banks: 0 and 1 the image (8000), 2 what data.bin starts with (C000),
//   3 the image's high part (E000), the VM (F000) and the vectors, 4.. the rest of data.bin. Filled up to a power of two,
//   and the last bank is bank 3 again, as the MMC5 starts with its last bank at E000. With data there are 32 banks; bank 30 holds the optional prompt.
//   CHR ROM: chr.bin, filled up to a power of two.  PRG-RAM 8 KB, volatile: 6000
// NMI and IRQ go to the words of these names in forth.sym, or to the VM's rti.
const fs = require('fs');
const [outFile, vmFile, imgFile, chrFile, dataFile] = process.argv.slice(2);
const vm = fs.readFileSync(vmFile), img = fs.readFileSync(imgFile), chr = fs.readFileSync(chrFile);
const data = dataFile ? fs.readFileSync(dataFile) : Buffer.alloc(0), K8 = 0x2000;
if (img.length > 2 * K8) throw Error('image over 16 KB');
if (vm.length > 0xFFA) throw Error('VM over F000..FFF9');
const sym = Object.fromEntries(fs.readFileSync(imgFile.replace(/\.img$/, '.sym'), 'latin1').trim().split('\n').map(l => [l.slice(5), parseInt(l, 16)]));
const pow2 = n => 2 ** Math.ceil(Math.log2(n));

const extra = Math.ceil(Math.max(0, data.length - K8) / K8);
const PROMPT = 30;
if (4 + extra > PROMPT) throw Error("data exceeds available banks");
const prg = Buffer.alloc((dataFile ? 32 : 4) * K8);
const bankFile = imgFile.replace(/\.img$/, '.bank');
if (fs.existsSync(bankFile)) { if (!dataFile) throw Error('no bank 30 in 32 KB'); fs.readFileSync(bankFile).copy(prg, PROMPT * K8); }
img.copy(prg, 0);
data.copy(prg, 2 * K8, 0, K8);
if (extra) data.copy(prg, 4 * K8, K8);
const fixed = prg.subarray(3 * K8, 4 * K8);
fs.readFileSync(imgFile.replace(/\.img$/, '.high')).copy(fixed, 0);
vm.copy(fixed, 0x1000);
fixed.writeUInt16LE(sym.NMI ?? 0xF000, 0x1FFA);
fixed.writeUInt16LE(0xF001, 0x1FFC);
fixed.writeUInt16LE(sym.IRQ ?? 0xF000, 0x1FFE);
fixed.copy(prg, prg.length - K8);
const chrRom = Buffer.alloc(pow2(Math.max(1, Math.ceil(chr.length / K8))) * K8);
chr.copy(chrRom);

const head = Buffer.alloc(16);
head.write('NES\x1A', 0, 'latin1');
head[4] = prg.length / 0x4000;    // PRG ROM, 16 KB units
head[5] = chrRom.length / K8;     // CHR ROM, 8 KB units
if (prg.length / 0x4000 > 64 || chrRom.length / K8 > 128) throw Error('over 1 MB of PRG or CHR, the most an MMC5 has');
head[6] = 0x50;                   // mapper 5, low nibble
head[7] = 0x08;                   // NES 2.0; mapper high nibble 0
head[10] = 0x07;                  // PRG-RAM 64 << 7 = 8 KB, volatile
head[12] = 0;                     // NTSC
head[15] = 0x01;                  // standard NES controllers
fs.writeFileSync(outFile, Buffer.concat([head, prg, chrRom]));
fs.copyFileSync(imgFile.replace(/\.img$/, '.mlb'), outFile.replace(/\.nes$/, '.mlb'));
console.log(`${outFile}: PRG ${prg.length >> 10} KB, CHR ${chrRom.length >> 10} KB, image ${img.length} bytes, data ${data.length}`);
