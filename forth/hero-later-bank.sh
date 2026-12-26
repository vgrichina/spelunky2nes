#!/bin/sh
# The hero of levels 5-16 into PRG banks 121, 122 and 125 of ROM, behind forth/game-areas.sh
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
OUT=${OUT:-build/hero-later/game}
ROM=${ROM:-build/areas/game/areas.nes}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
node compiler/hero-later-bank.js words "$GAME" "$OUT"
for P in hero-a hero-b hero-c; do
  node forth/tools/cross.js --release --bank "$OUT/$P.fth" "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/$P.img" "$F/core.fth" "$F/lang.fth" "$OUT/$P.fth" "$OUT/$P-main.fth"
done
node compiler/hero-later-bank.js join "$GAME" "$OUT" "$ROM"
