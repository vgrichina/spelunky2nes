#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/engine/forth
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
STEM=step
ART=stress
case "${1:-}" in
  --large) STEM=step-large; ART=stress-large ;;
  --real) STEM=step-real; ART=stress-real ;;
  --limit) STEM=step-limit; ART=stress-limit ;;
  --graceful) STEM=step-graceful; ART=stress-graceful ;;
  --windows) STEM=step-windows; ART=stress-windows ;;
esac
node tools/test-art.js "$OUT" --stress "$@"
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/$STEM.img" forth/core.fth forth/lang.fth forth/engine.fth forth/test-hud.fth forth/collide.fth forth/objects.fth forth/draw.fth forth/shake-test-request.fth forth/step-demo.fth
node tools/nes.js "$OUT/$STEM.nes" "$OUT/vm.bin" "$OUT/$STEM.img" "$OUT/$ART.chr" "$OUT/$ART-data.bin"
