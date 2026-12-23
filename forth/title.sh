#!/bin/sh
# The title room and the walk between the levels behind a finished forth/game.sh: GAME (build/levels/game) and OUT (build/title) -> OUT/title.nes
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
OUT=${OUT:-build/title}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
node forth/tools/title-pack.js link "$GAME" "$OUT"
node forth/tools/between-pack.js "$GAME" "$OUT"
for P in title between; do
  if [ $P = title ]; then set -- forth/forth/screens.fth forth/forth/title.fth; else set -- forth/forth/screens.fth forth/forth/game-text.fth forth/forth/between.fth; fi
  B=""; for X in "$F/lang.fth" "$OUT/title-link.fth" "$OUT/$P-data.fth" "$@"; do B="$B --bank $X"; done
  node forth/tools/cross.js --release $B "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/$P.img" "$F/core.fth" "$F/lang.fth" "$OUT/title-link.fth" "$OUT/$P-data.fth" "$@"
done
node forth/tools/title-pack.js join "$GAME" "$OUT"
rm "$OUT/title.bank" "$OUT/between.bank"
cp "$GAME/game.sym" "$GAME/game.img" "$GAME/game.high" "$GAME/game.mlb" "$OUT/"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/title.nes" "$GAME/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
