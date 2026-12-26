#!/bin/sh
# Levels 5-16 behind a finished forth/title.sh: their generator, pictures, songs and tables -> OUT/areas.nes
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
TITLE=${TITLE:-build/title}
OUT=${OUT:-build/areas/game}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
env -u AREAS sh forth/gen-areas.sh
echo ": MAIN HOME A_PAD A_DOOR ;" > "$OUT/area-bank-main.fth"
node compiler/game-areas.js bank "$GAME" "$TITLE" "$OUT"
S=forth/forth
B=""; for X in "$OUT/area-bank-data.fth" "$OUT/area-window.fth" $S/game-area-bank.fth; do B="$B --bank $X"; done
node forth/tools/cross.js --release $B "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/area-bank.img" "$F/core.fth" "$F/lang.fth" "$TITLE/title-link.fth" "$OUT/area-bank-data.fth" "$OUT/area-window.fth" $S/game-area-bank.fth "$OUT/area-bank-main.fth"
node compiler/game-areas.js join "$GAME" "$TITLE" "$OUT" "${GEN_AREAS_DATA:-build/gen-areas}/gen-areas.bin"
