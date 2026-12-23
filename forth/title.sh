#!/bin/sh
# The title room behind a finished forth/game.sh: GAME (build/levels/game) and OUT (build/title) -> OUT/title.nes
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
OUT=${OUT:-build/title}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
node forth/tools/title-pack.js link "$GAME" "$OUT"
node forth/tools/cross.js --release --bank "$F/lang.fth" --bank "$OUT/title-link.fth" --bank "$OUT/title-data.fth" --bank forth/forth/title.fth \
  "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/title.img" "$F/core.fth" "$F/lang.fth" "$OUT/title-link.fth" "$OUT/title-data.fth" forth/forth/title.fth
node forth/tools/title-pack.js join "$GAME" "$OUT"
rm "$OUT/title.bank"
cp "$GAME/game.sym" "$GAME/game.img" "$GAME/game.high" "$GAME/game.mlb" "$OUT/"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/title.nes" "$GAME/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
