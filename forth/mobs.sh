#!/bin/sh
# The creatures' PRG bank 15, build/mobs/mobs-15.bin, and a ROM that only steps them, mobs.nes, for player/test/mobs.js.
# Engine, things and hero are taken as last committed.
set -eu
cd "$(dirname "$0")/.."
OUT=build/mobs
SRC=$OUT/src
mkdir -p "$SRC"
for f in core lang engine collide objects hero; do git show "HEAD:./forth/forth/$f.fth" > "$SRC/$f.fth.new"; mv "$SRC/$f.fth.new" "$SRC/$f.fth"; done
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node compiler/mobs-tables.js "$OUT/mobs-tables.fth"
# only the addresses of the hero's variables
{ echo HEX; grep -E '^[0-9A-F]+ CONSTANT H_' "$SRC/hero.fth"; } > "$OUT/hero-names.fth"
echo ": MAIN HOME MOBS_INIT MOBS_STEP ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables.fth" --bank forth/forth/mobs.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" "$OUT/mobs-tables.fth" forth/forth/mobs.fth "$OUT/mobs-main.fth"
node compiler/mobs-bank.js "$OUT"
node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-test.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" forth/forth/mobs-call.fth forth/forth/mobs-test.fth
rm -f "$OUT/mobs-test.bank"
node forth/tools/nes.js "$OUT/mobs.nes" "$OUT/vm.bin" "$OUT/mobs-test.img" forth/chr/font.chr "$OUT/mobs-data.bin"
