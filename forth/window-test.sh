#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/windows
mkdir -p "$OUT"
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/test-art.js "$OUT"
node - "$OUT" <<'NODE'
const fs=require('fs'),{packFrames}=require('./forth/tools/pack-frames');
const out=process.argv[2],art='build/art/mines/window/';
const pages=JSON.parse(fs.readFileSync('build/art/mines/sprite-pages.json'));
const data=Buffer.alloc((pages.length+2)*8192);
fs.readFileSync(out+'/test-data.bin').copy(data);
for(const {page:i} of pages){
  const suffix=i?'-'+i:'',load=name=>fs.readFileSync(art+name+suffix+'.bin');
  const bank=packFrames(load('frames'),{banks:load('frame-banks'),slots:load('frame-slots'),masks:load('frame-masks')});
  bank.copy(data,(i+2)*8192);
}
fs.writeFileSync(out+'/window-data.bin',data);
const chr=Buffer.alloc(128*1024);
fs.readFileSync(out+'/test.chr').copy(chr);
for(let i=0;i<12;i++){
  const file=fs.readFileSync(art+'schr'+(i?'-'+i:'')+'.bin');
  if(file.length!==8192)throw Error('wrong sprite CHR length');
  file.copy(chr,32768+i*8192);
}
fs.writeFileSync(out+'/window.chr',chr);
NODE
node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$OUT/window.img" \
  forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/test-hud.fth \
  forth/forth/objects.fth forth/forth/collide.fth forth/forth/draw.fth forth/forth/window-demo.fth
node forth/tools/nes.js "$OUT/window.nes" "$OUT/vm.bin" "$OUT/window.img" "$OUT/window.chr" "$OUT/window-data.bin"
