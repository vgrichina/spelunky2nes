#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/ram
mkdir -p "$OUT"
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/test-art.js "$OUT"
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2],data=Buffer.alloc(16384);
fs.readFileSync(out+'/test-data.bin').copy(data);data[8192]=0xa6;
fs.writeFileSync(out+'/ram-data.bin',data);
NODE
node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$OUT/ram.img" \
  forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/test-hud.fth forth/forth/ram-test.fth
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/ram.nes" "$OUT/vm.bin" "$OUT/ram.img" "$OUT/test.chr" "$OUT/ram-data.bin"
