#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/water
mkdir -p "$OUT"
# Reuse the original geometric regional fixture; no external art.
sh forth/area-test.sh
cp build/engine/areas/area.chr "$OUT/water.chr"
cp build/engine/areas/nes-colours.bin "$OUT/nes-colours.bin"
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2],data=fs.readFileSync('build/engine/areas/area-data.bin');
const bank=(73-3)*8192;
data[bank+0xc00+2*42+3]=1; // opaque above
data[bank+0xc00+3*42+3]=0; // transparent below
data[bank+0x505]=6;
fs.writeFileSync(out+'/water-data.bin',data);
NODE
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/cross.js --release --bank forth/forth/area-load.fth --bank forth/forth/water-load.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/water.img" \
  forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/area-test-home.fth forth/forth/area-load.fth forth/forth/test-hud.fth \
  forth/forth/objects.fth forth/forth/collide.fth forth/forth/draw.fth forth/forth/water.fth forth/forth/water-load.fth forth/forth/water-demo.fth
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/water.nes" "$OUT/vm.bin" "$OUT/water.img" "$OUT/water.chr" "$OUT/water-data.bin"
