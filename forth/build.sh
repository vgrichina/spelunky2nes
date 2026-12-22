#!/bin/sh
# Build the standalone Forth ROMs, with and without the development prompt.
set -eu
cd "$(dirname "$0")"
mkdir -p ../build/engine/forth
OUT=../build/engine/forth
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
FILES="forth/core.fth forth/lang.fth forth/prompt.fth forth/hello.fth"
node tools/cross.js vm/6502.hex "$OUT/vm.bin" "$OUT/repl.img" $FILES
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/hello.img" $FILES
for rom in repl hello; do
  node tools/nes.js "$OUT/$rom.nes" "$OUT/vm.bin" "$OUT/$rom.img" chr/font.chr
done
