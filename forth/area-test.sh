#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/areas
mkdir -p "$OUT"
node forth/tools/test-art.js "$OUT"
node - "$OUT" <<'NODE'
const fs=require('fs'),{areas,packAreaData}=require('./forth/tools/area-data'),{packFrames}=require('./forth/tools/pack-frames');
const out=process.argv[2],src=fs.readFileSync(out+'/test-data.bin'),tiles=fs.readFileSync(out+'/test.chr'),data=Buffer.alloc(118*8192),chr=Buffer.alloc(1024*1024);
function bank(prg){return data.subarray((prg===2?0:prg-3)*8192,(prg===2?1:prg-2)*8192);}
for(const hud of [0,127,191])tiles.copy(chr,hud*4096,0,4096);
const bases=[32,144,20,116,20];
const frames=Buffer.alloc(31+12),parts=[0,0xc1,0xc1,0xc1,0x41,0x81];
frames[0]=6;
for(let i=0;i<6;i++){
  const at=13+i*5;frames.writeUInt16LE(at,1+i*2);
  frames.set([1,0,parts[i],i&3,0],at);
}
const relative=Buffer.from([8,9,10,11,255,255]),slots=Buffer.from([0,7,7,7,255,255]),masks=Buffer.from([0,0,0,0,32,64]);
for(const a of areas){
  const base=bases[a.area],start=a.chr4K+(a.area===0?1:0);
  tiles.copy(chr,start*4096,4096,3*4096);
  const pal=Buffer.from(src.subarray(0x500,0x520));
  // Distinct palette, same geometric map.
  pal[1]=[17,21,25,29,33][a.area];
  const flags=Buffer.from(src.subarray(0x540,0x640));flags[16]=0x40+a.area;
  const frameBanks=Array.from({length:a.frameCount},(_,i)=>a.frameFirst+i);
  const packed=packAreaData(a.area,{looks:src.subarray(0,1280),palette:pal,kindFlags:flags,spriteBase:base,frameBanks,base:src,localBankBase:1});
  // The geometric map fixture begins at C600, so copy it after the flags.
  src.copy(packed,0x600,0x600,0x1200);
  packed.copy(bank(a.prg));
  for(const frameBank of frameBanks)packFrames(frames,{banks:relative,slots,masks,base}).copy(bank(frameBank));
  for(let b=0;b<12;b++)for(let y=0;y<16;y++){
    const at=(a.region*256+base+b)*1024+(y>>3)*16+(y&7);
    const p=1+(a.area+b)%3;
    chr[at]=p&1?0x7e:0;chr[at+8]=p&2?0x7e:0;
  }
}
fs.writeFileSync(out+'/area-data.bin',data);fs.writeFileSync(out+'/area.chr',chr);
NODE
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/cross.js --release --bank forth/forth/area-load.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/area.img" \
  forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/area-test-home.fth forth/forth/area-load.fth forth/forth/test-hud.fth \
  forth/forth/objects.fth forth/forth/collide.fth forth/forth/draw.fth forth/forth/area-demo.fth
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/area.nes" "$OUT/vm.bin" "$OUT/area.img" "$OUT/area.chr" "$OUT/area-data.bin"
