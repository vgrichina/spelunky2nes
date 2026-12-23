#!/bin/sh
# Compile the standalone hero motion test ROM. With --later the hero of levels 5-16, into build/hero-later.
set -eu
cd "$(dirname "$0")"
OUT=../build/hero HERO=forth/hero.fth
[ "${1:-}" = --later ] && OUT=../build/hero-later
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/hero-vm.bin" F000
node tools/test-art.js "$OUT"
node ../reference/hero-tables.js "$OUT/hero-tables.fth" "$OUT/test-data.bin"
if [ "${1:-}" = --later ]; then
  node ../compiler/hero-later.js forth/hero.fth forth/hero-later.fth "$OUT/hero.fth" "$OUT/test-data.bin" 1344
  HERO="$OUT/hero.fth"
fi
node tools/cross.js --release --high forth/engine.fth --high forth/hero-test.fth vm/6502.hex "$OUT/hero-vm.bin" "$OUT/hero.img" \
  forth/core.fth forth/lang.fth forth/engine.fth forth/collide.fth forth/objects.fth "$OUT/hero-tables.fth" $HERO forth/hero-action-test.fth forth/hero-actions.fth forth/hero-test.fth
node tools/nes.js "$OUT/hero.nes" "$OUT/hero-vm.bin" "$OUT/hero.img" "$OUT/test.chr" "$OUT/test-data.bin"
