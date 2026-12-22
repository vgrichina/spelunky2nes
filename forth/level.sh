#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/engine/forth
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node tools/test-art.js "$OUT"
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/level.img" forth/core.fth forth/lang.fth forth/engine.fth forth/test-hud.fth forth/demo.fth
node tools/nes.js "$OUT/level.nes" "$OUT/vm.bin" "$OUT/level.img" "$OUT/test.chr" "$OUT/test-data.bin"
