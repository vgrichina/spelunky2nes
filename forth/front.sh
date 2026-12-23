#!/bin/sh
# Standalone front-end fixture cartridge and bank 80 export.
set -eu
cd "$(dirname "$0")/.."
OUT=build/hero/front
mkdir -p "$OUT"
node forth/tools/front-pack.js "$OUT"
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/cross.js --release --bank forth/forth/front-screen.fth --bank forth/forth/front-state.fth --bank forth/forth/front-save.fth --bank forth/forth/front-ending.fth --bank forth/forth/front-flow.fth --bank forth/forth/front-entry.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/front.img" \
  forth/forth/core.fth forth/forth/lang.fth "$OUT/front-config.fth" forth/forth/front-screen.fth forth/forth/front-state.fth forth/forth/front-save.fth forth/forth/front-ending.fth forth/forth/front-flow.fth forth/forth/front-entry.fth forth/forth/front-demo.fth
node - "$OUT" <<'NODE'
const fs=require('node:fs'),path=require('node:path'),out=process.argv[2],p=n=>path.join(out,n);
const sym=Object.fromEntries(fs.readFileSync(p('front.sym'),'utf8').trim().split('\n').map(line=>[line.slice(5),parseInt(line,16)]));
const code=fs.readFileSync(p('front.bank')),bank=Buffer.alloc(8192,0xff),entries=['FR_LOAD','FR_TEXT_FIELD','FR_NUMBER_FIELD','FR_SAMPLE_PAD','FR_BEGIN','FR_TICK','FR_NV_LOAD','FR_NV_SAVE','FR_ADD_STATS','FR_INSERT_SCORE'];
if(code.length>0x1fc0)throw Error('front code overlaps entry table');
code.copy(bank);
entries.forEach((name,i)=>{const at=0x1fe0+i*3;bank[at]=0x4c;bank.writeUInt16LE(sym[name],at+1);});
const forthEntries=['FR_FORTH_BEGIN','FR_FORTH_TICK','FR_FORTH_RESTORE','FR_FORTH_STATS','FR_FORTH_SCORE'];
forthEntries.forEach((name,i)=>{const at=0x1fc0+i*5;bank.set([5,0,0x4c,sym[name]&255,sym[name]>>8],at);});
fs.writeFileSync(p('front-80.bin'),bank);
const data=fs.readFileSync(p('front-data.bin'));bank.copy(data,(80-3)*8192);fs.writeFileSync(p('front-data.bin'),data);
NODE
# The normal compiler's single switched bank artifact belongs at 80, not 30.
mv "$OUT/front.bank" "$OUT/front-code.bin"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/front.nes" "$OUT/vm.bin" "$OUT/front.img" "$OUT/front.chr" "$OUT/front-data.bin"

# 32 KB nonvolatile PRG-RAM, bank 1 tail is the journal. Other banks are work RAM.
node - "$OUT/front.nes" <<'NODE'
const fs=require('node:fs'),p=process.argv[2],rom=fs.readFileSync(p);rom[6]|=2;rom[10]=0x90;fs.writeFileSync(p,rom);
// The cross compiler calls its singly linked bank 30. Relocate debugger labels too.
const labels=p.replace(/\.nes$/,'.mlb');
const text=fs.readFileSync(labels,'utf8').replace(/NesPrgRom:([0-9A-F]+):/g,(match,hex)=>{
  const address=parseInt(hex,16);
  return address>=30*8192&&address<31*8192?`NesPrgRom:${(address+50*8192).toString(16).toUpperCase()}:`:match;
});
fs.writeFileSync(labels,text);
NODE
