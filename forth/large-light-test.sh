#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
ROWS=${1:-55}
OUT=build/engine/light-$ROWS
mkdir -p "$OUT"
node forth/tools/test-art.js "$OUT" --rows "$ROWS"
node forth/tools/large-light.js "$OUT"
node - "$OUT" "$ROWS" <<'NODE'
const fs=require('fs'),out=process.argv[2],rows=Number(process.argv[3]),K8=8192;
const data=Buffer.alloc(9*K8),test=fs.readFileSync(out+'/test-data.bin');
test.copy(data);
const bank=data.subarray(8*K8),radii2=[-1,1,4,9,16,20,25,36,42,49];
let offset=0x900;
for(const [shape,r2] of radii2.entries())for(let dy=0;dy<16;dy++)bank[0x300+shape*16+dy]=r2<dy*dy?255:Math.floor(Math.sqrt(r2-dy*dy));
for(let r=1;r<=12;r++){
  const points=[];
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r*r&&(r===1||x*x+y*y>(r-1)*(r-1)))points.push([x,y]);
  points.sort((a,b)=>a[0]*a[0]+a[1]*a[1]-b[0]*b[0]-b[1]*b[1]||a[1]-b[1]||a[0]-b[0]);
  const i=176+r;
  bank[i]=(0xc000+offset)&255;bank[0x100+i]=(0xc000+offset)>>8;bank[0x200+i]=points.length;
  for(const [x,y] of points){bank[offset++]=x+16;bank[offset++]=y+16;}
}
for(let dy=0;dy<=12;dy++)bank[0x400+dy]=Math.floor(Math.sqrt(144-dy*dy));
test.copy(bank,0x500,0,1024);
if(offset>8192)throw Error('geometric light tables overflow');
fs.writeFileSync(out+'/light-data.bin',data);
const hex=n=>n.toString(16).toUpperCase();
const demo=fs.readFileSync('forth/forth/light-demo.fth','utf8').replace('2A COLS C! 22 ROWS C!\n  1A0 MAXX ! 150 MAXY ! 160 MAXLX ! 130 MAXLY !','HOME '+hex(rows)+' LEVEL-ROWS DROP');
fs.writeFileSync(out+'/light-demo.fth',demo);
NODE
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/cross.js --release --bank forth/forth/area-load.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/light.img" \
  forth/forth/core.fth forth/forth/lang.fth "$OUT/engine-header.fth" "$OUT/light-hooks.fth" "$OUT/engine-light.fth" forth/forth/area-test-home.fth forth/forth/area-load.fth "$OUT/light.fth" "$OUT/light-demo.fth"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/light.nes" "$OUT/vm.bin" "$OUT/light.img" "$OUT/test.chr" "$OUT/light-data.bin"
