#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/cart
mkdir -p "$OUT"
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2],K8=8192;
const data=Buffer.alloc(124*K8),chr=Buffer.alloc(1024*1024);
for(let bank=2;bank<127;bank++){
  if(bank===3||bank===30||bank===31)continue;
  const at=bank===2?0:(bank-3)*K8;
  data[at]=bank;data[at+K8-1]=bank^255;
}
for(let bank=0;bank<1024;bank++){
  chr[bank*1024]=bank&255;chr[bank*1024+1]=bank>>8;
}
fs.writeFileSync(out+'/data.bin',data);fs.writeFileSync(out+'/chr.bin',chr);
NODE
node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$OUT/cart.img" forth/forth/core.fth forth/forth/cart-test.fth
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/cart.nes" "$OUT/vm.bin" "$OUT/cart.img" "$OUT/chr.bin" "$OUT/data.bin"
