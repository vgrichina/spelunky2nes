#!/bin/sh
# Level 16 behind a finished forth/game-areas.sh: its banks 90 and 91 into AREAS/areas.nes
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
TITLE=${TITLE:-build/title}
AREAS_OUT=${AREAS_OUT:-build/areas/game}
OUT=${OLMEC_GAME_OUT:-build/olmec-game}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
OLMEC_OUT="$OUT" sh forth/olmec.sh --logic-only
node compiler/olmec-pack.js build/orig build/art/olmec "$OUT/pack" --direct
node forth/tools/tall-map.js "$OUT" --overlay
node compiler/olmec-bank.js link "$GAME" "$OUT" "$TITLE"
B=""; for X in tall-fixed body-header tall-render body-prep tall-sprites; do B="$B --bank $OUT/$X.fth"; done
node forth/tools/cross.js --bank-at A000 --release $B "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/tall.img" "$F/core.fth" "$F/lang.fth" "$TITLE/title-link.fth" "$OUT/tall-link.fth" "$OUT/tall-fixed.fth" "$OUT/body-header.fth" "$OUT/tall-render.fth" "$OUT/body-prep.fth" "$OUT/tall-sprites.fth" "$OUT/tall-main.fth"
node forth/tools/cross.js --bank-at A000 --release --bank "$OUT/effects-code.fth" "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/effects.img" "$F/core.fth" "$F/lang.fth" "$TITLE/title-link.fth" "$OUT/effects-code.fth" "$OUT/effects-main.fth"
node compiler/olmec-bank.js room "$GAME" "$OUT"
set -- "$F/lang.fth" "$TITLE/title-link.fth" "$OUT/olmec-link.fth" "$OUT/olmec-far.fth" "$OUT/olmec-ops.fth" forth/forth/game-olmec.fth "$OUT/olmec-overlay.fth" forth/forth/game-olmec-play.fth
B=""; for X do B="$B --bank $X"; done
node forth/tools/cross.js --release $B "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/olmec-game.img" "$F/core.fth" "$@"
GAME="$GAME" node compiler/olmec-bank.js join "$OUT" "$AREAS_OUT/areas.nes"
