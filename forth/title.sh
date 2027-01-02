#!/bin/sh
# The title room, the scores, the walk between the levels and the ending behind a finished forth/game.sh: GAME (build/levels/game) and OUT (build/title) -> OUT/title.nes
set -eu
cd "$(dirname "$0")/.."
GAME=${GAME:-build/levels/game}
OUT=${OUT:-build/title}
mkdir -p "$OUT"
F="$GAME/src/forth/forth"
node forth/tools/title-pack.js link "$GAME" "$OUT"
node forth/tools/between-pack.js "$GAME" "$OUT"
node forth/tools/score-pack.js "$OUT"
echo 'DECIMAL' > "$OUT/pause-data.fth"
node forth/tools/ending-pack.js "$GAME" "$OUT"
S=forth/forth
for P in title between scores ending credits pause practice; do
  case $P in
    title) set -- $S/screens.fth $S/room.fth $S/title.fth ;;
    between) set -- $S/screens.fth $S/game-text.fth $S/totals.fth $S/lines.fth $S/between.fth ;;
    scores) set -- $S/screens.fth $S/room.fth $S/game-text.fth $S/totals.fth $S/lines.fth $S/save.fth $S/scores-lines.fth $S/scores.fth ;;
    ending) set -- $S/screens.fth $S/game-text.fth $S/totals.fth $S/lines.fth $S/ending-base.fth $S/ending.fth ;;
    credits) set -- $S/screens.fth $S/lines.fth $S/ending-base.fth $S/credits.fth ;;
    practice) set -- $S/practice.fth ;;
    pause) set -- $S/game-text.fth $S/totals.fth $S/pause.fth ;;
  esac
  R=$S/screens-ram.fth; [ $P != between ] || R=$S/between-ram.fth
  case $1 in */screens.fth) set -- "$R" $S/fade-palette.fth "$@" ;; esac
  B=""; for X in "$F/lang.fth" "$OUT/title-link.fth" "$OUT/$P-data.fth" "$@"; do B="$B --bank $X"; done
  # the screens' colon words are lists of addresses: a quarter smaller, and nothing here is in a hurry
  # the credits have room for compiled words, and their landscape needs them to keep its pace
  case $P in practice|credits) ;; *) for X in "$@"; do B="$B --threaded $X"; done ;; esac
  node forth/tools/cross.js --release $B "$GAME/src/forth/vm/6502.hex" "$GAME/vm.bin" "$OUT/$P.img" "$F/core.fth" "$F/lang.fth" "$OUT/title-link.fth" "$OUT/$P-data.fth" "$@"
done
node forth/tools/title-pack.js join "$GAME" "$OUT"
rm "$OUT/title.bank" "$OUT/between.bank" "$OUT/scores.bank" "$OUT/ending.bank" "$OUT/credits.bank" "$OUT/pause.bank" "$OUT/practice.bank"
cp "$GAME/game.sym" "$GAME/game.img" "$GAME/game.high" "$GAME/game.mlb" "$OUT/"
node forth/tools/nes.js --prg 1024 --ram 32 --battery "$OUT/title.nes" "$GAME/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
node compiler/game-link.js --cold "$GAME" "$OUT/title.nes"
# levels 5-16: banks 32-39, 56-59, 64-75, 97-114 and CHR 32-151. Their tables in bank 2 are needed by these rooms too
AREAS_OUT=${AREA_OUT:-build/areas/game}
AREAS=all GAME="$GAME" TITLE="$OUT" OUT="$AREAS_OUT" sh forth/game-areas.sh
GAME="$GAME" TITLE="$OUT" AREAS_OUT="$AREAS_OUT" sh forth/olmec-bank.sh # level 16: banks 90 and 91
# their creatures: banks 40-48 and 67
GAME="$GAME" ROM="$AREAS_OUT/areas.nes" OUT="${AREA_OUT:+$AREA_OUT/beasts}" MOBS="${AREA_OUT:+$AREA_OUT/mobs}" sh forth/area-beasts.sh
# their hero: banks 121, 122 and 125
GAME="$GAME" ROM="$AREAS_OUT/areas.nes" sh forth/hero-later-bank.sh
node compiler/rest-raster.js "$GAME" "$AREAS_OUT/areas.nes"
cp "$AREAS_OUT/areas.nes" "$OUT/title.nes"
