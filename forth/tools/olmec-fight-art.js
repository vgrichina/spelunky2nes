#!/usr/bin/env node
'use strict';
// Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
// node forth/tools/olmec-fight-art.js OUT: the pictures of the real room and of Olmec for his test ROM (forth/olmec.sh), from build/art/olmec and
// OUT/pack (compiler/olmec-pack.js). PRG 2: looks and palette, the map comes from the test; 89: his maps; 88: his logic; 117: Olmec's sprite page.
const fs = require('fs'), { packFrames } = require('./pack-frames');
const out = process.argv[2], K8 = 8192, PACK = out + '/pack/', art = 'build/art/olmec/', read = f => fs.readFileSync(f), json = f => JSON.parse(read(f));
const layout = json(PACK + 'overlay-layout.json'), area = json(art + 'area-layout.json'), f = layout.frames[3];
const data = Buffer.alloc((118 - 2) * K8), put = (b, bank) => b.copy(data, bank === 2 ? 0 : (bank - 3) * K8);   // bank 3 is the VM's
read(art + 'looks.bin').copy(data); read(art + 'pal.bin').copy(data, 0x500);
put(read(PACK + 'overlay-map-89.bin'), 89); put(read(out + '/olmec-88.bin'), 88);
const { page, source } = require('./olmec-sprites').olmecSprites();
const load = name => read(art + 'window/' + name + '-' + page + '.bin'), FRAMES = 117;
put(packFrames(load('frames'), { base: area.windowBankBase1K, banks: load('frame-banks'), slots: load('frame-slots'), masks: load('frame-masks') }), FRAMES);
fs.writeFileSync(out + '/overlay-data.bin', data);
const chr = Buffer.alloc(1 << 20); read(PACK + 'overlay-region.chr').copy(chr, 128 * 4096);
chr.fill(0, 191 * 4096, 191 * 4096 + 16);                     // the engine's test text clears the bar with tile 0
fs.writeFileSync(out + '/overlay.chr', chr);
const hex = (n, v) => `${v.toString(16)} CONSTANT ${n}`;
fs.writeFileSync(out + '/fight-sprites.fth', source, 'latin1');
fs.writeFileSync(out + '/overlay-addresses.fth', ['HEX', hex('TEST_TILE_BASE', 0xC000 + f.tileOffset), hex('TEST_INDEX_BASE', 0xC000 + f.indexOffset), hex('TEST_DICT_BASE', 0xC000 + f.dictionaryOffset),
  hex('TEST_CHR_BASE', f.chrBase), hex('PACK_BANK', 0x80 | f.prgBank), hex('OF_SPRITEBASE', area.windowBankBase1K), hex('OF_FRAMES', 0x80 | FRAMES), 'DECIMAL', ''].join('\n'));
