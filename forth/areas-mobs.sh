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
cp -R forth/forth forth/stitch forth/tools forth/vm forth/chr forth/mobs.sh forth/creatures.fth "$T/forth/"
(cd "$T" && AREAS=all sh forth/mobs.sh) > "$OUT/mines.log"
M=$T/build/mobs
F=$T/forth/forth
ENGINE="$M/src/core.fth $M/src/lang.fth $M/src/engine.fth $M/src/collide.fth $M/src/objects.fth $M/hero-names.fth"
for N in 40 41 42 43 44 45 46 47 48 50 51 52; do node compiler/area-mobs.js tables "$SRC/tables-$N.fth" "$N"; done
# what lies in which bank, and its doors: forth/area-creatures.fth
sed "s#INCLUDE build/area-mobs/#INCLUDE $OUT/#" forth/area-creatures.fth > "$SRC/area-creatures.fth"
node forth/tools/cross.js --load "$SRC/area-creatures.fth" forth/vm/6502.hex "$M/vm.bin" "$OUT/load"
node compiler/area-mobs.js pack "$OUT"
# what a ray has broken: the game's IG_FAR reaches the code for that, here mobs-test.fth has it
cat > "$SRC/far.fth" <<'FTH'
CODE IG_FAR
  cmp #$A9
  beq spear
  cmp #$98
  beq anger
  cpy #243
  beq drop
  jmp (BOULDER_BREAK)
drop: jmp (BOULDER_DROP)
spear: jsr MOBS_BANK   \ bank 17 asks bank 41 if a spear of the jungle strikes the damsel
  jsr $DFF7
  lda #$91
  jmp MOBS_BANK
anger: jsr MOBS_BANK   \ bank 23 asks bank 24 which shopkeeper gets angry
  jsr $DFEE
  lda #$97
  jmp MOBS_BANK
END-CODE
FTH
echo ': MOBS-STEP ICE-BREAKS MOBS-STEP ;' > "$SRC/breaks.fth"
# the test ROM: the words of area-call.fth count instead of those of the same name in mobs-call.fth, because they come later
node forth/tools/cross.js --release --root MT_TOUCH --root MT_CAVE_BLOW --root MT_KEEPER_SIDE forth/vm/6502.hex "$M/vm.bin" "$OUT/area-mobs.img" $ENGINE "$F/mobs-call.fth" "$F/mobs-test-hits.fth" forth/forth/area-call.fth "$F/mobs-items.fth" "$F/mobs-rock.fth" "$SRC/far.fth" forth/forth/area-breaks.fth "$SRC/breaks.fth" "$F/mobs-test.fth" forth/forth/area-test.fth "$M/mobs-tables-24.fth" "$F/mobs.fth" "$F/mobs-common.fth" "$F/mobs-big.fth" "$F/mobs-drop.fth" "$F/mobs-giant.fth" "$F/mobs-test-touch.fth" "$F/mobs-test-main.fth"
node compiler/area-mobs.js data "$OUT" "$M/mobs-data.bin" "$SRC/data.bin"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/area-mobs.nes" "$M/vm.bin" "$OUT/area-mobs.img" forth/chr/font.chr "$SRC/data.bin"
