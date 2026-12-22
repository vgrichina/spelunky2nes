#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/engine/forth
mkdir -p "$OUT/items-art"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node tools/test-art.js "$OUT/items-art" --stress
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/items.img" forth/core.fth forth/lang.fth forth/engine.fth forth/collide.fth forth/objects.fth forth/items.fth forth/items-test.fth
node tools/nes.js "$OUT/items.nes" "$OUT/vm.bin" "$OUT/items.img" "$OUT/items-art/stress.chr" "$OUT/items-art/stress-data.bin"
