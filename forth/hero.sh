#!/bin/sh
# Compile the standalone hero motion test ROM. With --later the hero of levels 5-16, into build/hero-later.
set -eu
cd "$(dirname "$0")"
OUT=../build/hero HERO=forth/hero.fth TEST=forth/hero-test.fth
LATER=${1:-}
[ "$LATER" = --later ] && OUT=../build/hero-later
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/hero-vm.bin" F000
node tools/test-art.js "$OUT"
node ../reference/hero-tables.js "$OUT/hero-tables.fth" "$OUT/test-data.bin"
if [ "$LATER" = --later ]; then
  node ../compiler/hero-later.js forth/hero.fth forth/hero-later.fth "$OUT/hero.fth" "$OUT/test-data.bin" 1344
  HERO="$OUT/hero.fth"
  sed '/^: H_TEST-DO$/a\
  H_TEST_COMMAND C@ 7 = IF\
    H_TEST_X C@ H_C C! H_TEST_Y C@ H_R C! HL_ICEBLOCK\
    0 H_TEST_COMMAND C! 1 H_TEST_DONE +! EXIT\
  THEN
' "$TEST" > "$OUT/hero-test.fth"
  TEST="$OUT/hero-test.fth"
fi
set -- "$HERO"
if [ "$LATER" = --later ]; then
  # Keep the platform routines behind the VM, with the shared collision words before them.
  awk -v platform="$OUT/hero-platform.fth" -v step="$OUT/hero-step.fth" '
    /^CODE HL_OUT / { file = platform }
    /^CODE HERO-STEP / { file = step }
    file { print > file; next }
    { print }
  ' "$HERO" > "$OUT/hero-main.fth"
  set -- "$OUT/hero-main.fth" "$OUT/hero-platform.fth" "$OUT/hero-step.fth"
fi
node tools/cross.js --release --high forth/engine.fth --high "$TEST" --top "$OUT/hero-platform.fth" vm/6502.hex "$OUT/hero-vm.bin" "$OUT/hero.img" \
  forth/core.fth forth/lang.fth forth/engine.fth forth/collide.fth forth/objects.fth "$OUT/hero-tables.fth" "$@" forth/hero-action-test.fth forth/hero-actions.fth "$TEST"
node tools/nes.js "$OUT/hero.nes" "$OUT/hero-vm.bin" "$OUT/hero.img" "$OUT/test.chr" "$OUT/test-data.bin"
