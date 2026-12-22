#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/engine/forth
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node tools/test-art.js "$OUT" --integration
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/integration.img" forth/core.fth forth/lang.fth forth/engine.fth forth/collide.fth forth/objects.fth forth/draw.fth forth/integration-demo.fth
node tools/nes.js "$OUT/integration.nes" "$OUT/vm.bin" "$OUT/integration.img" "$OUT/integration.chr" "$OUT/integration-data.bin"
