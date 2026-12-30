#!/bin/sh
# The generator's two banks, build/levels/forth/gen-banks.bin, and a ROM that only runs it, gen.nes
set -eu
cd "$(dirname "$0")"
OUT=${GEN_OUT:-../build/levels/forth}
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node ../compiler/gen-tables.js ../build/orig ../build/art/mines/looks.json "$OUT/gen-tables.fth"
echo ": MAIN HOME PHASE1 PHASE3 ;" > "$OUT/gen-a.fth"
echo ": MAIN HOME PHASE2 ;" > "$OUT/gen-b.fth"
# The rules (colon words) are lists of addresses for the VM: 20% smaller than jsr lists, 6 frames more per level
SRC="$OUT/gen-tables.fth forth/gen-base.fth forth/gen-cells.fth forth/gen-rules.fth forth/gen.fth"
BANKS="--threaded forth/gen-rules.fth --threaded forth/gen.fth"
for f in $SRC; do BANKS="$BANKS --bank $f"; done
for half in a b; do
  node tools/cross.js --release $BANKS vm/6502.hex "$OUT/vm.bin" "$OUT/gen-$half.img" forth/core.fth $SRC "$OUT/gen-$half.fth"
done
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/gen.img" forth/core.fth forth/gen-demo.fth
node ../compiler/gen-bank.js "$OUT"
node tools/nes.js "$OUT/gen.nes" "$OUT/vm.bin" "$OUT/gen.img" chr/font.chr "$OUT/gen-data.bin"
