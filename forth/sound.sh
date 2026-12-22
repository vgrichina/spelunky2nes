#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/gen/forth
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node ../compiler/sound-bank.js ../build/sound/effects.bin "$OUT" ../build/sound
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/sound.img" forth/core.fth forth/lang.fth forth/sound.fth forth/music.fth forth/sound-demo.fth
node tools/nes.js "$OUT/sound.nes" "$OUT/vm.bin" "$OUT/sound.img" chr/font.chr "$OUT/sound-data.bin"
