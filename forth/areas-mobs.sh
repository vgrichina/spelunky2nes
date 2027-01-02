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
node compiler/area-mobs-cut.js mines "$T"
(cd "$T" && AREAS=all sh forth/mobs.sh) > "$OUT/mines.log"
M=$T/build/mobs
F=$T/forth/forth
ENGINE="$M/src/core.fth $M/src/lang.fth $M/src/engine.fth $M/src/collide.fth $M/src/objects.fth $M/hero-names.fth"
node compiler/area-mobs-cut.js words "$T" forth/forth "$SRC"
bank() { # number, the words that others call, files
  N=$1; W=$2; shift 2
  node compiler/area-mobs.js tables "$SRC/tables-$N.fth" "$N"
  echo ": MAIN HOME $W ;" > "$SRC/main-$N.fth"
  set -- "$SRC/tables-$N.fth" "$SRC/base.fth" forth/forth/area-base.fth "$@"
  for F1 in "$@"; do set -- "$@" --bank "$F1"; done
  FILES=; while [ "$1" != --bank ]; do FILES="$FILES $1"; shift; done
  node forth/tools/cross.js --release "$@" forth/vm/6502.hex "$M/vm.bin" "$OUT/area-$N.img" $ENGINE $FILES "$SRC/main-$N.fth"
  node compiler/area-mobs.js pack "$OUT" "$N"
}
bank 40 "AREA_BODIES AREA_INIT AREA_NEW AREA_MAKE AREA_HIT AREA_FIND AREA_ONE" forth/forth/area-jump.fth "$SRC/finds.fth" "$SRC/common.fth"
bank 41 "AMONKEY AREA_LADY_SPEAR AMONKEY_LATE" "$SRC/more.fth" forth/forth/area-more.fth forth/forth/area-monkey.fth forth/forth/area-cells.fth
bank 42 "AMANTRAP ATRAP_LATE" "$SRC/more.fth" forth/forth/area-more.fth "$SRC/brother.fth" forth/forth/area-mantrap.fth
bank 43 "AVAMPIRE AVAMPIRE_RESTORE" "$SRC/more.fth" "$SRC/slow.fth" "$SRC/aims.fth" forth/forth/area-more.fth forth/forth/area-vampire.fth
bank 44 ASWIMMERS "$SRC/more.fth" "$SRC/aims.fth" forth/forth/area-more.fth forth/forth/area-fish.fth
bank 45 "AREA_UNDER ATHAWS ACOLDNEW ACOLD AREA_LEVEL AREA_LEFT AREA_STRUCK AREA_LATE AREA_BEFORE AREA_SPEARED" "$SRC/comes.fth" "$SRC/finds.fth" forth/forth/area-cells.fth forth/forth/area-cold.fth
bank 46 "AICE AYETI_RESTORE" "$SRC/more.fth" "$SRC/slow.fth" forth/forth/area-more.fth forth/forth/area-ice.fth
bank 48 "AWAVES AKINGS" "$SRC/more.fth" "$SRC/slow.fth" forth/forth/area-more.fth "$SRC/born.fth" forth/forth/area-eject.fth forth/forth/area-king.fth
bank 47 ASAUCERS "$SRC/more.fth" "$SRC/aims.fth" "$SRC/finds.fth" forth/forth/area-more.fth "$SRC/toward.fth" forth/forth/area-ufo.fth
bank 50 "ARISES AHAWKMAN AHAWK_RESTORE" "$SRC/more.fth" "$SRC/slow.fth" forth/forth/area-more.fth "$SRC/brother.fth" forth/forth/area-hawk.fth
bank 51 ALORDS "$SRC/more.fth" "$SRC/finds-lord.fth" forth/forth/area-more.fth "$SRC/lord.fth" forth/forth/area-lord.fth
bank 52 "ALAVA ASPURTS AFIREHIT AMAGMAS AFIRES" "$SRC/more.fth" "$SRC/finds.fth" "$SRC/comes.fth" forth/forth/area-more.fth forth/forth/area-magma.fth forth/forth/area-spurts.fth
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
# the test ROM: the words of area-call.fth in the place of those of the same name in mobs-call.fth
node forth/tools/cross.js --release forth/vm/6502.hex "$M/vm.bin" "$OUT/area-mobs.img" $ENGINE "$SRC/call.fth" "$F/mobs-items.fth" "$F/mobs-rock.fth" "$SRC/far.fth" forth/forth/area-breaks.fth "$SRC/breaks.fth" "$SRC/test.fth"
node compiler/area-mobs.js data "$OUT" "$M/mobs-data.bin" "$SRC/data.bin"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/area-mobs.nes" "$M/vm.bin" "$OUT/area-mobs.img" forth/chr/font.chr "$SRC/data.bin"
