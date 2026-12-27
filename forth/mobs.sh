#!/bin/sh
# The creatures' PRG banks 15, 16, 17, 23 and 24, build/mobs/mobs-15.bin and so on, and a ROM that only steps them, mobs.nes, for player/test/mobs.js.
# Engine, things and hero are taken as last committed.
set -eu
cd "$(dirname "$0")/.."
OUT=build/mobs
SRC=$OUT/src
mkdir -p "$SRC"
for f in core lang engine collide objects hero; do git show "HEAD:./forth/forth/$f.fth" > "$SRC/$f.fth.new"; mv "$SRC/$f.fth.new" "$SRC/$f.fth"; done
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node compiler/mobs-tables.js "$OUT/mobs-tables.fth" 15
# only the addresses of the hero's variables, from the file as it lies here: the test steps the hero of the reference as it lies here
{ echo HEX; grep -E '^[0-9A-F]+ CONSTANT H_' forth/forth/hero.fth; } > "$OUT/hero-names.fth"
echo ": MAIN HOME MOBS_INIT MOBS_NEW MOBS_STEP MTABLES ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables.fth" --bank forth/forth/mobs.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" "$OUT/mobs-tables.fth" forth/forth/mobs.fth "$OUT/mobs-main.fth"
rm -f "$OUT"/mobs-1[67].bin "$OUT/mobs-23.bin" "$OUT/mobs-24.bin"
node compiler/mobs-bank.js "$OUT"
# bank 16: the first part of mobs.fth, up to the line with ===, then its own
sed '/^\\ === bank 15 only ===/,$d' forth/forth/mobs.fth > "$OUT/mobs-base.fth"
node compiler/mobs-tables.js "$OUT/mobs-tables-16.fth" 16
echo ": MAIN HOME MOBS_ONE TRAPS_INIT TRAPS_STEP MTABLES ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables-16.fth" --bank "$OUT/mobs-base.fth" --bank forth/forth/mobs-big.fth --bank forth/forth/mobs-traps.fth \
  forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-big.img" "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" \
  "$OUT/mobs-tables-16.fth" "$OUT/mobs-base.fth" forth/forth/mobs-big.fth forth/forth/mobs-traps.fth "$OUT/mobs-main.fth"
node compiler/mobs-bank.js "$OUT" 16
# bank 17: the same first parts, with the tables for its own boxes
sed -e '/^\\ === bank 16 only ===/,$d' -e '/^CODE MALLOC /,/^END-CODE/d' -e '/^CODE MSKULL /,/^END-CODE/d' forth/forth/mobs-big.fth > "$OUT/mobs-help.fth"
{ sed '/^CODE MALLOC /,$d' forth/forth/mobs-drop.fth; sed -n '/^CODE MALLOC /,/^END-CODE/p' forth/forth/mobs-big.fth; sed '1,/^END-CODE/d' forth/forth/mobs-drop.fth; } > "$OUT/mobs-drop-17.fth"   # with the fast MALLOC
node compiler/mobs-tables.js "$OUT/mobs-tables-17.fth" 17
echo ": MAIN HOME MOBS_ONE MOBS_MAKE MTABLES ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables-17.fth" --bank "$OUT/mobs-base.fth" --bank "$OUT/mobs-help.fth" --bank "$OUT/mobs-drop-17.fth" --bank forth/forth/mobs-giant.fth \
  forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-giant.img" "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" \
  "$OUT/mobs-tables-17.fth" "$OUT/mobs-base.fth" "$OUT/mobs-help.fth" "$OUT/mobs-drop-17.fth" forth/forth/mobs-giant.fth "$OUT/mobs-main.fth"
node compiler/mobs-bank.js "$OUT" 17
# bank 23: without the words that it does not use
without() { F=$1; shift; for W in "$@"; do sed "/^CODE $W /,/^END-CODE/d" "$F" > "$F.new"; mv "$F.new" "$F"; done; }
# Bank 23 keeps the original block scan to leave room for its creature doors.
sed '/^  \\ Olmec bounds begin$/,/^  \\ Olmec bounds end$/d' "$OUT/mobs-base.fth" > "$OUT/mobs-base-23.fth"
cp "$OUT/mobs-help.fth" "$OUT/mobs-help-23.fth"; cp forth/forth/mobs-drop.fth "$OUT/mobs-drop-23.fth"
without "$OUT/mobs-base-23.fth" MTOUCH MMEET MFEET MSTEPS MHURT
without "$OUT/mobs-help-23.fth" MREACH
sed 's/jsr MSTEPS/jsr MMOVE/' "$OUT/mobs-help-23.fth" > "$OUT/mobs-help-23.fth.new"; mv "$OUT/mobs-help-23.fth.new" "$OUT/mobs-help-23.fth"
{ echo HEX; sed -n "/^CODE MLOSE /,/^END-CODE/p" "$OUT/mobs-drop-23.fth"; } > "$OUT/mobs-lose.fth"   # for bank 24
without "$OUT/mobs-drop-23.fth" MROLLW MLOSE
node compiler/mobs-tables.js "$OUT/mobs-tables-23.fth" 23
echo ": MAIN HOME MOBS_ONE MOBS_HIT MOBS_FIND MBODIES MANGER MKTOUCH MTABLES ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables-23.fth" --bank "$OUT/mobs-base-23.fth" --bank "$OUT/mobs-help-23.fth" --bank "$OUT/mobs-drop-23.fth" --bank forth/forth/mobs-shop.fth \
  forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-shop.img" "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" \
  "$OUT/mobs-tables-23.fth" "$OUT/mobs-base-23.fth" "$OUT/mobs-help-23.fth" "$OUT/mobs-drop-23.fth" forth/forth/mobs-shop.fth "$OUT/mobs-main.fth"
node compiler/mobs-bank.js "$OUT" 23
# bank 24: the boulder, and rare ends of what bank 23 does
{ echo HEX; sed -n "/ CONSTANT MG_BLINK /p; /^CODE MGHOST_HIT /,/^END-CODE/p" forth/forth/mobs-giant.fth; } > "$OUT/mobs-ghost-hit.fth"
node compiler/mobs-tables.js "$OUT/mobs-tables-24.fth" 24
echo ": MAIN HOME BOULDER_BIRTH BOULDER_MOVE MKCONTACT_LOAD MGHOST_HIT MOBS_ONE ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables-24.fth" --bank "$OUT/mobs-base.fth" --bank forth/forth/mobs-boulder.fth --bank "$OUT/mobs-lose.fth" --bank "$OUT/mobs-ghost-hit.fth" --bank forth/forth/mobs-far.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-boulder.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" "$OUT/mobs-tables-24.fth" "$OUT/mobs-base.fth" forth/forth/mobs-boulder.fth "$OUT/mobs-lose.fth" "$OUT/mobs-ghost-hit.fth" forth/forth/mobs-far.fth "$OUT/mobs-main.fth"
node compiler/mobs-bank.js "$OUT" 24
node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-test.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" forth/forth/mobs-call.fth forth/forth/mobs-items.fth forth/forth/mobs-rock.fth forth/forth/mobs-test.fth
rm -f "$OUT/mobs-test.bank"
node forth/tools/nes.js "$OUT/mobs.nes" "$OUT/vm.bin" "$OUT/mobs-test.img" forth/chr/font.chr "$OUT/mobs-data.bin"
