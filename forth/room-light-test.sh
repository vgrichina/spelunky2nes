#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/room-light
mkdir -p "$OUT/legacy" "$OUT/banked"
node forth/tools/test-art.js "$OUT" --rows 42
node forth/tools/room-light.js "$OUT/legacy" --baseline
node forth/tools/room-light.js "$OUT/banked"
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2],K8=8192;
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
for(let d=0;d<=160;d++){
  const r=(96-64*Math.min(.9,d/160))/8;
  let best=1;
  for(let i=2;i<10;i++)if(Math.abs(Math.sqrt(radii2[i])-r)<Math.abs(Math.sqrt(radii2[best])-r))best=i;
  bank[0x410+d]=best;
}
test.copy(bank,0x500,0,1024);
if(offset>0xd00)throw Error('light tables overflow cache');
fs.writeFileSync(out+'/light-data.bin',data);
const demo=fs.readFileSync('forth/forth/room-light-demo.fth','utf8');
fs.writeFileSync(out+'/legacy/demo.fth',demo.replaceAll(/\bLIGHT_(?:ENTER|LEAVE|LOAD_TABLES)\b/g,'').replaceAll('LIGHT_COMMIT_DIRTY','PREPARE_DIRTY'));
fs.writeFileSync(out+'/banked/demo.fth',demo);
NODE
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
F=forth/forth
for mode in legacy banked; do
  B="$OUT/$mode"
  BANKS=
  if [ "$mode" = banked ]; then BANKS="$F/room-light-banks.fth"; fi
  node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$B/light.img"     "$F/core.fth" "$F/lang.fth" "$B/engine-header.fth" "$B/light-hooks.fth" "$B/engine-light.fth" $BANKS "$B/light.fth" "$F/shake-test-request.fth" "$B/demo.fth"
  node forth/tools/nes.js --prg 1024 --ram 32 "$B/light.nes" "$OUT/vm.bin" "$B/light.img" "$OUT/test.chr" "$OUT/light-data.bin"
done
