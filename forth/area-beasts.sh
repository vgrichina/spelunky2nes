#!/bin/sh
# The creatures of levels 5-15 into PRG banks 40-45 and 67 of ROM, behind forth/game-areas.sh. MOBS: where forth/areas-mobs.sh has built them
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
OUT=${OUT:-build/area-beasts}
MOBS=${MOBS:-build/area-mobs}
ROM=${ROM:-build/areas/game/areas.nes}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
env -u AREAS AREA_MOBS_OUT="$MOBS" sh forth/areas-mobs.sh > "$OUT/mobs.log"
node compiler/area-beasts.js words "$GAME" "$OUT"
echo ": MAIN HOME GB_PICTURE GB_AFTER GB_BEFORE GB_INIT GB_GONE GB_WOKEN GB_BULLET GB_TRAP ;" > "$OUT/beasts-main.fth"
node forth/tools/cross.js --release --bank "$OUT/beasts-link.fth" --bank forth/forth/game-beasts.fth "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/beasts.img" "$F/core.fth" "$F/lang.fth" "$OUT/beasts-link.fth" forth/forth/game-beasts.fth "$OUT/beasts-main.fth"
node compiler/area-beasts.js join "$GAME" "$OUT" "$ROM" "$MOBS"
