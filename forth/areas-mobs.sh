#!/bin/sh
# The creatures of levels 5-16: PRG bank 40 (later 41-55, 88), build/area-mobs/area-40.bin, and a ROM that only steps creatures,
# area-mobs.nes, for player/test/area-mobs.js. It has the mines' banks too, built from copies with the kinds and things of all areas.
# Nothing of the mines' own files or builds is changed. AREA_MOBS_OUT: another place for the build.
set -eu
cd "$(dirname "$0")/.."
OUT=${AREA_MOBS_OUT:-build/area-mobs}
SRC=$OUT/src
T=$OUT/mines
mkdir -p "$SRC" "$T/forth" "$T/build"
cp -R compiler reference "$T/"
cp -R forth/forth forth/tools forth/vm forth/chr forth/mobs.sh "$T/forth/"
node compiler/area-mobs-cut.js mines "$T"
(cd "$T" && AREAS=all sh forth/mobs.sh) > "$OUT/mines.log"
M=$T/build/mobs
F=$T/forth/forth
ENGINE="$M/src/core.fth $M/src/lang.fth $M/src/engine.fth $M/src/collide.fth $M/src/objects.fth $M/hero-names.fth"
node compiler/area-mobs-cut.js words "$T" forth/forth "$SRC"
node compiler/area-mobs.js tables "$SRC/tables-40.fth" 40
echo ": MAIN HOME AREA_INIT AREA_NEW AREA_MAKE AREA_HIT AREA_FIND AREA_ONE ;" > "$SRC/main-40.fth"
B1=$SRC/tables-40.fth B2=$SRC/base.fth B3=forth/forth/area-base.fth B4=forth/forth/area-jump.fth B5=$SRC/common.fth
node forth/tools/cross.js --release --bank "$B1" --bank "$B2" --bank "$B3" --bank "$B4" --bank "$B5" \
  forth/vm/6502.hex "$M/vm.bin" "$OUT/area-40.img" $ENGINE "$B1" "$B2" "$B3" "$B4" "$B5" "$SRC/main-40.fth"
node compiler/area-mobs.js pack "$OUT" 40
node compiler/area-mobs.js data "$OUT" "$M/mobs-data.bin" "$SRC/data.bin"
# the test ROM: the words of area-call.fth in the place of those of the same name in mobs-call.fth
node forth/tools/cross.js --release forth/vm/6502.hex "$M/vm.bin" "$OUT/area-mobs.img" $ENGINE "$SRC/call.fth" "$F/mobs-items.fth" "$F/mobs-rock.fth" "$F/mobs-test.fth"
node forth/tools/nes.js --prg 1024 "$OUT/area-mobs.nes" "$M/vm.bin" "$OUT/area-mobs.img" forth/chr/font.chr "$SRC/data.bin"
